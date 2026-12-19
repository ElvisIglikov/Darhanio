// feat/html.js — HTML рядом с чатом, основа: ключи, тексты, значки, путь к файлу и поиск файла под щелчком.
// Пила (tools/pila) из content.js: «42. HTML-файлы — просмотр рядом с чатом»; распил-2 — части ниже, в «Почему так».
//
// Разделы: 42. HTML-файлы — просмотр рядом с чатом.
// Стили: css/39-html.css.
// Опоры: D.SEL, D.feedEo, D.feedFresh, D.feedN, D.feedRows, D.icon, D.t,
//   feat/header.js (D.header.folderNow, D.header.folderStore, D.header.sidNow +1), feat/html-panel.js (D.hv.HV_MAC),
//   core/store-2.js (D.store.lookGet), feat/pdf.js (D.pdf.pdfCardOf), feat/limits.js (D.limits.orgId).
// Зовут: feat/html-panel.js ×17, feat/html-menu.js ×14, feat/html-tiles.js ×8, feat/html-monitor.js ×8,
//   feat/html-2.js ×7, feat/files.js ×7, feat/html-win.js ×6, feat/video-feed.js ×6, feat/html-tiles-view.js ×5,
//   feat/viewer-8.js ×4, feat/header.js ×3, feat/uizoom-2.js ×3, feat/pdf.js ×3, feat/themes-menu.js ×2,
//   feat/ovf.js ×2, feat/pole-menu.js ×2, feat/feed-links.js ×2, feat/feed-polya.js ×2, feat/ext.js ×2,
//   feat/mods-okno.js ×2, feat/mods-chat.js ×2, feat/limits.js ×1, feat/uizoom.js ×1, feat/viewer-7.js ×1,
//   feat/themes-first.js ×1, feat/nav-newtab.js ×1, feat/feed.js ×1, feat/header-2.js ×1, feat/fonts.js ×1,
//   feat/feed-2.js ×1, feat/ochered.js ×1, feat/attach-menu.js ×1, feat/feed-align.js ×1, feat/bookmarks-3.js ×1,
//   feat/ext-api.js ×1, feat/ext-dock.js ×1, feat/ext-wbar.js ×1, feat/select.js ×1, feat/select-2.js ×1,
//   feat/mods.js ×1, feat/nav-order.js ×1, feat/nav-own.js ×1, feat/nav-notes.js ×1, feat/nav-edit.js ×1.
// Отдаёт D.hv: HV_MODES, HV_Z_KEY, HV_MD, HV_SCOPE, HV_TEXT, HV_ERR, HV_ICONS, hvIcon, hvPathD, hvExt, hvBase, hvCwd,
//   hvFileUrl, hvOnMac, HV_COPY, hvRel, hvAskFolder, hvFind, HV_MODE_KEY, HV_W_KEY, HV_WIDE, HV_CHAT_MIN,
//   HV_TILES_KEY, HV_TILES_OFF, HV_TILES_MAX, hvMode, hvFrac, hvCwdAny, hvPdfCopy, hvAtt.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - просмотр HTML разложен по подсистемам (распил-2): новичок ищет по тому, что сломалось. Части по манифесту:
//     html.js — основа (ключи, тексты, значки, путь к файлу и поиск файла под щелчком); html-panel.js — панель просмотра
//     (открыть, закрыть, место на экране, правка и сохранение, сообщения рамки); html-tiles.js — список плиток (память,
//     заголовки, номера, сбор из ленты); html-tiles-view.js — колонка плиток слева (вид, меню панели, подсказка, отступ
//     ленты); html-menu.js — меню места и файла, перехват щелчка, правой кнопки и клавиш; html-2.js — превью в ленте,
//     крупное превью, колонки текста; html-win.js — плавающие окна; html-3.js — уборка при выключении копии.
//   - связь частей — D.hv (здесь «D.hv ??= {}» перед своими именами): в начале части «const {…} = D.hv; // <файл>» —
//     только имена выше по манифесту; ниже по манифесту и изменяемые let (hv, hvt, hvtCur…) — «D.hv.<имя>» в теле.
//   - здесь — то, что нужно всем частям и ничего не рисует: путь к файлу ищут и щелчок, и плитки, и превью, и окна.
//   - относительный путь в ссылке — от папки сессии: агенты пишут пути от своей папки.
// Камни:
//   - с 06.12 карточка файла claude.ai сама — ссылка-загрузка (`[data-cds="CardLink"][download]` в
//     `[data-cds="Card"]`), путь — в пропсах: hvFind разбирает её как карточку, иначе клик качал файл.
//   - ответ API после смены чата: папку сессии hvAskFolder запоминает до ожидания — «текущий чат» после await не читать.
//   - hvWants берёт D.hv.HV_MAC из html-panel.js (ниже по манифесту) — только при вызове, не при загрузке.
// Проверка: tools/test/zones/html/; подробно — docs/resheniya/html.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, feedEo, feedFresh, feedRows } = D;

  /* ───────────── 42. HTML-файлы — просмотр рядом с чатом ─────────────
     Клик по карточке или ссылке на .html/.htm глушим на захвате — claude.ai
     панель с кодом не открывает; путь — из ссылки, title карточки, её текста или React-пропсов (fiber.js); относительный —
     от папки сессии или по полному пути того же файла в ленте. Показывает страница расширения viewer.html рамкой
     (claude.ai сам file:// открыть не может). Положения: «Рядом» — слева от ленты, лента сдвигается вправо (ширину
     тянет полоса у правого края панели, двойной щелчок — пополам); «Вместо чата» — всё место ленты; «На всё окно».
     Левое меню и правая панель с полем ввода в первых двух видны. Esc — закрыть (если фокус не в поле ввода).
     С Cmd/Ctrl/Shift/Option клик и правая кнопка — как у claude.ai (код справа, меню Chrome). */
  const HV_MODE_KEY = 'darhanio.hv.mode';
  const HV_W_KEY = 'darhanio.hv.w';
  const HV_MODES = ['side', 'chat', 'full']; // «Шире» убрана
  /* 0.6.98 (план — extension/docs/«1 HTML-просмотр рядом с чатом — план.html»): четыре размера — «Половина»
     (тянется, помнится), «Шире» (⅔ места, тяга по краю — снова «Половина» с новой шириной), «Весь чат», «Всё окно»;
     окно уже 1500 px — левое меню само сворачивается при открытии и возвращается при закрытии, если человек его не
     трогал; плитки открытых HTML под последним значком левой полосы (свои у чата, до 6); «Править» — текст правится
     прямо в просмотре (viewer.js, designMode), «Сохранить» (⌘S) пишет в файл через окно сохранения Chrome — первый
     раз Chrome спросит файл, дальше молча; несохранённое при выходе — строка «Сохранить / Не сохранять / Отмена». */
  const HV_WIDE = 0.68;
  const HV_CHAT_MIN = 400; // ширина чата правее просмотра «рядом», px (hvLayout)
  const HV_TILES_KEY = 'darhanio.hv.tiles';
  const HV_TILES_OFF = 'darhanio.hv.tiles.off'; // закрытые ✕ — сами из ленты не возвращаются, до 500 последних
  const HV_TILES_MAX = 99; // колонку чистит сам человек (✕); переполнение — уходят старые, ни разу не открытые
  const HV_Z_KEY = 'darhanio.hv.zoom';
  /* PDF — как HTML:
     клик — в просмотре рядом (viewer.html, встроенный просмотрщик PDF Chrome), правая кнопка — то же меню, плитки. */
  const HV_PAGE = /\.(?:html?|pdf)$/i;
  /* 0.6.91: ссылка на .md вне папки сессии (../Marketolog/…/PAKET-NA-DA.md) открывала справа
     «Не удаётся прочитать этот файл» — claude.ai читает только файлы своей папки. Такие .md — в нашем просмотре
     (viewer.html читает файл сам и показывает разметкой); .md внутри папки до открывались панелью claude.ai. */
  const HV_MD = /\.(?:md|markdown)$/i;
  /* .md из папки сессии тоже
     в нашем просмотре рядом с чатом, а не в узкой панели claude.ai справа. Облачная сессия (путь /home/…,
     файла на Маке нет) — .md, как раньше, панелью claude.ai. */
  /* ссылка на файл в ответе — PDF, HTML, .md и картинка — в нашем просмотре;
     хвост ?…/#… (лист, якорь) имени не мешает. Картинка облачной сессии (/home/…) — как .md: панелью claude.ai.
     Картинка — только ссылкой текста (img: a[href], file-ref-link): плитка и карточка с самой картинкой (CardLink с
     title-путём) открываются просмотром картинок (viewer*.js), не просмотром файла. */
  const HV_IMG = /\.(?:png|jpe?g|gif|webp|avif|bmp|svg)$/i;
  const hvMedia = (n) => n.getElementsByTagName('img').length + n.getElementsByTagName('video').length > 0;
  function hvWants(raw, panel, img = false) {
    raw = String(raw || '').split(/[?#]/)[0];
    if (HV_PAGE.test(raw)) return true;
    if (!HV_MD.test(raw) && !(img && HV_IMG.test(raw))) return false;
    return !(D.hv.HV_MAC && /^\/home\//.test(hvResolve(raw, panel) || hvCwdAny(panel)));
  }
  const HV_SCOPE = '.epitaxy-chat-panel';
  const HV_TEXT = {
    get side() { return D.t('Рядом с чатом', 'Beside chat'); }, get wide() { return D.t('Рядом — шире', 'Beside — wider'); }, get chat() { return D.t('Весь чат', 'Over chat'); }, get full() { return D.t('Всё окно', 'Full window'); }, get tab() { return D.t('Новая вкладка', 'New tab'); }, get copy() { return D.t('Копировать ссылку', 'Copy link'); },
    get edit() { return D.t('Править текст', 'Edit text'); }, get save() { return D.t('Сохранить (⌘S)', 'Save (⌘S)'); }, get cancel() { return D.t('Выйти из правки (Esc)', 'Stop editing (Esc)'); }, get unsaved() { return D.t('Правка не сохранена', 'Edit not saved'); },
    get saved() { return D.t('Сохранено', 'Saved'); }, get untile() { return D.t('Убрать из списка', 'Remove from list'); },
    get close() { return D.t('Закрыть (Esc)', 'Close (Esc)'); }, get loading() { return D.t('Открываю…', 'Opening…'); }, nopath: (n) => D.t(`Не знаю, в какой папке лежит «${n}».`, `Don’t know which folder “${n}” is in.`),
    get noext() { return D.t('Darhanio обновился — обнови страницу.', 'Darhanio updated — reload the page.'); }, get code() { return D.t('Показать страницу справа', 'Show page on the right'); }, get download() { return D.t('Скачать', 'Download'); },
    get open() { return D.t('Открыть', 'Open'); }, get folder() { return D.t('Показать в папке', 'Show in folder'); }, get copyPath() { return D.t('Копировать путь', 'Copy path'); },
    get native() { return D.t('Файла нет на этом Маке — показал страницу справа', 'File isn’t on this Mac — showing the page on the right'); }, get nocopy() { return D.t('Копию файла с claude.ai получить не вышло.', 'Couldn’t get a copy of the file from claude.ai.'); },
    get zout() { return D.t('Уменьшить (⌘−)', 'Zoom out (⌘−)'); }, get zin() { return D.t('Увеличить (⌘+)', 'Zoom in (⌘+)'); }, get zpct() { return D.t('Вернуть 100\u00a0%', 'Reset to 100%'); }, get print() { return D.t('Печать (⌘P)', 'Print (⌘P)'); },
    get share() { return D.t('Поделиться файлом', 'Share file'); }, get shareLink() { return D.t('Поделиться ссылкой', 'Share link'); }, get more() { return D.t('Ещё', 'More'); },
    get cols() { return D.t('Текст колонками', 'Text in columns'); }, get place() { return D.t('Место просмотра', 'Preview position'); }, get colsOnly() { return D.t('Только для HTML', 'HTML only'); }, get float() { return D.t('Плавающим окном', 'Floating window'); },
  };
  const HV_ERR = {
    get noaccess() { return D.t('Нет доступа к файлам.\nchrome://extensions → Darhanio → «Сведения» → включить «Разрешить доступ к URL файлов».', 'No file access.\nchrome://extensions → Darhanio → “Details” → turn on “Allow access to file URLs”.'); },
    missing: (p) => D.t(`Файл не открылся: его нет на этом компьютере.\n${p}\nЕсли сессия в облаке — файл лежит там, а не на Маке.`, `File didn’t open: it isn’t on this computer.\n${p}\nIf the session is in the cloud, the file is there, not on your Mac.`),
    get bad() { return D.t('Не понимаю адрес файла.', 'Can’t read the file address.'); },
    get nocopy() { return HV_TEXT.nocopy; }, // копию PDF из чата не взять (404, сеть) — viewer.js
    // файл открылся белым — hvframe.js (hv-blank) → viewer.js; Chrome покажет такой файл тоже белым.
    get broken() { return D.t('Файл открылся пустым: он сломан — в <head> не закрыт тег <script>, и весь текст страницы попал в скрипт. Отдельной вкладкой Chrome он тоже белый: поправить надо сам файл или то, что его собирает.', 'File opened blank: it’s broken — a <script> tag in <head> isn’t closed, so the whole page went into the script. It’s blank in a separate Chrome tab too: fix the file itself or whatever builds it.'); },
    get empty() { return D.t('Файл открылся пустым: на странице нет ни текста, ни картинок.', 'File opened blank: the page has no text or images.'); },
    // r23-ssylki: сайт ответил ошибкой и пустой страницей (hvframe.js → viewer.js, код в text) — вместо белой панели
    http: (s) => D.t(`Страница не открылась: сайт ответил ошибкой ${s}${s === 404 ? ' — такой страницы нет.\nСсылка устарела или в ней опечатка.' : '.'}`, `Page didn’t open: the site answered with error ${s}${s === 404 ? ' — no such page.\nThe link is outdated or has a typo.' : '.'}`),
  };
  const HV_ICONS = {
    side: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M12 3v18'],
    wide: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M15.5 3v18'],
    chat: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M18.5 3v18', 'M7 8h7', 'M7 12h7', 'M7 16h5'],
    edit: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'],
    save: ['M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z', 'M17 21v-8H7v8', 'M7 3v5h8'],
    cancel: ['M9 14 4 9l5-5', 'M4 9h10.5a5.5 5.5 0 0 1 0 11H11'],
    // уголки без рамки — знак «снимка области»; теперь
    // рамка, как у соседей «Рядом» и «Весь чат», и две стрелки наружу.
    full: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M13.5 7H17v3.5', 'M10.5 17H7v-3.5'],
    // колонки текста — строки в две колонки, окна (lay) — окна с шапками.
    cols: ['M3 5h7', 'M3 9h7', 'M3 13h7', 'M3 17h5', 'M14 5h7', 'M14 9h7', 'M14 13h7', 'M14 17h5'],
    float: ['M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M12 12h6v5h-6z'],
    monitor: ['M4 4h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z', 'M8 20h8', 'M12 16v4'], // он же — «Второй экран» (feat/html-monitor.js)
    // Кнопка «Отобразить на мониторе» у окна HTML — два экрана (выбор из списка мониторов): рядом с «Вторым экраном» не путается.
    displays: ['M4 8h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z', 'M7 21h6', 'M10 18v3', 'M7 5a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1'],
    // колонки окон: кнопка в шапке; разместить слева / справа (закрашенная половина), добавить колонку с края.
    // Три окна со скруглёнными углами и толстыми шапками (было два — как «Рядом с чатом»); от «Колонок» текста
    // (cols, три голые полосы) отличают шапки и углы.
    lay: ['M3 5.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z', 'M3 8h5', 'M3 6.6h5',
      'M9.5 5.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1z', 'M9.5 8h5', 'M9.5 6.6h5',
      'M16 5.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1z', 'M16 8h5', 'M16 6.6h5'],
    layL: ['M3 5h18v14H3z', 'M12 5v14', 'M5.5 8v8', 'M8.5 8v8'],
    layR: ['M3 5h18v14H3z', 'M12 5v14', 'M15.5 8v8', 'M18.5 8v8'],
    addL: ['M10 5h11v14H10z', 'M15.5 5v14', 'M5 9v6', 'M2 12h6'],
    addR: ['M3 5h11v14H3z', 'M8.5 5v14', 'M19 9v6', 'M16 12h6'],
    tab: ['M15 3h6v6', 'M10 14 21 3', 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6'],
    copy: ['M10 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z', 'M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3'],
    close: ['M18 6 6 18', 'M6 6l12 12'],
    open: ['M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
    print: ['M6 9V3h12v6', 'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2', 'M6 14h12v7H6z'],
    share: ['M12 3v12', 'M8 7l4-4 4 4', 'M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7'],
    more: ['M3.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0', 'M10.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0', 'M17.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0'],
    download: ['M12 3v12', 'M7 10l5 5 5-5', 'M5 21h14'],
    folder: ['M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
    check: ['M5 12l5 5 9-10'],
    seen: ['M21.8 10A10 10 0 1 1 17 3.34', 'm9 11 3 3L22 4'], // «Просмотрено» у файла колонки (Lucide circle-check-big): не путать с галочкой выбора
    // значки подменю папки «Сверху / Снизу / Скрыть».
    top: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M3 9h18'],
    bottom: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M3 15h18'],
    percent: ['M19 5L5 19', 'M6.5 4a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', 'M17.5 15a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z'], // «N% week» в меню надписи
    off: ['M9.9 4.2A9.1 9.1 0 0 1 12 4c7 0 10 8 10 8a17.6 17.6 0 0 1-2.2 3.4', 'M6.6 6.6A17.4 17.4 0 0 0 2 12s3 8 10 8a9.7 9.7 0 0 0 5.4-1.6', 'M9.9 9.9a3 3 0 0 0 4.2 4.2', 'M2 2l20 20'],
    // строки «Шрифт» и «Размер» меню шапки (пути из прототипа shrifty.html; круг «а» — двумя дугами).
    fontA: ['M2.8 18.5L8.4 5.5 14 18.5', 'M4.9 13.8h7', 'M14.9 15.1a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0-6.6 0', 'M21.5 11.6v6.9'],
    sizeA: ['M2.5 18.5L6 10l3.5 8.5', 'M3.8 15.5h4.4', 'M11.4 18.5l5-13 5 13', 'M13.3 13.8h6.2'],
    right: ['M9.5 5.5L16 12l-6.5 6.5'],
    heading: ['M6 5v14', 'M18 5v14', 'M6 12h12'], // подменю «Заголовок чата»
    // «Оформление» — палитра (кнопка справа и строка в меню «…» чата)
    palette: ['M12 21.5a9.5 9.5 0 1 1 9.5-9.5c0 2.6-2.1 4.2-4.6 4.2h-2.1a1.8 1.8 0 0 0-1.3 3l.3.3a1.2 1.2 0 0 1-.9 2z',
      'M12.6 7.2a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0', 'M16.1 10.7a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0', 'M7.4 8.7a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0', 'M6.1 13.2a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0'],
    minus: ['M6 12h12'],
    tune: ['m15 4 5 5', 'M17.5 6.5 5 19', 'M8 3v3', 'M6.5 4.5h3', 'M19 13v3', 'M17.5 14.5h3'], // «Настроить под себя» — палочка с искрой, как в меню оформления
    tall: ['M12 3v18', 'm8 7 4-4 4 4', 'm8 17 4 4 4-4'], // 16.12: «На высоту» у окна HTML в ленте (feat/html-2.js hvpTall)
    fold: ['m7 20 5-5 5 5', 'm7 4 5 5 5-5'], // «Сворачивать» в меню панели HTML — две стрелки к середине
    // «Вид» нескольких HTML в ленте — две карточки рядом / друг под другом
    two: ['M4 5h5a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z', 'M15 5h5a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z'],
    stack: ['M7 3h10a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z', 'M7 14h10a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z'],
    plusS: ['M12 6v12', 'M6 12h12'],
  };
  HV_ICONS.copyPath = HV_ICONS.copy;
  // Части значка — одним путём (r22-bloknot): тот же D.icon.pathD (kit/dom.js), что у D.icon.add списком.
  const hvPathD = D.icon.pathD;
  // Значок — через createElementNS, без innerHTML (Trusted Types на claude.ai).
  function hvIcon(id, size) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    for (const [k, val] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
      'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, val);
    const d = hvPathD(HV_ICONS[id] || []);
    if (d) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.append(p); }
    return svg;
  }
  const hvMode = () => (HV_MODES.includes(D.store.lookGet(HV_MODE_KEY)) ? D.store.lookGet(HV_MODE_KEY) : 'side');
  const hvFrac = () => { const f = parseFloat(D.store.lookGet(HV_W_KEY)); return f >= 0.2 && f <= 0.8 ? f : 0.5; };
  const hvExt = (() => { try { return new URL(chrome.runtime.getURL('')).origin; } catch { return ''; } })();

  // Путь из любой формы ссылки: file:// и computer:// — адрес, %XX раскрываем,
  // ?запрос, #якорь и «:строка» снимаем; кавычки и обратные апострофы вокруг — тоже.
  function hvPathFrom(raw) {
    let t = String(raw ?? '').trim().replace(/^[`'"«]+|[`'"»]+$/g, '');
    const s = /^(?:file|computer):\/\//i.exec(t);
    if (s) { t = t.slice(s[0].length); if (/^localhost\//i.test(t)) t = t.slice(9); }
    t = t.replace(/[?#].*$/s, '');
    if (/%[0-9a-f]{2}/i.test(t)) {
      try { t = decodeURIComponent(t); } catch { t = t.replace(/(?:%[0-9a-f]{2})+/gi, (r) => { try { return decodeURIComponent(r); } catch { return r; } }); }
    }
    return t.replace(/:\d+(?::\d+)?$/, '');
  }
  const hvBase = (p) => p.split('/').filter(Boolean).pop() || p;
  // Папка сессии — React-пропс cwd (fiber.js); нет — пусто.
  // WF2: ответ помним до смены чата — адреса страницы и списка строк ленты (D.feedRows: при смене чата лента новая, и так
  // не возьмём папку старого чата, если спросили между pushState и отрисовкой нового). Вопрос в мир страницы — событие и
  // две записи атрибута, а сбор плиток задаёт его на каждую ссылку: 859 мс за загрузку lenta-4000. Пустой ответ (мостик
  // fiber.js не готов, сессия ещё не пришла) — не итог: спрашиваем снова не чаще раза в секунду, как идёт сбор плиток.
  // Непустой — итог, только когда тот же ответ пришёл ещё раз не раньше секунды после смены чата (ревью 10.12: строки
  // нового чата могут прийти раньше его сессии — тогда первый ответ — папка старого чата, и она держалась бы до новой строки).
  const hvCwdMemo = new WeakMap(); // панель → { chat, rows, v, at, since, ok }
  function hvCwd(panel) {
    if (!panel) return '';
    const chat = location.pathname, rows = feedRows(), m = hvCwdMemo.get(panel), now = Date.now();
    if (m && m.chat === chat && m.rows === rows && (m.ok || now - m.at < 1000)) return m.v;
    let v = '';
    try {
      panel.dispatchEvent(new CustomEvent('darhanio:fiber-cwd', { bubbles: true }));
      v = panel.getAttribute('data-eo-fiber-cwd') || '';
      panel.removeAttribute('data-eo-fiber-cwd');
    } catch { return ''; }
    const same = m && m.chat === chat, since = same ? m.since : now;
    hvCwdMemo.set(panel, { chat, rows, v, at: now, since, ok: !!v && same && (m.ok ? m.v === v : m.v === v && now - since >= 1000) });
    return v;
  }
  // Папка сессии: пропс cwd у колонки чата, нет — папка чата из списка слева (раздел 43).
  const hvCwdAny = (panel) => hvCwd(panel) || (/^\//.test(D.header.folderNow()?.cwd || '') ? D.header.folderNow().cwd.replace(/\/+$/, '') : '');
  // Полный путь того же файла, уже показанный в ленте (ссылкой, title, текстом) — последний.
  // пути ссылок и текст ленты — один раз за проход (до конца задачи), не на каждый файл: на длинной ленте
  // каждый вызов брал innerText всей панели (3000 ходов — до 1,5 с на проход сбора плиток).
  let hvSeenC = null;
  const HV_SEEN_EL = 'a[href], [title]';
  const hvSeenPaths = (els, paths) => {
    for (const el of els) {
      for (const v of [el.getAttribute('href'), el.getAttribute('title')]) {
        const p = v && hvPathFrom(v);
        if (p && p.startsWith('/')) paths.push(p);
      }
    }
  };
  /* пути и текст строки ленты — до её перемены (feedFresh; текст — и до смены наших меток в ней, feedEo); пути вне
     строк (шапка, поле, обёртки ленты) — каждый раз. Части панели по порядку: строки, узлы вне них, текст обёрток; обёртку со
     строками и display: contents проходим внутрь. Текст панели — тексты частей через перевод строки (строки — блоки:
     путь через их границу не шёл и в innerText панели); часть без боксов (не отрисована) — без текста, как в innerText.
     WF2: раскладка частей и display обёрток — до перемены списка строк (D.feedRows) или детей обёрток; текст части вне
     строк — до перемены её textContent; отрисована ли строка — вместе с её текстом, до перемены записи. Раньше на каждый
     сбор getComputedStyle обёрток, getClientRects каждой строки и innerText частей вынуждали раскладку дописки
     (поток lenta-4000: 663 мс в hvSeen, 37 раскладок от display обёрток). */
  const hvSeenRow = new WeakMap(); // строка → { n, paths, text, tn }
  // Части; in — у кого ребёнок (проверка, что его не заменили); boxes — [узел, число детей]: пришёл или ушёл ребёнок.
  function hvSeenParts(el, out, boxes) {
    boxes.push([el, el.childNodes.length]);
    for (const c of el.childNodes) {
      if (c.nodeType === 3) { out.push({ t: c, in: el }); continue; } // текст — узлом: данные читаем при сборке текста
      if (c.nodeType !== 1) continue;
      if (c.matches(SEL.feedRow)) out.push({ row: c });
      else if (c.querySelector(SEL.feedRow) || getComputedStyle(c).display === 'contents') { out.push({ box: c, in: el }); hvSeenParts(c, out, boxes); }
      else out.push({ el: c, in: el });
    }
  }
  const hvPartsMemo = new WeakMap(); // панель → { rows, parts, boxes }
  function hvSeenPartsOf(panel) {
    const rows = feedRows();
    let m = hvPartsMemo.get(panel);
    if (!m || m.rows !== rows || !m.boxes.every(([b, n]) => b.childNodes.length === n) || !m.parts.every((p) => p.row || (p.t || p.box || p.el).parentNode === p.in)) {
      hvPartsMemo.set(panel, (m = { rows, parts: [], boxes: [] }));
      hvSeenParts(panel, m.parts, m.boxes);
    }
    return m.parts;
  }
  const hvSeenTextMemo = new WeakMap(); // часть вне строк → { tc, text }
  const hvSeenText = (el) => {
    const tc = el.textContent;
    let m = hvSeenTextMemo.get(el);
    if (m?.tc !== tc) hvSeenTextMemo.set(el, (m = { tc, text: el.getClientRects().length ? el.innerText || '' : '' }));
    return m.text;
  };
  function hvSeenScan(panel) {
    if (hvSeenC?.panel === panel) return hvSeenC;
    const paths = [];
    let parts = null;
    if (panel.querySelector(SEL.feedRow)) {
      parts = hvSeenPartsOf(panel);
      for (const p of parts) {
        if (p.row) {
          let e = hvSeenRow.get(p.row);
          if (!feedFresh(p.row, e)) hvSeenRow.set(p.row, (e = { n: D.feedN, paths: null, text: null, tn: 0 }));
          if (!e.paths) hvSeenPaths(p.row.querySelectorAll(HV_SEEN_EL), (e.paths = []));
          paths.push(...e.paths);
        } else if (p.box) { if (p.box.matches(HV_SEEN_EL)) hvSeenPaths([p.box], paths); }
        else if (p.el) hvSeenPaths(p.el.matches(HV_SEEN_EL) ? [p.el, ...p.el.querySelectorAll(HV_SEEN_EL)] : p.el.querySelectorAll(HV_SEEN_EL), paths);
      }
    } else hvSeenPaths(panel.querySelectorAll(HV_SEEN_EL), paths);
    hvSeenC = { panel, paths, text: null, parts };
    queueMicrotask(() => { hvSeenC = null; });
    return hvSeenC;
  }
  function hvSeenAll(c) {
    if (!c.parts) return c.panel.innerText || '';
    const out = [];
    for (const p of c.parts) {
      if (p.t) { if (p.t.data.trim()) out.push(p.t.data); continue; } // пустой текст — не часть, как раньше
      if (p.el) { out.push(hvSeenText(p.el)); continue; }
      if (!p.row) { out.push(''); continue; } // обёртка: её текст — в её частях
      const e = hvSeenRow.get(p.row);
      if (!e) { out.push(p.row.getClientRects().length ? p.row.innerText || '' : ''); continue; }
      if (e.text == null || e.tn < (feedEo.get(p.row) || 0)) { e.text = p.row.getClientRects().length ? p.row.innerText || '' : ''; e.tn = D.feedN; }
      out.push(e.text);
    }
    return out.join('\n');
  }
  function hvSeen(rel, panel) {
    const tail = '/' + rel.replace(/^\.\//, '');
    let best = '';
    const c = hvSeenScan(panel);
    for (const p of c.paths) if (p.endsWith(tail)) best = p;
    if (best) return best;
    const esc = tail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?:file://)?(/[^\\s\`'"<>()]*?)${esc}(?![\\w.-])`, 'g');
    for (const m of (c.text ??= hvSeenAll(c)).matchAll(re)) best = m[1] + tail;
    return best;
  }
  function hvResolve(p, panel) {
    if (!p) return '';
    if (!p.startsWith('/')) {
      const cwd = hvCwdAny(panel);
      if (p.startsWith('~')) {
        const home = /^\/(?:Users|home)\/[^/\s]+/.exec(cwd)?.[0] || /\/(?:Users|home)\/[^/\s]+(?=\/)/.exec(panel.innerText || '')?.[0];
        if (!home) return '';
        p = home + p.slice(1);
      } else if (cwd) p = `${cwd}/${p}`;
      else return hvSeen(p, panel);
    }
    const parts = [];
    for (const x of p.split('/')) { if (!x || x === '.') continue; if (x === '..') parts.pop(); else parts.push(x); }
    return '/' + parts.join('/');
  }
  const hvFileUrl = (p) => 'file://' + p.split('/').map(encodeURIComponent).join('/');
  // Файл этого Мака: file://, но не облачной сессии — /home/… там диск облака, на Маке его нет: ни превью, ни <title>.
  const hvOnMac = (url) => /^file:\/\//.test(String(url || '')) && !/^file:\/\/\/home\//.test(String(url));
  /* Копия файла на claude.ai (адрес родной иконки «Download»): просмотр показывает по ней PDF, которого нет на этом
     Маке (облачная сессия), а раздел 56 рисует по ней листы в ленте. Только этого вида — viewer.js и pdfthumb.js проверяют так же. */
  const HV_COPY = /^https:\/\/claude\.ai\/api\/organizations\/[\w-]+\/files\/([\w-]+)\/contents(?=[?#]|$)/;
  const hvPdfCopy = (f) => (f?.dl && HV_COPY.test(f.dl) && /\.pdf$/i.test(f.dlName || f.name || '') ? f.dl : '');
  // Относительный путь, а папки сессии не знаем: спросить папку из событий сессии (раздел 43) и разрешить заново.
  const hvRel = (f) => f?.kind === 'file' && !f.url && !!f.raw && !f.raw.startsWith('/');
  // Сессию запоминаем до ожидания: ушёл в другой чат, пока шёл запрос, — путь от чужой папки не собираем; сбой — null.
  /* папка сессии бывает неизвестна (в событиях нет вызовов с cwd) или не та (cd в подпапку).
     Пробуем по очереди корни: папка сессии и её родители, затем папки других сессий из кеша (свежие первыми) и их
     родители; файл есть (background.js darhanio:title читает file://) — он. Ни один не подошёл — путь от папки сессии
     (просмотр скажет «нет файла»), её нет — null. */
  // WF1 09.12 (Г2 2.5): в осиротевшей копии (расширение перезагрузили) sendMessage бросает синхронно, а не отказом
  // промиса — Promise.all у hvRoots падал целиком. Отвечаем тем же false, что и на отказ.
  const hvProbe = (url) => {
    try { return chrome.runtime.sendMessage({ type: 'darhanio:title', url }).then((r) => !!r?.ok, () => false); }
    catch { return Promise.resolve(false); }
  };
  function hvRoots(cwd) {
    const out = [];
    const add = (d) => {
      for (let x = String(d || '').replace(/\/+$/, ''); /^\/(?:Users|home)\/[^/]+\/./.test(x); x = x.replace(/\/[^/]+$/, '')) {
        if (!out.includes(x)) out.push(x);
      }
    };
    add(cwd);
    const panel = document.querySelector(HV_SCOPE);
    add(hvCwdAny(panel));
    // Жалоба 09.12 (снимок 108): папки сессии нет и в событиях — корни из полных путей, что видны в этом чате (вызовы,
    // ссылки, текст ответов): ~/…//tools/x.py даёт. Свежие (ниже в ленте) первыми; проба решает.
    if (panel) {
      const c = hvSeenScan(panel);
      const seen = [...c.paths, ...((c.text ??= panel.innerText || '').match(/\/(?:Users|home)\/[^\s`'"<>()«»]+/g) || [])];
      for (const p of seen.reverse().slice(0, 60)) add(p.replace(/\/[^/]*$/, ''));
    }
    for (const f of Object.values(D.header.folderStore()).reverse()) add(f?.cwd);
    return out.slice(0, 80);
  }
  async function hvAskFolder(found) {
    try {
      const sid = D.header.sidNow();
      if (!hvRel(found)) return null;
      const cwd = await D.header.folderFetch(sid);
      if (sid !== D.header.sidNow()) return null;
      const scope = found.node?.closest?.(HV_SCOPE) || document.querySelector(HV_SCOPE);
      const rel = found.raw.replace(/^\.\//, '');
      if (!rel.startsWith('~')) {
        const roots = hvRoots(cwd);
        const hits = await Promise.all(roots.map((r) => hvProbe(hvFileUrl(`${r}/${rel}`))));
        if (sid !== D.header.sidNow()) return null;
        const i = hits.indexOf(true);
        if (i >= 0) {
          const path = hvResolve(`${roots[i]}/${rel}`, scope);
          return { ...found, path, url: hvFileUrl(path) };
        }
      }
      if (!cwd) return null;
      const path = hvResolve(found.raw, scope);
      return path ? { ...found, path, url: hvFileUrl(path) } : null;
    } catch { return null; }
  }

  // Что под курсором: { node, kind: 'file' | 'web', name, path (полный; '' — не нашли), url }; не наше — null.
  // Ссылки на сайты и файлы ленты разбираем и для щелчка, и для меню.
  // any — любой файл, не только наш (PDF, HTML, .md): правая кнопка по ссылке на файл ради «Скачать файл» (раздел 58).
  function hvFind(target, menu, any = false) {
    const el = target instanceof Element ? target : target?.parentElement;
    const panel = el?.closest?.(HV_SCOPE);
    if (!panel || el.closest(`.eo-hv, .eo-ctx, .eo-dl, .eo-hvp-bar, ${SEL.prompt}, ${SEL.title}, [contenteditable="true"]`)) return null;
    // Лист PDF под карточкой (раздел 56) — то же, что карточка, и сразу на этом листе.
    const sheet = el.closest('.eo-pdf-page');
    if (sheet) {
      const a = D.pdf.pdfCardOf(sheet.closest('.eo-pdf'));
      if (!a) return null;
      /* Пути у карточки нет (облачная сессия,
         в пропсах и подписи пусто) — hvFind карточки давал null, клик по листу был мёртвый: открываем копию из чата. */
      const name = a.getAttribute('download') || '';
      const f = hvFind(a, menu) || { node: a, kind: 'file', name, raw: name, path: '', url: '', dl: a.href, dlName: name };
      return { ...f, page: Number(sheet.dataset.page) || 1 };
    }
    const file = (node, raw) => {
      const path = hvResolve(raw, panel);
      const card = node.closest('[data-cds="Card"]');
      const wrap = card?.parentElement;
      // Обёртка с a[download] или карточка-ссылка (обёртки нет, сама карточка — a[download]) — её адрес.
      const dl = wrap?.querySelector(':scope > a[download][href]') || card?.querySelector('a[download][href]');
      // файл только в среде сессии — у карточки родная кнопка «Download» без адреса (качает сам claude.ai).
      const dlBtn = dl ? null : wrap?.querySelector(':scope > button[data-cds="Button"]');
      return { node, kind: 'file', name: hvBase(raw), raw, path, url: path ? hvFileUrl(path) : '',
        dl: HV_COPY.test(dl?.href) ? dl.href : '', dlName: dl?.getAttribute('download') || hvBase(raw), dlBtn: dlBtn || null };
    };
    // Путь из React-пропсов узла (fiber.js); нет — ''.
    const fiberOf = (n) => {
      try {
        n.dispatchEvent(new CustomEvent('darhanio:fiber-path', { bubbles: true }));
        const v = n.getAttribute('data-eo-fiber-path') || '';
        n.removeAttribute('data-eo-fiber-path');
        return v;
      } catch { return ''; }
    };
    const a = el.closest('a[href]');
    /* у карточки файла справа, поверх размера, родная иконка «Download» (a[download]) — клик
       по ней качал. Иконка у карточки нашего файла открывает то же, что сама карточка; скачать — «Скачать» в нашем
       меню или ⌥-клик по иконке. */
    const cardOf = (x) => x?.parentElement?.querySelector(':scope > * [data-cds="CardLink"]');
    // Разметка claude.ai с 06.12: карточка файла сама — ссылка-загрузка (CardLink с download внутри Card), путь к файлу —
    // в пропсах карточки. Такую ссылку разбираем как карточку, а не как ссылку (иначе клик качал файл).
    const card = a?.matches('[data-cds="CardLink"][download]') ? a.closest('[data-cds="Card"]') : null;
    if (!card && a?.hasAttribute('download') && cardOf(a)) {
      const f = hvFind(cardOf(a), menu);
      return f && HV_COPY.test(a.href) ? { ...f, dl: a.href, dlName: a.getAttribute('download') || f.name } : f;
    }
    /* карточка-ссылка HTML (a[data-cds="CardLink"][download], href …/files/<id>/contents) — панель файлов claude.ai
       её не откроет, а клик качал файл. Путь — из её пропсов, если имя совпало; нет — открываем по копии на claude.ai (dl).
       Без обёртки Card — сразу так; в обёртке — если путь не нашёлся и по карточке (конец hvFind).
       так же карточки PDF (копию показывает viewer.js) и простого текста — .txt, .log,
       .csv, .tsv, .json (copy.js показывает текст как есть); клик по ним качал файл, меню было общим меню ссылки. */
    const byCopy = (x) => {
      const dlName = x.getAttribute('download') || '';
      // .darhanio.js — модуль Darhanio: текстом, в шапке просмотра «Установить модуль» (feat/mods-chat.js, r6-moduli2).
      // .md из облачной сессии — копией, разметкой (viewer.js).
      if (!/\.(?:html?|pdf|txt|log|csv|tsv|json|md|markdown|darhanio\.js)$/i.test(dlName)) return null;
      if (!HV_COPY.test(x.href)) return null; // по этому адресу берём копию с куками, в меню он же идёт в a[download]
      // .csv и .tsv по file:// Chrome не показывает, а качает — их всегда копией (copy.js, текстом), без пути.
      const fp = /\.(?:csv|tsv)$/i.test(dlName) ? '' : hvPathFrom(fiberOf(x));
      const f = fp && hvBase(fp) === dlName ? file(x, fp) : { node: x, kind: 'file', name: dlName, raw: dlName, path: '', url: '' };
      return { ...f, dl: x.href, dlName };
    };
    if (a?.matches('[data-cds="CardLink"][download]') && !card) return byCopy(a);
    if (a && !card) {
      const href = a.getAttribute('href') || '';
      // сайт — вкладкой, «Рядом с чатом» остаётся в меню.
      // ── dev:start
      if (/^https?:/i.test(href)) return !/^https?:\/\/claude\.ai\//i.test(a.href) ? { node: a, kind: 'web', name: a.textContent.trim() || a.href, url: a.href, path: '' } : null;
      // ── dev:end
      // ── store: if (/^https?:/i.test(href)) return null; // вариант Б: в магазинной версии сайт — вкладкой, как у claude.ai
      const raw = (/^(?:file|computer):\/\//i.test(href) || !/^[a-z][a-z0-9+.-]*:/i.test(href)) && !/^[#?]/.test(href) ? hvPathFrom(href) : '';
      // .md ссылкой file:// — claude.ai её не открывает, а переход Chrome запрещает («Not allowed to load local
      // resource»): клик ничего не делал, когда папка сессии неизвестна. Такую берём всегда (круг 3).
      return raw && (any || hvWants(raw, panel, !hvMedia(a)) || HV_MD.test(raw) && /^file:\/\//i.test(href)) ? file(a, raw) : null;
    }
    const node = card || el.closest('button, [role="button"], [role="link"], [title], code, [data-cds-disabled-reason-wrapper]');
    if (!node || !panel.contains(node)) return null;
    // Карточка или упоминание файла: путь из React-пропсов (fiber.js), title, aria-label или текста. Путь из пропсов
    // берём, только если его имя видно на самой карточке — иначе это пропсы соседнего компонента.
    const text = node.textContent.trim();
    const label = `${text} ${node.getAttribute('title') || ''} ${node.getAttribute('aria-label') || ''}`;
    const fiber = fiberOf(node);
    /* ссылка markdown со своим текстом
       ([примеры стекла](…/steklo-sravnenie.html)) — span[data-testid="file-ref-link"] без href и title, путь только в её
       пропсах (fileRef.path); ссылка на файл вне папки сессии — code в [data-cds-disabled-reason-wrapper]. Такой узел
       несёт свой путь — имя файла в тексте не нужно. */
    const own = node.matches('[data-testid="file-ref-link"]') || !!node.closest('[data-cds-disabled-reason-wrapper]');
    const tries = [fiber && (own || label.includes(hvBase(hvPathFrom(fiber)))) ? fiber : '', node.getAttribute('title'), node.getAttribute('aria-label'),
      text.length < 600 && !/\n/.test(text) && (/^(?:file:\/\/|computer:\/\/|\/|~\/)/.test(text) || !/\s/.test(text)) ? text : ''];
    for (const t of tries) {
      const raw = t && hvPathFrom(t);
      if (!raw || !(any || hvWants(raw, panel, own && !hvMedia(node))) || /\s/.test(raw) && !/^[/~]/.test(raw)) continue;
      // Простой текст (code без нажатия) — только правой кнопкой: левый клик по нему не наш.
      if (!menu && !own && node.matches('code') && getComputedStyle(node).cursor !== 'pointer') return null;
      return file(node, raw);
    }
    return card ? byCopy(a) : null;
  }
  /* HTML вне ленты Claude Code — плитка вложения (data-cds="MessageAttachmentsFile") в поле ввода /new и в
     сообщениях обычного чата /chat, ссылка-загрузка файла в обычном чате. Пути на Маке у них нет — открываем копию (dl):
     текст вложения из данных страницы (fiber.js, адрес blob:), файл claude.ai — …/files/<id>/contents. Взять нечем —
     null: плитка остаётся родной. «×» плитки (button) — родной.
     all (r23-fajly) — вложение сообщения человека в ленте Claude Code для колонки «Файлы чата»: любой тип, и
     внутри ленты (HV_SCOPE). */
  const HV_ATT = '[data-cds="MessageAttachmentsFile"]';
  function hvAtt(target, all) {
    const el = target instanceof Element ? target : target?.parentElement;
    if (!el || el.closest(all ? '.eo-hv, .eo-ctx, .eo-dl' : `.eo-hv, .eo-ctx, .eo-dl, ${HV_SCOPE}`)) return null;
    const a = el.closest(SEL.dlA);
    if (a) {
      const name = a.getAttribute('download') || '';
      // HTML вне ленты и любое вложение для «Файлов чата» (all) — только копия claude.ai (HV_COPY, 0.8.458)
      if (all ? name && HV_COPY.test(a.href) : /\.html?$/i.test(name) && HV_COPY.test(a.href)) {
        return { node: a, kind: 'file', name, raw: name, path: '', url: '', dl: a.href, dlName: name, att: true };
      }
      if (!all) return null;
    }
    const node = el.closest(HV_ATT);
    if (!node || (!all && el.closest('button'))) return null;
    let d = null;
    try {
      node.dispatchEvent(new CustomEvent('darhanio:fiber-file', { bubbles: true }));
      d = JSON.parse(node.getAttribute('data-eo-fiber-file') || 'null');
    } catch {}
    node.removeAttribute('data-eo-fiber-file');
    const name = typeof d?.name === 'string' ? d.name : '';
    if (all ? !name : !/\.html?$/i.test(name)) return null;
    const org = d.uuid ? D.limits.orgId() : '';
    const dl = /^blob:https:\/\/claude\.ai\//.test(d.url || '') ? d.url
      : org && /^[\w-]+$/.test(d.uuid) ? `https://claude.ai/api/organizations/${org}/files/${d.uuid}/contents` : '';
    return dl ? { node, kind: 'file', name, raw: name, path: '', url: '', dl, dlName: name, att: true } : null;
  }
  D.hv ??= {}; // место частей просмотра HTML (feat/html-*.js): каждая дописывает свои имена ниже
  Object.defineProperties(D.hv, Object.getOwnPropertyDescriptors({
     HV_MODES, HV_Z_KEY, HV_MD, HV_SCOPE, HV_TEXT, HV_ERR, HV_ICONS, hvIcon, hvPathD, hvExt, hvBase, hvCwd, hvFileUrl, hvOnMac,
    HV_COPY, hvRel, hvAskFolder, hvFind, HV_MODE_KEY, HV_W_KEY, HV_WIDE, HV_CHAT_MIN, HV_TILES_KEY, HV_TILES_OFF,
    HV_TILES_MAX, hvMode, hvFrac, hvCwdAny, hvPdfCopy, hvAtt,
  }));
})();
