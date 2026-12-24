window.__ModuleLoader__.load({
  id: '@devos-dsh/dsh-team-composer',
  // Используем только React из таблицы модулей DSH. Ресурсы регистрируются в apply.
  factory(require) {
    const React = require('react');
    const { createElement: h, useState, useEffect, useRef } = React;
    const bundle = '@devos-dsh/dsh-team-composer';
    const ns = 'devos.team-composer';
    const profiles = ['economy', 'normal', 'autonomous'];
    const modes = ['analysis', 'design', 'implementation', 'test', 'review', 'docs', 'operations'];
    const strings = {
      title: ['Состав команды', 'Team composition'],
      settings: ['Настройки команды', 'Team settings'],
      editLibrary: ['Настроить роли и шаблоны', 'Edit roles and templates'],
      summary: ['Настройте три варианта каждого шаблона и выберите команду для новых чатов.', 'Customize three variants per template and choose a team for new chats.'],
      chat: ['Этот чат', 'This chat'],
      roles: ['Роли', 'Roles'],
      templates: ['Шаблоны', 'Templates'],
      defaults: ['По умолчанию', 'Defaults'],
      sections: ['Разделы настроек команды', 'Team settings sections'],
      cancel: ['Отмена', 'Cancel'],
      close: ['Закрыть', 'Close'],
      discardQuestion: ['Закрыть без сохранения?', 'Discard changes?'],
      discardHint: ['Несохранённые правки состава, ролей и шаблонов будут потеряны.', 'Unsaved changes to this team, roles and templates will be lost.'],
      discard: ['Закрыть без сохранения', 'Discard and close'],
      returnToDraft: ['Продолжить настройку', 'Keep editing'],
      apply: ['Применить к чату', 'Apply to chat'],
      both: ['Сохранить и применить', 'Save and apply'],
      save: ['Сохранить изменения', 'Save changes'],
      asDraft: ['Создана копия всех вариантов. Дайте ей название и сохраните изменения.', 'All variants copied. Name the template and save changes.'],
      loading: ['Загружаем настройки…', 'Loading settings…'],
      saving: ['Сохраняем…', 'Saving…'],
      saved: ['Настройки сохранены', 'Settings saved'],
      failure: ['Не удалось получить ответ от DSH.', 'Could not get a response from DSH.'],
      checkFailed: ['Не удалось проверить поддержку команды. Повторить', 'Could not check team support. Retry'],
      incompatible: ['В этом чате настройка команды недоступна.', 'Team settings are not available in this chat.'],
      retry: ['Повторить', 'Retry'],
      conflict: ['Настройки уже изменились. Черновик сохранён в этом окне, но не применён.', 'Settings have changed. Your draft is still here but was not applied.'],
      reload: ['Сбросить черновик и обновить', 'Discard draft and reload'],
      global: ['Шаблоны и роли общие. Закреплённые составы не изменятся.', 'Templates and roles are shared. Pinned teams will not be replaced.'],
      inherited: ['Пока действует шаблон по умолчанию.', 'Using the default template until you apply a team.'],
      pinned: ['Состав закреплён за чатом. Изменения шаблона не подставляются автоматически.', 'This chat keeps its own copy. Template changes are not synced automatically.'],
      scopeChat: ['Только этот чат · {profile}', 'This chat only · {profile}'],
      scopeLibrary: ['Сохранятся все изменения в общих настройках', 'All shared changes will be saved'],
      scopeBoth: ['Общие настройки и этот чат · {profile}', 'Shared settings and this chat · {profile}'],
      savingVariants: ['Все варианты сохранятся вместе. Основной — «{profile}».', 'All variants save together. Default: {profile}.'],
      changed: ['Есть изменения', 'Unsaved changes'],
      forbidden: ['Нет доступа к настройкам команды. Откройте их от имени владельца DSH.', 'Only the DSH owner can access team settings.'],
      tooLarge: ['Слишком много данных для сохранения. Сократите инструкции или число шаблонов.', 'Too much data to save. Shorten instructions or reduce the number of templates.'],
      searchRoles: ['Найти роль', 'Find a role'],
      searchTemplates: ['Найти шаблон', 'Find a template'],
      noMatches: ['Ничего не найдено', 'No matches'],
      clear: ['Сбросить поиск', 'Clear search'],
      rename: ['Переименовать', 'Rename'],
      done: ['Готово', 'Done'],
      template: ['Шаблон', 'Template'],
      defaultTemplate: ['Шаблон по умолчанию', 'Default template'],
      defaultHint: ['Для чатов без закреплённого состава. На уже выбранные команды не влияет.', 'For chats without a saved team. Existing team selections are not affected.'],
      editTemplate: ['Изменить шаблон', 'Edit template'],
      replaceHint: ['Заменить все варианты в чате данными из шаблона «{name}»? Индивидуальные настройки чата будут сброшены.', 'Replace all chat variants with “{name}”? This resets chat customizations.'],
      replace: ['Заменить состав', 'Replace team'],
      resetChat: ['Обновить из шаблона', 'Reload from template'],
      choose: ['В этот чат', 'Use in this chat'],
      chooseHint: ['Выбрать вариант «{profile}» для этого чата', 'Use {profile} in this chat'],
      deleted: ['{name} (удалён)', '{name} (deleted)'],
      asTemplate: ['Создать шаблон', 'Create template'],
      newTemplate: ['Новый шаблон', 'New template'],
      templateName: ['Название шаблона', 'Template name'],
      role: ['Роль', 'Role'],
      roleName: ['Название роли', 'Role name'],
      roleHint: ['Модель и время из справочника подставляются при добавлении роли. Настройки уже добавленных ролей можно менять в составе.', 'The model and time below are used when adding a role. Edit existing assignments in the team.'],
      newParticipant: ['После изменения типа работы или инструкций потребуется новый участник.', 'Changing work type or instructions requires a new teammate.'],
      newRole: ['Новая роль', 'New role'],
      instructions: ['Инструкции участнику', 'Teammate instructions'],
      mode: ['Тип работы', 'Work type'],
      analysis: ['Анализ', 'Analysis'],
      design: ['Проектирование', 'Design'],
      implementation: ['Реализация', 'Implementation'],
      test: ['Тестирование', 'Testing'],
      review: ['Ревью', 'Review'],
      docs: ['Документация', 'Documentation'],
      operations: ['Эксплуатация', 'Operations'],
      access: ['Права по типу работы', 'Permissions by work type'],
      readAccess: ['Анализ, проектирование и ревью — без записи файлов и команд оболочки.', 'Analysis, design and review: no file writes or shell commands.'],
      testAccess: ['Тестирование — с командами оболочки. Это не песочница: команды могут изменить файлы.', 'Testing allows shell commands. This is not a sandbox: commands can change files.'],
      docsAccess: ['Документация — только write и edit для файлов .md, .txt, .rst и .adoc, без команд оболочки.', 'Documentation: write and edit only for .md, .txt, .rst and .adoc files, without shell commands.'],
      writeAccess: ['Реализация и эксплуатация — правки файлов и команды оболочки.', 'Implementation and operations: file edits and shell commands.'],
      multiple: ['Разрешить нескольких участников с этой ролью', 'Allow multiple teammates in this role'],
      copy: ['Создать копию', 'Duplicate'],
      copyOf: ['Копия: {name}', 'Copy of {name}'],
      delete: ['Удалить', 'Delete'],
      confirmDelete: ['Удалить «{name}»?', 'Delete “{name}”?'],
      deleteRoleHint: ['В других чатах, где есть эта роль, потребуется обновить состав.', 'Other chats using this role will need a team update.'],
      deleteTemplateHint: ['Будут удалены все три варианта. Закреплённые составы останутся в чатах.', 'All three variants will be deleted. Pinned teams will remain in their chats.'],
      used: ['Сначала уберите роль из составов: {names}.', 'First remove this role from: {names}.'],
      isDefault: ['Для удаления выберите другой шаблон по умолчанию.', 'Choose another default template before deleting this one.'],
      isCurrent: ['Сначала выберите другой шаблон для этого чата.', 'Choose another template for this chat first.'],
      lastRole: ['В справочнике должна остаться хотя бы одна роль.', 'Keep at least one role in the catalog.'],
      profile: ['Вариант команды', 'Team variant'],
      profileHint: ['У каждого варианта свои роли, модели и лимиты. Основной откроется при выборе шаблона.', 'Each variant has its own roles, models and limits. The default opens when you choose the template.'],
      chatHint: ['Выберите вариант для чата. Сам шаблон не изменится.', 'Choose a variant for this chat. The template stays unchanged.'],
      main: ['Основной', 'Default'],
      mainHint: ['С этого варианта начинается работа по шаблону.', 'This variant is selected when you choose the template.'],
      setMain: ['Сделать основным', 'Set as default'],
      forChat: ['Для чата', 'For chat'],
      repairing: ['Открыт вариант «{view}». Для чата по-прежнему выбран «{profile}».', 'Editing {view}. The chat will still use {profile}.'],
      likeMain: ['Как основной', 'Same as default'],
      likeNormal: ['Как обычный', 'Same as Normal'],
      oneDiff: ['Отличается {count} роль', 'Different roles: {count}'],
      fewDiff: ['Отличаются {count} роли', 'Different roles: {count}'],
      manyDiff: ['Отличаются {count} ролей', 'Different roles: {count}'],
      compared: ['Отличия от варианта «{profile}»: {fields}.', 'Differences from {profile}: {fields}.'],
      differentLimits: ['Другие лимиты', 'Different limits'],
      same: ['Пока совпадает с вариантом «{profile}». Настройте роли ниже.', 'Matches {profile} for now. Customize roles below.'],
      different: ['Отличается от варианта «{profile}»', 'Differs from {profile}'],
      copyFrom: ['Взять за основу…', 'Copy settings from…'],
      copyQuestion: ['Заменить роли и лимиты в варианте «{to}» настройками из «{from}»?', 'Replace the roles and limits in {to} with those from {from}?'],
      copyVariant: ['Заменить настройки', 'Replace settings'],
      how: ['Как работают варианты и лимиты', 'How variants and limits work'],
      initial: ['Начальные настройки для Astra. Для других моделей уровень остаётся прежним. Выбор можно изменить у каждой роли.', 'Starting settings for Astra. Other models keep their effort. You can customize each role.'],
      economy: ['Экономный', 'Economy'],
      normal: ['Обычный', 'Normal'],
      autonomous: ['Автономный', 'Autonomous'],
      economyHint: ['Высокий уровень (High) без длительного режима. Экономия не гарантирована.', 'High effort without persistent runs. Savings are not guaranteed.'],
      normalHint: ['Уровень из справочника ролей или High при смене модели.', 'Role defaults, or High when the model differs.'],
      autonomousHint: ['Длительная работа (Persistent) для анализа, разработки, тестов и эксплуатации, кроме ролей с XHigh. Разрешения не меняются.', 'Persistent runs for analysis, implementation, testing and operations, except XHigh roles. Permissions are unchanged.'],
      parallel: ['Одновременно', 'In parallel'],
      persistent: ['Из них длительно', 'Of these, persistent'],
      limits: ['Лимиты запуска', 'Concurrency limits'],
      limitsHint: ['Первый лимит — сколько участников могут работать одновременно. Второй — сколько из них могут работать в режиме Persistent.', 'The first limit caps simultaneous teammates. The second caps concurrent Persistent runs within that total.'],
      stats: ['Ролей: {count} · до {limit} одновременно', 'Roles: {count} · up to {limit} at once'],
      active: ['Включено: {count} из {total}', 'Enabled: {count} of {total}'],
      add: ['Добавить роль', 'Add role'],
      emptyTeam: ['Добавьте первую роль. Она появится во всех трёх вариантах, дальше их можно настроить отдельно.', 'Add the first role to start all three variants. Then customize them independently.'],
      emptyVariant: ['В этом варианте пока нет ролей. Добавьте хотя бы одну.', 'This variant is empty. Add at least one role.'],
      editMember: ['Настроить: {name}', 'Customize: {name}'],
      editHint: ['Нажмите на модель в строке роли, чтобы выбрать провайдера и настроить запуск.', 'Select the model in a role row to choose a provider and adjust run settings.'],
      removeQuestion: ['Убрать «{name}» из варианта «{profile}»? Остальные варианты и справочник ролей не изменятся.', 'Remove “{name}” from {profile}? Other variants and the role library will not change.'],
      removeOnly: ['Убрать роль', 'Remove role'],
      off: ['Выключена', 'Off'],
      routeDefaults: ['При добавлении в команду', 'When added to a team'],
      allAdded: ['Все роли добавлены', 'All roles added'],
      remove: ['Убрать из состава: {name}', 'Remove from team: {name}'],
      missingRole: ['Роль удалена: {id}', 'Deleted role: {id}'],
      missingHint: ['Уберите удалённую роль или выберите другой шаблон.', 'Remove the deleted role or choose another template.'],
      provider: ['Провайдер', 'Provider'],
      model: ['Модель', 'Model'],
      effort: ['Рассуждение', 'Reasoning effort'],
      low: ['Низкое', 'Low'],
      medium: ['Среднее', 'Medium'],
      high: ['Высокое', 'High'],
      xhigh: ['Очень высокое', 'Extra high'],
      max: ['Максимальное', 'Maximum'],
      longRun: ['Длительное', 'Persistent'],
      auto: ['Авто', 'Auto'],
      noEffort: ['Нет уровней', 'No levels'],
      time: ['Время', 'Time'],
      minutes: ['Время, мин', 'Time, min'],
      budget: ['Пустое поле — лимит чата, сейчас {limit}.', 'An empty time field uses the chat limit, currently {limit}.'],
      noBudget: ['Таймер недоступен. Перед запуском заново включите «Состав команды».', 'Timer unavailable. Re-enable Team composition before starting teammates.'],
      min: ['{value} мин', '{value} min'],
      changeHint: ['Новая модель применяется при запуске или возобновлении остановленного участника. Текущий запрос не меняется.', 'Model changes apply to new runs and when a stopped teammate resumes. A running request is not affected.'],
      unavailable: ['{value} (недоступно)', '{value} (unavailable)'],
      emptyModels: ['Нет доступных моделей. Проверьте подключения провайдеров в DSH.', 'No models available. Check your provider connections in DSH.'],
      partialModels: ['Не все модели загрузились. Сохранённые назначения не изменены.', 'Some models could not be loaded. Saved assignments are unchanged.'],
      refreshFailed: ['Не удалось обновить список моделей. Черновик не изменён.', 'Could not refresh models. Your draft is unchanged.'],
      refreshModels: ['Обновить список', 'Refresh models'],
      loadingModels: ['Обновляем модели…', 'Refreshing models…'],
      needsAccess: ['Нужно разрешение', 'Permission needed'],
      dependsOnChat: ['Зависит от чата', 'Depends on chat'],
      checkingAccess: ['Проверяем разрешения…', 'Checking permissions…'],
      allowedModels: ['Разрешены для запуска', 'Allowed to run'],
      accessHint: ['Выбор можно сохранить. Для запуска разрешите эту модель субагентам.', 'You can save this selection. Allow this model for subagents before running it.'],
      accessOff: ['Сейчас субагенты могут использовать только модель ведущего. Для других моделей включите выбор в разделе «Плагины → Субагент → Выбор модели».', 'Only the parent model can run. Enable model selection under Plugins → Subagent → Model selection to use other models.'],
      accessManual: ['Для запуска попросите владельца DSH разрешить модель в разделе «Плагины → Субагент → Выбор модели».', 'To run this model, ask the DSH owner to allow it under Plugins → Subagent → Model selection.'],
      allowModel: ['Разрешить модель…', 'Allow model…'],
      grantQuestion: ['Разрешить субагентам эту модель во всех чатах?', 'Allow this model for subagents in all chats?'],
      grantHint: ['Разрешение вступит в силу сразу и останется, даже если отменить правки команды. При запуске провайдер получит контекст участника.', 'This takes effect immediately, even if you discard team edits. When used, the provider receives the teammate’s context.'],
      grant: ['Разрешить во всех чатах', 'Allow in all chats'],
      granting: ['Обновляем разрешение…', 'Updating permission…'],
      granted: ['Модель разрешена для субагентов во всех чатах.', 'Model allowed for subagents in all chats.'],
      grantFailed: ['Не удалось подтвердить разрешение. Проверьте настройки субагентов и повторите попытку.', 'Could not confirm permission. Check subagent settings and try again.'],
      accessChanged: ['Разрешения изменились. Проверьте выбор и подтвердите ещё раз.', 'Permissions changed. Check your selection and confirm again.'],
      checkModels: ['Некоторые назначения недоступны. Проверьте провайдера, модель и уровень рассуждения до запуска.', 'Some assignments are unavailable. Check the provider, model and reasoning effort before running.'],
      providerHint: ['Выбранный провайдер получит контекст участника.', 'The selected provider will receive the teammate’s context.'],
      required: ['Укажите название.', 'Enter a name.'],
      invalidName: ['В названии не должно быть управляющих символов.', 'Names cannot contain control characters.'],
      duplicate: ['Такое название уже есть.', 'This name is already in use.'],
      instructionsRequired: ['Заполните инструкции участнику.', 'Enter teammate instructions.'],
      budgetError: ['Укажите от 1 до 525 600 минут целым числом или оставьте поле пустым.', 'Enter 1 to 525,600 whole minutes or leave the field blank.'],
      enableRole: ['Включите хотя бы одну роль.', 'Enable at least one role.'],
      invalid: ['{section} · {name}: {reason}', '{section} · {name}: {reason}'],
      fix: ['Перейти', 'Go to issue'],
      untitled: ['Без названия', 'Untitled'],
      newChats: ['Команда для новых чатов', 'Team for new chats'],
      noChanges: ['Нет несохранённых изменений', 'No unsaved changes'],
      roleLibrary: ['Справочник ролей', 'Role library'],
      retrySave: ['Повторить сохранение', 'Retry save'],
      reloadQuestion: ['Отменить все правки в этом окне и загрузить сохранённые настройки?', 'Discard all changes in this window and load the saved settings?'],
    };

    // Учитываем транспорт Desktop и путь публикации веб-клиента, не обходим авторизацию DSH.
    async function request(body, signal) {
      const transport = globalThis.__DSH_TRANSPORT__?.fetch ?? globalThis.fetch.bind(globalThis);
      const response = await transport('api/team-composer', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]),
      });
      if (!response.ok) throw Object.assign(new Error(), { status: response.status });
      return response.json();
    }

    // Ошибки транспорта не должны показывать пользователю внутренние пути или имена полей схемы.
    function failureText(t, error) {
      if ([401, 403].includes(error.status)) return t('forbidden');
      if (error.status === 413) return t('tooLarge');
      if (error.status === 409) return t('conflict');
      return t('failure');
    }

    // Изменяем только effort, в том числе у временно выключенных ролей.
    function profiled(member, role, profile) {
      if (!role || member.provider !== 'chatgpt-codex' || member.model !== 'gpt-6.3-astra') return member;
      const sameModel = role.provider === member.provider && role.model === member.model;
      let effort = sameModel ? role.effort : 'high';
      if (profile === 'economy') effort = 'high';
      if (profile === 'autonomous' && role.effort !== 'xhigh' && ['implementation', 'test', 'operations', 'analysis'].includes(role.mode)) {
        effort = 'persistent';
      }
      return { ...member, effort };
    }

    // Создаём назначение без служебных полей справочника и без ссылок на редактируемую роль.
    function assignment(role, profile) {
      const { id, provider, model, effort, budgetMinutes } = role;
      return profiled({ roleId: id, enabled: true, provider, model, effort, budgetMinutes }, role, profile);
    }

    // До первой правки старый шаблон остаётся как есть. Готовим только недостающие варианты, не трогая ручной выбор.
    function lineups(team, roles) {
      const { parallel, persistent, members, profile, variants } = team;
      const result = { ...variants, [profile]: { parallel, persistent, members } };
      if (!variants) {
        const byId = new Map(roles.map(role => [role.id, role]));
        for (const p of profiles) if (p !== profile) result[p] = {
          parallel, persistent, members: members.map(m => profiled(m, byId.get(m.roleId), p)),
        };
      }
      return result;
    }

    // Для исполнения нужен ровно один состав. У шаблона это основной вариант, у чата — выбранный пользователем.
    function compose(team, all, profile = team.profile) {
      const { [profile]: active, ...variants } = all;
      return { id: team.id, name: team.name, profile, ...active, variants };
    }

    // Первая роль запускает все три пустых варианта нового шаблона. Последующие правки изолированы.
    function editLineup(team, all, profile, patch, roles) {
      if (patch.members?.length && profiles.every(p => !all[p].members.length)) {
        const first = lineups({ ...team, variants: undefined, profile, ...patch }, roles);
        for (const p of profiles) first[p] = { ...all[p], members: first[p].members };
        return compose(team, first);
      }
      return compose(team, { ...all, [profile]: { ...all[profile], ...patch } });
    }

    // Сравниваем назначения по роли, а не порядку строк. Список полей объясняет, что именно отличается.
    function differences(current, reference) {
      const previous = new Map(reference.members.map(m => [m.roleId, m]));
      const changed = new Set();
      const fields = new Set();
      for (const member of current.members) {
        const other = previous.get(member.roleId);
        previous.delete(member.roleId);
        if (!other || member.enabled !== other.enabled) { fields.add('roles'); changed.add(member.roleId); }
        if (!other) continue;
        if (member.provider !== other.provider || member.model !== other.model) { fields.add('model'); changed.add(member.roleId); }
        if (member.effort !== other.effort) { fields.add('effort'); changed.add(member.roleId); }
        if (member.budgetMinutes !== other.budgetMinutes) { fields.add('time'); changed.add(member.roleId); }
      }
      if (previous.size) fields.add('roles');
      for (const id of previous.keys()) changed.add(id);
      if (current.parallel !== reference.parallel || current.persistent !== reference.persistent) fields.add('limits');
      return { changed, fields };
    }

    // Выключенные назначения и другие варианты тоже могут ссылаться на роль из справочника.
    function usesRole(team, id) {
      return [team, ...Object.values(team.variants ?? {})].some(v => v.members.some(m => m.roleId === id));
    }

    // Пустой лимит наследуется от чата. Дробные минуты и ноль сохранять нельзя.
    function invalidTime({ budgetMinutes: n }) {
      return n !== null && (!Number.isInteger(n) || n < 1 || n > 525600);
    }

    // Копии получают новое имя даже после нескольких последовательных копирований.
    function newEntry(prefix, name, items) {
      const used = new Set(items.map(item => item.name.trim().normalize().toLowerCase()));
      let candidate = name.slice(0, 80);
      for (let i = 2; used.has(candidate.trim().normalize().toLowerCase()); i++) {
        const suffix = ` (${i})`;
        candidate = name.slice(0, 80 - suffix.length) + suffix;
      }
      const bytes = crypto.getRandomValues(new Uint32Array(4));
      const id = prefix + '-' + Array.from(bytes, n => n.toString(16).padStart(8, '0')).join('');
      return { id, name: candidate };
    }

    // Записи чата и библиотеки проверяются отдельно: устаревший чат не мешает редактировать справочник.
    function validate(t, library, chat) {
      const roles = new Set(library.roles.map(role => role.id));
      const groups = [['roles', library.roles], ['templates', library.templates]];
      if (chat) groups.push(['chat', [chat]]);
      for (const [section, items] of groups) {
        const names = new Set();
        for (const item of items) {
          const name = item.name.trim().normalize().toLowerCase();
          let reason, profile, member;
          if (!name) reason = 'required';
          else if (/[\p{Cc}\p{Zl}\p{Zp}]/u.test(name)) reason = 'invalidName';
          else if (names.has(name)) reason = 'duplicate';
          else if (section === 'roles' && !item.instructions.trim()) reason = 'instructionsRequired';
          else if (section === 'roles' && invalidTime(item)) reason = 'budgetError';
          else if (item.members) {
            for (const [p, v] of Object.entries({ [item.profile]: item, ...item.variants })) {
              member = v.members.find(m => !roles.has(m.roleId));
              if (member) reason = 'missingHint';
              else if (!v.members.some(m => m.enabled)) reason = 'enableRole';
              else if ((member = v.members.find(invalidTime))) reason = 'budgetError';
              if (reason) { profile = p; break; }
            }
          }
          if (reason) {
            const title = [item.name.trim() || t('untitled'), profile && t(profile),
              member && library.roles.find(r => r.id === member.roleId)?.name].filter(Boolean).join(' · ');
            return { section, id: item.id, profile, roleId: member?.roleId, reason,
              text: t('invalid', { section: t(section), name: title, reason: t(reason) }) };
          }
          names.add(name);
        }
      }
    }

    // У разных провайдеров встречаются одинаковые идентификаторы моделей.
    function sameRoute(a, b) {
      return a?.provider === b.provider && a.model === b.model;
    }

    // У одноимённых провайдеров и моделей добавляем ID только там, где он нужен для различения.
    function distinctLabels(labels) {
      const seen = new Set();
      const repeats = new Set();
      for (const label of labels.values()) {
        if (seen.has(label)) repeats.add(label);
        seen.add(label);
      }
      for (const [id, label] of labels) if (repeats.has(label)) labels.set(id, `${label} (${id})`);
    }

    // До загрузки формы действуют отметки Host. Без открытого чата модель ведущего неизвестна.
    function modelOptions(catalog, policy) {
      const providers = new Map();
      const names = new Map();
      for (const route of catalog.models) {
        providers.set(route.provider, route.providerName || route.provider);
        if (!names.has(route.provider)) names.set(route.provider, new Map());
        names.get(route.provider).set(route.model, modelLabel(route, route.model));
      }
      distinctLabels(providers);
      for (const group of names.values()) distinctLabels(group);
      return catalog.models.map(route => {
        let allowed = route.allowed;
        if (policy.status === 'ready') {
          allowed = policy.value.enabled ? policy.value.allowedModels.some(m => sameRoute(m, route))
            : catalog.parentModel ? sameRoute(catalog.parentModel, route) : null;
        }
        return { ...route, allowed, providerName: providers.get(route.provider), name: names.get(route.provider).get(route.model) };
      });
    }

    // Различаем отсутствие модели в каталоге и отсутствие разрешения на её запуск.
    function modelWarning(models, entry) {
      if (!models.length) return null;
      const route = models.find(m => sameRoute(m, entry));
      if (!route || (entry.effort && !route.efforts.includes(entry.effort))) return 'unavailable';
      return route.allowed === null ? 'dependsOnChat' : route.allowed ? null : 'needsAccess';
    }

    // В сводке и строке роли показываем одну и ту же пару и состояние доступа.
    function modelSummary(t, models, member) {
      const route = models.find(m => sameRoute(m, member));
      const warning = modelWarning(models, member);
      const name = modelLabel(route, member.model);
      const provider = route?.providerName ?? member.provider;
      const label = warning === 'unavailable' ? t(warning, { value: name }) : name;
      const subtitle = warning && warning !== 'unavailable' ? `${provider} · ${t(warning)}` : provider;
      return { label, subtitle, warning };
    }

    // Стандартные кнопки не должны отправлять форму ввода сообщения в родительском слоте.
    function button(text, onClick, options = {}) {
      return h('button', { type: 'button', onClick, ...options }, text);
    }

    // Небольшие контурные значки используют цвет текста текущей темы.
    function icon(name, size = 17) {
      const paths = {
        templates: 'M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v6H3z M14 15h7v6h-7z',
        roles: 'M4 20a7 7 0 0 1 14 0 M15 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M18 5a4 4 0 0 1 0 7 M19 15q3 1 3 5',
        chat: 'M4 4h16v13H9l-5 4z M8 9h8 M8 13h5',
        defaults: 'm12 3 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.5 6.3-.9z',
        economy: 'M5 18C0 4 15 8 20 3c0 11-2 19-15 15ZM3 21l11-10',
        normal: 'm2 8 10-5 10 5-10 5z M3 12l9 5 9-5 M3 16l9 5 9-5',
        autonomous: 'M5 15a9 9 0 1 1 14 0 M8 19h8 M10 22h4 M12 7l-2 4h4l-2 4',
        effort: 'M5 19v-4m7 4V9m7 10V4', time: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
        add: 'M5 12h14M12 5v14', close: 'M6 6l12 12M6 18 18 6', down: 'M6 9l6 6 6-6',
        copy: 'M8 8h12v13H8z M15 5V3H3v13h2', rename: 'M4 16 17 3l4 4L8 20l-5 1z M14 6l4 4',
        delete: 'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7m4-7v7',
        check: 'm4 12 5 5L20 6', search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
        limits: 'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm8 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
      };
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' },
      h('path', { d: paths[name] }));
    }

    // У иконок без текста одинаковая подпись для всплывающей подсказки и экранного диктора.
    function iconButton(name, label, action, options = {}) {
      return button(icon(name), action, { className: 'dtc-icon', title: label, 'aria-label': label, ...options });
    }

    // Подтверждение заменяет только локальное действие, фокус всегда на безопасной кнопке.
    function confirmRow(t, question, cancel, label, accept) {
      return h('div', { className: 'dtc-row dtc-confirm', role: 'alert' },
        h('span', { className: 'dtc-grow' }, question), button(t('cancel'), cancel, { autoFocus: true }),
        label && button(label, accept, { className: 'dtc-danger' }));
    }

    // Технические идентификаторы остаются в данных и подсказках, не подменяем неизвестные значения.
    function effortName(t, effort) {
      if (!effort) return t('auto');
      if (effort === 'persistent') return t('longRun');
      return ['low', 'medium', 'high', 'xhigh', 'max'].includes(effort) ? t(effort) : effort;
    }

    // Приводим известные семейства к названию продукта, не меняя произвольные пользовательские имена.
    function modelName(value) {
      return value.replace(/^gpt-(\d+(?:\.\d+)?)-([a-z]+)$/, (_, v, n) => `GPT-${v} ${n[0].toUpperCase()}${n.slice(1)}`)
        .replace(/^gemini-(\d+)-([a-z]+)$/, (_, v, n) => `Gemini ${v} ${n[0].toUpperCase()}${n.slice(1)}`);
    }

    // Предпочитаем подписи адаптера; у старых назначений остаётся привычный вид.
    function modelLabel(route, id) {
      return route?.name && route.name !== id ? route.name : modelName(id);
    }

    // Видимая подпись и элемент управления всегда составляют одну доступную цель.
    function field(label, child, className = '') {
      return h('label', { className: `dtc-field ${className}` }, h('span', null, label), child);
    }

    // Один тип поля выбора для маршрутов, шаблонов и числовых лимитов.
    function select(label, value, items, change, extra = {}, className = '') {
      return field(label, h('select', { value, onChange: e => change(e.target.value), ...extra },
        items.map(([id, name]) => h('option', { key: id, value: id }, name))), className);
    }

    // Разрешение — отдельное действие пользователя с собственной ревизией, не часть сохранения команды.
    function ModelAccess({ t, route, policy, grantModel, setSaving }) {
      const [revision, setRevision] = useState(null);
      const [result, setResult] = useState('');
      const description = React.useId();
      const trigger = useRef(null);
      const restore = useRef(false);
      const ready = policy.status === 'ready';
      const enabled = ready && policy.value.enabled;
      const writable = enabled && policy.writable && Number.isInteger(policy.revision);
      const changed = revision !== null && revision !== policy.revision;
      const pending = result === 'granting';
      React.useLayoutEffect(() => {
        if (restore.current && !pending && trigger.current) {
          restore.current = false;
          trigger.current.focus();
        }
      });
      // Не принимаем новую ревизию за ту, которую пользователь видел при подтверждении.
      async function allow() {
        if (pending || changed || !writable || revision === null) return;
        setSaving('access');
        setResult('granting');
        try {
          const ok = await grantModel(route, revision);
          setResult(ok ? 'granted' : 'grantFailed');
        } catch { setResult('grantFailed'); }
        finally { setSaving(false); setRevision(null); }
      }
      if (route.allowed) return result === 'granted' && h('span', { className: 'dtc-wide dtc-note', role: 'status', ref: trigger, tabIndex: -1 }, t('granted'));
      if (writable && revision !== null && !changed) {
        return h('div', { className: 'dtc-wide dtc-confirm dtc-permission', role: 'group', 'aria-label': t('grantQuestion'),
          onKeyDown: e => { if (e.key === 'Escape') { e.preventDefault(); if (!pending) setRevision(null); } } },
          h('strong', null, t('grantQuestion')),
          h('div', { id: description }, `${route.provider} / ${route.model}`, h('div', { className: 'dtc-note' }, t('grantHint'))),
          h('div', { className: 'dtc-row' }, button(t('cancel'), () => setRevision(null), { autoFocus: true }),
            button(t(pending ? 'granting' : 'grant'), allow, { className: 'dtc-primary', disabled: pending, 'aria-describedby': description })));
      }
      return h('div', { className: 'dtc-wide dtc-row dtc-permission' },
        h('span', { className: 'dtc-grow dtc-warning', role: 'status' }, t(changed ? 'accessChanged' : result === 'grantFailed' ? result
          : writable ? 'accessHint' : policy.status === 'loading' ? 'checkingAccess' : ready && !enabled ? 'accessOff' : 'accessManual')),
        writable && button(t('allowModel'), () => { restore.current = true; setResult(''); setRevision(policy.revision); }, { ref: trigger, className: 'dtc-link' }));
    }

    // Подпись группы видна в меню, но не обрезает название выбранной модели в самом поле.
    function modelMenu(t, routes) {
      const available = routes.filter(m => m.allowed !== false);
      const restricted = routes.filter(m => m.allowed === false);
      const option = m => h('option', { key: m.model, value: m.model }, m.name);
      if (!restricted.length) return available.map(option);
      return h(React.Fragment, null,
        !!available.length && h('optgroup', { label: t('allowedModels') }, available.map(option)),
        h('optgroup', { label: t('needsAccess') }, restricted.map(option)));
    }

    // Устаревший выбор остаётся видимым: смену провайдера или модели инициирует только пользователь.
    function ModelFields({ t, models, budgetMinutes, entry, update, role, profile, access }) {
      const errorId = React.useId();
      const current = models.find(m => sameRoute(m, entry));
      const providers = new Map(models.map(m => [m.provider, m.providerName ?? m.provider]));
      const routes = models.filter(m => m.provider === entry.provider);
      const levels = current?.efforts ?? [];
      // Не теряем сохранённое значение, когда оно пропало из каталога.
      function choices(values, value, format = v => v) {
        const pairs = values.map(v => [v, format(v)]);
        if (value && !values.includes(value)) pairs.unshift([value, models.length ? t('unavailable', { value }) : value]);
        return pairs;
      }
      // При ручной смене маршрута не переносим Persistent на произвольную модель.
      function chooseRoute({ provider, model, efforts }) {
        const changed = { provider, model, effort: efforts.includes('high') ? 'high' : '' };
        update(profiled(changed, role, profile));
      }
      const n = entry.budgetMinutes;
      return h(React.Fragment, null,
        select(t('provider'), entry.provider, choices([...providers.keys()], entry.provider, id => providers.get(id)),
          id => chooseRoute(models.find(m => m.provider === id && m.allowed) ?? models.find(m => m.provider === id)),
          { disabled: !models.length, title: entry.provider }),
        field(t('model'), h('select', { value: entry.model, disabled: !routes.length, title: entry.model,
          onChange: e => chooseRoute(routes.find(m => m.model === e.target.value)) },
          !current && h('option', { value: entry.model, disabled: true }, models.length ? t('unavailable', { value: entry.model }) : entry.model),
          modelMenu(t, routes))),
        select(t('effort'), entry.effort, [['', t(current && !levels.length ? 'noEffort' : 'auto')],
          ...choices(levels, entry.effort, v => effortName(t, v) === v ? v : `${effortName(t, v)} · ${v}`)],
        effort => update({ effort }), { title: entry.effort || t('auto'), disabled: !current || (!levels.length && !entry.effort) }),
        field(t('minutes'), h('input', {
          type: 'text', inputMode: 'numeric', autoComplete: 'off', value: n ?? '',
          placeholder: String(budgetMinutes ?? '—'), 'aria-invalid': invalidTime(entry),
          'aria-describedby': invalidTime(entry) ? errorId : undefined,
          onChange: e => {
            const value = e.target.value.trim();
            update({ budgetMinutes: value === '' ? null : /^\d{1,6}$/.test(value) ? Number(value) : value });
          },
        })),
        invalidTime(entry) && h('span', { id: errorId, className: 'dtc-error dtc-wide' }, t('budgetError')),
        current && h(ModelAccess, { key: JSON.stringify([entry.provider, entry.model]), t, route: current, ...access }));
    }

    // Время по умолчанию зависит от чата. Не записываем показанную подсказку в пустое поле.
    function Hints({ t, models, budgetMinutes, entries, catalogPartial, refreshModels, refresh }) {
      const warning = refresh === 'failed' ? 'refreshFailed' : !models.length ? 'emptyModels' : catalogPartial ? 'partialModels' : null;
      return h(React.Fragment, null,
        budgetMinutes === null && h('div', { className: 'dtc-warning', role: 'status' }, t('noBudget')),
        warning && h('div', { className: 'dtc-row dtc-warning', role: 'status' }, h('span', { className: 'dtc-grow' }, t(warning)),
          button(t(refresh === 'loading' ? 'loadingModels' : 'refreshModels'), refreshModels, { className: 'dtc-link', disabled: refresh === 'loading' })),
        entries.some(e => modelWarning(models, e) === 'unavailable') && h('div', { className: 'dtc-warning', role: 'status' }, t('checkModels')));
    }

    // В строке показываем результат настройки. Поля конкретной роли появляются только по запросу.
    function Member({ role, member, profile, different, expanded, toggle, update, remove, ...props }) {
      const { t, models, budgetMinutes } = props;
      const [confirm, setConfirm] = useState(false);
      const editorId = React.useId();
      const name = role ? role.name || t('untitled') : t('missingRole', { id: member.roleId });
      const minutes = member.budgetMinutes ?? budgetMinutes;
      const { label, subtitle, warning } = modelSummary(t, models, member);
      const effort = effortName(t, member.effort);
      const time = minutes == null ? '—' : t('min', { value: minutes });
      return h('div', { className: 'dtc-member', role: 'group', 'aria-label': name, 'data-open': expanded,
        'data-off': !member.enabled, 'data-diff': different, 'data-role': member.roleId },
      h('div', { className: 'dtc-member-line' },
        h('label', { className: 'dtc-toggle', title: role?.instructions },
          h('input', { type: 'checkbox', checked: member.enabled, disabled: !role, onChange: e => update({ enabled: e.target.checked }) }),
          h('span', null, name, h('small', { className: 'dtc-mode' }, role && t(role.mode), !member.enabled && ` · ${t('off')}`))),
        button(h(React.Fragment, null,
          h('span', { className: warning ? 'dtc-warning' : '', title: `${member.provider} / ${member.model}` },
            label, h('small', { className: warning ? 'dtc-warning' : '' }, subtitle)),
          h('span', { title: member.effort || effort }, h('span', { className: 'dtc-level', 'data-long': member.effort === 'persistent' }, effort)),
          h('span', { className: invalidTime(member) ? 'dtc-error' : member.budgetMinutes === null ? 'dtc-note' : '',
            title: member.budgetMinutes === null && budgetMinutes !== null ? t('budget', { limit: time }) : time }, time), icon('down', 16)),
        () => { setConfirm(false); toggle(); }, { className: 'dtc-expand', 'aria-expanded': expanded,
          'aria-controls': expanded ? editorId : undefined, title: t('editMember', { name }),
          'aria-label': [t('editMember', { name }), label, subtitle, effort, time, different].filter(Boolean).join(' · ') })),
      expanded && h('div', { id: editorId, className: 'dtc-member-edit' },
        role ? h('div', { className: 'dtc-route' }, h(ModelFields, { ...props, entry: member, update, role, profile }))
          : h('span', { className: 'dtc-error' }, t('missingHint')),
        confirm ? confirmRow(t, t('removeQuestion', { name, profile: t(profile) }), () => setConfirm(false), t('removeOnly'), remove)
          : h('div', { className: 'dtc-row' },
            h('span', { className: 'dtc-note dtc-grow' }, budgetMinutes !== null && t('budget', { limit: t('min', { value: budgetMinutes }) }), ' ', t('providerHint')),
            button(t('removeOnly'), () => setConfirm(true), { className: 'dtc-quiet dtc-danger', 'aria-label': t('remove', { name }) }))));
    }

    // Сводка строится по назначенным ролям, а не по обещаниям встроенного профиля.
    function stats(t, team) {
      return t('stats', { count: team.members.filter(m => m.enabled).length, limit: team.parallel });
    }

    // В русском склоняем «роль», английская подпись не зависит от числа.
    const roleForms = new Intl.PluralRules('ru');

    // На карточке показываем разницу с основным вариантом, а не число несохранённых правок.
    function variantSummary(t, diff, inChat) {
      const count = diff.changed.size;
      if (!count) return t(diff.fields.size ? 'differentLimits' : inChat ? 'likeNormal' : 'likeMain');
      return t(`${roleForms.select(count)}Diff`, { count });
    }

    // У шаблона просмотр не меняет основной вариант. У чата выбор будет применён только по кнопке внизу.
    function Team({ team, roles, profile, selectProfile, update, inChat, original, issue, ...props }) {
      const { t } = props;
      const all = lineups(team, roles);
      const current = all[profile];
      const { members, parallel, persistent } = current;
      const base = inChat ? 'normal' : team.profile;
      const diffs = Object.fromEntries(profiles.map(p => [p, differences(all[p], all[base])]));
      const { changed, fields } = diffs[profile];
      const repairing = inChat && profile !== team.profile;
      const existing = new Set(members.map(m => m.roleId));
      const byId = new Map(roles.map(role => [role.id, role]));
      const available = roles.filter(role => !existing.has(role.id));
      const numbers = Array.from({ length: 8 }, (_, i) => [i + 1, i + 1]);
      const [open, setOpen] = useState(null);
      const [copyFrom, setCopyFrom] = useState(null);
      const copy = copyFrom?.to === profile ? copyFrom.from : null;
      const rows = useRef(null);
      const focusAdded = useRef(false);
      React.useLayoutEffect(() => {
        if (!focusAdded.current) return;
        focusAdded.current = false;
        const row = rows.current.lastElementChild;
        row.querySelector('.dtc-route :is(select,input):enabled')?.focus({ preventScroll: true });
        row.scrollIntoView({ block: 'nearest' });
      }, [members]);
      const saved = original && lineups(original, roles);
      const changedIds = saved && team !== original ? profiles.filter(p => differences(all[p], saved[p]).fields.size) : [];
      // Не пересоздаём соседние варианты при изменении строки или лимита.
      function patch(fields) {
        update(editLineup(team, all, profile, fields, roles));
      }
      // Добавленная роль сразу открыта для выбора модели и времени.
      function add(id) {
        const role = byId.get(id);
        if (!role) return;
        focusAdded.current = true;
        patch({ members: [...members, assignment(role, profile)] });
        setOpen(id);
      }
      const comparison = fields.size ? t('compared', { profile: t(base), fields: [...fields].map(k => t(k).toLowerCase()).join(', ') })
        : t('same', { profile: t(base) });
      return h(React.Fragment, null,
        h('div', { className: 'dtc-variants', role: 'group', 'aria-label': t('profile') },
          profiles.map(p => button(h(React.Fragment, null,
            icon(p, 20),
            h('span', { className: 'dtc-variant-title' }, t(p),
              changedIds.includes(p) && h('span', { className: 'dtc-dot', role: 'img', 'aria-label': t('changed'), title: t('changed') })),
            h('small', null, p === base ? stats(t, all[p]) : variantSummary(t, diffs[p], inChat)),
            p === profile && icon('check', 16),
            repairing && p === team.profile && h('span', { className: 'dtc-main-tag' }, t('forChat')),
            !inChat && p === team.profile && h('span', { className: 'dtc-main-tag', title: t('mainHint') }, t('main'))),
          () => { if (p !== profile || repairing) { setCopyFrom(null); setOpen(null); selectProfile(p, all); } },
          { key: p, 'data-variant': p, 'aria-pressed': p === profile, title: `${t(p)} · ${stats(t, all[p])}` }))),
        h('div', { className: 'dtc-row dtc-explain' },
          h('span', { className: 'dtc-note dtc-grow', role: 'status' },
            repairing ? t('repairing', { view: t(profile), profile: t(team.profile) }) : profile === base ? t(inChat ? 'chatHint' : 'profileHint') : comparison),
          h('label', { className: 'dtc-picker dtc-subtle' }, icon('copy', 15), t('copyFrom'),
            h('select', { value: '', 'aria-label': t('copyFrom'), onChange: e => setCopyFrom({ from: e.target.value, to: profile }) },
              h('option', { value: '', disabled: true }, t('copyFrom')),
              profiles.filter(p => p !== profile).map(p => h('option', { key: p, value: p }, t(p))))),
          repairing && button(t('choose'), () => selectProfile(profile, all), { className: 'dtc-link' }),
          !inChat && profile !== team.profile && button(t('setMain'), () => update(compose(team, all, profile)),
            { className: 'dtc-link', title: t('mainHint') })),
        copy && confirmRow(t, t('copyQuestion', { from: t(copy), to: t(profile) }), () => setCopyFrom(null), t('copyVariant'), () => {
          patch(all[copy]); setOpen(null); setCopyFrom(null);
        }),
        h('div', { className: 'dtc-row dtc-members-head' },
          h('h3', null, t('roles')), h('span', { className: 'dtc-note dtc-grow' }, t('active', { count: members.filter(m => m.enabled).length, total: members.length })),
          h('label', { className: 'dtc-picker' }, icon('add'), available.length ? t('add') : t('allAdded'),
            h('select', { value: '', 'aria-label': t('add'), disabled: !available.length, onChange: e => add(e.target.value) },
              h('option', { value: '', disabled: true }, t('add')),
              available.map(role => h('option', { key: role.id, value: role.id }, role.name || t('untitled')))))),
        h(Hints, { ...props, entries: members }),
        !members.length && h('div', { className: 'dtc-empty' }, t(profiles.every(p => !all[p].members.length) ? 'emptyTeam' : 'emptyVariant')),
        !!members.length && h('div', { className: 'dtc-members', 'data-variant': profile, ref: rows },
          h('div', { className: 'dtc-columns', 'aria-hidden': true },
            [['role', 'roles'], ['model', 'rename'], ['effort', 'effort'], ['time', 'time']].map(([key, glyph]) => h('span', { key }, icon(glyph, 15), t(key)))),
          members.map(member => h(Member, { key: `${profile}:${member.roleId}`, ...props, role: byId.get(member.roleId), member, profile,
            different: changed.has(member.roleId) ? t('different', { profile: t(base) }) : undefined,
            expanded: open === member.roleId || issue?.roleId === member.roleId,
            toggle: () => setOpen(open === member.roleId ? null : member.roleId),
            update: fields => {
              if (issue?.roleId === member.roleId) setOpen(member.roleId);
              patch({ members: members.map(m => m === member ? { ...m, ...fields } : m) });
            },
            remove: () => { patch({ members: members.filter(m => m !== member) }); setOpen(null); },
          }))),
        !!members.length && h('div', { className: 'dtc-note dtc-edit-hint' }, t('editHint')),
        h('div', { className: 'dtc-row dtc-limits' }, h('strong', { title: t('limitsHint') }, icon('limits'), t('limits')),
          select(t('parallel'), parallel, numbers, n => patch({ parallel: +n, persistent: Math.min(persistent, +n) })),
          select(t('persistent'), persistent, numbers.slice(0, parallel), n => patch({ persistent: +n }), { title: t('limitsHint') })),
        h('details', { className: 'dtc-note' }, h('summary', null, t('how')),
          h('div', null, t('initial')), profiles.map(p => h('div', { key: p }, h('strong', null, `${t(p)}. `), t(`${p}Hint`))),
          h('div', null, t('limitsHint')), h('div', null, t('changeHint'))),
        h('details', { className: 'dtc-note' }, h('summary', null, t('access')),
          ['readAccess', 'testAccess', 'docsAccess', 'writeAccess'].map(key => h('div', { key }, t(key)))));
    }

    // Тип работы влияет на профиль, а инструкции и разрешение нескольких участников — на новые запуски.
    function Role({ entry, update, ...props }) {
      const { t, issue, budgetMinutes } = props;
      const access = { test: 'testAccess', docs: 'docsAccess', implementation: 'writeAccess', operations: 'writeAccess' };
      const errorId = React.useId();
      const invalid = issue?.reason === 'instructionsRequired';
      return h(React.Fragment, null,
        select(t('mode'), entry.mode, modes.map(mode => [mode, t(mode)]), mode => update({ mode })),
        h('div', { className: 'dtc-note', role: 'status' }, t(access[entry.mode] ?? 'readAccess'), ' ', t('newParticipant')),
        field(t('instructions'), h('textarea', { rows: 5, maxLength: 4000, value: entry.instructions, required: true,
          'aria-invalid': invalid, 'aria-describedby': invalid ? errorId : undefined,
          onChange: e => update({ instructions: e.target.value }) })),
        invalid && h('span', { className: 'dtc-error', id: errorId }, t('instructionsRequired')),
        h('label', { className: 'dtc-toggle' }, h('input', { type: 'checkbox', checked: entry.multiple,
          onChange: e => update({ multiple: e.target.checked }) }), t('multiple')),
        h('h3', null, t('routeDefaults')), h('div', { className: 'dtc-note' }, t('roleHint')),
        h('div', { className: 'dtc-route' }, h(ModelFields, { ...props, entry, update })),
        h('div', { className: 'dtc-note' }, budgetMinutes !== null && t('budget', { limit: t('min', { value: budgetMinutes }) }), ' ', t('providerHint')),
        h(Hints, { ...props, entries: [entry] }));
    }

    // Быстрый поиск остаётся локальным: набор текста не перерисовывает назначения команды.
    function LibraryList({ t, items, item, isRole, selectItem, add, defaultId, original }) {
      const [query, setQuery] = useState('');
      const filter = React.useDeferredValue(query).trim().toLowerCase();
      const visible = filter ? items.filter(e => e.name.toLowerCase().includes(filter)) : items;
      const search = t(isRole ? 'searchRoles' : 'searchTemplates');
      const create = t(isRole ? 'newRole' : 'newTemplate');
      const current = useRef(null);
      React.useLayoutEffect(() => {
        current.current?.scrollIntoView({ block: 'nearest' });
      }, [item.id]);
      return h('aside', { className: 'dtc-side', 'aria-label': t(isRole ? 'roleLibrary' : 'templates') },
        h('div', { className: 'dtc-side-top' },
          h('label', { className: 'dtc-search' }, icon('search', 16), h('input', { type: 'search', autoComplete: 'off',
            'aria-label': search, placeholder: search, value: query, onChange: e => setQuery(e.target.value) })),
          select(t(isRole ? 'role' : 'template'), item.id, items.map(e => [e.id, e.name || t('untitled')]), selectItem,
            { title: item.name }, 'dtc-compact'),
          button(h(React.Fragment, null, icon('add'), h('span', null, create)), () => { setQuery(''); add(); },
            { className: 'dtc-create', title: create, 'aria-label': create })),
        h('div', { className: 'dtc-list' },
          !visible.length && h('div', { className: 'dtc-empty' }, t('noMatches'),
            button(t('clear'), () => setQuery(''), { className: 'dtc-link' })),
          visible.map(e => button(h(React.Fragment, null,
            h('span', { className: 'dtc-list-title' }, e.name || t('untitled'),
              !original.includes(e) && h('span', { className: 'dtc-dot', role: 'img', 'aria-label': t('changed'), title: t('changed') })),
            h('small', null, isRole ? t(e.mode) : e.id === defaultId ? t('defaults') : stats(t, e))),
          () => selectItem(e.id), { key: e.id, title: e.name, 'aria-pressed': e === item, ref: e === item ? current : undefined }))));
    }

    // Удаление никогда не удаляет назначения каскадно. Показываем, что именно ещё требуется изменить.
    function DeleteEntry({ t, item, section, library, chat, remove }) {
      const [confirm, setConfirm] = useState(false);
      let blocked;
      if (section === 'roles') {
        const uses = library.templates.filter(team => usesRole(team, item.id)).map(team => team.name);
        if (chat && usesRole(chat, item.id)) uses.unshift(t('chat'));
        if (library.roles.length <= 1) blocked = t('lastRole');
        else if (uses.length) blocked = t('used', { names: uses.join(', ') });
      } else if (item.id === library.defaultId) blocked = t('isDefault');
      else if (item.id === chat?.id) blocked = t('isCurrent');
      if (!confirm) return iconButton('delete', t('delete'), () => setConfirm(true), { className: 'dtc-icon dtc-delete' });
      const question = t('confirmDelete', { name: item.name || t('untitled') });
      return confirmRow(t, blocked || `${question} ${t(section === 'roles' ? 'deleteRoleHint' : 'deleteTemplateHint')}`,
        () => setConfirm(false), !blocked && t('delete'), remove);
    }

    // Черновик живёт только в редакторе. Библиотека и чат сохраняются одним запросом с двумя ревизиями.
    function Editor({ initial, t, target, close, saved, reload, signal, saving, setSaving, dirty, access }) {
      const inChat = Boolean(target.sessionId);
      const { budgetMinutes, revision, chatRevision } = initial;
      const policy = access.useModelPolicy(s => s);
      const [catalog, setCatalog] = useState(initial);
      const [refresh, setRefresh] = useState('');
      const models = React.useMemo(() => modelOptions(catalog, policy), [catalog, policy]);
      const [library, setLibrary] = useState(initial.library);
      const [override, setOverride] = useState(null);
      const [section, setSection] = useState(inChat ? 'chat' : 'templates');
      const [selected, setSelected] = useState({ roles: library.roles[0]?.id, templates: initial.chat.id });
      const [failure, setFailure] = useState(null);
      const [notice, setNotice] = useState('');
      const [renaming, setRenaming] = useState(false);
      const [preview, setPreview] = useState({});
      const [chatPreview, setChatPreview] = useState(null);
      const [replacement, setReplacement] = useState(null);
      const [reset, setReset] = useState(false);
      const panel = useRef(null);
      const focusIssue = useRef(false);
      const nameErrorId = React.useId();
      const { templates, roles, defaultId } = library;
      const defaults = templates.find(item => item.id === defaultId);
      const draft = override ?? (chatRevision === 0 ? defaults : initial.chat);
      const source = templates.find(item => item.id === draft.id);
      // Название не редактируется в чате: если его исправили в шаблоне, не оставляем в составе старую ошибку.
      const chat = source && source.name !== draft.name ? { ...draft, name: source.name } : draft;
      const items = library[section];
      const item = items?.find(e => e.id === selected[section]) ?? items?.[0];
      const saveLibrary = library !== initial.library;
      const saveChat = inChat && (override !== null || (section === 'chat' && chatRevision === 0 && !saveLibrary));
      // Простое открытие унаследованного шаблона не считается изменением.
      React.useLayoutEffect(() => {
        dirty.current = saveLibrary || override !== null;
        return () => { dirty.current = false; };
      }, [dirty, saveLibrary, override]);
      const issue = validate(t, library, saveChat ? chat : null);
      const profile = section === 'templates' ? (Object.hasOwn(preview, item.id) ? preview[item.id] : item.profile) : chatPreview ?? chat.profile;
      const localIssue = issue?.section === section && (!item || issue.id === item.id) && (!issue.profile || issue.profile === profile) ? issue : null;
      const nameError = ['required', 'duplicate', 'invalidName'].includes(localIssue?.reason) && localIssue.reason;
      const common = { t, models, budgetMinutes, issue: localIssue, catalogPartial: catalog.catalogPartial, refresh, refreshModels,
        access: { policy, setSaving, grantModel: access.grantModel } };
      const isRole = section === 'roles';
      const sections = inChat ? ['chat', 'templates', 'roles', 'defaults'] : ['templates', 'roles', 'defaults'];
      React.useLayoutEffect(() => {
        if (focusIssue.current) {
          focusIssue.current = false;
          const field = localIssue?.reason === 'enableRole'
            ? panel.current.querySelector('.dtc-member .dtc-toggle input:enabled') ?? panel.current.querySelector('.dtc-members-head select')
            : panel.current.querySelector('[aria-invalid=true]') ?? panel.current.querySelector('.dtc-member:has(.dtc-toggle input:disabled) .dtc-expand');
          field?.focus();
          field?.scrollIntoView({ block: 'nearest' });
        }
      });

      // После сбоя адаптера обновляем только модели. Правки и ревизии чата остаются прежними.
      async function refreshModels() {
        if (refresh === 'loading') return;
        setRefresh('loading');
        try {
          const next = await request({ action: 'catalog', ...target }, signal);
          if (!signal.aborted) { setCatalog(next); setRefresh(''); }
        } catch { if (!signal.aborted) setRefresh('failed'); }
      }

      // Замена чата выполняется отдельно от просмотра и редактирования общей библиотеки.
      function choose(team, confirmed = false) {
        if (!confirmed && (override || chatRevision)) { setReplacement(team); return; }
        setOverride(team);
        navigate('chat');
      }

      // Выбор записи в справочнике не сбрасывает изменения на других вкладках.
      function navigate(next, id) {
        setSection(next);
        if (id) setSelected({ ...selected, [next]: id });
        setChatPreview(null);
        setNotice('');
        setRenaming(false);
        setReplacement(null);
      }

      // Переход к ошибке меняет только просмотр, а не основной вариант шаблона или выбранный состав чата.
      function fixIssue() {
        navigate(issue.section, issue.id);
        if (issue.profile && issue.section === 'templates') setPreview({ ...preview, [issue.id]: issue.profile });
        if (issue.profile && issue.section === 'chat') setChatPreview(issue.profile);
        if (['required', 'duplicate', 'invalidName'].includes(issue.reason)) setRenaming(true);
        focusIssue.current = true;
      }

      // При создании и копировании сразу выделяем автоматически подобранное название.
      function add(group, copy, fromChat = false) {
        const role = group === 'roles';
        const name = copy ? t('copyOf', { name: copy.name }) : t(role ? 'newRole' : 'newTemplate');
        const route = models.find(m => m.allowed) ?? models[0] ?? roles[0];
        const fields = copy ?? (role ? {
          instructions: '', mode: 'analysis', multiple: false, provider: route.provider, model: route.model,
          effort: route.efforts?.includes('high') ? 'high' : '', budgetMinutes: null,
        } : { parallel: 4, persistent: 2, profile: 'normal', members: [] });
        const next = { ...fields, ...newEntry(role ? 'role' : 'template', name, library[group]) };
        setLibrary({ ...library, [group]: [...library[group], next] });
        navigate(group, next.id);
        if (fromChat) setNotice('asDraft');
        setRenaming(true);
      }

      // Вложенные поля меняет дочерний редактор; заменяем только одну запись выбранного типа.
      function update(change) {
        setLibrary({ ...library, [section]: items.map(e => e === item ? { ...e, ...change } : e) });
      }

      // Удаление ещё не сохранено на Host и отменяется вместе с остальным черновиком.
      function remove() {
        const remaining = items.filter(e => e !== item);
        setLibrary({ ...library, [section]: remaining });
        navigate(section, remaining[0]?.id);
      }

      // Конфликт ревизий не приводит к автоматической перезаписи или потере данных редактора.
      async function save() {
        if (saving || issue || replacement || failure?.status === 409 || !(saveChat || saveLibrary)) return;
        setSaving(true);
        setFailure(null);
        try {
          const result = await request({ action: 'save', ...target, revision, chatRevision,
            ...(saveLibrary ? { library } : {}), ...(saveChat ? { chat } : {}),
          }, signal);
          if (!signal.aborted) saved(result);
        } catch (error) {
          if (!signal.aborted) { setFailure(error); setSaving(false); }
        }
      }

      // Подсказка с указанием области действия доступна и при наличии несохранённых изменений на скрытой вкладке.
      const scope = saveLibrary ? (saveChat ? 'scopeBoth' : 'scopeLibrary') : saveChat ? 'scopeChat' : null;
      const submit = saveLibrary ? (saveChat ? 'both' : 'save') : inChat ? 'apply' : 'save';
      const options = templates.map(e => [e.id, e.name || t('untitled')]);
      let content;
      if (section === 'chat') {
        if (!source) options.unshift([chat.id, t('deleted', { name: chat.name })]);
        content = h(React.Fragment, null,
          h('div', { className: 'dtc-row' },
            select(t('template'), chat.id, options, id => choose(templates.find(e => e.id === id))),
            source && source !== chat && button(t('resetChat'), () => choose(source)),
            button(h(React.Fragment, null, icon('add'), t('asTemplate')), () => add('templates', chat, true), { className: 'dtc-create' })),
          !override && h('div', { className: 'dtc-note' }, t(chatRevision === 0 ? 'inherited' : 'pinned')),
          h(Team, { ...common, roles, team: chat, inChat: true, profile, original: initial.chat.id === chat.id ? initial.chat : source,
            selectProfile: (p, all) => {
              setChatPreview(null);
              if (p !== chat.profile) setOverride(compose(chat, all, p));
            }, update: setOverride }));
      } else if (section === 'defaults') {
        content = h('div', { className: 'dtc-defaults' },
          h('h3', null, t('newChats')), h('div', { className: 'dtc-note' }, t('defaultHint')),
          h('div', { className: 'dtc-row' },
            select(t('defaultTemplate'), defaultId, options, id => setLibrary({ ...library, defaultId: id })),
            button(t('editTemplate'), () => { setPreview({ ...preview, [defaultId]: defaults.profile }); navigate('templates', defaultId); })),
          h('div', { className: 'dtc-row dtc-default-variant', 'data-variant': defaults.profile }, icon(defaults.profile), h('strong', null, t(defaults.profile)), stats(t, defaults)),
          defaults.members.filter(m => m.enabled).map(m => {
            const { label, subtitle, warning } = modelSummary(t, models, m);
            return h('div', { key: m.roleId, className: 'dtc-row dtc-default-member' },
              h('span', { className: 'dtc-grow' }, roles.find(r => r.id === m.roleId)?.name || t('untitled')),
              h('span', null, `${label} · ${effortName(t, m.effort)}`, h('small', { className: warning ? 'dtc-warning' : '' }, subtitle)));
          }));
      } else {
        content = h(React.Fragment, null,
          h('div', { className: 'dtc-row dtc-title' },
            renaming || nameError ? h(React.Fragment, null,
              field(t(isRole ? 'roleName' : 'templateName'), h('input', { value: item.name, required: true,
                autoFocus: true, onFocus: e => e.target.select(), autoComplete: 'off', maxLength: 80,
                'aria-invalid': !!nameError, 'aria-describedby': nameError ? nameErrorId : undefined,
                onKeyDown: e => { if (e.key === 'Enter' && !nameError) setRenaming(false); }, onChange: e => update({ name: e.target.value }) })),
              button(t('done'), () => setRenaming(false), { disabled: !!nameError }))
              : h(React.Fragment, null, h('h3', { className: 'dtc-heading' }, item.name),
                iconButton('rename', t('rename'), () => setRenaming(true)), h('span', { className: 'dtc-spacer' })),
            !isRole && inChat && button(t('choose'), () => choose(compose(item, lineups(item, roles), profile)),
              { title: t('chooseHint', { profile: t(profile) }) }),
            iconButton('copy', t('copy'), () => add(section, item)),
            h(DeleteEntry, { key: item.id, t, item, section, library, chat: inChat ? chat : null, remove })),
          nameError && h('span', { className: 'dtc-error', id: nameErrorId }, t(nameError)),
          isRole ? h(Role, { ...common, entry: item, update }) : h(Team, { ...common, roles, team: item, update, profile,
            original: initial.library.templates.find(e => e.id === item.id), selectProfile: p => setPreview({ ...preview, [item.id]: p }) }));
      }
      const status = scope === 'scopeLibrary' && section === 'templates' && !initial.library.templates.includes(item)
        ? t('savingVariants', { profile: t(item.profile) }) : scope ? t(scope, { profile: t(chat.profile) })
          : section === 'chat' ? t('noChanges') : t('global');
      return h(React.Fragment, null,
        h('div', { className: 'dtc-nav', role: 'group', 'aria-label': t('sections') },
          sections.map(key => button(h(React.Fragment, null, icon(key), t(key)), () => navigate(key),
            { key, 'aria-pressed': key === section, disabled: !!saving || !!replacement }))),
        h('fieldset', { key: section, className: 'dtc-layout', disabled: !!saving || !!replacement, 'aria-label': t(section) },
          item && h(LibraryList, { t, items, item, isRole, selectItem: id => navigate(section, id), add: () => add(section),
            defaultId, original: initial.library[section] }),
          h('div', { ref: panel, key: item?.id ?? chat.id, className: 'dtc-body' },
            notice && h('strong', { role: 'status' }, t(notice)), content)),
        h('div', { className: 'dtc-foot' },
          replacement && confirmRow(t, t('replaceHint', { name: replacement.name }), () => setReplacement(null),
            t('replace'), () => choose(replacement, true)),
          failure && h('div', { className: 'dtc-row dtc-error', role: 'alert' },
            h('span', { className: 'dtc-grow' }, failureText(t, failure)),
            failure.status === 409 && (reset ? confirmRow(t, t('reloadQuestion'), () => setReset(false), t('reload'), reload)
              : button(t('reload'), () => setReset(true)))),
          !replacement && issue && h('div', { className: 'dtc-row dtc-error', role: 'status' },
            h('span', { className: 'dtc-grow' }, issue.text), button(t('fix'), fixIssue)),
          saving && h('progress', { 'aria-label': t(saving === 'access' ? 'granting' : 'saving') }),
          !replacement && h('div', { className: 'dtc-row' },
            h('span', { className: 'dtc-grow dtc-note dtc-scope', role: 'status' },
              (saveLibrary || override) && h('span', { className: 'dtc-dot', title: t('changed') }), status),
            button(t(saveLibrary || override ? 'cancel' : 'close'), close, { disabled: !!saving, className: 'dtc-quiet' }),
            button(t(saving === true ? 'saving' : failure && failure.status !== 409 ? 'retrySave' : submit), save,
              { className: 'dtc-primary', disabled: !!saving || !!issue || !scope || failure?.status === 409 }))));
    }

    // Нативный модальный слой удерживает фокус, обрабатывает Escape и возвращает фокус кнопке.
    // Portal из DSH выводит диалог за пределы области ввода, не создавая второй корень React.
    function Dialog({ t, target, close, saved, access }) {
      const dialog = useRef(null);
      const dirty = useRef(false);
      const [discard, setDiscard] = useState(false);
      const returnFocus = useRef(null);
      const fromBackdrop = useRef(false);
      const titleId = React.useId();
      const discardId = React.useId();
      const [attempt, setAttempt] = useState(0);
      const [result, setResult] = useState(null);
      const [saving, setSaving] = useState(false);
      React.useLayoutEffect(() => {
        const node = dialog.current;
        const trigger = node.ownerDocument.activeElement;
        node.showModal();
        return () => { node.close(); trigger?.focus(); };
      }, []);
      React.useLayoutEffect(() => {
        if (!discard && returnFocus.current) {
          returnFocus.current.focus();
          returnFocus.current = null;
        }
      }, [discard]);
      useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        request({ action: 'get', ...target }, signal).then(initial => {
          if (!signal.aborted) setResult({ initial, signal });
        }, error => {
          if (!signal.aborted) setResult({ error });
        });
        return () => controller.abort();
      }, [attempt, target.sessionId, target.presetId]);
      // Перечитываем состояние только по явной команде пользователя, не перезаписывая активный черновик.
      function reload() {
        setResult(null);
        setAttempt(n => n + 1);
      }
      // Не уничтожаем введённые роли по случайному Escape. Редактор остаётся смонтированным.
      function requestClose() {
        if (saving) return;
        if (discard) { setDiscard(false); return; }
        if (dirty.current) {
          returnFocus.current = dialog.current.ownerDocument.activeElement;
          setDiscard(true);
        }
        else close();
      }
      // Перетаскивание выделения из поля за край окна не должно закрывать диалог.
      function outside(e) {
        if (e.target !== e.currentTarget) return false;
        const box = e.currentTarget.getBoundingClientRect();
        return e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
      }
      let body;
      if (!result) {
        body = h('div', { className: 'dtc-body', role: 'status' }, t('loading'), h('progress', { 'aria-label': t('loading') }));
      } else if (result.error || (target.sessionId && !result.initial.compatible)) {
        body = h('div', { className: 'dtc-body dtc-row' },
          h('span', { className: 'dtc-error dtc-grow', role: 'alert' }, result.error
            ? failureText(t, result.error) : t('incompatible')),
          button(t('retry'), reload));
      } else {
        body = h(Editor, { ...result, t, target, close: requestClose, saved, reload, saving, setSaving, dirty, access });
      }
      return h('dialog', {
        className: 'dtc-window', ref: dialog, 'aria-labelledby': titleId,
        'data-discard': discard, 'aria-describedby': discard ? discardId : undefined,
        onCancel: e => { e.preventDefault(); requestClose(); },
        onKeyDown: e => e.stopPropagation(), onPointerDown: e => { fromBackdrop.current = outside(e); },
        onClick: e => { e.stopPropagation(); if (!discard && fromBackdrop.current && outside(e)) requestClose(); },
      }, h('style', null, css),
      h('div', { className: 'dtc-head dtc-row' },
        !discard && icon('roles', 22), h('h2', { id: titleId, className: 'dtc-grow' }, t(discard ? 'discardQuestion' : target.sessionId ? 'title' : 'settings')),
        iconButton('close', t(discard ? 'returnToDraft' : 'close'), requestClose, { disabled: !!saving })),
      h('div', { style: { display: discard ? 'none' : 'contents' } }, body),
      discard && h('div', { className: 'dtc-discard' },
        h('div', { id: discardId, className: 'dtc-note', role: 'alert' }, t('discardHint')),
        h('div', { className: 'dtc-row' },
          button(t('discard'), close, { className: 'dtc-danger' }),
          button(t('returnToDraft'), () => setDiscard(false), { className: 'dtc-primary', autoFocus: true }))));
    }

    // Одинаковое окно для двух точек входа. На странице плагина не передаём идентификатор чата.
    function Launcher({ t, Portal, target, access }) {
      const [open, setOpen] = useState(false);
      const [saved, setSaved] = useState(false);
      const inChat = Boolean(target.sessionId);
      const label = t(inChat ? 'title' : 'editLibrary');
      const className = inChat ? 'dtc-trigger' : 'dtc-config';
      useEffect(() => {
        if (!saved) return;
        const timer = setTimeout(() => setSaved(false), 2500);
        return () => clearTimeout(timer);
      }, [saved]);
      return h(React.Fragment, null,
        h('style', null, triggerCss),
        !inChat && h('p', { className: 'dtc-summary' }, t('summary')),
        button(h(React.Fragment, null,
          h('svg', { viewBox: '0 0 24 24', width: 18, height: 18, 'aria-hidden': true, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' },
            !saved && h('circle', { cx: 12, cy: 7.5, r: 3.5 }),
            h('path', { d: saved ? 'M4 13l5 5L20 6' : 'M6 20a6 6 0 0 1 12 0M5 6a3 3 0 0 0 0 6M1.5 18a4 4 0 0 1 4-4M19 6a3 3 0 0 1 0 6M22.5 18a4 4 0 0 0-4-4' })),
          h('span', null, saved ? t('saved') : label)),
        () => { setOpen(true); setSaved(false); }, {
          className, title: saved ? t('saved') : label, 'aria-label': label, 'aria-haspopup': 'dialog', 'aria-expanded': open,
        }),
        saved && h('span', { className: 'dtc-status', role: 'status' }, t('saved')),
        open && h(Portal, null, h(Dialog, { t, target, access, close: () => setOpen(false), saved: () => { setOpen(false); setSaved(true); } })));
    }

    // Проверяем только поддержку делегирования: тяжёлый каталог моделей загрузится по нажатию.
    function CompatibleLauncher({ t, Portal, target, blank, access }) {
      const [state, setState] = useState('checking');
      const [retry, setRetry] = useState(0);
      useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        request({ action: 'check', ...target }, signal).then(result => {
          if (!signal.aborted) setState(result.compatible ? 'ready' : 'hidden');
        }, () => { if (!signal.aborted) setState('failed'); });
        return () => controller.abort();
      }, [target.sessionId, target.presetId, blank, retry]);
      if (state === 'failed') return button('↻', () => { setState('checking'); setRetry(n => n + 1); }, {
        title: t('checkFailed'), 'aria-label': t('checkFailed'),
      });
      return state === 'ready' ? h(Launcher, { t, Portal, target, access }) : null;
    }

    // Исключаем детей и по адресу, и по каталогу: адрес может появиться позже происхождения чата.
    function Composer({ t, sessionId, useSession, useSessions, useProjection, useDocumentPortal, useModelPolicy, grantModel }) {
      const Portal = useDocumentPortal();
      const team = useProjection('agentTeam');
      const unavailable = useSession(s => s.subagent !== null || s.removed);
      const blank = useSession(s => s.blank);
      const child = useSessions(s => s.byId[sessionId]?.origin === 'subagent');
      const preset = useSessions(s => s.byId[sessionId]?.projectionValues?.agentPreset);
      if (!team?.enabled || unavailable || child) return null;
      const presetId = typeof preset === 'string' ? preset : undefined;
      return h(CompatibleLauncher, { key: `${sessionId}:${presetId ?? ''}`, t, Portal, target: { sessionId, presetId }, blank, access: { useModelPolicy, grantModel } });
    }

    // Страница настроек работает и до появления первого чата.
    function Settings({ t, view, useDocumentPortal, useModelPolicy, grantModel }) {
      const Portal = useDocumentPortal();
      return view === 'page' ? h(Launcher, { t, Portal, target: {}, access: { useModelPolicy, grantModel } }) : t('summary');
    }

    const triggerCss = `
      .dtc-trigger,.dtc-config { display:inline-flex; align-items:center; justify-content:center; gap:6px; max-width:100%; min-height:30px; padding:4px 8px; border-radius:9px; color:var(--dsw-alias-label-primary); background:transparent; font:inherit; font-size:13px; line-height:1.35; cursor:pointer; }
      .dtc-trigger { border:0; white-space:nowrap; flex-shrink:0; }
      .dtc-config { border:1px solid var(--dsw-alias-border-l2); min-height:34px; padding:6px 12px; }
      .dtc-summary { color:var(--dsw-alias-label-secondary); font-size:13px; margin:0 0 8px; }
      .dtc-trigger:hover,.dtc-config:hover { background:var(--dsw-alias-bg-layer-2); }
      .dtc-trigger:focus-visible,.dtc-config:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
      .dtc-status { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
      @container (max-width:620px) { .dtc-trigger span { display:none; } .dtc-trigger { padding:5px; } }
      @media (max-width:620px) { .dtc-trigger span { display:none; } .dtc-trigger { padding:5px; } }
      @media (pointer:coarse) { .dtc-config,.dtc-trigger { min-height:44px; min-width:44px; } }
    `;

    const css = `
      .dtc-window {
        --ink:var(--dsw-alias-label-primary); --muted:color-mix(in srgb,var(--dsw-alias-label-secondary) 74%,var(--ink));
        --line:var(--dsw-alias-border-l2); --rule:var(--dsw-alias-border-l1);
        --surface:var(--dsw-alias-bg-base); --well:var(--dsw-alias-bg-layer-1); --hover:var(--dsw-alias-bg-layer-2);
        /* В штатной теме brand-primary совпадает с текстом. Для действий берём цвет фокуса DSH. */
        --accent:var(--dsw-alias-state-business-primary,var(--dsw-alias-brand-primary)); --variant:var(--accent);
        --tone:color-mix(in srgb,var(--accent) 10%,var(--surface)); --key:color-mix(in srgb,var(--accent) 78%,var(--ink));
        --action-base:color-mix(in srgb,var(--accent) 92%,var(--dsw-alias-bg-overlay));
        --danger:color-mix(in srgb,var(--dsw-alias-state-error-primary) 74%,var(--ink)); --pad:24px; --target:36px;
        position:fixed; inset:0; margin:auto; padding:0; width:min(1190px,calc(100vw - 48px)); max-width:none;
        height:min(1000px,calc(100dvh - 76px)); max-height:none; overflow:hidden; border-radius:20px; border:1px solid var(--line);
        background:var(--surface); color:var(--ink); font:inherit; font-size:14px; line-height:1.45; overflow-wrap:anywhere;
        box-shadow:0 18px 70px color-mix(in srgb,var(--surface) 44%,transparent); text-align:start; user-select:text;
      }
      .dtc-window[open] { display:flex; flex-direction:column; }
      .dtc-window[open]:not(:has(.dtc-layout)) { height:fit-content; max-width:min(540px,96vw); max-height:88dvh; }
      .dtc-window::backdrop { backdrop-filter:blur(4px); background:color-mix(in srgb,var(--dsw-alias-bg-base) 58%,transparent); }
      .dtc-window,.dtc-window * { box-sizing:border-box; }
      .dtc-window svg { flex:none; }
      .dtc-window h2,.dtc-window h3 { font:inherit; font-weight:600; font-size:16px; line-height:1.35; margin:0; }
      .dtc-window h2,.dtc-window .dtc-heading { font-size:19px; letter-spacing:-.02em; }
      .dtc-window .dtc-note,.dtc-window small { color:var(--muted); font-size:13px; font-weight:400; }
      .dtc-window small { display:block; font-size:12px; margin-top:2px; }
      .dtc-window summary { cursor:pointer; min-height:var(--target); padding-block:8px; }
      .dtc-window details + details { margin-top:0; }
      .dtc-window details > div { margin:0 0 7px 15px; }
      .dtc-window .dtc-row { display:flex; flex-wrap:wrap; align-items:center; gap:10px; min-width:0; }
      .dtc-window .dtc-grow,.dtc-window .dtc-row > .dtc-field { flex:1 1 180px; min-width:0; }
      .dtc-window .dtc-row:has(> .dtc-field) { align-items:end; }
      .dtc-window .dtc-spacer { flex:1; }
      .dtc-window .dtc-confirm { flex-basis:100%; padding:10px; border:1px solid var(--line); border-radius:10px; color:var(--ink); background:var(--surface); }
      .dtc-window .dtc-error,.dtc-window .dtc-danger,.dtc-window .dtc-delete:hover { color:var(--danger); }
      .dtc-window .dtc-warning { color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 70%,var(--ink)); font-size:13px; }
      .dtc-window .dtc-field { display:flex; flex-direction:column; gap:5px; min-width:0; }
      .dtc-window .dtc-field > span { font-size:13px; color:var(--muted); }
      .dtc-window :is(button,input:where(:not([type=checkbox])),textarea,select),.dtc-window .dtc-picker {
        font:inherit; color:var(--ink); border:1px solid var(--line); background:var(--surface); padding:7px 11px;
        min-width:0; max-width:100%; min-height:var(--target); border-radius:9px; line-height:1.35;
      }
      .dtc-window button,.dtc-window .dtc-picker,.dtc-window .dtc-limits strong { display:inline-flex; align-items:center; justify-content:center; gap:7px; font-weight:500; }
      .dtc-window input[type=checkbox] { width:17px; height:17px; flex:none; margin:0; accent-color:var(--accent); }
      .dtc-window .dtc-toggle { display:flex; align-items:center; gap:10px; min-width:0; min-height:var(--target); font-weight:500; cursor:pointer; }
      .dtc-window textarea { resize:vertical; width:100%; min-height:110px; line-height:1.5; }
      .dtc-window progress { width:100%; height:5px; display:block; accent-color:var(--accent); }
      .dtc-window :is(button,select,input[type=checkbox]):enabled { cursor:pointer; }
      .dtc-window :is(button,input,textarea,select,summary):focus-visible,.dtc-window .dtc-picker:focus-within { outline:2px solid var(--accent); outline-offset:2px; }
      .dtc-window [aria-invalid=true] { border-color:var(--danger); }
      .dtc-window :where(button,.dtc-picker):hover { background:var(--hover); }
      .dtc-window :disabled:not(fieldset,option,.dtc-picker select),.dtc-window .dtc-picker:has(> select:disabled) { opacity:.58; cursor:default; }
      .dtc-window .dtc-icon,.dtc-window .dtc-link,.dtc-window .dtc-quiet { background:transparent; border-color:transparent; }
      .dtc-window .dtc-icon { color:var(--muted); width:var(--target); padding:0; }
      .dtc-window .dtc-link { color:var(--key); padding-inline:6px; font-weight:600; }
      .dtc-window .dtc-primary { font-weight:600; padding-inline:18px; background:color-mix(in srgb,var(--dsw-alias-brand-primary) 18%,var(--action-base)); border-color:transparent; color:var(--surface); }
      .dtc-window .dtc-primary:enabled:hover { background:color-mix(in srgb,var(--dsw-alias-brand-primary) 28%,var(--action-base)); }
      .dtc-window .dtc-primary:disabled { background:var(--well); color:var(--muted); border-color:var(--line); }
      .dtc-window .dtc-head { flex:none; padding:15px var(--pad) 7px; }
      .dtc-window .dtc-head > svg { color:var(--key); background:var(--tone); width:34px; height:34px; padding:6px; border-radius:10px; }
      .dtc-window .dtc-nav { padding-inline:var(--pad); display:flex; gap:18px; flex:none; border-bottom:1px solid var(--line); }
      .dtc-window .dtc-nav button { color:var(--muted); border:0; background:transparent; padding:10px 3px 13px; border-radius:0; }
      .dtc-window .dtc-nav button:is(:hover,[aria-pressed=true]) { color:var(--key); }
      .dtc-window .dtc-nav button[aria-pressed=true] { box-shadow:inset 0 -3px var(--accent); font-weight:600; }
      .dtc-window .dtc-nav button:focus-visible { outline-offset:-2px; }
      .dtc-window .dtc-layout { display:flex; flex:1; border:0; padding:0; margin:0; min-height:0; min-width:0; }
      .dtc-window .dtc-body,.dtc-window .dtc-list,.dtc-window .dtc-foot { min-height:0; min-width:0; overflow:auto; overscroll-behavior:contain; scrollbar-width:thin; }
      .dtc-window .dtc-body { flex:1; padding:20px var(--pad) var(--pad); scroll-padding:16px; }
      .dtc-window .dtc-body > * + *,.dtc-window .dtc-defaults > * + * { margin-top:14px; }
      .dtc-window .dtc-foot { padding:14px var(--pad); border-top:1px solid var(--line); max-height:40dvh; flex:none; }
      .dtc-window .dtc-foot > * + * { margin-top:10px; }
      .dtc-window .dtc-dot { display:inline-block; flex:none; width:7px; height:7px; margin:0 6px 2px; background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 70%,var(--ink)); border-radius:50%; corner-shape:round; }
      .dtc-window .dtc-scope .dtc-dot { margin-inline:0 9px; }
      .dtc-window .dtc-side { flex:0 0 clamp(230px,24%,288px); display:flex; flex-direction:column; min-width:0; background:var(--well); border-inline-end:1px solid var(--line); }
      .dtc-window .dtc-side-top { display:flex; flex-direction:column; gap:10px; padding:20px 16px 10px; }
      .dtc-window .dtc-search { display:flex; align-items:center; position:relative; }
      .dtc-window .dtc-search svg { position:absolute; inset-inline-start:11px; color:var(--muted); pointer-events:none; }
      .dtc-window .dtc-search input { width:100%; padding-inline-start:35px; }
      .dtc-window .dtc-create,.dtc-window .dtc-picker:has(> select:enabled) { color:var(--key); font-weight:600; }
      .dtc-window .dtc-create,.dtc-window .dtc-picker:not(.dtc-subtle):has(> select:enabled) { border-color:color-mix(in srgb,var(--accent) 38%,var(--line)); }
      .dtc-window .dtc-create:enabled:hover,.dtc-window .dtc-picker:has(> select:enabled):hover { background:var(--tone); }
      .dtc-window .dtc-compact { display:none; }
      .dtc-window .dtc-list { padding:2px 10px 16px; scroll-padding:6px; }
      .dtc-window .dtc-list button { display:block; width:100%; text-align:start; padding:12px 14px; border-color:transparent; background:transparent; margin-top:3px; border-radius:11px; }
      .dtc-window .dtc-list button:hover,.dtc-window :is(.dtc-icon,.dtc-link,.dtc-quiet):hover { background:var(--hover); }
      .dtc-window .dtc-list button[aria-pressed=true] { background:var(--tone); box-shadow:inset 3px 0 var(--accent); border-color:var(--line); font-weight:600; }
      .dtc-window .dtc-list small { margin-top:4px; }
      .dtc-window .dtc-title { gap:5px; }
      .dtc-window .dtc-title h3 { min-width:0; max-width:100%; }
      .dtc-window [data-variant=economy] { --variant:color-mix(in srgb,var(--dsw-alias-state-success-primary) 71%,var(--ink)); }
      .dtc-window [data-variant=autonomous] { --variant:var(--dsw-alias-state-done-primary,var(--accent)); }
      .dtc-window .dtc-variants { container:dtc-variants / inline-size; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; }
      .dtc-window .dtc-variants button {
        position:relative; display:grid; grid-template-columns:auto minmax(0,1fr) auto; grid-template-areas:'symbol title check' 'symbol summary summary';
        align-content:center; gap:4px 12px; min-height:80px; padding:12px 15px; text-align:start; border-radius:13px;
        background:color-mix(in srgb,var(--variant) 4%,var(--surface)); border-color:color-mix(in srgb,var(--variant) 24%,var(--line));
      }
      .dtc-window .dtc-variants button:hover { border-color:var(--variant); background:color-mix(in srgb,var(--variant) 8%,var(--surface)); }
      .dtc-window .dtc-variants button[aria-pressed=true] { background:color-mix(in srgb,var(--variant) 12%,var(--surface)); border-color:var(--variant); box-shadow:inset 0 0 0 1px var(--variant); }
      .dtc-window .dtc-variants button > svg:first-child { grid-area:symbol; width:40px; height:40px; padding:9px; border-radius:12px; color:color-mix(in srgb,var(--variant) 80%,var(--ink)); background:color-mix(in srgb,var(--variant) 15%,transparent); }
      .dtc-window .dtc-variants button > svg:nth-of-type(2) { grid-area:check; width:19px; height:19px; padding:3px; border-radius:50%; corner-shape:round; background:var(--variant); color:var(--surface); stroke-width:3; }
      .dtc-window .dtc-variant-title { grid-area:title; display:flex; gap:7px; align-items:center; font-weight:600; font-size:15px; }
      .dtc-window .dtc-variant-title .dtc-dot { margin:0; }
      .dtc-window .dtc-variants small { grid-area:summary; margin:0; font-size:13px; font-variant-numeric:tabular-nums; }
      .dtc-window .dtc-main-tag { position:absolute; top:-10px; inset-inline-end:14px; font-size:11px; padding:2px 8px; line-height:1.35; background:var(--surface); color:color-mix(in srgb,var(--variant) 72%,var(--ink)); border:1px solid var(--variant); border-radius:20px; corner-shape:round; }
      @container dtc-variants (max-width:890px) {
        .dtc-window .dtc-variants button { grid-template-areas:'symbol title check' 'summary summary summary'; gap:6px; padding-inline:10px; }
        .dtc-window .dtc-variants button > svg:first-child { width:28px; height:28px; padding:5px; border-radius:8px; }
      }
      .dtc-window .dtc-explain { min-height:var(--target); margin-top:5px; }
      .dtc-window .dtc-members-head { margin-top:10px; }
      .dtc-window .dtc-members-head .dtc-grow { flex-basis:auto; }
      .dtc-window .dtc-picker { position:relative; cursor:pointer; white-space:normal; }
      .dtc-window .dtc-picker.dtc-subtle { font-size:13px; border-color:transparent; padding-inline:6px; }
      .dtc-window .dtc-picker select { position:absolute; inset:0; width:100%; height:100%; opacity:0; }
      .dtc-window .dtc-members { --columns:minmax(0,1.45fr) minmax(0,1fr) minmax(0,.82fr) minmax(0,.52fr) 18px; margin-top:8px; }
      .dtc-window .dtc-columns,.dtc-window .dtc-member-line { display:grid; grid-template-columns:var(--columns); column-gap:12px; padding-inline:12px; }
      .dtc-window .dtc-columns { color:var(--muted); background:color-mix(in srgb,var(--accent) 5%,var(--well)); font-size:12px; font-weight:500; padding-block:8px; border-radius:8px; }
      .dtc-window .dtc-columns span { display:flex; align-items:center; gap:5px; }
      .dtc-window .dtc-columns svg,.dtc-window .dtc-limits svg { color:var(--key); }
      .dtc-window .dtc-member { border-bottom:1px solid var(--rule); }
      .dtc-window .dtc-member-line .dtc-toggle { padding-block:9px; }
      .dtc-window .dtc-member[data-off=true] .dtc-member-line { color:var(--muted); }
      .dtc-window .dtc-member[data-diff] { box-shadow:inset 3px 0 var(--variant); }
      .dtc-window .dtc-member-line:hover,.dtc-window .dtc-member[data-open=true] { background:var(--well); border-radius:9px; }
      .dtc-window .dtc-expand { display:grid; grid-column:2/-1; grid-template-columns:subgrid; gap:inherit; width:100%; min-height:44px; padding:0; text-align:start; border:none; color:inherit; font-weight:400; font-variant-numeric:tabular-nums; background:transparent; }
      .dtc-window .dtc-expand svg { color:var(--muted); }
      .dtc-window .dtc-expand:is(:hover,:focus-visible,[aria-expanded=true]) > :is(svg,span:first-child:not(.dtc-warning)) { color:var(--key); }
      .dtc-window .dtc-expand[aria-expanded=true] svg { transform:rotate(180deg); }
      .dtc-window .dtc-level { font-size:13px; }
      .dtc-window .dtc-level[data-long=true] { color:var(--key); font-weight:600; }
      .dtc-window .dtc-member-edit { padding:8px 14px 12px; }
      .dtc-window .dtc-member-edit .dtc-row { margin-top:10px; }
      .dtc-window .dtc-route { display:grid; gap:10px; align-items:end; grid-template-columns:1fr 1.15fr 1.1fr minmax(88px,.52fr); }
      .dtc-window .dtc-wide { grid-column:1/-1; font-size:13px; }
      .dtc-window .dtc-permission { min-width:0; }
      .dtc-window .dtc-permission > div { margin-top:6px; }
      .dtc-window .dtc-permission .dtc-row { justify-content:flex-end; }
      .dtc-window .dtc-edit-hint { margin-top:8px; font-size:12px; }
      .dtc-window .dtc-limits { padding:12px 14px; gap:16px; background:var(--well); border-radius:12px; }
      .dtc-window .dtc-limits strong { align-self:center; font-weight:600; margin-inline-end:auto; }
      .dtc-window .dtc-limits > .dtc-field { flex:0 1 auto; flex-direction:row; align-items:center; gap:8px; }
      .dtc-window .dtc-limits select { min-width:56px; }
      .dtc-window .dtc-empty { padding:20px 12px; text-align:center; font-size:14px; color:var(--muted); }
      .dtc-window .dtc-default-variant { padding:10px 12px; border-radius:9px; background:color-mix(in srgb,var(--variant) 9%,var(--surface)); }
      .dtc-window .dtc-default-variant svg { color:var(--variant); }
      .dtc-window .dtc-default-member { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); border-bottom:1px solid var(--rule); padding:10px 12px; margin-top:0; }
      @media (max-width:1050px) {
        .dtc-window { --pad:16px; }
        .dtc-window .dtc-variants button { padding:14px 9px; }
        .dtc-window .dtc-variant-title { font-size:14px; gap:5px; }
        .dtc-window .dtc-limits > .dtc-field { flex-direction:column; align-items:stretch; }
        .dtc-window .dtc-limits { gap:10px; }
      }
      @media (max-width:890px) {
        .dtc-window { width:calc(100vw - 24px); height:calc(100dvh - 40px); }
        .dtc-window .dtc-layout { flex-direction:column; }
        .dtc-window .dtc-side { flex:none; border:0; border-bottom:1px solid var(--rule); }
        .dtc-window .dtc-side-top { flex-direction:row; align-items:end; padding:9px var(--pad); }
        .dtc-window .dtc-compact { display:flex; flex:1; }
        .dtc-window .dtc-list,.dtc-window .dtc-search { display:none; }
        .dtc-window .dtc-route { grid-template-columns:repeat(2,minmax(0,1fr)); }
      }
      @media (max-width:620px) {
        .dtc-window { --pad:13px; width:calc(100vw - 12px); height:calc(100dvh - 48px); border-radius:14px; }
        .dtc-window .dtc-head { padding-block:6px 0; }
        .dtc-window .dtc-nav { gap:5px; justify-content:space-between; }
        .dtc-window .dtc-nav button { font-size:13px; padding:8px 0; }
        .dtc-window .dtc-nav svg,.dtc-window .dtc-side-top .dtc-create span,.dtc-window .dtc-columns { display:none; }
        .dtc-window .dtc-body,.dtc-window .dtc-foot { padding-block:12px; }
        .dtc-window .dtc-heading { font-size:17px; flex-basis:calc(100% - 130px); }
        .dtc-window .dtc-variants { gap:5px; margin-top:16px; }
        .dtc-window .dtc-variants button { grid-template-columns:minmax(0,1fr); grid-template-areas:'symbol' 'title' 'summary'; justify-items:center; align-content:start; padding:14px 4px 8px; text-align:center; }
        .dtc-window .dtc-variant-title { font-size:13px; }
        .dtc-window .dtc-variants button > svg:nth-of-type(2) { grid-area:auto; position:absolute; top:14px; inset-inline-end:6px; width:16px; height:16px; }
        .dtc-window .dtc-main-tag { width:max-content; inset-inline-end:50%; transform:translateX(50%); }
        .dtc-window .dtc-variant-title .dtc-dot { position:absolute; top:16px; inset-inline-start:8px; }
        .dtc-window .dtc-variants small { font-size:12px; }
        .dtc-window .dtc-default-member { grid-template-columns:minmax(0,1fr); gap:4px; }
        .dtc-window .dtc-member-line { display:block; padding:8px 6px; }
        .dtc-window .dtc-member-line .dtc-toggle { padding:0; }
        .dtc-window .dtc-expand { padding-inline-start:27px; display:flex; gap:7px; flex-wrap:wrap; justify-content:start; font-size:13px; }
        .dtc-window .dtc-expand svg { margin-inline-start:auto; }
        .dtc-window .dtc-member-edit { padding-inline:8px; }
        .dtc-window .dtc-limits strong { flex-basis:100%; justify-content:start; }
        .dtc-window .dtc-limits > .dtc-field { flex:1 1 100px; }
        .dtc-window .dtc-foot .dtc-grow { flex-basis:100%; }
        .dtc-window .dtc-foot button { flex-grow:1; }
      }
      @media (max-width:380px) {
        .dtc-window .dtc-nav { flex-wrap:wrap; }
        .dtc-window .dtc-nav button { flex:1 1 40%; }
        .dtc-window .dtc-variants { grid-template-columns:1fr; gap:9px; }
        .dtc-window .dtc-variants button { grid-template-columns:auto minmax(0,1fr) auto; grid-template-areas:'symbol title check' 'symbol summary check'; gap:2px 8px; justify-items:start; min-height:var(--target); padding:11px 10px 8px; text-align:start; }
        .dtc-window .dtc-variant-title .dtc-dot { position:static; }
        .dtc-window .dtc-variants button > svg:nth-of-type(2) { grid-area:check; position:static; }
        .dtc-window .dtc-main-tag { inset-inline-end:12px; transform:none; }
        .dtc-window .dtc-route { grid-template-columns:minmax(0,1fr); }
      }
      @media (max-height:560px) {
        .dtc-window[open] { max-height:calc(100dvh - 16px); height:auto; display:block; overflow:auto; }
        .dtc-window .dtc-list { max-height:62dvh; }
        .dtc-window .dtc-foot { max-height:none; }
      }
      .dtc-window[open][data-discard=true] { display:block; width:min(464px,calc(100vw - 24px)); height:fit-content; max-height:calc(100dvh - 24px); overflow:auto; border-radius:16px; }
      .dtc-window .dtc-discard { padding:0 var(--pad) var(--pad); }
      .dtc-window .dtc-discard .dtc-row { justify-content:flex-end; margin-top:20px; }
      @media (max-width:480px) {
        .dtc-window .dtc-discard button { width:100%; }
      }
      @media (pointer:coarse) {
        .dtc-window { --target:44px; }
        .dtc-window :is(select,input:not([type=checkbox]),textarea) { font-size:16px; }
      }
      @media (forced-colors:active) { .dtc-window [aria-pressed=true] { outline:2px solid Highlight; outline-offset:-3px; } }
    `;

    // Меняем только список разрешённых пар в штатной форме DSH. Выключенную политику не включаем.
    async function allowRoute(form, { provider, model }, revision) {
      const current = form.getSnapshot();
      if (current.status !== 'ready' || !current.writable || !current.value.enabled || !Number.isInteger(revision)
          || current.revision !== revision) return false;
      const routes = current.value.allowedModels;
      if (routes.some(r => sameRoute(r, { provider, model }))) return true;
      const ok = await form.mutate([{ op: 'set', path: ['allowedModels'], value: [...routes, { provider, model }] }], revision);
      const latest = form.getSnapshot();
      return ok && latest.status === 'ready' && latest.value.enabled && latest.value.allowedModels.some(r => sameRoute(r, { provider, model }));
    }

    // Словари и слоты принадлежат плагину; DSH удаляет их при выгрузке и восстанавливает при появлении владельца.
    function apply(ctx) {
      for (const [i, locale] of ['ru', 'en'].entries()) {
        const dict = Object.fromEntries(Object.entries(strings).map(([key, translations]) => [key, translations[i]]));
        ctx.effect(() => ctx.locale.register(ns, locale, dict));
      }
      const form = ctx.configForms.get('subagent-model-selection-settings');
      const inject = () => ({ hooks: { modelPolicy: { getSnapshot: () => form.getSnapshot(), subscribe: fn => form.subscribe(fn) } },
        grantModel: (route, revision) => allowRoute(form, route, revision) });
      ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
        name: 'conversation.input.right', id: 'devos-team-composer', order: 20, locale: ns, inject,
      }, Composer));
      ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
        name: 'plugins.bundle.config', key: bundle, locale: ns, inject,
      }, Settings));
    }
    return { inject: ['slots', 'locale', 'configForms'], apply };
  },
});
