import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Обычный Node не умеет читать app.asar: передаём тесты штатному Electron, не устанавливая пакеты в профиль.
if (!process.versions.electron && process.env.DSH_NODE_EXECUTABLE && process.execPath !== process.env.DSH_NODE_EXECUTABLE) {
  test('Каталог и хранилище в DSH Desktop', () => {
    const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1' };
    delete env.NODE_TEST_CONTEXT;
    const run = spawnSync(env.DSH_NODE_EXECUTABLE, [fileURLToPath(import.meta.url)], { env, encoding: 'utf8', timeout: 30000 });
    if (run.error) throw run.error;
    assert.equal(run.status, 0, run.stdout + run.stderr);
  });
} else {
  if (process.versions.electron) {
    const runtime = join(dirname(process.execPath), 'resources', 'app.asar', 'dsh', 'package.json');
    registerHooks({ resolve(specifier, context, next) {
      if (specifier === 'zod' || specifier.startsWith('@deepseek-ai/')) {
        return next(specifier, { ...context, parentURL: pathToFileURL(runtime).href });
      }
      return next(specifier, context);
    } });
  }
  await checkCatalog();
}

// Проверяем тот же домен и JSON-бэкенд, что доступны в DSH, но на отдельной временной директории.
async function checkCatalog() {
  const { DomainFacility } = await import('@deepseek-ai/dsh-storage-domain');
  const { JsonStorageBackend } = await import('@deepseek-ai/dsh-storage-json');
  const { createLibrary, librarySchema, templateSchema } = await import('../catalog.js');
  const { openStore } = await import('../store.js');

  // Закрываем домен через эффект владельца; повторное открытие читает данные с диска, а не из кэша теста.
  async function fixture(t) {
    const base = await realpath(tmpdir());
    const dir = await mkdtemp(join(base, 'dsh-catalog-'));
    const backend = new JsonStorageBackend(dir);
    const host = { storage: { backend: { get: () => backend } }, emit() {} };
    const storageDomain = new DomainFacility(host, { backend: 'json' });
    let close;
    const ctx = { storageDomain, effect(start) { close = start(); } };
    t.after(async () => {
      await close?.();
      await backend.close();
      assert.equal(await realpath(dir), dir);
      assert.equal(dirname(dir), base);
      assert.match(dir, /[\\/]dsh-catalog-\w{6}$/);
      await rm(dir, { recursive: true });
    });
    return { store: await openStore(ctx), async reopen() { await close(); return openStore(ctx); } };
  }

  test('Шесть отдельных команд по четыре роли, наследование бюджета и модель Astra', () => {
    const library = createLibrary();
    assert.deepEqual(librarySchema.parse(library), library);
    assert.equal(library.defaultId, 'software');
    assert.deepEqual(library.templates.map(t => t.name), [
      'Разработка ПО', 'Универсальный', 'Разработка 1С', 'Инфраструктура', 'Исследование и аналитика', 'Дизайн и интерфейсы'
    ]);
    assert.deepEqual(library.templates[0].members.map(m => m.roleId), ['architect', 'developer', 'tester', 'reviewer']);
    for (const team of library.templates) {
      assert.deepEqual([team.parallel, team.persistent, team.profile], [4, 2, 'normal']);
      assert.deepEqual(team.members.map(m => m.effort), ['xhigh', 'high', 'high', 'xhigh']);
      for (const member of team.members) {
        const role = library.roles.find(r => r.id === member.roleId);
        assert.match(role.instructions, /[а-яё]/iu);
        assert.equal(member.enabled, true);
        for (const item of [role, member]) {
          assert.deepEqual([item.provider, item.model, item.effort, item.budgetMinutes],
            ['chatgpt-codex', 'gpt-6.3-astra', member.effort, null]);
        }
      }
    }
  });

  test('Валидация не допускает дубликаты, пустые команды, битые ссылки и лишние поля', () => {
    for (const patch of [
      l => l.defaultId = 'missing', l => l.extra = false, l => l.roles[0].tools = [],
      l => l.roles[0].id = '1c', l => l.roles[0].id = 'a'.repeat(49), l => l.roles[0].mode = 'other',
      l => l.roles[0].name = '  ', l => l.roles[0].name = 'a'.repeat(81), l => l.roles[0].name = 'a\nb',
      l => l.roles[0].instructions = ' ', l => l.roles[0].instructions = 'б'.repeat(4001),
      l => l.roles[0].provider = '', l => l.roles[0].model = ' ', l => l.roles[0].budgetMinutes = 0,
      l => l.roles[1].id = l.roles[0].id, l => l.roles[1].name = ` ${l.roles[0].name.toUpperCase()} `,
      l => l.templates[1].id = l.templates[0].id, l => l.templates[1].name = l.templates[0].name,
      l => l.templates[0].members[0].roleId = 'missing', l => l.templates[0].members[0].budgetMinutes = 525601,
      l => l.templates[0].members[0].budgetMinutes = 1.5, l => l.templates[0].members[0].tools = ['*'],
      l => l.templates[0].members.push(l.templates[0].members[0]), l => l.templates[0].members = [],
      l => l.templates[0].members.forEach(m => m.enabled = false), l => l.templates[0].profile = 'other',
      l => l.templates[0].persistent = 5, l => l.templates[0].parallel = 9, l => l.templates[0].extra = 1
    ]) {
      const library = createLibrary();
      patch(library);
      assert.equal(librarySchema.safeParse(library).success, false, patch.toString());
    }
    const chat = createLibrary().templates[0];
    Object.assign(chat.members[0], { effort: '', budgetMinutes: 525600 });
    assert.deepEqual(templateSchema.parse(chat), chat);
  });

  test('Чат — независимая копия шаблона, включая после перезапуска', async t => {
    const { store, reopen } = await fixture(t);
    const { chat, library, revision, chatRevision } = store.read('root');
    assert.deepEqual([revision, chatRevision], [0, 0]);
    chat.profile = 'autonomous';
    assert.equal(library.templates[0].profile, 'normal');
    const saving = store.save({ sessionId: 'root', revision, chatRevision, chat });
    chat.profile = 'economy';
    const saved = await saving;
    assert.deepEqual([saved.revision, saved.chatRevision], [0, 1]);
    assert.equal(saved.chat.profile, 'autonomous');
    library.templates[0].members[0].budgetMinutes = 10;
    library.defaultId = library.templates[1].id;
    const edited = await store.save({ revision, chatRevision, library });
    assert.deepEqual([edited.revision, edited.chatRevision], [1, 0]);
    assert.deepEqual(edited.chat, library.templates[1]);
    const opened = await reopen();
    assert.deepEqual(opened.read('root').chat, saved.chat);
    assert.deepEqual(opened.read('new'), edited);
    assert.deepEqual(opened.read(), edited);
  });

  test('Три состава одного шаблона переживают запись и перезапуск, включая назначения не на Astra', async t => {
    const { store, reopen } = await fixture(t);
    const { library } = store.read();
    const original = structuredClone(library.templates[0]);
    await store.save({ sessionId: 'old', revision: 0, chatRevision: 0, chat: original });
    const economy = { parallel: 1, persistent: 1, members: [{ ...original.members[1], model: 'alternative', budgetMinutes: 15 }] };
    const autonomous = { parallel: 6, persistent: 3, members: [{ ...original.members[2], effort: 'persistent', budgetMinutes: 90 }] };
    library.templates[0].variants = { economy, autonomous };
    await store.save({ library, revision: 0, chatRevision: 0 });
    const { chat, revision } = store.read('new');
    assert.deepEqual(chat, { ...original, variants: { economy, autonomous } });
    const { members, parallel, persistent } = original;
    const chosen = { ...original, profile: 'economy', ...economy, variants: { normal: { members, parallel, persistent }, autonomous } };
    await store.save({ sessionId: 'new', revision, chatRevision: 0, chat: chosen });
    const opened = await reopen();
    assert.deepEqual(opened.read('new').chat, chosen);
    assert.deepEqual(opened.read('old').chat, original);
    assert.deepEqual(opened.read('other').chat, chat);
    assert.deepEqual(opened.read().library.templates[1], createLibrary().templates[1]);
  });

  test('Скрытые варианты проверяются до записи вместе с основным, без подмены ролей и лимитов', async t => {
    const { store } = await fixture(t);
    const before = store.read('chat');
    const { parallel, persistent, members } = before.chat;
    const valid = { parallel, persistent, members };
    for (const variants of [
      { normal: valid, economy: valid, autonomous: valid }, { other: valid }, { economy: valid },
      ...[{ persistent: 6 }, { members: [] }, { members: [members[0], members[0]] },
        { members: [{ ...members[0], roleId: 'unknown' }] }, { members: [{ ...members[0], budgetMinutes: -3 }] },
        { members: members.map(m => ({ ...m, enabled: false })) }, { variants: {} }]
        .map(patch => ({ economy: { ...valid, ...patch }, autonomous: valid }))
    ]) {
      const chat = { ...before.chat, variants };
      const library = { ...before.library, templates: [chat] };
      assert.equal(librarySchema.safeParse(library).success, false);
      await assert.rejects(store.save({ sessionId: 'chat', revision: 0, chatRevision: 0, chat }), { code: 'INVALID_INPUT' });
      assert.deepEqual(store.read('chat'), before);
    }
  });

  test('Совместная запись неделима; конфликты версий не останавливают очередь', async t => {
    const { store } = await fixture(t);
    const initial = store.read('root');
    const invalid = { ...initial, sessionId: 'root' };
    for (const request of [
      initial, { ...invalid, extra: true }, { ...invalid, chat: { ...initial.chat, id: 'missing' } },
      { ...invalid, chat: { ...initial.chat, members: [{ ...initial.chat.members[0], roleId: 'missing' }] } }
    ]) await assert.rejects(store.save(request), { code: 'INVALID_INPUT', status: 400 });
    assert.deepEqual(store.read('root'), initial);
    const request = { ...initial, sessionId: 'root' };
    request.chat.parallel = 5;
    request.library.roles[0].instructions = 'Обновлённая роль';
    const first = store.save(request);
    const second = store.save(request);
    const saved = await first;
    await assert.rejects(second, { code: 'CONFLICT', status: 409 });
    assert.deepEqual([saved.revision, saved.chatRevision], [1, 1]);
    await assert.rejects(store.save({ ...saved, sessionId: 'root', chatRevision: 0 }), { code: 'CONFLICT' });
    assert.deepEqual(store.read('root'), saved);
    await store.save({ sessionId: 'other', revision: 1, chatRevision: 0, chat: saved.chat });
    assert.equal(store.read('other').chatRevision, 1);
  });

  test('Удаление из справочника не стирает состав чата и не позволяет запустить удалённую роль', async t => {
    const { store, reopen } = await fixture(t);
    const { library, chat } = store.read('root');
    const record = { rootId: 'root', role: library.roles[0], member: chat.members[0] };
    await store.bind('first', record);
    library.templates.shift();
    library.defaultId = library.templates[0].id;
    library.roles.shift();
    await store.save({ library, revision: 0, chatRevision: 0 });
    const opened = await reopen();
    assert.deepEqual(opened.binding('first'), record);
    assert.deepEqual(opened.read('root').chat, chat);
    await assert.rejects(opened.bind('second', record), { code: 'INVALID_INPUT' });
    const request = { sessionId: 'root', revision: 1, chatRevision: 1, chat };
    await assert.rejects(opened.save(request), { code: 'INVALID_INPUT' });
    chat.members.shift();
    assert.deepEqual((await opened.save(request)).chat, chat);
  });

  test('Привязка фиксирует полномочия; смена модели и откат не меняют соседнего агента', async t => {
    const { store, reopen } = await fixture(t);
    const { library, chat } = store.read('root');
    const record = { rootId: 'root', role: library.roles[0], member: chat.members[0] };
    const original = structuredClone(record);
    await assert.rejects(store.bind('bad', { ...record, member: chat.members[1] }));
    await assert.rejects(store.bind('bad', { ...record, role: { ...record.role, mode: 'operations' } }));
    assert.equal(store.binding('bad'), undefined);
    assert.deepEqual(await store.bind('child', record), original);
    await store.bind('other', { ...record, role: library.roles[1], member: chat.members[1] });
    library.roles[0].mode = 'operations';
    library.templates[0].profile = 'economy';
    await store.save({ library, revision: 0, chatRevision: 0 });
    assert.deepEqual(store.binding('child'), original);
    assert.equal(store.read('root').chat.profile, 'normal');
    await assert.rejects(store.bind('child', record));
    await assert.rejects(store.bind('child', original));
    library.roles[0].mode = original.role.mode;
    await store.save({ library, revision: 1, chatRevision: 0 });
    await assert.rejects(store.bind('child', { ...original, rootId: 'other' }));
    const { revision, chatRevision } = store.read('root');
    Object.assign(chat.members[0], { provider: 'offline', model: 'new', effort: '' });
    await assert.rejects(store.bind('child', record));
    await store.save({ sessionId: 'root', revision, chatRevision, chat });
    const updated = { ...original, member: chat.members[0] };
    await store.bind('child', updated);
    store.binding('child').role.mode = 'implementation';
    const opened = await reopen();
    assert.deepEqual(opened.binding('child'), updated);
    await opened.unbind('child');
    assert.equal(opened.binding('child'), undefined);
    assert.equal(opened.binding('other').role.id, 'developer');
  });
}
