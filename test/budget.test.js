import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyCommand, MAX_MINUTES, parseLimit, turnBudget } from '../budget.js';

test('принимаются только целые минуты в границах адаптера и явный reset', () => {
  assert.equal(parseLimit(' 120 '), 120);
  assert.equal(parseLimit('1'), 1);
  assert.equal(parseLimit('525600'), MAX_MINUTES);
  assert.equal(parseLimit('reset'), null);
  for (const value of ['', '0', '01', '-1', '+5', '2h', '1.5', '1e2', '525601', '∞', '120 180']) {
    assert.equal(parseLimit(value), undefined);
  }
});

// Имитируем только поля штатного журнала, которые влияют на выбор пользователя.
function run(seq, commandId, args, kind = 'user') {
  return { seq, type: 'command/run', data: { name: 'team-budget', args, source: { kind }, commandId } };
}

// Завершение имеет приоритет над временем начала команды.
function done(seq, commandId, kind = 'success') {
  return { seq, type: 'command/done', data: { commandId, kind } };
}

test('игнорируются унаследованные события, иной источник, ошибки и незавершённые изменения', () => {
  const initial = { inheritedEventCount: 2, minutes: null, pending: [] };
  const ignored = [run(0, 'a', '5'), done(1, 'a'), run(2, 'b', '6', 'agent'), done(3, 'b'),
    run(4, 'c', ''), done(5, 'c'), run(6, 'd', '0'), done(7, 'd')];
  assert.equal(ignored.reduce(applyCommand, initial), initial);
  const result = [run(8, 'e', '15'), run(9, 'f', '25'), done(10, 'f', 'error'), done(11, 'e'),
    run(12, 'g', '90')].reduce(applyCommand, initial);
  assert.deepEqual(result, { ...initial, minutes: 15, changedBy: 'e', pending: [{ commandId: 'g', minutes: 90 }] });
  assert.equal([run(13, 'h', 'reset'), done(14, 'h')].reduce(applyCommand, result).minutes, null);
});

test('паузы, ранний срок и исчерпание не создают нового бюджета', () => {
  const policy = { budgetMinutes: 120 };
  const timing = { settledMs: 42 * 60_000, active: { since: 20_000_000 } };
  assert.equal(turnBudget({ settledMs: 0 }, policy), undefined);
  assert.deepEqual(turnBudget(timing, policy), { ...policy, refreshMinutes: 0, deadlineAt: 24_680_000 });
  assert.equal(turnBudget(timing, { ...policy, deadlineAt: 20_000_500 }).deadlineAt, 20_000_500);
  assert.equal(turnBudget(timing, { budgetMinutes: 20 }).deadlineAt, 20_000_000);
  assert.equal(turnBudget(timing, { budgetMinutes: 42 }).deadlineAt, 20_000_000);
});
