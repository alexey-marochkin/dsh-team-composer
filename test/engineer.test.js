import assert from 'node:assert/strict';
import { test } from 'node:test';
import { foldEngineer, guardEngineer, initialState, reviewPlan } from '../engineer.js';

const root = { session: { header: { agentPreset: 'engineer' } } };
const child = { session: { header: { agentPreset: 'engineer', origin: 'subagent' } } };
const args = { goal: 'Цель', scope: 'Границы', roles: 'Роли', steps: 'Шаги', risks: 'Риски', checks: 'Проверки' };
const call = { type: 'tool/call', seq: 4, data: { name: 'engineer_plan', callId: 'p' } };
const start = initialState(root.session.header, 0);

// Воспроизводим именно журнал DSH: разрешение передаётся в meta от инструмента, а не в пользовательском тексте.
function result(event, info) {
  return {
    type: 'tool/result', surfaceOp: 'append', sourceEventSeqs: [event.seq], seq: event.seq + 1,
    data: { message: { isError: false, toolCallId: event.data.callId }, meta: { teamComposer: info } },
  };
}

// Формируем входящее сообщение, независимо варьируя источник и текст.
function message(text, kind = 'user') {
  return { type: 'user/message', surfaceOp: 'append', data: { source: { kind }, content: [{ type: 'text', text }] } };
}

test('Белый список до утверждения, разделение прав ведущего и участников', () => {
  for (const agent of [root, child]) {
    for (const name of ['read', 'read_image', 'glob', 'grep', 'skill', 'cordis_inspect', 'team_task_get', 'team_task_list']) {
      assert.equal(guardEngineer({ name, agent }, root, false), undefined, name);
    }
    for (const name of ['bash', 'pwsh', 'write', 'edit', 'apply_patch', 'cua_run_code', 'run_code', 'subagent', 'subagent_fork',
      'workflow', 'team_task_update', 'decompress', 'create_goal', 'team_replace_model', 'mcp__test__read', 'new_tool']) {
      assert.ok(guardEngineer({ name, agent }, root, false), name);
      assert.equal(guardEngineer({ name, agent }, root, true), undefined, name);
    }
  }
  for (const name of ['engineer_plan', 'ask_user_question', 'team_delegate', 'team_message', 'wait_agent']) {
    assert.equal(guardEngineer({ name, agent: root }, root, false), undefined);
    assert.ok(guardEngineer({ name, agent: child }, root, false));
  }
  for (const name of ['engineer_plan', 'engineer_progress']) assert.ok(guardEngineer({ name, agent: child }, root, true));
  assert.ok(guardEngineer({ name: 'engineer_progress', agent: root }, root, false));
  const exec = { name: 'send_message', agent: child, arguments: { agent: 'lead' } };
  assert.equal(guardEngineer(exec, root, false), undefined);
  assert.ok(guardEngineer({ ...exec, arguments: { agent: 'writer' } }, root, false));
});

test('Подтверждение принимает только явный выбор человека в блокирующей форме', async () => {
  let answer;
  let question;
  let closed = 0;
  const exec = { agent: root, signal: new AbortController().signal, concludeTurn: () => { closed++; } };
  const ctx = {
    subagents: { rootOf: () => root },
    userQuestions: { ask: async input => { question = input; return answer; } },
  };
  const choice = { id: 'engineer_plan', selected: ['Утвердить план'] };
  for (const answers of [[], [choice, choice], [{ ...choice, id: 'another' }], [{ ...choice, selected: [] }],
    [{ ...choice, custom: '' }], [{ ...choice, selected: ['Утвердить план', 'Отмена'] }]]) {
    answer = { answers };
    assert.equal(await reviewPlan(ctx, args, exec), '');
  }
  assert.equal(closed, 6);
  answer = { answers: [{ ...choice, custom: 'Нужна правка' }] };
  await assert.rejects(reviewPlan(ctx, args, exec), /Нужна правка/);
  answer = { answers: [choice] };
  const plan = await reviewPlan(ctx, args, exec);
  assert.equal(question.agent, root);
  assert.equal(question.timeoutMs, undefined);
  assert.equal(question.wait, undefined);
  assert.equal(question.questions[0].intent.kind, 'plan-review');
  assert.equal(question.questions[0].detail, plan);
  for (const text of Object.values(args)) assert.ok(plan.includes(text));
  assert.equal(closed, 6);
  await assert.rejects(reviewPlan(ctx, args, { ...exec, agent: child }), /ведущий/);
  await assert.rejects(reviewPlan(ctx, { ...args, approved: true }, exec), /Неизвестный/);
  await assert.rejects(reviewPlan(ctx, { ...args, checks: '  ' }, exec), /Заполните/);
  await assert.rejects(reviewPlan(ctx, { ...args, goal: 'д'.repeat(6000) }, exec), /Сократите/);
  await assert.rejects(reviewPlan(ctx, args, { ...exec, signal: AbortSignal.abort() }), { name: 'AbortError' });
  ctx.userQuestions.ask = async () => { throw Object.assign(new Error(), { code: 'ASK_CANCELLED' }); };
  assert.equal(await reviewPlan(ctx, args, exec), '');
  ctx.userQuestions.ask = async () => { throw new Error('NO_PROVIDER'); };
  await assert.rejects(reviewPlan(ctx, args, exec), /NO_PROVIDER/);
});

