// feat/themes-2.js — темы, области, оформление вкладки.
// Пила (tools/pila) из content.js: «18. Темы». Часть 2 из 2: порядок действий при загрузке (п. 2.3).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/23-themes.css, css/27-themes.css, css/31-themes.css, css/33-themes.css, css/41-themes.css,
//   css/57-themes.css, css/61-themes.css.
// Опоры: D.feedN, D.feedRows, D.feedTouched, D.html, D.onStart, D.qsAll, D.signal, D.t,
//   feat/themes.js (D.themes.lookDrop, D.themes.VIEWER_LOOK_KEY, D.themes.CUSTOM_KEY +12),
//   core/store-2.js (D.store.lookGet, D.store.lookSet, D.store.lookPut +1),
//   feat/viewer.js (D.viewer.VW_KEY, D.viewer.STAR_KEY), feat/viewer-5.js (D.viewer.lookFill),
//   core/store.js (D.store.restoreCopy), core/loop.js (D.loop.schedule), feat/glass.js (D.glass.barColor).
// Зовут: feat/themes-menu.js ×6, feat/viewer-5.js ×5, feat/themes-svoy.js ×4, feat/glass.js ×2,
//   feat/themes-cveta.js ×2, feat/themes-first.js ×2, feat/viewer.js ×1, feat/viewer-7.js ×1.
// Отдаёт D.themes: LOOK_DEFAULT, LOOK_MAX, LOOK_PRESETS, lookClean, viewerLook, setViewerLook, hasChromeStore,
//   customThemes, saveCustomThemes, activeCustom, resetLook, applyTheme.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - вид просмотра поля — тон, затемнение, размытие, тень; «Стекло» по умолчанию.
//   - вид просмотра общий и сохраняется: прежде жил в снимке вкладки и терялся.
//   - «Сохранить тему» пишет в оба хранилища, при загрузке объединяет по id.
// Камни:
//   - копия в chrome.storage возвращает выбор, если claude.ai почистит своё хранилище — не убирать.
//   - открытая панель вида (поле или чат) показывает те же значения, если вид сменили не ею.
// Проверка: tools/test/zones/temy/, tools/test/zones/prosmotr/; подробно — docs/resheniya/temy.md.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  D.themes.lookDrop();
  /* Вид просмотра поля: тон, затемнение 0–100 %, размытие фона 0–24 px, тень 0–100. Нет ключа или мусор — как было: тёмный, 93, 0, 0.
     Ставит переменные на <html> (CSS 33); светлые знаки темнеют, только когда фон и правда светлый. */
  // без ключа — «Стекло». Новому пользователю свой вид задаёт NEW_LOOK (core/store.js).
  const LOOK_DEFAULT = { tone: 'dark', dim: 35, blur: 20, shadow: 50 };
  const LOOK_MAX = { dim: 100, blur: 24, shadow: 100 };
  const LOOK_PRESETS = [
    { id: 'normal', get name() { return D.t('Стандарт', 'Default'); }, tone: 'dark', dim: 93, blur: 0, shadow: 0 },
    { id: 'white', get name() { return D.t('Белый', 'White'); }, tone: 'light', dim: 96, blur: 0, shadow: 45 }, // минимализм с тенями
    { id: 'black', get name() { return D.t('Чёрный', 'Black'); }, tone: 'dark', dim: 100, blur: 0, shadow: 0 }, // «ядрёный»
    { id: 'glass', get name() { return D.t('Стекло', 'Glass'); }, tone: 'dark', dim: 35, blur: 20, shadow: 50 }, // по умолчанию; стекло целиком —
  ];
  const lookClean = (v) => {
    const o = { tone: v?.tone === 'light' ? 'light' : 'dark' };
    for (const k of ['dim', 'blur', 'shadow']) { const n = Math.round(Number(v?.[k])); o[k] = Number.isFinite(n) ? Math.min(LOOK_MAX[k], Math.max(0, n)) : LOOK_DEFAULT[k]; }
    return o;
  };
  /* вид просмотра — общий для всех
     вкладок, окон и чатов (LOOK_SHARED, localStorage, другие вкладки ловят storage) и копией в chrome.storage — она
     возвращает выбор, если claude.ai почистит своё хранилище. Прежде он жил в снимке вкладки и терялся. */
  function viewerLook() {
    try { const v = JSON.parse(D.store.lookGet(D.themes.VIEWER_LOOK_KEY) || 'null'); return v && typeof v === 'object' ? lookClean(v) : { ...LOOK_DEFAULT }; } catch { return { ...LOOK_DEFAULT }; }
  }
  function setViewerLook(v, more) {
    const x = JSON.stringify(lookClean(v));
    D.store.lookSet(D.themes.VIEWER_LOOK_KEY, x);
    try { if (hasChromeStore()) chrome.storage.local.set({ [D.themes.VIEWER_LOOK_KEY]: x }).catch(() => {}); } catch {}
    if (more) D.store.lookPut(more);
    applyViewerLook();
  }
  let lookShown = null;
  function applyViewerLook() {
    const v = viewerLook();
    const key = JSON.stringify(v);
    if (key === lookShown && html.style.getPropertyValue('--eo-vw-dim')) return; // зовётся из applyTheme на каждом проходе
    lookShown = key;
    html.style.setProperty('--eo-vw-dim', String(v.dim / 100));
    html.style.setProperty('--eo-vw-tint', v.tone === 'light' ? '255 255 255' : '0 0 0');
    html.style.setProperty('--eo-vw-blur', v.blur + 'px');
    html.style.setProperty('--eo-vw-sh', String(v.shadow));
    // Тень всегда тёмная, без светлого ореола (решение 06.12, как в прототипе); на тёмном фоне — гуще, чтобы читалась.
    html.style.setProperty('--eo-vw-shc', v.tone === 'dark' && v.dim >= 50 ? '0 0 0 / 0.9' : '0 0 0 / 0.6');
    html.toggleAttribute('data-eo-vw-blur', v.blur > 0);
    html.toggleAttribute('data-eo-vw-sh', v.shadow > 0);
    if (v.tone === 'light' && v.dim >= 50) html.setAttribute('data-eo-vw-tone', 'light'); else html.removeAttribute('data-eo-vw-tone');
    // Открытая панель вида (поле или чат) — те же значения, если вид сменили не ею (своя тема, «Ко всем»).
    for (const b of document.querySelectorAll('.eo-vw-set')) D.viewer.lookFill(b);
  }
  const hasChromeStore = () => { try { return !!chrome.storage?.local; } catch { return false; } };
  const customKey = D.themes.CUSTOM_KEY;
  // r-d-settings: битые записи (без id или имени) в список не берём
  const themeList = (v) => Array.isArray(v) ? v.filter((c) => typeof c?.id === 'string' && c.id && typeof c.name === 'string') : [];
  const localRaw = () => D.store.jsonGet(localStorage, customKey);
  function localThemes() {
    try { return themeList(localRaw()); } catch { return []; }
  }
  let customThemes = localThemes();
  // Сохраняем и темы из старой копии расширения, у которой не ответил chrome.storage.
  async function readThemes() {
    const r = await chrome.storage.local.get(customKey);
    const list = themeList(r?.[customKey]);
    const ids = new Set(list.map((c) => c?.id));
    return [...list, ...localThemes().filter((c) => c?.id && !ids.has(c.id))];
  }
  if (hasChromeStore()) {
    const initial = customThemes;
    readThemes().then((list) => { if (!signal.aborted && customThemes === initial) customThemes = list; }).catch(() => {}); // r-d-settings: не вернуть удалённое во время загрузки
    const changed = (ch, area) => {
      if (area !== 'local' || !ch[customKey]) return;
      customThemes = themeList(ch[customKey].newValue);
    };
    const changes = chrome.storage.onChanged;
    changes?.addListener(changed);
    signal.addEventListener('abort', () => changes?.removeListener(changed));
  }
  addEventListener('storage', (e) => { // r-d-settings: соседняя вкладка — и через localStorage (копия без chrome.storage)
    if (e.key !== customKey && e.key !== null) return;
    const list = localRaw();
    // При удалении последней темы пишется []. Очистка сайта оставляет копию расширения.
    if (Array.isArray(list) || !hasChromeStore()) customThemes = themeList(list);
  }, { signal });
  try { // вид, раскладка и звёзды просмотра (setViewerLook, vwSave, starsSet)
    const keys = [D.viewer.VW_KEY, D.viewer.STAR_KEY, D.themes.VIEWER_LOOK_KEY];
    if (hasChromeStore()) chrome.storage.local.get(keys).then((r) => {
      for (const k of keys) if (D.store.restoreCopy(k, r?.[k]) && k === D.themes.VIEWER_LOOK_KEY && !signal.aborted) applyViewerLook();
    }).catch(() => {});
  } catch {}
  function saveCustomThemes(ct, removeId) {
    const write = async () => {
      const fresh = hasChromeStore() && await readThemes().catch(() => null);
      const list = fresh || localThemes();
      customThemes = ct ? [...list.filter((c) => c.id !== ct.id && c.name !== ct.name), ct] : list.filter((c) => c.id !== removeId);
      try { localStorage.setItem(customKey, JSON.stringify(customThemes)); } catch {}
      // Не заменяем общий список местной копией, если чтение не удалось.
      if (fresh) {
        try { await chrome.storage.local.set({ [customKey]: customThemes }); } catch { /* местная копия остаётся */ }
      }
    };
    // Две вкладки могут нажать «Сохранить» до первого onChanged.
    return globalThis.navigator?.locks?.request(customKey, write) ?? write();
  }
  const activeCustom = () => { const id = D.store.lookGet(D.themes.CUSTOM_ACTIVE); return customThemes.some((c) => c.id === id) ? id : ''; };
  /* «По умолчанию» (0.6.86): всё, что меняет меню тем, — к исходному: тема по умолчанию (DEFAULT_THEME: Синяя с 0.6.92, Чёрная с r27-umolchaniya), все области
     «По умолчанию», выбранная своя тема. Свои темы остаются.
     0.6.87: область «По умолчанию» = как у claude.ai — content.css больше не красит левую и правую панели без атрибута
     (до 0.6.87 красил в цвет чата, поэтому после сброса панели оставались перекрашенными). */
  const isDefaultLook = () => D.themes.theme() === D.themes.DEFAULT_THEME && D.themes.AREAS.every(({ id }) => D.themes.areaColor(id) === 'default');
  // сброс — только у этой вкладки (снимок «всё по умолчанию»); общий слой не трогаем. Старые ключи «Тёмное
  // слева / справа» и цвета поля читает лишь разовая миграция ниже — после неё их чистить незачем.
  const resetLook = () => D.store.lookPut(Object.fromEntries(D.themes.LOOK_THEME.map((k) => [k, null]))); // панели сброс оформления не трогает
  // Один раз переносим прежние настройки: «Тёмное слева» вкл. (darhanio.match = 0) и «Тёмное справа» вкл. — «Самый
  // тёмный»; цвет поля из 0.6.83–0.6.84 — по соответствию (светло-синее было тем же, что «По умолчанию»).
  if (!localStorage.getItem('darhanio.color.migrated')) {
    try {
      if (localStorage.getItem(D.themes.MATCH_KEY) === '0' && !localStorage.getItem(D.themes.areaKey('left'))) localStorage.setItem(D.themes.areaKey('left'), 'darkest');
      if (localStorage.getItem('darhanio.right-dark') === '1' && !localStorage.getItem(D.themes.areaKey('right'))) localStorage.setItem(D.themes.areaKey('right'), 'darkest');
      const oldInput = { chat: 'dark', bubble: 'medium', navy: 'darkest' }[localStorage.getItem('darhanio.input-color')];
      if (oldInput && !localStorage.getItem(D.themes.areaKey('input'))) localStorage.setItem(D.themes.areaKey('input'), oldInput);
      localStorage.setItem('darhanio.color.migrated', '1');
    } catch {}
  }
  // 0.6.92: синий вид человека стал видом по умолчанию — одинаковые с ним настройки снимаем один раз, чтобы галочки
  // встали на «По умолчанию» (вид не меняется). Тему Claude не трогаем: у неё «По умолчанию» — вид claude.ai.
  if (!localStorage.getItem('darhanio.color.v092')) {
    try {
      const t = localStorage.getItem(D.themes.THEME_KEY);
      if (t !== 'claude') {
        for (const { id } of D.themes.AREAS) if (localStorage.getItem(D.themes.areaKey(id)) === D.themes.DEFAULT_AREAS[id]) localStorage.removeItem(D.themes.areaKey(id));
        if (t === D.themes.DEFAULT_THEME) localStorage.removeItem(D.themes.THEME_KEY);
      }
      localStorage.setItem('darhanio.color.v092', '1');
    } catch {}
  }
  /* WF1 09.12 (скорость, applyTheme 0,40 мс на кадр): узлы с цветовым data-mode искались по всей странице каждый кадр.
     Теперь — D.qsAll (список помнится до прихода или ухода такого узла: новое меню или окно claude.ai со своим data-mode
     перекрашивается в том же кадре, как раньше). Смену самого атрибута у живого узла ни qsAll, ни общий наблюдатель не
     видят — свой узкий наблюдатель: только data-mode, по всему документу; он ставит modeDirty и будит кадр, кадр делает
     один полный поиск. Свои записи гасим takeRecords() — иначе каждая наша запись будила бы ещё кадр. «Полный поиск
     раз в 0,5 с» не берём: новое меню до 0,5 с стояло бы в чужом режиме. */
  const COLOR_MODES = '[data-mode="light"], [data-mode="dark"], [data-mode="system"]';
  const isColorMode = (v) => v === 'light' || v === 'dark' || v === 'system';
  let modeDirty = true;
  /* Будим кадр, только если смена касается цветового режима (было или стало light/dark/system): data-mode пишут и не про
     цвет — вид просмотра HTML (html.js, hv.box.dataset.mode = side/wide/chat), переключатель Cowork | Code; такие записи
     будили бы лишний кадр с полным поиском (ревью WF1 09.12). */
  const modeMo = new MutationObserver((list) => {
    if (!list.some((r) => isColorMode(r.oldValue) || isColorMode(r.target.getAttribute('data-mode')))) return;
    modeDirty = true; D.loop.schedule();
  });
  D.onStart(() => { modeMo.observe(document.documentElement, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['data-mode'] }); });
  signal.addEventListener('abort', () => modeMo.disconnect());
  /* Узлы с цветовым режимом: после чужой смены data-mode — полный поиск, иначе — память qsAll. В памяти может остаться
     узел, которому claude.ai сменил режим на нецветовой (переключатель Cowork | Code), — его не трогаем (isColorMode).
     Ловушка (ревью WF1 09.12): память qsAll сбрасывает только узел, пришедший вне строк ленты (core/ns.js, feedMo); узел
     с data-mode, вставленный claude.ai ВНУТРЬ уже стоящей строки, в неё не попадёт. Поэтому строки, тронутые после
     прошлого кадра (D.feedTouched), досматриваем сами — с конца, при потоке ответа это одна последняя строка. */
  let modeN = 0;
  const colorModeEls = () => {
    if (modeDirty) { modeDirty = false; modeN = D.feedN; return [...document.querySelectorAll(COLOR_MODES)]; }
    const els = D.qsAll(COLOR_MODES);
    if (D.feedN === modeN) return els;
    const rows = D.feedRows(), add = [];
    for (let i = rows.length - 1; i >= 0; i--) if ((D.feedTouched.get(rows[i]) || 0) > modeN) add.push(...rows[i].querySelectorAll(COLOR_MODES));
    modeN = D.feedN;
    return add.length ? [...els, ...add] : els;
  };
  // У всплывающих окон бывает свой режим. Помним его на самом узле, чтобы пережить смену копии скрипта.
  function applyTheme() {
    const t = D.themes.theme();
    applyViewerLook();
    // Claude — без атрибута (0.6.87: после «По умолчанию» на <html> ничего от тем); CSS ждёт только другие темы.
    if (t === 'claude') { if (html.hasAttribute('data-eo-theme')) html.removeAttribute('data-eo-theme'); }
    else if (html.dataset.eoTheme !== t) html.dataset.eoTheme = t;
    D.themes.tunnelSync();
    for (const { id } of D.themes.AREAS) {
      const c = D.themes.areaShown(id);
      const attr = `data-eo-${id}`;
      if (c === 'default') { if (html.hasAttribute(attr)) html.removeAttribute(attr); }
      else if (html.getAttribute(attr) !== c) html.setAttribute(attr, c);
    }
    for (const old of ['data-eo-match', 'data-eo-right-dark']) if (html.hasAttribute(old)) html.removeAttribute(old); // от копии скрипта до 0.6.85
    /* (06.12.2026): режим claude.ai (data-mode) задаёт тема — Светлая светлый, девять цветных тёмный (иначе на
       светлом claude.ai у них чёрный текст по тёмному фону), Claude — родной. Исходный режим запоминаем как есть и
       возвращаем, когда выбрана Claude. Трогаем только цветовые режимы: у переключателя Cowork | Code, списка сессий и
       просмотра HTML (.eo-hv) свои data-mode — их перезапись ломала фильтры claude.ai и зацикливала hvLayout(). */
    const mode = t === 'claude' ? '' : t === 'light' ? 'light' : 'dark';
    if (mode) {
      if (!html.hasAttribute('data-eo-mode-before')) {
        html.dataset.eoModeBefore = html.getAttribute('data-mode') || '';
        modeDirty = true;
      }
      if (html.getAttribute('data-mode') !== mode) html.setAttribute('data-mode', mode);
      for (const m of colorModeEls()) {
        const v = m.getAttribute('data-mode');
        if (v === mode || !isColorMode(v)) continue;
        if (!m.hasAttribute('data-eo-mode-before')) m.dataset.eoModeBefore = v;
        m.setAttribute('data-mode', mode);
      }
    } else if (html.hasAttribute('data-eo-mode-before')) {
      // Один поиск при возврате к «Исходной», включая случай без data-mode у корня.
      for (const m of document.querySelectorAll('[data-eo-mode-before]')) {
        const before = m.dataset.eoModeBefore;
        if (m === html || isColorMode(m.getAttribute('data-mode'))) {
          if (before) m.setAttribute('data-mode', before);
          else m.removeAttribute('data-mode');
        }
        delete m.dataset.eoModeBefore;
      }
    }
    modeMo.takeRecords(); // свои записи data-mode — не чужая смена: кадр не будим
    D.glass.barColor();
  }
  Object.defineProperties(D.themes, Object.getOwnPropertyDescriptors({
    LOOK_DEFAULT, LOOK_MAX, LOOK_PRESETS, lookClean, viewerLook, setViewerLook, hasChromeStore,
    get customThemes() { return customThemes; }, saveCustomThemes,
    activeCustom, resetLook, applyTheme,
  }));
})();
