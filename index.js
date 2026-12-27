import { installEngineer } from './engineer.js';
import { editorCatalog } from './models.js';
import { openStore } from './store.js';
import { compatible, installTeam } from './team.js';
import { apply as installTimeLimit } from './time-limit.js';

export const name = 'team-composer';
export const inject = ['agents', 'agentTeams', 'subagents', 'systemPrompt', 'tools', 'sessionProjections',
  'llm', 'storageDomain', 'connection', 'userQuestions', 'commands'];

// Для чата до первой активации проверяем только видимость кнопки. Запуск всегда проверяет живого ведущего.
function available(ctx, root, presetId) {
  if (root) return compatible(ctx, root);
  const declared = ctx.get('agentPresets')?.inspectCompositions().find(item => item.id === presetId);
  if (declared) return declared.modules.some(item => item.moduleName === '@deepseek-ai/dsh-tool-subagent');
  return ['engineer', 'standard', 'cordis', 'ptc'].includes(presetId);
}

// Обработчик регистрируется в защищённом Connection DSH для владельца, без публичной точки входа.
export function editor(ctx, store) {
  const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  return async request => {
    if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') ?? '')) return json({ error: 'Требуется JSON.' }, 415);
    try {
      const body = await request.text();
      if (body.length > 2_000_000) return json({ error: 'Слишком большой справочник.' }, 413);
      const input = JSON.parse(body);
      if (!input || !['check', 'get', 'save', 'catalog'].includes(input.action)) return json({ error: 'Неизвестная операция.' }, 400);
      const { action, presetId, ...args } = input;
      const { sessionId } = args;
      if (sessionId !== undefined && (typeof sessionId !== 'string' || !sessionId.trim() || sessionId.length > 256)) {
        return json({ error: 'Не указан чат.' }, 400);
      }
      const root = sessionId ? ctx.agents.get(sessionId) : undefined;
      const supported = available(ctx, root, presetId);
      if (action === 'check') return json({ compatible: supported });
      if (action === 'save' && args.chat && !supported) return json({ error: 'Откройте чат с поддержкой командной работы.' }, 400);
      // Доступность каталога моделей не влияет на подтверждение уже выполненной записи.
      if (action === 'save') return json(await store.save(args));
      if (action === 'catalog') return json(await editorCatalog(ctx, root, request.signal));
      const state = store.read(sessionId);
      const catalog = await editorCatalog(ctx, root, request.signal);
      return json({ ...state, ...catalog, compatible: supported, budgetMinutes: ctx.bail('team-budget/default', { root }) ?? null });
    } catch (error) {
      if (error?.code === 'CONFLICT' || error?.code === 'INVALID_INPUT') return json({ error: error.message }, error.status);
      if (error instanceof SyntaxError) return json({ error: 'Некорректный JSON.' }, 400);
      return json({ error: 'Не удалось обработать настройки команды. Проверьте доступность хранилища и обновите окно.' }, 500);
    }
  };
}

// Проверяет доступность сервисов командного режима DSH и публикует вердикт в __DEVOS_API_HEALTH__.
function reportTeamComposerApiHealth(ctx) {
  const handles = [
    { id: 'connection.fetch.register', kind: 'critical', ok: typeof ctx?.connection?.fetch?.register === 'function' },
    { id: 'tools.register', kind: 'critical', ok: typeof ctx?.tools?.register === 'function' },
    { id: 'storageDomain', kind: 'critical', ok: Boolean(ctx?.storageDomain) },
    { id: 'agentPresets', kind: 'optional', ok: Boolean(ctx?.get?.('agentPresets')) },
  ];
  const missing = handles.filter(h => !h.ok && h.kind === 'critical').map(h => h.id);
  const degraded = handles.filter(h => !h.ok && h.kind !== 'critical').map(h => h.id);
  const store = globalThis.__DEVOS_API_HEALTH__ || (globalThis.__DEVOS_API_HEALTH__ = Object.create(null));
  store['@devos-dsh/dsh-team-composer'] = {
    ...(store['@devos-dsh/dsh-team-composer'] || {}),
    host: { version: '0.1.2', ok: missing.length === 0, handles, missing, degraded, checkedAt: Date.now() },
  };
}

// Не изменяем конфигурацию штатных пресетов, регистрируем политику только пока подключён Host-плагин.
export async function apply(ctx) {
  reportTeamComposerApiHealth(ctx);
  const store = await openStore(ctx);
  const engineer = await installEngineer(ctx);
  installTeam(ctx, store, engineer);
  // В прежних установках отдельный таймер уже владеет командой, проекцией и лимитами чатов.
  if (ctx.bail('team-budget/default', {}) == null) await installTimeLimit(ctx, { budgetMinutes: 120 });
  ctx.connection.fetch.register({ path: '/api/team-composer', methods: ['POST'], requestBody: 'buffered', fetch: editor(ctx, store) });
}
