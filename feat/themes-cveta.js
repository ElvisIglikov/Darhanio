// feat/themes-cveta.js — меню «Оформление»: строки «Цвета ›» (градиенты, однотонные), «Панели ›» (тона), «Отступы ›» (поля).
// Распил-2 r5-temy из feat/themes-svoy.js (бывш. content.js «18б. Тема «Стекло»»).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/31-themes.css, css/41-themes.css, css/61-themes.css.
// Опоры: D.ru, D.t, feat/themes.js (D.themes.AREA_COLORS, D.themes.areaKey, D.themes.CUSTOM_ACTIVE +5),
//   feat/themes-2.js (D.themes.applyTheme, D.themes.activeCustom),
//   feat/uizoom-2.js (D.uizoom.padRows, D.uizoom.padsVal), core/store-2.js (D.store.lookPut),
//   core/loop.js (D.loop.schedule).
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
