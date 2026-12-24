const assert = require('node:assert/strict');
const { mkdtempSync, rmSync, realpathSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { registerHooks } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const { pathToFileURL } = require('node:url');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');

// В Desktop используем поставку хоста, в CI — версию SDK из lock-файла. Профиль не загружается.
const runtime = process.versions.electron
  ? path.join(path.dirname(process.execPath), 'resources', 'app.asar', 'dsh', 'package.json')
  : path.resolve(__dirname, '../package.json');
const { peerDependencies } = require('../package.json');
registerHooks({ resolve(specifier, context, next) {
  if (specifier.startsWith('@deepseek-ai/') || specifier === 'zod') {
    if (/dsh-team-composer\/[^/]+\.js$/.test(context.parentURL ?? '')) assert.ok(peerDependencies[specifier.split('/pipeline')[0]], specifier);
    return next(specifier, { ...context, parentURL: pathToFileURL(runtime).href });
  }
  if (specifier.startsWith('@devos-dsh/dsh-team-composer/')) {
    return next(specifier, { ...context, parentURL: pathToFileURL(path.resolve(__dirname, '../package.json')).href });
  }
  return next(specifier, context);
} });

// Ожидаем фактическое событие DSH, а не произвольное время запуска агента.
async function until(condition, message) {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > 2400) assert.fail(message());
    await delay(5);
  }
}

