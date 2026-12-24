import Schema from '@deepseek-ai/schemastery';
import { createUserMessage } from '@deepseek-ai/dsh-llm';
import { z } from 'zod';
import { applyCommand, installBudget, MAX_MINUTES, parseLimit } from './budget.js';

export const name = 'team-budget';
export const inject = ['agents', 'agentTeams', 'subagents', 'sessionProjections', 'commands'];
export const Config = Schema.object({
  budgetMinutes: Schema.natural().min(1).max(MAX_MINUTES).default(120)
    .description('Лимит активных минут каждого субагента в командном режиме.')
});

const warning = 'Снижение лимита (в том числе через reset) может сразу остановить ход и очистить очередь сообщений субагента.';
const minutes = z.number().int().min(1).max(MAX_MINUTES).nullable();
const projection = {
  key: 'teamBudget', stateVersion: 1,
  stateSchema: z.object({
    inheritedEventCount: z.number().int().nonnegative(), minutes, changedBy: z.string().optional(),
    pending: z.array(z.object({ commandId: z.string(), minutes }))
  }),
  init: (_, inheritedEventCount) => ({ inheritedEventCount, minutes: null, pending: [] }),
  apply: applyCommand
};

// Ведущий получит причину вместе со штатным завершением субагента, без отдельного пробуждения.
function notifyLead(root, member, reason) {
  const summary = `Субагент ${member} остановлен по времени.`;
  root.inject(createUserMessage({
    source: { kind: 'team-budget', form: 'notice', summary: summary.slice(0, 120) },
    content: [{ type: 'text', text: `${summary} ${reason} Работу нельзя считать завершённой. Проверь частичный результат и сообщи пользователю. Не обходи лимит повторным запуском.` }]
  }));
}

// Сохранение выполняет реестр команд DSH; только успешный command/done меняет проекцию.
export async function apply(ctx, config) {
  const settings = await ctx.sessionProjections.register(projection);
  const limit = root => settings.stateOf(root.session).minutes ?? config.budgetMinutes;
  // Конструктор команды фиксирует срок роли до первого хода. Без него действует прежний лимит чата.
  ctx.on('team-budget/default', ({ root }) => root ? limit(root) : config.budgetMinutes);
  const refresh = installBudget(ctx, (root, childId) => {
    const minutes = ctx.bail('team-budget/member', { root, childId });
    if (minutes != null && (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_MINUTES)) {
      throw new Error('Некорректный лимит роли');
    }
    return { budgetMinutes: minutes ?? limit(root) };
  }, notifyLead);

  ctx.on('session/event', (session, event) => {
    if (event.type !== 'command/done' || event.data.kind !== 'success') return;
    const root = ctx.agents.get(session.id);
    if (root?.session === session && settings.stateOf(session).changedBy === event.data.commandId) refresh(root);
  });
  ctx.commands.register({
    name: 'team-budget',
    description: 'Посмотреть или изменить лимит времени каждого субагента в этом чате',
    input: { hint: 'Минуты, reset или пусто для просмотра. Снижение лимита может сразу остановить ход и очистить очередь.' },
    handler: ({ agent, rawInput }) => {
      if (ctx.subagents.rootOf(agent) !== agent) {
        return { kind: 'error', text: 'Используйте /team-budget в основном чате команды.' };
      }
      const current = limit(agent);
      const active = ctx.agentTeams.isEnabled(agent);
      const mode = active ? 'Командная работа включена. Лимит действует.'
        : 'Командная работа выключена. Лимит сохранён, но не действует.';
      if (!rawInput.trim()) {
        return { kind: 'success', text: [
          `Лимит в этом чате: ${current} мин по умолчанию. Явное время роли имеет приоритет. ${mode}`,
          'Суммируются активные ходы, без пауз между ними. Ведущий не ограничен.',
          `/team-budget 90 — установить 90 мин; /team-budget reset — вернуть ${config.budgetMinutes} мин без обнуления расхода.`,
          warning
        ].join('\n') };
      }
      const value = parseLimit(rawInput);
      if (value === undefined) {
        return { kind: 'error', text: `Введите целое число минут от 1 до ${MAX_MINUTES} или reset. Лимит не изменён (${current} мин).` };
      }
      const next = value ?? config.budgetMinutes;
      const note = active && next < current ? `\n${warning}` : '';
      return { kind: 'success', text: `Лимит в этом чате: ${next} мин по умолчанию. Явное время роли имеет приоритет. ${mode} Уже затраченное время активных ходов учитывается.${note}` };
    }
  });
}
