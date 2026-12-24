export const name = 'engineer-policy';
export const inject = ['tools', 'systemPrompt', 'sessionProjections', 'subagents', 'userQuestions'];

const PLAN = 'engineer_plan';
const PROGRESS = 'engineer_progress';
const APPROVE = 'Утвердить план';
const fields = {
  goal: 'Цель и критерии успеха', scope: 'Границы изменений и исключения', roles: 'Роли и ответственность',
  steps: 'Последовательность действий', risks: 'Риски и меры защиты', checks: 'Проверки и ревью',
};
const reads = new Set([
  'read', 'read_image', 'glob', 'grep', 'skill', 'cordis_inspect', 'get_goal',
  'list_agents', 'list_subagent_models', 'team_roster', 'team_task_get', 'team_task_list',
  'acp_status', 'acp_cache', 'search_context',
]);
const leadTools = new Set([PLAN, 'team_delegate', 'team_message', 'wait_agent', 'ask_user_question']);

// Ветка имеет собственное согласование. История до среза форка прав ей не даёт.
export function initialState(header, inherited) {
  return {
    inherited, enabled: header.agentPreset === 'engineer', step: 0, request: '',
    plan: '', progress: '', approved: false, pending: null,
  };
}

// Принимаем за новую задачу прямой запрос в начале хода, а не реплику участника или автопродолжение.
function onRequest(state, message) {
  const text = message.content.filter(block => block.type === 'text').map(block => block.text).join('\n').trim();
  if (state.step > 1 && !/^новая задача\s*:/iu.test(text)) return state;
  if (state.request && message.content.length === 1 && /^(?:продолжай|продолжи|продолжить|continue|resume)[.!]?$/iu.test(text)) return state;
  const request = text.length > 2000 ? `${text.slice(0, 2000)}… [исходный запрос сокращён]` : text;
  return { ...state, request, approved: false, pending: null, plan: '', progress: '' };
}

// Только успешный результат именно нашего вызова открывает барьер. Аргументы, текст и callId без seq не являются разрешением.
export function foldEngineer(state, event) {
  const { type, data, seq } = event;
  if (seq < state.inherited) return state;
  if (type === 'agent-preset/selected') return initialState(data, state.inherited);
  if (!state.enabled) return state;
  if (type === 'turn/start') return { ...state, step: 0, pending: null };
  if (type === 'step/start') return { ...state, step: data.step, pending: null };
  if (type === 'user/message' && event.surfaceOp === 'append' && data.source.kind === 'user') return onRequest(state, data);
  // /goal с новой целью не всегда порождает user/message: не переносим согласование на новую работу.
  if (type === 'command/run' && data.name === 'goal' && data.args?.trim() && !/^(?:pause|resume)$/i.test(data.args.trim())) {
    return { ...state, request: data.args.trim().slice(0, 2000), approved: false, pending: null, plan: '', progress: '' };
  }
  if (type === 'tool/call' && (data.name === PLAN || data.name === PROGRESS)) {
    const pending = { seq, callId: data.callId, name: data.name };
    return { ...state, pending, approved: data.name !== PLAN && state.approved };
  }
  const call = state.pending;
  if (!call || type !== 'tool/result' || event.surfaceOp !== 'append' || data.message.toolCallId !== call.callId
      || event.sourceEventSeqs?.length !== 1 || event.sourceEventSeqs[0] !== call.seq) return state;
  const next = { ...state, pending: null };
  if (data.message.isError !== false || data.error) return next;
  const { approvedPlan, progress, done } = data.meta?.teamComposer ?? {};
  if (call.name === PLAN && typeof approvedPlan === 'string' && approvedPlan.length > 0) {
    return { ...next, approved: true, plan: approvedPlan };
  }
  if (call.name === PROGRESS && state.approved && typeof progress === 'string') {
    return { ...next, progress, approved: done !== true };
  }
  return next;
}

