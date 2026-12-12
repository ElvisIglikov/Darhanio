// feat/themes.js — темы, области, оформление вкладки.
// Пила (tools/pila) из content.js: «18. Темы». Часть 1 из 2: порядок действий при загрузке (п. 2.3).
//
// Разделы: 18. Темы.
// Стили: css/23-themes.css, css/27-themes.css, css/31-themes.css, css/33-themes.css, css/41-themes.css,
//   css/57-themes.css, css/61-themes.css.
// Опоры: D.SEL, D.html, D.sidePane, D.signal, D.t, feat/dock.js (D.dock.paneBox, D.dock.drop, D.dock.DROP_KEY +2),
//   feat/limits.js (D.limits.WM_TEXT_KEY, D.limits.WM_CUSTOM_KEY, D.limits.WM_FONT_KEY +2),
//   core/store-2.js (D.store.lookGet), feat/context.js (D.context.sessionId), core/store.js (D.store.LOOK_PANELS).
// Зовут: feat/themes-2.js ×15, feat/themes-svoy.js ×8, feat/themes-cveta.js ×8, feat/themes-menu.js ×7,
//   feat/themes-first.js ×6, feat/glass.js ×5, core/store-2.js ×3, feat/limits.js ×1, feat/viewer-5.js ×1.
// Отдаёт D.themes: THEME_KEY, THEMES, isGrad, themeSwatch, MATCH_KEY, DEFAULT_THEME, themeId, theme, AREAS,
//   AREA_COLORS, DEFAULT_AREAS, areaKey, areaColor, areaShown, tunnelSync, CUSTOM_KEY, CUSTOM_ACTIVE, VIEWER_LOOK_KEY,
//   LOOK_THEME, LOOK_KEYS, lookDrop.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - набор тем выбран 03.12 из тестовых; цвет кружка в меню светлее и насыщеннее фона, чтобы темы различались.
//   - фон панелей темнее чата во всех темах; тема включает
//     светлый или тёмный режим claude.ai (data-mode, applyTheme).
//   - порядок тем: «Океан» — сразу после Claude; переименование — только name, id прежние.
// Камни:
//   - id тем не менять: выбор лежит в localStorage и в своих темах человека.
//   - туннели (CSS 34): края темнее, центр светлее; рваный переход вверху правой панели у «Океана» уже был
//     — проверять все туннели.
//   - ключ, входящий в тему, класть в оба списка: в опись (theme: true, core/store.js) и в LOOK_THEME ниже — главный
//     пока LOOK_THEME («Сохранить тему», обмен темами, «Применить ко всем вкладкам»); из описи — задача Р3.7.
// Проверка: tools/test/zones/temy/; подробно — docs/resheniya/temy.md.
(() => {
  const D = globalThis.Darhanio;
  const { html, sidePane, signal } = D;

  /* ───────────── 18. Темы ─────────────
     Темы: Claude (как есть у claude.ai, по умолчанию), Чёрная, Графит, Кофейная (убрана WF1 09.12),
     цветные (Зелёная, Синяя, Фиолетовая, Красная — со скриншотов прошлого проекта человека; Графит, Кофейная, Пурпурная,
     Ягодная — человек выбрал из тестовых 03.12.2026), Светлая. Цвет левого меню — «Панели ›» (html[data-eo-left], CSS 28).
     Цветные только подменяют переменные цветов
     claude.ai (CSS, раздел 34) и включают его тёмный режим, светлая — его светлый (data-mode, applyTheme). */
  const THEME_KEY = 'darhanio.theme';
  // color — цвет кружка в меню: светлее и насыщеннее фона темы, чтобы темы различались.
  const THEMES = [
    // имя — «Исходная» (вид самого claude.ai), не «Claude»: чужой знак в именах своих тем не пишем. id прежний.
    { id: 'claude', get name() { return D.t('Исходная', 'Original'); }, color: '#4a4a4a' },
    // «Океан» — сразу после Claude, «Тёмный графит» — сразу после «Чёрной» (с r6-fony — в самом низу),
    // «Графит» назван «Какао». id прежние: выбор лежит в localStorage и своих темах. Туннели (CSS раздел 34) —
    // Океан, Тёмный графит, Полночь; их id не переименовывать.
    // WF1 09.12 (п. 6 человека): «Полночь» — третьей, сразу за «Океаном»; «Кофейная» (coffee) и «Стекло» (glass) убраны —
    // их id читает THEME_OLD ниже.
    { id: 't-ocean', get name() { return D.t('Океан', 'Ocean'); }, color: '#1d6f8a' },
    { id: 't-midnight', get name() { return D.t('Полночь', 'Midnight'); }, color: '#27376b' },
    { id: 'black', get name() { return D.t('Чёрная', 'Black'); }, color: '#1c1f24' },
    { id: 'graphite', get name() { return D.t('Какао', 'Cocoa'); }, color: '#58524b' },
    { id: 'green', get name() { return D.t('Зелёная', 'Green'); }, color: '#2e6b50' },
    { id: 'blue', get name() { return D.t('Синяя', 'Blue'); }, color: '#2c4c96' },
    { id: 'violet', get name() { return D.t('Фиолетовая', 'Violet'); }, color: '#4e3597' },
    { id: 'purple', get name() { return D.t('Пурпурная', 'Purple'); }, color: '#6f3582' },
    { id: 'berry', get name() { return D.t('Ягодная', 'Berry'); }, color: '#7b3265' },
    { id: 'red', get name() { return D.t('Красная', 'Red'); }, color: '#822b45' },
    { id: 'light', get name() { return D.t('Светлая', 'Light'); }, color: '#ffffff' },
    /* десять градиентных — туннель, как у Океана и Полночи (CSS раздел 34,
       html[data-eo-theme^="t-"]): тёмные края, светлый центр со свечением сверху. id — «t-…» (по префиксу туннель и
       правила Океана), не переименовывать: выбор лежит в хранилище и своих темах. */
    { id: 't-sunset', get name() { return D.t('Закат', 'Sunset'); }, color: '#a8553f' },
    { id: 't-dusk', get name() { return D.t('Сумерки', 'Dusk'); }, color: '#5b4a9e' },
    { id: 't-amethyst', get name() { return D.t('Аметист', 'Amethyst'); }, color: '#6c3fb0' },
    { id: 't-sakura', get name() { return D.t('Сакура', 'Sakura'); }, color: '#a54a80' },
    { id: 't-amber', get name() { return D.t('Янтарь', 'Amber'); }, color: '#9c7224' },
    { id: 't-emerald', get name() { return D.t('Изумруд', 'Emerald'); }, color: '#17805e' },
    { id: 't-aurora', get name() { return D.t('Аврора', 'Aurora'); }, color: '#2a7d78' },
    { id: 't-arctic', get name() { return D.t('Арктика', 'Arctic'); }, color: '#4d7894' },
    { id: 't-neon', get name() { return D.t('Неон', 'Neon'); }, color: '#8a2f9e' },
    { id: 't-copper', get name() { return D.t('Медь', 'Copper'); }, color: '#9a5d36' },
    // r6-fony — последним в «Градиентах».
    { id: 't-graphite', get name() { return D.t('Тёмный графит', 'Dark graphite'); }, color: '#3d4047' },
  ];
  /* «Цвета» — подменю «Градиенты» и «Однотонные» (r6-fony 10.12: «Живые фоны» выпилены, «Градиентные» →
     «Градиенты»). Градиенты — темы-туннели (id «t-…»), однотонные — остальные; порядок в подменю — порядок THEMES
     (Океан, Полночь первыми — п. 6 WF1 09.12; «Тёмный графит» последним — r6-fony). Кружок
     градиентной — её свечение над основой (themeSwatch), однотонной — цвет color. */
  const isGrad = (id) => String(id || '').startsWith('t-');
  const themeSwatch = (t) => (isGrad(t?.id) ? `var(--eo-sw-${t.id})` : t?.color || '#888'); // кружки — css/00-tokens.css
  const MATCH_KEY = 'darhanio.match';
  if (localStorage.getItem(THEME_KEY) === 'gray') { localStorage.setItem(THEME_KEY, 'claude'); localStorage.setItem(MATCH_KEY, '1'); }
  /* 0.6.92: тема по умолчанию — Синяя, а у областей по
     умолчанию — его вид со снимка 00:12: панели слева и справа и поле ввода — самый тёмный тон, чат — средний. Только
     тема Claude (выбрана в «Цвета») оставляет области как у claude.ai. */
  const DEFAULT_THEME = 'blue';
  /* WF1 09.12 (п. 6 человека): убранные темы — заменой при каждом чтении id (выбор вкладки, база «Моих тем», тема из блока
     кода), хранилище не переписываем: старая копия скрипта в соседней вкладке ещё знает эти id. «Кофейная» → «Какао»
     (ближайший тон); «Стекло» → тема по умолчанию. Без замены theme() отдал бы DEFAULT_THEME и «Кофейной» — Синяя. */
  const THEME_OLD = { coffee: 'graphite', glass: DEFAULT_THEME };
  const themeId = (t) => (Object.hasOwn(THEME_OLD, t) ? THEME_OLD[t] : t);
  const theme = () => { const t = themeId(D.store.lookGet(THEME_KEY)); return THEMES.some((x) => x.id === t) ? t : DEFAULT_THEME; };
  /* 0.6.85: вместо переключателей «Тёмное слева / справа» и списка «Поле ввода» — четыре области
     (левая панель, чат, правая панель, поле ввода), у каждой один и тот же выбор: «По умолчанию» и четыре тона
     активной темы. В меню (0.6.86): «Панели» → «Левая / Чат / Правая / Ввод» → цвета. Ключи darhanio.color.<область>, на странице —
     html[data-eo-<область>="…"] (content.css раздел 34); нет ключа — «По умолчанию» (как было до 0.6.85). */
  const AREAS = [
    { id: 'left', get name() { return D.t('Левая панель', 'Left panel'); } },
    { id: 'chat', get name() { return D.t('Чат', 'Chat'); } },
    { id: 'right', get name() { return D.t('Правая панель', 'Right panel'); } },
    { id: 'input', get name() { return D.t('Поле ввода', 'Input box'); } },
  ];
  // Цвета — четыре тона, из которых состоит тема. id — как хранятся в localStorage.
  // 0.6.92: «По умолчанию» всегда первым, ниже — по убыванию темноты, и названы по темноте.
  const AREA_COLORS = [
    { id: 'default', get name() { return D.t('По умолчанию', 'Default'); } },
    { id: 'darkest', get name() { return D.t('Самый тёмный', 'Darkest'); } }, // --cds-surface-0, фон панели
    { id: 'dark', get name() { return D.t('Тёмный', 'Dark'); } }, // --cds-surface-1, фон чата
    { id: 'medium', get name() { return D.t('Средний', 'Medium'); } }, // тон пузыря сообщения
    { id: 'light', get name() { return D.t('Светлый', 'Light'); } }, // --cds-surface-popover, поле ввода
  ];
  const DEFAULT_AREAS = { left: 'darkest', chat: 'medium', right: 'darkest', input: 'darkest' };
  const areaKey = (a) => `darhanio.color.${a}`;
  const areaColor = (a) => { const c = D.store.lookGet(areaKey(a)); return AREA_COLORS.some((x) => x.id === c) ? c : 'default'; };
  // Какой тон области на самом деле на странице: «По умолчанию» — тон из DEFAULT_AREAS (у темы Claude — как у claude.ai).
  const areaShown = (a) => { const c = areaColor(a); return c !== 'default' || theme() === 'claude' ? c : DEFAULT_AREAS[a]; };
  /* у тем «туннель» свет в центре — одна картина, закреплённая за окном (CSS, раздел 34, background-attachment:
     fixed); ей нужны левый край и ширина колонки чата в координатах окна. Правая панель прижата к правому краю окна,
     её ширина — --eo-w (раздел 1). */
  let tunGeo = '';
  /* круг 2: между колонкой чата и правой панелью claude.ai рисует свою непрозрачную линию 1 px (x=840 при
     ширине 1440) поверх картины центра — правая кромка, положенная под неё, не видна. Ищем линию в стопке элементов у
     левого края панели: длинный узкий элемент или рамка широкого. Правая кромка — первый пиксель левее линии, зеркально
     левой (линия меню — в его рамке, кромка — сразу за ней). Элементом не нашли (тень, псевдоэлемент) — считаем линию
     в 1 px сразу левее панели, как на снимках 06.12 (r1-polnoch-1440: x=840 при панели с 841). */
  function tunLine(x, pr, pane) {
    /* WF1 09.12 (п. 7, «одна линия»): рамку слота правой колонки в Океане и Полночи прячем (css/31-themes.css) — тогда
       туннель заходит на её пиксель, и кромка ложится на место рамки. Иначе между кромкой и панелью оставался столбик
       тона основы (--eo-tun-c2) — вторая линия. Слот берём от самой панели, не из стопки ниже: точку x − 0,5 Chrome
       округляет до x, первой в стопке встаёт панель с фоном fixed, и цикл обрывается раньше слота (снимок linia-posle3).
       Видимую рамку («Тёмный графит», свои тона) не трогаем: кромка — левее, как раньше. */
    // рамка теперь и у плитки в слоте (.tiles-shell, на 1 px левее слота) — смотрим обе.
    const slot = pane?.closest(D.SEL.tileSlot);
    for (const el of [slot, slot && pane.closest(D.SEL.tileShell)]) {
      const scs = el && getComputedStyle(el), sbl = scs ? parseFloat(scs.borderLeftWidth) || 0 : 0;
      if (!sbl || scs.borderLeftColor !== 'rgba(0, 0, 0, 0)') continue;
      const l = el.getBoundingClientRect().left;
      if (Math.abs(l + sbl - x) <= 1) return Math.round(l + sbl);
    }
    const y = (Math.max(pr.top, 0) + Math.min(pr.bottom, innerHeight)) / 2;
    for (const e of document.elementsFromPoint(x - 0.5, y)) {
      const cs = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      if (r.width <= 4 && r.height >= pr.height / 2) return Math.floor(r.left);
      const br = parseFloat(cs.borderRightWidth) || 0, bl = parseFloat(cs.borderLeftWidth) || 0;
      if (br && Math.abs(r.right - x) <= 1) return Math.round(r.right - br);
      if (bl && r.left <= x - 0.5 && r.left + bl >= x - 0.5) return Math.floor(r.left);
      if (cs.backgroundAttachment.includes('fixed')) break;
    }
    return x - 1;
  }
  /* Выбранный чат слева (Полночь — как тема 6, Океан — как temy-2): фон выбранной строки claude.ai рисует переменной
     --df-selected, класс элемента не знаем — метим (data-eo-sel) элемент строки текущей сессии с этим фоном, CSS красит
     его и рисует полосу акцента. Проба в строке — тоже изменение страницы, поэтому не найдено — повтор не чаще раза в 1 с. */
  let tunSelEl = null, tunSelRow = null, tunSelAt = 0;
  function tunnelSel() {
    const t = html.dataset.eoTheme;
    const sid = isGrad(t) && t !== 't-graphite' ? D.context.sessionId() : ''; // новые градиентные — как Океан
    const row = sid ? document.querySelector(`aside.dframe-sidebar [data-row-key="code:${CSS.escape(sid)}"]`) : null;
    if (tunSelEl && (!row || !row.contains(tunSelEl))) { tunSelEl.removeAttribute('data-eo-sel'); tunSelEl = null; }
    if (!row) { tunSelRow = null; return; }
    if (tunSelEl || (tunSelRow === row && Date.now() - tunSelAt < 1000)) return;
    tunSelRow = row; tunSelAt = Date.now();
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;width:0;height:0;background:var(--df-selected)';
    row.append(probe);
    const want = getComputedStyle(probe).backgroundColor;
    probe.remove();
    if (!want || want === 'rgba(0, 0, 0, 0)' || want === 'transparent') return;
    const el = [row, ...row.querySelectorAll('*')].find((e) => getComputedStyle(e).backgroundColor === want);
    if (!el) return;
    tunSelEl = el;
    el.setAttribute('data-eo-sel', getComputedStyle(el).position === 'static' ? 's' : '');
  }
  signal.addEventListener('abort', () => tunSelEl?.removeAttribute('data-eo-sel'));
  function tunnelSync() {
    tunnelSel();
    if (!(html.dataset.eoTheme || '').startsWith('t-')) {
      if (tunGeo) { tunGeo = ''; html.style.removeProperty('--eo-tun-x'); html.style.removeProperty('--eo-tun-w'); }
      return;
    }
    const a = document.querySelector('aside.dframe-sidebar:not([data-eo-rail])');
    const x0 = a ? Math.max(0, Math.round(a.getBoundingClientRect().right)) : 0;
    const dock = html.classList.contains('eo-dock');
    const pane = dock ? sidePane() : null;
    const pr = pane ? D.dock.paneBox(pane) : null; // видимая часть панели: вылезшее под колонку чата не в счёт (dock.js)
    const x1 = pr && pr.width >= 240 ? tunLine(Math.round(pr.left), pr, pane)
      : Math.round(html.clientWidth - (dock ? parseFloat(html.style.getPropertyValue('--eo-w')) || 0 : 0));
    const w = Math.max(0, x1 - x0);
    const geo = `${x0}|${w}`;
    if (geo === tunGeo) return;
    tunGeo = geo;
    html.style.setProperty('--eo-tun-x', `${x0}px`);
    html.style.setProperty('--eo-tun-w', `${w}px`);
  }
  signal.addEventListener('abort', () => { html.style.removeProperty('--eo-tun-x'); html.style.removeProperty('--eo-tun-w'); });
  /* Свои темы: «Сохранить как тему» запоминает базовую тему и цвета всех областей. Список — в
     chrome.storage.local (darhanio.custom-themes; нет его — localStorage), копия в памяти, чтобы меню строилось сразу.
     Выбранная своя тема — darhanio.custom-active; сбрасывается, когда меняют тему или цвет области. */
  const CUSTOM_KEY = 'darhanio.custom-themes';
  const CUSTOM_ACTIVE = 'darhanio.custom-active';
  /* вид вкладки — тема, цвета четырёх областей (правая панель, поле ввода…), выбранная своя тема.
     Общий слой (localStorage, ключи как раньше) — вид по умолчанию для новой вкладки; меняет его только «Применить →
     Ко всем вкладкам». Выбор в меню пишет снимок вкладки: sessionStorage (переживает перезагрузку, ⌘⇧T, дубль
     вкладки) и запись чата darhanio.look.chat.<session> («закрыл и открыл» тот же чат — тот же вид). chrome.storage
     не берём: в магазинной сборке его нет. (свои панели у окна) — добавить свои ключи в LOOK_KEYS.
     Шрифт и размер правой панели (раздел 43) — тоже вид вкладки: ключи строками (константы объявлены ниже — TDZ). */
  const VIEWER_LOOK_KEY = 'darhanio.viewer-look'; // вид просмотрщика скринов — настройка пользователя (LOOK_SHARED)
  const LOOK_THEME = [THEME_KEY, CUSTOM_ACTIVE, ...AREAS.map(({ id }) => areaKey(id)), D.limits.WM_TEXT_KEY, D.limits.WM_CUSTOM_KEY, D.limits.WM_FONT_KEY, D.limits.WM_SIZE_KEY, D.limits.WM_PCT_KEY]; // надпись —
  const LOOK_KEYS = [...LOOK_THEME, ...D.store.LOOK_PANELS];
  const lookDrop = () => { D.dock.drop = Math.max(0, parseFloat(D.store.lookGet(D.dock.DROP_KEY)) || 0); D.dock.lowH = Math.max(0, parseFloat(D.store.lookGet(D.dock.LOW_KEY)) || 0); }; // высота поля держится в памяти (раздел 1)
  D.themes = {
    THEME_KEY, THEMES, isGrad, themeSwatch, MATCH_KEY,
    DEFAULT_THEME, themeId, theme, AREAS, AREA_COLORS, DEFAULT_AREAS, areaKey, areaColor, areaShown, tunnelSync, CUSTOM_KEY,
    CUSTOM_ACTIVE, VIEWER_LOOK_KEY, LOOK_THEME, LOOK_KEYS, lookDrop,
  };
})();
