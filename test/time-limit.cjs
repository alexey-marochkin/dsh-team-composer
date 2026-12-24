const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync, rmSync, realpathSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { registerHooks } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const { pathToFileURL } = require('node:url');

// Проверяем тот же код на SDK из npm и на компонентах DSH Desktop, без установки в профиль.
const runtime = process.versions.electron
  ? path.join(path.dirname(process.execPath), 'resources', 'app.asar', 'dsh', 'package.json')
  : path.resolve(__dirname, '../package.json');
const { peerDependencies } = require('../package.json');
registerHooks({ resolve(specifier, context, next) {
  if (specifier.startsWith('@deepseek-ai/') || specifier === 'zod') {
    if (context.parentURL?.endsWith('/time-limit.js')) assert.ok(peerDependencies[specifier], specifier);
    return next(specifier, { ...context, parentURL: pathToFileURL(runtime).href });
  }
  return next(specifier, context);
} });

for (const limitMs of [60_000, 500, 750]) {
  const realtime = limitMs === 750;
  test(`DSH: отмена потока через ${limitMs} мс${realtime ? ' по реальным часам' : ''}`, { timeout: 5000 }, async t => {
    const { Context } = await import('@deepseek-ai/cordis');
    const { LlmAdapter } = await import('@deepseek-ai/dsh-llm');
    const { installBudget } = await import('../budget.js');
    const ctx = new Context();
    t.after(() => ctx.fiber.dispose());
    ctx.provide('workingDirectory', { get: process.cwd, ensure: process.cwd, set() {} });
    // Без sessionPersistence сессии, события и штатные проекции остаются в памяти.
    for (const name of [
      'session-data-persisted', 'session-store', 'session-projection', 'agent', 'system-prompt',
      'tools', 'tool-registry-native', 'llm', 'agent-loop', 'subagent', 'subagent-spawn-in-process',
    ]) {
      const plugin = await import(`@deepseek-ai/dsh-${name}`);
      await ctx.plugin(plugin.default ?? plugin);
    }

    const started = Promise.withResolvers();
    class LocalModel extends LlmAdapter {
      // Не выдаём ответ: разбудить поток должен сигнал настоящего AgentLoop.
      async *stream({ signal }) {
        started.resolve(signal);
        await once(signal, 'abort');
        signal.throwIfAborted();
      }
    }
    ctx.llm.registerAdapter(['offline'], new LocalModel());
    const root = await ctx.agents.create({ sessionId: 'root', agentOptions: { provider: 'offline', model: 'test' } });
    ctx.provide('agentTeams', { isEnabled: agent => agent === root.agent });
    if (!realtime) t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: Date.now() });
    const policy = { budgetMinutes: 1 };
    if (limitMs < 60_000) policy.deadlineAt = Date.now() + limitMs;
    await installBudget(ctx, () => policy);

    const activation = await ctx.subagents.startActivation({
      parent: root.agent, provider: 'spawn', delivery: 'caller', signal: new AbortController().signal,
      childId: 'worker', name: 'worker', label: 'Проверка лимита', prompt: [{ type: 'text', text: 'Жди отмены' }],
    });
    const signal = await started.promise;
    const { session } = ctx.agents.get(activation.childId);
    if (realtime) {
      assert.equal(signal.aborted, false);
      await once(signal, 'abort', { signal: AbortSignal.timeout(3000) });
      assert.ok(Date.now() >= policy.deadlineAt);
    } else {
      t.mock.timers.tick(limitMs - 1);
      assert.equal(signal.aborted, false);
      t.mock.timers.tick(1);
    }
    assert.equal(signal.aborted, true);
    assert.equal(signal.reason.kind, 'hook');
    assert.equal((await activation.result).stopReason, 'aborted');
    const end = session.ownEvents().find(event => event.type === 'turn/end');
    assert.deepEqual(end.data.reason, { kind: 'aborted', reason: signal.reason });
    const { values } = ctx.sessionProjections.getProjections(session, ['subagentTiming']);
    if (realtime) assert.ok(end.time >= policy.deadlineAt);
    else assert.equal(values.subagentTiming.settledMs, limitMs);
    await activation.dispose();
    await root.dispose();
  });
}

