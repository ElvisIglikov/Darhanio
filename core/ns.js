// core/ns.js — вход: стоп старой копии, отмена копии (ac, signal), корень страницы, опоры SEL, ранние перехваты D.early.
// Пила (tools/pila) из content.js: «вход».
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: feat/file-nums.js (D.cn.cnHit, D.cn.cnInsert, D.cn.cnHover),
//   feat/select.js (D.select.selDown, D.select.selClick, D.select.selKey), feat/ovf.js (D.ovf.ovfTake, D.ovf.ovfSent),
//   feat/bookmarks-2.js (D.bm.bmCtxOn), feat/dock-4.js (D.dock.SEND_BTN), core/loop.js (D.loop.scheduleFeed).
// Зовут: 130 файлов (feat/ 108, kit/ 15, core/ 6, shared/ 1); главные: feat/uizoom.js ×8, feat/watchdog.js ×8,
//   feat/files.js ×8, feat/bookmarks-3.js ×8, feat/select.js ×8, feat/dock.js ×7, feat/themes-2.js ×7,
//   feat/fullview.js ×7, feat/sync.js ×7, feat/feed-align.js ×7.
// Отдаёт D.input: kbNav, kbFocus.
// Отдаёт D: ac, signal, html, SEL, shown, sidePane, feedN, outN, feedTouched, feedEo, feedFresh, feedRows, qsAll,
//   qsStill, calm, moveN, onStart, loaded, early.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - D.early — один слушатель на тип (window, захват), fn по числу (план распила, п. 2.3, 3.3): порядок ранних
//     перехватов виден числом, а не местом строки; зона встаёт в него своим числом из своего файла (п. 2.5).
//   - Числа 1000–1008 — прежний порядок сырых слушателей этого файла (Р2.2): поведение то же, в журнале шпиона
//     вместо нескольких слушателей одного типа — один диспетчер.
//   - D.loaded() — опора сверки модулей (Р2.1, core/start.js): слушатель error окна стоит здесь, в первом нашем файле
//     группы, и видит файлы ниже по манифесту, в том числе выше core/loop.js; D.loaded() снимает его и отдаёт Map «путь
//     в расширении → ошибка» упавших при загрузке. Не видит: lib/zipstore.js и shared/consts.js (в группе до ns.js),
//     zoom.js и wco.js (document_start), hvframe.js (document_start, все рамки), fiber.js (мир MAIN).
// Камни:
//   - stopImmediatePropagation внутри fn гасит следующие fn: диспетчер ставит событию своё свойство на время разбора.
//     Звать его через Event.prototype напрямую — диспетчер этого не увидит.
//   - passive задаёт первая регистрация типа (pointermove — passive); fn, которой нужен preventDefault, — другой тип;
//     разный passive у fn одного типа — ошибка в консоль, не молча.
//   - Зоны, чьи fn зовут ранние перехваты, грузятся ниже по манифесту: отсюда — только через ?. (WF1 09.12).
//   - для проверок, не мёртвое: D.input.kbNav — его читает только юнит; модули не читают — не убирать.
// Проверка: tools/test/kit/yadro/ (полигон D.early), зоны zakladki, prosmotr, pole, fajly.
(() => {
  const D = (globalThis.Darhanio = {}); // единственный, кто создаёт D; остальные читают первой строкой
  const starts = []; // D.onStart — после всех файлов (core/start.js): наблюдатели и первый круг, как в конце монолита
  D.onStart = (fn) => { starts.push(fn); };
  // WF1 09.12: каждая функция под своей защитой — падение одной регистрации раньше отменяло все после неё, а среди них
  // watch() и первый schedule() из core/start.js: расширение молча не стартовало.
  D.onStart.run = () => {
    for (const fn of starts.splice(0)) {
      try { fn(); } catch (err) { console.error('Darhanio: запуск', err); }
    }
  };
  // Копия скрипта могла уже работать на странице (после автообновления расширения, см. background.js):
  // просим её выключиться, а сами слушаем такую же просьбу от следующей копии.
  document.dispatchEvent(new CustomEvent('darhanio:stop'));
  const ac = new AbortController();
  const signal = ac.signal;
  // Сверка модулей: файл расширения, бросивший исключение при загрузке, — отсюда и ниже (D.loaded — шапка, «Почему так»).
  const loadErr = new Map(); // путь в расширении → ошибка
  let extUrl = '';
  try { extUrl = chrome.runtime.getURL(''); } catch { extUrl = ''; } // контекст расширения уже снят — сверки нет
  const onLoadErr = (e) => {
    const f = e.filename || '';
    if (!extUrl || !f.startsWith(extUrl)) return;
    const rel = f.slice(extUrl.length);
    if (!loadErr.has(rel)) loadErr.set(rel, e.error || new Error(e.message));
  };
  addEventListener('error', onLoadErr, { signal });
  D.loaded = () => { removeEventListener('error', onLoadErr); return loadErr; };
  /* D.early(тип, fn, число, { passive, once, signal }) — ранние перехваты (Р2.2; план распила, п. 2.3, 3.3). Один слушатель
     на тип события: window, захват, signal копии. Внутри — fn по возрастанию числа, при равных — в порядке регистрации.
     Полосы чисел — docs/STANDART.md: ранние перехваты 1000 + 10 × номер зоны + k (core/ и kit/ — 1000…1009).
     Слушатель типа ставится при первой регистрации этого типа, поэтому среди прочих слушателей window он стоит там, где
     раньше стоял первый сырой слушатель. Поведение сырых слушателей сохранено: stopImmediatePropagation в одной fn
     гасит следующие fn и всех слушателей после диспетчера; ошибка одной fn следующим не мешает — уходит в консоль
     необработанной (reportError), как ошибка сырого слушателя; снятая во время разбора fn уже не зовётся.
     opts: passive — задаёт первая регистрация типа (не задан — как у браузера по умолчанию: у wheel и touch на window —
     passive), другой passive у fn того же типа — ошибка в консоль; once — fn один раз; signal — снять fn по отмене;
     прочие поля — ошибка в консоль. Последнюю fn типа сняли — снят и слушатель типа (новая регистрация поставит его
     заново, уже последним среди слушателей window). */
  const early = new Map(); // тип → { list: [{ fn, n, once, off }] по возрастанию n, passive, on }
  const SIP = Event.prototype.stopImmediatePropagation;
  const EARLY_OPTS = ['passive', 'once', 'signal'];
  D.early = (type, fn, n, opts = {}) => {
    const bad = Object.keys(opts || {}).filter((k) => !EARLY_OPTS.includes(k));
    if (bad.length) console.error(`Darhanio: D.early('${type}') — неизвестные поля: ${bad.join(', ')}`);
    const { passive, once = false, signal: own } = opts || {};
    if (own?.aborted) return () => {};
    let ty = early.get(type);
    if (!ty) {
      const list = [];
      const on = (e) => {
        let stop = false;
        // свойство самого события, только на время разбора: отметить, что fn погасила остальных
        e.stopImmediatePropagation = function () { stop = true; return SIP.call(this); };
        try {
          for (const x of list.slice()) {
            if (x.gone) continue;
            if (x.once) x.off();
            try { x.fn(e); } catch (err) { reportError(err); }
            if (stop) break;
          }
        } finally { delete e.stopImmediatePropagation; }
      };
      early.set(type, (ty = { list, passive, on }));
      addEventListener(type, on, passive === undefined ? { capture: true, signal } : { capture: true, passive, signal });
    } else if (passive !== ty.passive) {
      console.error(`Darhanio: D.early('${type}') — passive ${passive}, а у слушателя типа ${ty.passive}: слушатель один, его passive задала первая регистрация`);
    }
    const t = ty, { list } = t;
    if (list.some((x) => x.n === n)) console.error(`Darhanio: D.early('${type}') — число ${n} уже занято`);
    let i = list.length;
    while (i > 0 && list[i - 1].n > n) i--;
    const x = { fn, n, once: !!once, gone: false };
    x.off = () => {
      if (x.gone) return;
      x.gone = true;
      own?.removeEventListener('abort', x.off);
      const j = list.indexOf(x);
      if (j >= 0) list.splice(j, 1);
      if (!list.length && early.get(type) === t) { early.delete(type); removeEventListener(type, t.on, true); }
    };
    list.splice(i, 0, x);
    own?.addEventListener('abort', x.off, { once: true });
    return x.off;
  };
  // Порядок и числа ниже — прежний порядок сырых слушателей (Р2.2): 1000 правая кнопка, 1001 номера «К73», 1002 наведение
  // на номер, 1003 очередь вложений, 1004–1005 отправка, 1006–1008 выделение файлов.
  // Правая кнопка — место для закладки (раздел 62). Слушаем раньше всех: наши меню дальше событие гасят;
  // какие меню уже были до нажатия — чтобы найти вставшее после него.
  D.early('contextmenu', (e) => {
    const before = new Set(document.querySelectorAll('.eo-ctx, [role="menu"]'));
    setTimeout(() => D.bm?.bmCtxOn(e, before));
  }, 1000);
  // Слушатели ниже ставим раньше файлов зон — зону зовём через ?. (WF1 09.12): файл зоны не загрузился — слушатель
  // молчит, а не бросает на каждое движение мыши и нажатие. Порядок и capture — контракт п. 2.3 плана распила.
  // Номер «К73» у картинки Claude — нажатие вставляет его в поле (раздел «Номера файлов Claude»). Слушаем
  // раньше всех: просмотрщик картинок (наш и claude.ai) нажатие по номеру не получает.
  const cnTake = (t) => (e) => {
    if (e.button !== 0 || !D.cn?.cnHit(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (t === 'click') D.cn?.cnInsert(D.cn.cnHit(e).getAttribute('data-eo-cn'));
  };
  D.early('pointerdown', cnTake('pointerdown'), 1001);
  D.early('mousedown', cnTake('mousedown'), 1001);
  D.early('mouseup', cnTake('mouseup'), 1001);
  D.early('click', cnTake('click'), 1001);
  D.early('dblclick', cnTake('dblclick'), 1001);
  D.early('pointermove', (e) => D.cn?.cnHover(e), 1002, { passive: true });
  // Вложений больше 20 — лишние в свою очередь (раздел 69). Раньше всех: раздел 57 и claude.ai видят только то,
  // что легло в поле.
  D.early('paste', (e) => D.ovf?.ovfTake(e, 'paste'), 1003);
  D.early('drop', (e) => D.ovf?.ovfTake(e, 'drop'), 1003);
  D.early('change', (e) => D.ovf?.ovfTake(e, 'change'), 1003);
  // Событие — ovfSent: отправку из бокового чата claude.ai (⌘;) за отправку основного не считает.
  D.early('keydown', (e) => { if (e.key === 'Enter' && e.isTrusted && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.isComposing && e.target.closest?.(SEL.promptEd)) D.ovf?.ovfSent(e); }, 1004);
  D.early('click', (e) => {
    const btn = D.dock?.SEND_BTN && e.target.closest?.(D.dock.SEND_BTN);
    if (btn) D.ovf?.ovfSent(e, btn);
  }, 1005);
  const html = document.documentElement;
  // (раздел 63): выделение файлов перехватывает нажатия раньше всех (просмотр раздела 42, a[download], лайтбокс).
  D.early('pointerdown', (e) => D.select?.selDown(e), 1006);
  D.early('click', (e) => D.select?.selClick(e), 1007);
  D.early('keydown', (e) => D.select?.selKey(e), 1008);
  /* D.input — признак «последний ввод — переход с клавиатуры», одно место на всё (класс ошибки «:focus-visible как
     признак клавиатуры»). Одного :focus-visible мало: Chrome ставит его и кнопке, которой фокус вернули программно после
     любой клавиши, — меню, открытое щелчком, на Esc возвращает фокус своей кнопке (Radix у claude.ai, kit/menu.js), и
     подсказки, превью и «фокус не уводим» срабатывали без клавиатуры. kbNav(): доверенный Tab — до доверенного
     pointerdown (фокус Tab'ом Chrome переводит уже после keydown); стрелка, Home, End — только пока идёт их keydown:
     фокус, переведённый обработчиком стрелки (↑↓ по закладкам, номерам, меню), — с клавиатуры, а возврат фокуса меню по
     Esc после стрелок внутри меню — нет (dock-tablet не держит фокус на кнопке шапки, tools/test/unit/fokus-planshet).
     kbFocus(el) — el в фокусе с клавиатуры: kbNav() и :focus-visible. Число 1000 — раньше прочих ранних перехватов
     keydown и pointerdown: fn, погасившая событие, не прячет его от признака. Проверка: unit/vvod-klaviatura.test.js. */
  let tabNav = false, navKey = null;
  const NAV_KEY = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);
  const kbNav = () => tabNav || navKey?.eventPhase > 0; // eventPhase 0 — keydown стрелки уже прошёл
  D.input = { kbNav, kbFocus: (el) => kbNav() && !!el?.matches?.(':focus-visible') };
  D.early('keydown', (e) => {
    if (!e.isTrusted) return;
    if (e.key === 'Tab') tabNav = true;
    else if (NAV_KEY.has(e.key)) navKey = e;
  }, 1000);
  D.early('pointerdown', (e) => { if (e.isTrusted) tabNav = false; }, 1000);
  const SEL = {
    // Поле, где человек печатает: любое, и contenteditable="plaintext-only" (пункт заметки) — одно определение для
    // горячих клавиш и перехватов вложений (r40-zametki-dubl: узкий список пропускал пункт заметки).
    field: 'input, textarea, select, [contenteditable]:not([contenteditable="false"])',
    panel: '[data-perf-region="side_pane"]',
    title: '.epitaxy-chat-panel .epitaxy-titlebar',
    sideTop: '.df-titlebar, .df-top-row, header[data-sidebar-top-bar]', // шапка левой панели: надпись недели и переключатель (с рельсом — в .df-top-row, r8-shapka; новая шапка claude.ai без классов — header[data-sidebar-top-bar])
    prompt: '.epitaxy-chat-panel .epitaxy-prompt',
    promptStandIn: '.epitaxy-chat-panel [data-composer-stand-in]', // баннер вместо поля ввода (архивный чат) — сторож, r9-papka
    // Сессия Remote Control не в сети (живой стенд 15.12): поля нет, в колонке поля карточка claude.ai «Ваш компьютер больше не
    // подключен к этой сессии» с кнопкой «Новая сессия»; [data-composer-stand-in] у неё нет — сторож (noBox), r-oflajn
    promptOffline: '.epitaxy-chat-panel [data-code-composer-column] [data-error-card-headline]',
    // Колонка поля ввода целиком (поле, карточка «не в сети», баннер архива): низ окна HTML «На высоту» — над её карточкой (feat/html-2.js hvpTallBox)
    composerCol: '.epitaxy-chat-panel [data-code-composer-column]',
    // Подпись ряда сессии в левом списке, скрытая от поиска по странице: « Remote Control · Не в сети» — feat/dock.js offlineHold
    rowNote: '[data-find-omitted]',
    rowLink: 'a[href*="/session_"]',
    msgRow: '[class~="group/message-row"]', // колонка сообщения в ленте (раздел 63)
    msg: '[data-cds="AssistantMessage"], [data-cds="UserMessage"]', // сообщение: подпись группы файлов — не выше него (раздел 63)
    placeholder: '[data-composer-placeholder]', // подсказка claude.ai в поле — отдельный слой, не в редакторе
    btn: 'button, [role="button"]', // кнопки (столбик кнопок шапки в полном просмотре, bmHeadBtns)
    btnSvg: ':is(button, [role="button"]) svg', // значки этих кнопок (их размер — колонке луп, uzHeadSize)
    // Левый край поля (pminView): рисунок значка «+», редактор, полка вложений и плитка на ней.
    svgShape: 'path, line, rect, circle, polyline, polygon', pm: '.ProseMirror', shelf: '.epitaxy-attachment-shelf', attach: '[data-cds-attachment]',
    // Рамка поля и прокрутка текста в ней: отступы текста поля от рамки (polePads, r40-pole-otstupy).
    composerCard: '[data-cds-part="composer-card"]', promptInput: '.epitaxy-prompt-input',
    chinTrail: '[data-cds-part="chin-trailing"]', // правая группа ряда «+» (модель, кольцо) — не цепочка «⌄» (pminView, r7-glaza-b)
    chinInk: '[data-cds-part="chin-trailing"] svg', // значки этой группы: правый край поля в «строке» — по кольцу (promptAlign, r24-pole-kraya)
    chin: '[data-cds="ChatComposerChin"]', modelRow: '[data-size][data-touch-size]', // ряд под полем и строка модели в нём (pminView, r24-svertka)
    headMore: '.epitaxy-chat-panel .epitaxy-titlebar :is([data-title-caret], .eo-folder)', // «•••» названия и папка — под столбиком шапки (bmHeadMore)
    scroller: '[data-epitaxy-behind-title-bar="scroller"]', // лента (поле под закладки справа — в ней, bmPadSet)
    promptCol: '[data-epitaxy-chat-column]:has(.epitaxy-prompt)', // колонка поля ввода (то же поле)
    // Повтор файла в ходе Claude (dupSync, раздел 63): плитка картинки результата Read и шапка вызова, строка ленты,
    // ход человека, имя у карточки файла, кнопки скачивания при карточке.
    dupRead: '[data-testid="tool-image-open"]', // в строке ленты
    dupHead: '[data-testid="tool-row-header"]',
    dupItem: '[data-item-key]',
    dupHuman: '.epitaxy-user-turn, [data-testid="user-message"]',
    dupImg: 'img',
    dupCardTitle: '[data-cds="CardLink"][title]',
    dupTitle: '[title]',
    dupDl: 'a[download]',
    dupBdi: 'bdi',
    dupKeep: '.eo-dl, a[download], button[data-cds="Button"]',
    // Картинка плашкой файла (раздел 56б): плашка, её ссылка, ссылка-загрузка (в ленте и рядом с плашкой),
    // своя картинка у плашки, ход человека.
    card: '[data-cds="Card"]', cardIn: ':scope > [data-cds="Card"]', cardLink: '[data-cds="CardLink"]',
    feedCard: '.epitaxy-chat-panel [data-cds="Card"]', dlA: 'a[download][href]', dlAIn: ':scope > a[download][href]',
    feedDlA: '.epitaxy-chat-panel a[download][href]', ownMedia: 'img, video', humanTurn: '.epitaxy-user-turn',
    chatPanel: 'epitaxy-chat-panel', chatPanelSel: '.epitaxy-chat-panel', tileSlot: '.tiles-slot', tileShell: '.tiles-shell', // колонка чата (имя класса; селектор — для closest, «Шрифт ленты» r20-pole), её слот (chatSlotMark) и плитка в слоте
    paneStrip: '[data-side-panel-strip]', // строка вкладок правой панели («+» в ней приходит позже, feat/dock.js layout)
    // Строка вкладок в шапке панели, вкладка и текст её подписи (feat/header.js: папка в строке, tabFit).
    paneStripHead: '[data-pane-first-header] [data-side-panel-strip]', paneTab: '[data-vtb-id]', paneTabText: '[data-vtb-label] > span',
    // Лента и её строка; в строке: карточка файла, запись с номером, реплика человека, её вложение;
    // строки навигации слева и их блок (разбор только новых и изменённых строк).
    feed: '[data-perf-region="transcript"]', feedRow: '[data-testid="transcript-row"]',
    fileCard: ':is([data-cds="Card"], [data-cds="CardMedia"])', entryIdx: '[data-epitaxy-entry-index]',
    userMsg: '[data-cds="UserMessage"][data-turn-key]', msgAtt: '[data-cds="MessageAttachments"] > [data-cds^="MessageAttachments"]',
    navItem: '[data-nav-item]', navPin: '[data-testid="nav-pin-rows"]',
    // «Подглядывание» выехало и кнопки его переключателя «чат | код» (peekSbFit).
    peekOpen: 'aside.dframe-sidebar[data-eo-rail] > .dframe-sidebar-body:not([inert])',
    peekRadio: 'aside.dframe-sidebar[data-eo-rail] .df-peek-mode-switch [role="radio"]',
    // Левая панель над нашими элементами (sideBox): без имён классов claude.ai (они меняются) — по роли.
    // Наше на body — пропускаем при поиске под точкой. sideHide — что прячем под выехавшей панелью целиком: карточка
    // «Продолжить» (срез по краю панели оставил бы её без подписи слева, Esc её — по этой метке, feat/chatday.js);
    // прочие наши слои на body (тянулки, «Свернуть» за «+») панель срезает по своей рамке (peekCut, feat/uizoom.js).
    sideCover: 'aside, nav, [role="navigation"], [data-testid="sidebar"]', sideOurs: 'body > :is([class^="eo-"], [class*=" eo-"])',
    sideHide: '.eo-cont',
    // Шторка меню в окне ≤ 600 px (css/52-fullview.css): тело во всю ширину; закрытая — inert (sideBox, круг 5).
    sideSheet: '[data-phone-sheet-opened]:not([inert])',
    // Левая панель (/new — aside, /code — #sidebar) и кнопка под мышью в ней — подсказки шапки (fullview tipSpot).
    sidePanel: 'aside, [data-testid="sidebar"]', sideHover: ':is(aside, [data-testid="sidebar"]) :is(button, a, [role="tab"], [role="radio"]):hover',
    // Левая панель для цвета темы (leftPanel): по классу; нет класса (другая сборка claude.ai) — кандидаты по роли,
    // из них — у левого края окна во всю высоту; любая из двух (класс или наша метка data-eo-lp).
    leftPanel: 'aside.dframe-sidebar', leftPanelGeo: 'aside, nav, [role="navigation"], [data-testid="sidebar"], #frame-peek-popover',
    leftPanelAny: ':is(aside.dframe-sidebar, [data-eo-lp])',
    // Не панель: кандидат внутри чужого диалога или меню (ревью Astra R-cl-levaya-cvet); панель-диалог — поверх чата.
    leftPanelSkip: '[role="dialog"], [role="menu"]', leftPanelOver: '#frame-peek-popover, [role="dialog"]',
    // Шторка без класса: и закрытую через display:none (0×0) пересматриваем каждый проход (ревью Astra R-cl-levaya-cvet4).
    leftPanelPeek: '#frame-peek-popover, [data-testid="sidebar"]',
    // Скрытая (inert) — не метим; полоса свёрнутого меню — aside; наша метка у панели без класса — «Левая» в меню тем.
    leftPanelInert: '[inert]', leftRail: 'aside', leftPanelOwn: '[data-eo-lp]:not(aside.dframe-sidebar *)',
    // Меню свёрнуто в полосу — его выезжающая панель («подглядывание», #frame-peek-popover) внутри aside.
    leftPeek: ':scope > .dframe-sidebar-body, :scope > [data-testid="sidebar"]',
    // Ссылка на файл этого Мака (fileDlLocal); разделитель и пункты родного меню (раздел 58).
    fileRef: '[data-testid="file-ref-link"], a[href^="file:" i], a[href^="computer:" i]',
    menuSep: '[role="separator"]:not([data-eo-mi-topsep])', menuItem: '[role^="menuitem"]',
  };
  /* 0.6.80: claude.ai держит закрытую вкладку файла в DOM невидимой («tiles-slot
     invisible», visibility: hidden) со своим side_pane поверх колонки чата. Первый side_pane в документе был ею —
     поле ввода и шапка уезжали влево узкой полосой, просмотр «слева» ложился на левое меню. Берём только видимую. */
  const shown = (e) => (e.checkVisibility ? e.checkVisibility({ visibilityProperty: true }) : getComputedStyle(e).visibility !== 'hidden');
  const sidePane = () => qsAll(SEL.panel).find(shown) || null;
  /* проход update() обходил всю ленту на каждую перемену страницы — на 3000
     ходах каждое нажатие клавиши перебирало десятки тысяч узлов, и Chrome под этот перебор раздувал память. Теперь разбор
     строки ленты (карточки файлов, их адреса, выбор, повторы, номера скринов) помнится до её перемены: наблюдатель метит
     строку, где поменялись узлы, текст или атрибуты (кроме наших data-eo-*), и сбрасывает список строк, когда в ленте вне
     строк что-то пришло или ушло (лента виртуальная — строки приходят и уходят). Всё наше в ленте — внутри строк
     (data-testid="transcript-row", plans/inv-sync3.md, 2.3). Списки вне ленты (side_pane, строки навигации) — до прихода
     или ухода таких узлов (qsAll). */
  let feedN = 1; // номер последней перемены
  /* outN — номер последней перемены вне строк ленты (узлы, текст, атрибуты, кроме наших data-eo-*): что лежит
     поверх ленты и у её краёв (панели, меню), без перемены outN — то же. Свои покадровые анимации (Clawd, как OWN_ANIM
     в core/loop-2.js) не в счёт: они идут 12 раз в секунду и сами ничего на странице не двигают. Набор в редакторе поля
     (FIELD, как в core/loop-2.js) — тоже: текст поля панелей у краёв не двигает, а outN на каждую клавишу снимал память
     точек paneRects и sideBox, и каждый кадр набора на lenta-4000 заново искал узлы в точках (~25 мс на кадр).
     Наши data-eo-* на <html> — в счёт (круг 2): это общие переключатели CSS (тема, «без заголовка», вид HTML в ленте,
     размер плиток), часть из них ставится без class и style — без outN память точек их не замечала. Пишут их только
     при перемене (applyViewerLook, applyFonts, titleButtons сверяют), так что кадр за кадром outN они не двигают. */
  let outN = 1;
  const OWN_ANIM = '.eo-cwk, .eo-clawd', FIELD = '.epitaxy-prompt [contenteditable="true"]';
  const feedTouched = new WeakMap(); // строка ленты → номер её последней перемены
  const feedEo = new WeakMap(); // строка → номер последней смены наших меток data-eo-* в ней (они меняют её текст на экране)
  const feedFresh = (row, e) => !!e && e.n >= (feedTouched.get(row) || 0); // запись e о строке ещё верна
  let feedRowList = null; // строки всех лент по порядку; null — собрать заново
  const feedRows = () => (feedRowList ||= [...document.querySelectorAll(`${SEL.feed} ${SEL.feedRow}`)]);
  const qsMemo = new Map(); // селектор узлов вне ленты → их список
  const qsAll = (s) => { let l = qsMemo.get(s); if (!l) qsMemo.set(s, (l = [...document.querySelectorAll(s)])); return l; };
  /* круг 2: первый узел по селектору, пока на странице ничего не менялось — ни в строках ленты (feedN), ни вне
     их (outN). Для того, что ищется по документу на каждом проходе и чаще всего не находится (карточка разрешения): такой
     поиск обходит всю ленту (lenta-4000 — доли мс на вызов, а короткий проход поля идёт на каждую клавишу). Не для
     селекторов, чьё совпадение зависит от текста поля ввода, Clawd или наших data-eo-* не на <html>: их перемены
     feedN и outN не двигают. */
  let stillKey = '';
  const stillMemo = new Map();
  const qsStill = (s) => {
    const k = `${feedN}|${outN}`;
    if (k !== stillKey) { stillKey = k; stillMemo.clear(); }
    let e = stillMemo.get(s);
    if (e === undefined || (e && !e.isConnected)) stillMemo.set(s, (e = document.querySelector(s)));
    return e;
  };
  /* круг 2: что-то на странице едет — идут переходы и анимации CSS, кроме наших (eo-*: маскот, ожидание PDF —
     панелей не двигают). Память точек paneRects и sideBox держалась срок (1 с) после перемены и потом искала ещё раз —
     на переезд панели переходом CSS (~14 мс на lenta-4000 у каждой). Если в миг поиска ничего не ехало и до конца срока
     ничего не тронулось (moveN тот же), найденное окончательное — второй поиск не нужен. По событиям, а не
     document.getAnimations: тот на lenta-4000 — 36 мс на вызов. Переход, начатый самим поиском (пересчёт стиля в точке),
     приходит событием transitionrun позже — moveN растёт, и через срок ищем, как раньше. Ушедший со страницы узел
     событий конца не шлёт — его снимаем при проверке. */
  const ours = (e) => { for (let a = e; a && a !== html; a = a.parentElement) { if (/^(eo-|darhanio)/.test(a.id)) return true; for (const k of a.classList) if (k.startsWith('eo-')) return true; } return false; };
  let moveN = 0;
  const moving = new Map(); // узел → сколько на нём идёт переходов и анимаций
  const onMove = (e) => {
    const t = e.target;
    if (!(t instanceof Element) || ours(t)) return;
    if (e.type === 'transitionrun' || e.type === 'animationstart') { moving.set(t, (moving.get(t) || 0) + 1); moveN++; return; }
    const n = (moving.get(t) || 0) - 1;
    if (n > 0) moving.set(t, n); else moving.delete(t);
  };
  for (const k of ['transitionrun', 'transitionend', 'transitioncancel', 'animationstart', 'animationend', 'animationcancel']) document.addEventListener(k, onMove, { capture: true, passive: true, signal });
  const calm = () => { for (const t of moving.keys()) if (!t.isConnected) moving.delete(t); return moving.size === 0; };
  const QS_ATTR = new Set(['data-perf-region', 'data-testid', 'data-nav-item', 'role', 'data-action', 'aria-keyshortcuts']); // от них зависят списки (последние два — кнопки микрофона, feat/mic.js)
  const feedMo = new MutationObserver((list) => {
    let prev, row, out, removed = false;
    for (const m of list) {
      const attr = m.type === 'attributes' ? m.attributeName : '';
      const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      // Несколько записей style, class, data-* одного узла подряд — один подъём до строки в этой пачке.
      if (t !== prev) { prev = t; row = t?.closest(SEL.feedRow); out = !row && !!t && !t.closest(OWN_ANIM) && !t.closest(FIELD); }
      if (attr.startsWith('data-eo')) { if (row) feedEo.set(row, ++feedN); else if (t === html) outN++; continue; }
      if (row) feedTouched.set(row, ++feedN);
      else if (out) outN++;
      // rowId внешней строки может брать первый ключ из вложенной строки.
      if (row && (m.type === 'childList' || attr === 'data-item-key' || attr === 'data-turn-key')) {
        for (let up = row.parentElement?.closest(SEL.feedRow); up; up = up.parentElement?.closest(SEL.feedRow)) feedTouched.set(up, feedN);
      }
      if (QS_ATTR.has(attr)) {
        if (attr === 'data-perf-region' || attr === 'data-testid') feedRowList = null;
        qsMemo.clear();
      }
      if (m.type !== 'childList' || row || !t) continue;
      if (t.localName === 'g' && t.parentElement?.classList.contains('eo-clawd')) continue; // меняются только пути кадра SVG
      if (feedRowList && t.closest(SEL.feed)) feedRowList = null;
      for (const nodes of [m.addedNodes, m.removedNodes]) for (const n of nodes) {
        if (n.nodeType !== 1) continue;
        if (feedRowList && (n.matches(SEL.feedRow) || n.matches(SEL.feed) || (n.firstElementChild && n.querySelector(SEL.feed)))) feedRowList = null;
        if (!n.isConnected) { removed = true; continue; }
        for (const s of qsMemo.keys()) if (n.matches(s) || (n.firstElementChild && n.querySelector(s))) qsMemo.delete(s);
      }
    }
    // У снятого поля уже нет предка .epitaxy-chat-panel, поэтому matches(SEL.prompt) его не найдёт.
    // Сверяем сами списки один раз за пачку, без обхода каждого снятого поддерева.
    if (removed) for (const [s, els] of qsMemo) if (els.some((el) => !el.isConnected)) qsMemo.delete(s);
  });
  D.onStart(() => { feedMo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true }); });
  // Картинка или ролик в строке догрузились — размеры в ней другие (поле пары ↓, мелкая карточка) без перемены узлов.
  // WF1 09.12: и будим кадр ленты — метку раньше подхватывал только чей-то посторонний кадр, а в покое их нет (замер
  // WF1, раздел 0): пара ↓ и карточка вставали не на место до первого движения. Кадр ленты, не общий: сотню картинок
  // догрузки троттлинг сводит в один-два прохода. D.loop — позже по манифесту, отсюда — через ?.
  // Слушаем на document, не на window (доводка Г1): по DOM событие load у <img> до window не идёт ни в capture, ни в
  // bubble (Document «get the parent» для load — null), и слушатель на window картинок не видел вовсе — метка и кадр
  // работали только для ролика (loadedmetadata). Capture на document ловит оба.
  for (const t of ['load', 'loadedmetadata']) {
    document.addEventListener(t, (e) => {
      const r = e.target instanceof Element ? e.target.closest(SEL.feedRow) : null;
      if (r) { feedTouched.set(r, ++feedN); D.loop?.scheduleFeed(); }
    }, { capture: true, signal });
  }
  signal.addEventListener('abort', () => { feedMo.disconnect(); feedRowList = null; qsMemo.clear(); stillMemo.clear(); });
  Object.defineProperties(D, Object.getOwnPropertyDescriptors({
    ac, signal, html, SEL, shown, sidePane, get feedN() { return feedN; }, get outN() { return outN; }, feedTouched, feedEo, feedFresh, feedRows,
    qsAll, qsStill, calm, get moveN() { return moveN; },
  }));
})();
