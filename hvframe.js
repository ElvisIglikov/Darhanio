// hvframe.js — свой вид и связь листа HTML в просмотре: полосы прокрутки, ссылки, масштаб, Esc, колонки, превью.
// Подробно: HTML-файл в просмотре рядом с чатом (content.js, раздел 42 → viewer.html → рамка file://). Работает только
// в рамке, чей родитель — наша viewer.html; открытый отдельной вкладкой файл не трогаем.
// • Ссылки на сайты — новой вкладкой.
// • Полосы прокрутки — тонкие, как у ленты claude.ai.
// • Масштаб — рамкой в viewer.js (scale); сюда {darhanio:'hv-zoom', z: 1, outer} — толщина полосы.
// • Сайт в рамке — то же; привет 'hv-hi' (нет его — сайт не дал показать себя, viewer.js откроет вкладкой);
//   печать — {darhanio:'hv-print'}.
// •: не системная thin, а та же, что в ленте claude.ai (content.css,
//   раздел 27): 8 px, бегунок 4 px со скруглением, без дорожки; у всех прокруток файла, видна, пока крутишь.
// • превью в ленте и у плиток: {darhanio:'hv-scroll', dx, dy} — прокрутить, не открывая (колесо над превью).
// • колонки: {darhanio:'hv-cols', n} — n > 1: файл колонками высотой в окно, листается колесом вбок по колонке.
// Опоры: — (D.* нет: рамка файла, не claude.ai); родитель — наша viewer.html (origin расширения, проверка
//   location.ancestorOrigins), команды — сообщениями.
// Зовут: Chrome по манифесту — во всех рамках (all_frames, document_start; file://, http, https), работает только
//   под viewer.html; viewer.js шлёт 'hv-zoom', 'hv-print', 'hv-pv', 'hv-scroll', 'hv-cols'.
// Отдаёт: viewer.js — 'hv-hi' (рамка жива: сайт дал показать себя), 'hv-bg' (фон листа), 'hv-key' (⌘+ / ⌘− / ⌘0),
//   'hv-esc', 'hv-down' (ленту чата на дно), 'hv-blank' (белая страница), 'hv-fit' (колонки).
// Почему так:
//   - вид полос, ссылки новой вкладкой, Esc и масштаб листа — изнутри рамки: страница claude.ai в рамку file://
//     не достаёт, viewer.js слышит только сообщения.
//   - размер полосы — отдельным стилем без !important, раньше авторских (document_start): спрятанная автором полоса
//     (scrollbar-width: none, ряды чипов) остаётся спрятанной.
// Камни:
//   - открытый отдельной вкладкой файл и чужие рамки не трогаем: выходим, если рамка верхняя или родитель не наша
//     viewer.html.
//   - пока задан scrollbar-color, Chrome не берёт ::-webkit-scrollbar: его сбрасываем, thin снимаем кодом (unthin).
//   - Esc с фокусом в самом файле viewer.js не слышит — передаём 'hv-esc' (только если файл его не погасил).
// Проверка: юнит html-plavayushchee (цепочка hv-bg); tools/test/zones/html/ (просмотр HTML рядом с чатом).
(() => {
  if (window.top === window) return;
  let ext = '';
  try { ext = new URL(chrome.runtime.getURL('')).origin; } catch { return; }
  if (location.ancestorOrigins?.[0] !== ext) return;
  const st = document.createElement('style');
  /* Серый, а не currentColor, как в чате: цвет текста чужого файла непредсказуем, серый виден на светлом и тёмном. */
  /* scrollbar-width и размер ::-webkit-scrollbar не перебиваем — спрятанная автором полоса (scrollbar-width:none,
     width:0 / display:none — ряды чипов, карусели) остаётся спрятанной. Поэтому размер — отдельным стилем stW без
     !important: он встаёт на document_start раньше авторских и не переставляется (равная специфичность — побеждает автор).
     scrollbar-color сбрасываем: пока он задан, Chrome не берёт ::-webkit-scrollbar. thin (с ним Chrome рисует родную
     полосу 11 px с дорожкой) снимаем кодом ниже (unthin) и правилом на атрибут style="" и метку data-darhanio-sb. */
  const stW = document.createElement('style');
  stW.textContent = '::-webkit-scrollbar { width: 8px; height: 8px; }';
  (document.head || document.documentElement).append(stW);
  st.textContent = `*, *::before, *::after { scrollbar-color: auto !important; }
[style*="scrollbar-width:thin" i], [style*="scrollbar-width: thin" i], [data-darhanio-sb] { scrollbar-width: auto !important; }
@property --eo-sb { syntax: "<number>"; inherits: true; initial-value: 0; }
@keyframes eo-sb-out { from { --eo-sb: 1; } to { --eo-sb: 0; } }
::-webkit-scrollbar { background: transparent !important; }
::-webkit-scrollbar-track, ::-webkit-scrollbar-corner { background: transparent !important; }
::-webkit-scrollbar-thumb { background: rgba(128, 128, 128, calc(var(--eo-sb, 0) * 0.45)) padding-box !important;
  border: 2px solid transparent !important; border-radius: 8px !important; }
::-webkit-scrollbar-thumb:hover, ::-webkit-scrollbar-thumb:active { background-color: rgba(128, 128, 128, 0.7) !important; }
::-webkit-scrollbar-button { display: none !important; width: 0 !important; height: 0 !important; }
[data-eo-scrolled] { animation: eo-sb-out 0.6s ease-out 0.1s both !important; }
[data-eo-scrolling] { --eo-sb: 1; animation: none !important; }`;
  /* Под корневой полосой рамки фон страницы не рисуется: прозрачная дорожка показывала белый фон просмотра и окна
     (content.css .eo-hvw-body) — у тёмного файла белая кайма 8 px справа и снизу (круг 3). Корневой полосе — фон
     файла: html, нет его — body (так его и рисует браузер на холсте). Стиль полосы окна Chrome берёт у body
     (html::-webkit-scrollbar на неё не действует — проверено на Chromium), поэтому оба. */
  const bgSt = document.createElement('style');
  const rootBg = () => {
    const clear = (c) => !c || c === 'transparent' || /^rgba\(.*,\s*0\)$/.test(c);
    let c = getComputedStyle(document.documentElement).backgroundColor;
    if (clear(c) && document.body) c = getComputedStyle(document.body).backgroundColor;
    // Нет фона ни у html, ни у body — холст листа: Canvas его схемы (белый у светлого), иначе сквозь дорожку видна панель (круг 5).
    bgSt.textContent = `:is(html, body)::-webkit-scrollbar, :is(html, body)::-webkit-scrollbar-corner { background: ${clear(c) ? 'Canvas' : c} !important; }`;
    /* фон файла — просмотру (viewer.js) и окну: подложка рамки его цвета, при резком растягивании нет белой
       полосы. Нет фона — пусто: подложка белая, как холст. */
    const bg = clear(c) ? '' : c;
    if (bg !== bgSent) { bgSent = bg; parent.postMessage({ darhanio: 'hv-bg', bg }, ext); } // родитель — наша viewer.html (проверено выше)
  };
  let bgSent = null;
  const put = () => { (document.head || document.documentElement).append(st, bgSt); rootBg(); };
  put();
  // Свой CSS файла идёт после нас — встаём последними, когда страница разобрана.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', put, { once: true });
  addEventListener('load', rootBg, { once: true });
  /* превью
     в ленте и у плиток (viewer.js, p=1, отвечает на привет 'hv-pv') показывает саму страницу, без её окна поверх: лист выбора
     сам открывает страничный просмотр (#gal) — тёмная подложка во всё окно с ✕, а в невидимой ещё рамке — «0 из 0».
     Прячем слой, если он fixed, накрывает окно (≥ 90 %) и это окно (dialog, role=dialog, aria-modal) или затемнение
     (полупрозрачный фон). Большой просмотр и плавающее окно — файл как есть. */
  let pvOn = false;
  const pvStart = () => {
    if (pvOn) return;
    pvOn = true;
    const pvSt = document.createElement('style');
    pvSt.textContent = '[data-darhanio-pv-off] { display: none !important; }';
    (document.head || document.documentElement).append(pvSt);
    const scrim = (c) => { const a = (c.match(/^rgba?\(([^)]*)\)/)?.[1] || '').split(/[\s,/]+/).filter(Boolean)[3]; return a !== undefined && parseFloat(a) > 0 && parseFloat(a) < 1; };
    let pvT = 0;
    const pvSweep = () => {
      pvT = 0;
      const b = document.body;
      if (!b) return;
      for (const e of new Set([...b.children, ...b.querySelectorAll('dialog, [role="dialog"], [aria-modal="true"]')])) {
        if (e.hasAttribute('data-darhanio-pv-off')) continue;
        const cs = getComputedStyle(e);
        if (cs.position !== 'fixed' || cs.display === 'none') continue;
        const r = e.getBoundingClientRect();
        if (r.width < innerWidth * 0.9 || r.height < innerHeight * 0.9) continue;
        if (e.matches('dialog, [role="dialog"], [aria-modal="true"]') || scrim(cs.backgroundColor)) e.setAttribute('data-darhanio-pv-off', '');
      }
    };
    const pvSoon = () => { if (!pvT) pvT = setTimeout(pvSweep, 30); };
    new MutationObserver(pvSoon).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'open', 'class', 'style'] });
    addEventListener('DOMContentLoaded', pvSweep, { once: true });
    addEventListener('load', pvSweep, { once: true });
    addEventListener('resize', pvSoon);
    pvSweep();
  };
  // thin → auto в правилах листа (none не трогаем). Таблицу стилей не прочесть (подключённый .css у file:// — cssRules
  // бросает SecurityError) — thin ищем по вычисленному стилю и метим элемент data-darhanio-sb (правило выше).
  const unthin = (rules) => { for (const r of rules) { if (r.style?.scrollbarWidth === 'thin') r.style.scrollbarWidth = 'auto'; if (r.cssRules?.length) unthin(r.cssRules); } };
  const sweep = () => {
    let shut = false;
    for (const s of document.styleSheets) { try { unthin(s.cssRules); } catch { shut = true; } }
    if (shut) for (const e of document.querySelectorAll('*')) if (getComputedStyle(e).scrollbarWidth === 'thin') e.setAttribute('data-darhanio-sb', '');
  };
  addEventListener('DOMContentLoaded', sweep, { once: true });
  addEventListener('load', sweep, { once: true });
  // Бегунок горит, пока крутишь, потом гаснет (как в ленте, content.js раздел 14): атрибут на прокручиваемом узле.
  const sbT = new Map();
  addEventListener('scroll', (e) => {
    const el = e.target === document ? document.documentElement : e.target;
    if (!(el instanceof Element)) return;
    el.setAttribute('data-eo-scrolling', '');
    el.setAttribute('data-eo-scrolled', '');
    clearTimeout(sbT.get(el));
    sbT.set(el, setTimeout(() => { sbT.delete(el); el.removeAttribute('data-eo-scrolling'); }, 700));
  }, { capture: true, passive: true });
  addEventListener('click', (e) => {
    const a = e.button === 0 && e.target.closest?.('a[href]');
    if (!a || !/^https?:$/.test(a.protocol)) return;
    e.preventDefault();
    e.stopPropagation();
    window.open(a.href, '_blank', 'noopener');
  }, true);
  /* у claude.ai в Permissions-Policy fullscreen=self —
     рамке просмотра (панель, окно) «Во весь экран» не передать, а без него Chrome не играет видео щелчком по кадру, только
     маленькой ▶ внизу. Щелчок по кадру видео с controls — play/pause сами. Полоса controls внизу (кнопки, ползунок) — её;
     сменил состояние кто-то сам (controls, скрипт листа) — не трогаем. Вкладка и второй экран: fullscreen есть — Chrome сам.
     Состояние до щелчка — в захвате на окне, раньше обработчиков листа (onclick="this.paused ? …" не отменяем); решаем на
     всплытии, сверяем через кадр — лист, переключивший видео обещанием или rAF, тоже успевает. Только щелчок мышью или
     касанием человека: video.click() скрипта и клавиатура (detail 0) — нет. Тот же код — в copy.js (копия файла из чата). */
  const VID_BAR = 72; // px снизу: родная полоса controls
  let vidWas = null;
  addEventListener('click', (e) => { vidWas = e.target instanceof HTMLVideoElement ? e.target.paused : null; }, true);
  addEventListener('click', (e) => {
    const v = e.target;
    const was = vidWas;
    vidWas = null;
    if (was === null || document.fullscreenEnabled || !e.isTrusted || !e.detail || e.button !== 0 || e.defaultPrevented) return;
    if (!(v instanceof HTMLVideoElement) || !v.controls || e.offsetY > v.clientHeight - VID_BAR) return;
    requestAnimationFrame(() => setTimeout(() => { if (v.paused === was) { if (was) v.play().catch(() => {}); else v.pause(); } }));
  });
  // ⌘+ / ⌘− / ⌘0 с фокусом в листе — масштаб листа, а не всей вкладки: панели через viewer.js, считает content.js (uiZoomAsk).
  addEventListener('keydown', (e) => {
    const z = (e.metaKey || e.ctrlKey) && !e.altKey && ({ Equal: 1, NumpadAdd: 1, Minus: -1, NumpadSubtract: -1, Digit0: 'reset', Numpad0: 'reset' })[e.code];
    if (!z) return;
    e.preventDefault();
    try { parent.postMessage({ darhanio: 'hv-key', z }, ext); } catch {}
  }, true);
  try { parent.postMessage({ darhanio: 'hv-hi' }, ext); } catch {}
  /* Белая страница: у файла 1207 в <head> не был
     закрыт <script> — весь текст страницы попал в скрипт, Chrome и отдельной вкладкой показывал белое. Через 1,5 с после
     загрузки на странице нет ни видимого текста, ни картинок — говорим просмотру (viewer.js пишет причину вместо белого):
     broken — в скрипте лежит разметка страницы (</head>, <body>, закрывающие теги блоков). Файл (file://) и сайт, ответивший
     ошибкой (r23-ssylki: короткая ссылка с 404 и пустым ответом — просмотр был просто белым, «не открывается ссылка»): status. */
  const httpStatus = () => { try { return performance.getEntriesByType('navigation')[0]?.responseStatus || 0; } catch { return 0; } };
  if (location.protocol === 'file:' || /^https?:$/.test(location.protocol)) addEventListener('load', () => setTimeout(() => {
    const status = location.protocol === 'file:' ? 0 : httpStatus();
    if (location.protocol !== 'file:' && status < 400) return; // пустой сайт без ошибки — его скрипты, может, ещё рисуют
    const b = document.body;
    const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4; };
    if (b && (b.innerText.trim() || [...b.querySelectorAll('img, svg, canvas, video, iframe, object, embed, input, button, textarea, select')].some(seen))) return;
    const broken = [...document.scripts].some((s) => /<\/head\s*>|<body[\s>]|<\/(?:div|p|h[1-6]|figure|section|table)>/i.test(s.text));
    try { parent.postMessage({ darhanio: 'hv-blank', broken: !status && broken, status }, ext); } catch {}
  }, 1500), { once: true });
  /* Esc, когда фокус в самом файле (нажали внутрь окна или панели): viewer.js его не слышит — передаём ему 'hv-esc',
     он скажет 'esc' (плавающее окно закроется, панель — как по своему Esc). Файл сам занял Esc (preventDefault) — не трогаем. */
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.defaultPrevented) try { parent.postMessage({ darhanio: 'hv-esc' }, ext); } catch {}
  });
  /* Shift+↓ в файле — ленту чата на дно: тем же путём, 'hv-down'.
     Захват — раньше файла и его полей: им клавиша не доходит; автоповтор глушим без нового прыжка. */
  addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' || !e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || !e.isTrusted) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) parent.postMessage({ darhanio: 'hv-down' }, ext);
  }, true);
  // Двойная «/» (e.code Slash, «.» в русской) за 300 мс вне полей файла — то же 'hv-down' (правило — feat/bookmarks-5.js).
  let slashT = -1;
  const SLASH_FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'; // поля, где печатают (как D.SEL.field)
  addEventListener('keydown', (e) => {
    // Мёртвая клавиша и набор IME (key 'Dead', 'Process') — не знак, пару сбрасывают; поле в Shadow DOM — по composedPath.
    const ok = e.code === 'Slash' && e.key.length === 1 && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && !e.isComposing && !e.repeat && e.isTrusted
      && document.designMode !== 'on' && !e.composedPath()[0]?.closest?.(SLASH_FIELD);
    const t = slashT;
    slashT = ok && (t < 0 || e.timeStamp - t > 300) ? e.timeStamp : -1;
    if (!ok || t < 0 || e.timeStamp - t > 300) return;
    e.preventDefault();
    e.stopPropagation();
    parent.postMessage({ darhanio: 'hv-down' }, ext);
  }, true);
  // Узел, который крутится под точкой (x, y) по оси ('y' | 'x') и ему есть куда в сторону d; нет — null.
  const scroller = (x, y, axis, d) => {
    for (let n = document.elementFromPoint(x, y); n && n !== document.documentElement && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n);
      const ov = axis === 'y' ? s.overflowY : s.overflowX;
      if (!/auto|scroll|overlay/.test(ov)) continue;
      const [pos, max] = axis === 'y' ? [n.scrollTop, n.scrollHeight - n.clientHeight] : [n.scrollLeft, n.scrollWidth - n.clientWidth];
      if (max > 1 && (d > 0 ? pos < max - 1 : pos > 0)) return n;
    }
    return null;
  };
  const root = () => document.scrollingElement || document.documentElement;
  /* Колонки.
     Приём из плана: высота блока — окно, column-fill: auto, прокрутка вбок; картинки и таблицы
     не рвём между колонками. Высота — 100vh / масштаб: под CSS zoom она иначе вырастает в z раз. */
  let cols = 1; // колонок на деле
  let want = 1; // колонок выбрано (меню); на узкой рамке — меньше, колонка не уже COL_MIN (круг 3)
  const COL_MIN = 300;
  const COL_GAP = 40;
  let base = 0; // левый край, на котором стояли (граница колонки)
  let snapT = 0;
  const colSt = document.createElement('style');
  const step = () => {
    const b = document.body;
    if (!b || cols < 2) return 0;
    // Ширина — по прямоугольнику (в нём уже масштаб), поля и зазор из стиля — умножаем на масштаб сами.
    const s = getComputedStyle(b);
    const z = parseFloat(document.documentElement.style.zoom) || 1;
    const w = b.getBoundingClientRect().width - (parseFloat(s.paddingLeft) + parseFloat(s.paddingRight)) * z;
    return Math.max(1, (w + (parseFloat(s.columnGap) || 0) * z) / cols);
  };
  const go = (left, smooth) => {
    const r = root();
    const max = r.scrollWidth - r.clientWidth;
    base = Math.max(0, Math.min(max, left));
    r.scrollTo({ left: base, behavior: smooth ? 'smooth' : 'instant' });
  };
  // Сдвинулись от прежней границы больше чем на 12 % шага — к следующей в сторону движения, иначе назад.
  const snap = () => {
    const k = step();
    if (!k) return;
    const moved = (root().scrollLeft - base) / k;
    go((Math.round(base / k) + (moved >= 0 ? Math.ceil(moved - 0.12) : Math.floor(moved + 0.12))) * k, true);
  };
  // Сколько колонок шириной не меньше COL_MIN влезает в рамку (ширина в CSS px файла: делим на масштаб).
  const fit = () => {
    const b = document.body;
    if (!b) return 1;
    const s = getComputedStyle(b);
    const z = parseFloat(document.documentElement.style.zoom) || 1;
    const w = innerWidth / z - (parseFloat(s.paddingLeft) || 0) - (parseFloat(s.paddingRight) || 0) - 16;
    return Math.max(1, Math.floor((w + COL_GAP) / (COL_MIN + COL_GAP)));
  };
  const setCols = (n) => {
    if (location.protocol !== 'file:') return;
    want = Math.max(1, Math.min(6, Math.round(Number(n)) || 1));
    apply();
  };
  /* Сколько колонок влезает и сколько показано — панели (через viewer.js 'hv-fit'): меню не врёт (круг 4:
     выбрал 3, а видно 2) — пункты шире рамки выключены «не помещаются», галочка на показанном. */
  let told = '';
  const report = () => {
    const f = Math.min(6, fit());
    if (`${f}|${cols}` === told) return;
    told = `${f}|${cols}`;
    try { parent.postMessage({ darhanio: 'hv-fit', fit: f, cols }, ext); } catch {}
  };
  /* Не шире колонки (рамки): картинки ужимаются, таблица и код — своей прокруткой вбок. overflow-y: hidden — иначе при
     overflow-x: auto он вычисляется auto, и колесо в колонках уходило таблице (scroller), а не листало (круг 5). */
  const FIT_CSS = `img, svg, video, canvas, table, pre, figure { max-width: 100% !important; }
table, pre { display: block !important; overflow-x: auto !important; overflow-y: hidden !important; box-sizing: border-box !important; }`;
  let shape = '1|0'; // колонок на деле | урезано до одной (выбраны колонки, а влезает одна)
  const apply = () => {
    const n = Math.min(want, fit());
    const narrow = n < 2 && want > 1;
    if (`${n}|${+narrow}` === shape) return report();
    shape = `${n}|${+narrow}`;
    const r = root();
    // Держим место чтения: доля прокрутки до перестройки — та же после.
    const frac = cols > 1 ? r.scrollLeft / Math.max(1, r.scrollWidth) : r.scrollTop / Math.max(1, r.scrollHeight);
    cols = n;
    /* Выбраны колонки, а рамка узкая — одна колонка, но файл не шире рамки: без этого картинка 320 px в рамке ~300 px
       давала полосу вбок, и текст стоял срезанным слева (круг 5). Выбрана 1 — файл как есть.
       «:root > body { overflow: visible }» (сильнее авторского «html,body» и «body», без !important) — колонки текста
       у
       отчётов «html,body{overflow-x:hidden}» — body с высотой в окно становился своей прокруткой и обрезал
       колонки справа, у html ширины прокрутки не было, колесо и свайп стояли. */
    colSt.textContent = n < 2 ? (narrow ? `@media screen { ${FIT_CSS} }` : '') : `@media screen {
html { overflow-x: auto !important; overflow-y: hidden !important; height: 100% !important; }
body { display: block !important; box-sizing: border-box !important; height: calc(100vh / var(--eo-z, 1)) !important; margin-block: 0 !important;
  max-width: none !important; column-count: ${n} !important; column-gap: ${COL_GAP}px !important; column-fill: auto !important; }
:root > body { overflow: visible; }
${FIT_CSS}
img, svg, video, canvas, table, pre, figure { break-inside: avoid !important; }
tr, li { break-inside: avoid !important; }
h1, h2, h3, h4 { break-after: avoid !important; } }`;
    if (!colSt.isConnected) (document.head || document.documentElement).append(colSt);
    report();
    if (n > 1) addEventListener('wheel', wheel, { passive: false }); else removeEventListener('wheel', wheel, { passive: false });
    requestAnimationFrame(() => {
      if (cols > 1) { base = 0; const k = step(); go(k ? Math.floor((frac * r.scrollWidth) / k + 0.5) * k : 0); }
      else r.scrollTo({ left: 0, top: frac * r.scrollHeight, behavior: 'instant' }); // сдвиг вбок от колонок не оставляем
    });
  };
  // Рамку сузили или растянули (панель, плавающее окно) — пересчитать, сколько колонок влезает.
  addEventListener('resize', () => { if (location.protocol !== 'file:') return; if (want > 1) apply(); else report(); });
  // Слушатель не пассивный — ставим только на время колонок, чтобы не тормозить обычную прокрутку.
  const wheel = (e) => {
    if (cols < 2 || e.ctrlKey) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerWidth : 1;
    const dy = e.deltaY * unit;
    const dx = e.deltaX * unit;
    clearTimeout(snapT);
    if (Math.abs(dy) >= Math.abs(dx)) {
      if (scroller(e.clientX, e.clientY, 'y', dy)) return; // своя вертикальная прокрутка под мышью — её
      e.preventDefault();
      root().scrollLeft += dy;
    } else if (scroller(e.clientX, e.clientY, 'x', dx)) return;
    // Тишина 140 мс — доводим до границы колонки («слайдами»; колёсико и тачпад).
    snapT = setTimeout(snap, 140);
  };
  addEventListener('keydown', (e) => {
    if (cols < 2 || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    const k = step();
    const page = k * cols;
    const r = root();
    const map = { ArrowRight: page, PageDown: page, ArrowLeft: -page, PageUp: -page, ' ': e.shiftKey ? -page : page };
    if (e.key === 'Home') go(0, true);
    else if (e.key === 'End') go(r.scrollWidth, true);
    else if (e.key in map) go(Math.round(r.scrollLeft / k) * k + map[e.key], true);
    else return;
    e.preventDefault();
  });
  addEventListener('message', (e) => {
    if (!e.isTrusted || e.source !== parent || e.origin !== ext) return;
    const d = e.data;
    if (d?.darhanio === 'hv-print') { window.print(); return; }
    if (d?.darhanio === 'hv-pv') { pvStart(); return; }
    if (d?.darhanio === 'hv-scroll') {
      const dx = Number(d.dx) || 0;
      const dy = Number(d.dy) || 0;
      const el = scroller(innerWidth / 2, innerHeight / 2, 'y', dy) || root();
      el.scrollBy({ left: dx, top: dy, behavior: 'instant' });
      return;
    }
    if (d?.darhanio === 'hv-cols') { setCols(d.n); return; }
    if (d?.darhanio !== 'hv-zoom') return;
    // Масштаб ставит viewer.js самой рамке (scale; Kaspi: CSS zoom сдвигал окна на vw/innerWidth) — здесь
    // z = 1, а outer — его масштаб: полоса прокрутки под scale(z) тоньше в z раз, держим её 8 px на экране.
    const z = Number(d.z) || 1;
    const o = Number(d.outer) || 1;
    document.documentElement.style.zoom = z === 1 ? '' : String(z);
    if (z === 1) document.documentElement.style.removeProperty('--eo-z'); else document.documentElement.style.setProperty('--eo-z', String(z));
    const sb = Math.round((8 / o) * 100) / 100;
    stW.textContent = `::-webkit-scrollbar { width: ${sb}px; height: ${sb}px; }`;
    if (location.protocol === 'file:') apply();
    if (cols > 1) requestAnimationFrame(() => { const k = step(); if (k) go(Math.round(root().scrollLeft / k) * k); });
  });
})();
