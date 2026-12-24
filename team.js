import { randomUUID } from 'node:crypto';
import { createUserMessage } from '@deepseek-ai/dsh-llm';
import { defineTool } from '@deepseek-ai/dsh-tools';
import { AgentToolRegistry, NativeToolRegistry } from '@deepseek-ai/dsh-tools/pipeline';
import { checkRoute, chooseReplacement, preflight, selection, unavailable } from './models.js';

const launches = ['subagent', 'subagent_fork', 'workflow'];
const leadTools = ['team_roster', 'team_delegate', 'team_message'];
const readOnly = new Set(['analysis', 'design', 'review']);
const common = new Set([
  'read', 'read_image', 'glob', 'grep', 'skill', 'list_agents', 'team_task_get', 'team_task_list', 'team_task_update',
  'web_search', 'web_fetch', 'advanced_search', 'cache_search', 'multi_search', 'domain_search', 'research',
  'platform_search', 'video_search', 'weather', 'cordis_inspect', 'mnemon_recall', 'mnemon_related',
  'mnemon_document_search', 'acp_status', 'acp_cache', 'search_context', 'compress', 'acp_read_original_image'
]);
const writers = new Set(['write', 'edit', 'apply_patch']);
const shell = new Set(['pwsh', 'bash', 'job_list', 'job_output', 'job_kill']);
const standalone = new WeakSet();

// Применяем список разрешений, включая вызовы из программ. Shell не является песочницей ОС.
function permitted(mode, name, args) {
  if (name === 'send_message') return args?.agent === 'lead';
  if (common.has(name)) return true;
  if (readOnly.has(mode)) return false;
  if (mode === 'docs') return ['write', 'edit'].includes(name) && /\.(?:md|txt|rst|adoc)$/i.test(args?.file_path ?? '');
  if (mode === 'test') return shell.has(name) || name === 'run_code';
  return ['operations', 'implementation'].includes(mode) && (writers.has(name) || shell.has(name)
    || ['run_code', 'load_workspace_dependencies', 'list_mcp_resources', 'read_mcp_resource'].includes(name));
}

// Убираем из интерфейса заведомо недоступные вызовы. Обязательная проверка остаётся в guard.
function hidden(mode) {
  return [...launches, ...leadTools, 'ask_user_question', 'plugin_manager', 'create_goal', 'update_goal',
    'schedule_create', 'schedule_edit', 'engineer_plan', 'engineer_progress', 'cua_run_code', 'present',
    ...[...writers, ...shell].filter(name => !permitted(mode, name, { file_path: 'doc.md' }))];
}

// Для ролей без права выполнять код PTC не подходит: его единственный вход — run_code.
// В области ребёнка открываем напрямую только разрешённые инструменты, сохраняя проверку аргументов в guard.
function directReader(agent, mode) {
  const native = new NativeToolRegistry();
  const allowed = name => permitted(mode, name, { file_path: 'doc.md', agent: 'lead' });
  return agent.ctx.tools.setRoot({
    register: native.register.bind(native), include: native.include.bind(native),
    get: (name, scope) => allowed(name) ? native.get(name, scope) : undefined,
    getAll: scope => native.getAll(scope).filter(tool => allowed(tool.name)),
  });
}

// В PTC инструменты находятся внутри run_code; в обычных пресетах проверяем видимую регистрацию.
export function compatible(ctx, agent) {
  if (!agent || agent.session.header.origin === 'subagent' || !ctx.subagents.getProvider('spawn')?.continuable) return false;
  try {
    const presets = ctx.get('agentPresets');
    if (presets) return presets.inspectCompositions(agent.ctx)[0]?.modules.some(row => row.moduleName === '@deepseek-ai/dsh-tool-subagent') ?? false;
    // В минимальном Host без пресетов запоминаем наличие инструмента до наложения собственной маски.
    if (ctx.tools.get('subagent', agent)) standalone.add(agent);
    return standalone.has(agent);
  } catch { return false; }
}

