// DSH может полностью отключить выбор маршрута. Тогда разрешён только текущий маршрут родителя.
function routes(ctx, root) {
  const allowed = ctx.get('subagentModelSelection')?.allowedRoutes();
  if (allowed !== undefined) return allowed;
  const current = root?.model.current();
  return current ? [current] : [];
}

// В каталог попадают только имена и поддерживаемые уровни, без конфигурации и ошибок адаптера.
async function describe(ctx, { provider, model }, signal) {
  const info = await ctx.llm.resolveModelInfo(provider, model, signal);
  return { provider, model, name: info.name, efforts: info.reasoning?.efforts.map(item => item.id) ?? [] };
}

// Замена во время работы ограничена разрешёнными парами, даже если в редакторе виден весь каталог.
async function replacementModels(ctx, root, signal) {
  const choices = await Promise.allSettled(routes(ctx, root).map(route => describe(ctx, route, signal)));
  signal?.throwIfAborted();
  return choices.flatMap(item => item.status === 'fulfilled' ? [item.value] : []);
}

// Для редактора читаем тот же реестр, что и меню DSH. Сбой одной модели не скрывает остальные.
export async function editorCatalog(ctx, root, signal) {
  const providers = ctx.llm.listProviders();
  const allowed = routes(ctx, root);
  let catalogPartial = false;
  const groups = await Promise.all(providers.map(async ({ id: provider, name: providerName }) => {
    const names = new Map();
    try {
      for (const item of await ctx.llm.listModels(provider)) names.set(item.id, item.name);
    } catch { catalogPartial = true; }
    signal?.throwIfAborted();
    // Сохраняем прежние точные назначения, которые адаптер умеет разрешать без публикации в меню.
    const permitted = new Set(allowed.filter(r => r.provider === provider).map(r => r.model));
    const ids = new Set([...names.keys(), ...permitted]);
    const rows = await Promise.allSettled([...ids].map(model => describe(ctx, { provider, model }, signal)));
    return rows.flatMap(row => {
      if (row.status === 'rejected') { catalogPartial = true; return []; }
      const { model, name } = row.value;
      return [{ ...row.value, providerName, name: names.get(model) ?? name, allowed: permitted.has(model) }];
    });
  }));
  signal?.throwIfAborted();
  const parent = root?.model.current();
  return { models: groups.flat(), catalogPartial, parentModel: parent && { provider: parent.provider, model: parent.model } };
}

// Не наследуем уровень ведущего, даже если новая роль использует тот же маршрут.
export function selection({ provider, model, effort }) {
  return { provider, model, reasoningEffort: effort || undefined };
}

// Повторно проверяем актуальную политику Host после асинхронного разрешения модели.
export function checkRoute(ctx, root, member) {
  if (!routes(ctx, root).some(r => r.provider === member.provider && r.model === member.model)) {
    throw new Error('Маршрут модели не разрешён настройками DSH.');
  }
}

// Проверяем тот же набор параметров, который будет передан провайдеру при первом шаге.
export async function preflight(ctx, root, member, signal) {
  checkRoute(ctx, root, member);
  const info = await ctx.llm.resolveModelInfo(member.provider, member.model, signal);
  if (member.effort && !info.reasoning?.efforts.some(item => item.id === member.effort)) {
    throw new Error('Этот уровень рассуждения недоступен.');
  }
  const resolved = await ctx.llm.resolveCallConfig(selection(member), signal);
  if (resolved.reasoningEffort === 'persistent' && member.effort !== 'persistent') {
    throw new Error('Режим Persistent требуется выбрать явно.');
  }
  signal.throwIfAborted();
  checkRoute(ctx, root, member);
}

// Не считаем отказом модели остановку пользователем, ошибку инструмента или ошибку самого плагина.
export function unavailable(error) {
  return [401, 403, 404, 408, 429, 500, 502, 503, 504].includes(error?.status) ||
    /QUOTA|RATE_LIMIT|UNAVAILABLE|OVERLOADED|TIMEOUT|UNAUTHORIZED|AUTHENTICATION|MODEL_NOT_FOUND|INSUFFICIENT|CONNECTION_ERROR/i.test(error?.code ?? '') ||
    /quota|usage limit|rate limit|лимит запросов|квот[аы]|model (?:is )?unavailable|too many requests/i.test(error?.message ?? '');
}

// Вопрос разрешает только выбор из актуальных маршрутов. Не используем текст произвольного ответа как ID.
export async function chooseReplacement(ctx, root, role, member, signal) {
  const choices = await replacementModels(ctx, root, signal);
  const routes = choices.flatMap(({ provider, model, efforts }) => (efforts.length ? efforts : [''])
    .map(effort => ({ provider, model, effort })))
    .filter(r => !(r.model === member.model && r.provider === member.provider && r.effort === member.effort));
  if (!routes.length) throw new Error('Нет других разрешённых моделей. Проверьте настройки моделей субагентов в DSH.');
  const options = routes.map(({ provider, model, effort }) => ({ label: `${provider} / ${model}${effort ? ' · ' + effort : ''}` }));
  const reply = await ctx.userQuestions.ask({ agent: root, signal, questions: [{
    id: 'replacement', header: 'Замена модели',
    question: `Роль «${role.name}»: ${member.provider} / ${member.model} ${member.effort} недоступна. Чем заменить? Выбор сохранится для этой роли в чате. Выбранный провайдер получит контекст участника.`,
    options: [{ label: 'Не заменять, оставить на паузе' }, ...options]
  }] });
  const answer = reply.answers.find(item => item.id === 'replacement');
  const index = answer?.selected?.length === 1 ? options.findIndex(item => item.label === answer.selected[0]) : -1;
  if (index < 0) throw new Error('Замена не выбрана. Оставь роль на паузе и не повторяй запрос без решения пользователя.');
  const replacement = { ...member, ...routes[index] };
  await preflight(ctx, root, replacement, signal);
  return replacement;
}
