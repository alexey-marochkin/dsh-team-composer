import { isDeepStrictEqual } from 'node:util';
import { defineDomain } from '@deepseek-ai/dsh-storage-domain';
import { z } from 'zod';
import { createLibrary, hasKnownRoles, librarySchema, memberSchema, roleSchema, templateSchema } from './catalog.js';

const revision = z.int().nonnegative();
const sessionId = z.string().regex(/^[^\s\p{Cc}]+$/u, 'Некорректный ID чата.');
const bindingSchema = z.strictObject({ rootId: sessionId, role: roleSchema, member: memberSchema })
  .refine(b => b.role.id === b.member.roleId && b.member.enabled, 'Привязка требует включённого участника указанной роли.');
const saveSchema = z.strictObject({
  sessionId: sessionId.optional(), revision, chatRevision: revision,
  library: librarySchema.optional(), chat: templateSchema.optional()
}).refine(p => p.library || p.chat, 'Нет данных для сохранения.')
  .refine(p => !p.chat || p.sessionId, 'Для изменения состава нужен чат.');

// В storageDomain нет транзакций между записями. Один global.set фиксирует сразу обе ревизии или первый запуск с составом.
const keySchema = z.string().regex(/^:[^\s\p{Cc}]+$/u);
const spec = defineDomain({
  name: 'team_composer', version: 1, tables: {},
  global: {
    schema: z.strictObject({
      library: librarySchema, revision,
      chats: z.record(keySchema, z.strictObject({ chat: templateSchema, chatRevision: revision })),
      bindings: z.record(keySchema, bindingSchema)
    }),
    initial: { library: createLibrary(), revision: 0, chats: {}, bindings: {} }
  }
});

// Возвращаем предсказуемые ошибки клиенту, отличая невалидное содержимое от конкурирующего обновления.
function invalid(message) {
  throw Object.assign(new Error(message), { code: 'INVALID_INPUT', status: 400 });
}

// Проверяем и отделяем аргументы от вызывающего кода до постановки в очередь; DSH проверяет схему при открытии.
function parse(schema, input) {
  const result = schema.safeParse(input, { error: z.locales.ru().localeError });
  if (!result.success) {
    const { path, message } = result.error.issues[0];
    invalid(path.length ? `${path.join('.')}: ${message}` : message);
  }
  return result.data;
}

// Префикс исключает совпадения непрозрачных ID с __proto__, constructor и другими ключами прототипа.
function key(id) {
  return `:${parse(sessionId, id)}`;
}

// Незаписанный чат наследует текущий шаблон только до первого сохранения или запуска участника.
function composition(state, id) {
  const saved = id === undefined ? undefined : state.chats[key(id)];
  return saved ?? { chat: state.library.templates.find(t => t.id === state.library.defaultId), chatRevision: 0 };
}

// Копируем только запрошенные данные и не связываем через общую ссылку редактируемый чат с шаблоном.
function snapshot(state, id) {
  const { chat, chatRevision } = composition(state, id);
  return { library: structuredClone(state.library), revision: state.revision, chat: structuredClone(chat), chatRevision };
}

// Открываем единственный домен плагина и привязываем закрытие к выгрузке владельца.
export async function openStore(ctx) {
  const domain = await ctx.storageDomain.open(spec);
  let pending = Promise.resolve();
  ctx.effect(() => async () => {
    await pending;
    await domain.close();
  });

  // Сериализуем и чтение актуальных версий, и запись. Ошибка одной операции не останавливает следующие.
  function write(transform) {
    const result = pending.then(async () => {
      const current = domain.global.get();
      const next = transform(current);
      if (next !== current) await domain.global.set(next);
      return next;
    });
    pending = result.then(() => {}, () => {});
    return result;
  }

  // Запись одного справочника не трогает сохранённые чаты, даже при удалении роли или шаблона.
  async function save(input) {
    const patch = parse(saveSchema, input);
    const { sessionId: id, chat } = patch;
    const saved = await write(state => {
      const current = composition(state, id);
      if (state.revision !== patch.revision || current.chatRevision !== patch.chatRevision) {
        throw Object.assign(new Error('Настройки команды изменились. Обновите данные и повторите изменение.'),
          { code: 'CONFLICT', status: 409 });
      }
      const next = { ...state };
      if (patch.library) {
        next.library = patch.library;
        next.revision++;
      }
      if (chat) {
        const existing = state.chats[key(id)];
        if (existing?.chat.id !== chat.id && !next.library.templates.some(t => t.id === chat.id)) {
          invalid('Для чата выбран несуществующий шаблон.');
        }
        const roles = new Set(next.library.roles.map(r => r.id));
        if (!hasKnownRoles(chat, roles)) invalid('Удалите отсутствующие роли из состава чата.');
        next.chats = { ...state.chats, [key(id)]: { chat, chatRevision: current.chatRevision + 1 } };
      }
      return next;
    });
    return snapshot(saved, id);
  }

  // Перед запуском проверяем назначение повторно: пока выбирали модель, состав или права могли измениться.
  async function bind(childId, input) {
    const child = key(childId);
    const record = parse(bindingSchema, input);
    const { rootId, role, member } = record;
    if (rootId === childId) invalid('Нельзя назначить роль ведущему.');
    await write(state => {
      const previous = state.bindings[child];
      const { chat, chatRevision } = composition(state, rootId);
      const current = state.library.roles.find(r => r.id === role.id);
      const assigned = chat.members.find(m => m.roleId === role.id);
      if (!current || !isDeepStrictEqual(member, assigned)) invalid('Состав команды изменился. Проверьте назначение.');
      if (previous && previous.rootId !== rootId) invalid('Участник уже закреплён за другим чатом.');
      if (!isDeepStrictEqual(role, previous?.role ?? current) || role.mode !== current.mode || role.instructions !== current.instructions) {
        invalid('Нельзя подменить роль участника. Для новых обязанностей создайте нового участника.');
      }
      const chats = chatRevision ? state.chats : { ...state.chats, [key(rootId)]: { chat, chatRevision: 1 } };
      return { ...state, chats, bindings: { ...state.bindings, [child]: record } };
    });
    return structuredClone(record);
  }

  // Откат неудачного старта не меняет ни настройки чата, ни привязки остальных участников.
  async function unbind(childId) {
    const child = key(childId);
    await write(state => {
      if (!state.bindings[child]) return state;
      const bindings = { ...state.bindings };
      delete bindings[child];
      return { ...state, bindings };
    });
  }

  return {
    read: id => snapshot(domain.global.get(), id), save, bind, unbind,
    binding: childId => structuredClone(domain.global.get().bindings[key(childId)])
  };
}