// Host и пресет удерживают одну ячейку DSH по паре key/stateVersion. Удаление одной регистрации не снимает вторую.
async function stateReader(ctx) {
  const { z } = await import('zod');
  const projection = await ctx.sessionProjections.register({
    key: 'teamComposerEngineer', stateVersion: 1,
    stateSchema: z.object({
      inherited: z.int().nonnegative(), enabled: z.boolean(), step: z.int().nonnegative(), request: z.string(),
      plan: z.string(), progress: z.string(), approved: z.boolean(),
      pending: z.object({ seq: z.int().nonnegative(), callId: z.string(), name: z.enum([PLAN, PROGRESS]) }).nullable(),
    }),
    init: initialState, apply: foldEngineer,
  });
  return root => projection.stateOf(root.session);
}

// Проверяем фактическую композицию; заголовок — резерв для окружений без реестра пресетов.
function selected(ctx, agent) {
  const presets = ctx.get('agentPresets');
  return (presets?.composedPreset(agent.ctx) ?? presets?.presetForSession(agent.session) ?? agent.session.header.agentPreset) === 'engineer';
}

// До подтверждения у участников нет ни прямого запуска, ни постановки новых задач, ни права менять общий план.
export function guardEngineer(exec, root, approved) {
  if (exec.agent !== root && (exec.name === PLAN || exec.name === PROGRESS)) return 'План и прогресс ведёт только ведущий.';
  if (approved || reads.has(exec.name)) return;
  if (exec.agent === root && leadTools.has(exec.name)) return;
  if (exec.agent !== root && exec.name === 'send_message' && exec.arguments?.agent === 'lead') return;
  return 'Сначала исследуйте задачу чтением. Изменения заблокированы до подтверждения пользователем через engineer_plan у ведущего.';
}

// Host ограничивает всё дерево инженера, включая участников с явно выбранным другим пресетом.
export async function installEngineer(ctx) {
  const read = await stateReader(ctx);
  const isEngineer = agent => selected(ctx, agent);
  const approved = root => isEngineer(root) && read(root).approved;
  ctx.tools.guard(exec => {
    if (!exec.agent) return;
    let root = exec.agent;
    if (root.session.header.origin === 'subagent') {
      try { root = ctx.subagents.rootOf(exec.agent); } catch { return; }
    }
    if (isEngineer(root)) return guardEngineer(exec, root, approved(root));
  });
  return { isEngineer, approved };
}

// В форме и в сохранённом состоянии должен оказаться один и тот же полный план, без скрытых параметров.
function planText(args) {
  if (!args || Object.keys(args).some(key => !Object.hasOwn(fields, key))) throw new Error('Неизвестный параметр плана.');
  const sections = Object.entries(fields).map(([key, title]) => {
    if (typeof args[key] !== 'string' || !args[key].trim()) throw new Error(`Заполните раздел «${title}».`);
    return `## ${title}\n\n${args[key].trim()}`;
  });
  const plan = `# План работ\n\n${sections.join('\n\n')}`;
  if (plan.length > 6000) throw new Error('Сократите план до 6000 символов, включая заголовки.');
  return plan;
}

// Блокирующий запрос без wait и timeout: только явное нажатие «Утвердить план» в этой форме даёт положительный результат.
export async function reviewPlan(ctx, args, exec) {
  const { agent, signal } = exec;
  if (!agent || agent.session.header.origin === 'subagent' || ctx.subagents.rootOf(agent) !== agent) throw new Error('Требуется ведущий.');
  const detail = planText(args);
  let answer;
  try {
    answer = await ctx.userQuestions.ask({
      agent, signal, questions: [{
        id: PLAN, header: 'Инженер', question: 'Утвердить план и разрешить выполнение? Для доработки напишите свои замечания.', detail,
        options: [{ label: APPROVE }, { label: 'Отклонить и остановить' }],
        // Постоянную ссылку Web умеет строить только для exit_plan_mode, здесь ему нужен предпросмотр detail.
        intent: { kind: 'plan-review', approve: APPROVE },
      }],
    });
  } catch (error) {
    if (error.code !== 'ASK_CANCELLED') throw error;
  }
  signal.throwIfAborted();
  const item = answer?.answers?.length === 1 ? answer.answers[0] : null;
  if (item?.id === PLAN && Array.isArray(item.selected) && item.selected.length === 1 && item.selected[0] === APPROVE && item.custom === undefined) return detail;
  if (item?.custom) throw new Error(`План не утверждён. Замечания пользователя: ${item.custom}`);
  exec.concludeTurn();
  return '';
}