// Показать ведущему ровно те назначения, которые разрешены сейчас; не подменять удалённые роли.
function roster({ library, chat }, defaultMinutes) {
  const members = chat.members.filter(m => m.enabled).map(m => {
    const role = library.roles.find(r => r.id === m.roleId);
    const minutes = m.budgetMinutes ?? defaultMinutes;
    return role ? `${role.id}: ${role.name} (${role.mode}${role.multiple ? ', несколько' : ''}), ${m.provider}/${m.model} ${m.effort || 'авто'}, ${minutes == null ? 'таймер отключён' : `${minutes} мин`}`
      : `${m.roleId}: роль удалена, требуется обновление состава`;
  });
  return [`${chat.name}: одновременно до ${chat.parallel}, из них Persistent до ${chat.persistent}.`, ...members].join('\n');
}

// Выбор роли не передаёт модели права менять назначение, подсказку или бюджет.
function assigned(state, roleId) {
  const member = state.chat.members.find(m => m.roleId === roleId && m.enabled);
  const role = state.library.roles.find(r => r.id === roleId);
  if (!member || !role) throw new Error('Роль недоступна. Сверь доступный состав через team_roster.');
  return { member, role };
}

// Ведущий получает причину один раз в журнале; очередное штатное сообщение DSH само запустит его.
function notice(root, text) {
  root.inject(createUserMessage({ source: { kind: 'team-composer', form: 'notice', summary: 'Смена модели участника' },
    content: [{ type: 'text', text }] }));
}

