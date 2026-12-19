// feat/bookmarks.js — закладки в ленте, часть 1 из 5: данные и место — ключ darhanio.bm, какой блок ленты можно заложить, номера, добавить и снять.
// Пила (tools/pila) из content.js: «62. Закладки в ленте». Распил-2: остальное — bookmarks-2…5.js ниже.
//
// Разделы: 62. Закладки в ленте.
// Стили: css/39-html.css, css/52-fullview.css, css/59-bookmarks.css, css/62-bookmarks.css.
// Опоры: D.SEL, D.feedFresh, D.feedN, D.feedRows, D.qsAll, D.t,
//   feat/sync.js (D.sync.SYNC_ROW, D.sync.SYNC_SCROLLER, D.sync.rowId +1),
//   feat/bm-manager.js (D.bmMan.bmmRefresh, D.bmMan.bmChatsRemember, D.bmMan.bmShot),
//   kit/toast.js (D.ui.toast, D.ui.undoToast), feat/bookmarks-4.js (D.bm.bmFragSave, D.bm.bmTip),
//   feat/dock.js (D.dock.onCode), feat/bookmarks-3.js (D.bm.bmPlace).
// Зовут: feat/bookmarks-3.js ×14, feat/bm-manager.js ×13, feat/bookmarks-2.js ×11, feat/bookmarks-5.js ×11,
//   feat/viewer-7.js ×7, feat/bookmarks-send.js ×3, feat/attach-menu.js ×2, feat/pole-menu.js ×2, feat/feed-3.js ×2,
//   feat/feed-polya.js ×2, feat/html-2.js ×1, feat/sync-scroll.js ×1, feat/bookmarks-4.js ×1, feat/select-2.js ×1.
// Отдаёт D.bm: BM_KEY, BM_SVG, BM_NUM, BM_X, bmCache, bmAll, bmList, bmSave, bmBlocks, bmBox, bmStrip, bmFeed, bmIdOf,
//   bmFind, bmNumFix, bmAdd, bmDel, bmCmp, bmReorder, bmFirstShown, bmReal, bmY, bmRowAt, bmRowsFor, bmAt, bmName,
//   bmDelUndo, bmBoxMem.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от вида: здесь нет ни слушателей, ни элементов на странице — только запись в localStorage и поиск
//     места в ленте. Ищешь «закладка не на том абзаце», «закладка встала на служебный ряд», «номера сбились»,
//     «закладка пропала после перезагрузки» — здесь. Меню и значок при наведении — bookmarks-2.js, ось, значки у мест и
//     плитки — bookmarks-3.js, превью — bookmarks-4.js, переход и полоса справа — bookmarks-5.js.
//   - зона одна, D.bm: чужие файлы (bm-manager, viewer-2, attach-menu, uizoom, core/ns…) зовут D.bm.<имя> из всех
//     частей; дописывать D.bm могут только части bookmarks-N.js (tools/check, п. 1) — поэтому номера, а не имена.
//   - части зовут друг друга через D.bm: имена из частей выше — разбором D.bm в начале файла, из частей ниже и
//     изменяемые let (bmCache, bmBoxMem) — D.bm.<имя> в момент вызова.
//   - закладка — только на сообщения, не на служебные ряды:
//     на них закладка бесполезна (bmShown, bmReal).
//   - номер — имя закладки, при перестановке не меняется.
//   - рамка ленты (bmBox) — раз в кадр (WF2 09.12, Г5а); память сбрасывает bmPlace (bookmarks-3.js) через D.bm.bmBoxMem.
//   - боковая полоса ленты (bmStrip, поля feat/feed-polya.js) — во всю высоту колонки, не по bmBox; сплошную карточку внизу поперёк полосы обходит вырезом (cut), до низа; кнопки и управление
//     колонки чата вне ленты (шапка, у поля ввода) — тоже вырезом (bmStripCtl). Память — на кадр.
// Камни:
//   - признак служебного ряда держится на разметке claude.ai — сменится, и закладки полезут на служебные ряды.
//   - ключ darhanio.bm и постоянные номера: старые закладки чинит bmNumFix — формат записи менять только с переносом.
//   - лента виртуальная: далёкой строки в DOM нет — bmFind вернёт null, место ищет переход (bookmarks-5.js).
// Проверка: tools/test/zones/zakladki/ (zakladki.js, menedzher.js); подробно — docs/resheniya/zakladki.md.
// Образец вызова: D.bm.bmList() — закладки этого чата; D.bm.bmAdd(D.bm.bmIdOf(c), D.bm.bmName(c.el)), c = D.bm.bmAt(x, y).
//
// Разделы: 62. Закладки в ленте.
// Стили: css/39-html.css, css/52-fullview.css, css/59-bookmarks.css, css/62-bookmarks.css.
// Опоры: D.SEL, D.feedRows, D.qsAll, feat/sync.js (D.sync.SYNC_ROW, D.sync.SYNC_SCROLLER, D.sync.rowId +1),
//   kit/toast.js (D.ui.toast, D.ui.undoToast), feat/bm-manager.js (D.bmMan.bmChatsRemember, D.bmMan.bmShot),
//   feat/bookmarks-4.js (D.bm.bmFragSave, D.bm.bmTip), feat/dock.js (D.dock.onCode),
//   feat/bookmarks-3.js (D.bm.bmPlace).
// Зовут: feat/bm-manager.js ×12, feat/viewer-2.js ×7, feat/attach-menu.js ×2, feat/bookmarks-3.js ×2,
//   feat/html-2.js ×1, feat/bookmarks-send.js ×1, feat/select.js ×1, feat/nav-order.js ×1.
// Отдаёт D.bm: BM_KEY, BM_SVG, BM_NUM, BM_X, bmCache, bmAll, bmList, bmSave, bmBlocks, bmBox, bmFeed, bmIdOf, bmFind,
//   bmNumFix, bmAdd, bmDel, bmCmp, bmReorder, bmReal, bmY, bmRowAt, bmAt, bmName, bmDelUndo, bmBoxMem.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
//
// Разделы: 62. Закладки в ленте.
// Стили: css/39-html.css, css/52-fullview.css, css/59-bookmarks.css, css/62-bookmarks.css.
// Опоры: D.SEL, D.feedRows, D.qsAll, feat/sync.js (D.sync.SYNC_ROW, D.sync.SYNC_SCROLLER, D.sync.rowId +1),
//   kit/toast.js (D.ui.toast, D.ui.undoToast), feat/bm-manager.js (D.bmMan.bmChatsRemember, D.bmMan.bmShot),
//   feat/bookmarks-4.js (D.bm.bmFragSave, D.bm.bmTip), feat/dock.js (D.dock.onCode),
//   feat/bookmarks-3.js (D.bm.bmPlace).
// Зовут: feat/bm-manager.js ×12, feat/viewer-2.js ×7, feat/attach-menu.js ×2, feat/bookmarks-3.js ×2,
//   feat/html-2.js ×1, feat/bookmarks-send.js ×1, feat/select.js ×1, feat/nav-order.js ×1.
// Отдаёт D.bm: BM_KEY, BM_SVG, BM_NUM, BM_X, bmCache, bmAll, bmList, bmSave, bmBlocks, bmBox, bmFeed, bmIdOf, bmFind,
//   bmNumFix, bmAdd, bmDel, bmCmp, bmReorder, bmReal, bmY, bmRowAt, bmAt, bmName, bmDelUndo, bmBoxMem.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
(() => {
  const D = globalThis.Darhanio;
  const { SEL } = D;

  /* ───────────── 62. Закладки в ленте ─────────────
     «в любом месте чата… в правом меню… „добавить закладку“»; «вместо вот этих… пусть будут эти значки закладок»;
     «они не должны в подменю быть… они там должны сверху появляться… легко удаляются на крестик. Как у HTML». Правая
     кнопка в ленте — пункт «Добавить закладку»: в меню Chrome (background.js, contextMenus; виден, пока мышь над лентой)
     или в нашем меню и меню claude.ai, если встало оно (картинка, ссылка, файл). Закладка — блок ленты под точкой нажатия
     (абзац, пункт, код, картинка, свёртка; рядом блока нет — вся строка). Значок-ленточка — в колонке номеров слева
     напротив блока, по оси колонки, нажатие — снять. Плитки закладок — в колонке под лупами, над номерами HTML:
     нажатие — переход, × — снять, правая кнопка — «Все закладки…» и «Удалить» (переименования нет);
     снятие — «Удалено · Отменить» 5 с.
     Закладка — путь чата + строка ленты (rowId раздела 57) + подпись блока (тег и начало текста) и её номер среди таких
     же в строке; localStorage — общая для вкладок. */
  D.SEL.add('zakladki', {
    bmIcon: '[data-cds="Icon"]', // значок claude.ai — буква шрифта Anthropicons, в имя закладки не берём
    /* Скрытое для глаз, но не для читалок (r7-fvmenu 11.12: имя «Claude responded: …» — заголовок h3.sr-only строки ленты):
       классы sr-only / visually-hidden и обрезка в ноль (clip, clip-path — так прячут base-ui и Radix). innerText и обход
       текстовых узлов их отдают — в имя закладки не берём. */
    bmHidden: '.sr-only, .visually-hidden, [style*="clip: rect(0"], [style*="clip-path: inset(50%)"]',
    // Сплошные карточки внизу колонки чата, что режут боковую полосу ленты (bmStrip): видимая карточка «не в сети» вокруг
    // SEL.promptOffline (w-fit — у левого края колонки поля); карточка разрешения claude.ai и наша панель над полем.
    stripOffCard: '.epitaxy-card-outline-layer',
    stripCards: '[data-approval-card-root]:not([data-approval-leaving]), .epitaxy-approval-card, .eo-wdock',
    // Кнопки и управление колонки чата вне ленты (шапка claude.ai — её кнопки и наши в ней; у поля ввода): полоса их обходит
    // вырезом (bmStripCtl). Тот же набор — KNOP15 проверки 15 сторожа косяков.
    stripCtl: 'button, a[href], input, select, textarea, [role="button"], [role="link"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="combobox"], [role="slider"], [role="menuitem"], [contenteditable]:not([contenteditable="false"])',
  });
  const BM_KEY = 'darhanio.bm';
  const BM_PART = 'p, li, pre, .epitaxy-codeblock, h1, h2, h3, h4, h5, h6, table, blockquote, img, video, [data-eo-fold-head]';
  const BM_SVG = (fill, size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.6 2.6h6.8c.3 0 .5.2.5.5v10.1c0 .25-.28.4-.48.25L8 11.1l-3.42 2.35a.3.3 0 0 1-.48-.25V3.1c0-.3.2-.5.5-.5Z" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
  /* ленточка с номером закладки
     — плитка и значок у места; цифра — цветом фона (.eo-bm-n), на ленточке видна в обеих темах. Номер — постоянный (k,
     ), трёхзначный — мельче. */
  const BM_NUM = (n, size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.6 2.6h6.8c.3 0 .5.2.5.5v10.1c0 .25-.28.4-.48.25L8 11.1l-3.42 2.35a.3.3 0 0 1-.48-.25V3.1c0-.3.2-.5.5-.5Z" fill="currentColor" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><text class="eo-bm-n" x="8" y="7.3" text-anchor="middle" dominant-baseline="central" font-size="${n > 99 ? 4.2 : n > 9 ? 5.4 : 7.2}" font-weight="700">${n}</text></svg>`;
  // служебная строка ленты
  // (время работы, вызовы инструментов — нет текста ответа, сообщения человека, картинки) — без приглашений и значка при наведении.
  /* строка — для закладки, только если в ней НА
     ВИДУ ответ Claude: текст Prose, картинка или видео ответа. Служебные строки («Время работы: N с», «N субагента
     отправили обновления», «Отчёт от субагента», «Отправлена ветка …») держат текст хода свёрнутым (спрятан, обрезан до
     нулевой высоты) или в кнопке раскрытия — его не считаем; было — считали любой текст Prose в DOM, и свёрнутый тоже.
     Реплики человека — не ему ответ: без приглашений и значка при наведении (закладку правой кнопкой ставить можно). */
  const BM_SVC = 'button, [role="button"], summary, [aria-expanded], [aria-hidden="true"], [inert]';
  function bmShown(el, row) {
    const svc = el.closest(BM_SVC);
    if (svc && row.contains(svc) && !svc.matches('[data-eo-fold-head]')) return false; // своя свёртка (folds.js) — часть ответа
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    // Свёрнутое раскрытие: предок, что обрезает (overflow не visible), не пересекается с блоком (высота 0, max-height 0,
    // grid 0fr); или область, которой управляет кнопка раскрытия (aria-controls), — служебная, даже раскрытая.
    for (let a = el.parentElement; a && a !== row; a = a.parentElement) {
      if (a.id && row.querySelector(`[aria-controls~="${CSS.escape(a.id)}"]`)) return false;
      const cs = getComputedStyle(a);
      if (cs.overflowY === 'visible' && cs.overflowX === 'visible') continue;
      const q = a.getBoundingClientRect();
      if (r.top >= q.bottom - 1 || r.bottom <= q.top + 1 || q.height < 2) return false;
    }
    return true;
  }
  // Первый видимый блок ответа в строке (у него значок и приглашение); нет — null.
  const bmFirstShown = (row, blocks) => blocks.find((b) => !b.closest('[data-cds="UserMessage"]') && bmShown(b, row)) || null;
  const bmRealMem = new WeakMap(); // строка → { t, v }: полоса зовёт на каждый кадр прокрутки — не мерить ряд заново
  function bmReal(row) {
    const m = bmRealMem.get(row), now = performance.now();
    if (m && now - m.t < 400) return m.v;
    let v = false;
    if (row.getAttribute('data-perf-row') !== 'human' && !row.querySelector('[data-perf-row="human"], [data-cds="UserMessage"], .epitaxy-user-turn')) {
      for (const x of row.querySelectorAll('img, video')) {
        const q = x.getBoundingClientRect();
        if (q.width >= 48 && q.height >= 48 && bmShown(x, row)) { v = true; break; }
      }
      for (const pr of v ? [] : row.querySelectorAll('[data-cds="Prose"]')) {
        if (!bmShown(pr, row)) continue;
        const w = document.createTreeWalker(pr, NodeFilter.SHOW_TEXT);
        while (!v && w.nextNode()) if (w.currentNode.data.trim() && bmShown(w.currentNode.parentElement, row)) v = true;
        if (v) break;
      }
    }
    bmRealMem.set(row, { t: now, v });
    return v;
  }
  const BM_X = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6"/></svg>';
  let bmCache = null; // разобранное хранилище; сбрасывают запись и событие storage (другая вкладка)
  function bmAll() {
    if (!bmCache) {
      try { bmCache = JSON.parse(localStorage.getItem(BM_KEY)) || {}; } catch { bmCache = {}; }
      // Старые имена — с символом значка (символ ▯ в конце, r7-melochi2): чистим при чтении, в хранилище — при записи.
      for (const list of Object.values(bmCache)) if (Array.isArray(list)) for (const b of list) if (typeof b?.name === 'string') b.name = bmClean(b.name) || b.name;
    }
    return bmCache;
  }
  const bmList = (path = location.pathname) => (D.dock.onCode() && bmAll()[path]?.map((b) => ({ ...b }))) || [];
  function bmSave(list, path = location.pathname) {
    bmCache = null;
    const all = bmAll();
    if (list.length) all[path] = list; else delete all[path];
    try { localStorage.setItem(BM_KEY, JSON.stringify(all)); } catch { bmCache = null; return false; }
    bmCache = null;
    D.bm.bmPlace();
    D.bmMan?.bmmRefresh(); // открытое окно закладок — та же вкладка не получает событие storage
    return true;
  }
  // Блоки строки ленты, которые можно заложить: абзац внутри пункта, кода, цитаты, таблицы — частью своего блока.
  function bmBlocks(row) {
    const out = [];
    for (const b of row.querySelectorAll(BM_PART)) {
      if (b.closest('[data-eo-fold-raw], .eo-bm-ui')) continue;
      if (b.matches('pre') && b.closest('.epitaxy-codeblock')) continue;
      if (b.matches('p') && b.parentElement?.closest('li, blockquote, table')) continue;
      if (b.matches('li, h1, h2, h3, h4, h5, h6') && b.parentElement?.closest('blockquote, table')) continue;
      out.push(b);
    }
    return out;
  }
  // Подпись блока: тег и начало текста (картинка — конец адреса).
  function bmSig(b) {
    if (b.matches('img, video')) return b.tagName + (b.currentSrc || b.src || '').split(/[?#]/)[0].slice(-40);
    if (b.matches('[data-eo-fold-head]')) return `F${bmFoldTitle(b).slice(0, 40)}`;
    return b.tagName + bmText(b, 60).slice(0, 40);
  }
  /* Имя закладки — без символов значков (r7-melochi2: в имени оставался символ значка ▯): значки claude.ai — буквы шрифта
     Anthropicons в [data-cds="Icon"] (стрелка блока-инструмента — U+F003, область частного использования), innerText их
     отдаёт, а в подсказке и окне закладок без этого шрифта — пустой квадрат. Плюс невидимые: нулевой ширины и BOM. */
  const bmClean = (s) => String(s ?? '').replace(/[\uE000-\uF8FF\u200B-\u200D\u2060\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
  // Подпись свёртки (folds.js) — в атрибуте, со стрелкой ▸/▾, которая меняется при раскрытии.
  const bmFoldTitle = (b) => (b.getAttribute('data-eo-fold-label') || b.textContent).replace(/^[▸▾]\s*/, '').replace(/\s+/g, ' ').trim();
  // Начало текста блока; код claude.ai рисует в теневом DOM (diffs-container) — текст оттуда.
  // vid — без спрятанных сырых тегов свёрток и нашего интерфейса (имя закладки: «<details>» в имени).
  function bmText(b, max, vid) {
    const root = b.matches('.epitaxy-codeblock') ? b.querySelector('diffs-container')?.shadowRoot || b : b;
    let s = '';
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (s.length < max && w.nextNode()) if (!vid || !w.currentNode.parentElement?.closest(`[data-eo-fold-raw], .eo-bm-ui, ${SEL.bmIcon}, ${SEL.bmHidden}`)) s += w.currentNode.data;
    return s.replace(/\s+/g, ' ').trim();
  }
  // Видимый текст блока для имени — innerText без скрытых для глаз узлов (SEL.bmHidden); строчные узлы не разрываем.
  function bmVisText(el) {
    if (!el.querySelector(SEL.bmHidden)) return el.innerText;
    return [...el.childNodes].map((n) => (n.nodeType === 3 ? n.data : n.nodeType !== 1 || n.matches(SEL.bmHidden) ? ''
      : bmVisText(n) + (getComputedStyle(n).display.startsWith('inline') ? '' : ' '))).join('');
  }
  // Видимая часть ленты: под шапкой чата и над полем ввода, если они лежат поверх.
  /* WF2 09.12 (Г5а): раз в кадр. На одно движение мыши её звали трижды (bmFeed для меню Chrome, bmFeed наведения,
     bmHoverPlace), и каждый раз — два поиска по документу (поле ввода стоит после ленты: на lenta-4000 — обход 80 тыс.
     узлов) и три чтения геометрии. Помним до смены кадра (document.timeline.currentTime одно на кадр); bmPlace — кадр
     обновления и прокрутки — сбрасывает память и меряет заново (поле ввода выросло, шапка сменилась). Шапка и поле —
     из памяти D.qsAll (core/ns.js сбрасывает её, когда такой узел пришёл или ушёл), как в header.js и sync.js; в памяти
     пусто — один обычный поиск, как у них: класс колонки (.epitaxy-chat-panel) могли поставить на уже стоящий узел, а смену
     class память не видит (не в QS_ATTR, core/ns.js). */
  let bmBoxMem = null; // { s, t, v }
  const bmFirst = (sel) => D.qsAll(sel).find((e) => e.isConnected && e.matches(sel)) || document.querySelector(sel);
  function bmBox(s) {
    const now = document.timeline.currentTime;
    if (now != null && bmBoxMem?.s === s && bmBoxMem.t === now) return bmBoxMem.v;
    const sr = s.getBoundingClientRect();
    let t = Math.max(0, sr.top), b = Math.min(innerHeight, sr.bottom);
    const ti = bmFirst(SEL.title)?.getBoundingClientRect();
    if (ti?.height && ti.left < sr.right && ti.right > sr.left && ti.top <= t + 1 && ti.bottom > t) t = ti.bottom;
    const p = bmFirst(SEL.prompt)?.getBoundingClientRect();
    /* (kosyaki п. 8): поле ввода у низа ленты стоит с зазором (строка модели под ним) — низ видимой ленты и тогда
       по верх поля: строки, закладки, приглашения, значки и колонка закладок (bmZone) под полем не живут. Боковые полосы
       (подложка поля ленты, feat/feed-polya.js) этот срез не берут — их высоту меряет bmStrip ниже: слово 16.12 19:23
       («…Один-два, видишь?… не до конца доходят») отменило срез полос 15.12. Поле посреди пустой ленты (новая сессия:
       ниже — больше его высоты) — не низ. */
    if (p?.height && p.left < sr.right && p.right > sr.left && p.top > t && p.top < b && b - p.bottom <= Math.max(48, p.height)) b = p.top;
    const v = { l: sr.left, r: sr.right, t, b, sTop: sr.top }; // для позиции закладки — верх ленты до поправки на шапку
    bmBoxMem = { s, t: now, v };
    return v;
  }
  /* Боковая полоса ленты с x ∈ [l, r] — поле слева или справа от текста (feat/feed-polya.js): { t, b, cut }, px окна. человек
     16.12 19:23 (снимок 98, «полосы 1 и 2»: «…слева и справа… Один-два, видишь?… Видишь, не до конца доходят»): полоса
     — во всю высоту колонки ленты, не по видимой ленте bmBox (она обрывалась над полем ввода, рядом с полем до низа окна
     — пустой угол; шапка опускала её верх ниже колонки луп). Верх — верх колонки: шапка claude.ai полосу не режет, в её
     полях живёт наша колонка луп. Низ — всегда низ колонки, рядом с полем ввода тоже. Сплошная карточка внизу, что
     заходит на полосу хотя бы краем (рамка поля шире текста, карточка «не в сети» у левого края колонки поля,
     карточка разрешения, наша панель над полем), полосу не обрывает: её часть на полосе — вырез cut ({ l, t, r, b }),
     полоса обходит карточку и идёт до низа (живой стенд 16.12: обрыв над карточкой «не в сети» оставлял пустой угол
     слева от неё — тот же «не до конца доходят»). Кнопки и управление колонки чата вне ленты, что заходят на полосу (шапка:
     «Весь экран» и кнопки claude.ai у края колонки), — тоже вырез (bmStripCtl): полоса идёт через шапку, но на кнопках не
     рисуется. Память — на кадр, как у bmBox; сбрасывается вместе с ней (D.bm.bmBoxMem = null в bmPlace). */
  let bmStripMem = null; // { s, t, sr, cards, ctl, m: 'l|r' → { t, b, cut } }
  function bmStripCards() {
    const p = bmFirst(SEL.prompt), all = (sel) => D.qsAll(sel).filter((e) => e.isConnected && e.matches(sel));
    return [p && (p.querySelector(SEL.composerCard) || p), ...all(SEL.promptStandIn),
      ...all(SEL.promptOffline).map((h) => h.closest(SEL.stripOffCard) || h.closest(SEL.composerCol) || h), ...all(SEL.stripCards)]
      .filter(Boolean).map((e) => e.getBoundingClientRect()).filter((c) => c.width > 1 && c.height > 1);
  }
  /* Гейт вида wf/niz-kraya 16.12: полоса с верха колонки шла через шапку claude.ai, а слой полос (.eo-polya, z 2 в body)
     рисуется поверх всей страницы claude.ai — правая ложилась на кнопку «Весь экран» и подкрашивала её (1440: полоса
     792–840, кнопка 796–824; 1100: 1052–1100 и 1056–1084). Вырез — по всему управлению колонки чата вне ленты, не по
     одной кнопке: шапка (кнопки claude.ai и наши в ней) и низ колонки (поле ввода, карточки — их кнопки уже в вырезе
     карточки). Берём соседей ленты и её обёрток до панели чата — без обхода самой ленты (на lenta-4000 — 80 тыс. узлов).
     Невидимое (opacity 0, visibility hidden) — не вырез: пустая дыра в подсветке. Наши колонки поверх полосы (лупы .eo-uz,
     закладки — z 25–30 в body) — не в панели чата и не вырез: полоса под ними (kosyaki п. 37). Кнопка колонки чата под ними
     — тоже не вырез (bmStripPod): её не видно, а вырез дырявил бы полосу под прозрачной лупой (макет: «Другие действия»
     шапки claude.ai 274–302 × 9–37 под первой лупой 268–296 × 8–36). */
  function bmStripCtl(s) {
    const pan = s.closest(SEL.chatPanelSel), out = [];
    for (let n = s; pan && n !== pan; n = n.parentElement) {
      for (const o of n.parentElement.children) if (o !== n) out.push(...(o.matches(SEL.stripCtl) ? [o] : []), ...o.querySelectorAll(SEL.stripCtl));
    }
    return out.map((e) => [e, e.getBoundingClientRect()]).filter(([e, c]) => c.width > 1 && c.height > 1
      && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
  }
  // Кнопку e (рамка c) накрывает слой вне панели чата — наша колонка луп или закладок в body (выше полосы), меню claude.ai:
  // верхний элемент в её середине — не она и не из панели. Только у кнопок на полосе: elementFromPoint — не на всё управление.
  function bmStripPod(e, c, s) {
    const h = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2), pan = s.closest(SEL.chatPanelSel);
    return !!h && !!pan && !e.contains(h) && !pan.contains(h);
  }
  function bmStrip(s, l, r) {
    const now = document.timeline.currentTime;
    if (now == null || bmStripMem?.s !== s || bmStripMem.t !== now) bmStripMem = { s, t: now, sr: s.getBoundingClientRect(), cards: null, ctl: null, m: new Map() };
    const k = `${l}|${r}`, was = bmStripMem.m.get(k);
    if (was) return was;
    const sr = bmStripMem.sr, t = Math.max(0, sr.top), b = Math.min(innerHeight, sr.bottom), cut = [];
    // Рамка нарисованного слоя: hovSet округляет начало и размер отдельно. Важен и 1 px пересечения
    // (при 150 % название с x=329, полоса до x=330). Запас на сглаживание clip-path — после проверки:
    // при касании снаружи, под лупой или плиткой закладки лишнего выреза быть не должно.
    const L = Math.round(l), T = Math.round(t), R = L + Math.round(r - l), B = T + Math.round(b - t);
    const add = (c, e) => {
      const x = Math.max(L, c.left), y = Math.max(T, c.top), x2 = Math.min(R, c.right), y2 = Math.min(B, c.bottom);
      if (x >= x2 || y >= y2) return;
      if (e && (cut.some((q) => q.l <= x && q.t <= y && q.r >= x2 && q.b >= y2) || bmStripPod(e, c, s))) return;
      cut.push({ l: Math.max(L, x - 1), t: Math.max(T, y - 1), r: Math.min(R, x2 + 1), b: Math.min(B, y2 + 1) });
    };
    for (const c of (bmStripMem.cards ||= bmStripCards())) if (c.top > t) add(c);
    for (const [e, c] of (bmStripMem.ctl ||= bmStripCtl(s))) add(c, e);
    const v = { t, b, cut };
    bmStripMem.m.set(k, v);
    return v;
  }
  // Высота значка у блока: середина первой строки.
  function bmY(b, r = b.getBoundingClientRect()) {
    const lh = b.matches(D.sync.SYNC_ROW) ? 22 : parseFloat(getComputedStyle(b).lineHeight) || 22;
    return Math.round(r.top + Math.min(r.height, b.matches('img, video, pre, .epitaxy-codeblock, table') ? 28 : lh) / 2);
  }
  // Лента под точкой: сама лента или поле колонки чата левее неё (под номерами); шапка, поле ввода, меню — мимо.
  // strip — для боковой полосы (feat/feed-polya.js): высоту видимой ленты (bmBox) не сверяем, её меряет bmStrip.
  function bmFeed(x, y, target, strip = false) {
    if (!D.dock.onCode()) return null;
    const hit = target instanceof Element ? target : document.elementFromPoint(x, y);
    // r21-hvosty2: панель над полем (.eo-wdock: заметки, календарь) — не лента: закладки на неё нет, как в окне и карточке
    if (!hit || hit.closest('.epitaxy-prompt, .epitaxy-titlebar, .eo-ctx, .eo-uz, .eo-bmc, .eo-hvt, .eo-bm-ui, .eo-wdock, [role="menu"], [role="dialog"]')) return null;
    const s = hit.closest(D.sync.SYNC_SCROLLER) || hit.closest('.epitaxy-chat-panel')?.querySelector(D.sync.SYNC_SCROLLER);
    if (!s) return null;
    if (strip) return s;
    const box = bmBox(s);
    return y >= box.t && y <= box.b ? s : null;
  }
  /* WF2 09.12 (Г5а): строка ленты под точкой — от узла под мышью (target) или двоичным поиском по строкам ленты: они идут
     сверху вниз в порядке документа. Было — перебор всех строк с чтением рамки каждой: 842 из 1108 мс на 100 движений мыши
     (lenta-4000, bmHover). Ответ тот же: строка, в рамку которой попала точка; между строками — null. Строки ленты —
     D.feedRows (core/ns.js, помнит до прихода или ухода строки), отбор строк этой ленты — до смены того списка.
     Вложенная строка (строка в строке) — как перебор на main: ответ — внешняя, первая по документу; в списке поиска
     только внешние, иначе рамки перекрываются и порядок «сверху вниз» не держится. Строка без рамки (display: none —
     hideChangeCards прячет строку с одной карточкой «Edited N files»; или уже снятая лентой, пока память не сброшена)
     даёт top = bottom = 0 и увела бы поиск вниз мимо нужной строки: такую обходим — берём ближайшую ниже с рамкой. */
  const bmRowsMem = new WeakMap(); // список D.feedRows → { s — лента, rows — её внешние строки }
  const ROW = () => D.sync.SYNC_ROW;
  function bmRowAt(s, y, target, next = false) {
    let own = target instanceof Element ? target.closest(ROW()) : null;
    for (let up = own?.parentElement?.closest(ROW()); up && s.contains(up); up = up.parentElement?.closest(ROW())) own = up;
    if (own && s.contains(own)) { const q = own.getBoundingClientRect(); if (y >= q.top && y < q.bottom) return own; }
    const all = D.feedRows();
    let mem = bmRowsMem.get(all);
    if (mem?.s !== s) bmRowsMem.set(all, (mem = { s, rows: all.filter((r) => s.contains(r) && !r.parentElement?.closest(ROW())) }));
    const rows = mem.rows;
    let lo = 0, hi = rows.length - 1, below = null;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      let m = mid, q = rows[m].getBoundingClientRect();
      while (!q.height && m < hi) q = rows[++m].getBoundingClientRect(); // без рамки — к ближайшей ниже с рамкой
      if (!q.height) { hi = mid - 1; continue; } // от mid до hi рамок нет — точка может быть только выше
      if (y < q.top) { below = rows[m]; hi = mid - 1; } else if (y >= q.bottom) lo = m + 1; else return rows[m];
    }
    return next ? below : null; // для места чтения промежуток относится к следующей строке
  }
  // Блок напротив точки (x, y): содержащий её или ближайший в той же строке; рядом нет — вся строка.
  function bmAt(x, y, target) {
    const s = bmFeed(x, y, target);
    const row = s && bmRowAt(s, y, target);
    if (!row) return null;
    const blocks = bmBlocks(row);
    let best = null, bd = Infinity, bh = Infinity;
    for (const b of blocks) {
      const r = b.getBoundingClientRect();
      if (!r.height || r.width <= 4) continue;
      const d = Math.max(0, r.top - y, y - r.bottom);
      // у фото в ряду одна высота.
      // Под обёрткой кнопки тоже берём снимок под точкой, до выбора ближайшего блока по вертикали.
      if (b instanceof HTMLImageElement && !d && y < r.bottom && x >= r.left && x < r.right) return { el: b, row, s, blocks };
      if (d < bd || (d === bd && r.height < bh)) { best = b; bd = d; bh = r.height; }
    }
    return { el: best && bd < 40 ? best : row, row, s, blocks };
  }
  function bmIdOf(c) {
    if (c.el === c.row) return { rid: D.sync.rowId(c.row), ri: D.sync.rowIdx(c.row), sig: 'ROW', n: 0 };
    const sig = bmSig(c.el);
    let n = 0;
    for (const b of c.blocks) { if (b === c.el) break; if (bmSig(b) === sig) n++; }
    return { rid: D.sync.rowId(c.row), ri: D.sync.rowIdx(c.row), sig, n };
  }
  // bmPlace ищет каждую закладку на каждом кадре прокрутки. Список строк живёт до догрузки,
  // а ключ в уже стоящей строке может появиться позже. У одного хода бывает несколько строк с одним id.
  const bmIndex = new WeakMap();
  function bmRowsFor(rows, rid) {
    let index = bmIndex.get(rows);
    if (index && index.n !== D.feedN) {
      for (let i = 0; i < rows.length; i++) {
        if (!D.feedFresh(rows[i], index) && D.sync.rowId(rows[i]) !== index.ids[i]) { index = null; break; }
      }
      if (index) index.n = D.feedN;
    }
    if (!index) {
      const byId = new Map(), ids = rows.map(D.sync.rowId);
      ids.forEach((id, i) => {
        if (!byId.has(id)) byId.set(id, []);
        byId.get(id).push(rows[i]);
      });
      bmIndex.set(rows, (index = { n: D.feedN, byId, ids }));
    }
    return index.byId.get(rid) || [];
  }
  // Блок закладки в отрисованной ленте (лента виртуальная — далёкой строки в DOM нет).
  function bmFind(bm, rows) {
    for (const row of rows ? bmRowsFor(rows, bm.rid) : document.querySelectorAll(`${D.sync.SYNC_SCROLLER} ${D.sync.SYNC_ROW}`)) {
      if (D.sync.rowId(row) !== bm.rid) continue;
      if (bm.sig === 'ROW') return { el: row, row, blocks: [], s: row.closest(D.sync.SYNC_SCROLLER) };
      const blocks = bmBlocks(row);
      const same = blocks.filter((b) => bmSig(b) === bm.sig);
      // пока второе фото с тем же
      // адресом не дорисовано, первое не годится ни для перехода, ни для обновления сохранённой копии.
      const el = bm.n != null && same[0] instanceof HTMLImageElement ? same[bm.n] : same[bm.n] || same[0];
      if (el) return { el, row, blocks, s: row.closest(D.sync.SYNC_SCROLLER) };
    }
    return null;
  }
  function bmName(el) {
    if (el.matches('img, video')) return el.matches('img') ? D.t('Картинка', 'Image') : D.t('Видео', 'Video');
    // Имя — видимый текст: строки через <br> не слипаются («…287KStop says…»); код и вся строка — первые слова.
    const t = bmClean(el.matches('[data-eo-fold-head]') ? bmFoldTitle(el)
      : (!el.matches(`.epitaxy-codeblock, ${D.sync.SYNC_ROW}`) && bmClean(bmVisText(el)).slice(0, 80)) || bmText(el, 80, true));
    return t.length > 48 ? `${t.slice(0, 46).trim()}…` : t || D.t('Закладка', 'Bookmark');
  }
  /* номер закладки — поле k, постоянное: новая — следующий номер в чате, перестановка меняет порядок
     (o), не номера; снятая освобождает свой номер (новые его не берут, пока есть номера больше). Старым без k — номера по
     нынешнему порядку, один раз: на экране ничего не сменится. */
  function bmNumFix(list) {
    const seen = new Set();
    for (const b of list) if (b.k > 0) seen.add(b.k);
    if (seen.size === list.length) return false;
    seen.clear();
    let k = Math.max(0, ...list.map((b) => b.k || 0));
    for (const b of [...list].sort(bmCmp)) {
      if (!(b.k > 0) || seen.has(b.k)) b.k = ++k;
      seen.add(b.k);
    }
    return true;
  }
  function bmAdd(id, base) {
    const list = bmList();
    if (list.some((b) => b.rid === id.rid && b.sig === id.sig && b.n === id.n)) { D.ui.toast(D.t('Здесь уже есть закладка', 'Already bookmarked'), 1600); return; }
    // Одинаковые имена (картинки, видео) не различить — номер: «Картинка 2».
    let name = base;
    for (let k = 2; list.some((b) => b.name === name); k++) name = `${base} ${k}`;
    const nid = Math.random().toString(36).slice(2, 10);
    bmNumFix(list);
    list.push({ id: nid, ...id, name, at: Date.now(), k: Math.max(0, ...list.map((b) => b.k || 0)) + 1 });
    if (!bmSave(list)) {
      D.ui.toast(D.t('Закладка не сохранилась: хранилище заполнено', 'Bookmark not saved: storage is full'), 3000);
      return;
    }
    D.bmMan.bmChatsRemember();
    // Снимок места для превью — до плашки, чтобы её не было на снимке; и фрагмент ленты (bmFrag).
    const f = bmFind(list[list.length - 1]);
    if (f) D.bm.bmFragSave(nid, f.row, f.el);
    D.bmMan.bmShot(nid, f?.el).then(() => D.ui.toast(D.t('Закладка добавлена', 'Bookmark added'), 1400));
  }
  function bmDel(id) { return bmSave(bmList().filter((b) => b.id !== id)); }
  // Снять с отменой: «Отменить» возвращает закладку в тот же чат на то же место в списке. el — плитка или
  // значок, с которого сняли: плашка встаёт рядом с ним (undoToast, near).
  function bmDelUndo(id, el, path = location.pathname, refresh) {
    const list = bmAll()[path] || [];
    const at = list.findIndex((b) => b.id === id);
    if (at < 0) return;
    const bm = { ...list[at] };
    const near = el?.isConnected ? el.getBoundingClientRect() : null;
    D.bm.bmTip(null);
    if (!bmSave(list.filter((b) => b.id !== id), path)) return;
    refresh?.();
    D.ui.undoToast(D.t('Удалено', 'Deleted'), () => {
      bmCache = null; // другая вкладка уже могла занять освободившийся номер
      const now = (bmAll()[path] || []).map((b) => ({ ...b }));
      if (now.some((b) => b.id === id)) return;
      if (now.some((b) => b.k === bm.k)) bm.k = Math.max(0, ...now.map((b) => b.k || 0)) + 1;
      now.splice(Math.min(at, now.length), 0, bm);
      if (bmSave(now, path)) refresh?.();
    }, 5, near);
  }

  /* «Закладки ещё местами надо менять»: свой порядок — поле o (перетаскивание плитки в полосе или строки в окне
     закладок); без него — по месту в чате. Новые без o — в конец, по месту. */
  const bmCmp = (a, b) => (a.o ?? 1e9) - (b.o ?? 1e9) || a.ri - b.ri || a.n - b.n || a.at - b.at;
  function bmReorder(path, ids) {
    const list = (bmAll()[path] || []).map((b) => ({ ...b }));
    const rest = list.filter((b) => !ids.includes(b.id)).sort(bmCmp).map((b) => b.id);
    const all = [...ids, ...rest];
    for (const b of list) b.o = all.indexOf(b.id);
    bmSave(list, path);
  }
  // С bmFirstShown и ниже — для частей bookmarks-2…5.js (свои имена они дописывают сами, Object.defineProperties).
  D.bm = {
    BM_KEY, BM_SVG, BM_NUM, BM_X, get bmCache() { return bmCache; }, set bmCache(v$) { bmCache = v$; }, bmAll, bmList,
    bmSave, bmBlocks, bmBox, bmStrip, bmFeed, bmIdOf, bmFind, bmNumFix, bmAdd, bmDel, bmCmp, bmReorder,
    bmFirstShown, bmReal, bmY, bmRowAt, bmRowsFor, bmAt, bmName, bmDelUndo,
    get bmBoxMem() { return bmBoxMem; }, set bmBoxMem(v$) { bmBoxMem = v$; if (!v$) bmStripMem = null; }, // и память полос (bmStrip)
  };
})();
