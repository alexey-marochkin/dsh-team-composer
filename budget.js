export const MAX_MINUTES = 525_600;
const MINUTE = 60_000;
const MAX_TIMEOUT = 2_147_483_647;

// null означает сброс к настройке плагина; undefined — невалидное значение или просмотр.
export function parseLimit(input) {
  const text = input.trim();
  if (text === 'reset') return null;
  if (/^[1-9]\d{0,5}$/.test(text) && Number(text) <= MAX_MINUTES) return Number(text);
}

// Применяем только успешно завершённые команды владельца чата, не команды из истории fork.
export function applyCommand(state, event) {
  if (event.seq < state.inheritedEventCount) return state;
  if (event.type === 'command/run') {
    const { name, args, source, commandId } = event.data;
    if (name !== 'team-budget' || source?.kind !== 'user') return state;
    const minutes = parseLimit(args ?? '');
    if (minutes === undefined) return state;
    return { ...state, pending: [...state.pending, { commandId, minutes }] };
  }
  if (event.type !== 'command/done' || !state.pending.length) return state;
  const match = state.pending.find(item => item.commandId === event.data.commandId);
  if (!match) return state;
  const pending = state.pending.filter(item => item !== match);
  if (event.data.kind !== 'success') return { ...state, pending };
  return { ...state, pending, minutes: match.minutes, changedBy: match.commandId };
}

// Длительность хода задаёт сам DSH. Паузы между ходами в settledMs не входят.
export function turnBudget(timing, { budgetMinutes, deadlineAt }) {
  if (!timing?.active) return;
  const since = timing.active.since;
  const remaining = Math.max(0, budgetMinutes * MINUTE - timing.settledMs);
  const end = Math.min(since + remaining, deadlineAt ?? Infinity);
  return { budgetMinutes, refreshMinutes: 0, deadlineAt: end };
}

// Таймеры привязаны к живым Agent или разовым внешним запускам, а не только к именам или ID.
export function installBudget(ctx, getPolicy, notify) {
  const watches = new Map();
  const external = new Map();

  // Снимает и сам таймер, и право уже поставленного в очередь обработчика отменять ход.
  function clear(target) {
    const watch = watches.get(target);
    if (!watch) return;
    clearTimeout(watch.timer);
    watches.delete(target);
  }

  // Очищаем очередь только у просроченного участника: иначе DSH ждёт его необработанных сообщений.
  function expire(watch) {
    const { target, root, policy, remote } = watch;
    if (watches.get(target) !== watch || watch.stopped) return;
    if (!remote && ctx.agents.get(target.id) !== target) return;
    watch.stopped = true;
    const reason = watch.error ?? `Истёк лимит времени субагента: ${policy.budgetMinutes} мин.`;
    try {
      if (remote) ctx.subagents.interrupt(target.id, { kind: 'ancestor', agent: root });
      else target.cancel({ kind: 'hook', reason });
      notify?.(root, remote ? target.provider : ctx.subagents.namesOf(target).self, reason);
    } catch (error) {
      ctx.logger.warn(`team-budget: ${error.message}`);
    }
  }

  // Длинные интервалы разбиваем: Node заменяет тайм-ауты свыше 2^31−1 мс на 1 мс.
  function arm(watch) {
    if (watches.get(watch.target) !== watch) return;
    const delay = watch.policy.deadlineAt - Date.now();
    if (delay <= 0) return expire(watch);
    watch.timer = setTimeout(() => arm(watch), Math.min(delay, MAX_TIMEOUT));
    watch.timer.unref?.();
  }

  // Между созданием и публикацией участника его владелец ещё недоступен.
  function owner(agent) {
    try {
      return ctx.subagents.rootOf(agent);
    } catch (error) {
      if (error.code === 'UNAUTHORIZED') return;
      throw error;
    }
  }

  // Во время session/event журнал доступен только на чтение. Отмену выносим за пределы append.
  function sync(target, onlyRoot) {
    const remote = external.get(target.runId) === target;
    const root = remote ? target.root : owner(target);
    if (!root || root === target || (onlyRoot && root !== onlyRoot)) return;
    clear(target);
    const watch = { target, root, remote };
    try {
      if (!ctx.agentTeams.isEnabled(root)) return;
      const timing = remote ? { settledMs: 0, active: { since: target.since } }
        : ctx.sessionProjections.getProjections(target.session, ['subagentTiming']).values.subagentTiming;
      if (!timing) throw new Error('subagentTiming unavailable');
      watch.policy = turnBudget(timing, getPolicy(root, target.id));
      if (!watch.policy) return;
    } catch (error) {
      ctx.logger.warn(`team-budget: ${error.message}`);
      watch.error = 'Счётчик времени DSH недоступен. Работа приостановлена.';
    }
    watches.set(target, watch);
    if (watch.error || watch.policy.deadlineAt <= Date.now()) queueMicrotask(() => expire(watch));
    else arm(watch);
  }

  // Пересчитываем уже запущенные ходы при переключении Team и изменении ограничения в чате.
  function refresh(root) {
    for (const agent of ctx.agents.list()) sync(agent, root);
    for (const run of external.values()) sync(run, root);
  }

  // Внешний провайдер не открывает локальных ходов. Время считаем от публикации до subagent/end.
  ctx.on('subagent/start', event => {
    if (event.local) return;
    const parent = ctx.agents.get(event.parentSessionId);
    if (!parent) return;
    const run = { ...event, root: owner(parent), since: Date.now() };
    external.set(run.runId, run);
    sync(run);
  });
  ctx.on('subagent/end', event => {
    if (event.local) return;
    clear(external.get(event.runId));
    external.delete(event.runId);
  });
  ctx.on('session/event', (session, event) => {
    if (event.type !== 'turn/start' && event.type !== 'turn/end' && event.type !== 'team/mode') return;
    const agent = ctx.agents.get(session.id);
    if (!agent || agent.session !== session) return;
    if (event.type === 'turn/end') clear(agent);
    else if (event.type === 'team/mode') refresh(agent);
    else sync(agent);
  });
  ctx.on('agent/pre-step', async ({ agent }, next) => {
    const watch = watches.get(agent);
    if (!watch || (!watch.error && watch.policy.deadlineAt > Date.now())) return next();
    expire(watch);
    return { kind: 'reject' };
  });
  ctx.on('chatgpt-codex/persistent-budget', ({ sessionId }) => {
    const watch = watches.get(ctx.agents.get(sessionId));
    return watch?.policy;
  });
  ctx.on('agent/disposed', ({ agent }) => clear(agent));
  ctx.effect(() => () => {
    for (const target of watches.keys()) clear(target);
    external.clear();
  }, 'team-budget timers');
  refresh();
  return refresh;
}