// Все операции с очередью запусков одного ведущего сериализованы до публикации, а не до конца работы.
export function installTeam(ctx, store, engineer) {
  const tools = new AgentToolRegistry();
  const masks = new Map();
  const queues = new WeakMap();
  const failures = new Map();
  const pending = new WeakMap();
  const lifetime = new AbortController();

  // Отказ при отключённой команде защищает и старые вызовы, оставшиеся в очереди сменённого пресета.
  function enabled(root) {
    return !!root && ctx.agents.get(root.id) === root && compatible(ctx, root) && ctx.agentTeams.isEnabled(root);
  }

  // Никакой пакет или инструмент не должен включать команду или менять её состав от лица агента.
  function requireTeam(root) {
    if (!enabled(root)) throw new Error('Нужен основной чат с поддержкой делегирования и включённой командной работой.');
    if (ctx.bail('team-budget/default', { root }) == null) throw new Error('Таймер недоступен. Перед запуском заново включите «Состав команды».');
  }

  // Удаляем ограничения при выгрузке плагина и при выключении Team. У созданных ролей права не расширяем.
  function sync(agent) {
    masks.get(agent)?.();
    masks.delete(agent);
    const binding = store.binding(agent.id);
    const active = !binding && enabled(agent);
    tools.set(agent, active ? leadTools : []);
    if (binding || active) {
      const deny = binding ? hidden(binding.role.mode) : [...launches, 'send_message'];
      const release = agent.ctx.tools.restrict({ deny });
      masks.set(agent, release);
      if (binding && !permitted(binding.role.mode, 'run_code') && ctx.get('agentPresets')?.composedPreset(agent.ctx) === 'ptc') {
        const detach = directReader(agent, binding.role.mode);
        masks.set(agent, () => { detach(); release(); });
      }
    }
  }

  // Совпадение маршрута проверяем и при восстановлении после уже потраченной квоты.
  function same(a, b) {
    return a.provider === b.provider && a.model === b.model && a.effort === b.effort;
  }

  // Не перезаписываем изменения из другого окна, пока человек обдумывал ответ.
  async function replace(root, state, role, member, signal) {
    const replacement = await chooseReplacement(ctx, root, role, member, signal);
    signal.throwIfAborted();
    requireTeam(root);
    const chat = { ...state.chat, members: state.chat.members.map(m => m.roleId === role.id ? replacement : m) };
    return store.save({ sessionId: root.id, revision: state.revision, chatRevision: state.chatRevision, chat });
  }

  // Согласование проверяется до обращения к провайдеру и перед отправкой сообщения работающему участнику.
  function authorize(root, role) {
    requireTeam(root);
    if (engineer.isEngineer(root) && !engineer.approved(root) && !readOnly.has(role.mode)) {
      throw new Error('Сначала согласуй план через engineer_plan. До согласования разрешены только исследование, проектирование и ревью.');
    }
  }

  // Считаем также обычных участников, запущенных до включения командного режима.
  function check(root, state, role, member) {
    authorize(root, role);
    checkRoute(ctx, root, member);
    const { running, limit } = ctx.subagents.capacityOf(root);
    const cap = Math.min(state.chat.parallel, limit);
    if (running >= cap) throw new Error(`Лимит команды ${cap}: дождись завершения участника.`);
    let persistent = 0;
    for (const agent of ctx.agents.list()) {
      if (agent === root) continue;
      const item = store.binding(agent.id);
      if (!item) {
        if (agent.model.current()?.reasoningEffort !== 'persistent') continue;
        try { if (ctx.subagents.rootOf(agent) === root) persistent++; } catch { /* Участник ещё не опубликован. */ }
        continue;
      }
      if (item.rootId !== root.id) continue;
      if (item.member.effort === 'persistent') persistent++;
      if (!role.multiple && item.role.id === role.id) throw new Error('У этой роли уже есть работающий участник.');
    }
    if (member.effort === 'persistent' && persistent >= state.chat.persistent) throw new Error('Лимит одновременных Persistent исчерпан.');
  }

  // Привязка на диске должна существовать до agent/created и первого turn/start, даже при fork.
  async function dispatch(root, args, signal, failed) {
    signal.throwIfAborted();
    requireTeam(root);
    const target = args.agent ? await ctx.subagents.resolveName(root, args.agent, signal) : undefined;
    const previous = target && store.binding(target);
    if (target && previous?.rootId !== root.id) throw new Error('Участник без роли. В режиме команды допускаются только участники текущего состава.');
    let state = store.read(root.id);
    const roleId = previous?.role.id ?? args.role;
    const { role: current, member: initial } = assigned(state, roleId);
    const role = previous?.role ?? current;
    if (previous && (role.mode !== current.mode || role.instructions !== current.instructions)) {
      throw new Error('Обязанности роли изменились. Проверь частичный результат и создай нового участника.');
    }
    authorize(root, current);
    if (target && ctx.agents.get(target)) {
      if (failed) throw new Error('Участник уже продолжил работу. Повторный запуск отменён.');
      await ctx.subagents.sendMessage(root, target, [{ type: 'text', text: args.message }], { signal });
      return `Сообщение отправлено ${args.agent}. Текущий ход идёт с исходным назначением.`;
    }
    let invalid = failed && same(failed, initial);
    if (!invalid) {
      try { await preflight(ctx, root, initial, signal); }
      catch { signal.throwIfAborted(); invalid = true; }
    }
    if (invalid) state = await replace(root, state, role, initial, signal);
    const { member } = assigned(state, roleId);
    check(root, state, current, member);
    const childId = target ?? `session-${randomUUID()}`;
    const label = `${role.name} · ${member.provider}/${member.model} ${member.effort}`;
    if (target) {
      await ctx.subagents.selectModel(target, selection(member), { kind: 'ancestor', agent: root }, signal);
    }
    await store.bind(childId, { rootId: root.id, role, member });
    try {
      signal.throwIfAborted();
      // В ходе preflight или записи привязки пользователь мог уменьшить число параллельных запусков.
      const latest = store.read(root.id);
      const active = assigned(latest, roleId);
      if (active.role.mode !== role.mode || active.role.instructions !== role.instructions || !same(member, active.member)
          || member.budgetMinutes !== active.member.budgetMinutes) throw new Error('Состав изменился. Проверь назначение перед запуском.');
      check(root, latest, active.role, member);
      if (target) {
        await ctx.subagents.sendMessage(root, target, [{ type: 'text', text: args.message }], { signal });
        return `Продолжает ${args.agent}: ${label}.`;
      }
      const provider = args.inherit ? 'fork' : 'spawn';
      if (!ctx.subagents.getProvider(provider)?.continuable) throw new Error(`Нет локального провайдера ${provider}.`);
      const started = await ctx.subagents.startActivation({ childId, parent: root, name: args.name,
        label: args.description, provider, delivery: 'parent', agentOptions: selection(member), signal,
        prompt: [{ type: 'text', text: args.prompt }], maxDepth: ctx.subagents.resolveMaxDepth() });
      return `Запущен ${started.name}: ${label}.`;
    } catch (error) {
      if (!target && !ctx.agents.get(childId)) await store.unbind(childId);
      throw error;
    }
  }

  // Один вход в критическую секцию для новых назначений, ручных сообщений и восстановления.
  function enqueue(root, args, original, failed) {
    requireTeam(root);
    const signal = AbortSignal.any([original, lifetime.signal]);
    const task = (queues.get(root) ?? Promise.resolve()).then(() => dispatch(root, args, signal, failed));
    queues.set(root, task.catch(() => {}));
    return task;
  }

  // Используем только окончательную ошибку хода, а не промежуточный ответ перед штатным retry.
  ctx.on('session/event', (session, event) => {
    if (event.type === 'team/mode' || event.type === 'agent-preset/selected') {
      const root = ctx.agents.get(session.id);
      if (root?.session === session) sync(root);
      return;
    }
    if (event.type !== 'turn/end' || event.data.reason?.kind !== 'error' || !unavailable(event.data.reason.error)) return;
    const item = store.binding(session.id);
    const agent = ctx.agents.get(session.id);
    if (item && agent?.session === session) failures.set(session.id, { agent: ctx.subagents.namesOf(agent).self, item });
  }, { global: true });
  ctx.on('subagent/end', ({ id, stopReason }) => {
    const failure = failures.get(id);
    failures.delete(id);
    if (!failure || stopReason !== 'error') return;
    const root = ctx.agents.get(failure.item.rootId);
    if (!enabled(root)) return;
    const queue = pending.get(root) ?? [];
    queue.push(failure);
    pending.set(root, queue);
  });
  ctx.on('agent/pre-step', async ({ agent, signal, modelSelection }, next) => {
    const item = store.binding(agent.id);
    if (item) {
      const root = ctx.agents.get(item.rootId);
      try {
        checkRoute(ctx, root, item.member);
        if (!same(item.member, { ...modelSelection, effort: modelSelection?.reasoningEffort ?? '' })) throw new Error('Назначение модели изменилось вне состава команды.');
        if (enabled(root)) requireTeam(root);
      } catch (error) {
        agent.cancel({ kind: 'hook', reason: error.message });
        if (root) notice(root, `${item.role.name}: ${error.message} Проверь настройки чата.`);
        return { kind: 'reject' };
      }
    }
    const requests = pending.get(agent);
    if (requests) {
      pending.delete(agent);
      const paused = new Set();
      for (const failure of requests) {
        if (!enabled(agent) || signal.aborted) break;
        const { role, member } = failure.item;
        if (paused.has(role.id)) { notice(agent, `${failure.agent}: замена для роли не подтверждена, работа приостановлена.`); continue; }
        try {
          const text = await enqueue(agent, { agent: failure.agent, message: 'Продолжай после ошибки модели. Проверь состояние и не повторяй выполненные операции.' }, signal, member);
          notice(agent, text + ' Не дублируй задание после предыдущего сообщения об ошибке.');
        } catch (error) {
          paused.add(role.id);
          if (!signal.aborted) notice(agent, `${failure.agent}: ${error.message} Работа приостановлена.`);
        }
      }
    }
    return next();
  });

  ctx.on('team-budget/member', ({ root, childId }) => {
    const item = store.binding(childId);
    if (item?.rootId === root.id) return item.member.budgetMinutes ?? undefined;
  });
  ctx.tools.guard(({ agent, name, arguments: args }) => {
    if (!agent) return;
    const item = store.binding(agent.id);
    if (item) {
      if (!permitted(item.role.mode, name, args)) return `Инструмент ${name} недоступен роли «${item.role.name}». Передай вопрос ведущему.`;
      return;
    }
    if (!launches.includes(name) && name !== 'send_message') return;
    let root;
    try { root = ctx.subagents.rootOf(agent); } catch { return; }
    if (enabled(root) && !(agent !== root && name === 'send_message' && args?.agent === 'lead')) {
      return 'В режиме команды только ведущий назначает исполнителей через team_delegate и team_message.';
    }
  });
  ctx.systemPrompt.section({ name: 'team-composer:policy', order: ctx.systemPrompt.getSectionOrder('TEAM_POLICY') + 1,
    retirement: 'Используй текущие штатные правила делегирования.', interpolate: false,
    text: ({ agent }) => {
      if (!agent) return '';
      const item = store.binding(agent.id);
      if (item) return `Твоя роль: ${item.role.name} (${item.role.mode}). ${item.role.instructions}\nНе делегируй. Сообщай о блокировках ведущему. Не расширяй границы, не повторяй внешние действия. В конце укажи проверенный результат и ограничения.`;
      if (!enabled(agent)) return '';
      return `Командная работа: вместо subagent, subagent_fork, workflow и send_message используй team_delegate и team_message. Вызывай только нужные роли. Описывай задачи и критерии по-русски. Разделяй области правок на доске. При исчерпании времени не создавай замену для обхода лимита.\n${roster(store.read(agent.id), ctx.bail('team-budget/default', { root: agent }))}`;
    }
  });

  // Назначения, полномочия и бюджет изменяет только человек. Инструменты передают лишь задачу и ссылку на роль.
  function register(name, description, parameters, execute) {
    ctx.effect(() => tools.register(defineTool({ name, description, parameters, host: 'independent',
      output: { schema: { type: 'string' }, render: (_, text) => [{ type: 'text', text }] }, execute
    })));
  }
  register('team_roster', 'Показать доступные роли команды и назначения в этом чате.', {}, async (_, { agent }) => {
    requireTeam(agent);
    const summary = roster(store.read(agent.id), ctx.bail('team-budget/default', { root: agent }));
    const presets = ctx.get('agentPresets');
    if (!presets) return summary;
    const engineer = await presets.resolve('engineer').catch(() => undefined);
    const status = !engineer ? 'не подключён' : engineer.broken ? `недоступен: ${engineer.broken}`
      : presets.composedPreset(agent.ctx) === 'engineer' ? 'выбран' : 'доступен для нового чата';
    return `${summary}\nПресет «Инженер»: ${status}.`;
  });
  register('team_delegate', 'Запустить одного исполнителя из состава команды. Дождись его результата перед финальным ответом.', {
    role: { type: 'string', required: true, description: 'Идентификатор роли из team_roster.' },
    description: { type: 'string', required: true, description: 'Краткое название задания на русском языке.' },
    name: { type: 'string', description: 'Уникальное имя участника: a-z, цифры и дефис, до 32 символов.' },
    prompt: { type: 'string', required: true, description: 'Задача, границы ответственности и проверки на русском. Попроси отвечать по-русски.' },
    inherit: { type: 'boolean', description: 'Только при необходимости передать историю чата выбранной модели.' }
  }, async (args, { agent, signal }) => enqueue(agent, args, signal));
  register('team_message', 'Уточнить задание или продолжить работу с тем же участником по его имени.', {
    agent: { type: 'string', required: true }, message: { type: 'string', required: true }
  }, async (args, { agent, signal }) => enqueue(agent, args, signal));
  ctx.tools.include(tools);
  ctx.on('agent/created', ({ agent }) => { sync(agent); });
  ctx.on('agent/disposed', ({ agent }) => { masks.delete(agent); });
  ctx.effect(() => () => {
    lifetime.abort();
    for (const off of masks.values()) off();
    masks.clear();
    failures.clear();
  }, 'team-composer: scopes');
  for (const agent of ctx.agents.list()) sync(agent);
}