test('DSH Desktop: настройки → делегирование → лимит роли → продолжение и замена модели', { timeout: 15000 }, async t => {
  const { Context } = await import('@deepseek-ai/cordis');
  const { LlmAdapter, createUserMessage } = await import('@deepseek-ai/dsh-llm');
  const { defineTool } = await import('@deepseek-ai/dsh-tools');
  const { DomainFacility } = await import('@deepseek-ai/dsh-storage-domain');
  const { JsonStorageBackend } = await import('@deepseek-ai/dsh-storage-json');
  const bundle = await import('../index.js');
  const ctx = new Context();
  const temp = realpathSync(tmpdir());
  const dir = mkdtempSync(path.join(temp, 'dsh-composer-'));
  const backend = new JsonStorageBackend(dir);
  t.after(async () => {
    await ctx.fiber.dispose();
    await backend.close();
    assert.equal(realpathSync(dir), dir);
    assert.equal(path.dirname(dir), temp);
    assert.match(path.basename(dir), /^dsh-composer-\w{6}$/);
    rmSync(dir, { recursive: true });
  });
  ctx.provide('workingDirectory', { get: process.cwd, ensure: process.cwd, set() {} });
  for (const name of [
    'session-data-persisted', 'session-store', 'session-persistence-jsonl', 'session-projection',
    'session-query-sqlite', 'agent', 'system-prompt', 'tools', 'tool-registry-native', 'llm', 'agent-loop',
    'commands', 'subagent', 'subagent-spawn-in-process', 'subagent-fork-in-process', 'agent-team', 'user-questions',
  ]) {
    const plugin = await import(`@deepseek-ai/dsh-${name}`);
    const config = name === 'session-persistence-jsonl' ? { root: dir, compression: 'none' }
      : name === 'session-query-sqlite' ? { path: ':memory:', openAt: 'never' } : {};
    await ctx.plugin(plugin.default ?? plugin, config);
  }
  const provider = 'chatgpt-codex';
  const model = 'gpt-6.3-astra';
  const otherModel = 'test-alternative';
  const third = { provider: 'local-lab', model: 'lab/small' };
  const routes = [{ provider, model }, { provider, model: otherModel }];
  let selectionEnabled = true;
  let catalogReads = 0;
  const answers = [];
  let endpoint;
  ctx.provide('storageDomain', new DomainFacility({ storage: { backend: { get: () => backend } }, emit() {} }, { backend: 'json' }));
  ctx.provide('connection', { fetch: { register(spec) { endpoint = spec; } } });
  ctx.provide('subagentModelSelection', { allowedRoutes: () => selectionEnabled ? routes : undefined });
  let decline = false;
  ctx.on('user-questions/request', async ({ questions, agent }) => {
    const q = questions[0];
    answers.push([agent.id, q.question]);
    if (q.intent?.kind === 'plan-review') return { answers: [{ id: q.id, selected: [q.intent.approve] }] };
    const label = decline ? q.options[0].label : q.options.find(o => o.label.includes(otherModel) && o.label.endsWith('high'))?.label;
    return { answers: [{ id: q.id, selected: [label] }] };
  });
  const calls = [];
  const engineerSteps = [];
  const ended = [];
  const errors = [];
  let quota = false;
  ctx.on('subagent/end', event => ended.push(event));
  ctx.on('session/event', (session, event) => {
    if (event.type === 'turn/end' && event.data.reason.kind === 'error') errors.push(event.data.reason.error);
  }, { global: true });
  const diagnostics = () => JSON.stringify({ calls: calls.map(c => [c.id, c.effort]), ended, errors, answers });
  class LocalModel extends LlmAdapter {
    // У двух провайдеров совпадает ID модели, но не права и не доступные уровни.
    providerInfo(id) {
      return { id, name: id === third.provider ? 'Лаборатория' : id };
    }
    async listModels(id) {
      catalogReads++;
      if (id === 'offline') throw new Error('Внутренняя ошибка адаптера');
      const ids = id === provider ? [model] : id === third.provider ? [model, third.model, 'broken'] : ['second'];
      return ids.map(key => ({ provider: id, id: key, name: key === third.model ? 'Малая' : key }));
    }
    // Маршруты доступны штатному LlmRuntime, но не выходят в сеть.
    async resolveModel(provider, id) {
      if (id === 'broken') throw new Error('Не удалось получить уровни');
      if (provider === third.provider) return { provider, id, name: id };
      return { provider, id, name: id, reasoning: { efforts: ['high', 'xhigh', 'persistent'].map(id => ({ id, name: id })) } };
    }
    // Только неуспешная попытка генерирует ровно один отказ; ведущий всегда отвечает без платных запросов.
    async *stream(options) {
      const { sessionId: id, signal, model: selected, reasoningEffort: effort } = options;
      if (id === 'eng-root' && engineerSteps.length) {
        const block = engineerSteps.shift();
        yield { type: 'block-start', index: 0, blockType: 'tool-call' };
        yield { type: 'tool-call-delta', index: 0, id: block.id, name: block.name, argumentsDelta: block.arguments };
        yield { type: 'block-end', index: 0, block };
        yield { type: 'finish', reason: { kind: 'tool-calls' } };
        return;
      }
      if (!['root', 'ptc', 'eng-root'].includes(id)) {
        calls.push({ id, selected, effort, options, signal, budget: ctx.bail('chatgpt-codex/persistent-budget', { sessionId: id }) });
        if (quota && selected === model) {
          quota = false;
          yield { type: 'finish', reason: { kind: 'error', failure: { status: 429, message: 'quota', code: 'QUOTA' } } };
          return;
        }
        await once(signal, 'abort');
        signal.throwIfAborted();
      }
      yield { type: 'block-start', index: 0, blockType: 'text' };
      yield { type: 'text-delta', index: 0, text: 'ok' };
      yield { type: 'block-end', index: 0, block: { type: 'text', text: 'ok' } };
      yield { type: 'finish', reason: { kind: 'stop' } };
    }
  }
  ctx.llm.registerAdapter([provider, 'second-lab', third.provider, 'offline'], new LocalModel());
  const executed = [];
  for (const name of ['subagent', 'subagent_fork', 'workflow', 'send_message', 'write', 'pwsh', 'read', 'plugin_manager']) {
    ctx.tools.register(defineTool({ name, description: 'Пробный инструмент', host: 'independent', parameters: {},
      output: { schema: { type: 'string' }, render: (_, text) => [{ type: 'text', text }] },
      async execute() { executed.push(name); return 'done'; }
    }));
  }
  const main = ctx.plugin(bundle, {});
  await main;
  assert.equal(endpoint.path, '/api/team-composer');
  const root = await ctx.agents.create({ sessionId: 'root', agentOptions: { provider, model, reasoningEffort: 'high' } });
  const agent = root.agent;
  const signal = new AbortController().signal;
  assert.ok(ctx.commands.find(agent, 'team-budget'), 'Нужен таймер без установки второго пакета');
  let counter = 0;
  // Все вызовы проходят штатный конвейер DSH с видимостью, схемами и guard.
  async function invoke(agent, name, args = {}, expectError = false) {
    const call = { type: 'tool-call', id: `test-${++counter}`, name, arguments: JSON.stringify(args) };
    const response = await ctx.tools.execute({ agent, signal, calls: [call] });
    const { result } = response.results[0];
    assert.equal(result.isError, expectError, `${name}: ${JSON.stringify(result)}`);
    return result.isError ? result.content[0].text : result.value;
  }
  // Проверяем настоящий HTTP-обработчик с запросами Fetch API, без публикации временного порта.
  async function api(params, code = 200) {
    const request = new Request(`http://localhost${endpoint.path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params) });
    const output = await endpoint.fetch(request);
    const data = await output.json();
    assert.equal(output.status, code, data.error);
    return data;
  }
  await invoke(agent, 'team_delegate', {}, true);
  await invoke(agent, 'subagent');
  assert.equal((await api({ action: 'check', sessionId: 'root' })).compatible, true);
  assert.equal((await api({ action: 'check', sessionId: 'cold', presetId: 'minimal' })).compatible, false);
  await ctx.agentTeams.setEnabled(agent, true);
  for (const name of ['subagent', 'subagent_fork', 'workflow', 'send_message']) await invoke(agent, name, {}, true);
  assert.match(await invoke(agent, 'team_roster'), /developer/);
  const get = () => api({ action: 'get', sessionId: 'root' });
  const save = ({ revision, chatRevision, chat }, code) => api({ action: 'save', sessionId: 'root', revision, chatRevision, chat }, code);
  assert.equal(catalogReads, 0);
  const original = await get();
  assert.equal(original.budgetMinutes, 120);
  assert.deepEqual(original.models.filter(m => m.allowed).map(m => m.model), [model, otherModel]);
  assert.deepEqual([...new Set(original.models.map(m => m.provider))], [provider, 'second-lab', third.provider]);
  assert.deepEqual(original.models.filter(m => m.provider === third.provider).map(m => [m.model, m.allowed, m.efforts]),
    [[model, false, []], [third.model, false, []]]);
  const lab = original.models.find(m => m.model === third.model);
  assert.deepEqual([lab.providerName, lab.name], ['Лаборатория', 'Малая']);
  assert.equal(original.catalogPartial, true);
  assert.doesNotMatch(JSON.stringify(original), /Внутренняя ошибка адаптера|Не удалось получить уровни/);
  const refreshed = await api({ action: 'catalog', sessionId: 'root' });
  assert.deepEqual(refreshed, { models: original.models, catalogPartial: true, parentModel: { provider, model } });
  selectionEnabled = false;
  assert.deepEqual((await get()).models.filter(m => m.allowed).map(m => m.model), [model]);
  const noChat = await api({ action: 'get' });
  assert.ok(noChat.models.some(m => m.provider === third.provider));
  assert.ok(noChat.models.every(m => !m.allowed));
  selectionEnabled = true;
  const config = structuredClone(original);
  // Вариант в чате отличается от основного. Запуски и замена по квоте должны касаться только его.
  const normal = { parallel: original.chat.parallel, persistent: original.chat.persistent, members: original.chat.members };
  const economy = { parallel: 1, persistent: 1, members: [{ ...normal.members[1], model: otherModel, budgetMinutes: 10 }] };
  config.chat.profile = 'autonomous';
  config.chat.variants = { normal, economy };
  config.chat.parallel = 2;
  config.chat.persistent = 1;
  Object.assign(config.chat.members[1], { budgetMinutes: 5, effort: 'persistent' });
  Object.assign(config.chat.members[2], { effort: 'persistent' });
  await save(config);
  assert.deepEqual((await get()).chat, config.chat);
  await save(original, 409);
  assert.deepEqual((await api({ action: 'get', sessionId: 'other' })).chat, original.chat);
  const start = (role, name, inherit = false, fail = false) => invoke(agent, 'team_delegate', { name, role, inherit, prompt: 'Проверь назначение', description: 'Проверка роли' }, fail);
  await start('missing', 'wrong', false, true);
  await start('developer', 'dev');
  await until(() => calls.length >= 1, diagnostics);
  assert.equal(calls[0].effort, 'persistent');
  assert.equal(calls[0].budget.budgetMinutes, 5);
  assert.equal(calls[0].budget.refreshMinutes, 0);
  assert.match(JSON.stringify(calls[0].options.messages), /Твоя роль: Разработчик/);
  const developer = ctx.agents.get(calls[0].id);
  await invoke(developer, 'write');
  await invoke(developer, 'plugin_manager', {}, true);
  assert.match(await start('tester', 'test', false, true), /Persistent/);
  await start('architect', 'arch', true);
  await until(() => calls.length >= 2, diagnostics);
  assert.equal(calls[1].effort, 'xhigh');
  assert.equal(calls[1].budget.budgetMinutes, 120);
  const architect = ctx.agents.get(calls[1].id);
  await invoke(architect, 'read');
  for (const name of ['pwsh', 'write', 'team_delegate', 'plugin_manager']) await invoke(architect, name, {}, true);
  assert.match(await start('reviewer', 'review', false, true), /Лимит команды/);
  assert.deepEqual(executed, ['subagent', 'write', 'read']);
  developer.cancel({ kind: 'parent' });
  architect.cancel({ kind: 'parent' });
  await until(() => ended.length === 2 && agent.status === 'idle', diagnostics);
  const edited = await get();
  Object.assign(edited.chat.members[1], { effort: 'high', budgetMinutes: 12 });
  await save(edited);
  await invoke(agent, 'team_message', { agent: 'dev', message: 'Проверка возобновления.' });
  await until(() => calls.length === 3, diagnostics);
  assert.equal(calls[2].id, calls[0].id);
  assert.equal(calls[2].effort, 'high');
  assert.equal(calls[2].budget.budgetMinutes, 12);
  ctx.agents.get(calls[2].id).cancel({ kind: 'parent' });
  await until(() => ended.length === 3 && agent.status === 'idle', diagnostics);
  quota = true;
  await start('reviewer', 'review');
  await until(() => calls.length >= 5, diagnostics);
  assert.equal(answers.length, 1);
  assert.equal(answers[0][0], 'root');
  assert.equal(calls[4].id, calls[3].id);
  assert.equal(calls[4].selected, otherModel);
  assert.equal((await get()).chat.members[3].model, otherModel);
  assert.deepEqual((await get()).chat.variants, { normal, economy });
  assert.equal((await get()).library.templates[0].members[3].model, model);
  ctx.agents.get(calls[4].id).cancel({ kind: 'parent' });
  await until(() => ended.length === 5 && agent.status === 'idle', diagnostics);
  await ctx.agentTeams.setEnabled(agent, false);
  await invoke(agent, 'subagent');
  await invoke(agent, 'team_roster', {}, true);
  await ctx.agentTeams.setEnabled(agent, true);
  // Проверка в отдельной композиции PTC: у ведущего остаётся только run_code, у ревьюера — прямое чтение.
  const { default: Loader } = await import('@deepseek-ai/cordis-plugin-loader');
  await ctx.plugin(Loader, { baseUrl: pathToFileURL(runtime).href });
  await ctx.plugin((await import('@deepseek-ai/dsh-agent-preset-registry')).default);
  ctx.provide('ptcRuntime', { language: 'typescript', executionInstructions: 'test' });
  await ctx.agentPresets.register({ id: 'ptc', plugins: [
    { id: 'tool-subagent', name: '@deepseek-ai/dsh-tool-subagent', config: { provider: 'spawn', toolName: 'subagent' } },
    { id: 'ptc', name: '@deepseek-ai/dsh-tool-registry-ptc' },
  ] });
  assert.equal((await ctx.agentPresets.resolve('ptc')).broken, undefined);
  const ptc = await ctx.agents.create({ sessionId: 'ptc', meta: { agentPreset: 'ptc' }, agentOptions: { provider, model },
    setup: async scoped => { await ctx.agentPresets.mount(scoped, 'ptc'); } });
  await ctx.agentTeams.setEnabled(ptc.agent, true);
  assert.deepEqual(ctx.tools.getAll(ptc.agent).map(t => t.name), ['run_code']);
  const delegate = ctx.tools.get('team_delegate', agent);
  assert.ok(delegate);
  await delegate.execute({ role: 'reviewer', name: 'read-ptc', prompt: 'Только проверь', description: 'Проверка PTC' }, { agent: ptc.agent, signal });
  await until(() => calls.length >= 6, diagnostics);
  const reader = ctx.agents.get(calls[5].id);
  assert.ok(ctx.tools.get('read', reader));
  assert.equal(ctx.tools.get('run_code', reader), undefined);
  await invoke(reader, 'read');
  await invoke(reader, 'write', {}, true);
  reader.cancel({ kind: 'parent' });
  await until(() => ended.length === 6 && ptc.agent.status === 'idle', diagnostics);
  // Неудача «Авто» и отказ в штатном диалоге не дают разрешения на подмену модели или новый запрос.
  const changed = await api({ action: 'get', sessionId: 'ptc' });
  changed.chat.members[3].effort = '';
  const before = await api({ action: 'save', sessionId: 'ptc', chat: changed.chat,
    revision: changed.revision, chatRevision: changed.chatRevision });
  decline = true;
  quota = true;
  await delegate.execute({ role: 'reviewer', name: 'pause', prompt: 'Только проверь', description: 'Проверка отмены' }, { agent: ptc.agent, signal });
  await until(() => ended.length >= 7 && answers.length >= 2 && ptc.agent.status === 'idle', diagnostics);
  assert.equal(answers[1][0], 'ptc');
  assert.equal(calls.length, 7);
  assert.equal(calls[6].effort, undefined);
  const after = await api({ action: 'get', sessionId: 'ptc' });
  assert.equal(after.chatRevision, before.chatRevision);
  assert.deepEqual(after.chat, before.chat);
  await ptc.dispose();
  // Одновременно включаем настоящий барьер плана, назначение ролей и таймер в одном агентном дереве.
  await ctx.agentPresets.register({ id: 'engineer', plugins: [
    { id: 'tool-subagent', name: '@deepseek-ai/dsh-tool-subagent', config: { provider: 'spawn', toolName: 'subagent' } },
    { id: 'engineer-policy', name: '@devos-dsh/dsh-team-composer/engineer' },
  ] });
  const preset = await ctx.agentPresets.resolve('engineer');
  assert.equal(preset.broken, undefined);
  const engineer = await ctx.agents.create({ sessionId: 'eng-root', meta: { agentPreset: 'engineer' }, agentOptions: { provider, model },
    setup: async scoped => { await ctx.agentPresets.mount(scoped, 'engineer'); } });
  await ctx.agentTeams.setEnabled(engineer.agent, true);
  assert.match(await invoke(engineer.agent, 'team_roster'), /Инженер.*выбран/);
  const developerArgs = { role: 'developer', name: 'engineer-dev', prompt: 'Пробный запуск', description: 'Проверка полномочий' };
  assert.match(await invoke(engineer.agent, 'team_delegate', developerArgs, true), /engineer_plan/);
  await invoke(engineer.agent, 'team_delegate', { ...developerArgs, role: 'architect', name: 'engineer-arch' });
  await until(() => calls.length >= 8, diagnostics);
  const beforeApproval = ctx.agents.get(calls[7].id);
  await invoke(beforeApproval, 'read');
  await invoke(beforeApproval, 'write', {}, true);
  beforeApproval.cancel({ kind: 'parent' });
  await until(() => ended.length === 8 && engineer.agent.status === 'idle', diagnostics);
  engineerSteps.push({ type: 'tool-call', name: 'engineer_plan', id: 'plan', arguments: JSON.stringify({
    goal: 'Проверить допуск', scope: 'Изолированный Host', roles: 'Разработчик', steps: 'Делегировать', risks: 'Без сети', checks: 'Проверить права',
  }) }, { type: 'tool-call', name: 'team_delegate', id: 'developer', arguments: JSON.stringify(developerArgs) });
  engineer.agent.followup(createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'Проверка инженера.' }] }));
  await until(() => calls.length >= 9, diagnostics);
  assert.equal(answers.length, 3);
  assert.equal(answers[2][0], 'eng-root');
  const afterApproval = ctx.agents.get(calls[8].id);
  assert.equal(calls[8].effort, 'high');
  assert.equal(calls[8].budget.budgetMinutes, 120);
  await invoke(afterApproval, 'write');
  await invoke(afterApproval, 'team_delegate', developerArgs, true);
  afterApproval.cancel({ kind: 'parent' });
  await until(() => ended.length === 9 && engineer.agent.status === 'idle', diagnostics);
  // После подключения реестра пресетов делегируем из совместимого чата «Инженер», а не из начального standalone.
  const latest = await get();
  const template = { ...latest.chat, profile: 'economy', ...economy, variants: { normal,
    autonomous: { members: latest.chat.members, parallel: 2, persistent: 1 } } };
  latest.library.templates[0] = template;
  await api({ action: 'save', library: latest.library, revision: latest.revision, chatRevision: 0 });
  assert.deepEqual((await get()).chat, latest.chat);
  assert.deepEqual((await api({ action: 'get', sessionId: 'new' })).chat, template);
  const pinned = await api({ action: 'get', sessionId: 'eng-root' });
  assert.deepEqual(pinned.chat, original.chat);
  await api({ action: 'save', sessionId: 'eng-root', chat: template, revision: pinned.revision, chatRevision: pinned.chatRevision });
  assert.doesNotMatch(await invoke(engineer.agent, 'team_roster'), /architect|reviewer/);
  await invoke(engineer.agent, 'team_delegate', { ...developerArgs, role: 'architect', name: 'not-in-economy' }, true);
  await invoke(engineer.agent, 'team_delegate', { ...developerArgs, name: 'economy-dev' });
  await until(() => calls.length === 10, diagnostics);
  assert.equal(calls[9].selected, otherModel);
  assert.equal(calls[9].budget.budgetMinutes, 10);
  ctx.agents.get(calls[9].id).cancel({ kind: 'parent' });
  await until(() => ended.length === 10 && engineer.agent.status === 'idle', diagnostics);
  // Сохранение не выдаёт прав. Разрешение только одной пары открывает запуск, отзыв снова его блокирует.
  const eng = () => api({ action: 'get', sessionId: 'eng-root' });
  const changedRoute = await eng();
  Object.assign(changedRoute.chat.members[0], third, { effort: '' });
  await api({ action: 'save', sessionId: 'eng-root', chat: changedRoute.chat,
    revision: changedRoute.revision, chatRevision: changedRoute.chatRevision });
  assert.deepEqual((await eng()).chat, changedRoute.chat);
  assert.equal((await eng()).models.find(m => m.model === third.model).allowed, false);
  await invoke(engineer.agent, 'team_delegate', { ...developerArgs, name: 'before-grant' }, true);
  assert.equal(calls.length, 10);
  assert.equal(routes.length, 2);
  routes.push(third);
  assert.deepEqual((await eng()).models.filter(m => m.provider === third.provider).map(m => m.allowed), [false, true]);
  await invoke(engineer.agent, 'team_delegate', { ...developerArgs, name: 'after-grant' });
  await until(() => calls.length === 11, diagnostics);
  assert.deepEqual([calls[10].options.provider, calls[10].selected, calls[10].effort], [third.provider, third.model, undefined]);
  ctx.agents.get(calls[10].id).cancel({ kind: 'parent' });
  await until(() => ended.length === 11 && engineer.agent.status === 'idle', diagnostics);
  routes.pop();
  await invoke(engineer.agent, 'team_message', { agent: 'after-grant', message: 'Не запускать после отзыва.' }, true);
  assert.equal(calls.length, 11);
  await engineer.dispose();
  await main.dispose();
  await invoke(agent, 'subagent');
  assert.equal(ctx.commands.find(agent, 'team-budget'), undefined);
  // Ранее установленный таймер остаётся владельцем команды и не теряет свои настройки при выгрузке.
  const timer = ctx.plugin(await import('../time-limit.js'), { budgetMinutes: 45 });
  await timer;
  const previous = ctx.commands.find(agent, 'team-budget');
  const again = ctx.plugin(bundle, {});
  await again;
  assert.equal(ctx.commands.find(agent, 'team-budget'), previous);
  assert.equal((await get()).budgetMinutes, 45);
  await again.dispose();
  assert.equal(ctx.commands.find(agent, 'team-budget'), previous);
  await timer.dispose();
  await root.dispose();
});
