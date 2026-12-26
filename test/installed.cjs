const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const { test } = require('node:test');
const { pathToFileURL } = require('node:url');
const { name, version } = require('../package.json');

// Внешний профиль не наследует зависимости исходников. Проверяем каталог без подмены разрешения Zod.
test('Архив содержит собственную зависимость Zod 4 и работает рядом с Zod 3', async () => {
  const profile = createRequire(resolve(process.argv[2], 'package.json'));
  const manifest = profile(`${name}/package.json`);
  const installed = createRequire(profile.resolve(`${name}/package.json`));
  assert.equal(manifest.version, version);
  assert.equal(manifest.peerDependencies.zod, undefined);
  assert.equal(profile('zod/package.json').version, '3.25.76');
  assert.match(manifest.dependencies.zod, /^4\./);
  assert.equal(installed('zod/package.json').version, manifest.dependencies.zod);
  const { createLibrary, librarySchema } = await import(pathToFileURL(installed.resolve('./catalog.js')));
  const library = librarySchema.parse(createLibrary());
  assert.equal(library.roles.length, 24);
  assert.equal(library.templates.length, 6);
});
