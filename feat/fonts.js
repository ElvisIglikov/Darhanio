// feat/fonts.js — шрифт и размер текста: панель и области.
// Пила (tools/pila) из content.js: «43. Папка проекта у названия чата».
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.KEYS, D.emit, D.html, D.pct, D.popIn, D.signal, D.t, core/store-2.js (D.store.lookGet, D.store.lookSet),
//   core/store.js (D.store.get, D.store.set), core/loop.js (D.loop.schedule), feat/html.js (D.hv.hvIcon),
//   kit/menu.js (D.menu.placeSub).
// Зовут: feat/themes-more.js ×6, feat/pole-menu.js ×6, feat/limits.js ×3, feat/dock-3.js ×3, feat/glass.js ×2,
//   feat/ext-api.js ×2, feat/themes-menu.js ×1, feat/header-2.js ×1, feat/header-4.js ×1.
// Отдаёт D.fonts: PANEL_FONTS, pfById, panelFontSaved, panelFont, panelSize, panelScale, pfFace, pfFaceState,
//   panelFontLoad, applyPanelLook, UI_FONTS, FONT_AREAS, fontOf, fontHere, setFont, applyFonts, panelLookItems,
//   FS_MIN, FS_MAX, FS_STEP, FS_DEFAULT, sizeOf, setSize, sizeStep, LOOK, LOOK_AREAS, lookOf, lookSet, lookStep,
//   lookText.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - два слоя. Шрифт и размер заголовка правой панели — в виде вкладки (darhanio.panel.font, .panel.size;
//     D.store.lookGet/lookSet): свой у вкладки, «Применить → Ко всем вкладкам» раздаёт. Шрифт, размер, отступ и яркость
//     по областям (r20-pole) — localStorage darhanio.font*.<область>, общие для всех вкладок; на
//     <html> — data-eo-* и --eo-*, рисует CSS.
//   - по умолчанию — шрифт чата и 20 px; старое явное «Source Serif 4, 18» сброшено один раз (метка
//     darhanio.title.def).
//   - файл шрифта — лениво и FontFace из байтов, не @font-face: стили вставлены текстом на страницу claude.ai, url()
//     ушёл бы на claude.ai, а адрес chrome-extension:// у копий разный.
//   - сменилась гарнитура — шина D.emit('fonts'): подписи, что меряют текст, перемеряются (feat/folds-paint.js).
// Камни:
//   - в стеке шрифта нужна кириллица (у anthropic-* её нет); системный шрифт, которого нет на компьютере или в нём нет
//     кириллицы, в список не попадает (fontHere).
//   - список шрифтов — внутри узла меню, а не вторым .eo-ctx в body: общие закрывалки раздела 16 берут первый .eo-ctx.
//   - размер заголовка — строго целое 12…28, иначе по умолчанию (20): старые значения прежнего шага (−2…5) не
//     прижимаем к границе — вышел бы мелкий текст.
// Проверка: юнит shrift-lenty; tools/test/zones/temy/.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  /* Шрифт и размер текста правой панели. Те же строки в меню папки — только при открытой правой панели (eo-dock).
     Шрифт — только заголовок (название и плашка папки), размер — ещё текст поля и строка модели (CSS, раздел 43б);
     шрифт чата не трогаем. Меню и список — по прототипу /work/1206/prototipy/shrifty.html (снимки shrifty-3, -5).
     Выбор — darhanio.panel.font (id) и darhanio.panel.size (px названия, 20 — ключа нет) в виде вкладки (lookGet/lookSet,
     раздел 18): свой у вкладки, «Применить → Ко всем вкладкам» раздаёт. */
  // Список шрифтов: одна запись — одна строка, сюда и добавлять. В стеке должна быть кириллица (у anthropic-* её нет).
  // css: null — шрифт чата (атрибут data-eo-pf не ставится); file — шрифт из пакета расширения (panelFontLoad).
  const PANEL_FONTS = [
    { id: 'chat', get name() { return D.t('Как в чате', 'As in chat'); }, css: null, sep: true },
    // Source Serif 4 — латиница и кириллица одним рисунком, ближе всех к «68% week». Не загрузился — вид «68% week».
    { id: 'source', name: 'Source Serif 4', css: '"Source Serif 4", var(--cds-font-voice)', file: 'fonts/SourceSerif4Variable-Roman.ttf.woff2' },
    // Два системных: файлов в пакете нет, на Mac — PT Serif / Avenir Next, на Windows и Linux — Georgia / Segoe UI и т. п.
    // Поэтому подпись — вид шрифта, а не имя, которое не везде совпадёт с рисунком.
    { id: 'serif', get name() { return D.t('С засечками', 'Serif'); }, css: '"PT Serif", Georgia, "Noto Serif", "DejaVu Serif", "Times New Roman", serif', sep: true },
    { id: 'sans', get name() { return D.t('Без засечек', 'Sans serif'); }, css: '"Avenir Next", "PT Sans", "Segoe UI", Roboto, "Noto Sans", sans-serif' },
    { id: 'mono', get name() { return D.t('Моноширинный', 'Monospace'); }, css: 'var(--cds-font-mono)' },
  ];
  /* По умолчанию (у кого ключа нет или он от старой версии, напр. «voice») — шрифт чата и 20 px. До 0.8.173 было Source Serif 4 и 18. */
  const PANEL_FONT_DEFAULT = 'chat';
  const PANEL_FONT_KEY = 'darhanio.panel.font';
  const PANEL_SIZE_KEY = 'darhanio.panel.size';
  const PANEL_SIZE_BASE = 18; // px названия при множителе 1 (CSS 10-dock: 18px × --eo-pf-scale); остальное панели — в той же доле
  const PANEL_SIZE_DEFAULT = 20; // px названия по умолчанию
  const PANEL_SIZE_MIN = 12;
  const PANEL_SIZE_MAX = 28;
  let pfPeek = null; // примерка: мышь или фокус на пункте списка, без записи — { id, m }; живёт, пока меню m на странице
  const pfById = (id) => PANEL_FONTS.find((f) => f.id === id);
  const panelFontSaved = () => pfById(D.store.lookGet(PANEL_FONT_KEY)) || pfById(PANEL_FONT_DEFAULT);
  const panelFont = () => (pfPeek?.m.isConnected && pfById(pfPeek.id)) || panelFontSaved();
  // Строго целое 12…28, иначе по умолчанию (20; до 0.8.173 — 18): старые значения (шаг −2…5 до 06.12) не прижимаем к границе — это был бы мелкий текст.
  const panelSize = () => { const v = String(D.store.lookGet(PANEL_SIZE_KEY) ?? ''); const n = +v; return /^\d+$/.test(v) && n >= PANEL_SIZE_MIN && n <= PANEL_SIZE_MAX ? n : PANEL_SIZE_DEFAULT; };
  /* Старое «по умолчанию», выбранное явно (Source Serif 4, 18), — один раз на новое: человек просил сброс у всех, у кого
     стоит прежнее по умолчанию. Метка darhanio.title.def — чтобы выбор, сделанный после, не сбрасывать. */
  if (D.store.get('darhanio.title.def') !== '2') {
    if (D.store.lookGet(PANEL_FONT_KEY) === 'source') D.store.lookSet(PANEL_FONT_KEY, null);
    if (String(D.store.lookGet(PANEL_SIZE_KEY) ?? '') === '18') D.store.lookSet(PANEL_SIZE_KEY, null);
    D.store.set('darhanio.title.def', '2');
  }
  // Шаг размера: d = −1 / +1, 0 — вернуть 20; в границах 12…28. Общий у меню папки и меню поля ввода (feat/pole-menu.js).
  function panelSizeStep(d) {
    const s = d ? Math.max(PANEL_SIZE_MIN, Math.min(PANEL_SIZE_MAX, panelSize() + d)) : PANEL_SIZE_DEFAULT;
    D.store.lookSet(PANEL_SIZE_KEY, s === PANEL_SIZE_DEFAULT ? null : String(s));
    return s;
  }
  const panelScale = () => Math.round((panelSize() / PANEL_SIZE_BASE) * 10000) / 10000;
  // Файл шрифта — один раз, лениво (выбран или открыто меню). Не @font-face в content.css: стили вставлены текстом на
  // страницу claude.ai, относительный url() ушёл бы на claude.ai, а адрес chrome-extension:// у копий разный. FontFace из
  // готовых байтов по сети не ходит. Состояние: '' — не грузили, 'loading', 'ready', 'failed'.
  let pfFace = null;
  let pfFaceState = '';
  function panelFontLoad() {
    if (pfFaceState) return;
    pfFaceState = 'loading';
    (async () => {
      try {
        const res = await fetch(chrome.runtime.getURL(pfById('source').file));
        if (!res.ok) throw new Error(String(res.status));
        const buf = await res.arrayBuffer();
        if (signal.aborted) return;
        // Насыщенность и оптический размер — из файла (оси wght 200–900, opsz 8–60); 103.7 % — рост букв как у шрифта чата.
        const face = new FontFace('Source Serif 4', buf, { weight: '200 900', style: 'normal', sizeAdjust: '103.7%' });
        await face.load();
        if (signal.aborted) return;
        document.fonts.add(face);
        pfFace = face;
        pfFaceState = 'ready';
        D.emit('fonts'); // загруженная гарнитура в наборе — loadingdone не гарантирован
      } catch { pfFaceState = 'failed'; } // getURL бросает, если расширение перезагружено; вид — запасной стек
      document.querySelector('.eo-folder-ctx')?.eoRefresh?.();
      D.loop.schedule(); // буквы сменились — строку модели перемерить (fitSig берёт состояние)
    })();
  }
  function applyPanelLook() {
    const f = panelFont();
    if (f.file) panelFontLoad();
    if (!f.css) { if (html.hasAttribute('data-eo-pf')) { html.removeAttribute('data-eo-pf'); html.style.removeProperty('--eo-pf'); } }
    else if (html.dataset.eoPf !== f.id || html.style.getPropertyValue('--eo-pf') !== f.css) { html.dataset.eoPf = f.id; html.style.setProperty('--eo-pf', f.css); }
    const k = panelScale();
    const v = k === 1 ? '' : String(k);
    if (html.style.getPropertyValue('--eo-pf-scale') !== v) { if (v) html.style.setProperty('--eo-pf-scale', v); else html.style.removeProperty('--eo-pf-scale'); }
  }
  /* Шрифты: меню тем → «Шрифты ›» →
     область → список. Выбор — localStorage darhanio.font.<область> (id из UI_FONTS; нет ключа — «По умолчанию»), общий
     для всех вкладок и чатов, как шрифт шапки; на <html> — data-eo-font-<область> и --eo-font-<область>, CSS —
     content.css, раздел 64. Область сильнее общего шрифта: она глубже в дереве. Системный шрифт, которого нет на этом
     компьютере (или в нём нет кириллицы), в список не попадает (fontHere). Код, иконки и шрифт шапки не трогаем. */
  const UI_FONTS = [
    { id: 'system', get name() { return D.t('Системный', 'System'); }, css: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
    { id: 'helvetica', name: 'Helvetica Neue', css: '"Helvetica Neue", Helvetica, Arial, sans-serif', local: 'Helvetica Neue' },
    { id: 'avenir', name: 'Avenir Next', css: '"Avenir Next", "Segoe UI", sans-serif', local: 'Avenir Next' },
    { id: 'ptsans', name: 'PT Sans', css: '"PT Sans", "Segoe UI", sans-serif', local: 'PT Sans' },
    { id: 'verdana', name: 'Verdana', css: 'Verdana, "DejaVu Sans", sans-serif', local: 'Verdana' },
    { id: 'source', name: 'Source Serif 4', css: '"Source Serif 4", Georgia, serif', file: true, sep: true }, // из пакета (раздел 43)
    { id: 'ptserif', name: 'PT Serif', css: '"PT Serif", Georgia, serif', local: 'PT Serif' },
    { id: 'georgia', name: 'Georgia', css: 'Georgia, "Times New Roman", serif', local: 'Georgia' },
    { id: 'mono', get name() { return D.t('Моноширинный', 'Monospace'); }, css: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace', sep: true },
  ];
  const FONT_AREAS = [
    { id: 'ui', get name() { return D.t('Весь интерфейс', 'Whole interface'); } },
    { id: 'left', get name() { return D.t('Левая панель', 'Left panel'); } },
    { id: 'chat', get name() { return D.t('Лента чата', 'Chat feed'); } },
    { id: 'input', get name() { return D.t('Поле ввода', 'Input box'); } },
  ];
  const fontKey = (area) => `darhanio.font.${area}`;
  const fontOf = (area) => { let id = null; try { id = localStorage.getItem(fontKey(area)); } catch {} return UI_FONTS.find((f) => f.id === id) || null; };
  // Есть ли системный шрифт с кириллицей: строка кириллицы им и запасным шрифтом — разной ширины. Ответ помним.
  const fontHereMemo = new Map();
  function fontHere(f) {
    if (!f.local) return true;
    if (!fontHereMemo.has(f.id)) {
      let ok = true;
      try {
        const c = document.createElement('canvas').getContext('2d');
        const w = (fam) => { c.font = `32px ${fam}`; return c.measureText('Съешь же ещё мягких булок').width; };
        ok = ['monospace', 'serif'].some((fb) => Math.abs(w(`"${f.local}", ${fb}`) - w(fb)) > 0.5);
      } catch {}
      fontHereMemo.set(f.id, ok);
    }
    return fontHereMemo.get(f.id);
  }
  function setFont(area, id) {
    try { if (id) localStorage.setItem(fontKey(area), id); else localStorage.removeItem(fontKey(area)); } catch {}
    applyFonts();
    D.loop.schedule(); // буквы сменились — строку модели и шапку перемерить
  }
  /* Размер шрифта по областям: «Дополнительно → Шрифты» — под областями ползунки «Размер шрифта»;
     поле ввода — ещё «Размер − 100 % +» в меню поля (feat/pole-menu.js), та же настройка. Выбор — darhanio.fontsize.<область>
     (проценты от обычного, шаг 5, 70…150; 100 — ключа нет), общий для всех вкладок, как шрифт области. На <html> —
     data-eo-fs-<область> и --eo-fs-<область> (доля: 1.1), CSS — css/61-themes.css. */
  D.KEYS.add('temy', { 'darhanio.fontsize.': { where: 'local' } });
  const FS_MIN = 70;
  const FS_MAX = 150;
  const FS_STEP = 5;
  const FS_DEFAULT = 100;
  const sizeKey = (area) => `darhanio.fontsize.${area}`;
  const sizeOf = (area) => { const v = String(D.store.get(sizeKey(area)) ?? ''); const n = +v; return /^\d+$/.test(v) && n >= FS_MIN && n <= FS_MAX ? n : FS_DEFAULT; };
  function setSize(area, pct) {
    const n = Math.max(FS_MIN, Math.min(FS_MAX, Math.round(pct / FS_STEP) * FS_STEP));
    D.store.set(sizeKey(area), n === FS_DEFAULT ? null : String(n));
    applyFonts();
    D.loop.schedule(); // буквы сменились — строку модели и шапку перемерить
    return n;
  }
  // Шаг: d = −1 / +1 (по 5 %), 0 — вернуть 100 %.
  const sizeStep = (area, d) => setSize(area, d ? sizeOf(area) + d * FS_STEP : FS_DEFAULT);
  /* Отступ и яркость текста (r20-pole, ~). Только у ленты и поля ввода (LOOK_AREAS), раскладка у обеих одна: «Размер»,
     «Отступ», «Яркость». Отступ поля — от краёв поля, px (0…32, шаг 4; 0 — как было); отступ ленты — межстрочный, % от
     обычного (100…180, шаг 10): поля колонки ленты — не тут, feat/uizoom-2.js. Яркость — непрозрачность текста, %
     (40…100, шаг 10 у ленты, 1 у поля; 100 — как было). Ключи darhanio.fontpad.<область> и
     darhanio.fontbright.<область> (нет ключа — по умолчанию), общие для всех вкладок, как размер; на <html> —
     data-eo-fpad-<область> / --eo-fpad-<область> и data-eo-fbr-… / --eo-fbr-…, CSS — css/61-themes.css. */
  D.KEYS.add('temy', { 'darhanio.fontpad.': { where: 'local' }, 'darhanio.fontbright.': { where: 'local' } });
  const LOOK_AREAS = ['chat', 'input'];
  const LOOK_KEY = { pad: 'darhanio.fontpad.', bright: 'darhanio.fontbright.' };
  const LOOK_ATTR = { pad: 'fpad', bright: 'fbr' };
  // hint — подсказка строки (1–3 слова): что именно двигает ступень.
  //
  // у подписей --eo-dim = 55 % основного цвета. Шаг 1 даёт и 55 %, и поправку на разницу фонов поля и панели.
  const bright = (step) => ({ min: 40, max: 100, step, def: 100, get hint() { return D.t('Яркость текста', 'Text brightness'); } });
  const LOOK = {
    pad: {
      chat: { min: 100, max: 180, step: 10, def: 100, get hint() { return D.t('Между строками', 'Line spacing'); } },
      input: { min: 0, max: 32, step: 4, def: 0, px: true, get hint() { return D.t('От краёв поля', 'From box edges'); } },
    },
    bright: { chat: bright(10), input: bright(1) },
  };
  const lookOf = (kind, area) => {
    const s = LOOK[kind][area];
    const v = String(D.store.get(LOOK_KEY[kind] + area) ?? ''); const n = +v;
    return /^\d+$/.test(v) && n >= s.min && n <= s.max ? n : s.def;
  };
  function lookSet(kind, area, val) {
    const s = LOOK[kind][area];
    const n = Math.max(s.min, Math.min(s.max, s.min + Math.round((val - s.min) / s.step) * s.step));
    D.store.set(LOOK_KEY[kind] + area, n === s.def ? null : String(n));
    applyFonts();
    D.loop.schedule(); // строки сменили высоту — шапку и колонки перемерить
    return n;
  }
  // («в общем поиграться.»): у яркости поля ползунок точный до 1 %, кнопки идут до соседней
  // отметки через 5 % (с 51 % — на 50 или 55 %). Щелчок по числу (d = 0) — сброс.
  function lookStep(kind, area, d) {
    const s = LOOK[kind][area];
    if (!d) return lookSet(kind, area, s.def);
    const n = lookOf(kind, area);
    if (kind === 'bright' && area === 'input') {
      const next = d < 0 ? Math.ceil(n / 5) - 1 : Math.floor(n / 5) + 1;
      return lookSet(kind, area, next * 5);
    }
    return lookSet(kind, area, n + d * s.step);
  }
  const lookText = (kind, area, n) => (LOOK[kind][area].px ? `${n}${D.t(' пкс', ' px')}` : D.pct(n));
  // Шрифт или размер ленты (или всего интерфейса) сменился, своя гарнитура догрузилась — событие fonts: свои замеры по
  // шрифту ленты (плашки свёрток, feat/folds-paint.js) перемеряют; поле ввода и левая — мимо (Astra plashka-stroka12, важно 1, 3).
  const fontSig = () => ['ui', 'chat'].map((id) => `${html.getAttribute(`data-eo-font-${id}`)}|${html.getAttribute(`data-eo-fs-${id}`)}`).join();
  function applyFonts() {
    const sig0 = fontSig();
    for (const { id } of FONT_AREAS) {
      const n = sizeOf(id);
      const sa = `data-eo-fs-${id}`;
      const sv = `--eo-fs-${id}`;
      if (n === FS_DEFAULT) { if (html.hasAttribute(sa)) { html.removeAttribute(sa); html.style.removeProperty(sv); } }
      else if (html.getAttribute(sa) !== String(n)) { html.setAttribute(sa, String(n)); html.style.setProperty(sv, String(n / 100)); }
      const f = fontOf(id);
      const attr = `data-eo-font-${id}`;
      const v = `--eo-font-${id}`;
      if (!f) { if (html.hasAttribute(attr)) { html.removeAttribute(attr); html.style.removeProperty(v); } continue; }
      if (f.file) panelFontLoad();
      if (html.getAttribute(attr) !== f.id || html.style.getPropertyValue(v) !== f.css) { html.setAttribute(attr, f.id); html.style.setProperty(v, f.css); }
    }
    if (fontSig() !== sig0) D.emit('fonts');
    for (const kind of ['pad', 'bright']) {
      for (const id of LOOK_AREAS) {
        const s = LOOK[kind][id], n = lookOf(kind, id);
        const a = `data-eo-${LOOK_ATTR[kind]}-${id}`;
        const v = `--eo-${LOOK_ATTR[kind]}-${id}`;
        if (n === s.def) { if (html.hasAttribute(a)) { html.removeAttribute(a); html.style.removeProperty(v); } }
        else if (html.getAttribute(a) !== String(n)) { html.setAttribute(a, String(n)); html.style.setProperty(v, s.px ? `${n}px` : String(n / 100)); }
      }
    }
  }
  addEventListener('storage', (e) => { if (e.key === null || /^darhanio\.font(size|pad|bright)?\./.test(e.key || '')) { applyFonts(); D.loop.schedule(); } }, { signal }); // выбор в другой вкладке
  // Дописывает в меню m строки «Шрифт ›» (список шрифтов — сбоку) и «Размер − 18 +». Щелчки по ним меню не закрывают.
  function panelLookItems(m) {
    if (!html.classList.contains('eo-dock')) return;
    panelFontLoad(); // имя «Source Serif 4» в меню рисуется самим шрифтом
    const mark = () => { const s = D.hv.hvIcon('check', 16); s.classList.add('eo-ctx-mark'); return s; };
    const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
    // Строка «Шрифт»: значок, слово, справа — имя выбранного его же шрифтом и «›».
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'eo-ctx-item eo-pf-row';
    row.setAttribute('role', 'menuitem');
    row.setAttribute('aria-haspopup', 'true');
    row.setAttribute('aria-expanded', 'false');
    const val = document.createElement('span');
    val.className = 'eo-ctx-val';
    const go = D.hv.hvIcon('right', 14);
    go.classList.add('eo-ctx-go');
    const word = (t) => { const s = document.createElement('span'); s.textContent = t; return s; };
    row.append(mark(), D.hv.hvIcon('fontA', 16), word(D.t('Шрифт названия', 'Name font')), val, go); // ясно, чей шрифт
    row.title = D.t('Шрифт названия чата', 'Chat name font');
    m.append(row);
    // Строка «Размер»: − число + (число — px названия; щелчок по числу — вернуть 20).
    const size = document.createElement('div');
    size.className = 'eo-ctx-item eo-pf-size';
    size.setAttribute('role', 'group');
    size.setAttribute('aria-label', D.t('Размер названия', 'Name size'));
    const step = document.createElement('span');
    step.className = 'eo-pf-step';
    const sizes = {};
    for (const [id, aria, title, d] of [['minus', D.t('Мельче', 'Smaller'), D.t('Мельче', 'Smaller'), -1], ['num', '', D.t(`Вернуть ${PANEL_SIZE_DEFAULT}`, `Reset to ${PANEL_SIZE_DEFAULT}`), 0], ['plus', D.t('Крупнее', 'Larger'), D.t('Крупнее', 'Larger'), 1]]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      b.setAttribute('aria-label', aria);
      b.title = title;
      if (d) b.append(D.hv.hvIcon(d < 0 ? 'minus' : 'plusS', 12)); else b.className = 'eo-pf-num';
      b.addEventListener('click', (e) => {
        stop(e);
        if (b.getAttribute('aria-disabled') === 'true') return;
        panelSizeStep(d);
        done();
      });
      sizes[id] = b;
      step.append(b);
    }
    size.append(mark(), D.hv.hvIcon('sizeA', 16), word(D.t('Размер названия', 'Name size')), step);
    size.title = D.t('Размер названия', 'Name size');
    m.append(size);
    // Список шрифтов — внутри узла меню (не второй .eo-ctx в body: общие закрывалки раздела 16 берут первый .eo-ctx).
    const sub = document.createElement('div');
    sub.className = 'eo-pf-sub';
    sub.setAttribute('role', 'menu');
    sub.setAttribute('aria-label', D.t('Шрифт названия', 'Name font'));
    sub.hidden = true;
    const head = document.createElement('div');
    head.className = 'eo-ctx-head';
    head.textContent = D.t('Шрифт названия', 'Name font');
    sub.append(head);
    const fonts = [];
    for (const f of PANEL_FONTS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eo-ctx-item';
      b.setAttribute('role', 'menuitemradio');
      b.dataset.eoPfId = f.id;
      const name = document.createElement('span');
      name.className = 'eo-pf-name';
      name.textContent = f.name;
      name.style.fontFamily = f.css || 'var(--cds-font-sans)'; // подпись — самим шрифтом
      b.append(mark(), name);
      b.addEventListener('click', (e) => { stop(e); D.store.lookSet(PANEL_FONT_KEY, f.id === PANEL_FONT_DEFAULT ? null : f.id); pfPeek = null; done(); });
      fonts.push(b);
      sub.append(b);
      if (f.sep) { const d = document.createElement('div'); d.className = 'eo-ctx-sep'; sub.append(d); }
    }
    m.append(sub);
    const refresh = () => {
      const saved = panelFontSaved();
      val.textContent = saved.name;
      val.style.fontFamily = saved.css || 'var(--cds-font-sans)';
      for (const b of fonts) {
        b.setAttribute('aria-checked', String(b.dataset.eoPfId === saved.id));
        const lost = !!pfById(b.dataset.eoPfId).file && pfFaceState === 'failed';
        b.classList.toggle('eo-pf-lost', lost);
        if (lost) b.title = D.t('Шрифт не загрузился', 'Font failed to load'); else b.removeAttribute('title');
      }
      const s = panelSize();
      sizes.num.textContent = String(s);
      sizes.num.setAttribute('aria-label', D.t(`Размер ${s} — вернуть ${PANEL_SIZE_DEFAULT}`, `Size ${s}: reset to ${PANEL_SIZE_DEFAULT}`));
      sizes.minus.setAttribute('aria-disabled', String(s <= PANEL_SIZE_MIN));
      sizes.plus.setAttribute('aria-disabled', String(s >= PANEL_SIZE_MAX));
    };
    // Применить сразу (не ждать кадра), а меню переставить под шапку после раскладки (schedule → update в том же кадре
    // раньше нашего requestAnimationFrame). На примерке не переставляем: меню уехало бы из-под мыши, а мышь попала бы
    // на соседний шрифт — и так по кругу.
    function done(peek) {
      applyPanelLook();
      refresh();
      D.loop.schedule();
      if (!peek) requestAnimationFrame(() => { if (m.isConnected) m.eoReseat?.(); });
    }
    const peekSet = (id) => {
      const was = pfPeek?.m === m ? pfPeek.id : null;
      if (id === was) return;
      pfPeek = id ? { id, m } : null;
      done(!!id);
    };
    const subOpen = () => !sub.hidden;
    // Справа от меню на уровне строки «Шрифт», как подменю kit/menu.js; справа не помещается — слева:
    // посадка — общая D.menu.placeSub (0.8.453: рядом с родителем, в пределах окна).
    m.eoPlaceSub = () => D.menu.placeSub(m, row, sub);
    m.eoSubSide = () => (sub.classList.contains('eo-pf-sub-right') ? 'right' : 'left');
    const openSub = (focus) => {
      if (sub.hidden) {
        sub.hidden = false;
        row.setAttribute('aria-expanded', 'true');
        row.classList.add('eo-open');
        m.eoPlaceSub();
        D.popIn(sub, 'sub', m.eoSubSide() === 'left' ? 1 : -1);
      }
      if (focus) (sub.querySelector('[aria-checked="true"]') || fonts[0]).focus({ preventScroll: !sub.hasAttribute('data-eo-scroll') });
    };
    const closeSub = () => {
      if (sub.hidden) return;
      sub.hidden = true;
      row.setAttribute('aria-expanded', 'false');
      row.classList.remove('eo-open');
      if (sub.contains(document.activeElement)) row.focus({ preventScroll: true });
      peekSet(null);
    };
    row.addEventListener('mouseenter', () => openSub(false));
    row.addEventListener('click', (e) => { stop(e); if (subOpen() && e.detail) closeSub(); else openSub(!e.detail); }); // e.detail 0 — Enter/пробел
    const other = (e) => { // наведение или фокус с клавиатуры на другую строку меню закрывает список
      const it = e.target.closest?.('.eo-ctx-item');
      if (it && it !== row && !sub.contains(it)) closeSub();
    };
    m.addEventListener('mouseover', other);
    m.addEventListener('focusin', other);
    sub.addEventListener('mouseover', (e) => { const b = e.target.closest?.('[data-eo-pf-id]'); peekSet(b ? b.dataset.eoPfId : null); });
    sub.addEventListener('mouseleave', () => peekSet(null));
    sub.addEventListener('focusin', (e) => { const b = e.target.closest?.('[data-eo-pf-id]'); if (b) peekSet(b.dataset.eoPfId); });
    // Esc (общий обработчик раздела 16): открыт список — закрыть только его.
    const escOthers = m.eoEsc; // «Папка проекта» и «Название чата» уже поставили свой Esc
    m.eoEsc = () => { if (!subOpen()) return escOthers?.() || false; closeSub(); return true; };
    m.eoSub = { open: openSub, close: closeSub, isOpen: subOpen, row, sub };
    m.eoRefresh = refresh;
    refresh();
  }
  D.fonts = {
    PANEL_FONTS, pfById, panelFontSaved, panelFont, panelSize, panelScale, get pfFace() { return pfFace; },
    get pfFaceState() { return pfFaceState; }, panelFontLoad, applyPanelLook, UI_FONTS, FONT_AREAS, fontOf, fontHere,
    setFont, applyFonts, panelLookItems, FS_MIN, FS_MAX, FS_STEP, FS_DEFAULT, sizeOf, setSize, sizeStep,
    LOOK, LOOK_AREAS, lookOf, lookSet, lookStep, lookText,
  };
})();
