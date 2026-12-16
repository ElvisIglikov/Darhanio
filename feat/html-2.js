// feat/html-2.js — превью HTML в ленте и у плиток, крупное превью по наведению, колонки текста и кнопка «Ещё».
// Пила (tools/pila) из content.js: «42б. Превью HTML в ленте»; распил-2 — начало превью перенесено из feat/html.js.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/39-html.css.
// Опоры: D.KEYS, D.SEL, D.el, D.feedFresh, D.feedN, D.feedRows, D.html, D.motion, D.ru, D.signal, D.t,
//   feat/html.js (D.hv.HV_TEXT, D.hv.hvIcon, D.hv.hvExt +4),
//   feat/html-tiles-view.js (D.hv.hvTileTip, D.hv.hvtCur, D.hv.hvtCurT +1),
//   feat/html-panel.js (D.hv.hvOpen, D.hv.hv, D.hv.hvPost),
//   feat/html-monitor.js (D.hvMon.label, D.hvMon.put, D.hvMon.show), feat/html-win.js (D.hvw.hvTear, D.hvw.hvOpenWin),
//   feat/html-tiles.js (D.hv.hvTileAdd, D.hv.hvTileList), core/store.js (D.store.get, D.store.set),
//   feat/dock.js (D.dock.onCode, D.dock.paneBox), feat/uizoom-2.js (D.uizoom.uzMidL, D.uizoom.uzMidR),
//   feat/sync.js (D.sync.SYNC_SCROLLER, D.sync.SYNC_ROW), feat/html-menu.js (D.hv.hvMenu),
//   feat/files.js (D.files.fileDlGo), feat/uizoom.js (D.uizoom.uz), feat/bookmarks.js (D.bm.bmBox),
//   feat/viewer.js (D.viewer.until), kit/menu.js (D.menu.open), kit/toast.js (D.ui.toast).
// Зовут: feat/html-win.js ×11, feat/html-tiles-view.js ×10, feat/html-panel.js ×6, feat/html-menu.js ×2,
//   feat/html-3.js ×1, feat/bookmarks-4.js ×1.
// Отдаёт D.hv: HV_COLS_KEY, hvIsHtml, hvViewerSrc, hvLoadCount, hvSend, hvpLives, hvpBad, hvpIdUrl, hvCards, hvpIO,
//   hvpSync, hvpMarkBad, HV_PV_MODE_KEY, hvpPop, hvpPopT, hvpWarmOnce, hvpCan, hvpPopCol, hvpPopSize, hvpPopOpen,
//   hvpPopClose, hvpLastAt, hvpWarm, hvColsN, hvColsSync, hvColsToggle, hvColsFit, hvMoreToggle.
// Пишет в чужое: D.hv.hv.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - раздел 42б превью — в одном файле (распил-2): живая карточка в ленте (hvLive, hvpScan, hvpTile, hvpBar,
//     счёт открытий hvLoadCount) раньше лежала в конце feat/html.js, крупное превью и колонки — здесь. Начало файла —
//     бывший конец html.js: у него при загрузке только const и функции, сдвиг ниже kit/cols.js порядок действий не меняет.
//   - превью HTML в ленте — карточка от ширины колонки (сетка CSS 42б); навёл на HTML-плитку слева — сразу
//     превью файла.
//   - крупное превью не заходит на поле ввода; HTML открывается плавающим окном.
//   - в чате кода крупное превью — ровно колонка текста ленты, справа от неё колонка закладок: края — uzMidL…uzMidR (feat/uizoom-2.js).
//   - превью левее поля — справа тот же зазор 10 px, что слева от плитки.
// Камни:
//   - отсутствующий файл не грузим по кругу — только по клику человека (было 22 загрузки подряд).
//   - превью — целиком в окне: нижние пределы 120 и 160 px в узком или низком окне выводили его за край.
//   - ширину крупного превью задают uzMidL / uzMidR из feat/uizoom-2.js (с отступом bmPadV); от feat/bookmarks.js —
//     только D.bm.bmBox (верх и низ): сменится формула колонки — превью наедет на закладки.
//   - для проверок, не мёртвое: D.hv.hvpSync — его читает только юнит; модули не читают — не убирать.
// Проверка: tools/test/zones/html/; подробно — docs/resheniya/html.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, feedFresh, feedRows, html, signal } = D;
  const { HV_TEXT, hvIcon, hvExt, hvBase, hvOnMac, hvFind } = D.hv; // feat/html.js
  const { hvOpen } = D.hv; // feat/html-panel.js
  /* ── 42б. Превью HTML в ленте и у плиток, плавающие окна, колонки ──
     (05.12 15:30): «HTML ты… пишешь
     без превью… А вот бы превьюшку её видеть». Превью — живая страница файла (viewer.html?p=1, песочница) шириной
     1280 px, уменьшенная transform: scale до плитки: чёткая на любом экране и крутится без открытия. Снимок-картинку не
     делаем: нужен лишний доступ (tabs.captureVisibleTab) или чужая библиотека. Поверх рамки — прозрачная накладка, все
     жесты ловит она: клик — просмотр, колесо — прокрутка файла, потянул — плавающее окно, правая кнопка — меню.
     Память (своп): живых превью в ленте не больше 3, у плиток — одно, окон — до 8. */
  const HVP_W = 1280;
  const HVP_W_TALL = 960; // узкая высокая карточка ленты — страница 960 px, масштаб как у прежней 480 px
  const HVP_LIVE_MAX = 3;
  const HV_COLS_KEY = 'darhanio.hv.cols';
  const hvIsHtml = (f) => f?.kind === 'file' && /\.html?$/i.test((f.path || f.url || '').split(/[?#]/)[0]);
  const hvViewerSrc = (f, id, extra = '') => {
    let src = '';
    try { src = chrome.runtime.getURL('viewer.html'); } catch {}
    return src && `${src}?u=${encodeURIComponent(f.url)}&id=${id}&n=${encodeURIComponent(f.name || hvBase(f.path || f.url))}&lang=${(D.ru() ? 'ru' : 'en')}${f.page && !/[?&]p=/.test(extra) ? `&pg=${f.page}` : ''}${extra}`; // лист PDF — и плавающим окном
  };
  /* Счёт открытий файла по адресу (круг 5): превью, просмотр, окно — сколько раз и откуда (3 последних стека).
     Сценарий проверки читает window.__eoLoads в мире расширения; «не больше 3 загрузок» отсутствующего файла — по нему
     и по настоящим запросам, а не по строкам консоли. */
  function hvLoadCount(url, who) {
    try {
      const all = (window.__eoLoads ||= {});
      const o = (all[url] ||= { n: 0, who: [], stacks: [] });
      o.n += 1;
      if (o.who.length < 20) o.who.push(who);
      if (o.stacks.length < 3) o.stacks.push(String(new Error().stack).split('\n').slice(2, 6).map((x) => x.trim()).join(' < '));
    } catch {}
  }
  const hvSend = (frame, id, m) => { try { if (hvExt) frame.contentWindow?.postMessage({ darhanio: 'hv-cmd', id, ...m }, hvExt); } catch {} };
  const hvpLives = new Map(); // id → живое превью
  const hvpBad = new Map();   // адрес → код ошибки (missing, noaccess): на этой вкладке больше не пробуем
  const hvpIdUrl = new Map(); // ид рамки превью → адрес: ошибка, пришедшая после того, как превью убрали, тоже в hvpBad
  const hvpOk = new Set();    // адреса, что открылись: родную карточку держим спрятанной
  const hvpTitles = new Map();
  let hvpSeq = 0;

  // Живое превью: { box, frame, lid, found, k }. w×h — размер плитки; opt: armed (колесо сразу), feed (лента),
  // onState(state, code), onOpen() — перед открытием просмотра, onTear() — оторвали окном.
  function hvLive(found, w, h0, opt = {}) {
    let h = h0;
    const id = `p${++hvpSeq}`;
    const VW = opt.vw || HVP_W; // ширина страницы в рамке (портретные карточки ленты — HVP_W_TALL)
    let k = w / VW;
    const box = document.createElement('div');
    box.className = 'eo-hvp-live';
    const frame = document.createElement('iframe');
    frame.className = 'eo-hvp-frame';
    frame.tabIndex = -1;
    frame.inert = true; // фокус и мышь в превью не попадают: поле ввода claude.ai остаётся своим
    frame.setAttribute('aria-hidden', 'true');
    Object.assign(frame.style, { width: `${VW}px`, height: `${Math.round(h / k)}px`, transform: `scale(${k})` });
    // Подпись без имени файла: иначе общий перехват клика (hvFind) принял бы накладку за ссылку на файл.
    const lid = document.createElement('div');
    lid.className = 'eo-hvp-lid';
    lid.setAttribute('role', 'button');
    lid.tabIndex = 0;
    lid.setAttribute('aria-label', D.t('Превью HTML — открыть', 'HTML preview — open'));
    box.append(frame, lid);
    const live = { id, box, frame, lid, found, k, opt };
    // Новый размер без перезагрузки файла (превью у плитки из кэша, окно другого размера —).
    live.fit = (w2, h2) => {
      k = live.k = w2 / VW;
      h = h2;
      Object.assign(frame.style, { height: `${Math.round(h / k)}px`, transform: `scale(${k})` });
    };
    hvpLives.set(id, live);
    hvpIdUrl.set(id, found.url);
    const src = hvViewerSrc(found, id, '&p=1');
    if (src) hvLoadCount(found.url, opt.feed ? 'lenta' : 'plitka');
    if (src) frame.src = src; else setTimeout(() => opt.onState?.('error', 'noext'));
    /* Колесо — файлу, только когда накладка «заряжена»: мышь двигалась и 300 мс стоит над плиткой. Иначе лента, которую
       крутят колесом, застревала бы в каждом превью под неподвижной мышью. */
    let armed = !!opt.armed;
    let armT = 0;
    let lx = NaN;
    let ly = NaN;
    const arm = (on) => { armed = on; box.classList.toggle('eo-armed', on); };
    if (armed) arm(true);
    lid.addEventListener('pointerenter', (e) => { lx = e.clientX; ly = e.clientY; });
    lid.addEventListener('pointermove', (e) => {
      if (opt.armed || (e.clientX === lx && e.clientY === ly)) return;
      lx = e.clientX;
      ly = e.clientY;
      clearTimeout(armT);
      if (!armed) armT = setTimeout(() => arm(true), 300);
    });
    lid.addEventListener('pointerleave', () => { clearTimeout(armT); if (!opt.armed) arm(false); });
    lid.addEventListener('wheel', (e) => {
      if (!armed || e.ctrlKey) return;
      e.preventDefault();
      const u = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1;
      hvSend(frame, id, { cmd: 'scroll', dx: (e.deltaX * u) / k, dy: (e.deltaY * u) / k });
    }, { passive: false });
    let torn = false;
    // место
    // и масштаб превью — до onOpen (он может убрать превью у плитки).
    const open = () => { const r = box.isConnected ? box.getBoundingClientRect() : null; opt.onOpen?.(); hvpOpenBig(found, r?.width > 0 ? { r, k: live.k } : null); };
    lid.addEventListener('pointerdown', (e) => {
      torn = false;
      if (e.button === 0) D.hvw.hvTear(e, found, () => ({ w: 640, h: 480, dx: 120, dy: 18 }), () => { torn = true; opt.onTear?.(); });
    });
    lid.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (torn) { torn = false; return; }
      open();
    });
    lid.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    lid.addEventListener('contextmenu', (e) => {
      if (e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      D.hv.hvMenu(found, e.clientX, e.clientY);
    });
    return live;
  }
  function hvpDrop(live) {
    if (!live) return;
    hvpLives.delete(live.id);
    live.box.remove();
  }

  /* П.1 — HTML в ленте с превью, «как картинки». Проход по строкам ответов (из update(), не чаще раза
     в 0,4 с): ссылка, путь в code, карточка файла на .html/.htm (hvFind) — под текстом ответа плитка 480×300 с превью и
     подписью «заголовок · имя». Карточку claude.ai не трогаем — только прячем атрибутом, когда файл открылся (ok);
     нет файла на Маке или нет доступа — плитку убираем, карточка на месте. */
  const hvpRows = new WeakMap(); // строка ленты → { key, el }
  /* Карточки, спрятанные атрибутом data-eo-hvp-src (круг 2): hvpScan проверял их поиском по всему документу —
     на lenta-4000 обход всей ленты раз в 0,4 с. Помним сами; первый проход ищет по документу — метки прежней копии. */
  const hvpSrc = new Set();
  let hvpSrcSeen = false;
  const hvpSrcOn = (card) => { card.setAttribute('data-eo-hvp-src', ''); hvpSrc.add(card); };
  let hvpT = 0;
  function hvCards() {
    if (!hvpT) hvpT = setTimeout(() => { hvpT = 0; try { hvpScan(); } catch {} }, 400);
  }
  function hvpScan() {
    // Карточка спрятана, а нашей плитки при ней уже нет (лента перерисовалась) — вернуть.
    if (!hvpSrcSeen) { hvpSrcSeen = true; for (const c of document.querySelectorAll('[data-eo-hvp-src]')) hvpSrc.add(c); }
    for (const c of hvpSrc) if (!c.eoHvpTile?.isConnected) { c.removeAttribute('data-eo-hvp-src'); hvpSrc.delete(c); }
    for (const row of feedRows()) {
      const was0 = hvpRows.get(row); // строка не менялась с разбора — её плитка на месте, разбирать нечего
      if (feedFresh(row, was0) && (!was0.el || row.contains(was0.el))) continue;
      // Пропуск тоже помним до перемены строки (круг 2): иначе каждая строка человека на каждом проходе заново
      // искала в себе эти узлы — на lenta-4000 ~1 мс раз в 0,4 с. Плитку прежнего разбора (была до пишется) не теряем.
      if (row.matches('[data-is-streaming="true"]') || row.querySelector('[data-is-streaming="true"], .epitaxy-user-turn, .epitaxy-prompt, [contenteditable="true"]') || row.closest('.epitaxy-user-turn')) {
        hvpRows.set(row, { key: was0?.key, el: was0?.el || null, n: D.feedN });
        continue;
      }
      const cands = row.querySelectorAll('a[href], [data-testid="file-ref-link"], [data-cds="CardLink"], code');
      const key = `${cands.length}|${row.textContent.length - (row.querySelector('.eo-hvp-row')?.textContent.length || 0)}`;
      const was = hvpRows.get(row);
      if (was && was.key === key && (!was.el || row.contains(was.el))) { was.n = D.feedN; continue; }
      const list = [];
      for (const c of cands) {
        if (c.closest('.eo-hvp-row')) continue;
        if (!c.matches('[data-testid="file-ref-link"]') && !/\.htm/i.test(`${c.getAttribute('href') || ''} ${c.getAttribute('title') || ''} ${(c.textContent || '').slice(0, 300)}`)) continue;
        const f = hvFind(c, true);
        if (!f || !hvIsHtml(f) || !hvOnMac(f.url) || hvpBad.has(f.url) || list.some((x) => x.url === f.url)) continue;
        list.push(f);
      }
      let el = was?.el;
      const sig = list.map((f) => f.url).join('\n');
      if (el && (el.dataset.sig !== sig || !row.contains(el))) { el.remove(); el = null; }
      if (list.length && !el) {
        el = document.createElement('div');
        el.className = 'eo-hvp-row';
        el.dataset.sig = sig;
        el.append(...list.map(hvpTile));
      }
      if (el) {
        // Место: ссылка или путь — после текста ответа (последний Prose), до кнопок; только карточки — перед первой.
        const prose = [...row.querySelectorAll('[data-cds="Prose"]')].filter((p) => !p.closest('.eo-hvp-row')).pop();
        const card = list.every((f) => f.node.matches('[data-cds="CardLink"]')) && list[0].node.closest('[data-cds="Card"]')?.parentElement;
        if (card) { if (el.nextElementSibling !== card) card.before(el); }
        else if (prose) { if (el.previousElementSibling !== prose) prose.after(el); }
        else { el.remove(); el = null; }
      }
      // Показан в ленте превью — и в колонке файлов чата: путь в code, файл в строке инструмента — тоже (сбор
      // hvTileHarvest берёт только ссылки и карточки в тексте ответа). Уже есть — место не меняет, только проверка версии.
      if (el) for (const f of list) if (f.kind === 'file') D.hv.hvTileAdd(f);
      hvpRows.set(row, { key, el: el || null, n: D.feedN });
    }
    hvpSync();
  }
  function hvpTile(f) {
    const fig = document.createElement('div');
    fig.className = 'eo-hvp';
    fig.dataset.url = f.url;
    fig.eoFound = f;
    const media = document.createElement('div');
    media.className = 'eo-hvp-media';
    const ph = document.createElement('div');
    ph.className = 'eo-hvp-ph';
    ph.textContent = HV_TEXT.loading;
    media.append(ph);
    const cap = document.createElement('div');
    cap.className = 'eo-hvp-cap';
    const head = document.createElement('b');
    const sub = document.createElement('span');
    cap.append(head, sub);
    cap.title = f.path;
    fig.append(hvpBar(fig, f), media, cap);
    hvpRO.observe(media);
    hvpTitle(f.url, (t) => { head.textContent = t || f.name; sub.textContent = t && t !== f.name ? f.name : ''; });
    const card = f.node.matches?.('[data-cds="CardLink"]') && f.node.closest('[data-cds="Card"]')?.parentElement;
    if (card) {
      fig.eoCard = card;
      card.eoHvpTile = fig;
      if (hvpOk.has(f.url)) hvpSrcOn(card);
    }
    if (hvpOk.has(f.url)) fig.dataset.state = 'ok';
    hvpIO.observe(fig);
    return fig;
  }
  /* над превью — панель «Раскрыть» (большой просмотр, как клик по превью), «Рядом» (просмотр рядом с чатом),
     «Второй экран» (окно на втором экране, feat/html-monitor.js), «Скачать» (копия с claude.ai или родная кнопка карточки — как пункт меню; нечем качать — кнопки нет). Приглушена до
     наведения на карточку, как остальные панели (CSS 42б). */
  function hvpBar(fig, f) {
    const bar = document.createElement('div');
    bar.className = 'eo-hvp-bar';
    bar.setAttribute('role', 'toolbar');
    const btn = (icon, label, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eo-hvp-btn';
      b.title = label;
      b.append(hvIcon(icon, 14), label);
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
      bar.append(b);
      return b;
    };
    btn('full', D.t('Раскрыть', 'Expand'), () => { // как клик по превью — окно на месте превью
      const lv = fig.eoLive;
      const r = lv?.box.isConnected ? lv.box.getBoundingClientRect() : null;
      hvpOpenBig(fig.eoFound, r?.width > 0 ? { r, k: lv.k } : null);
    });
    btn('side', D.t('Рядом', 'Side by side'), () => hvOpen(fig.eoFound, 'side'));
    btn('hmon', D.hvMon.label(), () => D.hvMon.put(fig.eoFound)); // «Второй экран» (feat/html-monitor.js): выключен — включится
    const nb = () => (f.dlBtn?.isConnected ? f.dlBtn : fig.eoCard?.querySelector(':scope > button[data-cds="Button"]'));
    if (f.dl || nb()) {
      btn('download', HV_TEXT.download, () => {
        if (f.dl) D.files.fileDlGo(f.dl, f.dlName); else nb()?.click();
      });
    }
    // «Вид» — как стоят несколько HTML ответа (у одиночной карточки её прячет CSS 42б).
    const lay = btn('two', D.t('Вид', 'View'), () => hvpLayMenu(lay));
    lay.dataset.eoHvp = 'lay';
    lay.setAttribute('aria-haspopup', 'menu');
    return bar;
  }
  /* несколько HTML в одном ответе — «Две колонки» (по умолчанию; в узкой
     ленте мельче) или «Столбиком». Выбор — меню-радио под кнопкой «Вид» панели карточки (движок D.menu, как «Колонки»
     просмотра), один на все чаты и вкладки (localStorage); вид — html[data-eo-hvp-lay] (CSS 42б), сразу у всех рядов. */
  const HVP_LAY_KEY = 'darhanio.hv.feedlay';
  D.KEYS.add('html', { [HVP_LAY_KEY]: { where: 'local' } }); // опись ключей (core/sel.js)
  const hvpLay = () => (D.store.get(HVP_LAY_KEY) === 'col' ? 'col' : 'two'); // core/store.js: по описи, ошибку чтения глотает он
  const hvpLaySync = () => { if (hvpLay() === 'col') html.dataset.eoHvpLay = 'col'; else delete html.dataset.eoHvpLay; };
  hvpLaySync();
  addEventListener('storage', (e) => { if (e.key === HVP_LAY_KEY || e.key === null) hvpLaySync(); }, { signal });
  function hvpLayMenu(btn) {
    const cur = hvpLay();
    hvMenu(btn, D.t('Вид', 'View'), [['col', 'stack', D.t('Столбиком', 'Stacked')], ['two', 'two', D.t('Две колонки', 'Two columns')]].map(([id, icon, label]) => ({
      id, icon: hvIcon(icon, 16), label, check: id === cur,
      run: () => {
        D.store.set(HVP_LAY_KEY, id === 'col' ? 'col' : null); // «Две колонки» — по умолчанию: ключ снят
        hvpLaySync();
      },
    })));
  }
  // Ширина карточки идёт от ширины колонки (сетка CSS 42б): поменялась — та же рамка под новый размер.
  const hvpRO = new ResizeObserver((es) => {
    for (const e of es) {
      if (!e.target.isConnected) { hvpRO.unobserve(e.target); continue; } // карточку убрали — снять наблюдение
      const l = e.target.closest('.eo-hvp')?.eoLive;
      const r = e.contentRect;
      if (l && r.width >= 40 && (Math.abs(r.width - l.k * (l.opt.vw || HVP_W)) > 0.5 || Math.abs(r.height - parseFloat(l.frame.style.height) * l.k) > 1)) l.fit(r.width, r.height);
    }
  });
  function hvpTitle(url, cb) {
    const known = hvpTitles.has(url) ? hvpTitles.get(url) : D.hv.hvTileList().find((x) => x.url === url)?.title;
    cb(known || '');
    if (known !== undefined || !chrome.runtime?.id) return;
    hvpTitles.set(url, '');
    chrome.runtime.sendMessage({ type: 'darhanio:title', url }).then((r) => { hvpTitles.set(url, r?.title || ''); cb(r?.title || ''); }, () => {});
  }
  // Видимые плитки (поле 200 px) получают живое превью, ушедшие — отдают; живых в ленте не больше HVP_LIVE_MAX.
  const hvpVis = new Set();
  const hvpIO = new IntersectionObserver((es) => {
    for (const e of es) { if (e.isIntersecting) hvpVis.add(e.target); else hvpVis.delete(e.target); }
    hvpSync();
  }, { rootMargin: '200px 0px' });
  function hvpSync() {
    for (const l of [...hvpLives.values()]) {
      if (!l.opt.feed) continue;
      const fig = l.box.closest('.eo-hvp');
      if (!l.box.isConnected || !hvpVis.has(fig)) { hvpDrop(l); if (fig) fig.eoLive = null; }
    }
    let n = [...hvpLives.values()].filter((l) => l.opt.feed).length;
    for (const fig of [...hvpVis]) {
      if (!fig.isConnected) { hvpVis.delete(fig); hvpIO.unobserve(fig); continue; }
      if (n >= HVP_LIVE_MAX) break;
      if (fig.eoLive || hvpBad.has(fig.dataset.url)) continue;
      const media = fig.querySelector('.eo-hvp-media');
      const r = media.getBoundingClientRect();
      if (r.width < 40 || r.height < 20) continue;
      fig.eoLive = hvLive(fig.eoFound, r.width, r.height, { feed: true, vw: r.height > r.width ? HVP_W_TALL : HVP_W, onState: (st, code) => hvpState(fig, st, code) });
      media.append(fig.eoLive.box);
      n += 1;
    }
  }
  function hvpState(fig, st, code) {
    const url = fig.dataset.url;
    if (st === 'ok') {
      hvpOk.add(url);
      for (const t of document.querySelectorAll('.eo-hvp')) {
        if (t.dataset.url !== url) continue;
        t.dataset.state = 'ok';
        if (t.eoCard) hvpSrcOn(t.eoCard);
      }
      return;
    }
    if (st === 'error') hvpMarkBad(url, code);
  }
  /* Файл не открылся (превью, просмотр, окно) — адрес помним до перезагрузки вкладки и сами больше не пробуем: плитки
     ленты с ним убираем (карточка на месте), превью у плитки слева не раскрываем. Открыть его снова может только
     человек — кликом (круг 4: было 22 загрузки отсутствующего файла подряд). */
  function hvpMarkBad(url, code) {
    if (!url) return;
    hvpBad.set(url, code || 'missing');
    for (const t of [...document.querySelectorAll('.eo-hvp')]) {
      if (t.dataset.url !== url) continue;
      t.eoCard?.removeAttribute('data-eo-hvp-src');
      hvpDrop(t.eoLive);
      t.eoLive = null;
      hvpVis.delete(t);
      hvpIO.unobserve(t);
      const row = t.parentElement;
      t.remove();
      if (row && !row.children.length) row.remove();
    }
    hvpForget(url);
  }
  /* Клик по превью (лента, плитка слева) — просмотр не уже самого превью (круг 4: «Рядом» был 379 px против
     688 у превью): «Весь чат»; сменил человек место у просмотра, открытого так, — его выбор и помним. */
  const HV_PV_MODE_KEY = 'darhanio.hv.pvmode';
  function hvpOpenBig(found, at) {
    if (D.hvMon.show(found)) return; // включён «Второй экран» — туда (feat/html-monitor.js)
    if (hvIsHtml(found) && found.url) { D.hvw.hvOpenWin(found, at); return; } // HTML — плавающим окном (at — место превью)
    let m = null;
    try { m = localStorage.getItem(HV_PV_MODE_KEY); } catch {}
    hvOpen(found, D.hv.HV_MODES.includes(m) ? m : 'chat');
    if (D.hv.hv) D.hv.hv.eoPv = found.url;
  }

  /* П.2 — навёл на HTML-плитку слева: сразу превью файла.: без шапки с заголовком и без задержки — правее колонки плиток, на всю высоту окна (по 8 px сверху и снизу),
     ширина — по пропорции 10:7, не шире места до правого края. Колесо крутит файл, клик — большой просмотр, потянул —
     окно. «Фриз» был не в главном потоке страницы (длинных задач нет), а в ожидании: 350 мс таймера и на каждое
     наведение — новая рамка, файл грузился заново. Теперь рамки живут в кэше (до HVP_POP_MAX, вытесняется давняя):
     ушла мышь — превью прячется, не удаляется; навёл снова — показ сразу. Заранее: верхняя плитка — в простое страницы,
     остальные видимые — когда мышь подошла к колонке ближе 160 px. Превью из кэша старше минуты при показе тихо
     перечитывается (новая рамка проявляется поверх старой, файл на диске мог измениться). 10 мин без наведения — кэш
     отдаём (память, своп). Нет файла или доступа — превью нет, вместо него плашка с причиной. */
  const HVP_POP_MAX = 3;
  const hvpCache = new Map(); // url → { url, t, box, live, old, w, h, at } — порядок вставки: давние — первыми
  let hvpPop = null; // показанное: { box, live, b, c }
  let hvpPopT = 0;
  let hvpIdleT = 0;
  let hvpNearAt = 0;
  let hvpWarmOnce = false;
  const hvpCan = (t) => !!t && hvIsHtml(t) && hvOnMac(t.url) && !hvpBad.has(t.url);
  /* Место превью: правее плитки (колонки) — до правого края окна; высота — окно без 8 px сверху и снизу.
     поле ввода (любое его место и вид, свёрнутое тоже — меряем, что видно) —
     не накрываем: превью над полем, под ним или левее его, с зазором HVP_GAP; из возможных — где превью крупнее. */
  const HVP_GAP = 14;
  /* в чате кода превью — ровно колонка текста ленты (uzMidL…uzMidR, раздел 46; справа от неё
     — колонка закладок, раздел 62), по высоте — видимая лента без шапки и поля ввода, с зазором HVP_GAP со всех сторон.
     Колонки нет (обычный чат, меню открыто) или она мала — как было, до правого края окна. */
  function hvpPopCol(r) {
    if (!D.dock.onCode() || !D.uizoom.uz || D.uizoom.uz.box.hidden || D.uizoom.uzMidL == null || D.uizoom.uzMidR == null) return null;
    const s = [...document.querySelectorAll(D.sync.SYNC_SCROLLER)].find((x) => x.querySelector(D.sync.SYNC_ROW) && x.getBoundingClientRect().height > 0);
    if (!s) return null;
    const box = D.bm.bmBox(s);
    const left = Math.round(Math.max(r.right + 10, D.uizoom.uzMidL)), right = Math.round(D.uizoom.uzMidR);
    const top = box.t + HVP_GAP;
    let bottom = box.b - HVP_GAP;
    const p = document.querySelector(SEL.prompt)?.getBoundingClientRect();
    if (p?.width && p.height && p.left < right && p.right > left && p.top < bottom && p.bottom > top) bottom = p.top - HVP_GAP; // поле поверх колонки — превью над ним
    if (right - left < 320 || bottom - top < 200) return null;
    return { left, top: Math.round(top), w: right - left, h: Math.round(bottom - top) };
  }
  /* превью — целиком в окне: нижние пределы 120 и 160 px в узком или низком окне выводили его за край (видна
     только часть). Сдвигаем внутрь и, если всё равно не влезает, ужимаем до окна без 8 px с каждой стороны. */
  function hvpPopSize(r) {
    const s = hvpPopPlace(r);
    const w = Math.max(1, Math.min(s.w, innerWidth - 16)), h = Math.max(1, Math.min(s.h, innerHeight - 16));
    return { left: Math.round(Math.max(8, Math.min(s.left, innerWidth - 8 - w))), top: Math.round(Math.max(8, Math.min(s.top, innerHeight - 8 - h))), w, h };
  }
  function hvpPopPlace(r) {
    const col = hvpPopCol(r);
    if (col) return col;
    const left = Math.round(r.right + 10);
    const fit = (top, bottom, right) => {
      const h = Math.max(120, Math.round(bottom - top));
      const w = Math.max(160, Math.min(Math.round(h / 0.7), Math.round(right - left)));
      return { left, top: Math.round(top), w, h };
    };
    const all = fit(8, innerHeight - 8, innerWidth - 12);
    const p = document.querySelector(SEL.prompt)?.getBoundingClientRect();
    if (!p || p.width < 1 || p.height < 1 || p.right <= left || p.left >= left + all.w || p.bottom <= 8 || p.top >= innerHeight - 8) return all;
    const opts = [];
    if (p.top - HVP_GAP - 8 >= 120) opts.push(fit(8, p.top - HVP_GAP, innerWidth - 12));
    if (innerHeight - 8 - p.bottom - HVP_GAP >= 120) opts.push(fit(p.bottom + HVP_GAP, innerHeight - 8, innerWidth - 12));
    // левее поля — справа тот же зазор, что слева от плитки (10 px), и от края правой панели, если поле в ней.
    const sp = html.classList.contains('eo-dock') ? D.dock.paneBox() : null;
    const wall = sp?.width && sp.left <= p.left ? sp.left : p.left;
    if (wall - 10 - left >= 160) opts.push(fit(8, innerHeight - 8, wall - 10));
    return opts.sort((a, b) => b.w * b.h - a.w * a.h)[0] || all;
  }
  function hvpPopLive(c) {
    const close = () => D.hv.hvTileTip(null);
    const live = hvLive({ ...c.t, raw: c.t.path || c.t.name }, c.w, c.h, {
      armed: true, onOpen: close, onTear: close,
      onState: (st, code) => {
        if (st === 'ok') {
          if (live !== c.live) return;
          c.at = Date.now();
          const o = c.old;
          c.old = null;
          if (o) setTimeout(() => hvpDrop(o), 200); // новая рамка проявилась поверх (opacity 0,15 с) — старую убрать
          return;
        }
        if (st !== 'error') return;
        hvpMarkBad(c.url, code);
        // Мышь ещё на плитке — плашка с причиной (hvTileTip видит адрес в hvpBad).
        if (D.hv.hvtCur?.isConnected && D.hv.hvtCurT?.url === c.url) D.hv.hvTileTip(D.hv.hvtCur, D.hv.hvtCurT);
      },
    });
    c.box.append(live.box);
    return live;
  }
  // Скрытое превью файла из кэша или новое (грузится сразу, пока не видно).
  function hvpEntry(t, r) {
    let c = hvpCache.get(t.url);
    if (c) { hvpCache.delete(t.url); hvpCache.set(t.url, c); c.t = { ...c.t, ...t }; return c; }
    const s = hvpPopSize(r);
    const box = document.createElement('div');
    box.className = 'eo-hvp-pop';
    const ph = document.createElement('div');
    ph.className = 'eo-hvp-ph';
    ph.textContent = HV_TEXT.loading;
    box.append(ph);
    Object.assign(box.style, { left: `${s.left}px`, top: `${s.top}px`, width: `${s.w}px`, height: `${s.h}px` });
    c = { url: t.url, t, box, live: null, old: null, w: s.w, h: s.h, at: Date.now() };
    hvpCache.set(t.url, c);
    document.body.append(box);
    c.live = hvpPopLive(c);
    for (const u of hvpCache.keys()) {
      if (hvpCache.size <= HVP_POP_MAX) break;
      if (u !== t.url && hvpPop?.c?.url !== u) hvpForget(u);
    }
    return c;
  }
  function hvpForget(url) {
    const c = hvpCache.get(url);
    if (!c) return;
    if (hvpPop?.c === c) hvpPop = null;
    if (hvpSeen === c) hvpSeen = null;
    hvpDrop(c.live);
    hvpDrop(c.old);
    c.box.remove();
    hvpCache.delete(url);
  }
  function hvpIdle() {
    clearTimeout(hvpIdleT);
    hvpIdleT = setTimeout(() => { for (const u of [...hvpCache.keys()]) if (hvpPop?.c?.url !== u) hvpForget(u); }, 10 * 60e3);
  }
  function hvpPopOpen(b, t) {
    if (D.hv.hvtCur !== b || !b.isConnected || !hvpCan(t)) return;
    const r = b.getBoundingClientRect();
    const c = hvpEntry(t, r);
    const s = hvpPopSize(r);
    Object.assign(c.box.style, { left: `${s.left}px`, top: `${s.top}px`, width: `${s.w}px`, height: `${s.h}px` });
    if (s.w !== c.w || s.h !== c.h) { c.w = s.w; c.h = s.h; c.live.fit(s.w, s.h); c.old?.fit(s.w, s.h); }
    // Показ из кэша старше минуты — перечитать файл новой рамкой поверх старой (видна старая, пока новая грузится).
    if (c.live.box.dataset.state === 'ok' && !c.old && Date.now() - c.at > 60e3) { c.old = c.live; c.at = Date.now(); c.live = hvpPopLive(c); }
    hvpPop = { box: c.box, live: c.live, b, c };
    hvpSwap(c);
    hvpIdle();
  }
  /* было — прежнее превью пряталось сразу, новое вставало серой
     подложкой «Открываю…», потом проявлялся файл. Теперь в том же месте: прежнее остаётся видно (под новым), пока новое
     не загрузилось, потом новое проявляется поверх за 140 мс и прежнее прячется. Ушёл дальше, не дождавшись, — видно
     всё то же прежнее. */
  let hvpSeen = null; // запись кэша, чьё превью сейчас видно
  function hvpSwap(c) {
    const prev = hvpSeen && hvpSeen !== c && hvpSeen.box.isConnected ? hvpSeen : null;
    for (const x of hvpCache.values()) if (x !== c && x !== prev) x.box.classList.remove('eo-on', 'eo-under', 'eo-wait');
    c.box.classList.remove('eo-under');
    c.box.classList.add('eo-on');
    if (!prev) { c.box.classList.remove('eo-wait'); hvpSeen = c; return; }
    prev.box.classList.add('eo-under');
    const ready = () => c.live?.box.dataset.state === 'ok';
    c.box.classList.toggle('eo-wait', !ready());
    D.viewer.until(() => hvpPop?.c !== c || ready(), 4000).then(() => {
      if (hvpPop?.c !== c) return; // ушли на другую плитку или закрыли — решит следующий показ
      c.box.classList.remove('eo-wait');
      hvpSeen = c;
      c.box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: D.motion(140).duration, easing: 'ease-out' }).finished.finally(() => {
        if (hvpSeen === c) prev.box.classList.remove('eo-on', 'eo-under');
      });
    });
  }
  let hvpLast = null; // { url, at: { r, k }, t } — последнее погашенное превью номера
  // Место превью этого файла, погашенного меньше 1 с назад (щелчок по номеру): окно встаёт на нём (feat/html-win.js hvOpenWin).
  const hvpLastAt = (url) => (hvpLast && hvpLast.url === url && Date.now() - hvpLast.t < 1000 ? hvpLast.at : null);
  // Ушла мышь, Esc, клик — превью прячется, рамка остаётся в кэше.
  function hvpPopClose() {
    clearTimeout(hvpPopT);
    if (!hvpPop) return;
    // щелчок по номеру гасит превью до открытия окна — место и масштаб превью помним на миг (hvpLastAt).
    const r = hvpPop.box.getBoundingClientRect();
    hvpLast = r.width > 0 ? { url: hvpPop.c.url, at: { r, k: hvpPop.live.k }, t: Date.now() } : null;
    for (const x of hvpCache.values()) x.box.classList.remove('eo-on', 'eo-under', 'eo-wait');
    hvpPop = null;
    hvpSeen = null;
  }
  // Загрузить заранее видимые плитки колонки (n первых сверху), по одной на кадр — без длинных задач.
  function hvpWarm(n = HVP_POP_MAX) {
    if (!D.hv.hvt || D.hv.hvt.hidden || signal.aborted) return;
    const hr = D.hv.hvt.getBoundingClientRect();
    const q = [...D.hv.hvt.querySelectorAll('.eo-hvt-tile')].filter((b) => {
      const r = b.getBoundingClientRect();
      return hvpCan(b.eoT) && r.bottom > hr.top && r.top < hr.bottom;
    }).slice(0, n).filter((b) => !hvpCache.has(b.eoT.url));
    const step = () => {
      const b = q.shift();
      if (!b || signal.aborted) return;
      if (b.isConnected && hvpCan(b.eoT) && !hvpCache.has(b.eoT.url) && hvpCache.size < HVP_POP_MAX) hvpEntry(b.eoT, b.getBoundingClientRect());
      if (q.length) requestAnimationFrame(() => setTimeout(step, 0));
    };
    step();
    hvpIdle();
  }
  addEventListener('pointermove', (e) => {
    if (!D.hv.hvt || D.hv.hvt.hidden || e.timeStamp - hvpNearAt < 150) return;
    hvpNearAt = e.timeStamp;
    const r = D.hv.hvt.getBoundingClientRect();
    if (e.clientX >= r.left - 40 && e.clientX <= r.right + 160 && e.clientY >= r.top - 40 && e.clientY <= r.bottom + 40) hvpWarm();
  }, { capture: true, passive: true, signal });
  signal.addEventListener('abort', () => { clearTimeout(hvpIdleT); for (const u of [...hvpCache.keys()]) hvpForget(u); });

  /* Меню панели и окна HTML («Колонки», «Ещё») — на движке D.menu (kit/menu.js, Р3.4): Esc, стрелки, Home/End,
     щелчок мимо, фокус на кнопку после Esc и выбора — у всех меню одинаково. id у обоих один, класс eo-cols-ctx —
     как у hvMenuAt: «Колонки…» из «Ещё» встают под той же кнопкой, повторное нажатие на неё закрывает их, а не
     открывает «Ещё» поверх. */
  function hvMenu(btn, label, items, build) {
    const { el } = D.menu.open({ id: 'hv-bar', anchor: btn, label, cls: 'eo-cols-ctx', items, build });
    if (el) el.eoAnchor = null; // прокрутка где угодно закрывает меню, как у hvMenuAt (feat/viewer-2.js: без якоря — любая)
  }
  /* П.7 — колонки, выбор в подменю. Кнопка «Колонки» — меню-радио под ней (как меню папки), число помним; в файл —
     viewer.js → hvframe.js. Только у HTML-файла: у PDF, .md, сайта кнопка выключена. */
  const hvColsN = () => { const n = parseInt(localStorage.getItem(HV_COLS_KEY), 10); return n >= 1 && n <= 6 ? n : 1; };
  const hvColsLabel = (n) => (n === 1 ? D.t('1 колонка', '1 column') : D.t(`${n} ${n < 5 ? 'колонки' : 'колонок'}`, `${n} columns`));
  function hvColsSync() {
    const ok = hvIsHtml(D.hv.hv?.found);
    const b = D.hv.hv?.bar.querySelector('[data-eo-hv="cols"]');
    if (b) { b.disabled = !ok; b.title = ok ? HV_TEXT.cols : HV_TEXT.colsOnly; }
    if (ok) D.hv.hvPost({ cmd: 'cols', n: hvColsN() });
  }
  /* Меню не врёт (круг 4: выбрал 3, видно 2 — колонка не уже 300 px): fit — сколько влезает в рамку сейчас (файл
     сообщает сам, hvframe.js), пункты больше — выключены «не помещаются», галочка — на показанном числе. */
  function hvColsToggle(btn, cur, pick, fit = 6) {
    const on = Math.min(cur, fit);
    hvMenu(btn, HV_TEXT.cols, [1, 2, 3, 4, 5, 6].map((n) => ({
      id: String(n), label: hvColsLabel(n), check: n === on, disabled: n > fit, tip: n > fit ? D.t('Больше не помещается', 'No more room') : null,
      run: () => pick(n),
    })), (m) => { // приписка у выключенных — .eo-ctx-note (value движка рисует .eo-ctx-val — другой вид)
      for (const b of m.querySelectorAll('.eo-ctx-item:disabled')) b.append(D.el('span', { class: 'eo-ctx-note' }, D.t('не помещаются', 'won’t fit')));
    });
  }
  // Файл сообщил, сколько колонок влезает (fit) и сколько показано (shown) при выбранных want. Урезало прямо сейчас
  // (сузили рамку, крупнее масштаб) — сказать человеку тостом; на кнопке — подсказка, пока урезано. Тост — по последнему
  // отчёту: рамку сужали дальше (4 → 3 → 1) — тот же тост переписывается, вернулось всё — прячется (круг 5: на
  // экране 1 колонка, а тост «4 из 6»).
  function hvColsFit(o, fit, shown, want) {
    const was = o.colsShown;
    o.fit = fit;
    o.colsShown = shown;
    const b = (o === D.hv.hv ? D.hv.hv.bar : o.box).querySelector('[data-eo-hv="cols"]');
    if (b && !b.disabled) b.title = shown < want ? D.t(`Текст колонками: ${shown} из ${want}`, `Text in columns: ${shown} of ${want}`) : HV_TEXT.cols;
    const old = document.querySelector('.eo-toast[data-eo-cols]');
    if (shown < want && (was === want || old)) D.ui.toast(D.t(`Колонок ${shown} из ${want}: шире не помещаются (колонка не уже 300 px)`, `Columns ${shown} of ${want}: no room for more (min column 300 px)`)).dataset.eoCols = '';
    else if (shown >= want) old?.remove();
  }
  /* узкий просмотр: кнопки, которые CSS спрятал по ширине (колонки, печать, поделиться), — пунктами меню «Ещё»;
     выключенная кнопка — выключенный пункт. */
  function hvMoreToggle(btn) {
    const items = [];
    for (const t of btn.parentElement.querySelectorAll('.eo-hv-btn')) {
      if (t === btn || t.offsetWidth || !['cols', 'print', 'share'].includes(t.dataset.eoHv)) continue;
      const id = t.dataset.eoHv;
      items.push({ id, label: id === 'cols' ? `${HV_TEXT.cols}…` : id === 'share' ? t.title : HV_TEXT[id], icon: hvIcon(id, 16),
        disabled: t.disabled, tip: t.disabled ? t.title : null, run: () => (id === 'cols' ? t.eoOpen(btn) : t.click()) });
    }
    // data-eo-hv у пунктов — как было (сценарии и стили ищут пункт по кнопке); движок ставит data-eo-item
    hvMenu(btn, HV_TEXT.more, items, (m) => { for (const b of m.querySelectorAll('.eo-ctx-item')) b.dataset.eoHv = b.dataset.eoItem; });
  }
  Object.defineProperties(D.hv, Object.getOwnPropertyDescriptors({
     HV_COLS_KEY, hvIsHtml, hvViewerSrc, hvLoadCount, hvSend, hvpLives, hvpBad,
    hvpIdUrl, hvCards,
    hvpIO, hvpSync, hvpMarkBad, HV_PV_MODE_KEY, get hvpPop() { return hvpPop; },
    get hvpPopT() { return hvpPopT; },
    get hvpWarmOnce() { return hvpWarmOnce; }, set hvpWarmOnce(v$) { hvpWarmOnce = v$; }, hvpCan, hvpPopCol, hvpPopSize,
    hvpPopOpen, hvpPopClose, hvpLastAt, hvpWarm, hvColsN, hvColsSync, hvColsToggle, hvColsFit, hvMoreToggle,
  }));
})();
