// feat/themes-menu.js — меню «Оформление»: каркас (цепочка панелей, строки, «Мои темы», «Сохранить тему»), Esc и щелчок мимо.
// Распил-2 r5-temy из feat/themes-svoy.js (бывш. content.js «18б. Тема «Стекло»»).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/27-themes.css, css/31-themes.css, css/41-themes.css, css/61-themes.css.
// Опоры: D.SEL, D.T, D.html, D.icon, D.onStart, D.relabel, D.sidePane, D.signal, D.step, D.t,
//   core/store-2.js (D.store.lookGet, D.store.TAB_KEY, D.store.TAB_ID +7),
//   feat/themes-2.js (D.themes.activeCustom, D.themes.chatCustom, D.themes.baseCustom +5),
//   feat/themes.js (D.themes.THEMES, D.themes.theme, D.themes.areaColor +4),
//   feat/limits.js (D.limits.WM_TEXT_KEY, D.limits.WM_CUSTOM_KEY, D.limits.WM_FONT_KEY +2),
//   feat/bm-manager.js (D.bmMan.bmmEl, D.bmMan.bmmOpen, D.bmMan.navBookmarks), kit/menu.js (D.menu.SVG, D.menu.close),
//   feat/glass.js (D.glass.closeThemeMenu, D.glass.nastrojPrompt), feat/html.js (D.hv.HV_ICONS, D.hv.hvPathD),
//   feat/themes-svoy.js (D.svoy.svoyPrompt, D.svoy.temaShare), feat/pole-menu.js (D.pole.feedLook, D.pole.feedFonts),
//   feat/modes.js (D.modes.awakeOn, D.modes.setAwake), feat/viewer-2.js (D.viewer.VERSION, D.viewer.checkUpdate),
//   feat/context.js (D.context.sessionId), core/loop.js (D.loop.schedule), feat/uizoom-2.js (D.uizoom.zoomMenuItems),
//   feat/themes-cveta.js (D.svoy.colorRows), kit/toast.js (D.ui.toast), feat/themes-more.js (D.svoy.moreRows),
//   feat/fonts.js (D.fonts.applyPanelLook), kit/overlay.js (D.overlay.add).
// Зовут: feat/nav-own.js ×2, feat/theme-menu.js ×1, feat/themes.js ×1, feat/themes-2.js ×1, feat/themes-cveta.js ×1.
// Отдаёт D.svoy: toggleThemeMenu, mainThemeMenu.
// Пишет в чужое: D.store.look.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - каркас один на всё меню: цепочка панелей сбоку (flies, layout — ряд влезает в окно), общие строки (subRow,
//     themeItem, svoyItem), Esc по одному уровню (eoBack), посадка у кнопки (eoPlace) и слушатели окна. Строки
//     «Цвета ›» и «Панели ›» — feat/themes-cveta.js, «Дополнительно ›» — feat/themes-more.js: каркас зовёт их на
//     своём месте и передаёт помощники объектом ctx (они живут в замыкании этого открытия меню).
//   - «По умолчанию» — всегда первым, под ним разделитель.
//   - «Мои темы» — только если есть сохранённые, над «Сохранить тему».
//   - меню из строки «Оформление» левой панели — справа от строки, верх по строке; от кнопки шапки — под ней.
// Камни:
//   - меню собрано руками, не на D.menu: перевод — целиком всего меню одной задачей, не по пункту. Рецепт нового
//     пункта — docs/OFORMLENIE.md.
//   - themeButton (feat/themes.js) пересоздаёт .eo-theme: у открытого меню кнопка может быть уже не в DOM — нажатие
//     новой считаем «той же» (toggleThemeMenu).
//   - Esc в поле названия темы — отмена названия, не закрытие меню (слушатель keydown пропускает .eo-theme-save-input).
// Проверка: tools/test/zones/temy/ (temy.js — порядок строк, подменю, Esc по уровню, панель вплотную 6 ± 2 px).
// Образец вызова:
//   D.svoy.toggleThemeMenu(btn);                    // от кнопки шапки: открыть, та же кнопка — закрыть
//   D.svoy.toggleThemeMenu(row, { from: 'left' });  // от строки «Оформление» левой панели
//   D.svoy.mainThemeMenu()?.eoRefresh?.();          // галочки заново после смены оформления снаружи
(() => {
  const D = globalThis.Darhanio;
  const { html, sidePane, signal } = D;
  D.icon.add('tema-del', D.menu.SVG.del); // корзина «Удалить» в меню правой кнопки по своей теме — как у закладок
  /* opts.from === 'left' (строка «Оформление» в левой панели): меню — справа от строки, верх по строке; панели
     сбоку раскрываются цепочкой вправо. Открыто от другой кнопки — закрываем и открываем у этой; от этой — только закрываем. */
  function toggleThemeMenu(btn, opts = {}) {
    const was = mainThemeMenu();
    // Та же кнопка — только закрыть. themeButton (раздел 18) пересоздаёт .eo-theme: у меню осталась прежняя (не в DOM) —
    // нажатие новой кнопки шапки тоже считаем «той же».
    const same = was && (was.eoBtn === btn || (!was.eoFrom && !was.eoBtn?.isConnected && btn.matches?.('.eo-theme')));
    if (was || document.querySelector('.eo-theme-menu')) { D.glass.closeThemeMenu(); if (!was || same) return; }
    const m = document.createElement('div');
    m.className = 'eo-theme-menu';
    m.eoBtn = btn;
    m.eoFrom = opts.from === 'left' ? 'left' : '';
    m.eoSid = D.context.sessionId(); // чат, где меню открыли, — сменился адрес, меню закрывает шаг themeMenuPath
    m.setAttribute('role', 'menu');
    const sep = () => { const hr = document.createElement('div'); hr.className = 'eo-theme-sep'; m.append(hr); };
    /* Области: «Панели» → панель сбоку «Левая / Чат / Правая / Ввод» → ещё одна
       панель сбоку с цветами; «Цвета» → панель с темами. Панели (.eo-input-fly) стоят цепочкой левее меню на уровне своей строки; меню с
       ними плавно уезжает, чтобы выбранная область была видна (0.6.84). Та же строка ещё раз — панель закрывается.
       Выбор ничего не закрывает. У выбранного — галочка, как у выбранной темы. */
    const areaRect = {
      left: () => [document.querySelector('aside.dframe-sidebar:not([data-eo-rail])') || document.querySelector(D.SEL.leftPanelOwn)], // панель без класса
      chat: () => [],
      right: () => [sidePane(), document.querySelector('.epitaxy-chat-panel .epitaxy-titlebar')],
      input: () => [document.querySelector('.epitaxy-prompt .bg-surface-popover'), sidePane()],
    };
    const refreshChecks = () => {
      const ac = ctx.customCur ? ctx.customCur() : D.themes.activeCustom(); // по «Для всех / Для этого чата»
      const cur = m.querySelector('.eo-cur-swatch');
      // у строки «Цвета» — плоский кружок цвета темы (color), без
      // градиента-свечения; кружки-градиенты — только образцы внутри «Цвета › Градиенты».
      if (cur) cur.style.background = D.themes.THEMES.find((t) => t.id === D.themes.theme())?.color || '';
      for (const r of document.querySelectorAll('.eo-theme-menu [data-eo-colors-grp]')) r.eoVal?.(); // выбранное справа у строк «Цвета»
      const tc = ctx.themeCur ? ctx.themeCur() : ac ? null : D.themes.theme(); // тема по «Для всех / Для этого чата» (feat/themes-cveta.js)
      for (const x of document.querySelectorAll('.eo-theme-menu [data-eo-theme-id]')) x.setAttribute('aria-checked', String(tc === x.dataset.eoThemeId));
      ctx.colorsSync?.();
      for (const x of document.querySelectorAll('.eo-theme-menu [data-eo-custom]')) x.setAttribute('aria-checked', String(ac === x.dataset.eoCustom));
      for (const f of document.querySelectorAll('.eo-input-fly[data-eo-area]')) {
        for (const x of f.querySelectorAll('[data-eo-color]')) x.setAttribute('aria-checked', String((ctx.areaCur ? ctx.areaCur(f.dataset.eoArea) : D.themes.areaColor(D.themes.areaSrc(f.dataset.eoArea))) === x.dataset.eoColor)); // «Левая» — тон «Правой»
      }
    };
    const flies = []; // [{ fly, row }] — по уровням: 0 — рядом с меню, 1 — рядом с первой
    const closeFrom = (level) => {
      while (flies.length > level) { const f = flies.pop(); f.fly.remove(); f.row.setAttribute('aria-expanded', 'false'); }
    };
    /* Раскладка цепочки: меню и панели — один ряд, каждая панель вплотную (GAP) к своей родительской, верх — по своей
       строке. r18-menu (слово главного чата 12.12: «строка меню уезжает из-под мыши — ошибка»): открытие панели НИЧЕГО
       не двигает — как подменю движка (kit/menu.js, place 'side'): панель встаёт в сторону ряда, нет там места —
       вплотную к родительской с другой стороны, поверх панели уровнем выше; у края окна прижимается к краю. Раньше
       (WF1 09.12) весь ряд ехал, чтобы влезть в окно, и строка, на которую навели или щёлкнули, уезжала из-под курсора
       (1100 от левой: «Шрифты ›» на 246 px). Панель цветов области (0.6.84) встаёт с той стороны, где не закрывает
       выбранную область, если там есть место; меню ради области больше не едет. style.left меню — его место. */
    let curArea = '';
    const GAP = 6, EDGE = 8;
    // r21-hvosty3: меню и панель, чей список крутится, — data-eo-scroll (css/22-feed.css: отступ за полосой прокрутки,
    // строки на равном расстоянии от краёв); до замеров ширины — с ним панель на 4 px уже
    const scrollMark = () => { for (const b of [m, ...flies.map((f) => f.fly)]) b.toggleAttribute('data-eo-scroll', b.scrollHeight > b.clientHeight); };
    const layout = (areaId) => {
      curArea = areaId;
      scrollMark();
      const baseL = parseFloat(m.style.left) || m.getBoundingClientRect().left;
      const dir = m.eoFrom === 'left' ? 1 : -1; // от левой панели — ряд вправо, от кнопки шапки — влево
      let pL = baseL, pR = baseL + m.offsetWidth; // края родительской
      m.style.translate = '';
      for (const f of flies) {
        const w = f.fly.offsetWidth;
        const there = dir > 0 ? pR + GAP : pL - GAP - w, back = dir > 0 ? pL - GAP - w : pR + GAP;
        const inWin = (x) => x >= EDGE && x + w <= innerWidth - EDGE;
        const area = (areaRect[f.fly.dataset.eoArea]?.() || []).map((el) => el?.getBoundingClientRect()).filter((r) => r?.width);
        const covers = (x) => area.some((r) => r.left < x + w && r.right > x);
        let x = inWin(there) && !(covers(there) && inWin(back) && !covers(back)) ? there : inWin(back) ? back : there;
        x = Math.max(EDGE, Math.min(x, innerWidth - EDGE - w));
        const ir = f.row.getBoundingClientRect();
        f.fly.style.left = `${Math.round(x)}px`;
        f.fly.style.top = `${Math.round(Math.max(EDGE, Math.min(ir.top - 6, innerHeight - f.fly.offsetHeight - EDGE)))}px`;
        pL = x; pR = x + w;
      }
    };
    /* r17-revizor2 (стандарт меню): наведение — как у подменю движка (kit/menu.js subRow): строка с панелью
       открывает её сразу (mousemove в subRow, у движка mouseenter), наведение на другой пункт того же уровня закрывает открытую панель
       уровня; уход мыши из меню панель не закрывает. box — меню (уровень 0) или панель (уровень её строк). */
    // r17-temy-menu: mousemove, не mouseover/mouseenter — только настоящее движение мыши; панель, сдвинутая под стоящий
    // курсор (ряд едет, чтобы влезть в окно), сама следующую не открывает и соседнюю не закрывает
    const moved = (e) => e.movementX || e.movementY; // Chrome шлёт mousemove с нулевым сдвигом, когда панель въехала под курсор
    // (находка терминала): у «Оформления» панели — соседи в body. Подсветка одна на всю цепочку.
    const menuInput = (kind) => {
      if (m.dataset.eoMenuInput === kind) return;
      m.dataset.eoMenuInput = kind;
      for (const { fly } of flies) fly.dataset.eoMenuInput = kind;
    };
    // у «Отступов» подсвечивается сама кнопка шага, если она доступна.
    const point = (e) => {
      const row = e.target.closest?.('.eo-theme-item');
      const item = row?.classList.contains('eo-pad-row') ? e.target.closest(D.SEL.btn) : row;
      menuInput(item && !item.disabled && item.getAttribute('aria-disabled') !== 'true' ? 'mouse' : 'keys');
      return row;
    };
    const hoverLevel = (box, level) => {
      box.dataset.eoMenuInput = m.dataset.eoMenuInput || 'keys';
      box.eoMenuKeys = () => menuInput('keys');
      // при входе по Tab или ↓ с внешней кнопки keydown прошёл вне меню.
      box.addEventListener('focusin', (e) => {
        if (!box.contains(e.relatedTarget) && e.target.matches(':focus-visible')) box.eoMenuKeys();
      });
      box.addEventListener('mouseleave', box.eoMenuKeys);
      box.addEventListener('pointerdown', point);
      const other = (x) => {
        if (!x || flies.length <= level || flies[level].row === x) return;
        closeFrom(level);
        layout('');
      };
      box.addEventListener('mousemove', (e) => { if (moved(e)) other(point(e)); });
      // фокус с клавиатуры на другой пункт уровня (↓ после наведения на строку с панелью) закрывает панель уровня, как
      // наведение: иначе панель висит у строки без подсветки
      box.addEventListener('focusin', (e) => { const x = e.target.closest?.('.eo-theme-item'); if (x?.closest('.eo-theme-menu') === box) other(x); });
    };
    hoverLevel(m, 0);
    const newFly = (level, row, areaId) => {
      const fly = document.createElement('div');
      fly.className = 'eo-theme-menu eo-input-fly';
      if (m.eoFrom === 'left') fly.style.setProperty('--eo-pop-dir', '-1'); // ряд вправо — выезжает от меню слева, как подменю справа (eo-pop-sub)
      fly.setAttribute('role', 'menu');
      if (areaId) fly.dataset.eoArea = areaId;
      hoverLevel(fly, level + 1);
      flies.push({ fly, row });
      row.setAttribute('aria-expanded', 'true');
      return fly;
    };
    /* Иконки слева у строк меню тем: контур 24×24, цвет — как у текста. Через
       createElementNS, без innerHTML (Trusted Types на claude.ai). */
    const ICONS = {
      check: ['M5 12l5 5 9-10'], // галочка выбранного — как у D.menu (kit/menu.js MARK), не знак шрифта Anthropicons
      reset: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', 'M3 3v5h5'],
      // «Масштаб ›» и его пункты — лупы, как у луп ленты (feat/uizoom.js UZ_ICON: те же имена, что у D.icon); колонки — как «Панели»
      'uz-in': ['M3 11a8 8 0 1 0 16 0a8 8 0 1 0-16 0z', 'M21 21l-4.3-4.3', 'M8 11h6', 'M11 8v6'],
      'uz-out': ['M3 11a8 8 0 1 0 16 0a8 8 0 1 0-16 0z', 'M21 21l-4.3-4.3', 'M8 11h6'],
      'uz-100': ['M3 11a8 8 0 1 0 16 0a8 8 0 1 0-16 0z', 'M21 21l-4.3-4.3'],
      'uz-cols': ['M5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-11A2.5 2.5 0 0 1 5.5 4z', 'M8.5 4v16', 'M15.5 4v16'],
      colors: ['M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z'],
      panels: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M9 3v18', 'M15 3v18'],
      left: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M9 3v18'],
      chat: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
      right: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M15 3v18'],
      input: ['M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z', 'M7 14h10'],
      // r17-revizor2: «Сохранить тему» — дискета HV_ICONS.save (как «Сохранить» у HTML), «Карточка «Продолжить»» — треугольник
      // «Воспроизвести» (vf-play ленты видео); прежний общий значок-закладка у них и у «Закладок» убран.
      cont: ['M8 5.5v13l10.5-6.5z'],
      bookmark: ['M6.9 3.9h10.2c.45 0 .75.3.75.75v15.15c0 .375-.42.6-.72.375L12 16.65l-5.13 3.525a.45.45 0 0 1-.72-.375V4.65c0-.45.3-.75.75-.75Z'], // ленточка D.bm.BM_SVG × 1,5
      chevron: ['M9.5 5.5L16 12l-6.5 6.5'], // стрелка «›» — та же, что у меню движка (kit/menu.js GO; r30-menu-hvosty)
      mine: ['M12 3l2.7 5.5 6 .9-4.4 4.2 1 6L12 16.8 6.7 19.6l1-6-4.4-4.2 6-.9z'],
      // значок «скачать».
      update: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm7 10 5 5 5-5', 'M12 15V3'],
      // чашка — рисованная, как остальные значки меню (было эмодзи ☕).
      cup: ['M10 2v2', 'M14 2v2', 'M6 2v2', 'M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1'],
      // «Улучшать мои тексты» — нумерованный список.
      improve: ['M10 6h11', 'M10 12h11', 'M10 18h11', 'M4 6h1v4', 'M4 10h2', 'M6 18H4c0-1 2-2 2-3s-1-1.5-2-1'],
      // порог «длинное» — линейка.
      ruler: ['M3 8h18v8H3z', 'M7 8v3', 'M11 8v4', 'M15 8v3', 'M19 8v4'],
      free: ['M4 8h16a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z', 'M12 8v13', 'M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7', 'M7.5 8a2.5 2.5 0 0 1 0-5C9 3 12 8 12 8s3-5 4.5-5a2.5 2.5 0 0 1 0 5'],
      // плюс в круге того же диаметра, что кружки цветов, — пункт «Мой цвет» / «Моя тема» (бывш. «Свой»).
      plus: ['M12 .9a11.1 11.1 0 1 0 0 22.2A11.1 11.1 0 0 0 12 .9z', 'M12 7.7v8.6', 'M7.7 12h8.6'],
      // «Применить» — стопка листов (оформление этой вкладки — на другие).
      apply: ['m12 2 10 5-10 5L2 7z', 'm2 17 10 5 10-5', 'm2 12 10 5 10-5'],
      // «Окна вместе» — два окна одно за другим.
      windows: ['M9 3h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M17 19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2'],
      // «Дополнительно» — ползунки; «Разделители со временем» — волна.
      more: ['M4 6h8', 'M16 6h4', 'M14 4v4', 'M4 12h2', 'M10 12h10', 'M8 10v4', 'M4 18h10', 'M18 18h2', 'M16 16v4'],
      // «Отступы» (margins, padLeft, padRight) — в общем D.hv.HV_ICONS (feat/uizoom-2.js): та же вылетка у правой кнопки поля
      wave: ['M2 12c1.7-2.7 3.3-2.7 5 0s3.3 2.7 5 0 3.3-2.7 5 0 3.3 2.7 5 0'],
      lab: ['M10 2v7.5a2 2 0 0 1-.2.9L4.7 20.6a1 1 0 0 0 .9 1.4h12.8a1 1 0 0 0 .9-1.4l-5.1-10.2a2 2 0 0 1-.2-.9V2', 'M8.5 2h7', 'M7 16h10'], // «Лаборатория» — колба
      // «Настроить под себя» — волшебная палочка с искрой.
      tune: ['m15 4 5 5', 'M17.5 6.5 5 19', 'M8 3v3', 'M6.5 4.5h3', 'M19 13v3', 'M17.5 14.5h3'],
      // «Шрифты» — буква A и a, как «Шрифт» в меню папки.
      font: ['M2.8 18.5L8.4 5.5 14 18.5', 'M4.9 13.8h7', 'M14.9 15.1a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0-6.6 0', 'M21.5 11.6v6.9'],
      // «Создать свою тему» — кисть; «Поделиться» — стрелка из коробки; «Вставить тему» — буфер.
      brush: ['M9.06 11.9l8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08', 'M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z'],
      share: ['M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7', 'm16 6-4-4-4 4', 'M12 2v13'],
      dots: ['M4 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0', 'M11 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0', 'M18 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0'], // «Ещё ›» — три точки, как «Ещё» левой панели
      paste: ['M9 2h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z', 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2'],
      eye: ['M2.1 12.3a1 1 0 0 1 0-.6 10.8 10.8 0 0 1 19.8 0 1 1 0 0 1 0 .6 10.8 10.8 0 0 1-19.8 0', 'M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0'], // r24-ugol: «Проявление кнопок ›» (Lucide eye)
    };
    // Значок — одним путём, как hvIcon (D.hv.hvPathD: пересечения не ярче); apart — столько первых частей своими путями:
    // круг «Мой цвет» пунктиром (css/31-themes.css, path:first-child), с плюсом внутри он не пересекается.
    const icon = (id, apart = 0) => {
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('class', 'eo-theme-icon');
      svg.setAttribute('aria-hidden', 'true');
      const ds = ICONS[id] || D.hv.HV_ICONS[id] || [];
      for (const d of [...ds.slice(0, apart), D.hv.hvPathD(ds.slice(apart))]) if (d) { const path = document.createElementNS(NS, 'path'); path.setAttribute('d', d); svg.append(path); }
      return svg;
    };
    // галочка выбранного — слева, перед значком (css/31-themes.css, order); место под неё у соседних строк — там же
    const checkEl = () => { const ck = document.createElement('span'); ck.className = 'eo-theme-check'; ck.append(icon('check')); return ck; };
    const subRow = (name, onOpen, level, ic) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'eo-theme-item eo-input-toggle';
      row.setAttribute('role', 'menuitem');
      row.setAttribute('aria-haspopup', 'menu');
      row.setAttribute('aria-expanded', 'false');
      const rName = document.createElement('span'); rName.className = 'eo-theme-name'; rName.textContent = name;
      // 0.6.94: шеврон вправо, как у «Открыть в ›» в меню claude.ai, а не бледная «‹».
      const rArrow = icon('chevron'); rArrow.setAttribute('class', 'eo-input-arrow');
      if (ic === 'swatch') { const sw = document.createElement('span'); sw.className = 'eo-theme-swatch eo-cur-swatch'; row.append(sw); } // «Цвета» — кружок выбранной темы (0.6.89)
      else if (ic) row.append(icon(ic));
      row.append(rName, rArrow);
      // наведение открывает (r17-revizor2, выше hoverLevel); щелчок по только что открытой наведением — не закрывает её:
      // привычный щелчок по «Ещё ›» оставляет панель, второй щелчок закрывает, как раньше
      row.addEventListener('mousemove', (e) => { if (moved(e) && flies[level]?.row !== row) { closeFrom(level); onOpen(row); row.eoHov = true; } });
      row.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const was = flies[level]?.row === row;
        const hov = row.eoHov; row.eoHov = false;
        if (was && hov && e.detail) return;
        closeFrom(level);
        if (!was) onOpen(row);
        else layout('');
      });
      return row;
    };
    const themeItem = (name, color) => {
      const it = document.createElement('button');
      it.type = 'button';
      it.className = 'eo-theme-item';
      it.setAttribute('role', 'menuitemradio');
      const sw = document.createElement('span'); sw.className = 'eo-theme-swatch'; sw.style.background = color;
      const nm = document.createElement('span'); nm.className = 'eo-theme-name'; nm.textContent = name;
      const ck = checkEl();
      it.append(sw, nm, ck);
      return it;
    };
    // «Свой» — последний пункт каждого списка цветов и тем, плюс на месте кружка. Не цвет,
    // а действие: закрывает меню (оно лежит поверх поля ввода) и кладёт в поле промт «своя версия Darhanio».
    // Вид — прототип svoy.html / svoy-1-menu.png: под чертой, пунктирный плюс (стиль в content.css), вторая строка-пояснение.
    // WF1 09.12 (п. 5 человека): имя — по списку: в цветах (тема и тон области) «Мой цвет», в «Мои темы» — «Моя тема»;
    // действие то же. data-eo-svoy — прежний: по нему стиль и сценарии.
    const svoyItem = (kind) => {
      const it = themeItem(kind === 'theme' ? D.t('Моя тема', 'My theme') : D.t('Мой цвет', 'My color'), '');
      it.firstChild.replaceWith(icon('plus', 1)); // круг — пунктиром, своим путём
      it.querySelector('.eo-theme-check')?.remove();
      const txt = document.createElement('span'); txt.className = 'eo-svoy-txt';
      const sub = document.createElement('small'); sub.className = 'eo-svoy-sub';
      sub.textContent = D.t('Промт в поле', 'Adds a prompt to the input box');
      const nm = it.querySelector('.eo-theme-name');
      nm.replaceWith(txt); txt.append(nm, sub);
      it.setAttribute('role', 'menuitem');
      it.dataset.eoSvoy = '1';
      it.title = D.t('Моя версия Darhanio', 'My Darhanio version');
      it.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); D.glass.closeThemeMenu(); D.svoy.svoyPrompt(); });
      const line = document.createElement('div'); line.className = 'eo-theme-sep';
      const f = document.createDocumentFragment(); f.append(line, it);
      return f;
    };
    // Свои темы — под встроенными: кружок — цвет базовой темы; × при наведении, первое нажатие — «Удалить?»,
    // второе удаляет (0.6.86); увёл мышь со строки — отмена.
    const customItem = (ct) => {
      const it = themeItem(ct.name, D.themes.themeSwatch(D.themes.THEMES.find((t) => t.id === D.themes.themeId(ct.base)))); // старый id базы — WF1 09.12
      it.querySelector('.eo-theme-name').translate = false; // название дал человек, даже если оно совпало с пунктом меню
      it.dataset.eoCustom = ct.id;
      const del = document.createElement('span');
      del.className = 'eo-theme-del';
      del.setAttribute('role', 'button');
      del.setAttribute('aria-label', D.t(`Удалить тему «${ct.name}»`, `Delete theme “${ct.name}”`));
      del.title = D.T.del;
      del.textContent = '×';
      it.insertBefore(del, it.lastChild);
      const disarm = () => { delete del.dataset.eoArmed; del.textContent = '×'; del.title = D.T.del; };
      const arm = () => { del.dataset.eoArmed = '1'; del.textContent = D.t('Удалить?', 'Delete?'); del.title = D.t('Нажмите ещё раз', 'Click again'); };
      it.addEventListener('pointerleave', disarm);
      /* правая кнопка по своей теме — меню «Для этого чата / Для всех» (ctx.scopeMenu,
         feat/themes-cveta.js); прежнее «Удалить?» правой кнопкой (0.6.93) — пунктом «Удалить» ниже черты. */
      it.addEventListener('contextmenu', (e) => ctx.scopeMenu(e, it, ct.name,
        () => D.themes.chatCustom(ctx.sid) === ct.id,
        () => D.themes.baseCustom() === ct.id,
        (where) => ctx.pickCustom(ct, where),
        [{ sep: true }, { id: 'del', icon: 'tema-del', label: D.T.del, danger: true, run: () => { if (!ctx.stale()) arm(); } }]));
      it.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (ctx.stale()) return; // круг 3 (ревью Astra, блокер 1): адрес сменился до кадра — меню закрыто, ничего не пишем
        if (e.target === del && !del.dataset.eoArmed) { arm(); return; }
        if (e.target === del) {
          // feat/themes-cveta.js: список под замком, id — вон из записей чатов; не записалось — строка на месте, плашка
          ctx.dropCustom(ct).then((ok) => {
            if (!ok) { disarm(); return; }
            // Круг 6 (ревью Astra круга 5, важно 1): пока ждали записи, меню закрыли (щелчок снаружи, смена чата) — это меню
            // не трогаем (его панели уже сняты, а flies помнит старые), список перестраиваем только у открытого сейчас.
            if (!m.isConnected) { mainThemeMenu()?.eoMine?.(); return; }
            // — удалили последнюю: подменю
            // закрываем, строку «Мои темы» убираем.
            if (!D.themes.customThemes.length) { closeFrom(0); mineRow.remove(); refreshChecks(); layout(''); return; }
            // Строки — заново из памяти (ревью Astra круга 4, важно 2): событие другого окна могло перестроить панель, пока
            // ждали замка, — it уже снята, а в новой панели та же строка осталась бы.
            m.eoMine();
          });
          return;
        }
        if (share.contains(e.target)) { D.svoy.temaShare(ct); return; } // щелчок приходит на svg внутри
        ctx.pickCustom(ct); // по «Для всех / Для этого чата»
      });
      // «Поделиться» — JSON темы в буфер (рядом с ×, при наведении).
      const share = document.createElement('span');
      share.className = 'eo-theme-del eo-theme-share';
      share.setAttribute('role', 'button');
      share.setAttribute('aria-label', D.t(`Поделиться темой «${ct.name}»`, `Share theme “${ct.name}”`));
      share.title = D.t('Поделиться — скопировать тему', 'Share: copy theme');
      share.append(icon('share'));
      del.before(share);
      return it;
    };
    // Помощники этого открытия меню — частям меню в других файлах (feat/themes-cveta.js, feat/themes-more.js).
    const ctx = { subRow, newFly, layout, refreshChecks, themeItem, svoyItem, checkEl, icon, menu: m };
    /* Меню сверху вниз (0.6.86–0.6.87; WF1 09.12 — порядок и имена ниже): «По умолчанию», «Настроить под себя»,
       черта, «Цвета» → встроенные темы и «Мой цвет», «Панели» →
       «Левая / Чат / Правая / Ввод» → цвета, черта, «Не засыпать» (r20-son), «Ещё ›» → «Мои темы» (свои, 0.6.93; только если есть сохранённые — 22:13) и «Сохранить тему», «Закладки», «Дополнительно ›», «Лаборатория ›», «Обновление», «Бесплатный софт»; иконки слева (0.6.88). */
    // «Создать свою тему» и «Вставить тему» убраны (тема от друга — карточка «Добавить тему» под блоком в чате).
    const def = themeItem(D.t('По умолчанию', 'Default'), '');
    def.firstChild.replaceWith(icon('reset')); // иконка вместо кружка, как у соседних строк
    def.dataset.eoDefault = '1';
    // 0.6.94: «По умолчанию» в главном меню — действие (сброс), без галочки.
    // В панелях областей галочка у «По умолчанию» осталась.
    def.querySelector('.eo-theme-check')?.remove();
    def.setAttribute('role', 'menuitem');
    def.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (ctx.stale()) return; // адрес сменился — сброс не в тот чат
      D.themes.resetLook();
      D.themes.applyTheme();
      refreshChecks();
      D.loop.schedule();
    });
    // строки-шапки «Darhanio — скин для Claude…» (r12) над «По умолчанию» нет — меню начинается с пунктов.
    m.append(def);
    // под «По умолчанию» — просьба к Claude в поле ввода (nastrojPrompt), меню закрывается. WF1 09.12 (п. 1 человека):
    // стоит сразу под «По умолчанию», выше «Цвета».: имя снова «Настроить под себя» — пункт просит Claude подогнать
    // вид под человека (прежнее имя звучало как сохранённая настройка, которой нет).
    const tune = themeItem(D.t('Настроить под себя', 'Make it yours'), '');
    tune.firstChild.replaceWith(icon('tune'));
    tune.querySelector('.eo-theme-check')?.remove();
    tune.setAttribute('role', 'menuitem');
    tune.dataset.eoTune = '1';
    tune.title = D.t('Попросить Claude настроить', 'Ask Claude to set it up');
    tune.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); D.glass.closeThemeMenu(); D.glass.nastrojPrompt(); });
    // WF1 09.12: По умолчанию / Настроить под себя / — / Цвета › / Панели › / — / Ещё › ; «Шрифты ›» — в «Дополнительно»
    // («Живые фоны» выпилены — r6-fony 10.12). Строка «Цвета» — бывшая «Темы» (п. 1 человека), data-eo-themes у её панели прежний.
    m.append(tune);
    sep(); // черта под «Настроить под себя» — два действия сверху отдельно от «Цвета ›» и «Панели ›»
    /* «Шрифт ленты ›» и
       «Масштаб ›» попадали сюда копиями механизма вставки в родные меню (kit/menu-inject.js) — с кружком-градиентом строки
       «Цвета» и только при открытии правой кнопкой по палитре. Теперь — свои строки, как «Цвета ›» и «Панели ›» (круг 2,
       ревью Claude): серый значок, стрелка, наведение и → открывают панель сбоку, ← и Esc возвращают на строку, подсказка
       — 1–3 слова. В панели — те же пункты, что у меню ленты (feat/pole-menu.js, feat/uizoom-2.js), видом этого меню. */
    const val = (x) => (typeof x === 'function' ? x() : x);
    // Пункты D.menu (kit/menu.js: icon, label, value, check, tip, run, sep) — строками этого меню. С check — выбор: меню
    // открыто, галочка переходит; без check — действие: «Оформление» закрывается, как меню ленты после выбора.
    const itemRows = (list) => {
      const out = list.filter(Boolean).map((x) => {
      if (x.sep) { const s = document.createElement('div'); s.className = 'eo-theme-sep'; return s; }
      const it = document.createElement('button');
      it.type = 'button';
      it.className = 'eo-theme-item eo-input-item';
      const nm = document.createElement('span'); nm.className = 'eo-theme-name';
      nm.append(x.label instanceof Node ? x.label : String(val(x.label) ?? ''));
      if (x.icon) it.append(x.icon instanceof Node ? x.icon : icon(x.icon));
      it.append(nm);
      if (x.value != null) { const v = document.createElement('span'); v.className = 'eo-theme-ver eo-more-val'; v.textContent = val(x.value); it.append(v); }
      if (x.tip) it.title = x.tip;
      const radio = 'check' in x;
      it.setAttribute('role', radio ? 'menuitemradio' : 'menuitem');
      if (radio) { it.setAttribute('aria-checked', String(Boolean(val(x.check)))); it.append(checkEl()); }
      it.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!radio) { D.glass.closeThemeMenu(); x.run?.(e); return; }
        x.run?.(e);
        for (const y of out) if (y.getAttribute('role') === 'menuitemradio') y.setAttribute('aria-checked', String(y === it));
      });
      return it;
      });
      return out;
    };
    const feedRow = subRow(D.t('Шрифт ленты', 'Feed font'), (row) => {
      const fly = newFly(0, row);
      fly.dataset.eoFeedFont = '1';
      const sepEl = document.createElement('div'); sepEl.className = 'eo-theme-sep';
      fly.append(...D.pole.feedLook(icon), sepEl, ...itemRows(D.pole.feedFonts()));
      // «Отступ» ленты меняет и «Отступы ›» этого меню — число справа у строки свежее
      fly.addEventListener('click', () => { for (const r of m.querySelectorAll(':scope > .eo-theme-item')) r.eoVal?.(); });
      document.body.append(fly);
      layout('');
    }, 0, 'fontA');
    feedRow.title = D.t('Размер, отступ, яркость', 'Size, padding, brightness');
    const zoomRow = subRow(D.t('Масштаб', 'Zoom'), (row) => {
      const fly = newFly(0, row);
      fly.dataset.eoFeedZoom = '1';
      fly.append(...itemRows(D.uizoom.zoomMenuItems()));
      document.body.append(fly);
      layout('');
    }, 0, 'uz-in');
    zoomRow.title = D.t('Масштаб и колонки', 'Zoom and columns');
    m.append(feedRow, zoomRow);
    sep();
    m.append(...D.svoy.colorRows(ctx)); // «Цвета ›», «Панели ›» и «Отступы ›» (r24-otstupy) — feat/themes-cveta.js
    /* остальное — в панели «Ещё ›» (уровень 0, как «Цвета ›»): человек сперва видит По умолчанию, Настроить под
       себя, Цвета, Панели. Подменю внутри «Ещё» — на уровень глубже: ctx2 сдвигает уровни subRow/newFly на 1, Esc
       закрывает по одному уровню (m.eoBack), фокус — на строку, от которой была панель. */
    const ctx2 = { ...ctx, subRow: (name, onOpen, level, ic) => subRow(name, onOpen, level + 1, ic), newFly: (level, row, areaId) => newFly(level + 1, row, areaId) };
    /* «Мои темы»: сохранённые — своим
       разделом, новая первой; нажатие применяет, × или правая кнопка — «Удалить?». Раньше они стояли в конце «Цвета».
       Строка есть, только если есть сохранённые. */
    const openMine = (row) => {
      const fly = newFly(1, row);
      fly.dataset.eoMine = '1';
      for (const ct of [...D.themes.customThemes].reverse()) fly.append(customItem(ct));
      fly.append(svoyItem('theme'));
      document.body.append(fly);
      refreshChecks();
      layout('');
    };
    const mineRow = subRow(D.t('Мои темы', 'My themes'), openMine, 1, 'mine');
    // «Сохранить тему»: строка превращается в поле для названия прямо в меню; ✓ или Enter — сохранить, Esc — отмена.
    const saveRow = document.createElement('div');
    saveRow.className = 'eo-theme-save';
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'eo-theme-item';
    saveBtn.setAttribute('role', 'menuitem');
    const sbName = document.createElement('span'); sbName.className = 'eo-theme-name'; sbName.textContent = D.t('Сохранить тему', 'Save theme');
    saveBtn.append(icon('save'), sbName);
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'eo-theme-save-input';
    nameInput.placeholder = D.t('Название темы', 'Theme name');
    nameInput.maxLength = 40;
    // 0.6.93 («кнопки-галочки подтвердить нет»): справа от поля — ✓; пустое название — ✓ неактивна.
    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = 'eo-theme-save-ok';
    okBtn.setAttribute('aria-label', D.T.save);
    okBtn.title = D.t('Сохранить (Enter)', 'Save (Enter)');
    okBtn.textContent = '✓';
    okBtn.disabled = true;
    const editBox = document.createElement('div');
    editBox.className = 'eo-theme-save-edit';
    editBox.hidden = true;
    editBox.append(nameInput, okBtn);
    const endEdit = () => { editBox.hidden = true; nameInput.value = ''; okBtn.disabled = true; saveBtn.hidden = false; };
    saveBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      saveBtn.hidden = true;
      editBox.hidden = false;
      nameInput.focus();
    });
    nameInput.addEventListener('input', () => { okBtn.disabled = !nameInput.value.trim(); });
    let saving = false; // запись под замком идёт — второе нажатие «ОК» или Enter не плодит копию
    const doSave = async () => {
      const name = nameInput.value.trim();
      if (!name) { nameInput.focus(); return; } // пустое название — не сохраняем
      if (saving || ctx.stale()) return;
      // То же название — заменяем прежнюю (встаёт первой), а не плодим одинаковые (ctx.saveCustom, feat/themes-cveta.js).
      const ct = { id: D.themes.customId(), name, base: D.themes.theme(), areas: Object.fromEntries(D.themes.AREAS.map(({ id }) => [id, D.themes.areaColor(id)])), viewer: D.themes.viewerLook(),
        wm: { text: D.store.lookGet(D.limits.WM_TEXT_KEY), custom: D.store.lookGet(D.limits.WM_CUSTOM_KEY), font: D.store.lookGet(D.limits.WM_FONT_KEY),
          size: D.store.lookGet(D.limits.WM_SIZE_KEY), pct: D.store.lookGet(D.limits.WM_PCT_KEY) } };
      /* круг 2 (ревью Astra, важно 2): у чата своя тема — образец описывает её; отмечаем его у чата, тему вкладки
         не трогаем (иначе «Как у всех» вернул бы общую с ложной галочкой на этом образце). Круг 3 (важно 3): запись чата
         не легла — одна плашка «сохранена, но чату не назначена», а не «сохранена» поверх ошибки. Круг 4: «сохранена» —
         только после подтверждённой записи; 'no' — не записалось (плашку дал customEdit), поле с названием остаётся. */
      saving = true;
      const got = await ctx.saveCustom(ct).finally(() => { saving = false; });
      if (!got || got === 'no') return;
      /* Круг 7 (ревью Astra круга 6, важно 4): образец удалили в другом окне, пока ждали записи — «Мои темы» по свежему
         списку (у меню, что сейчас открыто), без обещания, что он там. */
      if (got === 'gone') {
        endEdit();
        mainThemeMenu()?.eoMine?.();
        D.ui.toast(D.t(`Тема «${name}» удалена в другом окне`, `Theme “${name}” was deleted in another window`), 3200);
        return;
      }
      // меню закрыто сменой адреса или щелчком снаружи, пока ждали записи (ревью Astra круга 4, важно 4) — только плашка.
      // Круг 6: 'list' при открытом меню — запись чата сменили в другом окне, образец только в «Мои темы»: показываем его там.
      if (!saveRow.isConnected) {
        mainThemeMenu()?.eoMine?.(); // меню открыли снова, пока ждали: его «Мои темы» — со свежим списком (своя запись их не перестраивает)
        if (got === 'part') D.ui.toast(D.t(`Тема «${name}» сохранена в «Мои темы», но этому чату не назначена: хранилище браузера заполнено`, `Theme “${name}” saved to My themes but not set for this chat: browser storage is full`), 3200);
        else D.ui.toast(D.t(`Тема «${name}» сохранена — она в «Мои темы»`, `Theme “${name}” saved to My themes`));
        return;
      }
      endEdit();
      // Показываем, где она: открываем «Мои темы» с новой темой первой и с галочкой. Первая сохранённая — строка «Мои темы»
      // появляется над «Сохранить тему» (22:13); ставим до openMine — layout меряет строку.
      closeFrom(1); // панель «Ещё» остаётся
      if (!mineRow.isConnected) { D.relabel([mineRow]); saveRow.before(mineRow); }
      openMine(mineRow);
      if (got === 'part') D.ui.toast(D.t(`Тема «${name}» сохранена в «Мои темы», но этому чату не назначена: хранилище браузера заполнено`, `Theme “${name}” saved to My themes but not set for this chat: browser storage is full`), 3200);
      else D.ui.toast(D.t(`Тема «${name}» сохранена — она в «Мои темы»`, `Theme “${name}” saved to My themes`));
    };
    okBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); doSave(); });
    for (const ev of ['keyup', 'keypress', 'input', 'beforeinput', 'paste']) nameInput.addEventListener(ev, (e) => e.stopPropagation());
    nameInput.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      doSave();
    });
    saveRow.append(saveBtn, editBox);
    // пункта нет; было — 
    // 0.6.94: «Мои темы» — в одном блоке с «Сохранить тему», над ним; только если есть сохранённые (22:13).
    // «Применить» — в «Дополнительно» (ниже), с — «Перенести оформление».
    // «Не засыпать» — переключатель (раздел 48): имя без «на ночь», значок рисованный.
    const aw = document.createElement('button');
    aw.type = 'button';
    aw.className = 'eo-theme-item eo-awake';
    aw.setAttribute('role', 'menuitemcheckbox');
    aw.setAttribute('aria-checked', String(D.modes.awakeOn()));
    const awName = document.createElement('span'); awName.className = 'eo-theme-name'; awName.textContent = D.t('Не засыпать', 'Stay awake');
    const awSw = document.createElement('span'); awSw.className = 'eo-switch'; awSw.append(document.createElement('span'));
    // r20-son: подсказка честная — держит chrome.power, пока открыт Chrome; закрытую крышку не держит никто.
    aw.title = D.t('Мак не уснёт, пока открыт Chrome; крышку закроете — уснёт', 'Mac stays awake while Chrome is open; a closed lid still sleeps');
    aw.append(icon('cup'), awName, awSw);
    aw.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); D.modes.setAwake(!D.modes.awakeOn()); });
    const moreRows = D.svoy.moreRows(ctx2); // «Дополнительно ›» и «Лаборатория ›» — feat/themes-more.js, уровнем ниже «Ещё»
    const up = document.createElement('button');
    up.type = 'button';
    up.className = 'eo-theme-item eo-theme-update';
    up.setAttribute('role', 'menuitem');
    const upName = document.createElement('span'); upName.className = 'eo-theme-name';
    const upVer = document.createElement('span'); upVer.className = 'eo-theme-ver'; upVer.textContent = D.viewer.VERSION;
    up.append(icon('update'), upName, upVer);
    up.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); D.viewer.checkUpdate(); });
    const tip = document.createElement('a'); // ссылка, а не кнопка: адрес виден при наведении, средний клик работает
    tip.href = 'https://elvis.kz/';
    tip.target = '_blank';
    tip.rel = 'noopener noreferrer';
    tip.className = 'eo-theme-item';
    tip.setAttribute('role', 'menuitem');
    const tipName = document.createElement('span'); tipName.className = 'eo-theme-name'; tipName.textContent = D.t('Бесплатный софт', 'Free software');
    tip.append(icon('free'), tipName);
    tip.addEventListener('click', (e) => e.stopPropagation()); // открывает сама ссылка; клик не уходит в claude.ai
    /* «Закладки» — список всех закладок (D.bmMan.bmmOpen). Строки «Закладки» в левой панели больше нет, а правая
       кнопка по закладке («Все закладки…») есть только в чате с закладками — отсюда список открывается из любого чата. */
    const bmk = document.createElement('button');
    bmk.type = 'button';
    bmk.className = 'eo-theme-item';
    bmk.setAttribute('role', 'menuitem');
    bmk.dataset.eoBmAll = '1';
    const bmkName = document.createElement('span'); bmkName.className = 'eo-theme-name'; bmkName.textContent = D.t('Закладки', 'Bookmarks');
    // r17-hvosty: значок — закрашенная ленточка, как в списке закладок (D.bm.BM_SVG(true)), не тот же, что у «Сохранить тему».
    const bmkIc = icon('bookmark');
    bmkIc.firstChild.setAttribute('fill', 'currentColor');
    bmk.append(bmkIc, bmkName);
    bmk.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); D.glass.closeThemeMenu(); if (!D.bmMan.bmmEl) D.bmMan.bmmOpen(); });
    const flySep = (fly) => { const hr = document.createElement('div'); hr.className = 'eo-theme-sep'; fly.append(hr); };
    const openEtc = (row) => {
      const fly = newFly(0, row);
      fly.dataset.eoEtc = '1';
      endEdit(); // недописанное название темы с прошлого открытия — не держим
      fly.append(...(D.themes.customThemes.length ? [mineRow] : []), saveRow);
      flySep(fly);
      fly.append(bmk, ...moreRows);
      flySep(fly);
      fly.append(up, tip);
      D.relabel([fly]); // готовые строки ждали вне документа
      upName.textContent = D.t('Обновление', 'Update'); // у Update есть и другая пара («Обновить»)
      document.body.append(fly);
      refreshChecks();
      layout('');
    };
    sep();
    /* r20-son Одно место — главное меню; в «Ещё» пункта нет. */
    const etcRow = subRow(D.t('Ещё', 'More'), openEtc, 0, 'dots');
    etcRow.dataset.eoEtcRow = '1';
    m.append(aw, etcRow);
    document.body.append(m);
    m.eoRefresh = refreshChecks; // другая вкладка прислала оформление — галочки заново
    /* круг 3 (ревью Astra, блокер 2): список «Моих тем» сменили в другом окне — открытые «Мои темы» строим заново,
       строка «Мои темы» в «Ещё» — есть, только если есть сохранённые. Фокус был в старой панели — на её строку. */
    m.eoMine = () => {
      const open = flies.findIndex((f) => f.fly.dataset.eoMine);
      const had = open >= 0 && !!document.activeElement?.closest?.('[data-eo-mine]');
      if (open >= 0) { D.menu.close('tema-scope'); closeFrom(open); } // меню правой кнопки по старой строке — тоже (ревью Astra, важно 1)
      const any = D.themes.customThemes.length > 0;
      if (!any) mineRow.remove();
      else if (saveRow.isConnected && !mineRow.isConnected) saveRow.before(mineRow);
      if (open >= 0 && any) openMine(mineRow);
      else layout(curArea);
      if (had) (mineRow.isConnected ? mineRow : saveBtn).focus({ preventScroll: true });
    };
    /* WF1 09.12 (стандарт клавиш): Esc закрывает по одному уровню — сперва последнюю открытую панель, меню —
       когда панелей нет; как подменю «Открыть в ›» у claude.ai. Отдаёт строку, от которой была панель (туда фокус),
       или null — панелей нет, закрывать всё меню. Ряд после закрытия — заново, как при повторном нажатии строки. */
    m.eoBack = () => {
      if (editBox.contains(document.activeElement)) { endEdit(); return saveBtn; }
      const f = flies.at(-1);
      if (!f) return null;
      closeFrom(flies.length - 1);
      layout('');
      return f.row;
    };
    /* r17-revizor (стандарт клавиш): ← → у строк с панелью — как подменю движка (kit/menu.js): клавиша в сторону
       ряда открывает панель и ставит фокус на её первую строку, обратная из панели — закрывает её, фокус на её строку.
       Отдаёт true, если клавиша взята. */
    m.eoArrow = (key, a) => {
      const into = m.eoFrom === 'left' ? 'ArrowRight' : 'ArrowLeft';
      if (a.matches('[aria-haspopup="menu"]') && key === into) {
        if (a.getAttribute('aria-expanded') !== 'true') a.click();
        const f = flies.find((x) => x.row === a);
        // как при ↑↓, пропускаем недоступный «−» на минимальном отступе.
        const first = f && [...f.fly.querySelectorAll('button:not(:disabled)')].find((b) => b.getAttribute('aria-disabled') !== 'true' && b.checkVisibility());
        first?.focus({ preventScroll: true });
        return !!f;
      }
      const i = flies.findIndex((x) => x.fly.contains(a));
      if (i < 0) return false;
      const { fly, row } = flies[i];
      const back = fly.getBoundingClientRect().left >= row.getBoundingClientRect().left ? 'ArrowLeft' : 'ArrowRight';
      if (key !== back) return false;
      closeFrom(i);
      layout('');
      row.focus({ preventScroll: true });
      return true;
    };
    refreshChecks();
    // Место меню — под кнопкой «Темы»; заново при изменении окна и прокрутке (панели сбоку — за своей строкой, 0.6.86).
    m.eoPlace = (rebase) => {
      scrollMark();
      const b = btn.isConnected ? btn : m.eoFrom ? null : document.querySelector('.eo-theme');
      if (rebase && b && m.eoFrom === 'left') { // справа от строки левой панели, верх — по строке
        const r = b.getBoundingClientRect();
        m.style.top = `${Math.round(Math.max(8, Math.min(r.top - 5, innerHeight - m.offsetHeight - 8)))}px`;
        m.style.left = `${Math.round(Math.max(8, Math.min(r.right + 6, innerWidth - m.offsetWidth - 8)))}px`;
      } else if (rebase && b) {
        const r = b.getBoundingClientRect();
        m.style.top = `${r.bottom + 6}px`;
        m.style.left = `${Math.max(8, Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8))}px`;
      }
      layout(curArea);
    };
    m.eoPlace(true);
    // Фокус — как у меню движка (kit/menu.js, firstOf): выбранный пункт, иначе первый; стрелки ходят от него.
    { const l = [...m.querySelectorAll(':scope > .eo-theme-item')]; (l.find((x) => x.getAttribute('aria-checked') === 'true') || l[0])?.focus({ preventScroll: true }); }
    // aria-expanded — только своим кнопкам: открыли из «Ещё» (строка «Оформление» спрятана) — чужой узел React не трогаем.
    if (btn.matches?.('.eo-theme')) btn.setAttribute('aria-expanded', 'true');
    if (m.eoFrom) D.bmMan.navBookmarks(); // подсветка строки «Оформление» и её aria-expanded (navOn, раздел 70), пока меню открыто
  }
  const mainThemeMenu = () => document.querySelector('.eo-theme-menu:not(.eo-input-fly)');
  // Имя вкладки в «Применить» — название чата из шапки (метка data-eo-title-text, раздел 1): заголовок вкладки у всех
  // чатов один — «Claude Code», по нему вкладки не различить (прогон r4, 06.12). Нет шапки — заголовок вкладки.
  const tabName = () => document.querySelector('[data-eo-title-text]')?.textContent.trim() || document.title;
  const tabAnswer = () => { try { localStorage.setItem(D.store.TAB_KEY + D.store.TAB_ID, JSON.stringify({ t: tabName(), s: D.context.sessionId(), at: Date.now() })); } catch {} };
  addEventListener('storage', (e) => {
    if (e.key === D.store.LOOK_PING) return tabAnswer();
    if (e.key !== D.store.LOOK_PUSH) return;
    const p = D.store.jsonGet(localStorage, D.store.LOOK_PUSH);
    if (!D.store.lookOk(p) || p.from === D.store.TAB_ID || (p.to !== '*' && p.to !== D.store.TAB_ID)) return;
    D.store.look = { v: { ...D.store.lookSnap(), ...p.v }, src: 'push', at: p.at }; // панели — свои
    D.store.lookSave();
    D.loop.schedule();
    D.themes.applyTheme();
    D.fonts.applyPanelLook(); // шрифт и размер правой панели
    mainThemeMenu()?.eoRefresh?.();
  }, { signal });
  addEventListener('pagehide', () => { try { localStorage.removeItem(D.store.TAB_KEY + D.store.TAB_ID); } catch {} }, { signal });
  addEventListener('resize', () => mainThemeMenu()?.eoPlace?.(true), { signal });
  addEventListener('scroll', (e) => { if (e.target.closest?.('.eo-theme-menu')) mainThemeMenu()?.eoPlace?.(false); }, { capture: true, passive: true, signal });
  addEventListener('pointerdown', (e) => {
    if (!document.querySelector('.eo-theme-menu') || e.target.closest?.('.eo-theme-menu, .eo-theme, [data-eo-looknav], .eo-ctx')) return; // .eo-ctx — меню правой кнопки по теме
    D.glass.closeThemeMenu();
  }, { capture: true, signal });
  addEventListener('keydown', (e) => { // ← → — панели меню (m.eoArrow выше); в ползунке и поле — его клавиши
    // до перехвата ↑↓ в kit/menu-keys.js. После удаления панели фокус может быть на body.
    if (e.key.startsWith('Arrow') || ['Enter', ' ', 'Escape', 'Tab'].includes(e.key)) {
      (e.target === document.body ? mainThemeMenu() : e.target.closest?.('.eo-theme-menu'))?.eoMenuKeys?.();
    }
    if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.metaKey || e.ctrlKey || e.altKey) return;
    const a = document.activeElement;
    if (!a?.closest?.('.eo-theme-menu') || a.matches(D.SEL.field)) return;
    if (mainThemeMenu()?.eoArrow?.(e.key, a)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, { capture: true, signal });
  /* Esc — общий разбор D.overlay (kit/overlay.js; шаг 8д: был свой слушатель keydown). Меню и панели сбоку —
     один слой (el — все .eo-theme-menu); Esc из поля внутри меню (название темы, ползунок) — его (field), из поля ввода
     claude.ai — нет. Разбор гасит Esc (preventDefault, stopImmediatePropagation): r24-otstupy — выход из полного вида
     (feat/fullview.js) его не видит, иначе последний Esc меню закрывал заодно ⌘. и «Весь экран». */
  signal.addEventListener('abort', D.overlay.add({
    id: 'temy-menu', prio: 2070, el: () => [...document.querySelectorAll('.eo-theme-menu')],
    isOpen: () => !!document.querySelector('.eo-theme-menu'), field: (t) => !!t.closest?.('.eo-theme-menu'),
    close: () => {
      // Esc — клавиша меню, подсветка — у фокуса, как у ← → выше: тот слушатель Esc уже не видит (разбор его гасит).
      const k = document.activeElement;
      (!k || k === document.body ? mainThemeMenu() : k.closest?.('.eo-theme-menu'))?.eoMenuKeys?.();
      // открыто меню правой кнопки по теме — Esc закрывает только его. Обычно до сюда не доходит: меню движка —
      // свой слой D.overlay, открыт позже и закрывается первым; фокус на строку темы возвращает onClose меню
      // (feat/themes-cveta.js, ctx.scopeMenu). Здесь — запас на случай другого порядка.
      if (document.querySelector('.eo-ctx')) { D.menu.close(null, 'esc'); return; }
      // фокус был в меню (или нигде) — после Esc обратно на кнопку шапки или строку левой панели, откуда открыли.
      const mm = mainThemeMenu(), a = document.activeElement;
      const back = !a || a === document.body || !!a.closest?.('.eo-theme-menu');
      // WF1 09.12: открыта панель — Esc закрывает только её, фокус — на её строку (m.eoBack выше).
      const row = mm?.eoBack?.();
      if (row) { if (back && row.isConnected) row.focus({ preventScroll: true }); return; }
      D.glass.closeThemeMenu();
      const b = mm?.eoFrom || mm?.eoBtn?.isConnected ? mm.eoBtn : document.querySelector('.eo-theme');
      if (back && b?.isConnected && b.getClientRects().length) (mm?.eoFrom === 'left' ? b.querySelector(D.SEL.navRowFocus) || b : b).focus({ preventScroll: true });
    },
  }));
  /* круг 2 (ревью Astra, блокер 1): меню помнит чат, где его открыли (m.eoSid): переход в другой чат или на главную
     без перезагрузки — меню и меню правой кнопки по теме закрываем, их выбор писал бы не туда. */
  D.onStart(() => D.step('themeMenuPath', () => {
    const mm = mainThemeMenu();
    if (!mm || mm.eoSid === D.context.sessionId()) return;
    D.menu.close('tema-scope');
    D.glass.closeThemeMenu();
  }, { after: 'applyTheme' }));
  Object.defineProperties(D.svoy, Object.getOwnPropertyDescriptors({
    toggleThemeMenu, mainThemeMenu,
  }));
})();
