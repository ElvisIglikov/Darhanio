// feat/themes-cveta.js — меню «Оформление»: строки «Цвета ›» (градиенты, однотонные, «Мой цвет») и «Панели ›» (тона областей).
// Распил-2 r5-temy из feat/themes-svoy.js (бывш. content.js «18б. Тема «Стекло»»).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/31-themes.css, css/41-themes.css, css/61-themes.css.
// Опоры: D.ru, D.t, feat/themes.js (D.themes.AREA_COLORS, D.themes.areaKey, D.themes.CUSTOM_ACTIVE +5),
//   feat/themes-2.js (D.themes.applyTheme, D.themes.activeCustom), core/store-2.js (D.store.lookPut),
//   core/loop.js (D.loop.schedule), feat/uizoom-2.js (D.uizoom.feedGet), feat/html.js (D.hv.hvIcon).
// Зовут: feat/themes-menu.js ×1.
// Отдаёт D.svoy: colorRows.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от каркаса меню (feat/themes-menu.js): выбор темы и тона областей — самое частое место правок вида;
//     здесь ищут «Градиенты», «Однотонные», «Левая / Чат / Правая / Ввод».
//   - помощники каркаса (subRow, newFly, layout, refreshChecks…) живут в замыкании одного открытия меню: цепочка
//     панелей (flies) и её раскладка — свои у каждого меню. Поэтому каркас передаёт их сюда объектом ctx, а строки
//     строит на своём месте в меню (colorRows отдаёт две строки по порядку).
//   - цвета по областям — левая, правая, чат, поле, у каждой «По умолчанию» и галочка; переключатели «Слева
//     тёмная» отвергнуты. «Мой цвет» — последним, под чертой.
//   - выбор не закрывает меню — можно перебирать подряд; Esc и щелчок мимо — в каркасе.
// Камни:
//   - data-eo-themes, data-eo-themes-grp, data-eo-area у панелей — опоры сценариев
//     tools/test/zones/temy/ и refreshChecks каркаса: не переименовывать.
// Проверка: tools/test/zones/temy/ (temy.js — «Цвета ›», подменю, выбранное справа у строки).
// Образец вызова (только из каркаса меню, feat/themes-menu.js):
//   m.append(def, tune, ...D.svoy.colorRows(ctx)); // [«Цвета ›», «Панели ›»]
(() => {
  const D = globalThis.Darhanio;
  // ctx — помощники одного открытия меню из feat/themes-menu.js (toggleThemeMenu).
  function colorRows(ctx) {
    const { subRow, newFly, layout, refreshChecks, themeItem, svoyItem, checkEl } = ctx;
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
          D.store.lookPut({ [D.themes.areaKey(areaId)]: c.id === 'default' ? null : c.id, [D.themes.CUSTOM_ACTIVE]: null });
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
        D.store.lookPut({ [D.themes.THEME_KEY]: t.id, [D.themes.CUSTOM_ACTIVE]: null });
        D.themes.applyTheme();
        // Меню не закрываем — можно перебирать темы подряд; закрывается нажатием мимо, Esc или кнопкой меню.
        refreshChecks();
        D.loop.schedule();
      });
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
      const t = D.themes.THEMES.find((x) => x.id === D.themes.theme());
      return t && D.themes.isGrad(t.id) === grad && !D.themes.activeCustom() ? t : null;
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
    const ru = D.ru(); // подписи групп — по образцу «Мой цвет» (themes-menu.js)
    const colorsRow = subRow(D.t('Цвета', 'Colors'), (row) => {
      const fly = newFly(0, row);
      fly.dataset.eoThemes = '1';
      fly.append(
        grpRow(ru ? 'Градиенты' : 'Gradients', (r) => openGroup(r, true), '', () => grpCur(true)?.name || '', grpSwatch(true)),
        grpRow(ru ? 'Однотонные' : 'Solid', (r) => openGroup(r, false), '', () => grpCur(false)?.name || '', grpSwatch(false)),
        svoyItem('color'));
      document.body.append(fly);
      refreshChecks();
      layout('');
    }, 0, 'swatch');
    /* «Отступы ›»: поля ленты слева и справа от текста — отдельно, шагами (feat/uizoom-2.js, feedFit). Строка —
       «−», число, «+», как «Размер заголовка» (feat/fonts.js): число — поле в px, нажатие по нему — обычное; у строки
       «Отступы» справа — оба числа. */
    const padsVal = () => `${D.uizoom.feedGet('left')} · ${D.uizoom.feedGet('right')}`;
    const padStep = (side, done) => {
      const U = D.uizoom, [nRu, nEn] = side === 'left' ? ['Слева', 'Left'] : ['Справа', 'Right'], name = D.t(nRu, nEn);
      const row = document.createElement('div');
      row.className = 'eo-theme-item eo-pad-row';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', name);
      row.dataset.eoPad = side;
      // r20-masshtab (решение главного чата 12.12 10:06): справа поле настраивается свободно (можно уже 54, выбор человека) —
      // подсказка, откуда 54 по умолчанию; тем же title, что у «Уже», «Шире», «Вернуть».
      if (side === 'right') row.title = D.t('По умолчанию — как слева', 'Default — same as left');
      const nm = document.createElement('span'); nm.className = 'eo-theme-name'; nm.textContent = name;
      const step = document.createElement('span'); step.className = 'eo-pf-step';
      const btn = {};
      const sync = () => {
        const n = U.feedGet(side);
        btn.num.textContent = String(n);
        btn.num.setAttribute('aria-label', D.t(`${nRu}: ${n} — вернуть ${U.FEED_DEF[side]}`, `${nEn}: ${n}, reset to ${U.FEED_DEF[side]}`));
        btn.minus.setAttribute('aria-disabled', String(n <= U.FEED_MIN[side]));
        btn.plus.setAttribute('aria-disabled', String(n >= U.FEED_MAX || !U.feedRoom())); // тексту уже некуда сужаться — «+» гаснет
      };
      for (const [id, tip, d] of [['minus', D.t('Уже', 'Narrower'), -1], ['num', D.t(`Вернуть ${U.FEED_DEF[side]}`, `Reset to ${U.FEED_DEF[side]}`), 0], ['plus', D.t('Шире', 'Wider'), 1]]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('role', 'menuitem');
        b.title = tip;
        if (d) { b.setAttribute('aria-label', tip); b.append(D.hv.hvIcon(d < 0 ? 'minus' : 'plusS', 12)); } else b.className = 'eo-pf-num';
        b.addEventListener('click', (e) => {
          e.preventDefault(); e.stopPropagation();
          if (b.getAttribute('aria-disabled') === 'true') return;
          U.feedSet(side, d ? U.feedGet(side) + d * U.FEED_STEP : U.FEED_DEF[side]);
          done();
        });
        btn[id] = b;
        step.append(b);
      }
      row.append(ctx.icon(side === 'left' ? 'padLeft' : 'padRight'), nm, step);
      row.eoSync = sync;
      sync();
      return row;
    };
    const padsRow = subRow(D.t('Отступы', 'Margins'), (row) => {
      const fly = newFly(1, row);
      fly.dataset.eoPads = '1';
      // нажатие в одной строке меняет и «+» соседней (места тексту меньше) — обновляем обе и значение у «Отступы»
      const rows = ['left', 'right'].map((side) => padStep(side, () => { for (const r of rows) r.eoSync(); padsRow.eoVal(); }));
      fly.append(...rows);
      document.body.append(fly);
      layout('');
    }, 1, 'margins');
    {
      const v = document.createElement('span'); v.className = 'eo-theme-ver eo-more-val'; v.textContent = padsVal();
      padsRow.querySelector('.eo-input-arrow').before(v);
      padsRow.eoVal = () => { v.textContent = padsVal(); };
    }
    const panelsRow = subRow(D.t('Панели', 'Panels'), (row) => {
      const fly = newFly(0, row);
      const hr = document.createElement('div'); hr.className = 'eo-theme-sep';
      padsRow.eoVal();
      fly.append(padsRow, hr); // «Отступы» — первой строкой, над чертой; ниже — цвета областей
      // Порядок — (перекрывает): «сначала левое, потом чат, потом правое и потом ввод».
      for (const id of ['left', 'chat', 'right', 'input']) fly.append(subRow(D.t({ left: 'Левая', right: 'Правая', chat: 'Чат', input: 'Ввод' }[id], { left: 'Left', right: 'Right', chat: 'Chat', input: 'Input' }[id]), (r2) => openColors(1, r2, id), 1, id));
      document.body.append(fly);
      layout('');
    }, 0, 'panels');
    return [colorsRow, panelsRow];
  }
  Object.defineProperties(D.svoy, Object.getOwnPropertyDescriptors({
    colorRows,
  }));
})();
