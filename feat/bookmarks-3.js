// feat/bookmarks-3.js — закладки в ленте, часть 3 из 5: ось справа, значки у мест, колонка плиток, перетаскивание; шаг цикла bmSync.
// Распил-2 раздела «62. Закладки в ленте»; данные — feat/bookmarks.js, меню — bookmarks-2.js выше.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/39-html.css, css/59-bookmarks.css, css/62-bookmarks.css.
// Опоры: D.SEL, D.calm, D.emit, D.feedRows, D.html, D.moveN, D.outN, D.qsAll, D.signal, D.t,
//   feat/uizoom-2.js (D.uizoom.feedFit, D.uizoom.feedOff, D.uizoom.bmPadKey +13),
//   feat/bookmarks.js (D.bm.BM_KEY, D.bm.BM_SVG, D.bm.BM_NUM +11),
//   feat/uizoom.js (D.uizoom.uz, D.uizoom.SHOW_SB, D.uizoom.uzHeadSize +3),
//   feat/bookmarks-5.js (D.bm.bmGo, D.bm.bmWheelFwd, D.bm.bmZr +3),
//   feat/bookmarks-2.js (D.bm.bmHoverPlace, D.bm.bmMenu), feat/html-panel.js (D.hv.hv, D.hv.HIDE_SB),
//   feat/sync.js (D.sync.rowIdx, D.sync.SYNC_SCROLLER), feat/bookmarks-4.js (D.bm.bmFragSave, D.bm.bmTip),
//   feat/file-nums.js (D.cn.NUM_KEY, D.cn.numCfg), feat/dock.js (D.dock.onCode), feat/html.js (D.hv.HV_SCOPE),
//   feat/html-tiles-view.js (D.hv.uzShift), feat/viewer-8.js (D.viewer.numSet).
// Зовут: feat/bookmarks-5.js ×6, feat/bookmarks-2.js ×5, feat/uizoom.js ×2, feat/feed-polya.js ×2,
//   feat/bookmarks-4.js ×2, feat/bookmarks.js ×1.
// Отдаёт D.bm: headEnd, bmHeadBtns, bmSync, bmPlace, bmAxis, bmBusy, bmLayerEl, bmLeft, bmSideSet, bmIcons, bmRiLive,
//   bmPosLive, bmSide, bmFragIdx.
// Пишет в чужое: D.bm.bmBoxMem, D.bm.bmCache, D.bm.bmZr, D.uizoom.bmPadBase, D.uizoom.bmPadKey, D.uizoom.bmPadV.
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
//   feat/uizoom-2.js (D.uizoom.bmPadKey, D.uizoom.bmPadV, D.uizoom.uzMidR, D.uizoom.fieldGap, D.uizoom.fieldMid +5),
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
  /* (kosyaki, строка 4: наше поверх панели claude.ai): открыта «Панель активности» (в полном просмотре — карточка
     сверху справа, 308 × 274 при 1440) или другая боковая панель claude.ai у правого края чата — ось справа (столбик
     кнопок шапки, полоса расширений, закладки) встаёт левее её края, а не поверх; закрыта — у края, как было. Край — по
     геометрии, не по классам claude.ai: панель — то, что у правого края чата (не далее 16 px), не наше, не уже 120 px и
     не ниже 120 px, но уже 70 % чата (лента во всю ширину — не панель). p — рамка чата, rs — рамки найденного. */
  /* Левее панели меньше PANE_ROOM — не режем (кадры r43-full-stolbik, окно 700 с левой панелью: левее карточки 126 px,
     текст ленты 94 px, поле 78 px, подписи за полем): столбик, как прежде, поверх панели — лента и поле целы. */
  const PANE_ROOM = 400;
  function paneCut(p, rs) {
    let edge = p.right;
    for (const r of rs) {
      if (r.width >= 120 && r.width <= p.width * 0.7 && r.height >= 120 && r.right >= p.right - 16 && r.left - p.left >= PANE_ROOM) edge = Math.min(edge, r.left);
    }
    return edge;
  }
  // Рамки того, что лежит у правого края чата: сверху (где столбик кнопок), на трети и двух третях высоты.
  /* Меню, списки, окна и подсказки claude.ai (вынесены в body, [data-radix-popper-content-wrapper]) — не панель (ревью
     блокер: «⋯» внизу столбика в полном просмотре 1440 — меню у правого края ≥ 120 × 120 ставило --eo-pane-cut,
     лента сужалась, столбик уезжал из-под меню; закрыли — прыжок назад). Смотрим то, что под ними; список — как POP_SEL
     сторожа (tools/storozh-kosyakov.js overlay). */
  const PANE_POP = '[role="menu"], [role="listbox"], [role="dialog"], [role="tooltip"], [data-radix-popper-content-wrapper]';
  /* (замер lenta-4000: bmSync 27 мс из 63 мс кадра): поиск узла в точке у Chrome перебирает все строки ленты —
     4–9 мс на точку, первый после перемены страницы ещё дороже (~15 мс), три точки на каждый кадр, и пока пишется ответ —
     на каждый кадр ленты. Поэтому:
     - верхний узел — elementFromPoint (первый в стопке, у Chrome с памятью на ту же точку); вся стопка (elementsFromPoint,
       без памяти) — только когда верхний наш или меню (их пропускает поиск);
     - итог помним (paneMemo): та же рамка чата и окно, вне строк ленты ничего не менялось (D.outN, core/ns.js — панель,
       меню, шапка приходят туда), найденный узел на месте и всё ещё под точкой, прошло меньше PANE_TTL — точки не
       ищем, рамки берём у тех же узлов заново. Перемены внутри строк (пишется ответ) панель у края не двигают.
     - PANE_TTL — на переезд без перемен (переход CSS после перемены): итог, найденный, когда ключ (окно, рамка чата,
       outN) уже держался PANE_TTL (since — с какого мига ключ тот же), верен, пока ключ тот же. Иначе на наборе в
       длинном чате (полный кадр раз в FIELD_GAP 1000 мс, core/loop.js) срок истекал к каждому кадру, и каждый кадр
       набора на lenta-4000 заново искал точки (~12 мс). */
  const paneHit = (q) => !paneOurs(q) && !q.closest(PANE_POP);
  const PANE_TTL = 1000;
  let paneMemo = null; // { key, at, since, hits: [{ y, e, a }] }
  function paneRects(p) {
    const x = Math.min(p.right, document.documentElement.clientWidth) - 12;
    const key = [p.left, p.right, p.top, p.height, x].map(Math.round).join() + `|${D.outN}`;
    const m = paneMemo, now = performance.now();
    const under = (h) => { if (!h.e.isConnected) return false; const r = h.e.getBoundingClientRect(); return r.left <= x && r.right > x && r.top <= h.y && r.bottom > h.y; };
    if (m && m.key === key && (now - m.at < PANE_TTL || m.at - m.since >= PANE_TTL || m.mv === D.moveN && D.calm()) && m.hits.every(under)) return m.hits.map((h) => h.a.getBoundingClientRect());
    const hits = [];
    for (const y of [p.top + 40, p.top + p.height / 3, p.top + p.height * 2 / 3]) {
      const top = document.elementFromPoint(x, y);
      const e = !top ? null : paneHit(top) ? top : document.elementsFromPoint(x, y).find(paneHit);
      if (!e) continue;
      // Вверх, пока родитель уже чата: самая широкая рамка, что ещё не весь чат, — панель (или лента — её отсечёт paneCut).
      let a = e;
      while (a.parentElement && a.parentElement.getBoundingClientRect().width < p.width - 2) a = a.parentElement;
      hits.push({ y, e, a });
    }
    // Точка без узла (вне окна) — не помним: проверить «узел всё ещё под точкой» не по чему.
    // mv — D.moveN, если в миг поиска ничего не ехало (D.calm, core/ns.js): тот же и через срок — второй раз не ищем.
    paneMemo = hits.length === 3 ? { key, at: now, since: m?.key === key ? m.since : now, mv: D.calm() ? D.moveN : -1, hits } : null;
    return hits.map((h) => h.a.getBoundingClientRect());
  }
  /* Место ленты в панели чата — рамка без её полей (наши: HTML «Рядом» --eo-hv-pad, номера HTML --eo-hvt-pad, CSS 39).
     Сценарий shapka/rejka-sprava (0.8.547: рейка на 712 px, справа 699 вместо 6): при HTML рядом лента — правая часть
     панели (740…1439 при 1440, уже 70 % чата и в 482 px от его левого края) — paneCut принимал её за «Панель активности».
     Панель ищем и меряем в месте ленты: лента во всю его ширину — не панель. r — рамка панели, cs — её стиль. */
  const paneArea = (r, cs) => {
    const l = parseFloat(cs.paddingLeft) || 0, rr = parseFloat(cs.paddingRight) || 0;
    return { left: r.left + l, right: r.right - rr, top: r.top, bottom: r.bottom, width: r.width - l - rr, height: r.height };
  };
  function paneVar(k, v) { if (html.style.getPropertyValue(k) !== v) { if (v) html.style.setProperty(k, v); else html.style.removeProperty(k); } }
  // Наш узел (класс eo-… или id eo-…, darhanio… у него или у предка до body, как ours() сторожа; у html свои eo-full и
  // прочие — не в счёт).
  function paneOurs(q) {
    for (let a = q; a && a !== document.body && a !== html; a = a.parentElement) {
      if (a.id && /^(eo-|darhanio)/.test(a.id)) return true;
      for (const k of a.classList) if (k.startsWith('eo-')) return true;
    }
    return false;
  }
  let bmReLay = ''; // раскладка и поле под закладки, при которых замер текста повторяли в bmAxis (раз на перемену)
  function bmAxis() {
    /* колонки луп нет (ещё не
       встала при загрузке, спрятана под выехавшим меню) — поля ленты всё равно наши, свои у режима (feedFit без колонки,
       uizoom-2 feedModeAt); снимаем — только вне /code и при HTML рядом, как с колонкой. */
    if (!D.uizoom.uz || D.uizoom.uz.box.hidden || !D.dock.onCode()) {
      const pr = D.dock.onCode() && !html.classList.contains('eo-hv-side') ? document.querySelector(D.hv.HV_SCOPE)?.getBoundingClientRect() : null;
      if (pr?.width) D.uizoom.feedFit(pr, 0, false); else D.uizoom.feedOff();
      D.uizoom.bmPadKey = ''; if (D.uizoom.bmPadV) bmPadSet(0); paneVar('--eo-pane-cut', ''); paneVar('--eo-pane-pc', ''); paneVar('--eo-pane-pm', ''); if (html.classList.contains('eo-pane-pm')) html.classList.remove('eo-pane-pm'); return null; }
    const pe = document.querySelector(D.hv.HV_SCOPE), p0 = pe?.getBoundingClientRect(), c = D.uizoom.uz.in.getBoundingClientRect();
    const pa = p0?.width ? paneArea(p0, getComputedStyle(pe)) : null;
    const cut = pa?.width > 0 ? Math.min(p0.right, paneCut(pa, paneRects(pa))) : 0;
    const p = cut && cut < p0.right ? new DOMRect(p0.left, p0.top, cut - p0.left, p0.height) : p0;
    // Лента в полном просмотре — во всю ширину чата (CSS 52): её правый край — на край панели (--eo-pane-cut), как в окне
    // той же ширины, иначе текст по-прежнему уходит под панель и на столбик.
    const pc = p !== p0 && html.classList.contains('eo-full') ? `${Math.round(p0.right - cut)}px` : '';
    paneVar('--eo-pane-cut', pc);
    // Колонка поля ввода (и плашки над полем в ней) — по середине места левее панели, не левее края чата (--eo-pane-pc).
    const pcol = pc ? document.querySelector(`${D.hv.HV_SCOPE} ${SEL.promptCol}`) : null, pr = pcol?.getBoundingClientRect();
    const was = parseFloat(html.style.getPropertyValue('--eo-pane-pc')) || 0, nl = pr?.width ? pr.left - was : 0;
    // Колонка во всю ширину чата (поле — по середине внутри неё; макет tools/test/mocks): сдвиг упирается в край чата, и
    // поле стояло под текстом шире его на ширину панели (kosyaki, строка 2). Такой колонке — правый край на край панели
    // (--eo-pane-pm, CSS 52): поле встаёт по середине места левее панели, как лента. Уже чата — сдвиг, как было.
    const wasM = parseFloat(html.style.getPropertyValue('--eo-pane-pm')) || 0, wide = !!pr?.width && pr.width + wasM >= p0.width - 2;
    const pv = pr?.width && !wide ? `${Math.round(Math.min(0, Math.max(p0.left - nl, (p0.left + cut - pr.width) / 2 - nl)))}px` : '';
    paneVar('--eo-pane-pc', pv === '0px' ? '' : pv);
    paneVar('--eo-pane-pm', wide ? `${Math.round(p0.right - cut)}px` : '');
    if (html.classList.contains('eo-pane-pm') !== wide) html.classList.toggle('eo-pane-pm', wide); // только при перемене (WF1 09.12, Г2)
    if (!p?.width || !c.width) return null;
    const cx = c.left + c.width / 2;
    let x = cx >= p.left ? p.right - (cx - p.left) : null;
    // r11-lenta: колонка закладок справа — только при закладках (или столбике кнопок шапки в полном просмотре); нет —
    // поля ленты (feedFit) справа без неё, текст шире, поле под закладки (bmPadFit) не ставим.
    // r20-masshtab: колонки скрыты (масштаб от 140 % или выбор человека, D.uizoom.colsOff) — колонки закладок в поле нет:
    // плитки плавают поверх края посередине узкого поля (как значок «добавить закладку» без колонки), поле под них не ставим.
    // колонка луп не в чате (x нет: меню открыто, лупы в его шапке) — поля ленты всё равно наши (было — снимались,
    // «Отступы» в режиме с меню и с панелями не действовали); ось закладок тогда — середина правого поля (ниже).
    const bmCol = (bmList().length > 0 || !!headEnd()) && !D.uizoom.colsOff();
    if (!html.classList.contains('eo-hv-side')) D.uizoom.feedFit(p, c.width, bmCol); else D.uizoom.feedOff();
    /* круг 4 (ревью Astra 1: смена только левого отступа 54/152 → 68/152 — плитка в 17 px от края вместо 50 до
       следующего прохода, замер стенда): колонка луп меряет текст раньше (uiZoomButtons), а feedFit выше и bmPadFit ниже в
       этом же проходе меняют поля — замер прежней раскладки: bmPadFit ждал нового, ось вставала на просимое поле. Меряем
       заново сразу после перемены полей (раз на перемену, bmReLay) — поле под закладки и ось в том же проходе. */
    // Раскладка — по рамке всей панели чата p0 (её меряет uzMid), не по месту левее «Панели активности» p: иначе ключи
    // никогда не равны — замер текста «не свежий», ось вставала по просимому полю (кнопки в 4 px от панели, у текста 22).
    const lay = D.uizoom.uzLay(p0), fresh = () => D.uizoom.uzMidR != null && D.uizoom.uzMidLay === lay && D.uizoom.uzMidPad === D.uizoom.bmPadV;
    const reMid = () => { if (!fresh() && bmReLay !== `${lay},${D.uizoom.bmPadV}`) { bmReLay = `${lay},${D.uizoom.bmPadV}`; D.uizoom.uzMid(); } };
    reMid();
    // Без колонки значок «добавить закладку» по наведению — на зеркале луп (место под поле, bmPadFit); сама ось — середина полосы (ниже).
    // r23-simmetriya (замер r23-bystro: «23%» в 41 px от левого края, столбик кнопок — в 18): колонки скрыты —
    // не середина поля: оно наше (COLS_PAD, 26 px), а текст claude.ai по центру стоит дальше (в 1440 — 352 px), ось
    // уходила к краю окна (--eo-ax-r упирался в 4 px). Лупы слева — посередине до текста; справа — их зеркало, как с колонками.
    // (ревью Astra): и при скрытых колонках — мера ленты теперь во всё окно (CSS 39), поле справа наше и там; зеркало
    // луп при «Слева +» (150 %, 110/54: лупы в 52 px от края, поле справа 48) ставило кнопки шапки на текст на 18 px.
    // Правило — после ветвей ниже: с колонками поле под закладки (bmPadFit) не шире текста BM_PAD_TEXT и не всегда
    // отодвигает текст от зеркала (круг 3: 664 px, 250/54 — кнопка на тексте на 25 px).
    const mirror = x != null;
    let padWait = false; // поле под закладки ещё не поставлено при этой раскладке — ось по просимому полю (ниже)
    if (x == null) { x = D.uizoom.uzMidR != null ? D.uizoom.fieldMid('right', p.right, D.uizoom.uzMidR) : p.right - c.width; D.uizoom.bmPadKey = ''; if (D.uizoom.bmPadV) bmPadSet(0); } // колонка луп не в чате (меню открыто) — середина правой полосы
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
      /* круг 3 (ревью Claude: «правый отступ должен действовать»):
         зеркало луп при левом поле шире правого (152/54) просило поле до ~170 px справа — заданный правый отступ не
         действовал. Просим не больше плитки и двух зазоров (с масштабом луп); правое поле уже шире — не трогаем (bmPadFit:
         want < 2). x — середина полосы при этом поле: по ней ось до нового замера текста (ниже). */
      const fit = Math.max(x - c.width / 2 - gap, p.right - c.width - 2 * D.uizoom.fieldGap());
      bmPadFit(fit, p0);
      if (!D.uizoom.bmPadV && D.uizoom.bmPadKey !== lay) { reMid(); bmPadFit(fit, p0); } // поле сняли под замер без него — ставим в том же проходе
      x = D.uizoom.fieldMid('right', p.right, fit);
      padWait = !D.uizoom.bmPadV && D.uizoom.bmPadKey !== lay; // поля так и нет (ленты нет) — ось по просимому полю
    }
    // Кнопка не влезает в правое поле (наше feedRpx и поле под закладки bmPadV) с зазором fieldGap до текста (наименьший,
    // как у поля под закладки; с масштабом луп) — посередине поля. Колонки видны или скрыты — одинаково.
    if (mirror && html.classList.contains('eo-feed-m')) {
      const fr = D.uizoom.feedRpx + D.uizoom.bmPadV;
      if (fr < p.right - x + c.width / 2 + D.uizoom.fieldGap()) x = p.right - fr / 2;
    }
    reMid(); // поле под закладки сменилось выше — замер с ним
    /* x выше — место, под которое просим поле (bmPadFit); сама ось — середина фактической
       правой полосы поля (от текста отступив FIELD_GAP до края чата, как подсветка feat/feed-polya.js fieldAt) при любом
       «Отступе», с колонкой и без, при скрытых колонках и при HTML рядом. Было — зеркало луп: правое поле шире левого —
       плитки у края (+46 px при 54/152), без колонки значок мимо (−24 px при 152/110), узкая панель (поле не доросло до
       зеркала из-за минимума текста) и скрытые колонки при разных отступах — плитка над текстом. Замер текста не той
       раскладки или не с тем полем под закладки (кадр после смены поля: bmPadV уже новое, uzMidR — ещё при прежнем;
       ревью Claude круг 2 — ось мигала на кадр) — по середине полосы при просимом поле (x выше) до нового замера. */
    if (!padWait && fresh()) x = D.uizoom.fieldMid('right', p.right, D.uizoom.uzMidR);
    /* круг 5 (rebase на; замер masshtab-kraya: 54/54 — лупа 12 px от края, кнопка шапки 10; 150 % — 12 и 7):
       лупа не левее своего места (feat/uizoom.js, место — до сдвига D.hv.uzShift), при узком левом поле она правее середины
       своей полосы на d. Кнопка справа — на столько же к тексту, но не ближе зазора поля: отступы у краёв равны. Место
       лупы — из того же прохода, что и uzShift, не её нынешний край: смена полей в этом проходе без прыжка оси. */
    if (!padWait && fresh() && mirror && D.uizoom.uzMidL != null && !html.classList.contains('eo-hv-side')) {
      const d = c.left - (D.hv.uzShift || 0) + c.width / 2 - D.uizoom.fieldMid('left', p.left, D.uizoom.uzMidL);
      if (d > 0) x = Math.max(x - d, Math.min(x, D.uizoom.uzMidR + D.uizoom.fieldGap() + c.width / 2));
    }
    // Круг 4: правое поле 26 без закладок — полоса 20 px уже значка «Добавить закладку» (26): значок у края чата, не за ним.
    x = Math.min(x, p.right - (13 * c.width) / 28);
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
  signal.addEventListener('abort', () => { html.style.removeProperty('--eo-ax-r'); html.style.removeProperty('--eo-pane-cut'); html.style.removeProperty('--eo-pane-pc'); html.style.removeProperty('--eo-pane-pm'); html.classList.remove('eo-pane-pm'); bmPadSet(0); });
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
    const ax = bmAxis();
    // круг 2: рамку левой панели — до записей прохода (колонка слева ниже её сверяет); при прокрутке — свежая.
    if (list.length) D.uizoom.sideBox();
    const seen = new Set();
    const at = new Map(); // id → y места, что в кадре и не под кнопками шапки
    if (ax && list.length) {
      // значки закладок напротив мест — цветом лупы (как остальные значки колонки), не синим.
      const c = D.uizoom.uz.box.style.getPropertyValue('--eo-uz-c'), ls = bmLayerEl().style;
      if (ls.getPropertyValue('--eo-uz-c') !== c) { if (c) ls.setProperty('--eo-uz-c', c); else ls.removeProperty('--eo-uz-c'); }
      const x = ax.x;
      const head = bmHeadBusy();
      const rows = D.feedRows(); // WF2 (Г5а): строки лент из памяти core/ns.js, а не поиск по документу каждый кадр
      for (const bm of list) {
        const f = bmFind(bm, rows); // строки по ключу — из индекса bmRowsFor (0.8.451), без своего перебора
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
        // круг 4: значок у строки под выехавшей левой панелью — не виден и не ловит щелчок, как колонка плиток
        // (обе границы значка 26 px); выбор «значок или плитка» не меняется.
        const y = at.get(id), under = D.uizoom.sideOver(ax.x - 13 * k, y - 13 * k, y + 13 * k, ax.x + 13 * k);
        if (btn.classList.contains('eo-uz-under') !== under) btn.classList.toggle('eo-uz-under', under);
      }
    }
    for (const [id, btn] of bmIcons) if (!seen.has(id)) { btn.remove(); bmIcons.delete(id); }
    D.bm.bmZr = list.length ? D.bm.bmZone(D.feedRows()[0]?.closest(D.sync.SYNC_SCROLLER), ax) : null; // без закладок полосы и приглашений справа нет
    if (D.bm.bmZon) D.bm.bmZdraw();
    bmHoverPlace();
    D.emit?.('bm:place'); // плитки уже на новых местах, можно мерить вырезы полос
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
    let cx = 0, top = 0, under = 0, gap = 0;
    if (side.length) {
      gap = (parseFloat(D.uizoom.uz.box.style.getPropertyValue('--eo-uz-g')) || 6) * k;
      cx = ax.x; top = ax.t;
      if (bmLeft()) {
        const u = D.uizoom.uz.box.getBoundingClientRect(), c = D.uizoom.uz.in.getBoundingClientRect();
        cx = c.left + c.width / 2;
        let bot = u.bottom;
        // круг 5 (стенд, макет lenta-300: «Закладки слева» — 0 плиток): номера HTML с — подменю, закрытое
        // невидимо (css/57-themes.css), но рамкой во всю высоту (28 номеров: 104…882 px) — плиткам не оставалось места.
        // Ревью круга 5: место плиток не зависит от мыши. Закреплённый список (.eo-pin) — плитки под ним; открытый
        // наведением — перекрывает плитки (under: низ списка, плитки выше него прячет CSS, пока список открыт); закрытый
        // невидим — не мешает. Низ — по style.top (цель), не по рамке: у открытия и закрытия переход translate и top.
        for (const h of document.querySelectorAll('.eo-hvt')) {
          const q = h.getBoundingClientRect();
          if (!(q.height > 4 && q.left < cx && q.right > cx)) continue;
          const t = ((parseFloat(h.style.top) || 0) + (parseFloat(getComputedStyle(h).marginTop) || 0)) * k;
          if (t < u.top) continue;
          if (h.matches('.eo-pin.eo-open')) bot = Math.max(bot, t + q.height); else under = Math.max(under, t + q.height);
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
    side.forEach((bm, i) => { // плитка под списком номеров, открытым наведением (css/59-bookmarks.css)
      const b = bmSideEls.get(bm.id);
      if (b && b.hasAttribute('data-eo-under') !== (top + i * (ax.h + gap) < under)) b.toggleAttribute('data-eo-under');
    });
    if (!side.length) return;
    const v = { left: `${Math.round(((cx - ax.w / 2) / k) * 10) / 10}px`, top: `${Math.round((top / k) * 10) / 10}px` };
    for (const k of ['--eo-uz-w', '--eo-uz-h', '--eo-uz-c', '--eo-uz-g', '--eo-uz-i']) v[k] = D.uizoom.uz.box.style.getPropertyValue(k);
    for (const [k, x] of Object.entries(v)) if (st.getPropertyValue(k) !== x) { if (x) st.setProperty(k, x); else st.removeProperty(k); }
    // колонку закладок (слева — под лупами; справа в узком окне — под шторкой) закрыла выехавшая левая панель
    // claude.ai — её не видно вовсе, как колонку луп (CSS 45-nav).
    const sideUnder = D.uizoom.sideOver(cx - ax.w / 2, top, innerHeight, cx + ax.w / 2); // обе границы плитки, не середина (круг 3)
    if (bmSide.classList.contains('eo-uz-under') !== sideUnder) bmSide.classList.toggle('eo-uz-under', sideUnder);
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
