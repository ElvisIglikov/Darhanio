// feat/themes-cveta.js — меню «Оформление»: строки «Цвета ›» (градиенты, однотонные), «Панели ›» (тона), «Отступы ›» (поля).
// Распил-2 r5-temy из feat/themes-svoy.js (бывш. content.js «18б. Тема «Стекло»»).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/31-themes.css, css/41-themes.css, css/61-themes.css.
// Опоры: D.t, feat/themes.js (D.themes.chatTheme, D.themes.chatOwn, D.themes.baseTheme +18),
//   core/store-2.js (D.store.lookFresh, D.store.lookPut, D.store.lookGet +2),
//   feat/themes-2.js (D.themes.customThemes, D.themes.chatCustom, D.themes.baseCustom +2),
//   feat/uizoom-2.js (D.uizoom.padRows, D.uizoom.padsVal), feat/context.js (D.context.sessionId),
//   feat/glass.js (D.glass.closeThemeMenu), feat/themes-menu.js (D.svoy.mainThemeMenu),
//   core/loop.js (D.loop.schedule), feat/themes-svoy.js (D.svoy.temaApply), kit/menu.js (D.menu.open).
// Зовут: feat/themes-menu.js ×1.
// Отдаёт D.svoy: colorRows.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от каркаса меню (feat/themes-menu.js): выбор темы и тона областей — самое частое место правок вида;
//     здесь ищут «Градиенты», «Однотонные», «Левая / Чат / Правая / Ввод».
//   - помощники каркаса (subRow, newFly, layout, refreshChecks…) живут в замыкании одного открытия меню: цепочка
//     панелей (flies) и её раскладка — свои у каждого меню. Поэтому каркас передаёт их сюда объектом ctx, а строки
//     строит на своём месте в меню (colorRows отдаёт три строки по порядку).
//   - цвета по областям — левая, правая, чат, поле, у каждой «По умолчанию» и галочка; переключатели «Слева
//     тёмная» отвергнуты. «Мой цвет» — последним, под чертой.
//   - выбор не закрывает меню — можно перебирать подряд; Esc и щелчок мимо — в каркасе.
// Камни:
//   - data-eo-themes, data-eo-themes-grp, data-eo-area у панелей — опоры сценариев
//     tools/test/zones/temy/ и refreshChecks каркаса: не переименовывать.
// Проверка: tools/test/zones/temy/ (temy.js — «Цвета ›», подменю, выбранное справа у строки).
// Образец вызова (только из каркаса меню, feat/themes-menu.js):
//   m.append(def, tune, ...D.svoy.colorRows(ctx)); // [«Цвета ›», «Панели ›», «Отступы ›»]
(() => {
  const D = globalThis.Darhanio;
  // ctx — помощники одного открытия меню из feat/themes-menu.js (toggleThemeMenu).
  function colorRows(ctx) {
    const { subRow, newFly, layout, refreshChecks, themeItem, svoyItem, checkEl } = ctx;
    /* вверху «Цвета ›» — переключатель,
       куда идёт выбор темы: «Для всех» (тема вкладки, как раньше) или «Для этого чата» (D.themes.setChatTheme). При
       открытии меню — «Для этого чата», если у чата уже своя тема. «Как у всех» — только при своей теме: снимает её. На
       главной (/code, чата нет) переключателя нет — выбор только для всех. Переключатель действует и на тона «Панели ›» и
       на «Мои темы» (feat/themes-menu.js, ctx.pickCustom): «Для этого чата» — тема чата целиком (основа, тона, галочка).
       Круг 2 (ревью Astra, блокер 1): чат — тот, где меню открыли (sid); сменился адрес — меню закрыто (шаг
       themeMenuPath, feat/themes-menu.js), устаревший выбор не пишет никуда (stale); в тему вкладки — только при «Для всех». */
    /* Круг 4 (ревью Astra круга 3, блокер 3): снимок вкладки — того чата, что в адресе (lookFresh, core/store-2.js): меню,
       открытое между сменой адреса и кадром, иначе читало бы и писало снимок прошлого чата. */
    D.store.lookFresh();
    const sid = D.context.sessionId();
    /* Круг 8 (ревью Astra круга 7, важно 3): после ожидания закрываем только своё меню (ctx.menu): старое уже снял шаг
       themeMenuPath, а открытое в новом чате — не наше. */
    const here = () => D.context.sessionId() === sid && D.store.lookFresh();
    const stale = () => { if (here()) return false; if (ctx.menu?.isConnected !== false) D.glass.closeThemeMenu(); return true; };
    let scope = D.themes.chatTheme(sid) ? 'chat' : 'all';
    const own = () => (scope === 'chat' ? D.themes.chatOwn(sid) : null); // запись чата, если выбор сейчас — для чата
    const customOk = (id) => (D.themes.customThemes.some((c) => c.id === id) ? id : '');
    // Выбранное в текущем положении переключателя — галочки в «Градиентах», «Однотонных», «Мои темы» и у тонов областей.
    ctx.customCur = () => (own() ? D.themes.chatCustom(sid) : D.themes.baseCustom());
    ctx.themeCur = () => (ctx.customCur() ? null : own() ? D.themes.chatTheme(sid) : D.themes.baseTheme());
    ctx.areaCur = (id) => { id = D.themes.areaSrc(id); return own()?.a?.[id] || D.themes.areaBase(id); }; // «Левая» — тон «Правой»
    ctx.sid = sid;
    ctx.stale = stale;
    ctx.colorsSync = () => {
      for (const x of document.querySelectorAll('.eo-theme-menu [data-eo-theme-scope]')) x.setAttribute('aria-checked', String(scope === x.dataset.eoThemeScope));
      const gone = !D.themes.chatTheme(sid);
      for (const x of document.querySelectorAll('.eo-theme-menu [data-eo-theme-own]')) {
        // строка «Как у всех» прячется (сброс здесь или в соседнем окне) — фокус с неё на «Для всех», не на страницу
        if (gone && x === document.activeElement) x.parentElement?.querySelector('[data-eo-theme-scope="all"]')?.focus({ preventScroll: true });
        x.hidden = gone;
      }
    };
    /* Круг 9 (ревью Astra круга 8, блокер): ответ записи пришёл, а меню уже не наше (снято, адрес другой) — переключатель
       и галочки этого меню не трогаем: его refreshChecks прошёлся бы по меню нового чата («Для этого чата» при выборе
       «Для всех»). Тогда — тема страницы и галочки меню, открытого сейчас (eoRefresh, по его чату). */
    /* Круг 10 (ревью Astra круга 9, блокер): переключатель «Для этого чата / Для всех» (scope) меняет только щелчок человека
       — сразу при щелчке (setScope, с галочками); ответ записи scope не трогает, лишь перерисовывает по живому состоянию:
       иначе запоздалый ответ отменял выбор, сделанный после, и следующий щелчок шёл не туда. */
    const ours = () => ctx.menu?.isConnected !== false && here();
    const redraw = () => { D.themes.applyTheme(); if (ours()) refreshChecks(); else D.svoy.mainThemeMenu?.()?.eoRefresh?.(); D.loop.schedule(); };
    const setScope = (where) => { scope = where === 'chat' && sid ? 'chat' : 'all'; refreshChecks(); };
    // Встроенная тема — для этого чата или для всех (щелчок — по переключателю, правая кнопка — пункт меню).
    const tonesNow = () => Object.fromEntries(D.themes.AREAS.map(({ id }) => [id, D.themes.areaBase(id)]));
    /* Круг 11: «Для этого чата» в чате без своей темы — сразу запись чата из того,
       что на экране (основа, тона, «Моя тема»): дальше общие правки этот чат не трогают. Отмена — «Как у всех». */
    const pinChat = () => {
      const c = D.themes.baseCustom();
      return D.themes.setChatTheme(D.themes.baseTheme(), sid, { a: tonesNow(), ...(c ? { c } : {}), keep: true }).then((ok) => { if (ok) redraw(); });
    };
    ctx.pickTheme = (id, where = scope) => {
      if (stale()) return;
      // тона чата прежние, «Моя тема» снята; запись чата — под замком (D.themes.setChatTheme), галочки — после неё
      if (where === 'chat' && sid) { setScope('chat'); return D.themes.setChatTheme(id, sid, { tones: tonesNow() }).then((ok) => { if (ok) redraw(); }); }
      if (where !== 'all') return;
      setScope('all');
      D.store.lookPut({ [D.themes.THEME_KEY]: id, [D.themes.CUSTOM_ACTIVE]: null });
      redraw();
    };
    /* Круг 3 (ревью Astra, блокер 1 и 2, важно 2): удалить «Мою тему» — как выбор: адрес сменился — ничего не пишем (иначе
       снятие галочки вкладки ушло бы снимком чата А в чат Б); список — от хранилища (другое окно); id — вон из записей
       чатов. Круг 4: список — под замком (customEdit); не записался — не удалена (плашка «Не сохранено»). → Promise<true> — удалена. */
    ctx.dropCustom = async (ct) => {
      if (stale()) return false;
      if (!await D.themes.customEdit((l) => l.filter((c) => c.id !== ct.id))) return false;
      await D.themes.chatDropCustom([ct.id]); // отказ — пометка, повтор при следующей загрузке (feat/themes.js, chatSweep)
      if (!stale() && D.store.lookGet(D.themes.CUSTOM_ACTIVE) === ct.id) D.store.lookSet(D.themes.CUSTOM_ACTIVE, null);
      return true;
    };
    /* «Сохранить тему» (важно 3): то же имя заменяет прежнюю (id прежней — вон из чатов). У чата своя тема — образец
       отмечаем у чата (круг 2, важно 2). → '' — адрес сменился, не сохранено; 'all' — вкладке; 'chat' — чату; 'part' —
       образец сохранён, а запись чата не легла (хранилище полно). Круг 4: список не записался — 'no' (плашка «Не сохранено»
       от customEdit); записался, а адрес за это время сменился — 'list' (в «Мои темы», никому не назначен). Переключатель
       «Для этого чата / Для всех» — по итогу (ревью Astra, важно 3): галочки в «Мои темы» — у того, кому назначили.
       Круг 6 (ревью Astra круга 5, блокер 3): чату — только id образца поверх свежей записи (setChatTheme, more.mark), основу и
       тона не переписываем; запись за это время сменили в другом окне — образец только в «Мои темы», итог 'list'.
       Круг 7 (ревью Astra круга 6, блокер 1): адресат (чат или вкладка) — до первого await; запись чата за это время сняли
       («Как у всех» в другом окне) — проверка под замком даст 'list', общую галочку вкладки не трогаем. Важно 4: образец
       за это время удалили в другом окне — 'gone' (не обещаем, что он в «Мои темы»).
       Круг 8 (ревью Astra круга 7): вкладке — галочка под замком списка: образца в свежем списке нет — 'gone' (важно 2),
       выбор вкладки (основа, тона, «Моя тема») с нажатия сменили — 'list', новый выбор не затираем (блокер). Любой итог —
       и по наличию образца в списке окна: удалили, пока ждали, — 'gone' (важно 1 и 3).
       Круг 9 (ревью Astra круга 8): одна сверка — underList, под замком списка перед галочкой вкладки и перед любым итогом
       (чат, смена адреса): образца нет в свежем списке — 'gone' (важно 2, событие удаления могло не дойти; прочитанное —
       в память окна, extEdit). Чату — c только поверх того id, что был при нажатии (важно 3).
       Круг 10 (ревью Astra круга 9): переключатель — по адресату при нажатии (setScope), ответ его не трогает (блокер);
       поколение выбора с нажатия: вкладки — D.store.lookGen и цвета (круг 11), чата — { at, c } записи (setChatTheme,
       more.was); сменилось — ничего не пишем, 'list' (важно 2). Любой итог, и 'gone' под замком карты, — через underList: прочитанный список — в память окна (важно 1). */
    ctx.saveCustom = async (ct) => {
      if (stale()) return '';
      /* Круг 11 (ревью Astra круга 10): выбор вкладки с нажатия — поколение (D.store.lookGen: только ключи темы, высота поля
         его не меняет, важно 2) и сами цвета (основа, тона, «Моя тема»): на первом запуске снимка нет, а общий слой меняет
         другое окно (стартовый диалог) — поколение то же, цвета другие (важно 1). */
      const pick = () => JSON.stringify([D.themes.baseTheme(), D.themes.AREAS.map(({ id }) => D.themes.areaBase(id)), D.store.lookGet(D.themes.CUSTOM_ACTIVE)]);
      const own = D.themes.chatTheme(sid), gen = D.store.lookGen, pick0 = pick(), rec = D.themes.chatOwn(sid);
      setScope(own ? 'chat' : 'all');
      // f() — итог, если образец есть в свежем списке (под его замком); нет — 'gone'; замок не дался — r0 по списку окна.
      const underList = async (f, r0 = 'list') => {
        let r = customOk(ct.id) ? r0 : 'gone';
        await D.themes.extEdit(D.themes.CUSTOM_KEY, (v) => { r = Array.isArray(v) && v.some((c) => c?.id === ct.id) ? f() : 'gone'; return D.themes.EXT_KEEP; });
        return r;
      };
      let gone = [];
      if (!await D.themes.customEdit((l) => { gone = l.filter((c) => c.name === ct.name).map((c) => c.id); return [...l.filter((c) => c.name !== ct.name), ct]; })) return 'no';
      const seen = new Set();
      const dropped = await D.themes.chatDropCustom(gone, seen) && seen.has(sid);
      let r;
      if (stale()) r = await underList(() => 'list');
      else if (own) {
        const ok = await D.themes.setChatTheme(own, sid, { mark: ct, was: { at: rec.at, c: dropped ? null : rec.c ?? null } });
        const r0 = !ok ? 'part' : ok === true ? 'chat' : ok;
        r = await underList(() => r0, r0);
      } else r = await underList(() => (here() && D.store.lookGen === gen && pick() === pick0 ? (D.store.lookSet(D.themes.CUSTOM_ACTIVE, ct.id), 'all') : 'list'));
      redraw();
      return r;
    };
    // «Моя тема»: для чата — основа и тона в запись чата (вид просмотра и надпись — общие, их чат не меняет), для всех — как раньше.
    ctx.pickCustom = (ct, where = scope) => {
      if (stale()) return;
      if (where === 'chat' && sid) {
        const base = D.themes.themeId(ct.base);
        const a = Object.fromEntries(D.themes.AREAS.map(({ id }) => [id, ct.areas?.[id] || 'default']));
        setScope('chat');
        return D.themes.setChatTheme(D.themes.THEMES.some((t) => t.id === base) ? base : D.themes.DEFAULT_THEME, sid, { a, c: ct.id }).then((ok) => { if (ok) redraw(); });
      }
      if (where !== 'all') return;
      setScope('all');
      D.svoy.temaApply(ct);
      redraw();
    };
    /* — правая кнопка по теме
       («Градиенты ›», «Однотонные ›», «Мои темы») — меню движка (kit/menu.js) «Для этого чата / Для всех», галочка — где
       тема стоит; на главной — только «Для всех». С Shift или Option — меню Chrome (правило 13 docs/STANDART.md). */
    ctx.scopeMenu = (e, it, head, isChat, isAll, run, extra = []) => {
      if (e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      if (stale()) return;
      const r = it.getBoundingClientRect();
      const at = e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : { x: r.left + 24, y: r.bottom }; // клавиша меню — у строки
      // Esc закрывает это меню старым закрывальщиком (feat/viewer-8.js, D.menu.shut — грузится раньше и гасит Esc до
      // feat/themes-menu.js): причина 'removed', фокус движок не возвращает; возвращаем на строку темы сами.
      const back = () => { const ev = globalThis.event; if (ev?.key === 'Escape' && it.isConnected && (!document.activeElement || document.activeElement === document.body)) it.focus({ preventScroll: true }); };
      D.menu.open({ id: 'tema-scope', at, anchor: it, head, checkSpace: true, onClose: back, items: [
        ...(sid ? [{ id: 'chat', icon: ctx.icon('chat'), label: D.t('Для этого чата', 'This chat only'), check: isChat, run: () => run('chat') }] : []),
        { id: 'all', icon: ctx.icon('apply'), label: D.t('Для всех', 'For all'), check: isAll, run: () => run('all') },
        ...extra] });
    };
    const scopeItem = (id, name, ic, tip) => {
      const it = themeItem(name, '');
      it.firstChild.replaceWith(ctx.icon(ic)); // иконка вместо кружка, как у «По умолчанию»
      it.dataset.eoThemeScope = id;
      it.title = tip;
      it.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        if (stale()) return;
        setScope(id);
        if (id === 'chat' && sid && !D.themes.chatOwn(sid)) pinChat();
      });
      return it;
    };
    const scopeRows = () => {
      if (!sid) return [];
      const reset = themeItem(D.t('Как у всех', 'Same as all'), '');
      reset.firstChild.replaceWith(ctx.icon('reset'));
      reset.querySelector('.eo-theme-check')?.remove(); // действие (сброс), без галочки — как «По умолчанию» (0.6.94)
      reset.setAttribute('role', 'menuitem');
      reset.dataset.eoThemeOwn = '1';
      reset.title = D.t('Убрать свою тему', 'Drop chat theme');
      reset.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (stale()) return;
        setScope('all');
        D.themes.setChatTheme(null, sid).then((ok) => { if (ok) redraw(); }); // строка спряталась — фокус на «Для всех» (ctx.colorsSync)
      });
      const sepEl = document.createElement('div'); sepEl.className = 'eo-theme-sep';
      // Порядок — как в меню правой кнопки (ctx.scopeMenu, kosyaki п. 19): «Для этого чата», потом «Для всех».
      return [
        scopeItem('chat', D.t('Для этого чата', 'This chat only'), 'chat', D.t('Своя тема чата', 'Chat theme')),
        scopeItem('all', D.t('Для всех', 'For all'), 'apply', D.t('Общая тема', 'Shared theme')),
        reset, sepEl];
    };
    // Панель цветов области: «По умолчанию» и четыре тона темы, кружок — настоящий цвет в текущей теме.
    const openColors = (level, row, areaId) => {
      const fly = newFly(level, row, areaId);
      for (const c of D.themes.AREA_COLORS) {
        const it = document.createElement('button');
        it.type = 'button';
        it.className = 'eo-theme-item eo-input-item';
        it.setAttribute('role', 'menuitemradio');
        it.dataset.eoColor = c.id;
        const sw = document.createElement('span'); sw.className = `eo-theme-swatch eo-area-swatch-${c.id} eo-area-swatch-${areaId}`;
        const nm = document.createElement('span'); nm.className = 'eo-theme-name'; nm.textContent = c.name;
        const ck = checkEl();
        it.append(sw, nm, ck);
        it.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (stale()) return;
          if (scope === 'chat' && sid) { // тона — чату, основа прежняя (своя тема чата или общая)
            // Круг 5 (ревью Astra круга 4, блокер 5): только эта область — поверх свежей записи под замком (more.area), иначе
            // тона и основа из памяти отменяли правку другого окна; основа отсюда — только если у чата записи нет.
            // «Левая» и «Правая» — один тон, пишем обе (D.themes.areaPair).
            D.themes.setChatTheme(D.themes.chatTheme(sid) || D.themes.baseTheme(), sid, { area: Object.fromEntries(D.themes.areaPair(areaId).map((k) => [k, c.id])) }).then((ok) => { if (ok) redraw(); });
            return;
          }
          D.store.lookPut({ ...Object.fromEntries(D.themes.areaPair(areaId).map((k) => [D.themes.areaKey(k), c.id === 'default' ? null : c.id])), [D.themes.CUSTOM_ACTIVE]: null });
          D.themes.applyTheme();
          refreshChecks();
          D.loop.schedule();
        });
        fly.append(it);
      }
      fly.append(svoyItem('color'));
      document.body.append(fly);
      refreshChecks();
      layout(areaId);
    };
    const builtinItem = (t) => {
      const it = themeItem(t.name, D.themes.themeSwatch(t)); // у градиентной — кружок-градиент
      it.dataset.eoThemeId = t.id;
      it.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        // Меню не закрываем — можно перебирать темы подряд; закрывается нажатием мимо, Esc или кнопкой меню.
        ctx.pickTheme(t.id, scope);
      });
      it.addEventListener('contextmenu', (e) => ctx.scopeMenu(e, it, t.name,
        () => !!D.themes.chatOwn(sid) && !D.themes.chatCustom(sid) && D.themes.chatTheme(sid) === t.id,
        () => !D.themes.baseCustom() && D.themes.baseTheme() === t.id,
        (where) => ctx.pickTheme(t.id, where)));
      return it;
    };
    /* «Цвета ›» — строки с подменю «Градиенты ›» (туннели, D.themes.isGrad) и «Однотонные ›»
       (Claude первой); «Мой цвет» — внизу под чертой. r6-fony: «Градиентные» → «Градиенты», «Живые фоны ›» выпилены. Справа у строки — выбранное в ней,
       как у «Шрифтов» (refreshChecks обновляет); слева кружок выбранной темы группы (или первой в группе). */
    const grpRow = (name, onOpen, ic, get, swatch) => {
      const row = subRow(name, onOpen, 1, ic);
      if (swatch) { const sw = document.createElement('span'); sw.className = 'eo-theme-swatch'; row.prepend(sw); }
      const v = document.createElement('span'); v.className = 'eo-theme-ver eo-more-val eo-font-val';
      row.querySelector('.eo-input-arrow').before(v);
      row.dataset.eoColorsGrp = '1';
      row.eoVal = () => { v.textContent = get(); if (swatch) row.firstChild.style.background = swatch(); };
      row.eoVal();
      return row;
    };
    const grpCur = (grad) => {
      const t = D.themes.THEMES.find((x) => x.id === ctx.themeCur()); // по положению «Для всех / Для этого чата»
      return t && D.themes.isGrad(t.id) === grad ? t : null;
    };
    const openGroup = (row, grad) => {
      const fly = newFly(1, row);
      fly.dataset.eoThemesGrp = grad ? 'grad' : 'flat';
      for (const t of D.themes.THEMES) if (D.themes.isGrad(t.id) === grad) fly.append(builtinItem(t));
      document.body.append(fly);
      refreshChecks();
      layout('');
    };
    const grpSwatch = (grad) => () => D.themes.themeSwatch(grpCur(grad) || D.themes.THEMES.find((x) => D.themes.isGrad(x.id) === grad));
    const colorsRow = subRow(D.t('Цвета', 'Colors'), (row) => {
      const fly = newFly(0, row);
      fly.dataset.eoThemes = '1';
      fly.append(
        ...scopeRows(),
        grpRow(D.t('Градиенты', 'Gradients'), (r) => openGroup(r, true), '', () => grpCur(true)?.name || '', grpSwatch(true)),
        grpRow(D.t('Однотонные', 'Solid'), (r) => openGroup(r, false), '', () => grpCur(false)?.name || '', grpSwatch(false)),
        svoyItem('color'));
      document.body.append(fly);
      refreshChecks();
      layout('');
    }, 0, 'swatch');
    /* «Отступы ›»: поля ленты слева и справа от текста — отдельно, шагами (feat/uizoom-2.js, feedFit); у строки
       «Отступы» справа — оба числа. Строки вылетки — общие с правой кнопкой в поле ввода (D.uizoom.padRows,
       r26-pole-otstupy). r24-otstupy: строка — в самом «Оформлении», под «Панели ›», а не внутри них. */
    const padsRow = subRow(D.t('Отступы', 'Margins'), (row) => {
      const fly = newFly(0, row);
      fly.dataset.eoPads = '1';
      fly.append(...D.uizoom.padRows(ctx.icon, () => padsRow.eoVal()));
      document.body.append(fly);
      layout('');
    }, 0, 'margins');
    {
      const v = document.createElement('span'); v.className = 'eo-theme-ver eo-more-val'; v.textContent = D.uizoom.padsVal();
      padsRow.querySelector('.eo-input-arrow').before(v);
      padsRow.eoVal = () => { v.textContent = D.uizoom.padsVal(); };
    }
    const panelsRow = subRow(D.t('Панели', 'Panels'), (row) => {
      const fly = newFly(0, row);
      // Порядок — (перекрывает): «сначала левое, потом чат, потом правое и потом ввод».
      for (const id of ['left', 'chat', 'right', 'input']) fly.append(subRow(D.t({ left: 'Левая', right: 'Правая', chat: 'Чат', input: 'Ввод' }[id], { left: 'Left', right: 'Right', chat: 'Chat', input: 'Input' }[id]), (r2) => openColors(1, r2, id), 1, id));
      document.body.append(fly);
      layout('');
    }, 0, 'panels');
    return [colorsRow, panelsRow, padsRow];
  }
  Object.defineProperties(D.svoy, Object.getOwnPropertyDescriptors({
    colorRows,
  }));
})();
