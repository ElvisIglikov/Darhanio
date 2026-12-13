// feat/bookmarks-3.js — закладки в ленте, часть 3 из 5: ось справа, значки у мест, колонка плиток, перетаскивание; шаг цикла bmSync.
// Распил-2 раздела «62. Закладки в ленте»; данные — feat/bookmarks.js, меню — bookmarks-2.js выше.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/39-html.css, css/52-fullview.css, css/59-bookmarks.css, css/62-bookmarks.css.
// Опоры: D.SEL, D.feedRows, D.html, D.qsAll, D.signal, D.t,
//   feat/bookmarks.js (D.bm.BM_KEY, D.bm.BM_SVG, D.bm.BM_NUM +11),
//   feat/uizoom-2.js (D.uizoom.bmPadKey, D.uizoom.bmPadV, D.uizoom.feedOff +10),
//   feat/bookmarks-5.js (D.bm.bmGo, D.bm.bmWheelFwd, D.bm.bmZr +3),
//   feat/uizoom.js (D.uizoom.uz, D.uizoom.SHOW_SB, D.uizoom.uzHeadSize +1),
//   feat/sync.js (D.sync.rowId, D.sync.rowIdx, D.sync.SYNC_SCROLLER),
//   feat/bookmarks-2.js (D.bm.bmHoverPlace, D.bm.bmMenu), feat/html-panel.js (D.hv.hv, D.hv.HIDE_SB),
//   feat/bookmarks-4.js (D.bm.bmFragSave, D.bm.bmTip), feat/file-nums.js (D.cn.NUM_KEY, D.cn.numCfg),
//   feat/dock.js (D.dock.onCode), feat/html.js (D.hv.HV_SCOPE), feat/viewer-8.js (D.viewer.numSet).
// Зовут: feat/bookmarks-5.js ×6, feat/bookmarks-2.js ×5, feat/uizoom.js ×2, feat/bookmarks-4.js ×2,
//   feat/bookmarks.js ×1.
// Отдаёт D.bm: headEnd, bmHeadBtns, bmSync, bmPlace, bmAxis, bmBusy, bmLayerEl, bmLeft, bmSideSet, bmIcons, bmRiLive,
//   bmPosLive, bmSide, bmFragIdx.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - раскладка закладок на экране — одним файлом: где ось (bmAxis), что на ней занято (столбик шапки), где значок у
//     места, где плитка. Ищешь «закладки налезли на кнопки шапки», «колонка справа/слева», «отступ справа у ленты»,
//     «плитку не перетащить», «две четвёртые закладки» — здесь.
//   - закладки — под столбиком кнопок шапки справа, на поле ввода не налезают; последнее слово важнее
//     но сторона по умолчанию — справа.
//   - одна закладка N — один значок: у места, если оно в кадре, иначе плитка сверху.
//   - bmPlace — каждый кадр обновления (шаг цикла bmSync, core/loop.js) и прокрутки; он же пересчитывает полосу
//     (D.bm.bmZr, bookmarks-5.js) и значок наведения (bookmarks-2.js).
//   - список bmfrag-index (bmFragIdx) читается здесь, при загрузке, на прежнем месте: им пользуется bmPlace (место
//     старой закладки попало в DOM — сохранить фрагмент), превью (bookmarks-4.js) — через D.bm.bmFragIdx.
// Камни:
//   - ось — зеркало оси луп (D.uizoom.uz): нет колонки луп — нет оси, закладки не рисуются.
//   - поле справа у ленты (bmPadFit) меряется без нашего поля при той же раскладке (D.uizoom.uzLay): мерить заново после
//     него нельзя — поле росло бы само по себе. Смена чата при той же геометрии (D.uizoom.uzGeo) — поле не снимаем: держим,
//     пока ленты нет, и сверяем её коробку с прежней (bmPadTr, r7-dergane3) — иначе лента сужалась через кадр.
//   - столбик шапки — по видимым кнопкам (bmHeadBtns), не по рамке группы: у claude.ai рамка бывает шире кнопок.
//   - перетаскивание — translate, не transform: у плиток колонки transform: none !important (CSS 42).
// Проверка: tools/test/zones/zakladki/zakladki.js (ось справа), zones/levaya/ (колонка луп); подробно —
//   docs/resheniya/zakladki.md.
// Образец вызова: D.bm.bmPlace() — перерисовать значки и плитки; D.bm.headEnd() — группа кнопок шапки в полном просмотре.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/59-bookmarks.css, css/62-bookmarks.css.
// Опоры: D.SEL, D.feedRows, D.html, D.qsAll, D.signal,
//   feat/uizoom-2.js (D.uizoom.bmPadKey, D.uizoom.bmPadV, D.uizoom.uzMidR +5),
//   feat/bookmarks-5.js (D.bm.bmGo, D.bm.bmWheelFwd, D.bm.bmZr +3),
//   feat/uizoom.js (D.uizoom.uz, D.uizoom.SHOW_SB, D.uizoom.uzHeadSize +1),
//   feat/html.js (D.hv.HV_SCOPE, D.hv.hv, D.hv.HIDE_SB), feat/bookmarks.js (D.bm.bmBoxMem, D.bm.bmCache),
//   feat/sync.js (D.sync.rowIdx, D.sync.SYNC_SCROLLER), feat/bookmarks-4.js (D.bm.bmFragSave, D.bm.bmTip),
//   feat/file-nums.js (D.cn.NUM_KEY, D.cn.numCfg), feat/dock.js (D.dock.onCode), feat/viewer-2.js (D.viewer.numSet).
// Зовут: feat/bookmarks-2.js ×5, feat/uizoom.js ×2, feat/bookmarks.js ×1, feat/bookmarks-4.js ×1,
//   feat/bookmarks-5.js ×1.
// Отдаёт D.bm: headEnd, bmHeadBtns, bmSync, bmPlace, bmAxis, bmBusy, bmLayerEl, bmLeft, bmSideSet, bmIcons, bmRiLive,
//   bmPosLive, bmSide, bmFragIdx.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal } = D;
  const { BM_KEY, BM_SVG, BM_NUM, bmList, bmSave, bmBox, bmY, bmFind, bmNumFix, bmCmp, bmReorder, bmDelUndo,
    bmHoverPlace, bmMenu } = D.bm;

  /* Ось закладок справа: зеркало оси луп — от правого края чата до оси столько же, сколько
     слева от края чата до лупы; лента справа уже (текст ближе к краю) — посередине между правым краем текста (uzMid) и
     краем чата. Верх — в ряд с «+»; в полном просмотре (раздел 53) кнопки шапки стоят столбиком на той же оси (их отступ
     справа — тот же, CSS 53, --eo-ax-r), закладки — под ними. Плитки, значки у мест, приглашения, свечение — на этой оси;
     лупы и номера HTML — слева. x, t — px страницы, w, h — размер кнопки колонки луп. */
  /* ось — всегда зеркало оси луп. Было — текст ленты заходил на зеркало, и ось уезжала к краю чата
     (посередине между текстом и краем). Теперь текст отступает сам: справа от текста до колонки — тот же зазор, что слева
     от колонки луп до текста (bmPadFit — поле справа у панели чата, как --eo-hvt-pad слева). */
  function bmAxis(hasMarks = bmList().length > 0) {
    if (!D.uizoom.uz || D.uizoom.uz.box.hidden || !D.dock.onCode()) { D.uizoom.bmPadKey = ''; if (D.uizoom.bmPadV) bmPadSet(0); D.uizoom.feedOff(); return null; }
    const p = document.querySelector(D.hv.HV_SCOPE)?.getBoundingClientRect(), c = D.uizoom.uz.in.getBoundingClientRect();
    if (!p?.width || !c.width) return null;
    const cx = c.left + c.width / 2;
    let x = cx >= p.left ? p.right - (cx - p.left) : null;
    // r11-lenta: колонка закладок справа — только при закладках (или столбике кнопок шапки в полном просмотре); нет —
    // поля ленты (feedFit) справа без неё, текст шире, поле под закладки (bmPadFit) не ставим.
    // r20-masshtab: колонки скрыты (масштаб от 140 % или выбор человека, D.uizoom.colsOff) — колонки закладок в поле нет:
    // плитки плавают поверх края посередине узкого поля (как значок «добавить закладку» без колонки), поле под них не ставим.
    const bmCol = (hasMarks || !!headEnd()) && !D.uizoom.colsOff();
    if (x != null && !html.classList.contains('eo-hv-side')) D.uizoom.feedFit(p, c.width, bmCol); else D.uizoom.feedOff();
    // Без колонки значок «добавить закладку» по наведению — на зеркале луп; правое поле уже колонки — посередине поля.
    // r23-simmetriya (замер r23-bystro: «23%» в 41 px от левого края, столбик кнопок — в 18): колонки скрыты —
    // не середина поля: оно наше (COLS_PAD, 26 px), а текст claude.ai по центру стоит дальше (в 1440 — 352 px), ось
    // уходила к краю окна (--eo-ax-r упирался в 4 px). Лупы слева — посередине до текста; справа — их зеркало, как с колонками.
    if (x != null && !bmCol && !D.uizoom.colsOff() && html.classList.contains('eo-feed-m') && D.uizoom.feedRpx < p.right - x + c.width / 2) x = p.right - D.uizoom.feedRpx / 2;
    if (x == null) { x = ((D.uizoom.uzMidR ?? p.right - 2 * c.width) + p.right) / 2; D.uizoom.bmPadKey = ''; if (D.uizoom.bmPadV) bmPadSet(0); } // колонка луп не в чате (меню открыто) — как было
    else if (!bmCol) { D.uizoom.bmPadKey = ''; if (D.uizoom.bmPadV) bmPadSet(0); }
    else {
      /* зазор слева — от того, что стоит левее текста. При просмотре HTML рядом это край
         панели, а не колонка луп: мерили от луп через всю панель, и поле справа (зеркало) съедало ленту до нуля. */
      const hr = html.classList.contains('eo-hv-side') ? D.hv.hv?.box.getBoundingClientRect().right : null;
      const edge = hr > c.right && D.uizoom.uzMidL != null && hr <= D.uizoom.uzMidL ? hr : c.right;
      const gap = D.uizoom.uzMidL != null ? Math.max(6, D.uizoom.uzMidL - edge) : 6;
      // Колонка луп левее панели или под ней (claude.ai прячет меню — чат шире, луп остаётся на месте): зеркало её места
      // в панели чата легло бы на текст. Ось — от края чата на тот же зазор, что от панели до текста.
      // r7-otstup: но не
      // глубже зеркала луп — при просмотре слева лупы у края окна (12 px), а ось стояла на зазоре панель–текст (54 px):
      // пустая полоса справа от рейки. Зеркало ближе к краю — ось на нём, отступы слева и справа одинаковые.
      if (edge === hr) x = Math.max(x, p.right - gap - c.width / 2);
      bmPadFit(x - c.width / 2 - gap, p);
    }
    let t = c.top;
    // кнопка панели с числом недели стоит над «+» — верх ленточки первой плитки
    // (тень пути 1.95 из 16 у значка 18 в плитке высотой с лупу) — по верху рамки числа (15 px по центру кнопки, CSS 9б)
    // или, без числа, по верху родного значка кнопки.
    // WF2 (Г5а): кнопка «Показать боковую панель» — из памяти D.qsAll по ключу weekCorner (limits.js: оба вида кнопки —
    // подпись «Показать» ↔ «Скрыть» меняется у той же кнопки, её смену память не видит). Было — поиск по документу каждый
    // кадр, а при открытой панели такой кнопки нет — обход всех узлов (0,5 мс на круг lenta-4000).
    const sb = D.qsAll(`${D.uizoom.SHOW_SB}, ${D.hv.HIDE_SB}`).find((e) => e.isConnected && e.matches(D.uizoom.SHOW_SB)), sr = sb?.getBoundingClientRect();
    if (sr?.height && sr.bottom <= c.top + 1 && Math.abs(sr.left + sr.width / 2 - cx) < c.width) {
      const z = sr.height / (sb.offsetHeight || sr.height), ic = sb.querySelector('[data-cds="Icon"]')?.getBoundingClientRect();
      const line = sb.hasAttribute('data-eo-wpct') ? sr.top + sr.height / 2 - 7.5 * z : ic?.height ? ic.top : sr.top;
      t = line - (c.height - 18 * z) / 2 - (1.95 * 18 / 16) * z;
    }
    const te = headEnd(); // не false: false?.x() падает
    const tr = te?.getBoundingClientRect();
    if (tr?.height) {
      // столбик кнопок шапки ставим по видимым кнопкам, а не по рамке
      // группы (у claude.ai рамка бывает шире кнопок или кнопки вылезают за её низ — «⋯» вставал на первую плитку).
      // Центр кнопок — на оси.
      const hb = bmHeadBtns(te);
      const mid = hb.length ? hb.map((q) => q.left + q.width / 2).sort((a, b) => a - b)[hb.length >> 1] : tr.left + tr.width / 2;
      const v = `${Math.max(4, Math.round(document.documentElement.clientWidth - tr.right + mid - Math.round(x)))}px`; // right — от края без полосы прокрутки
      if (html.style.getPropertyValue('--eo-ax-r') !== v) html.style.setProperty('--eo-ax-r', v);
      // плитки — сразу под столбиком, тем же шагом, что его кнопки.
      const bot = Math.max(tr.bottom, ...hb.map((q) => q.bottom), ...bmHeadMore().map((q) => q.bottom));
      if (tr.left < x + c.width / 2 && tr.right > x - c.width / 2) t = Math.max(t, bot + (D.uizoom.uzHeadSize()?.gap ?? 6));
    } else if (html.style.getPropertyValue('--eo-ax-r')) html.style.removeProperty('--eo-ax-r');
    return { x: Math.round(x), t, w: c.width, h: c.height };
  }
  // Группа кнопок шапки справа — только в полном просмотре (столбик), иначе null (не false: false?.x() падает).
  function headEnd() { return html.classList.contains('eo-full') ? document.querySelector(`${D.hv.HV_SCOPE} .epitaxy-titlebar .epitaxy-titlebar-end`) : null; }
  // Видимые кнопки столбика шапки (полный просмотр): у каждой своя рамка — по ним ось и низ столбика.
  function bmHeadBtns(te) {
    const out = [];
    for (const b of te?.querySelectorAll(SEL.btn) || []) {
      const q = b.getBoundingClientRect();
      if (q.width > 4 && q.height > 4 && b.checkVisibility({ opacityProperty: true, visibilityProperty: true })) out.push(q);
    }
    return out;
  }
  /* (снимок: «многоточие наложилось на закладку первую… панель закладок… многоточие не учитывает»):
     галочка меню названия (у claude.ai теперь «•••», [data-title-caret]) и папка встают в столбик под кнопками шапки
     (CSS 52, --eo-fv-c/--eo-fv-f), но в группу шапки не входят — плитки и полоса закладок шли сразу под группой, на них. */
  function bmHeadMore() {
    const out = [];
    for (const e of document.querySelectorAll(SEL.headMore)) {
      const q = e.getBoundingClientRect();
      if (q.width > 4 && q.height > 4 && e.checkVisibility({ visibilityProperty: true })) out.push(q);
    }
    return out;
  }
  signal.addEventListener('abort', () => { html.style.removeProperty('--eo-ax-r'); bmPadSet(0); });
  const BM_PAD_TEXT = 300; // bmPadFit: текст ленты с полем под закладки — не уже, px
  /* Поле справа у ленты и колонки поля ввода (CSS 42, html.eo-bm-pad; не у панели — полоса прокрутки у края):
     правый край текста (uzMidR) — не правее limit. Нужное поле —
     по замеру без нашего поля (uzMidPad 0) при этой раскладке (окно, место и ширина панели, чат): после него не мерим
     заново, иначе поле, что ленту не сдвинуло, росло бы само по себе. Раскладка сменилась — поле снять, замерить, поставить.
     Свои поля ленты и колонки поля claude.ai (bmPadBase) сохраняем. */
  /* r7-dergane3 (жалоба на дёрганье при смене чата): в ключе раскладки — адрес чата. На смене чата поле снималось,
     лента приходила без него и через кадр сужалась (502 → 468 px), лупы сдвигались на 7 px. Теперь при той же геометрии
     (окно, панель, отступ HTML — D.uizoom.uzGeo) поле держим, пока ленты нет; пришла — сверяем её коробку с полем с
     прежней (bmPadTr): та же — поле годится, ключ — новый чат; другая — снять и замерить, как прежде. */
  let bmPadGeo = '', bmPadTr = ''; // геометрия, при которой мерили поле; коробка ленты с полем (лево, ширина)
  const bmPadTrBox = () => {
    const r = document.querySelector(D.hv.HV_SCOPE)?.querySelector(SEL.feed)?.getBoundingClientRect();
    return r?.width > 40 ? `${Math.round(r.left)},${Math.round(r.width)}` : '';
  };
  function bmPadFit(limit, p) {
    const lay = D.uizoom.uzLay(p);
    if (lay === D.uizoom.bmPadKey) { if (D.uizoom.bmPadV && !bmPadTr) bmPadTr = bmPadTrBox(); return; }
    if (D.uizoom.bmPadV) {
      if (bmPadTr && bmPadGeo === D.uizoom.uzGeo(p) && /^\/code\/session_/.test(location.pathname)) {
        const tr = bmPadTrBox();
        if (!tr) return; // ленты нового чата ещё нет — поле держим
        if (tr === bmPadTr) { D.uizoom.bmPadKey = lay; return; }
      }
      bmPadSet(0); return; // замер — без нашего поля
    }
    if (D.uizoom.uzMidR == null || D.uizoom.uzMidPad || D.uizoom.uzMidLay !== lay) return; // замера без поля при этой раскладке ещё нет
    D.uizoom.bmPadKey = lay;
    bmPadGeo = D.uizoom.uzGeo(p);
    // (снимки 9, 12: «текст столбиком»): поле не сужает текст ленты уже BM_PAD_TEXT — в узком чате (просмотр
    // HTML рядом при правой панели) закладкам хватает и меньшего зазора, а строки нужны читаемые.
    const want = Math.round(Math.min(D.uizoom.uzMidR - limit, D.uizoom.uzMidL != null ? D.uizoom.uzMidR - D.uizoom.uzMidL - BM_PAD_TEXT : Infinity));
    if (want >= 2) bmPadSet(want);
  }
  function bmPadSet(v) {
    const p = document.querySelector(D.hv.HV_SCOPE);
    bmPadTr = ''; // коробку ленты с этим полем запомнит bmPadFit в следующем кадре
    if (!v || !p) {
      D.uizoom.bmPadV = 0;
      if (html.classList.contains('eo-bm-pad')) { html.classList.remove('eo-bm-pad'); html.style.removeProperty('--eo-bm-pad-s'); html.style.removeProperty('--eo-bm-pad-c'); }
      return;
    }
    const pr = (e) => (e ? parseFloat(getComputedStyle(e).paddingRight) || 0 : 0);
    if (!D.uizoom.bmPadV) D.uizoom.bmPadBase = [pr(p.querySelector(SEL.scroller)), pr(p.querySelector(SEL.promptCol))]; // наш класс ещё не стоит — поля claude.ai
    D.uizoom.bmPadV = v;
    html.style.setProperty('--eo-bm-pad-s', `${Math.round(D.uizoom.bmPadBase[0] + v)}px`);
    html.style.setProperty('--eo-bm-pad-c', `${Math.round(D.uizoom.bmPadBase[1] + v)}px`);
    // WF1 09.12 (доводка Г2, как 2.6): add() уже стоящего класса всё равно пишет атрибут class (запись наблюдателям) —
    // на каждом кадре; ставим только при перемене.
    if (!html.classList.contains('eo-bm-pad')) html.classList.add('eo-bm-pad');
  }
  // Занятое на оси: плитки и столбик кнопок шапки (полный просмотр) — значки и приглашения туда не встают.
  const bmHeadBusy = () => {
    const te = headEnd();
    return te ? [te.getBoundingClientRect(), ...bmHeadBtns(te), ...bmHeadMore()] : [];
  };
  const bmBusy = () => [...(bmSide && !bmSide.hidden ? [...bmSide.children].map((c) => c.getBoundingClientRect()) : []), ...bmHeadBusy()];
  // Значки напротив мест — по оси закладок справа (bmAxis), там, где её не занимают плитки и кнопки шапки.
  let bmLayer = null;
  const bmIcons = new Map(); // id закладки → значок
  const bmRiLive = new Map(); // id закладки → номер её строки в ленте этой вкладки, когда видели последний раз
  const bmPosLive = new Map(); // id закладки → { y, h, sh }: где был блок в ленте (от её верха) и высота ленты тогда
  // id закладок с сохранённым фрагментом ленты (bmfrag-index). Место старой закладки попало в DOM (прокрутка,
  // догрузка) — фрагмент сохраняем сразу: превью будет и в другом чате, и когда строку лента выгрузит.
  let bmFragIdx = null;
  chrome.storage.local.get('bmfrag-index', (r) => { void chrome.runtime.lastError; bmFragIdx = new Set(r?.['bmfrag-index'] || []); }); // при запуске связь с расширением есть
  function bmLayerEl() {
    if (bmLayer) return bmLayer;
    bmLayer = document.createElement('div');
    bmLayer.className = 'eo-bm-ui';
    document.body.append(bmLayer);
    signal.addEventListener('abort', () => { bmLayer?.remove(); bmLayer = null; bmIcons.clear(); });
    return bmLayer;
  }
  function bmMark(id) {
    const b = document.createElement('button');
    b.type = 'button';
    b.tabIndex = -1;
    b.className = 'eo-bm';
    b.dataset.on = '';
    // нажатие — переход к месту, как у плитки; снять — × при наведении (как у плитки) и меню.
    b.innerHTML = '<svg></svg>';
    const x = document.createElement('span');
    x.className = 'eo-hvt-x';
    x.setAttribute('role', 'button');
    x.dataset.eoTip = D.t('Удалить закладку', 'Delete bookmark');
    x.textContent = '✕';
    x.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); bmDelUndo(b.dataset.id, b); });
    b.append(x);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); D.bm.bmGo(b.dataset.id); });
    b.addEventListener('contextmenu', (e) => { if (e.shiftKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); bmMenu(b, b.dataset.id); }); // то же меню, что у плитки; с Shift/Option — меню Chrome (правило 13)
    b.addEventListener('wheel', D.bm.bmWheelFwd, { passive: false }); // колесо над значком — в ленту
    b.dataset.id = id;
    bmLayerEl().append(b);
    return b;
  }
  function bmPlace() {
    if (signal.aborted) return;
    if (bmScrollRaf != null) { cancelAnimationFrame(bmScrollRaf); bmScrollRaf = null; }
    D.bm.bmBoxMem = null; // кадр обновления и прокрутки — рамку ленты меряем заново (bmBox)
    const list = bmList();
    if (bmNumFix(list) && bmSave(list)) return; // при отказе записи рисуем номера из памяти
    const sorted = [...list].sort(bmCmp);
    const num = new Map(sorted.map((b) => [b.id, b.k])); // номер — свой у закладки, не место в порядке
    const ax = bmAxis(list.length > 0);
    const seen = new Set();
    const at = new Map(); // id → y места, что в кадре и не под кнопками шапки
    if (ax && list.length) {
      // значки закладок напротив мест — цветом лупы (как остальные значки колонки), не синим.
      const c = D.uizoom.uz.box.style.getPropertyValue('--eo-uz-c'), ls = bmLayerEl().style;
      if (ls.getPropertyValue('--eo-uz-c') !== c) { if (c) ls.setProperty('--eo-uz-c', c); else ls.removeProperty('--eo-uz-c'); }
      const x = ax.x;
      const head = bmHeadBusy();
      const rows = D.feedRows(); // WF2 (Г5а): строки лент из памяти core/ns.js, а не поиск по документу каждый кадр
      // Один проход до последней найденной закладки. У одного ключа бывает несколько строк —
      // оставляем их в порядке DOM, пока bmFind не найдёт нужный блок. За кадр ссылки не уходят.
      const byRid = list.length > 1 ? new Map(list.map((b) => [b.rid, []])) : null;
      let next = 0;
      for (const bm of list) {
        const same = byRid?.get(bm.rid);
        let f = bmFind(bm, same || rows);
        while (same && !f && next < rows.length) {
          const row = rows[next++], group = byRid.get(D.sync.rowId(row));
          if (!group) continue;
          group.push(row);
          if (group === same) f = bmFind(bm, [row]);
        }
        if (!f?.s) continue; // строка вне прокрутчика (строки теперь из D.feedRows) — места нет
        // Номер строки сдвигается, когда claude.ai догружает старую историю сверху, — держим свежим (в памяти вкладки:
        // у других вкладок своя догрузка): по нему переход выбирает сторону поиска.
        bmRiLive.set(bm.id, D.sync.rowIdx(f.row));
        // И место блока в ленте — переход прыгает сразу туда, не дожидаясь, пока строку отрисуют.
        const er = f.el.getBoundingClientRect(), box = bmBox(f.s);
        bmPosLive.set(bm.id, { y: f.s.scrollTop + er.top - box.sTop, h: er.height, sh: f.s.scrollHeight });
        const y = bmY(f.el, er);
        let btn = bmIcons.get(bm.id);
        if (!btn) { btn = bmMark(bm.id); bmIcons.set(bm.id, btn); }
        // Раз за появление места. Если строк с закладками больше 150, сохранение одной вытесняет другую —
        // без этой отметки следующий кадр сохранял её обратно и так по кругу.
        if (bmFragIdx && !btn.eoFragChecked) {
          btn.eoFragChecked = true;
          if (!bmFragIdx.has(bm.id)) { bmFragIdx.add(bm.id); D.bm.bmFragSave(bm.id, f.row, f.el); }
        }
        // значок у места — того же размера, что плитка (18): «Верхняя четвёрка маленькая, нижняя большая».
        const n = String(num.get(bm.id));
        if (btn.dataset.n !== n) { btn.dataset.n = n; btn.firstChild.outerHTML = BM_NUM(+n, 18); }
        const tip = D.t(`Закладка: ${bm.name}`, `Bookmark: ${bm.name}`);
        if (btn.dataset.eoTip !== tip) { btn.dataset.eoTip = tip; btn.setAttribute('aria-label', tip); }
        if (y >= box.t + 12 && y <= box.b - 32 && !head.some((r) => r.height && y + 14 > r.top && y - 14 < r.bottom && x + 14 > r.left && x - 14 < r.right)) at.set(bm.id, y);
        seen.add(bm.id);
      }
    }
    /* закладка N — один элемент: место в кадре — значок у места, иначе — плитка в колонке сверху (плитки —
       по порядку, без пропусков; номер — общий). Два места ближе размера значка («наложение закладок») — значок у
       верхнего, второе — плиткой. Значок, на который легла колонка плиток, — тоже плиткой: колонка растёт, сверяем снова. */
    const vis = new Set();
    let last = -Infinity;
    for (const [id, y] of [...at].sort((a, b) => a[1] - b[1])) if (y - last >= 26) { vis.add(id); last = y; }
    for (let i = 0; i <= list.length; i++) {
      bmTiles(sorted.filter((b) => !vis.has(b.id)), ax, num);
      if (!vis.size) break;
      const tr = bmSide && !bmSide.hidden ? [...bmSide.children].map((t) => t.getBoundingClientRect()) : [];
      let moved = false;
      // колонка слева значки у мест на оси справа не накрывает — по x тоже
      for (const id of vis) { const y = at.get(id); if (tr.some((r) => r.height && y + 14 > r.top - 4 && y - 14 < r.bottom + 4 && r.left < ax.x + 14 && r.right > ax.x - 14)) { vis.delete(id); moved = true; } }
      if (!moved) break;
    }
    if (ax) {
      const k = D.uizoom.stripK(); // значок на оси колонки — своего размера, как колонка
      for (const id of seen) {
        const btn = bmIcons.get(id), on = vis.has(id);
        if (btn.hidden === on) btn.hidden = !on;
        if (!on) continue;
        const l = `${Math.round(ax.x / k - 13)}px`, t = `${Math.round(at.get(id) / k - 13)}px`;
        if (btn.style.left !== l) btn.style.left = l;
        if (btn.style.top !== t) btn.style.top = t;
      }
    }
    for (const [id, btn] of bmIcons) if (!seen.has(id)) { btn.remove(); bmIcons.delete(id); }
    D.bm.bmZr = list.length ? D.bm.bmZone(D.feedRows()[0]?.closest(D.sync.SYNC_SCROLLER), ax) : null; // без закладок полосы и приглашений справа нет
    if (D.bm.bmZon) D.bm.bmZdraw();
    bmHoverPlace();
  }
  let bmScrollRaf = null;
  addEventListener('scroll', () => { bmScrollRaf ??= requestAnimationFrame(() => { bmScrollRaf = null; bmPlace(); }); }, { capture: true, passive: true, signal });
  signal.addEventListener('abort', () => { if (bmScrollRaf != null) cancelAnimationFrame(bmScrollRaf); });
  addEventListener('storage', (e) => { if (e.key === BM_KEY || e.key === D.cn.NUM_KEY) { D.bm.bmCache = null; bmPlace(); } }, { signal }); // NUM_KEY — сторона колонки

  /* колонка справа (по умолчанию) или слева под колонкой луп — пункты
     «Закладки справа / слева» в меню плитки (bmMenu); выбор — numCfg.bmAt (darhanio.num, общий для вкладок: событие storage
     NUM_KEY — bmPlace выше). */
  const bmLeft = () => D.cn.numCfg.bmAt === 'left';
  function bmSideSet(left) {
    D.viewer.numSet({ bmAt: left ? 'left' : 'right' });
    bmPlace();
  }
  /* Плитки закладок — своя колонка справа (.eo-bmc) на оси закладок (bmAxis), первая — по верху числа недели над «+»; по порядку (bmCmp).
     Вид — кнопки колонки луп; × при наведении, как у номера HTML. В колонке луп слева их больше нет, выбора «Где
     показывать» тоже. */
  const bmSideEls = new Map(); // id → плитка
  let bmSide = null; // колонка (.eo-bmc)
  // side — закладки без значка у места, уже по порядку; num — их общий номер 1…N.
  function bmTiles(list, ax, num) {
    let side = ax ? list : [];
    if (side.length && !bmSide) {
      bmSide = document.createElement('div');
      bmSide.className = 'eo-bmc';
      document.body.append(bmSide);
      signal.addEventListener('abort', () => { bmSide?.remove(); bmSide = null; bmSideEls.clear(); });
    }
    if (!bmSide) return;
    // Размер и цвет — лупы; места — в единицах полосы (колонка в полосе с zoom).
    const st = bmSide.style;
    const k = D.uizoom.stripK();
    // справа — под столбиком кнопок шапки (ax.t; без него — по верху числа недели), слева — под колонкой луп и
    // номерами HTML. Вниз — до поля ввода, если оно под колонкой, и до низа окна: плиток, что легли бы на поле
    // («пересечение и наложение», снимок 104), нет — все закладки есть в «Все закладки…».
    let cx = 0, top = 0;
    if (side.length) {
      const gap = (parseFloat(D.uizoom.uz.box.style.getPropertyValue('--eo-uz-g')) || 6) * k;
      cx = ax.x; top = ax.t;
      if (bmLeft()) {
        const u = D.uizoom.uz.box.getBoundingClientRect(), c = D.uizoom.uz.in.getBoundingClientRect();
        cx = c.left + c.width / 2;
        let bot = u.bottom;
        for (const h of document.querySelectorAll('.eo-hvt')) {
          const q = h.getBoundingClientRect();
          if (q.height > 4 && q.left < cx && q.right > cx && q.top >= u.top) bot = Math.max(bot, q.bottom);
        }
        top = bot + gap;
      }
      const pr = (D.qsAll(SEL.prompt).find((el) => el.isConnected && el.matches(SEL.prompt)) || document.querySelector(SEL.prompt))?.getBoundingClientRect();
      let lim = innerHeight - 8;
      if (pr?.height && pr.bottom > top && pr.left < cx + ax.w / 2 && pr.right > cx - ax.w / 2) lim = Math.min(lim, pr.top - gap);
      side = side.slice(0, Math.max(0, Math.floor((lim - top + gap) / (ax.h + gap))));
    }
    bmTileRow(bmSideEls, side, null, bmSide, num);
    if (bmSide.hidden !== !side.length) bmSide.hidden = !side.length;
    if (!side.length) return;
    const v = { left: `${Math.round(((cx - ax.w / 2) / k) * 10) / 10}px`, top: `${Math.round((top / k) * 10) / 10}px` };
    for (const k of ['--eo-uz-w', '--eo-uz-h', '--eo-uz-c', '--eo-uz-g', '--eo-uz-i']) v[k] = D.uizoom.uz.box.style.getPropertyValue(k);
    for (const [k, x] of Object.entries(v)) if (st.getPropertyValue(k) !== x) { if (x) st.setProperty(k, x); else st.removeProperty(k); }
  }
  // Плитки одного места: лишние убрать, нужные — по порядку после after (колонка луп) или в box (своя колонка).
  function bmTileRow(map, sorted, after, box, num) {
    const want = new Set(sorted.map((b) => b.id));
    for (const [id, b] of map) if (!want.has(id)) { b.remove(); map.delete(id); }
    let prev = after, i = 0;
    for (const bm of sorted) {
      let b = map.get(bm.id);
      if (!b) { b = bmTileMake(); map.set(bm.id, b); }
      b.eoBm = bm;
      const label = D.t(`Закладка: ${bm.name}`, `Bookmark: ${bm.name}`);
      if (b.getAttribute('aria-label') !== label) b.setAttribute('aria-label', label);
      const cls = `${D.uizoom.uz.in.className} eo-bmt`;
      if (b.className !== cls) b.className = cls;
      const n = String(num?.get(bm.id) ?? ++i);
      if (b.dataset.n !== n) { b.dataset.n = n; b.querySelector('svg').outerHTML = BM_NUM(+n, 18); }
      if (prev) { if (prev.nextElementSibling !== b) prev.after(b); } else if (b.parentElement !== box || b.previousElementSibling) box.prepend(b);
      prev = b;
    }
  }
  function bmTileMake() {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = BM_SVG(true, 18);
    const x = document.createElement('span');
    x.className = 'eo-hvt-x';
    x.setAttribute('role', 'button');
    x.dataset.eoTip = D.t('Удалить закладку', 'Delete bookmark');
    x.textContent = '✕';
    x.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); bmDelUndo(b.eoBm.id, b); });
    b.append(x);
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); D.bm.bmTip(null); D.bm.bmGo(b.eoBm.id); });
    b.addEventListener('contextmenu', (e) => { if (e.shiftKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); D.bm.bmTip(null); bmMenu(b, b.eoBm.id); }); // с Shift/Option — меню Chrome (правило 13 docs/STANDART.md)
    b.addEventListener('pointerenter', () => D.bm.bmTip(b));
    b.addEventListener('pointerleave', () => D.bm.bmTip(null));
    b.addEventListener('pointerdown', (e) => { if (e.button === 0 && !e.target.closest('.eo-hvt-x')) bmDragStart(b, e); });
    return b;
  }
  // Перетаскивание плитки по вертикали: потянул дальше 5 px — плитка едет за мышью, соседи раздвигаются; отпустил —
  // новый порядок. Нажатие без движения — как было (переход).
  function bmDragStart(b, e) {
    const box = b.parentElement, y0 = e.clientY;
    let on = false, tiles = [], cs = [], h = 0, to = -1;
    const move = (ev) => {
      const dy = ev.clientY - y0;
      if (!on) {
        if (Math.abs(dy) < 5) return;
        on = true;
        tiles = [...box.querySelectorAll(':scope > .eo-bmt')];
        cs = tiles.map((t) => { const q = t.getBoundingClientRect(); return q.top + q.height / 2; });
        const r = b.getBoundingClientRect();
        h = r.height + 6;
        b.setAttribute('data-eo-drag', '');
        D.bm.bmTip(null);
      }
      b.style.translate = `0 ${dy}px`; // не transform: у плиток колонки transform: none !important (CSS 42)
      const from = tiles.indexOf(b), my = b.getBoundingClientRect();
      const mid = my.top + my.height / 2;
      to = from;
      tiles.forEach((t, i) => {
        if (t === b) return;
        const c = cs[i];
        let sh = 0;
        if (i > from && mid > c) { sh = -h; to = Math.max(to, i); }
        if (i < from && mid < c) { sh = h; to = Math.min(to, i); }
        t.style.translate = sh ? `0 ${sh}px` : '';
      });
    };
    const up = () => {
      removeEventListener('pointermove', move, true);
      removeEventListener('pointerup', up, true);
      removeEventListener('pointercancel', up, true);
      if (!on) return;
      const stop = (c) => { c.preventDefault(); c.stopPropagation(); };
      addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', stop, true), 0);
      b.removeAttribute('data-eo-drag');
      for (const t of tiles) t.style.translate = '';
      const from = tiles.indexOf(b);
      if (to < 0 || to === from) return;
      const ids = tiles.map((t) => t.eoBm.id);
      ids.splice(to, 0, ...ids.splice(from, 1));
      // закладки со значком у места плиток не имеют — их места в порядке не трогаем, плитки — по своим местам.
      const all = bmList().sort(bmCmp).map((x) => x.id);
      let j = 0;
      bmReorder(location.pathname, all.map((id) => (ids.includes(id) ? ids[j++] : id)));
    };
    // WF1 09.12 (Г2 2.7): signal — копию сменили посреди тяги: без него pointerup старой копии писал порядок плиток
    // в localStorage поверх новой. removeEventListener в up() снимает их как раньше (capture тот же).
    addEventListener('pointermove', move, { capture: true, signal });
    addEventListener('pointerup', up, { capture: true, signal });
    addEventListener('pointercancel', up, { capture: true, signal });
  }
  function bmSync() { bmPlace(); }
  Object.defineProperties(D.bm, Object.getOwnPropertyDescriptors({
    headEnd, bmHeadBtns, bmSync, bmPlace, bmAxis, bmBusy, bmLayerEl, bmLeft, bmSideSet, bmIcons, bmRiLive, bmPosLive,
    get bmSide() { return bmSide; }, get bmFragIdx() { return bmFragIdx; },
  }));
})();
