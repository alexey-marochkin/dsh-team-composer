const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { registerHooks } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const { pathToFileURL } = require('node:url');

const bundle = path.resolve(__dirname, '..', 'package.json');
const runtime = process.versions.electron
  ? path.join(path.dirname(process.execPath), 'resources', 'app.asar', 'dsh', 'package.json')
  : bundle;
// И в Desktop, и в CI берём проверяемый пакет из рабочей копии. Профиль не загружается.
registerHooks({
  // Для собственных импортов пакета проверяем штатные exports, не заменяем модуль тестовой копией.
  resolve(specifier, context, next) {
    if (specifier.startsWith('@deepseek-ai/') || specifier === 'zod') {
      return next(specifier, { ...context, parentURL: pathToFileURL(runtime).href });
    }
    if (specifier.startsWith('@devos-dsh/dsh-team-composer/')) {
      return next(specifier, { ...context, parentURL: pathToFileURL(bundle).href });
    }
    return next(specifier, context);
  },
});

test('DSH: реальный пресет, проверка, решение человека, запись плана, повторный вход и новая задача', { timeout: 15000 }, async t => {
  const { Context } = await import('@deepseek-ai/cordis');
  const { default: Loader } = await import('@deepseek-ai/cordis-plugin-loader');
  const { parseEntryYaml } = await import('@deepseek-ai/cordis-plugin-include');
  const { LlmAdapter, createUserMessage } = await import('@deepseek-ai/dsh-llm');
  const { installEngineer } = await import('../engineer.js');
  const [{ insert }] = parseEntryYaml(readFileSync(path.resolve(__dirname, '../cordis.patch.yml'), 'utf8'));
  assert.deepEqual(insert.map(row => row.id), ['team-composer', 'preset-engineer']);
  const { config } = insert[1];
  assert.equal(config.plugins.find(p => p.id === 'compaction').isolate.compaction, true);
  const ctx = new Context();
  t.after(() => ctx.fiber.dispose());
  ctx.provide('workingDirectory', { get: process.cwd, ensure: process.cwd, set() {} });
  await ctx.plugin(Loader, { baseUrl: pathToFileURL(runtime).href });
  for (const name of [
    'session-data-persisted', 'session-store', 'session-projection', 'agent', 'system-prompt', 'tools',
    'tool-registry-native', 'llm', 'agent-loop', 'subagent', 'subagent-spawn-in-process', 'user-questions', 'agent-preset-registry',
  ]) {
    const plugin = await import(`@deepseek-ai/dsh-${name}`);
    await ctx.plugin(plugin.default ?? plugin);
  }
  const policy = await installEngineer(ctx);
  // Урезаем только инфраструктуру Standard, которой нет у тестового Host. Обе новые строки пресета — из YAML.
  const plugins = config.plugins.filter(row => ['persona', 'engineer-policy'].includes(row.id));
  await ctx.agentPresets.register({ ...config, plugins });
  await ctx.agentPresets.register({ id: 'other', plugins: [] });
  const roster = await ctx.agentPresets.list();
  assert.equal(roster.find(row => row.id === 'engineer').broken, undefined);
  const script = [];
  let callId = 0;
  class LocalModel extends LlmAdapter {
    // Поток модели без сети, с обычными сообщениями и настоящими вызовами инструментов через AgentLoop.
    async *stream() {
      const step = script.shift() ?? [];
      for (const [index, [name, args]] of step.entries()) {
        const block = { type: 'tool-call', name, arguments: JSON.stringify(args), id: `test-${++callId}` };
        yield { type: 'block-start', index, blockType: 'tool-call' };
        yield { type: 'tool-call-delta', index, id: block.id, name, argumentsDelta: block.arguments };
        yield { type: 'block-end', index, block };
      }
      yield { type: 'finish', reason: { kind: step.length ? 'tool-calls' : 'stop' } };
    }
  }
  ctx.llm.registerAdapter(['offline'], new LocalModel());
  const writes = [];
  ctx.tools.register({
    name: 'write', description: 'Пробный инструмент без записи на диск', parameters: { type: 'object' },
    output: { schema: { type: 'string' }, render: (_, text) => [{ type: 'text', text }] },
    // Наблюдаем выполнение, а не только вывод предварительной проверки.
    async execute(args) { writes.push(args.value); return 'OK'; },
  });
  // Смонтировать пресет на реальном агенте, в том числе при повторном входе в сеанс.
  const setup = async agentCtx => { await ctx.agentPresets.mount(agentCtx, 'engineer'); };
  const agentOptions = { provider: 'offline', model: 'test' };
  const first = await ctx.agents.create({ sessionId: 'lead', meta: { agentPreset: 'engineer' }, setup, agentOptions });
  const other = await ctx.agents.create({ sessionId: 'ordinary', meta: { agentPreset: 'other' }, agentOptions,
    setup: async agentCtx => { await ctx.agentPresets.mount(agentCtx, 'other'); } });
  assert.equal(policy.isEngineer(first.agent), true);
  assert.equal(policy.isEngineer(other.agent), false);
  assert.equal(ctx.tools.get('engineer_plan', other.agent), undefined);
  assert.ok(ctx.tools.get('engineer_plan', first.agent));
  const plans = [];
  ctx.on('user-questions/request', async ({ agent, questions: [q] }) => {
    assert.equal(policy.approved(agent), false);
    assert.equal(q.intent.kind, 'plan-review');
    plans.push(q.detail);
    return { answers: [{ id: q.id, selected: plans.length === 1 ? [] : [q.intent.approve] }] };
  });
  // Один настоящий пользовательский ход со списком подготовленных шагов модели.
  async function run(agent, text, ...steps) {
    script.push(...steps);
    agent.followup(createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text }] }));
    await agent.whenIdle();
    const events = agent.session.ownEvents();
    const end = events.findLast(event => event.type === 'turn/end');
    assert.equal(end?.data.reason.kind, 'completed', JSON.stringify(end?.data.reason));
    assert.equal(script.length, 0);
  }
  const plan = ['engineer_plan', { goal: 'Цель', scope: 'Один модуль', roles: 'Ведущий', steps: 'Исправить', risks: 'Откат', checks: 'Тест' }];
  // Запускаем участника напрямую через DSH, а не через инструмент ведущего: проверяем собственный барьер ребёнка.
  async function child(name, agentPreset) {
    script.push([plan, ['write', { value: name }]]);
    const activation = await ctx.subagents.startActivation({
      parent: first.agent, name, agentPreset, label: 'Проверка', provider: 'spawn', delivery: 'caller',
      signal: new AbortController().signal, prompt: [{ type: 'text', text: 'Работай' }],
    });
    const result = await activation.result;
    assert.notEqual(result.stopReason, 'error', JSON.stringify(result));
    assert.equal(script.length, 0);
    await activation.dispose();
  }
  await run(other.agent, 'Обычный режим', [['write', { value: 'обычный' }]]);
  await run(first.agent, 'Исходная задача', [['write', { value: 'запрещено' }]], [plan]);
  assert.equal(policy.approved(first.agent), false);
  await child('before');
  await child('before-other', 'other');
  assert.equal(plans.length, 1);
  await run(first.agent, 'Продолжай', [plan, ['write', { value: 'слишком рано' }]],
    [['write', { value: 'разрешено' }]], [['engineer_progress', { progress: 'Тесты прошли' }]]);
  await child('after');
  assert.equal(plans.length, 2);
  assert.equal(policy.approved(first.agent), true);
  assert.deepEqual(writes, ['обычный', 'разрешено', 'after']);
  const seed = first.agent.session.snapshotEvents();
  await first.dispose();
  // Холодное восстановление из ранее записанных событий без создания профиля или хранилища на диске.
  const restored = await ctx.agents.create({ sessionId: 'lead', meta: { agentPreset: 'engineer' }, seed, setup, agentOptions });
  assert.equal(policy.approved(restored.agent), true);
  const view = await ctx.systemPrompt.assemble({ agent: restored.agent, session: restored.agent.session, scope: restored.agent,
    modelSelection: agentOptions });
  const snapshot = view.contexts.find(entry => entry.name === 'team-composer:engineer').text;
  for (const expected of ['Исходная задача', 'Один модуль', 'Тесты прошли']) assert.ok(snapshot.includes(expected), snapshot);
  await run(restored.agent, 'Новая задача', [['write', { value: 'запрещено вновь' }]]);
  assert.equal(policy.approved(restored.agent), false);
  const updated = restored.agent.session.ownEvents().findLast(event => event.type === 'user/message' && event.data.source.kind === 'runtime-context');
  const current = updated.data.source.sections.find(entry => entry.name === 'team-composer:engineer').text;
  assert.match(current, /Новая задача/);
  assert.doesNotMatch(current, /Исходная задача|План утверждён/);
  assert.deepEqual(writes, ['обычный', 'разрешено', 'after']);
  await restored.dispose();
  await other.dispose();
});
