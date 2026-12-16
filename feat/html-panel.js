// feat/html-panel.js — панель просмотра HTML рядом с чатом: открыть и закрыть, место на экране, правка и сохранение.
// Распил-2 из feat/html.js: всё, что живёт, пока открыт просмотр (hv).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/39-html.css.
// Опоры: D.html, D.motion, D.pct, D.ru, D.sidePane, D.signal, D.t,
//   feat/html.js (D.hv.HV_MODE_KEY, D.hv.HV_W_KEY, D.hv.HV_WIDE +14),
//   feat/html-2.js (D.hv.hvColsToggle, D.hv.hvColsN, D.hv.HV_COLS_KEY +3),
//   feat/html-menu.js (D.hv.hvPrint, D.hv.hvShare, D.hv.hvPlaceMenu +2),
//   feat/dock.js (D.dock.paneBox, D.dock.sideButton, D.dock.onCode +1),
//   feat/uizoom.js (D.uizoom.uiZoomAsk, D.uizoom.hvZoom, D.uizoom.hvZoomShow),
//   feat/html-tiles.js (D.hv.hvTileSave, D.hv.hvTileList, D.hv.hvTileAdd),
//   feat/html-win.js (D.hvw.hvTear, D.hvw.hvOpenWin), core/store-2.js (D.store.lookPut, D.store.lookSet),
//   feat/html-monitor.js (D.hvMon.panelBtn), feat/html-tiles-view.js (D.hv.hvTiles), kit/api.js (D.api.chatFile),
//   kit/toast.js (D.ui.toast), kit/menu.js (D.menu.shut), feat/select.js (D.select.selCool),
//   kit/download.js (D.download.save), core/loop.js (D.loop.schedule), feat/bookmarks-5.js (D.bm.bmBottom),
//   feat/mods-chat.js (D.modsChat.viewSync).
// Зовут: feat/html-menu.js ×11, feat/html-tiles-view.js ×4, feat/html-win.js ×4, feat/uizoom.js ×3, feat/html-2.js ×3,
//   feat/html-monitor.js ×3, feat/viewer-8.js ×2, feat/bookmarks-3.js ×2, feat/limits.js ×1, feat/limits-days.js ×1,
//   feat/watchdog.js ×1, feat/html.js ×1, feat/html-3.js ×1, feat/pdf.js ×1, feat/fullview.js ×1,
//   feat/dock-tablet.js ×1, feat/video-feed.js ×1, feat/select.js ×1, feat/mods-chat.js ×1.
// Отдаёт D.hv: hv, hvCopyTab, hvBgSet, hvOpen, hvClose, hvPost, hvRead, HIDE_SB, hvLayout, HV_MAC, hvForeign, hvLeave,
//   hvAsk, hvSave.
// Пишет в чужое: D.dock.sideAuto.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельный файл — жизнь одной открытой панели: hv, сборка (hvBuild), состояние «Открываю… / страница / ошибка»,
//     hvOpen и hvClose, правка и ⌘S (hvEdit, hvSave), левое меню на время просмотра, раскладка (hvArea, hvLayout,
//     hvPaneFit — правая панель claude.ai) и сообщения рамки viewer.html. Жалобы «панель не там, не той ширины, не
//     закрывается, не сохраняет» — сюда; что открывает её щелчком и меню — feat/html-menu.js.
//   - HTML открывается рядом с чатом, а не уводит из него: HTML-отчёты агентов читают, не уходя из чата;
//     места — рядом, вместо чата, всё окно.
//   - файла нет на этом Маке (облачная сессия, другой Мак) — родная панель claude.ai справа видом «Preview» (hvNative,
//     ); у карточки-загрузки — текст копии с claude.ai рамкой srcdoc (hvCopyOpen).
//   - «Рядом с чатом» в узком окне: чату меньше HV_CHAT_MIN — правую панель claude.ai сворачиваем её же кнопкой и
//     возвращаем только свёрнутую нами (hvPaneFit).
//   - раскладка и слушатель message стоят здесь, рядом с hv; при загрузке они ставились после слушателей плиток, но
//     события другие (resize, message) — порядок слушателей каждого события прежний.
// Камни:
//   - hv — let: другие части читают и пишут D.hv.hv (get/set), feat/html-3.js обнуляет его при выключении копии.
//   - ответ API после смены чата: просмотр сверяем по hv.id — поздний ответ чужого файла панель не трогает.
//   - hvForeign (файл не с этого Мака) решает пункты «Новая вкладка» и «Показать в папке», а не регулярка пути: она не
//     принимала пробел (c3f24a8).
//   - кнопки панели зовут действия feat/html-menu.js (hvPlaceMenu, hvNewTab, hvPrint, hvShare) и плитки
//     feat/html-tiles*.js через D.hv.<имя>: они ниже по манифесту — только при нажатии, не при загрузке.
//   - правую панель решаем, когда ширина окна постоит 200 мс: тянут окно — без качелей у края.
// Проверка: tools/test/zones/html/rezhimy.js (места и кнопки шапки), sboku.js, r-priyomka-okno.js.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  const { HV_MODE_KEY, HV_W_KEY, HV_WIDE, HV_CHAT_MIN, HV_SCOPE, HV_TEXT, HV_ERR, hvIcon, hvMode, hvFrac, hvExt,
    hvBase, hvCwdAny, HV_COPY, hvPdfCopy, hvRel, hvAskFolder } = D.hv; // feat/html.js

  let hv = null; // открытая панель: { box, frame, msg, name, bar, id, url, found, state, wait }
  let hvSeq = 0;
  /* r23-ssylki: сайт по
     щелчку сперва грузится в невидимой панели (hv.wait, data-wait) — чат, левое меню и правая панель не двигаются, у ссылки
     курсор «загрузка» (aria-busy). Сайт ответил из рамки ('ok') — панель видна (hvShow); не пустил в рамку, 404 или нет
     сети ('blocked') — только вкладка: прежде панель открывалась, через 1,5 с закрывалась, и лишь потом вкладка. Медленный
     сайт — панель с «Загрузкой» через HV_WAIT мс. Esc и щелчок по другому файлу — как у открытой панели. */
  const HV_WAIT = 4000;
  let hvBusyEl = null;
  const hvBusy = (el) => { hvBusyEl?.removeAttribute('aria-busy'); hvBusyEl = el || null; hvBusyEl?.setAttribute('aria-busy', 'true'); };
  function hvShow() {
    if (!hv?.wait) return;
    hv.wait = false;
    clearTimeout(hv.waitT);
    hvBusy(null);
    hv.box.removeAttribute('data-wait');
    hvSbFold();
    hvLayout();
    hv.box.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: D.motion(160).duration, easing: 'ease-out' });
  }
  function hvBuild(wait = false) {
    const box = document.createElement('div');
    box.className = 'eo-hv';
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', D.t('Просмотр HTML', 'HTML preview'));
    const bar = document.createElement('div');
    bar.className = 'eo-hv-bar';
    const name = document.createElement('span');
    name.className = 'eo-hv-name';
    name.translate = false; // имя файла — данные: смена языка его не переводит (kit/text.js)
    const btns = document.createElement('div');
    btns.className = 'eo-hv-btns';
    const btn = (id, label, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eo-hv-btn';
      b.dataset.eoHv = id;
      b.title = label;
      b.setAttribute('aria-label', label);
      b.append(hvIcon(id, 18));
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
      btns.append(b);
      return b;
    };
    /* Вместо адреса файла — кнопки: «− 100 % +» (клик по числу — 100 %), печать, поделиться. */
    const tools = document.createElement('div');
    tools.className = 'eo-hv-tools';
    const tool = (id, label, fn, text) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eo-hv-btn';
      b.dataset.eoHv = id;
      b.title = label;
      b.setAttribute('aria-label', label);
      if (text != null) b.textContent = text; else b.append(hvIcon(id, 18));
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
      tools.append(b);
      return b;
    };
    tool('zout', HV_TEXT.zout, () => D.uizoom.uiZoomAsk(-1), '−');
    const pct = tool('zpct', HV_TEXT.zpct, () => D.uizoom.uiZoomAsk('reset'), D.pct(100));
    tool('zin', HV_TEXT.zin, () => D.uizoom.uiZoomAsk(1), '+');
    // масштаб — своей группой, за ним второй разделитель; дальше колонки, печать, поделиться.
    const sep0 = document.createElement('span');
    sep0.className = 'eo-hv-sep';
    tools.append(sep0);
    const cols = tool('cols', HV_TEXT.cols, () => cols.eoOpen(cols));
    cols.eoOpen = (at) => D.hv.hvColsToggle(at, D.hv.hvColsN(), (n) => {
      try { localStorage.setItem(D.hv.HV_COLS_KEY, String(n)); } catch {}
      hvPost({ cmd: 'cols', n });
    }, hv?.fit);
    tool('print', HV_TEXT.print, () => D.hv.hvPrint());
    const share = tool('share', HV_TEXT.share, () => D.hv.hvShare(hv?.found));
    const more = tool('more', HV_TEXT.more, () => D.hv.hvMoreToggle(more)); // видна только в узком просмотре (CSS)
    /* места
       просмотра — одной кнопкой со значком нынешнего места, выбор — меню с подписями (hvPlaceMenu). */
    const place = btn('place', HV_TEXT.place, () => D.hv.hvPlaceMenu(place));
    const sep = document.createElement('span');
    sep.className = 'eo-hv-sep';
    btns.append(sep);
    // «Править» скрыта.
    btn('save', HV_TEXT.save, () => hvSave());
    btn('cancel', HV_TEXT.cancel, () => hvLeave());
    D.hvMon.panelBtn(btn); // «Второй экран» (feat/html-monitor.js)
    btn('tab', HV_TEXT.tab, () => (hv?.copy && hv.found?.dl ? hvCopyTab(hv.found) : D.hv.hvNewTab(hv?.found)));
    btn('close', HV_TEXT.close, () => hvClose());
    // Несохранённая правка при выходе: «Сохранить / Не сохранять / Отмена» — строкой вместо кнопок.
    const ask = document.createElement('div');
    ask.className = 'eo-hv-ask';
    const askText = document.createElement('span');
    askText.textContent = HV_TEXT.unsaved;
    ask.append(askText);
    for (const [k, t] of [['save', D.t('Сохранить', 'Save')], ['drop', D.t('Не сохранять', 'Don’t save')], ['back', D.t('Отмена', 'Cancel')]]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eo-hv-ask-btn';
      b.dataset.eoAsk = k;
      b.textContent = t;
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); hvAnswer(k); });
      ask.append(b);
    }
    bar.append(name, tools, btns, ask);
    // потянул панель за пустое место шапки — она отрывается плавающим окном.
    bar.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button') || !hv?.found || hv.edit) return;
      const r = box.getBoundingClientRect();
      const w = Math.min(r.width, innerWidth * 0.7);
      const h = Math.min(r.height, innerHeight * 0.8);
      const f = hv.found;
      D.hvw.hvTear(e, f, () => ({ w, h, dx: Math.min(e.clientX - r.left, w - 60), dy: 18 }), () => hvClose(), { zoom: D.uizoom.hvZoom() });
    });
    const body = document.createElement('div');
    body.className = 'eo-hv-body';
    const frame = document.createElement('iframe');
    frame.className = 'eo-hv-frame';
    frame.title = D.t('Просмотр HTML', 'HTML preview');
    const msg = document.createElement('div');
    msg.className = 'eo-hv-msg';
    msg.setAttribute('role', 'status');
    body.append(frame, msg);
    const rail = document.createElement('div');
    rail.className = 'eo-hv-rail';
    rail.title = D.t('Ширина · пополам (двойной щелчок)', 'Width · double-click for half');
    rail.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      rail.setPointerCapture(e.pointerId);
      box.classList.add('eo-hv-drag');
      const move = (ev) => {
        const a = hvArea();
        const f = Math.min(0.8, Math.max(0.2, (ev.clientX - a.L) / Math.max(1, a.R - a.L)));
        D.store.lookPut({ [HV_W_KEY]: f.toFixed(3), [HV_MODE_KEY]: 'side' }); // тянут «Шире» — дальше «Половина» своей ширины
        hvLayout();
      };
      const up = () => {
        box.classList.remove('eo-hv-drag');
        rail.removeEventListener('pointermove', move);
        rail.removeEventListener('pointerup', up);
        rail.removeEventListener('pointercancel', up);
      };
      rail.addEventListener('pointermove', move);
      rail.addEventListener('pointerup', up);
      rail.addEventListener('pointercancel', up);
    });
    rail.addEventListener('dblclick', () => { D.store.lookPut({ [HV_W_KEY]: null, [HV_MODE_KEY]: 'side' }); hvLayout(); });
    box.append(bar, body, rail);
    document.body.append(box);
    if (wait) box.setAttribute('data-wait', ''); // r23-ssylki: появится в hvShow
    else box.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: D.motion(160).duration, easing: 'ease-out' });
    return { box, frame, msg, name, bar, pct, share, wait };
  }
  // Состояние: loading — «Открываю…»; ok — страница; error — строка, у ссылки и карточки — ещё «Показать страницу справа».
  function hvState(state, text) {
    if (!hv) return;
    hv.state = state;
    hv.box.dataset.state = state;
    hv.msg.replaceChildren();
    if (state === 'ok') return;
    const p = document.createElement('div');
    p.className = 'eo-hv-text';
    p.textContent = text || HV_TEXT.loading;
    hv.msg.append(p);
    const found = hv.found;
    const native = hvNativeOk(found);
    // Копия PDF текстом (hvCopyOpen) не показывается — у PDF кнопки нет.
    if (state === 'error' && found?.kind === 'file' && (native || found.dl && !hv.copy && !hvPdfCopy(found))) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eo-hv-fallback';
      b.textContent = HV_TEXT.code;
      b.addEventListener('click', () => (native ? hvNative(found) : hvCopyOpen(found)));
      hv.msg.append(b);
    }
  }
  /* Файла нет на этом Маке (сессия
     в облаке, другой Мак) или нет доступа к файлам — страница в родной панели claude.ai справа, сразу видом «Preview»:
     claude.ai открывает HTML видом «Code». Открывают её сами ссылка на файл и карточка (нажатие не человека, isTrusted
     false, наш перехват пропускает). Переключатель — радио value="normal" (подписи зависят от языка). */
  const hvNativeOk = (f) => !!f?.node?.isConnected && f.node.matches('[data-testid="file-ref-link"], button[data-cds="CardLink"]');
  /* Файл точно не с этого Мака: путей /home/… на macOS нет — это облачная сессия (Linux). Прочее (другой Мак, файл
     удалён) проверяет сама вкладка: open-file → viewer.html?go=1 читает файл и пишет строку, если его нет. */
  const HV_MAC = /Mac/i.test(navigator.platform);
  const hvForeign = (f) => {
    if (!HV_MAC || f.kind !== 'file') return false;
    const p = f.path || '';
    if (/^\/home\//.test(p)) return true;
    if (/^\/(?:Users|Volumes|Applications)\//.test(p)) return false;
    const panel = f.node?.closest?.(HV_SCOPE);
    return !!panel && /^\/home\//.test(hvCwdAny(panel)); // /tmp/… облачной сессии
  };
  // Облачная сессия спит — панель покажет файл, когда она проснётся (десятки секунд): ждём до 30 с, до первого «Preview»
  // или до нажатия человека. Переключатель — той панели, где имя этого файла (не прежнего файла и не ленты чата).
  let hvNativeTimer = 0;
  const hvNativeStop = () => { clearInterval(hvNativeTimer); removeEventListener('pointerdown', hvNativeStop, true); };
  function hvNative(found) {
    const name = hvBase(found.path || found.raw || found.name || '');
    if (found.url) D.hv.hvTileSave(D.hv.hvTileList().filter((t) => t.url !== found.url));
    hvClose();
    D.hv.hvTiles();
    found.node.click();
    hvNativeStop();
    const t0 = Date.now();
    hvNativeTimer = setInterval(() => {
      if (Date.now() - t0 > 30000) return hvNativeStop();
      const sw = document.querySelector('[role="radiogroup"] input[type="radio"][value="normal"]')?.previousElementSibling;
      let p = sw;
      while (p && !p.textContent.includes(name) && !p.querySelector(HV_SCOPE)) p = p.parentElement;
      if (!p || p.querySelector(HV_SCOPE)) return;
      if (sw.getAttribute('aria-checked') === 'true') return hvNativeStop();
      sw.click();
    }, 150);
    addEventListener('pointerdown', hvNativeStop, true);
  }
  signal.addEventListener('abort', hvNativeStop);
  /* Копия файла на claude.ai: карточка-загрузка, родного открытия нет — текст копии (fetch со страницы: адрес
     …/contents отдаёт «attachment», в рамку его не поставить) — в viewer.html, он ставит его рамкой srcdoc. */
  async function hvCopyOpen(found) {
    if (!hv || !found.dl) return;
    if (!HV_COPY.test(found.dl) && !/^blob:https:\/\/claude\.ai\//.test(found.dl)) return hvState('error', HV_ERR.bad);
    if (found.url) { D.hv.hvTileSave(D.hv.hvTileList().filter((t) => t.url !== found.url)); D.hv.hvTiles(); }
    hv.copy = true;
    hv.copyText = null;
    hv.box.removeAttribute('data-canedit');
    const id = hv.id = String(++hvSeq);
    hvState('loading');
    let text;
    try { text = await D.api.chatFile(found.dl); }
    catch (e) {
      if (!signal.aborted && hv?.id === id) hvState('error', e?.pair ? D.t(`Не удалось открыть копию — ${e.pair[0]}`, `Couldn’t open the copy — ${e.pair[1]}`) : HV_TEXT.nocopy);
      return;
    }
    if (signal.aborted || hv?.id !== id) return;
    let src = '';
    try { src = chrome.runtime.getURL('viewer.html'); } catch {}
    if (!src) return hvState('error', HV_TEXT.noext);
    hv.copyText = text;
    hv.frame.src = hv.src = `${src}?h=1&id=${id}&n=${encodeURIComponent(hv.name.textContent)}&lang=${(D.ru() ? 'ru' : 'en')}`;
  }
  function hvCopyTab(found) {
    let src = '';
    try { src = chrome.runtime.getURL('viewer.html'); } catch {}
    if (!src) return D.ui.toast(HV_TEXT.noext);
    // копия PDF — просмотрщиком PDF (viewer.js берёт её по ?c=), а не текстом страницы (?h=1).
    const pdf = hvPdfCopy(found);
    if (pdf) return open(`${src}?c=${encodeURIComponent(pdf)}&n=${encodeURIComponent(found.dlName || found.name || '')}&lang=${(D.ru() ? 'ru' : 'en')}`, '_blank', 'noopener');
    open(`${src}?h=1&d=${encodeURIComponent(found.dl)}&n=${encodeURIComponent(found.name || found.dlName || '')}&lang=${(D.ru() ? 'ru' : 'en')}`, '_blank', 'noopener');
  }
  // подложка рамки просмотра и окна — фон файла (viewer.js шлёт 'bg'); пусто или не цвет — белая по умолчанию.
  const hvBgSet = (box, bg) => {
    if (typeof bg === 'string' && bg && CSS.supports('background-color', bg)) box.style.setProperty('--eo-hv-bg', bg);
    else box.style.removeProperty('--eo-hv-bg');
  };
  function hvOpen(found, mode) {
    /* без явного места (щелчок по номеру, «Открыть» в меню, Второй экран не ответил, просмотр картинки) файл с
       адресом — плавающим окном, как HTML по щелчку; уже открытое окно — наверх на своём месте (свёрнутое разворачивается).
       Панель — только явным местом («Рядом с чатом», «Весь чат», «Всё окно») или когда она уже открыта (файл сменится в ней).
       Относительный путь — сперва папка сессии, как у «Новой вкладки». Сайт и копия из чата (без адреса) — панелью, как было.
       Папку не нашли — панелью с ошибкой и кнопкой «Показать страницу справа», как было (fajly/otkryt-ssylka: щелчок по
       ссылке открывает просмотр; одним тостом терялся выход). */
    if (!mode && !hv && found?.kind === 'file' && D.hvw && !hvPdfCopy(found) && (found.url || (!found.dl && hvRel(found)))) {
      if (found.url) { D.hvw.hvOpenWin(found); return; }
      hvAskFolder(found).then((f) => (f?.url ? D.hvw.hvOpenWin(f) : hvPanel(found)));
      return;
    }
    hvPanel(found, mode);
  }
  function hvPanel(found, mode) {
    D.menu.shut();
    D.select.selCool(); // плашка группы не висит поверх открытого файла
    // Тот же файл (без пути — та же копия) и, если просили лист, тот же лист.
    const key = (f) => f?.url || hvPdfCopy(f);
    const same = hv && key(hv.found) && key(hv.found) === key(found) && (!found.page || found.page === hv.found.page);
    // Другой файл, а правка этого не сохранена — сперва спросить.
    if (hv?.dirty && !same) return hvAsk(() => hvOpen(found, mode));
    if (same && hv.wait) return; // r23-ssylki: этот сайт уже грузится — второй щелчок не начинает заново
    if (mode) D.store.lookSet(HV_MODE_KEY, mode);
    // В колонке — только файлы: сайт номера не несёт, его порядковый
    // номер путался с номерами документов (круг 3 проверки: rfc2616 и github плитками 5 и 6).
    // r17: облачный файл (копия dl, без пути) — тоже в колонку и «просмотрен» (ключ — D.hv.hvTileKey).
    if ((found.url || found.dl) && found.kind === 'file') D.hv.hvTileAdd(found, true);
    if (same && hv.state === 'ok') {
      hv.found = found;
      hvLayout();
      D.hv.hvTiles();
      hv.box.animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: D.motion(200).duration });
      return;
    }
    // r23-ssylki: сайт в ещё не открытой панели — невидимо до ответа рамки; файл в ждущей панели — показать её.
    const wait = found.kind === 'web' && (!hv || hv.wait);
    if (!hv) { if (!wait) hvSbFold(); hv = hvBuild(wait); } else if (hv.wait && !wait) hvShow();
    hvBusy(wait ? found.node : null);
    if (wait) { clearTimeout(hv.waitT); hv.waitT = setTimeout(hvShow, HV_WAIT); }
    hv.found = found;
    hv.edit = false;
    hv.dirty = false;
    hv.copy = false;
    hv.box.removeAttribute('data-edit');
    hv.box.removeAttribute('data-dirty');
    hvAsk(null);
    hv.box.toggleAttribute('data-canedit', found.kind === 'file' && /\.html?$/i.test(found.path || ''));
    // копия вложения (blob:) вкладке не взять — кнопки «Новая вкладка» в шапке нет.
    hv.box.toggleAttribute('data-notab', !!found.att && !HV_COPY.test(found.dl || ''));
    hv.id = String(++hvSeq);
    hv.name.textContent = found.name || hvBase(found.path || found.url);
    hv.name.title = found.path || found.url || found.raw || '';
    // «Поделиться» — файлом или ссылкой (hvShare); родная «Share» claude.ai в шапке чата — сессией, подсказки разные.
    const shareTip = found.kind === 'web' ? HV_TEXT.shareLink : HV_TEXT.share;
    hv.share.title = shareTip;
    hv.share.setAttribute('aria-label', shareTip);
    hvLayout();
    D.hv.hvTiles();
    const copy = hvPdfCopy(found);
    if (!found.url && !copy) {
      hv.frame.removeAttribute('src');
      if (found.dl) return hvCopyOpen(found);
      if (!hvRel(found)) return hvState('error', HV_TEXT.nopath(found.raw || found.name));
      const id = hv.id;
      hvState('loading');
      hvAskFolder(found).then((f) => {
        if (hv?.id !== id) return; // пока ждали — открыли другой файл или закрыли просмотр
        if (f) hvOpen(f); else hvState('error', HV_TEXT.nopath(found.raw || found.name));
      });
      return;
    }
    let src = '';
    try { src = chrome.runtime.getURL('viewer.html'); } catch {}
    if (!src) return hvState('error', HV_TEXT.noext);
    hvState('loading');
    D.hv.hvLoadCount(found.url, 'prosmotr');
    hv.frame.src = hv.src = `${src}?u=${encodeURIComponent(found.url || '')}&id=${hv.id}&n=${encodeURIComponent(hv.name.textContent)}&lang=${(D.ru() ? 'ru' : 'en')}` +
      `${copy ? `&c=${encodeURIComponent(copy)}` : ''}${found.page ? `&pg=${found.page}` : ''}`;
  }
  function hvClose() {
    if (!hv) return;
    if (hv.dirty) return hvAsk(hvClose);
    const { box } = hv;
    clearTimeout(hv.waitT);
    hvBusy(null);
    hv = null;
    html.classList.remove('eo-hv-side', 'eo-hv-chat');
    html.style.removeProperty('--eo-hv-pad');
    box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D.motion().duration }).finished.then(() => box.remove(), () => box.remove());
    hvSbRestore();
    hvPaneFit(false);
    D.hv.hvTiles();
  }

  /* Правка (п. 3 плана): viewer.js по команде показывает файл рамкой srcdoc с designMode (скрипты файла не
     идут — CSP расширения), шлёт «dirty» на первую правку, текст — по «get»; пишем здесь, в верхнем окне: окно
     сохранения Chrome (showSaveFilePicker) — нужен жест, он есть (кнопка, ⌘S); ручка файла — в Map по пути, дальше молча. */
  const hvHandles = new Map();
  const hvPost = (m) => { try { if (hvExt) hv?.frame.contentWindow?.postMessage({ darhanio: 'hv-cmd', id: hv.id, ...m }, hvExt); } catch {} };
  function hvEdit(on) {
    if (!hv || (on && (hv.state !== 'ok' || !hv.box.hasAttribute('data-canedit')))) return;
    hv.edit = on;
    hv.dirty = false;
    hv.box.toggleAttribute('data-edit', on);
    hv.box.removeAttribute('data-dirty');
    hvAsk(null);
    hvPost({ cmd: on ? 'edit' : 'view' });
  }
  // Выйти из правки; then — что сделать после (закрыть, открыть другой файл). Несохранённое — спросить.
  function hvLeave(then) {
    if (!hv) return then?.();
    if (hv.dirty) return hvAsk(then || (() => {}));
    if (hv.edit) hvEdit(false);
    then?.();
  }
  function hvAsk(then) {
    if (!hv) return;
    hv.then = then || null;
    hv.box.toggleAttribute('data-ask', !!then);
    if (then) hv.box.querySelector('[data-eo-ask="save"]')?.focus();
  }
  async function hvAnswer(k) {
    if (!hv) return;
    const then = hv.then;
    if (k === 'back') return hvAsk(null);
    if (k === 'save' && !(await hvSave())) return;
    if (!hv) return;
    hv.dirty = false;
    hvAsk(null);
    if (hv.edit) hvEdit(false);
    then?.();
  }
  // Файл, видео, листы PDF и текст правки не рассылаем окну claude.ai. Одноразовый номер идёт прямо в рамку,
  // она сверяет его через фон с этой копией расширения. Ожидаемый адрес берём не из DOM.
  function hvRead(frame, src, request, ms, until = signal) {
    return new Promise((res) => {
      if (!hvExt || !src || !frame?.contentWindow || signal.aborted || until.aborted) return res(null);
      const nonce = crypto.randomUUID();
      const { port1, port2 } = new window.MessageChannel();
      let confirmed = false;
      const canonical = (s) => {
        const u = new URL(s);
        u.search = u.searchParams.toString(); // апостроф и %27 в имени — один и тот же параметр
        return u.href;
      };
      const confirm = (m, sender, reply) => {
        if (confirmed || m?.type !== 'darhanio:read-ok' || m.nonce !== nonce || sender.id !== chrome.runtime.id || sender.tab) return;
        if (typeof m.src !== 'string' || canonical(m.src) !== canonical(src)) return;
        confirmed = true;
        reply(true);
      };
      const finish = (value) => {
        clearTimeout(t);
        until.removeEventListener('abort', stop);
        port1.close();
        res(value);
        if (chrome.runtime?.id) chrome.runtime.onMessage.removeListener(confirm);
      };
      const stop = () => finish(null);
      const t = setTimeout(stop, ms);
      until.addEventListener('abort', stop, { once: true });
      port1.onmessage = (e) => finish(confirmed ? e.data : null);
      try {
        chrome.runtime.onMessage.addListener(confirm);
        frame.contentWindow.postMessage({ ...request, nonce }, hvExt, [port2]);
      } catch { stop(); }
    });
  }
  async function hvSave() {
    if (!hv?.edit) return false;
    const h = hv, id = h.id;
    const path = h.found?.path || '';
    const name = hvBase(path || h.name.textContent || 'file.html');
    try {
      let handle = hvHandles.get(path);
      if (!handle && typeof showSaveFilePicker === 'function') {
        // Окно сохранения — первым делом, пока жест свежий; текст берём после.
        handle = await showSaveFilePicker({ suggestedName: name, types: [{ description: 'HTML', accept: { 'text/html': ['.html', '.htm'] } }] });
        hvHandles.set(path, handle);
      }
      if (hv?.id !== id) return false;
      const text = await hvRead(h.frame, h.src, { darhanio: 'hv-cmd', cmd: 'get', id }, 4000);
      if (typeof text !== 'string' || hv?.id !== id) { D.ui.toast(D.t('Не вышло взять текст правки', 'Couldn’t get the edited text')); return false; }
      if (handle) {
        if (handle.queryPermission && (await handle.queryPermission({ mode: 'readwrite' })) !== 'granted'
          && (await handle.requestPermission({ mode: 'readwrite' })) !== 'granted') { D.ui.toast(D.t('Chrome не дал записать файл', 'Chrome didn’t allow writing the file')); return false; }
        const w = await handle.createWritable();
        await w.write(text);
        await w.close();
        D.ui.toast(`${HV_TEXT.saved}: ${handle.name || name}`);
      } else {
        // Нет окна сохранения — скачать файлом: kit/download.js (шаг 6г), a[download] по blob: с именем, адрес
        // живёт минуту (было 4 с); не вышло — бросаем, ниже плашка «Не сохранилось: …».
        const r = await D.download.save(new Blob([text], { type: 'text/html' }), { name });
        if (!r.ok) throw new Error(r.bad[0]?.err || 'download');
        D.ui.toast(D.t(`Скачал «${name}» — положи на место`, `Downloaded “${name}” — move it into place`));
      }
      h.dirty = false;
      h.box.removeAttribute('data-dirty');
      hvPost({ cmd: 'saved' });
      return true;
    } catch (e) {
      if (e?.name !== 'AbortError') D.ui.toast(D.t(`Не сохранилось: ${e?.message || e}`, `Not saved: ${e?.message || e}`));
      return false;
    }
  }

  /* Левое меню (п. 2 плана): окно уже 1500 px — при открытии просмотра свернуть, при закрытии вернуть, если
     человек его между тем не трогал. */
  const HIDE_SB = 'button:is([aria-label="Скрыть боковую панель"], [aria-label="Hide sidebar"], [aria-label="Close sidebar"])';
  let hvSbAuto = false;
  function hvSbFold() {
    if (innerWidth >= 1500) return;
    const b = document.querySelector(HIDE_SB);
    if (!b?.getClientRects().length) return;
    b.click();
    hvSbAuto = true;
  }
  function hvSbRestore() {
    if (!hvSbAuto) return;
    hvSbAuto = false;
    document.querySelector('button:is([aria-label="Показать боковую панель"], [aria-label="Show sidebar"], [aria-label="Open sidebar"])')?.click();
  }
  addEventListener('click', (e) => {
    if (e.isTrusted && e.target.closest?.(`${HIDE_SB}, button:is([aria-label="Показать боковую панель"], [aria-label="Show sidebar"], [aria-label="Open sidebar"])`)) hvSbAuto = false;
  }, { capture: true, signal });
  // Место ленты: колонка чата (её tiles-slot) без правой панели; нет чата — окно без левого меню.
  function hvArea() {
    const vis = (e) => e && (e.checkVisibility ? e.checkVisibility({ visibilityProperty: true }) : getComputedStyle(e).visibility !== 'hidden');
    const panel = [...document.querySelectorAll(HV_SCOPE)].find(vis);
    const r = (panel?.closest('.tiles-slot') || panel)?.getBoundingClientRect();
    let a;
    if (r && r.width > 200 && r.height > 100) a = { L: r.left, T: r.top, R: r.right, B: r.bottom };
    else {
      const sb = document.querySelector('aside.dframe-sidebar')?.getBoundingClientRect();
      a = { L: sb && sb.width > 80 ? sb.right : 0, T: 0, R: innerWidth, B: innerHeight };
    }
    const p = D.dock.paneBox();
    if (p && p.width > 120 && p.left > a.L + 200 && p.left < a.R) a.R = p.left;
    // Меню свёрнуто, а его кнопка, значки и плитки висят поверх края чата (полоса не своей колонкой) — встать правее них.
    // (снимок 44: «пустота какая-то слева, там она зачем?»): только то, что видно. Свёрнутый aside (data-eo-rail)
    // сам прозрачный (CSS 35) — видна в нём кнопка, она в списке сама; claude.ai её прячет (полоса пустая) — aside место
    // под пустую колонку не держит.
    let g = 0;
    for (const e of document.querySelectorAll('aside:not([data-eo-rail]), button:is([aria-label="Показать боковую панель"], [aria-label="Show sidebar"], [aria-label="Open sidebar"]), .eo-uz:not([hidden]), .eo-hvt:not([hidden])')) {
      const q = e.getBoundingClientRect();
      if (!(q.width > 0 && q.width < 80 && q.left < a.L + 60 && q.right > a.L)) continue;
      if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      // Справа от плиток до карточки просмотра (поле .eo-hv-body — 8 px) — тот же зазор, что слева от них до края
      // r21-hvosty2: у кнопок колонки (кнопка панели, лупы, «Файлы
      // чата») — до края окна просмотра (его фон темнее полосы колонки): было «+ 6» — 12 слева, 6 справа.
      const t = e.classList.contains('eo-hvt') && e.querySelector('.eo-hvt-tile')?.getBoundingClientRect();
      g = Math.max(g, t ? Math.round(t.right + Math.max(6, t.left - a.L) - 8) : Math.round(q.right + Math.max(6, q.left - a.L)));
    }
    a.P = Math.max(0, a.L); // край чата: отступ текста (--eo-hv-pad) — от него
    if (g) a.L = g;
    a.L = Math.max(0, a.L); a.T = Math.max(0, a.T); a.R = Math.min(innerWidth, a.R); a.B = Math.min(innerHeight, a.B);
    return a;
  }
  /* чату — не уже HV_CHAT_MIN (у ленты
     claude.ai свои поля ~50 px с каждой стороны, при 360 текста оставалось ~200 px); не влезают оба — пополам. */
  const hvSideW = (room, mode) => (room < HV_CHAT_MIN + 320 ? Math.round(room * (mode === 'wide' ? HV_WIDE : 0.5))
    : Math.min(room - (mode === 'wide' ? 280 : HV_CHAT_MIN), Math.max(320, Math.round(room * (mode === 'wide' ? HV_WIDE : hvFrac())))));
  /* Правая панель claude.ai при «Рядом с чатом» (решение 10.12 ~12:15): окно 960 с открытой панелью — чату ~260 px.
     Чату меньше HV_CHAT_MIN — панель сворачиваем её же кнопкой (claude.ai знает, что она закрыта; поле ввода уходит вниз
     чата, черновик и фокус — те же). Вернуть — только свёрнутую нами: окно стало шире (чату хватит и с панелью, ещё
     +40 px — без качелей у края), просмотр закрыли или перенесли в другое место. Человек открыл её сам — его выбор: пока
     просмотр рядом и окно узкое, не сворачиваем снова; свернул сам — не открываем. Пока свёрнута нами, её не открывает
     и «Правая панель всегда открыта» (feat/dock.js, D.dock.sideAuto). Окно тянут — решаем, когда ширина постоит 200 мс. */
  let hvPaneW = 0; // ширина свёрнутой нами панели (0 — сворачивали не мы)
  let hvPaneUser = false;
  let hvPaneT = 0, hvPaneIw = innerWidth, hvPaneIwT = 0, hvPaneTm = 0;
  function hvPaneClick() {
    hvPaneT = performance.now();
    D.dock.sideButton()?.click();
    D.loop.schedule();
  }
  function hvPaneFit(side, room = 0, mode = 'side') {
    const now = performance.now();
    if (innerWidth !== hvPaneIw) { hvPaneIw = innerWidth; hvPaneIwT = now; }
    // Панель сворачивается и раскрывается кадрами — до 800 мс после своего щелчка её не судим; тянут окно — ждём.
    const wait = Math.max(hvPaneT + 800, hvPaneIwT + 200) - now;
    if (wait > 0) {
      clearTimeout(hvPaneTm);
      hvPaneTm = setTimeout(() => { if (!signal.aborted) { if (hv) hvLayout(); else hvPaneFit(false); } }, wait + 20);
      return;
    }
    if (document.hidden || !D.dock.onCode()) return;
    const pw = Math.round(D.dock.paneBox()?.width || 0), open = pw > 120; // как hvArea: панель уже 240 при 960 — тоже панель
    if (hvPaneW && open) { hvPaneW = 0; D.dock.sideAuto = false; hvPaneUser = side; } // открыли не мы — человек
    if (!side) {
      hvPaneUser = false;
      if (hvPaneW) { hvPaneW = 0; D.dock.sideAuto = false; hvPaneClick(); }
      return;
    }
    if (open) {
      const chat = room - hvSideW(room, mode);
      if (hvPaneUser) { if (chat >= HV_CHAT_MIN + 40) hvPaneUser = false; return; } // окно стало шире — снова наше
      if (chat >= HV_CHAT_MIN || D.sidePane()?.contains(document.activeElement)) return;
      hvPaneW = pw;
      D.dock.sideAuto = true;
      hvPaneClick();
    } else if (hvPaneW) {
      const r = room - hvPaneW - 40;
      if (r - hvSideW(r, mode) >= HV_CHAT_MIN) { hvPaneW = 0; D.dock.sideAuto = false; hvPaneClick(); }
    }
  }
  function hvLayout() {
    if (!hv) return;
    const mode = hvMode();
    const a = hvArea();
    let box = { l: 0, t: 0, w: innerWidth, h: innerHeight };
    if (mode !== 'full') box = { l: a.L, t: a.T, w: a.R - a.L, h: a.B - a.T };
    if (mode === 'side' || mode === 'wide') box.w = hvSideW(a.R - a.L, mode);
    const s = hv.box.style;
    const px = (n) => `${Math.round(n)}px`;
    if (s.left !== px(box.l)) s.left = px(box.l);
    if (s.top !== px(box.t)) s.top = px(box.t);
    if (s.width !== px(box.w)) s.width = px(box.w);
    if (s.height !== px(box.h)) s.height = px(box.h);
    if (hv.box.dataset.mode !== mode) {
      hv.box.dataset.mode = mode;
      hv.box.querySelector('.eo-hv-btn[data-eo-hv="place"]')?.replaceChildren(hvIcon(mode, 18)); // значок — нынешнее место
    }
    if (hv.wait) return; // r23-ssylki: сайт ещё не ответил — чат и панели claude.ai не двигаем
    const side = mode === 'side' || mode === 'wide';
    if (html.classList.contains('eo-hv-side') !== side) html.classList.toggle('eo-hv-side', side);
    // «Весь чат» (малый экран 1440×790): просмотр — правее свёрнутого меню, а лента под ним начинается левее —
    // в щели торчали буквы и белая полоса. Ленту под просмотром прячем (место и прокрутка те же).
    if (html.classList.contains('eo-hv-chat') !== (mode === 'chat')) html.classList.toggle('eo-hv-chat', mode === 'chat');
    if (side) { const pad = px(box.l + box.w - a.P); if (html.style.getPropertyValue('--eo-hv-pad') !== pad) html.style.setProperty('--eo-hv-pad', pad); }
    else html.style.removeProperty('--eo-hv-pad');
    hvPaneFit(side, a.R - a.L, mode);
  }
  addEventListener('resize', hvLayout, { signal });
  addEventListener('message', (e) => {
    const d = e.data;
    if (!e.isTrusted || !hv || !hvExt || e.origin !== hvExt || !e.source || e.source !== hv.frame.contentWindow || d?.darhanio !== 'hv' || d.id !== hv.id) return;
    if (d.state === 'bg') return hvBgSet(hv.box, d.code); // подложка рамки — фон файла (css/39-html.css)
    if (d.state === 'esc') return hv.then ? hvAsk(null) : hv.edit ? hvLeave() : hvClose();
    if (d.state === 'down') return D.bm?.bmBottom(); // Shift+↓ с фокусом в файле — лента на дно
    if (d.state === 'dirty') { if (hv.edit) { hv.dirty = true; hv.box.setAttribute('data-dirty', ''); } return; }
    if (d.state === 'save') return hvSave();
    if (d.state === 'ok') { hvShow(); hvPost({ cmd: 'zoom', z: D.uizoom.hvZoom() }); D.uizoom.hvZoomShow(D.uizoom.hvZoom()); D.hv.hvColsSync(); D.modsChat?.viewSync(hv); return hvState('ok'); }
    if (d.state === 'wait') return hv.copyText != null && hvPost({ cmd: 'doc', text: hv.copyText });
    if (d.state === 'zoomkey') { if ([1, -1, 'reset'].includes(d.code)) D.uizoom.uiZoomAsk(d.code); return; } // ⌘± с фокусом в файле
    // Сайт не даёт показать себя в рамке (X-Frame-Options, CSP) — вкладкой рядом, как раньше; просмотр закрываем.
    if (d.state === 'blocked' && hv.found?.kind === 'web') {
      const url = hv.found.url;
      // Плитку сайта hvOpen уже положил в левую полосу — убираем: рядом с чатом он не покажется (hvClose перерисует).
      D.hv.hvTileSave(D.hv.hvTileList().filter((y) => y.url !== url));
      hvClose();
      const done = () => D.ui.toast(D.t('Сайт не открывается рядом с чатом — открыл вкладкой', 'Site won’t open beside the chat — opened in a tab'));
      // Тост — по ответу фона. Фон ответил ошибкой (activate: вкладка уже есть) или окно не вывелось — тост об этом, второй
      // раз не открываем (как «Новая вкладка»). Ответ потерялся — фон мог уже открыть вкладку (Astra, круг 5):
      // переспрашиваем с тем же rid, фон ответит прежним; снова нет — ошибка, как у «Новой вкладки». Сами открываем, только
      // если сообщение заведомо не ушло (sendMessage бросил сразу).
      const msg = { type: 'darhanio:open-file', url, rid: crypto.randomUUID() };
      const fail = () => D.ui.toast(D.t('Не вышло открыть вкладку', 'Couldn’t open tab'));
      const send = (again) => {
        try {
          chrome.runtime.sendMessage(msg, (r) => {
            if (!chrome.runtime.lastError && r) { if (!D.hv.hvTabFail(r)) done(); return; }
            if (again) fail(); else send(true);
          });
        } catch {
          if (again) fail(); else { open(url, '_blank', 'noopener'); done(); }
        }
      };
      send(false);
      return;
    }
    if (d.state === 'error' && d.code === 'missing' && hv.found?.kind === 'file') {
      if (hvNativeOk(hv.found)) { hvNative(hv.found); return D.ui.toast(HV_TEXT.native); }
      if (hv.found.dl && !hvPdfCopy(hv.found)) return hvCopyOpen(hv.found); // копию PDF viewer.js уже пробовал сам
    }
    if (d.state === 'error') { hvShow(); hvState('error', d.code === 'missing' ? HV_ERR.missing(hv.found?.path || '') : d.code === 'http' ? HV_ERR.http(Number(d.text) || 0) : HV_ERR[d.code] || HV_ERR.bad); } // r23-ssylki: ошибку — в видимой панели
  }, { signal });
  Object.defineProperties(D.hv, Object.getOwnPropertyDescriptors({
     get hv() { return hv; }, set hv(v$) { hv = v$; }, hvCopyTab, hvBgSet, hvOpen, hvClose, hvPost, hvRead, HIDE_SB, hvLayout, HV_MAC,
    hvForeign, hvLeave, hvAsk, hvSave,
  }));
})();