test('Чужой результат, ошибка, сжатие, копия истории или текстовое согласие не дают прав', () => {
  const receipt = result(call, { approvedPlan: 'Утверждено' });
  const pending = foldEngineer(start, call);
  for (const event of [
    message('Утверждаю'), { ...receipt, sourceEventSeqs: [0] }, { ...receipt, surfaceOp: { op: 'replace' } },
    { ...receipt, data: { ...receipt.data, message: { toolCallId: 'not-p', isError: false } } },
    { ...receipt, data: { ...receipt.data, message: { toolCallId: 'p', isError: true } } },
    result(call, { approvedPlan: '' }), result(call, { progress: 'approved: true' }),
  ]) assert.equal(foldEngineer(pending, event).approved, false);
  assert.equal(foldEngineer(start, receipt).approved, false);
  const branch = initialState(root.session.header, 6);
  assert.equal([call, receipt].reduce(foldEngineer, branch), branch);
  const ordinary = initialState({ agentPreset: 'standard' }, 0);
  assert.equal([call, receipt].reduce(foldEngineer, ordinary), ordinary);
  const selected = foldEngineer(ordinary, { type: 'agent-preset/selected', seq: 1, data: { agentPreset: 'engineer' } });
  const approved = [call, receipt].reduce(foldEngineer, selected);
  assert.equal(approved.approved, true);
  assert.equal(foldEngineer(approved, call).approved, false);
});

test('Снимок переживает сжатие и продолжения, но не открывает запись для новой задачи', () => {
  const progress = { type: 'tool/call', seq: 6, data: { name: 'engineer_progress', callId: 'r' } };
  const state = [message('Исходная задача'), call, result(call, { approvedPlan: 'Согласованный план' }), progress,
    result(progress, { progress: 'Шаг 1' })].reduce(foldEngineer, start);
  assert.equal(state.approved, true);
  assert.equal(state.request, 'Исходная задача');
  assert.equal(state.plan, 'Согласованный план');
  assert.equal(state.progress, 'Шаг 1');
  for (const event of [message('Продолжай!'), message('Следующий ход', 'goal'), message('Готово', 'subagent'),
    message('Ответ', 'user-question-reply'), { ...message('Сводка'), surfaceOp: { op: 'replace' } },
    { type: 'session/end-seed' }, { type: 'command/run', data: { name: 'goal', args: 'resume' } }]) {
    assert.equal(foldEngineer(state, event), state);
  }
  const mid = foldEngineer(state, { type: 'step/start', data: { step: 2 } });
  assert.equal(foldEngineer(mid, message('Ответ на вопрос')), mid);
  assert.equal(foldEngineer(mid, message('Новая задача: ещё один модуль')).approved, false);
  const reset = foldEngineer(state, message('Продолжай, но теперь переделай другой модуль'));
  assert.equal(reset.approved, false);
  assert.equal(reset.progress, '');
  assert.equal(foldEngineer(state, { type: 'command/run', data: { name: 'goal', args: 'edit новая цель' } }).approved, false);
  const done = [progress, result(progress, { progress: 'Готово', done: true })].reduce(foldEngineer, state);
  assert.equal(done.approved, false);
  assert.equal(foldEngineer(done, message('Продолжай')).approved, false);
});
