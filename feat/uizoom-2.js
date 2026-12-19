// feat/uizoom-2.js — масштаб вкладки и полосы: ⌘+ / ⌘−.
// Пила (tools/pila) из content.js: «46. ⌘+ / ⌘− под значком левой панели, к…». Часть 2 из 2: порядок действий при загрузке (п. 2.3).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/45-nav.css.
// Опоры: D.KEYS, D.SEL, D.el, D.html, D.pct, D.qsAll, D.signal, D.t,
//   feat/uizoom.js (D.uizoom.uzSbDx, D.uizoom.zoomTab, D.uizoom.nearAsk +2),
//   feat/html.js (D.hv.HV_SCOPE, D.hv.HV_ICONS, D.hv.hvIcon), core/store.js (D.store.get, D.store.set),
//   core/loop.js (D.loop.schedule), feat/pole-menu.js (D.pole.stepRow), kit/menu.js (D.menu.open),
//   kit/menu-inject.js (D.menu.inject).
// Зовут: feat/bookmarks-3.js ×16, feat/uizoom.js ×7, feat/feed-polya.js ×7, feat/pole-menu.js ×4,
//   feat/themes-cveta.js ×2, feat/html-2.js ×2, feat/attach-menu.js ×2, feat/bm-manager.js ×2, feat/glass.js ×1,
//   feat/themes-menu.js ×1, feat/watchdog.js ×1, feat/html-tiles-view.js ×1, feat/bookmarks-5.js ×1.
// Отдаёт D.uizoom: uzMidR, uzMidL, uzMidPad, bmPadBase, bmPadKey, bmPadV, uzMidLay, uzMid, uzLay, uzGeo, uiZoomPad,
//   uiZoomPadPx, feedFit, feedOff, feedGet, feedSet, feedNext, feedRoom, feedModeAt, feedMode, feedRpx, FEED_DEF,
//   FEED_STEP, FEED_MAX, FEED_MIN, FEED_COL, COLS_PAD, FIELD_GAP, fieldGap, fieldMid, colsOff, colsSet, zoomMenuItems,
//   zoomBuild, padRows, padsVal, shotRow, shotOpen.
// Пишет в чужое: D.hv.HV_ICONS.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - колонка луп и номеров HTML — у левого края ленты, отступ как справа: было 70/24 px, стало 24/24.
// Камни:
//   - формула uzMid общая с колонкой закладок (feat/bookmarks.js) — менять обе.
//   - поле справа под закладки (bmPadFit) сдвигает текст влево: середину справа берём по краю без него.
//   - сдвиг названия сессии правее лупы при открытом меню — переменная --eo-uz-pad.
//   - для проверок, не мёртвое: D.uizoom.feedModeAt (юниты, tools/storozh-kosyakov.js, сценарий
//     lenta/otstupy-rezhimy), feedMode, FEED_STEP, COLS_PAD (юниты); модули не читают — не убирать.
// Проверка: tools/test/zones/levaya/ (lupy-*.js); подробно — docs/resheniya/levaya.md.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  signal.addEventListener('abort', () => D.uizoom.uzSbDx(0));
  /* Середина поля левее ленты: левый край колонки шириной w, при котором от края чата до колонки и от колонки
     до текста одинаково. Текст — левый край контейнера сообщения в строке ([class~="group/message-row"], самый частый
     среди отрисованных: текст ответа начинается с него; лента [data-perf-region="transcript"] — на 32 px левее, её
     внутреннее поле). Отступ текста под номера HTML (eo-hvt-pad, раздел 42) считается от прежнего места колонки
     (uzShift) — текст стоит, двигается только колонка, замер без петли. Меряем только при смене окна, панели, ленты или
     страницы: по видимым блокам край гулял бы при прокрутке (списки, код, пузыри) и колонка дрожала бы. */
  /*
     полоса поля (подсветка, feat/feed-polya.js fieldAt) — от края ленты до края текста без зазора FIELD_GAP; лупы и ось
     закладок стояли посередине до самого текста — на ползазора (3 px) к тексту. Зазор — один на всех: середина полосы. */
  const FIELD_GAP = 6; // от края текста до полосы поля, px при лупе 28
  // Зазор — с масштабом колонки луп (feedK, ревью Claude круг 2): мельче 1 — значок в узком поле не вылезает за край.
  const fieldGap = () => FIELD_GAP * feedK;
  // Середина полосы поля: edge — край ленты (left или right), text — край текста той же стороны (uzMidL / uzMidR).
  const fieldMid = (side, edge, text) => (side === 'left' ? edge + text - fieldGap() : text + fieldGap() + edge) / 2;
  let uzMidKey = '', uzMidV = null, uzMidR = null; // uzMidR — правый край текста ленты (ось закладок, раздел 62)
  let uzMidL = null, uzMidPad = 0, uzMidR0 = null; // левый край текста; отступ справа под закладки (bmPadV), с которым мерили; правый край текста без него
  let uzMidGeo = ''; // геометрия последнего замера (uzGeo и ширина колонки): ленты нет — держим середину при той же
  let bmPadV = 0, bmPadBase = [0, 0], bmPadKey = '', uzMidLay = ''; // поле справа под закладки (раздел 62, bmPadFit), свои поля ленты и колонки поля claude.ai, раскладка
  /* Раскладка для поля под закладки (bmPadFit): окно, место панели чата, страница и отступ ленты под просмотр HTML рядом
     (панель чата при нём той же ширины, а лента уже — поле от прежней раскладки держалось до обновления). */
  // uzGeo — та же раскладка без адреса чата (r7-dergane3: на смене чата поле держим, пока геометрия та же, bmPadFit), и
  // с отступом под номера HTML слева (--eo-hvt-pad): он сужает ленту — без него в ключе поле, замеренное до отступа, так и
  // оставалось (2 px вместо 34 после загрузки страницы; прежде его поправляла только смена чата).
  // и с краем «Панели активности» (--eo-pane-cut): при той же рамке панели чата текст уже — прежний замер не годен.
  const uzGeo = (pr) => [innerWidth, Math.round(pr.left), Math.round(pr.width), html.style.getPropertyValue('--eo-hv-pad'), html.style.getPropertyValue('--eo-hvt-pad'), html.style.getPropertyValue('--eo-feed-s'), html.style.getPropertyValue('--eo-feed-e'), html.style.getPropertyValue('--eo-pane-cut')].join();
  const uzLay = (pr) => `${uzGeo(pr)},${location.pathname}`;
  let uzMidW = 28; // ширина, с которой мерили (uiZoomButtons); повтор замера без неё — с ней же (bmAxis, круг 4)
  function uzMid(w = uzMidW) {
    uzMidW = w;
    const p = document.querySelector(D.hv.HV_SCOPE);
    const pr = p?.getBoundingClientRect();
    const reg = p?.querySelector('[data-perf-region="transcript"]');
    const rr = reg?.getBoundingClientRect();
    // Ленты ещё нет — мерим в следующий раз. r7-dergane3: на смене чата (лента грузится 0,2–2 с) при той же
    // геометрии держим прежнюю середину — колонка луп уезжала к краю на 7 px и возвращалась, когда лента приходила.
    if (!pr?.width || !rr?.width) return pr?.width && uzMidV != null && uzMidGeo === `${uzGeo(pr)},${Math.round(w)}` && /^\/code\/session_/.test(location.pathname) ? uzMidV : null;
    // --eo-pane-cut (feat/bookmarks-3.js paneCut): «Панель активности» открылась — текст ленты уже при той же рамке ленты.
    const key = [innerWidth, Math.round(pr.left), Math.round(pr.width), Math.round(rr.left), Math.round(rr.width), Math.round(w), location.pathname, bmPadV, feedV, html.style.getPropertyValue('--eo-pane-cut')].join();
    if (key === uzMidKey) return uzMidV;
    const n = new Map(), nr = new Map();
    /* WF1 09.12 (Г3, 3.5): первые 24 строки — живым списком по классу с выходом. Было — querySelectorAll всех строк ленты
       ради первых 24 (0,21 мс на кадр, lenta-1000): живой getElementsByClassName обходит документ только до 24-й.
       [class~="group/message-row"] — то же, что класс group/message-row. Ловушка: rows.length в условии посчитал бы весь
       список — идём по rows[i] до пустого. */
    const rows = reg.getElementsByClassName('group/message-row');
    for (let i = 0, m; i < 24 && (m = rows[i]); i++) {
      const r = m.getBoundingClientRect();
      if (r.width > 40) { const x = Math.round(r.left), xr = Math.round(r.right); n.set(x, (n.get(x) || 0) + 1); nr.set(xr, (nr.get(xr) || 0) + 1); }
    }
    let x = rr.left, best = 0;
    for (const [k, c] of n) if (c > best) { best = c; x = k; }
    uzMidR = rr.right; best = 0;
    for (const [k, c] of nr) if (c > best) { best = c; uzMidR = k; }
    uzMidKey = n.size ? key : ''; // строк ещё нет — край ленты временно, замерим снова
    /* ось закладок справа
       (bmAxis) — посередине между правым краем текста и краем чата; слева середина поля шире, колонка стояла дальше от
       края. От края чата до оси колонки — не больше, чем справа: справа ось — зеркало этой, отступы равны. */
    const lay = uzLay(pr);
    // Поле справа под закладки (bmPadFit) сдвигает текст влево — середину справа берём по краю без него, иначе колонка
    // луп уезжала бы вправо за отступившим текстом, зеркало оси — влево, на текст. Другой чат при той же геометрии с
    // полем (r7-dergane3, поле держит bmPadFit) — край без поля прежний; геометрия другая — bmPadFit поле снимет и замер
    // без него придёт.
    if (!bmPadV || !uzMidLay.startsWith(`${uzGeo(pr)},`)) uzMidR0 = uzMidR;
    uzMidL = x;
    uzMidPad = bmPadV;
    uzMidLay = lay;
    uzMidGeo = `${uzGeo(pr)},${Math.round(w)}`;
    // Поля ленты свои (feedFit): справа поле может быть уже левого («Отступы») — колонка луп посередине своего поля, не по правому.
    const g = FIELD_GAP * w / 28, dl = (x - g - pr.left) / 2, dr = feedV ? 0 : (pr.right - uzMidR0 - g) / 2; // середина полосы поля, зазор с масштабом луп
    uzMidV = Math.round(pr.left + (dr > 0 && dr < dl ? dr : dl) - w / 2);
    return uzMidV;
  }
  /* Сдвиг названия сессии правее лупы при открытом меню. WF2 09.12 (лупы, п. 2): переменная --eo-uz-pad и
     признак data-eo-uz-pad — на шапке чата bar (её h2 — единственный потребитель, CSS 46 45-nav.css), не на <html>:
     запись в стиль <html> пересчитывала стили всего документа, а uiZoomButtons тут же читал стиль (8 пересчётов за
     загрузку lenta-4000, 354 мс). Признак — свой атрибут, а не html[style*=…]: селектор по атрибуту style объявлял
     негодными стили на каждую чужую запись в style. px 0 или нет шапки — снять с той, где стоял. */
  let padEl = null; // шапка, на которой стоит отступ
  function uiZoomPad(px, bar) {
    const p = px && bar ? `${px}px` : '';
    // Шапку убрали из документа — снять ссылку и так: отцепленная шапка держала бы в памяти прежнюю панель чата с лентой.
    if (padEl && (!p || padEl !== bar || !padEl.isConnected)) { padEl.style.removeProperty('--eo-uz-pad'); padEl.removeAttribute('data-eo-uz-pad'); padEl = null; }
    if (!p) return;
    if (bar.style.getPropertyValue('--eo-uz-pad') !== p) bar.style.setProperty('--eo-uz-pad', p);
    if (!bar.hasAttribute('data-eo-uz-pad')) bar.setAttribute('data-eo-uz-pad', '');
    padEl = bar;
  }
  // Нынешний отступ на шапке bar, px (замер места названия — без него); на другой шапке — 0.
  const uiZoomPadPx = (bar) => (padEl && padEl === bar ? parseFloat(padEl.style.getPropertyValue('--eo-uz-pad')) || 0 : 0);
  /* Поля ленты (r11-lenta; r14-otstupy): одна величина на сторону — поле от края чата до текста, в px
     при кнопке лупы 28 px (в единицах полосы: на крупном масштабе вкладки поле не растёт вместе с шрифтом). По умолчанию
     FEED_DEF: слева зазор, колонка луп, зазор (13/28/13) — лупы внутри поля; справа такое же поле, с колонкой закладок и
     без неё (закладки в нём — зеркало луп; снимок 76: «чтобы слева и справа были одинаковые отступы» —
     прежнее «без закладок — два зазора», 03:16, отменено). Текст, линии со временем, свёртки и плашки — на одних вертикалях. «Оформление →
     Отступы»: слева и справа отдельно, шагами FEED_STEP; слева не уже колонки луп, справа — до двух зазоров (с колонкой
     закладок — не уже неё). Широкие поля уступают тексту: он не уже FEED_TEXT_MIN.
     Поле ставим своими --chat-column-gutter-start/-end у строк ленты и колонки поля ввода (CSS 39, html.eo-feed-m);
     смещение текста от края колонки (полоса прокрутки, отступ строк claude.ai) меряем по строке ленты при наших полях. */
  /* у каждого режима своя пара полей. Режим — по месту панели чата (feedModeAt): 'full' — левое меню закрыто,
     'side' — меню открыто, правее чата пусто, 'all' — меню открыто и правее чата панель. Ключи 'full' — прежние (выбор
     людей остаётся у него); у 'side' и 'all' своего ключа нет — поле как у 'full' (выбранное раньше в любом режиме не
     пропадает), выбрали в режиме — своё. */
  const FEED_KEYS = {
    full: { left: 'darhanio.feed.left', right: 'darhanio.feed.right' },
    side: { left: 'darhanio.feed.side.left', right: 'darhanio.feed.side.right' },
    all: { left: 'darhanio.feed.all.left', right: 'darhanio.feed.all.right' },
  }, FEED_OLD_KEY = 'darhanio.feed.margin';
  const FEED_ALL_KEYS = Object.values(FEED_KEYS).flatMap((m) => Object.values(m));
  const FEED_DEF = { left: 54, right: 54 }, FEED_STEP = 14, FEED_MAX = 250, FEED_MIN = { left: 54, right: 26 }, FEED_TEXT_MIN = 360;
  // круг 4 (главный чат, слово человека к: «отступ справа 26 не срабатывает»): нижняя точка справа — 26, без
  // закладок; при колонке закладок — FEED_BM (feedSide). Значок «Добавить закладку» в поле 26 — у края чата (bmAxis).
  /* Шаг «−» и «+» (ревью Astra и Claude круг 2) — по сетке от FEED_DEF шагом FEED_STEP (54, 40, 68…), нижняя точка
     справа — FEED_MIN 26 (на сетке): 54 → 40 → 26 → 40 → 54. Было n ± 14 с обрезкой: 32 + 14 = 46 → 60, к 54 кнопками не
     вернуться. Значение вне сетки (прежнее сохранённое, перенос ползунка) — к ближайшей точке сетки в сторону нажатия.
     Край стороны — FEED_MIN (feedClamp); режимы со своим краем — тем же feedClamp. */
  const feedNext = (side, n, d) => {
    const j = (n - FEED_DEF[side]) / FEED_STEP;
    return feedClamp(side, FEED_DEF[side] + FEED_STEP * (d > 0 ? Math.floor(j) + 1 : Math.ceil(j) - 1));
  };
  /* r20-masshtab (снимки 80, 82: «на таком масштабе хочу, чтобы отступ слева становился такой же, как
     справа… на больших масштабах широкие отступы слева и справа всё портят, на мелких — наоборот в тему… на масштабе от 140
     и выше скрывать левую и правую панели (закладки и лупа) или делать их плавающими»; «правой кнопкой нажал и скрыл,
     кому-то не нужно; на масштабе 140 автоматически их скрывать»). Колонки луп и закладок скрыты — места в поле не
     занимают: поля ленты узкие и равные; лупы и плитки закладок
     плавают поверх края — не видны, проявляются при наведении (CSS 46, 45-nav.css, html.eo-cols-off). r24-otstupy: поле
     COLS_PAD — колонка луп и малые зазоры (было 26 — два зазора, лупы ложились на текст), «Отступы» — добавкой (feedSide). Скрыты сами при
     масштабе вкладки от COLS_AUTO; выбор человека (меню правой кнопкой, feat/uizoom.js colsItem) — ключ COLS_KEY: '1' скрыты
     всегда, '0' видны и на крупном; ключа нет — по масштабу. */
  const COLS_KEY = 'darhanio.cols', COLS_AUTO = 1.4, COLS_PAD = 48;
  D.KEYS.add('lenta', { ...Object.fromEntries(FEED_ALL_KEYS.map((k) => [k, { where: 'local' }])), [FEED_OLD_KEY]: { where: 'local' }, [COLS_KEY]: { where: 'local' } });
  let colsM; // выбор человека: '1', '0' или null; undefined — не читали
  const colsPick = () => { if (colsM === undefined) { const v = D.store.get(COLS_KEY); colsM = v === '1' || v === '0' ? v : null; } return colsM; };
  const colsBig = () => D.uizoom.zoomTab >= COLS_AUTO - 1e-3;
  const colsOff = () => (colsPick() ? colsM === '1' : colsBig());
  function colsSet(off) {
    colsM = off ? '1' : colsBig() ? '0' : null; // «Показать» на мелком масштабе — снова по масштабу
    D.store.set(COLS_KEY, colsM);
    D.loop.schedule();
  }
  const feedClamp = (side, n) => Math.max(FEED_MIN[side], Math.min(FEED_MAX, Math.round(n) || 0));
  // Поля по режимам, px при лупе 28: null — не читали, 0 — своего нет (у 'side' и 'all' — как у 'full'). feedMode — режим
  // последней раскладки: его поля берут feedGet, feedSet и меню «Отступы».
  const feedM = { full: { left: null, right: null }, side: { left: null, right: null }, all: { left: null, right: null } };
  let feedMode = 'full';
  const feedGet = (side, mode = feedMode) => {
    const m = feedM[mode];
    if (m[side] == null) { const n = parseInt(D.store.get(FEED_KEYS[mode][side]), 10); m[side] = n > 0 ? feedClamp(side, n) : mode === 'full' ? FEED_DEF[side] : 0; }
    return m[side] || feedGet(side, 'full');
  };
  function feedSet(side, n, mode = feedMode) {
    feedM[mode][side] = feedClamp(side, n);
    // У 'full' значение по умолчанию — без ключа (как было); у других режимов выбор — всегда свой ключ: иначе «Вернуть 54»
    // в режиме с меню снова брало бы поле 'full'.
    const saved = D.store.set(FEED_KEYS[mode][side], mode === 'full' && feedM[mode][side] === FEED_DEF[side] ? null : String(feedM[mode][side]));
    D.loop.schedule();
    return saved;
  }
  /* Режим по рамке панели чата p: левое меню открыто — aside claude.ai (не рельс) не уже 80 px стоит левее чата, не поверх
     («подглядывание» — поверх, раскладка прежняя); правее чата панель — плитка claude.ai (.tiles-shell: второй чат,
     «Файлы», «Панель активности») или наше боковое поле ввода (html.eo-dock: поле правее ленты — снимки 313, 314) не уже
     80 px в окне. Не по пустому месту до края окна: закрытая плитка уезжает за край, а слот чата ещё держит прежнюю
     ширину. Режим сменился — открытые строки «Отступы» показывают поля нового (ревью Astra к r41: в открытой вылетке
     число прошлого режима, «+» писал в новый). */
  const SIDE_OPEN = 'aside.dframe-sidebar:not([data-eo-rail])'; // открытое меню — как в feat/uizoom.js
  const feedRightOf = (p, r, cw) => r.left >= p.right - 4 && Math.min(r.right, cw) - r.left > 80;
  function feedModeAt(p) {
    const menu = D.qsAll('aside').some((a) => { if (!a.isConnected || !a.matches(SIDE_OPEN)) return false; const r = a.getBoundingClientRect(); return r.width >= 80 && r.right <= p.left + 2; });
    const cw = html.clientWidth, dock = menu && html.classList.contains('eo-dock') && document.querySelector(D.SEL.prompt);
    const right = menu && ((dock && feedRightOf(p, dock.getBoundingClientRect(), cw)) || D.qsAll(D.SEL.tileShell).some((t) => t.isConnected && feedRightOf(p, t.getBoundingClientRect(), cw)));
    const mode = !menu ? 'full' : right ? 'all' : 'side';
    if (mode !== feedMode) {
      feedMode = mode;
      for (const r of document.querySelectorAll('.eo-pad-row')) { r.eoSync?.(); r.eoDone?.(); }
    }
    return feedMode;
  }
  addEventListener('storage', (e) => {
    if (e.key === null || FEED_ALL_KEYS.includes(e.key)) { for (const m of Object.values(feedM)) m.left = m.right = null; D.loop.schedule(); }
    if (e.key === null || e.key === COLS_KEY) { colsM = undefined; D.loop.schedule(); }
  }, { signal });
  // Прежний ползунок «Поля ленты» (0–100 %, один на оба поля): его значение — в поля по сторонам, ключ убираем.
  // pw — ширина панели чата, k — масштаб колонки луп (ширина / 28).
  let feedOldSeen = false;
  function feedOld(pw, k) {
    if (feedOldSeen) return;
    feedOldSeen = true;
    const pct = parseInt(D.store.get(FEED_OLD_KEY), 10);
    if (!(pct > 0)) return;
    const l0 = FEED_MIN.left * k, r0 = FEED_MIN.right * k;
    const ex = Math.max(0, pw - l0 - r0 - FEED_TEXT_MIN) * Math.min(100, pct) / 100, exR = Math.min(ex, l0 - r0) + Math.max(0, ex - (l0 - r0)) / 2;
    const st = (px) => Math.round(px / k / FEED_STEP) * FEED_STEP;
    // Перенос могли прервать на середине (r-d-settings): явный выбор стороны важнее старого ползунка, старый ключ — до записи обеих.
    const left = D.store.get(FEED_KEYS.full.left) != null || feedSet('left', FEED_MIN.left + st(ex - exR), 'full'); // прежние ключи — у 'full', какой бы режим ни был первым
    const right = D.store.get(FEED_KEYS.full.right) != null || feedSet('right', FEED_DEF.right + st(r0 + exR - FEED_DEF.right * k), 'full'); // на сетке шагов от 54 (feedNext); уже 26 — feedClamp
    if (left && right) D.store.set(FEED_OLD_KEY, null);
  }
  // Колонка ленты claude.ai, у неё ставим поля (CSS 39). (claude.ai 15.12): прежнее имя — класс-переменная
  // [--chat-column-gutter-start:…], новое — класс code-column-gutters; держим оба. Пропажу обоих ловит сторож (feat/watchdog.js).
  const FEED_COL = '[class*="[--chat-column-gutter-start:"], .code-column-gutters';
  let feedV = '', feedOffL = 22, feedOffR = 22; // поставленные поля; смещение текста от поля слева и справа, px
  let feedRpx = 0; // правое поле на странице, px (0 — поля не наши)
  let feedPw = 0, feedK = 1, feedBm = false; // последняя раскладка: ширина панели чата, масштаб луп, колонка закладок
  /* Поле стороны, px страницы (k — масштаб колонки луп, bm — справа колонка закладок). r24-otstupy: колонки скрыты — поле COLS_PAD (зазор, колонка луп, зазор — плавающие лупы и «Файлы чата» не ложатся
     на текст), «Отступы» действуют и тут — добавкой сверх обычного поля; уже обычного — COLS_PAD.
     круг 4 (ревью Claude): справа при колонке закладок — не уже плитки и двух зазоров (FEED_BM, 40), было — не уже
     левого минимума 54: правый отступ 40 или 26 при закладках молча не действовал (в меню 26, на деле 54). */
  const FEED_BM = 28 + 2 * FIELD_GAP; // правое поле при колонке закладок: плитка (лупа 28) и два зазора, px при лупе 28
  const feedSide = (side, k, bm, off) => (off ? COLS_PAD + Math.max(0, feedGet(side) - FEED_DEF[side])
    : Math.max(side === 'left' ? FEED_MIN.left : bm ? FEED_BM : FEED_MIN.right, feedGet(side))) * k;
  // Есть ли куда расширять поля: текст ещё шире FEED_TEXT_MIN (панель не мерили — да). Меню гасит «+», когда некуда.
  const feedRoom = () => !feedPw || feedPw - FEED_TEXT_MIN - feedSide('left', feedK, feedBm, colsOff()) - feedSide('right', feedK, feedBm, colsOff()) > 0;
  /* Вылетка «Отступы ›» — одна на все меню (r26-pole-otstupy): «Оформление» (feat/themes-cveta.js) и
     правая кнопка в поле ввода (feat/pole-menu.js). Строки «Слева − 54 +» и «Справа − 54 +», как
     «Размер заголовка» (feat/fonts.js): число — поле в px, нажатие по нему — вернуть по умолчанию. icon(имя) — значок
     меню-хозяина (у «Оформления» свой, у D.menu — hvIcon 16), done() — после нажатия (значение у строки «Отступы ›»).
     Нажатие в одной строке меняет и «+» соседней (места тексту меньше) — обновляем обе. src — чьи отступы: поля ленты
     (FEED_PADS, по умолчанию) или свои у поля ввода (r40-pole-otstupy: feat/pole-menu.js POLE_PADS) — та же форма. */
  Object.assign(D.hv.HV_ICONS, {
    margins: ['M3 4v16', 'M21 4v16', 'M7 12h10', 'm10 9-3 3 3 3', 'm14 9 3 3-3 3'], // «Отступы» — поля ленты слева и справа
    padLeft: ['M4 4v16', 'M9 7h11', 'M9 12h11', 'M9 17h7'], // поле слева от текста
    padRight: ['M20 4v16', 'M4 7h11', 'M4 12h11', 'M8 17h7'], // поле справа от текста
  });
  // Нижняя точка справа при колонке закладок — FEED_BM (feedSide): «−» гаснет на 40, а не шагает к 26, которое не действует.
  const FEED_PADS = { get: feedGet, set: feedSet, def: FEED_DEF, min: { left: FEED_MIN.left, get right() { return feedBm && !colsOff() ? FEED_BM : FEED_MIN.right; } }, max: FEED_MAX, step: FEED_STEP, room: feedRoom, next: (side, d) => feedNext(side, feedGet(side), d) };
  const padsVal = (src = FEED_PADS) => `${src.get('left')} · ${src.get('right')}`;
  function padRows(icon, done, src = FEED_PADS) {
    const rows = ['left', 'right'].map((side) => {
      const [nRu, nEn] = side === 'left' ? ['Слева', 'Left'] : ['Справа', 'Right'], name = D.t(nRu, nEn);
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
      row.eoSync = () => {
        const n = src.get(side);
        btn.num.textContent = String(n);
        btn.num.setAttribute('aria-label', D.t(`${nRu}: ${n} — вернуть ${src.def[side]}`, `${nEn}: ${n}, reset to ${src.def[side]}`));
        btn.minus.setAttribute('aria-disabled', String(n <= src.min[side]));
        btn.plus.setAttribute('aria-disabled', String(n >= src.max || !src.room())); // тексту уже некуда сужаться — «+» гаснет
      };
      for (const [id, tip, d] of [['minus', D.t('Уже', 'Narrower'), -1], ['num', D.t(`Вернуть ${src.def[side]}`, `Reset to ${src.def[side]}`), 0], ['plus', D.t('Шире', 'Wider'), 1]]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('role', 'menuitem');
        b.title = tip;
        if (d) { b.setAttribute('aria-label', tip); b.append(D.hv.hvIcon(d < 0 ? 'minus' : 'plusS', 12)); } else b.className = 'eo-pf-num';
        b.addEventListener('click', (e) => {
          e.preventDefault(); e.stopPropagation();
          if (b.getAttribute('aria-disabled') === 'true') return;
          src.set(side, !d ? src.def[side] : src.next ? src.next(side, d) : src.get(side) + d * src.step); // next — своя сетка шагов (feedNext)
          for (const r of rows) r.eoSync();
          done?.();
        });
        btn[id] = b;
        step.append(b);
      }
      row.append(icon(side === 'left' ? 'padLeft' : 'padRight'), nm, step);
      row.eoSync();
      if (side === 'left' && done) row.eoDone = done; // смена режима (feedModeAt) — значение у строки «Отступы ›» заново
      return row;
    });
    return rows;
  }
  function feedOff() {
    if (html.classList.contains('eo-cols-off')) { html.classList.remove('eo-cols-off'); D.uizoom.nearAsk(); } // яркость кнопок — заново
    if (!feedV) return;
    feedV = '';
    feedRpx = 0;
    feedPw = 0;
    html.classList.remove('eo-feed-m');
    html.style.removeProperty('--eo-feed-s');
    html.style.removeProperty('--eo-feed-e');
  }
  signal.addEventListener('abort', feedOff);
  /* p — рамка панели чата, w — ширина колонки луп (px страницы), bm — справа колонка закладок. (снимки 313, 314:
     меню открыто — «Отступы» не срабатывали): колонки луп в чате нет (лупы в шапке открытого меню) или её ещё нет — поля
     ленты всё равно наши, w 0: масштаб луп прежний (feedK). Было — поля снимались, стояли поля claude.ai. */
  function feedFit(p, w, bm) {
    const panel = document.querySelector(D.hv.HV_SCOPE);
    const reg = panel?.querySelector(D.SEL.feed);
    if (!panel || !p.width) { feedOff(); return; }
    // Ленты нет (смена чата: новая грузится) — поля держим, как поле под закладки (bmPadFit, r7-dergane3): сняли бы —
    // ключ раскладки (uzGeo) сменился, поле под закладки снялось, лента пришла без полей и через кадр сузилась (r17-makety).
    if (!reg) return;
    const off = colsOff();
    if (html.classList.contains('eo-cols-off') !== off) { html.classList.toggle('eo-cols-off', off); D.uizoom.nearAsk(); } // яркость кнопок — заново
    const k = w ? w / 28 : feedK;
    feedModeAt(p);
    feedPw = p.width; feedK = k; feedBm = !!bm;
    feedOld(p.width, k);
    let l = feedSide('left', k, bm, off), r = feedSide('right', k, bm, off);
    // Тексту тесно — поля шире обычных сужаются поровну своей добавке, до обычных; обычные и уже — как выбраны.
    // Колонки скрыты — обычное поле COLS_PAD с обеих сторон (r24-otstupy).
    const dL = (off ? COLS_PAD : FEED_DEF.left) * k, dR = off ? COLS_PAD * k : Math.max((bm ? FEED_MIN.left : FEED_MIN.right) * k, FEED_DEF.right * k);
    const over = l + r - (p.width - FEED_TEXT_MIN), add = Math.max(0, l - dL) + Math.max(0, r - dR);
    if (over > 0 && add > 0) { const q = Math.max(0, 1 - over / add); l = Math.min(l, dL) + Math.max(0, l - dL) * q; r = Math.min(r, dR) + Math.max(0, r - dR) * q; }
    feedRpx = r;
    // Смещение текста от поля — по строке ленты при наших полях (без них поле claude.ai нам неизвестно).
    if (feedV) {
      // Строка — внутри колонки с нашим полем: строка-обёртка во всю ширину ленты (колонки — в ней) поля не знает.
      let row = null;
      for (const r of reg.getElementsByClassName('group/message-row')) if (r.closest(FEED_COL)) { row = r; break; }
      const rr = row?.getBoundingClientRect();
      if (rr?.width > 40) {
        const [s, e] = feedV.split(',').map(Number);
        const cs = getComputedStyle(panel), ss = getComputedStyle(panel.querySelector(D.SEL.scroller) || panel);
        feedOffL = Math.round(rr.left - p.left - (parseFloat(cs.paddingLeft) || 0) - s);
        feedOffR = Math.round(p.right - (parseFloat(ss.paddingRight) || 0) - rr.right - e);
      }
    }
    const s = Math.max(0, Math.round(l - feedOffL)), e = Math.max(0, Math.round(r - feedOffR));
    const v = `${s},${e}`;
    if (v === feedV) return;
    feedV = v;
    html.style.setProperty('--eo-feed-s', `${s}px`);
    html.style.setProperty('--eo-feed-e', `${e}px`);
    if (!html.classList.contains('eo-feed-m')) html.classList.add('eo-feed-m');
    // r24-revizor2: середину луп (uzMid, ключ — с feedV) кадр мерил раньше (uiZoomButtons до bmSync) — при прежних полях;
    // новые поля двигают текст, а другого кадра нет: после «Показать колонки» лупы стояли на 298 вместо 301 до первой
    // перемены страницы. Поля сменились — ещё кадр, середина перемеряется по новому ключу.
    D.loop.schedule();
  }
  /* размер скринов и роликов в сообщениях ленты — своя доля
     от вида claude.ai, 50…200 % шагом 10, без масштаба вкладки: текст, поля и колонки прежние. 100 % — ключа и атрибута
     нет, лента как у claude.ai. Иначе html[data-eo-feed-shot] и --eo-feed-shot (доля) — CSS 29б (css/24-tiles.css): пределы
     плиток claude.ai × доля. Меняет строка «Скрины − 100 % +» (D.pole.stepRow: щелчок меняет сразу, меню не закрывается;
     число — вернуть 100 %) в меню «Масштаб» (лупы правой кнопкой, «Масштаб ›» ленты и поля — zoomBuild) и в «Размер ›»
     меню скрина ленты (feat/attach-menu.js, shotOpen). Одно значение на все режимы и вкладки (storage). */
  const SHOT_KEY = 'darhanio.feed.shots', SHOT = { min: 50, max: 200, step: 10, def: 200, base: 100 }; // def 200 — base — масштаб claude.ai
  D.KEYS.add('lenta', { [SHOT_KEY]: { where: 'local' } });
  let shotV; // доля, %; undefined — не читали
  const shotClamp = (n) => Math.max(SHOT.min, Math.min(SHOT.max, Math.round(n / SHOT.step) * SHOT.step));
  const shotGet = () => {
    if (shotV === undefined) { const n = parseInt(D.store.get(SHOT_KEY), 10); shotV = n > 0 ? shotClamp(n) : SHOT.def; }
    return shotV;
  };
  function shotApply() {
    const k = shotGet();
    html.toggleAttribute('data-eo-feed-shot', k !== SHOT.base);
    if (k === SHOT.base) html.style.removeProperty('--eo-feed-shot'); else html.style.setProperty('--eo-feed-shot', String(k / 100));
  }
  function shotSet(n) {
    shotV = shotClamp(n);
    D.store.set(SHOT_KEY, shotV === SHOT.def ? null : String(shotV));
    shotApply();
    D.loop.schedule();
  }
  shotApply();
  addEventListener('storage', (e) => {
    if (e.key !== SHOT_KEY && e.key !== null) return;
    shotV = undefined;
    shotApply();
    for (const r of document.querySelectorAll('[data-eo-shot-row]')) r.eoLang?.(); // открытая строка — число другой вкладки
    D.loop.schedule();
  }, { signal });
  signal.addEventListener('abort', () => { html.removeAttribute('data-eo-feed-shot'); html.style.removeProperty('--eo-feed-shot'); });
  Object.assign(D.hv.HV_ICONS, { // картинка в рамке — «Размер ›» снимка в заметке (feat/viewer-8.js) и строка «Скрины»
    shotSize: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M9 7a2 2 0 1 0 0 4a2 2 0 1 0 0-4', 'M21 15l-3.1-3.1a2 2 0 0 0-2.8 0L6 21'],
  });
  function shotRow() {
    const row = D.pole.stepRow({ label: D.t('Скрины', 'Screenshots'), icon: 'shotSize', title: D.t('Скрины в ленте', 'Feed screenshots'),
      tips: [D.t('Мельче', 'Smaller'), D.t('Крупнее', 'Larger')], get: shotGet, step: (d) => shotSet(d ? shotGet() + d * SHOT.step : SHOT.def),
      min: SHOT.min, max: SHOT.max, def: SHOT.def, fmt: (n) => D.pct(n) });
    row.setAttribute('data-eo-shot-row', '');
    return row;
  }
  // Меню «Масштаб» (zoomMenuItems — только колонки): сверху строка «Масштаб − 100 % +» (feat/uizoom.js zoomRow, r25-shrift),
  // черта, строка «Скрины», черта, «Скрыть колонки».
  const zoomBuild = (m) => {
    m.prepend(D.uizoom.zoomRow(), D.el('div', { class: 'eo-ctx-sep' }));
    m.querySelector('[data-eo-item="cols"]')?.before(shotRow(), D.el('div', { class: 'eo-ctx-sep' }));
  };
  /* «Размер ›» в родном меню скрина ленты (feat/attach-menu.js): как «Масштаб ›» ниже — подменю сбоку от строки, родное
     меню остаётся (kit/menu-inject.js more, r25-shrift); якорь — строка (прокрутка ленты не закрывает). */
  const shotOpen = (e, c, o) => D.menu.open({ id: 'shot-size', anchor: o.anchor, place: 'side', focus: o.kb, onClose: o.onClose,
    label: D.t('Размер скринов', 'Screenshot size'), items: [], build: (m) => m.append(shotRow()) });
  /* r20-masshtab: правая кнопка по ленте — в родном меню сообщения сверху «Масштаб» (kit/menu-inject.js: сверху, со
     значком, под нашими пунктами черта; так же «Шрифт ›», r20-pole). Подменю — наше меню сбоку от строки (r25-shrift,
     kit/menu-inject.js more; до него — на месте родного, «телепортировалось»): строка «Масштаб − 100 % +»
     (feat/uizoom.js zoomBuild), черта, «Скрыть / Показать колонки». Esc закрывает наше меню. */
  const zoomMenuItems = () => [D.uizoom.colsItem()]; // строку «Масштаб − 100 % +» и черту над колонками ставит build — D.uizoom.zoomBuild (r25-shrift)
  signal.addEventListener('abort', D.menu.inject.add({
    id: 'feed-zoom', menu: 'any', prio: 6,
    match: (c) => !c.trig && !!c.src?.closest?.(D.hv.HV_SCOPE) && !c.src.closest(D.SEL.fileCard) && !c.src.closest(D.SEL.promptEdAny),
    // r25-shrift: подменю — сбоку от строки, родное меню остаётся (kit/menu-inject.js, more), как «Шрифт ›»
    // (feat/pole-menu.js); якорь — строка: прокрутка ленты меню не закрывает (feat/viewer-8.js)
    items: () => [{ id: 'feed-zoom', icon: 'uz-in', label: D.t('Масштаб', 'Zoom'), tip: D.t('Масштаб и колонки', 'Zoom and columns'), more: true,
      run: (e, c, o) => D.menu.open({ id: 'feed-zoom', anchor: o.anchor, place: 'side', focus: o.kb, onClose: o.onClose,
        label: D.t('Масштаб', 'Zoom'), items: zoomMenuItems(), build: zoomBuild }) }],
  }));
  Object.defineProperties(D.uizoom, Object.getOwnPropertyDescriptors({
    get uzMidR() { return uzMidR; }, get uzMidL() { return uzMidL; }, get uzMidPad() { return uzMidPad; },
    get bmPadBase() { return bmPadBase; }, set bmPadBase(v$) { bmPadBase = v$; },
    get bmPadKey() { return bmPadKey; }, set bmPadKey(v$) { bmPadKey = v$; },
    get bmPadV() { return bmPadV; }, set bmPadV(v$) { bmPadV = v$; }, get uzMidLay() { return uzMidLay; }, uzMid, uzLay, uzGeo,
    uiZoomPad, uiZoomPadPx, feedFit, feedOff, feedGet, feedSet, feedNext, feedRoom, feedModeAt, get feedMode() { return feedMode; }, get feedRpx() { return feedRpx; },
    FEED_DEF, FEED_STEP, FEED_MAX, FEED_MIN, FEED_COL, COLS_PAD, FIELD_GAP, fieldGap, fieldMid, colsOff, colsSet, zoomMenuItems,
    zoomBuild, padRows, padsVal, shotRow, shotOpen,
  }));
})();