test('DSH: команда, повторный вход, переключение Team и два независимых чата', { timeout: 10000 }, async t => {
  const { Context } = await import('@deepseek-ai/cordis');
  const { LlmAdapter } = await import('@deepseek-ai/dsh-llm');
  const bundle = await import('../time-limit.js');
  const ctx = new Context();
  const temp = realpathSync(tmpdir());
  const dir = mkdtempSync(path.join(temp, 'dsh-budget-'));
  t.after(async () => {
    await ctx.fiber.dispose();
    assert.equal(realpathSync(dir), dir);
    assert.equal(path.dirname(dir), temp);
    assert.match(path.basename(dir), /^dsh-budget-\w{6}$/);
    rmSync(dir, { recursive: true });
  });
  ctx.provide('workingDirectory', { get: process.cwd, ensure: process.cwd, set() {} });
  for (const name of [
    'session-data-persisted', 'session-store', 'session-persistence-jsonl', 'session-projection',
    'session-query-sqlite', 'agent', 'system-prompt', 'tools', 'tool-registry-native', 'llm', 'agent-loop',
    'commands', 'subagent', 'subagent-spawn-in-process', 'subagent-fork-in-process', 'agent-team',
  ]) {
    const plugin = await import(`@deepseek-ai/dsh-${name}`);
    const config = name === 'session-persistence-jsonl' ? { root: dir, compression: 'none' }
      : name === 'session-query-sqlite' ? { path: ':memory:', openAt: 'never' } : {};
    await ctx.plugin(plugin.default ?? plugin, config);
  }
  const fiber = ctx.plugin(bundle, {});
  await fiber;
  let started = Promise.withResolvers();
  const leadStarted = Promise.withResolvers();
  let calls = 0;
  class LocalModel extends LlmAdapter {
    // Наблюдаем реальный сигнал DSH до ответа провайдера.
    async *stream({ signal, sessionId }) {
      // sendMessage доставляет штатное уведомление родителю; это не запрос проверяемого участника.
      if (sessionId === 'root') leadStarted.resolve(signal);
      else {
        calls++;
        started.resolve({ signal, sessionId });
      }
      await once(signal, 'abort');
      signal.throwIfAborted();
    }
  }
  ctx.llm.registerAdapter(['offline'], new LocalModel());
  const agentOptions = { provider: 'offline', model: 'test' };
  const root = await ctx.agents.create({ sessionId: 'root', agentOptions });
  const other = await ctx.agents.create({ sessionId: 'other', agentOptions });
  const signal = new AbortController().signal;
  const command = async (agent, args = '') => (await ctx.commands.execute(agent, `/team-budget ${args}`, [], signal)).result;
  const policyOf = sessionId => ctx.bail('chatgpt-codex/persistent-budget', { sessionId, model: 'gpt-6.3-astra' });
  assert.match((await command(root.agent)).text, /120 мин/);
  const saved = await command(root.agent, '2');
  assert.equal(saved.kind, 'success');
  assert.match(saved.text, /выключена.*не действует/);
  assert.equal((await command(root.agent, '0')).kind, 'error');
  assert.match((await command(root.agent)).text, /: 2 мин/);
  assert.match((await command(other.agent)).text, /120 мин/);
  assert.equal(calls, 0);
  await root.dispose();
  const resumed = await ctx.agents.resume({ resumeSessionId: 'root', agentOptions });
  const lead = resumed.agent;
  assert.match((await command(lead)).text, /: 2 мин/);
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: Date.now() });
  const beginning = Date.now();
  const work = await ctx.subagents.startActivation({
    parent: lead, provider: 'spawn', delivery: 'caller', signal, name: 'worker',
    label: 'Лимит чата', prompt: [{ type: 'text', text: 'Жди отмены' }],
  });
  const { signal: running } = await started.promise;
  assert.equal(policyOf(work.childId), undefined);
  await ctx.agentTeams.setEnabled(lead, true);
  assert.match((await command(lead)).text, /включена.*действует[\s\S]*reset[\s\S]*очистить очередь/);
  assert.equal(policyOf(lead.id), undefined);
  assert.deepEqual(policyOf(work.childId), { budgetMinutes: 2, refreshMinutes: 0, deadlineAt: beginning + 120_000 });
  t.mock.timers.tick(10000);
  assert.match((await command(lead, '1')).text, /очистить очередь/);
  assert.equal(policyOf(work.childId).deadlineAt, beginning + 60_000);
  await ctx.agentTeams.setEnabled(lead, false);
  assert.equal(policyOf(work.childId), undefined);
  t.mock.timers.tick(49_999);
  await ctx.agentTeams.setEnabled(lead, true);
  assert.equal(running.aborted, false);
  t.mock.timers.tick(1);
  assert.equal(running.aborted, true);
  assert.equal((await work.result).stopReason, 'aborted');
  assert.equal(policyOf(work.childId), undefined);
  assert.equal(lead.status, 'idle');
  assert.ok(lead.session.ownEvents().some(event => JSON.stringify(event).includes('Субагент worker остановлен')));
  const send = () => ctx.subagents.sendMessage(lead, work.childId, [{ type: 'text', text: 'Продолжай' }], { signal });
  const ended = Promise.withResolvers();
  const off = ctx.on('subagent/end', event => { if (event.id === work.childId) ended.resolve(event); });
  await send();
  assert.equal((await ended.promise).stopReason, 'aborted');
  off();
  assert.equal(calls, 1);
  assert.equal(ctx.subagents.capacityOf(lead).running, 0);
  const leadSignal = await leadStarted.promise;
  // Пауза между запусками не списывается. После продления доступна только добавленная минута.
  t.mock.timers.tick(900_000);
  await command(lead, '2');
  started = Promise.withResolvers();
  await send();
  const { signal: continued, sessionId: continuedId } = await started.promise;
  assert.equal(continuedId, work.childId);
  assert.equal(policyOf(work.childId).deadlineAt, Date.now() + 60_000);
  started = Promise.withResolvers();
  const fork = await ctx.subagents.startActivation({
    parent: lead, provider: 'fork', delivery: 'caller', signal, name: 'review',
    label: 'Независимый участник', prompt: [{ type: 'text', text: 'Проверка' }],
  });
  const { signal: parallel, sessionId: parallelId } = await started.promise;
  assert.equal(parallelId, fork.childId);
  assert.equal(policyOf(fork.childId).deadlineAt, Date.now() + 120_000);
  assert.equal((await command(ctx.agents.get(fork.childId), '15')).kind, 'error');
  assert.equal(policyOf(work.childId).deadlineAt, Date.now() + 60_000);
  t.mock.timers.tick(60_000);
  assert.equal(continued.aborted, true);
  assert.equal(parallel.aborted, false);
  await command(lead, '1');
  assert.equal(parallel.aborted, true);
  assert.equal((await fork.result).stopReason, 'aborted');
  let externalSignal;
  ctx.subagents.registerProvider({
    name: 'external-test', capabilities: {}, inheritsParentContext: false,
    async start({ signal }) {
      externalSignal = signal;
      const result = once(signal, 'abort').then(() => ({ stopReason: 'aborted', output: [] }));
      return { id: 'outside', result, async dispose() {} };
    }
  });
  const external = await ctx.subagents.startActivation({
    parent: lead, provider: 'external-test', delivery: 'caller', signal,
    label: 'Провайдер', prompt: [{ type: 'text', text: 'Проверка' }],
  });
  t.mock.timers.tick(59_999);
  assert.equal(externalSignal.aborted, false);
  t.mock.timers.tick(1);
  assert.equal(externalSignal.aborted, true);
  assert.equal((await external.result).stopReason, 'aborted');
  await command(lead, '180');
  assert.match((await command(lead, 'reset')).text, /120 мин.*\n.*очистить очередь/);
  assert.match((await command(lead)).text, /120 мин/);
  started = Promise.withResolvers();
  const unguarded = await ctx.subagents.startActivation({
    parent: lead, provider: 'spawn', delivery: 'caller', signal, name: 'unload',
    label: 'Выгрузка', prompt: [{ type: 'text', text: 'Проверка' }],
  });
  const { signal: remaining } = await started.promise;
  assert.equal(policyOf(unguarded.childId).budgetMinutes, 120);
  assert.equal(leadSignal.aborted, false);
  assert.equal(policyOf(lead.id), undefined);
  await fiber.dispose();
  t.mock.timers.tick(7_200_000);
  assert.equal(remaining.aborted, false);
  await unguarded.dispose();
  await other.dispose();
  await resumed.dispose();
});