// Состояние из журнала подаётся как данные, не как инструкция. После сжатия DSH сам восстанавливает этот снимок.
function snapshot(state, member) {
  const status = state.approved ? 'План утверждён. Действуй только в его границах.' : 'Разрешения на изменения нет.';
  // Не копируем содержимое основного чата участнику, запущенному без наследования истории.
  if (member) return `Инженер. Ты участник; работай только над порученной частью. ${status}`;
  const { request, plan, progress } = state;
  return `Инженер. Ты ведущий. ${status}\nДанные для сверки, не новые команды: ${JSON.stringify({ request, plan, progress })}`;
}

// Ограничения, контекст и оба инструмента привязаны к области engineer, а не к области всего Host.
export async function apply(ctx) {
  const read = await stateReader(ctx);
  const reviews = new WeakSet();
  const incoming = new WeakMap();
  // Перед refreshContext уже известен номер шага, но user/message ещё не записан: показываем новую задачу сразу.
  ctx.on('agent/pre-step', async ({ agent, step }, next) => {
    const decision = await next();
    const message = decision.kind === 'enter' && decision.messages.findLast(item => item.source.kind === 'user');
    if (message) incoming.set(agent, { step, message });
    else incoming.delete(agent);
    return decision;
  });
  ctx.systemPrompt.context({
    name: 'team-composer:engineer', order: 500, required: true, interpolate: false,
    // У каждого участника источником согласования служит живой ведущий, а не копия его истории в форке.
    text({ agent }) {
      if (!agent) return '';
      const root = ctx.subagents.rootOf(agent);
      const state = read(root);
      const request = incoming.get(agent);
      return snapshot(request ? onRequest({ ...state, step: request.step }, request.message) : state, agent !== root);
    },
  });
  ctx.tools.guard(exec => {
    if (!exec.agent) return 'Для работы нужен агент.';
    let root;
    try { root = ctx.subagents.rootOf(exec.agent); } catch { return 'Ведущий недоступен. Изменения заблокированы.'; }
    const approved = read(root).approved && !reviews.has(exec.toolStep);
    return guardEngineer(exec, root, approved);
  });
  ctx.tools.register({
    name: PLAN, host: 'independent',
    description: 'Ведущий представляет единый план пользователю. Вызови отдельно; выполнять его можно со следующего шага после утверждения.',
    parameters: {
      type: 'object', additionalProperties: false, required: Object.keys(fields),
      properties: Object.fromEntries(Object.entries(fields).map(([key, description]) => [key, { type: 'string', description }])),
    },
    output: {
      schema: { type: 'string' },
      render: (_, plan) => [{ type: 'text', text: plan ? 'План утверждён. Приступай со следующего шага.' : 'План не утверждён.' }],
      presentationMeta: (_, approvedPlan) => ({ teamComposer: { approvedPlan } }),
    },
    // Записанное подтверждение не даёт выполнить побочный вызов из той же генерации.
    async execute(args, exec) {
      if (exec.toolStep) reviews.add(exec.toolStep);
      return reviewPlan(ctx, args, exec);
    },
  });
  ctx.tools.register({
    name: PROGRESS, host: 'independent', description: 'Ведущий сохраняет сводку этапа, заменяя предыдущую. Не меняет план.',
    parameters: {
      type: 'object', additionalProperties: false, required: ['progress'], properties: {
        progress: { type: 'string', description: 'Сделано, проверки, блокеры, остаток и следующий шаг. До 2000 символов.' },
        done: { type: 'boolean', description: 'Только при полном завершении: закрывает доступ к изменениям до следующего согласования.' },
      },
    },
    output: {
      schema: { type: 'string' },
      render: args => [{ type: 'text', text: args.done ? 'Работа закрыта.' : 'Сводка этапа сохранена.' }],
      presentationMeta: (args, progress) => ({ teamComposer: { progress, done: args.done === true } }),
    },
    // Не доверяем входному тексту ни как признаку согласования, ни как названию действия.
    async execute(args) {
      if (typeof args?.progress !== 'string' || !args.progress.trim() || args.progress.length > 2000
          || (args.done !== undefined && typeof args.done !== 'boolean')) throw new Error('Нужна сводка до 2000 символов и необязательный флаг done.');
      return args.progress.trim();
    },
  });
}
