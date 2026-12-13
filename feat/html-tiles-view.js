// feat/html-tiles-view.js — колонка плиток HTML слева: вид и номера, выпадающая панель, закреп, меню панели, подсказка.
// Распил-2 из feat/html.js: вид колонки и её жесты; список плиток — feat/html-tiles.js.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/39-html.css.
// Опоры: D.KEYS, D.html, D.menu, D.qsAll, D.ru, D.signal, D.t,
//   feat/html-tiles.js (D.hv.hvLs, D.hv.hvTileList, D.hv.hvTileSave +10),
//   feat/html-2.js (D.hv.hvIsHtml, D.hv.hvpWarmOnce, D.hv.hvpWarm +6),
//   feat/html-win.js (D.hvw.hvTear, D.hvw.hvwByUrl, D.hvw.hvwMin +5),
//   feat/html.js (D.hv.HV_TILES_KEY, D.hv.HV_TILES_OFF, D.hv.HV_SCOPE +2),
//   feat/html-panel.js (D.hv.hvOpen, D.hv.hvClose, D.hv.HIDE_SB +1),
//   feat/uizoom.js (D.uizoom.stripK, D.uizoom.asideW, D.uizoom.uz +1),
//   feat/html-monitor.js (D.hvMon.show, D.hvMon.showImg), kit/toast.js (D.ui.undoToast, D.ui.toast),
//   feat/dock.js (D.dock.onCode), feat/html-menu.js (D.hv.hvMenu), feat/viewer-6.js (D.viewer.startChatSession),
//   feat/uizoom-2.js (D.uizoom.colsOff).
// Зовут: feat/uizoom.js ×4, feat/html-2.js ×4, feat/html-panel.js ×1, feat/html-tiles.js ×1, feat/html-win.js ×1,
//   feat/bookmarks-2.js ×1, feat/bookmarks-4.js ×1.
// Отдаёт D.hv: hvt, uzShift, hvTiles, hvtDdIsOpen, hvtDdMake, hvtDdShow, hvtCur, hvtCurT, HVT_DELAY, hvTileTip.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от списка: шаг кадра hvTiles, выпадающая панель номеров, меню панели, подсказка с заголовком и отступ
//     ленты меняются чаще данных — «не так выглядит, не раскрывается, нет меню» ищут здесь.
//   - панель номеров спрятана под кнопку («визуальный шум»), её можно закрепить и у неё есть правая кнопка
//     (меню по образцу наших меню); наведение на плитку раскрывает её с заголовком с небольшой
//     задержкой.
//   - текст чата не впритык к плиткам: справа от плиток тот же зазор, что слева.
// Камни:
//   - отступ ленты под плитки перемеряем через 0,35 с, край — от `[data-perf-region="transcript"]`: замер посреди
//     CSS-перехода давал 12 px вместо 44, и карточки ложились под плитки.
//   - hvTiles — шаг кадра: список из localStorage разбираем, только когда строка поменялась (WF2: 0,26 мс на кадр).
//   - uzShift пишет feat/uizoom.js (D.hv.uzShift, set); hvt, hvtCur, hvtCurT — let, другим только get.
// Проверка: tools/test/zones/html/html-panel.js (меню панели номеров), rezhimy.js.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  const { hvLs, hvTileList, hvTileSave, hvTileOff, hvTileTitle, hvTileDup, hvTileUniq, hvTileNum, hvTileState } = D.hv; // feat/html-tiles.js
  const { HV_TILES_KEY, HV_TILES_OFF, HV_SCOPE, HV_TEXT, hvIcon } = D.hv; // feat/html.js
  const { hvOpen, hvClose, HIDE_SB } = D.hv; // feat/html-panel.js

  let hvt = null;
  /* «Закрепить» — список номеров открыт всегда, не прячется ни
     щелчком мимо, ни уходом мыши, и так же после перезагрузки; «Сворачивать» — как было (по наведению, щелчок
     держит до щелчка мимо). Выбор — в localStorage, один на все чаты и вкладки; по умолчанию — «Сворачивать».
     Смысл «Закрепить» — допущение до ответа человека (вопрос 6.1 плана WF2). */
  const HVT_PIN_KEY = 'darhanio.hv.tiles.pin';
  D.KEYS.add('html', { 'darhanio.hv.tiles.pin': { where: 'local' } }); // опись ключей (core/sel.js): один на все вкладки
  const ASIDE_BTNS = 'a, button'; // значки полосы меню слева claude.ai — кандидаты в якорь колонки (в D.SEL — когда его наполнят)
  let hvtPinOn = false;
  hvtPinOn = hvLs(HVT_PIN_KEY) === '1';
  let uzShift = 0; // на сколько колонка луп правее прежнего места — середина поля (раздел 46, uzMid)
  /* WF2 (шаг кадра hvTiles 0,26 мс на lenta-4000): список номеров разбираем из localStorage, только когда строка в нём
     сменилась, — на каждом кадре был JSON.parse всего списка. Записи общие с прежним разбором: hvTiles дописывает в них
     seq и заголовок и тут же сохраняет — строка меняется, следующий кадр разберёт заново. */
  let hvtListRaw = null, hvtListMemo = [];
  function hvTileListMemo() {
    const raw = hvLs(HV_TILES_KEY);
    if (raw !== hvtListRaw) { hvtListRaw = raw; hvtListMemo = hvTileList(raw); }
    return hvtListMemo;
  }
  function hvTiles() {
    const list = hvTileListMemo();
    hvtDdShow(list.length > 0 && D.dock.onCode()); // кнопка подменю номеров — до замера: номера встают под неё
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? r : null; };
    // Меню свёрнуто — под самым нижним значком полосы слева. Развёрнуто (aside шире 80 px) — под лупой ⌘+/⌘− у края
    // чата; выехало поверх при наведении — лупы нет, и
    // плиток нет.
    // WF2: меню слева и кнопка «Показать боковую панель» — из памяти D.qsAll (core/ns.js: узлы вне ленты, сброс по приходу
    // и уходу таких узлов), не два обхода всего документа на каждом кадре (на lenta-4000 — основная цена шага). Ключ кнопок
    // — тот же, что у weekCorner (feat/limits.js): новый ключ памяти — лишняя работа наблюдателю; подпись «Показать» ↔
    // «Скрыть» память не видит, поэтому «Показать» сверяем здесь.
    // Номеров нет — и меню слева не мерим (на lenta-4000 без номеров весь шаг был этим обходом).
    const k = D.uizoom.stripK(); // колонка в полосе своего размера (zoom), места — в её единицах
    let anchor = null, anchorUz = false;
    if (list.length && D.dock.onCode()) {
      const asides = D.qsAll('aside');
      const wide = asides.some((a) => a.isConnected && vis(a) && D.uizoom.asideW(a) >= 80);
      // ⌘+/⌘−: «−» всегда под «+» — плитки под ним, на одном месте. Последняя кнопка колонки луп — как прежний
      // селектор «.eo-uz:not([hidden]) > button:last-child».
      const uzb = D.uizoom.uz?.box, last = uzb && !uzb.hidden ? uzb.lastElementChild : null;
      const cand = last?.tagName === 'BUTTON' ? [last] : [];
      if (!wide) {
        for (const a of asides) if (a.isConnected) cand.push(...a.querySelectorAll(ASIDE_BTNS));
        for (const b of D.qsAll(`${D.uizoom.SHOW_SB}, ${HIDE_SB}`)) if (b.isConnected && b.matches(D.uizoom.SHOW_SB)) cand.push(b);
      }
      for (const e of cand) {
        const r = vis(e);
        const inUz = !!e.parentElement?.classList.contains('eo-uz');
        if (r && (wide || r.left < 80 * k || inUz) && r.width <= 48 * k && r.top < innerHeight * 0.6 && (!anchor || r.bottom > anchor.bottom)) { anchor = r; anchorUz = inUz; }
      }
    }
    // Старые записи без порядкового номера и без заголовка — дописать (номер на плитке берётся из них).
    if (list.some((t) => !t.seq)) {
      let n = list.reduce((m, t) => Math.max(m, t.seq || 0), 0);
      for (const t of [...list].reverse()) if (!t.seq) t.seq = ++n;
      hvTileSave(list);
    }
    for (const t of list) hvTileTitle(t);
    const shown = hvTileUniq(list);
    // Якорь пропал на миг (скрытие и показ левой панели, смена чата, кадр без колонки луп) — колонку прячем. Закреплённую
    // не закрываем: из display: none она встаёт сразу открытой, без мигания перехода и без увода фокуса на кнопку.
    if (!anchor) { if (hvt && !hvt.hidden) hvt.hidden = true; if (!hvtPinOn) hvtDd(false); hvTilePad(null); return; }
    if (!hvt) {
      hvt = document.createElement('div');
      hvt.className = 'eo-hvt';
      hvt.id = 'eo-hvt'; // кнопка «Файлы чата» — aria-controls (подсказка не ложится на список, kit/toast.js)
      hvt.setAttribute('role', 'toolbar');
      hvt.setAttribute('aria-label', D.t('Файлы чата', 'Chat files'));
      hvt.setAttribute('aria-orientation', 'vertical');
      hvt.addEventListener('keydown', hvtDdKey);
      hvt.addEventListener('pointerenter', hvtDdWaitVersions);
      hvt.addEventListener('pointerleave', hvtDdLeave);
      // правая кнопка по панели (мимо номера — у номера своё меню файла) — меню «Закрепить» / «Сворачивать».
      hvt.addEventListener('contextmenu', (e) => {
        if (e.shiftKey || e.altKey || e.target.closest?.('.eo-hvt-tile')) return;
        e.preventDefault();
        e.stopPropagation();
        hvtPinMenu(e);
      });
      hvt.addEventListener('focusin', (e) => { const b = e.target.closest?.('.eo-hvt-tile'); if (b?.matches(':focus-visible') && b.eoT) hvTileShow(b, b.eoT); });
      document.body.append(hvt);
    }
    hvt.hidden = false;
    // Есть непросмотренные или изменившиеся после просмотра — точка на кнопке списка (видно и в свёрнутом).
    const dd = D.uizoom.uz?.dd;
    const st = shown.some((t) => hvTileState(t) === 'changed') ? 'changed' : shown.some((t) => hvTileState(t) === 'new') ? 'new' : '';
    if (dd && (dd.dataset.st || '') !== st) { if (st) dd.dataset.st = st; else delete dd.dataset.st; }
    // r21-lenta-menu: отметка на кнопке — словами в подсказке и aria, как у номеров
    const ddTip = D.t('Файлы чата', 'Chat files') + (st === 'changed' ? D.t(' · есть изменённые после просмотра', ' · some changed since viewed')
      : st === 'new' ? D.t(' · есть неоткрытые', ' · some not opened') : '');
    if (dd && dd.dataset.eoTip !== ddTip) { dd.dataset.eoTip = ddTip; dd.setAttribute('aria-label', ddTip); }
    const key = shown.map((t) => `${t.url} ${hvTileNum(t)} ${t.title || ''} ${hvTileState(t)} ${t.imgs ? `${t.imgs.length} ${t.imgs[0]?.src || t.imgs[0]?.href || t.imgs[0]?.k || ''} ${t.thumb?.length || ''}` : ''}`).join('\n') + '|' + (D.hv.hvTileKey(D.hv.hv?.found) || '') + '|' + D.ru(); // язык в ключе: aria-label плиток — составная строка без пары (kit/text.js), после смены языка ряд собирается заново
    if (hvt.dataset.key !== key) {
      hvt.dataset.key = key;
      // Фокус с клавиатуры на номере (и после пункта меню номера — меню возвращает фокус до своего действия) — на тот же
      // файл в новом ряду: иначе он уходил в body, а плашка оставалась со старым состоянием (r19-znachki2, «Просмотрено»).
      // Фокус от мыши не держим: список сам сворачивается, когда фокус ушёл.
      const fe = document.activeElement;
      const focUrl = hvt.contains(fe) && fe.matches(':focus-visible') ? fe.eoT?.url : null;
      hvt.replaceChildren(...shown.map((t) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'eo-hvt-tile';
        const imgs = t.kind === 'imgs';
        if (imgs) hvTileImgsFace(b, t); // пачка картинок — первая картинкой, число в углу
        else if (hvTileExt(t)) { b.textContent = hvTileExt(t); b.dataset.ext = ''; } // r17: не HTML — тип файла, как плитка вложения (feat/ovf.js)
        else b.textContent = hvTileNum(t);
        if (!imgs && b.textContent.length > 3) b.dataset.long = b.textContent.length; // 4–5 знаков — узким начертанием, плитка той же ширины
        b.dataset.st = hvTileState(t); // new — точка, seen — галочка, changed — оранжевая галочка (css/39-html.css)
        b.setAttribute('aria-label', `${imgs ? hvImgsLabel(t) : t.title || t.name} · ${HVT_ST[b.dataset.st]}`);
        b.eoT = t; // превью заранее (hvpWarm)
        b.addEventListener('pointerenter', () => hvTileTip(b, t));
        b.addEventListener('pointerleave', () => hvtTipCheck()); // в превью у плитки — не гасить сразу
        b.setAttribute('aria-pressed', String(D.hv.hvTileKey(D.hv.hv?.found) === t.url));
        // потянул плитку дальше 6 px — файл плавающим окном.
        let torn = false;
        b.addEventListener('pointerdown', (e) => {
          torn = false;
          if (e.button === 0 && !imgs && !hvTileCloud(t) && !e.target.closest('.eo-hvt-x')) D.hvw.hvTear(e, { ...t, raw: t.path || t.name }, () => ({ w: 640, h: 480, dx: 120, dy: 18 }), () => { torn = true; hvTileTip(null); });
        });
        b.addEventListener('click', (e) => {
          e.preventDefault();
          if (torn) { torn = false; return; }
          hvTileTip(null);
          if (imgs) { hvTileImgsOpen(t, b); return; }
          // номер — вкладка окна: открыть или поднять, повторный щелчок по верхнему — свернуть в номер.
          const w = D.hvw.hvwByUrl(t.url);
          if (D.hv.hvTileKey(D.hv.hv?.found) === t.url) hvClose();
          else if (w) { if (w.min) D.hvw.hvwMin(w, false); else if (w === D.hvw.hvwTop()) D.hvw.hvwMin(w, true); else D.hvw.hvwRaise(w); }
          else if (D.hvMon.show(hvTileFound(t))) return; // включён «Второй экран» (feat/html-monitor.js)
          else if (D.hv.hvIsHtml(t) && t.url) D.hvw.hvOpenWin({ ...t, raw: t.path || t.name }); else hvOpen(hvTileFound(t));
        });
        // Правая кнопка по плитке — то же меню, что у ссылки в ответе.
        b.addEventListener('contextmenu', (e) => {
          if (e.shiftKey || e.altKey) return;
          e.preventDefault();
          e.stopPropagation();
          hvTileTip(null);
          const seen = hvTileState(t) === 'seen'; // изменился после просмотра — снова «не просмотрен», пункт отметит новую версию
          const lib = { seen, toggle: () => hvTileSeen(t, !seen), del: () => hvTileDel(t) }; // пункты библиотеки (feat/html-menu.js)
          if (imgs) hvTileImgsMenu(e, t, b); else D.hv.hvMenu({ ...hvTileFound(t), lib }, e.clientX, e.clientY);
        });
        const x = document.createElement('span');
        x.className = 'eo-hvt-x';
        x.setAttribute('role', 'button');
        x.title = HV_TEXT.untile;
        x.textContent = '✕';
        x.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          hvTileDel(t);
        });
        b.append(x);
        return b;
      }));
      if (focUrl) [...hvt.children].find((x) => x.eoT?.url === focUrl)?.focus({ preventScroll: true });
    }
    if (hvtPinOn && !hvtDdIsOpen()) hvtDd(true, true); // закреплённая — открыта всегда, и после перезагрузки
    // Верхний (свежий) файл — превью заранее, в простое страницы, один раз.
    if (!D.hv.hvpWarmOnce) { D.hv.hvpWarmOnce = true; (window.requestIdleCallback || setTimeout)(() => D.hv.hvpWarm(1), { timeout: 4000 }); }
    // Колонка сдвинута на середину поля (uzShift, px страницы): плитки — на её оси, даже если ниже всех кнопка
    // полосы меню. Места плиток — в единицах полосы (/ k).
    const tl = Math.round((anchor.left + anchor.width / 2 + (anchorUz ? 0 : uzShift)) / k - 16);
    const px = `${tl}px`;
    if (hvt.style.left !== px) hvt.style.left = px;
    const ty = Math.round(anchor.bottom / k + 12);
    const py = `${ty}px`, mh = `${Math.max(48, Math.round(innerHeight / k) - ty - 12)}px`;
    if (hvt.style.top !== py) hvt.style.top = py;
    if (hvt.style.maxHeight !== mh) hvt.style.maxHeight = mh;
    hvTilePad(tl * k - uzShift); // отступ текста — от прежнего места колонки: текст стоит, колонка встаёт посередине
    D.hvw.hvwMarks();
  }
  // ✕ на плитке и «Убрать» в меню пачки картинок: убрать из колонки, «Удалено · Отменить» 5 с.
  const HVT_UNDO_MS = 7000; // «Удалено · Отменить» держится 5 с (D.ui.undoToast) — копии картинок убираем после него
  function hvTileDel(t) {
    // Номер стоит и за копии того же файла по другому пути (hvTileUniq) — убираем их вместе.
    const was = hvTileList();
    const k = hvTileDup(t);
    const gone = was.map((y, i) => [y, i]).filter(([y]) => y.url === t.url || (k && hvTileDup(y) === k));
    const urls = gone.map(([y]) => y.url);
    hvTileSave(was.filter((y) => !urls.includes(y.url)));
    try { localStorage.setItem(HV_TILES_OFF, JSON.stringify([...urls, ...hvTileOff().filter((u) => !urls.includes(u))].slice(0, 500))); } catch {}
    for (const u of urls) {
      if (D.hv.hvTileKey(D.hv.hv?.found) === u) hvClose();
      const w = D.hvw.hvwByUrl(u); // вкладку окна убрали — и окно закрыть, иначе свёрнутое не достать
      if (w) D.hvw.hvwClose(w);
    }
    hvTiles();
    // Копии картинок человека (bg/blobs.js) — когда «Отменить» уже не вернёт пачку; вернул — держит её список.
    if (gone.some(([y]) => y.mine)) setTimeout(() => D.hv.hvImgFree(gone.map(([y]) => y), hvTileList()), HVT_UNDO_MS);
    // «Удалено · Отменить» 5 с — номер возвращается на своё место (окно не открываем).
    D.ui.undoToast(D.t('Удалено', 'Deleted'), () => {
      const now = hvTileList();
      for (const [y, i] of gone) if (!now.some((z) => z.url === y.url)) now.splice(Math.min(i, now.length), 0, y);
      hvTileSave(now);
      try { localStorage.setItem(HV_TILES_OFF, JSON.stringify(hvTileOff().filter((u) => !urls.includes(u)))); } catch {}
      hvTiles();
    });
  }
  /* Пачка картинок Claude (feat/html-tiles.js, hvTileImgs): на плитке — первая картинка и число в углу; щелчок — общий
     просмотр картинок чата (D.viewer.startChatSession) со всей пачкой, включён «Второй экран» — первая туда; открыл —
     просмотрена. Правая кнопка — своё меню по образцу меню файла: «Открыть», «Просмотрено» (галочка), «Убрать из списка». */
  const hvImgsN = (n) => D.t(`${n} ${n % 10 === 1 && n % 100 !== 11 ? 'картинка' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'картинки' : 'картинок'}`, `${n} ${n === 1 ? 'image' : 'images'}`);
  const hvImgsLabel = (t) => [t.name, hvImgsN(t.imgs?.length || 0)].filter(Boolean).join(' · ');
  /* r17: файл чата не HTML — на плитке тип (TXT, MD, PDF), как у плитки вложения в поле (feat/ovf.js);
     облачный (ключ «dl:», feat/html-tiles.js hvTileKey) открывается и в меню идёт копией на claude.ai (dl), без пути. */
  const hvTileExt = (t) => { const m = /\.([a-z0-9]{1,5})$/i.exec(t.dlName || t.name || t.path || ''); return m && !/^html?$/i.test(m[1]) ? m[1].toUpperCase() : ''; };
  const hvTileCloud = (t) => /^dl:/.test(t.url || '');
  const hvTileFound = (t) => (hvTileCloud(t) ? { ...t, url: '', path: '', raw: t.dlName || t.name } : { ...t, raw: t.path || t.name });
  function hvTileImgsFace(b, t) {
    b.dataset.kind = 'imgs';
    const p = t.imgs?.[0];
    const src = t.thumb || (p && (p.src || p.href)); // картинки человека — значком 64 px (feat/html-tiles.js hvThumbSet)
    if (src) b.style.background = `center / cover no-repeat url("${src.replace(/["\\]/g, encodeURIComponent)}")`; // в стиле: наведение не сотрёт
    const c = document.createElement('span');
    c.className = 'eo-hvt-cnt';
    c.textContent = String(t.imgs?.length || 0);
    b.append(c);
  }
  function hvTileSeen(t, on) {
    hvTileSave(hvTileList().map((y) => (y.url === t.url ? { ...y, vh: on ? y.h || '?' : undefined, opened: on || undefined } : y)));
    hvTiles();
  }
  async function hvTileImgsOpen(t, from) {
    // Картинки человека (r23-fajly) — копии из IndexedDB расширения по ключу (feat/html-tiles.js); нет копии — пропуск.
    const ks = (t.imgs || []).map((p) => p.k).filter(Boolean);
    const got = ks.length ? await D.hv.hvImgGet(ks) : {};
    const ps = (t.imgs || []).map((p) => ({ src: p.src || p.href || got[p.k] || '', n: p.n || '' })).filter((p) => p.src);
    if (!ps.length) { if (ks.length) D.ui.toast(D.t('Картинок нет: копия не сохранилась', 'No images: copy not saved')); return; }
    const srcs = ps.map((p) => p.src);
    if (hvTileState(t) === 'new') hvTileSeen(t, true);
    if (D.hvMon?.showImg(srcs[0])) return; // включён «Второй экран» (feat/html-monitor.js)
    D.viewer.startChatSession({ srcs, feeds: srcs.map(() => null), nums: ps.map((p) => p.n), idx: 0, from });
  }
  function hvTileImgsMenu(e, t, b) {
    const seen = hvTileState(t) === 'seen';
    const { el: m } = D.menu.open({
      id: 'hv-imgs', anchor: b, head: hvImgsLabel(t), label: hvImgsLabel(t), cls: 'eo-cols-ctx eo-hvt-ctx',
      items: [{ sep: true },
        { id: 'open', icon: hvIcon('open', 16), label: D.t('Открыть', 'Open'), run: () => hvTileImgsOpen(t, b) },
        { id: 'seen', icon: hvIcon('seen', 16), label: D.t('Просмотрено', 'Viewed'), check: seen, run: () => hvTileSeen(t, !seen) },
        { sep: true },
        { id: 'untile', icon: hvIcon('close', 16), label: D.t('Убрать из списка', 'Remove from list'), run: () => hvTileDel(t) }],
    });
    if (!m || !(e.clientX || e.clientY)) return;
    m.eoAnchor = null;
    const r = m.getBoundingClientRect();
    m.style.left = `${Math.round(Math.max(8, Math.min(e.clientX, innerWidth - r.width - 8)))}px`;
    m.style.top = `${Math.round(Math.max(8, e.clientY + r.height > innerHeight - 8 ? e.clientY - r.height : e.clientY))}px`;
  }
  /* номера HTML — подменю
     третьей кнопки колонки луп (под «−», того же вида). Навёл — список номеров открывается сразу; ушёл с
     кнопки, списка, превью и меню номера — через 300 мс прячется. Щелчок по кнопке — список держится до щелчка мимо,
     повторного щелчка или Esc. С клавиатуры: Enter, пробел или ↓ на кнопке — список и фокус на номере открытого файла
     (нет — на первом); ↑/↓, Home/End — по номерам с превью, Enter — открыть, Esc — закрыть, фокус обратно на кнопку. */
  // Значок «Файлы чата» — Lucide files (стопка листов, без скобок кода: в колонке не только HTML) в сетке 24, как лупы над
  // ним (feat/uizoom.js, UZ_ICON), штрих 1,8 при 20 px.
  const HVT_DD_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"'
    + ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 7h-3a2 2 0 0 1-2-2V2'
    + 'M9 18a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h7l4 4v10a2 2 0 0 1-2 2ZM3 7.6v12.8A1.6 1.6 0 0 0 4.6 22h9.8"/></svg>';
  /* r19-znachki2: состояние словами — и в подсказке
     номера (строкой плашки или превью, hvTileShow), и в aria-label; на кнопке «Файлы чата» — тот же значок, что на номере.
     Геттеры — язык на момент показа (claude.ai меняет язык без перезагрузки, kit/text.js). */
  const HVT_ST = {
    get new() { return D.t('Не открыт', 'Not opened'); },
    get seen() { return D.t('Открыт', 'Opened'); },
    get changed() { return D.t('Изменён после просмотра', 'Changed since viewed'); },
  };
  const HVT_DD_VERSIONS = 150;
  const HVT_DD_SHUT = 300;
  const HVT_DD_ZONE = '.eo-hvt, .eo-hvt-dd, .eo-hvt-tip, .eo-hvp-pop, .eo-ctx';
  let hvtDdShutT = 0, hvtDdPin = false;
  const hvtDdIsOpen = () => !!hvt?.classList.contains('eo-open');
  // прежние 150 мс — только для проверки версий. Пролёт мимо «Файлов чата» не должен
  // расходовать минутный лимит hvTileCheckAll. При переходе с кнопки на список отсчёт продолжается.
  let hvtDdVersionsT = 0;
  function hvtDdWaitVersions() {
    if (!hvtDdIsOpen() || hvtDdPin) return;
    hvtDdVersionsT ||= setTimeout(() => {
      hvtDdVersionsT = 0;
      D.hv.hvTileCheckAll();
    }, HVT_DD_VERSIONS);
  }
  function hvtDdCancelVersions() {
    clearTimeout(hvtDdVersionsT);
    hvtDdVersionsT = 0;
  }
  function hvtDdLeave(e) {
    if (!e.relatedTarget?.closest?.('.eo-hvt-dd, .eo-hvt')) hvtDdCancelVersions();
    hvtDdCheck();
  }
  signal.addEventListener('abort', hvtDdCancelVersions);
  function hvtDdMake() {
    const b = document.createElement('button');
    b.type = 'button';
    b.hidden = true;
    b.setAttribute('aria-label', D.t('Файлы чата', 'Chat files'));
    b.dataset.eoTip = D.t('Файлы чата', 'Chat files'); // подсказка — как у луп над ней (feat/uizoom.js)
    b.setAttribute('aria-haspopup', 'true');
    b.setAttribute('aria-expanded', 'false');
    b.setAttribute('aria-controls', 'eo-hvt');
    b.innerHTML = HVT_DD_ICON;
    // список открываем сразу,
    // чтобы можно было нажать номер. Задержка остаётся у превью и плашки (hvTileTip).
    b.addEventListener('pointerenter', () => { hvtDd(true); hvtDdWaitVersions(); });
    b.addEventListener('pointerleave', hvtDdLeave);
    b.addEventListener('contextmenu', (e) => { // то же меню, что у самой панели
      if (e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      hvtPinMenu(e);
    });
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      // Закреплённую щелчок по кнопке не прячет (убрать — «Сворачивать» в меню); с клавиатуры — к номерам, как всегда.
      if (hvtDdIsOpen() && hvtDdPin && !hvtPinOn) { hvtDd(false); return; }
      hvtDd(true, true);
      if (!e.detail) hvtDdFocus('cur'); // Enter или пробел — сразу к номерам
    });
    b.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      hvtDd(true, true);
      hvtDdFocus(e.key === 'ArrowUp' ? 'last' : 'cur');
    });
    return b;
  }
  function hvtDdShow(on) {
    const b = D.uizoom.uz?.dd;
    if (b && b.hidden === on) b.hidden = !on;
    if (!on && !hvtPinOn) hvtDd(false); // закреплённая остаётся открытой — колонку без якоря прячет hidden в hvTiles
  }
  function hvtDd(on, pin) {
    clearTimeout(hvtDdShutT); hvtDdShutT = 0;
    if (on && (!hvt || hvt.hidden || !hvt.querySelector('.eo-hvt-tile'))) on = false;
    if (!on || pin) hvtDdCancelVersions();
    hvtDdPin = on && (!!pin || hvtDdPin);
    if (hvtDdIsOpen() !== on) {
      hvt?.classList.toggle('eo-open', on);
      D.uizoom.uz?.dd.setAttribute('aria-expanded', String(on));
      D.uizoom.uz?.dd.classList.toggle('eo-on', on);
      if (!on) {
        if (hvt?.contains(document.activeElement)) D.uizoom.uz?.dd.focus({ preventScroll: true });
        hvTileTip(null);
      }
    }
    // Щелчок, клавиатура или закрепление — сразу, даже если список уже показан наведением.
    if (on && pin) D.hv.hvTileCheckAll();
  }
  // Мышь ушла из подменю (кнопка, список, плашка или превью номера, его меню) — через HVT_DD_SHUT прячем; вернулась — нет.
  function hvtDdCheck(e) {
    if (!hvtDdIsOpen() || hvtDdPin || hvtPinOn) return;
    const over = () => !!document.querySelector('.eo-hvt:hover, .eo-hvt-dd:hover, .eo-hvt-tip:hover, .eo-hvp-pop:hover, .eo-ctx')
      || !!hvt?.contains(document.activeElement);
    if (e ? e.target?.closest?.(HVT_DD_ZONE) : over()) { clearTimeout(hvtDdShutT); hvtDdShutT = 0; return; }
    hvtDdShutT ||= setTimeout(() => { hvtDdShutT = 0; if (!hvtDdPin && !over()) hvtDd(false); }, HVT_DD_SHUT);
  }
  addEventListener('pointermove', (e) => { if (hvtDdIsOpen()) hvtDdCheck(e); }, { capture: true, passive: true, signal });
  addEventListener('pointerdown', (e) => { if (hvtDdIsOpen() && !hvtPinOn && !e.target?.closest?.(HVT_DD_ZONE)) hvtDd(false); }, { capture: true, passive: true, signal });
  document.addEventListener('mouseleave', hvtDdLeave, { signal });
  // Esc — раньше просмотра HTML и окон (их Esc ниже по файлу): сперва закрыть подменю. Закреплённое Esc не
  // прячет: фокус на номере — обратно на кнопку, иначе Esc идёт дальше (просмотр, окна), закреплённая его не забирает.
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !hvtDdIsOpen() || document.querySelector('.eo-ctx')) return;
    if (hvtPinOn && !hvt?.contains(document.activeElement)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (hvtPinOn) D.uizoom.uz?.dd.focus({ preventScroll: true }); else hvtDd(false);
  }, { capture: true, signal });
  /* Меню панели — по образцу наших меню (hvMenu, меню колонок окна): шапка, разделитель, пункты с иконкой,
     галочка у выбранного (одна), фокус на нём — стрелки и Esc дают общие обработчики (kit/menu.js, feat/viewer-2.js).
     Движок D.menu.open (как меню колонок окна): место, появление, фокус на отмеченном. Повторная правая кнопка по тому же
     месту (< 500 мс) — закрыть: движок правую кнопку по якорю считает новым меню, эту память держим здесь (hvtPinShut).
     Мышью — меню у курсора; с клавиатуры (клавиша меню, ⇧F10 — без координат) — под кнопкой номеров или панелью. */
  let hvtPinShut = null; // { btn, t } — правая кнопка по btn закрыла меню
  function hvtPinMenu(e) {
    hvTileTip(null);
    const btn = e.currentTarget;
    if (hvtPinShut?.btn === btn && performance.now() - hvtPinShut.t < 500) { hvtPinShut = null; return; }
    hvtPinShut = null;
    const { clientX: x, clientY: y } = e;
    const ac2 = new AbortController();
    const { el: m } = D.menu.open({
      id: 'hv-pin', anchor: btn, head: D.t('Файлы чата', 'Chat files'), label: D.t('Файлы чата', 'Chat files'), cls: 'eo-cols-ctx eo-hvt-ctx',
      items: [{ sep: true }, ...[[true, 'pin', D.t('Закрепить', 'Pin')], [false, 'fold', D.t('Сворачивать', 'Auto-hide')]].map(([pin, icon, label]) =>
        ({ id: icon, icon: hvIcon(icon, 16), label, check: pin === hvtPinOn, run: () => hvtPinSet(pin) }))],
      // выбор мышью — фокус на якорь не возвращаем (как до движка: меню убирала общая закрывалка); с клавиатуры — ниже
      onClose: (why) => { setTimeout(() => ac2.abort()); if ((x || y) && why === 'pick' && document.activeElement === btn) btn.blur(); },
    });
    if (!m) return; // повторное нажатие левой кнопкой закрыло меню
    btn.addEventListener('pointerdown', (ev) => { if (ev.button !== 0 && !m.isConnected) hvtPinShut = { btn, t: performance.now() }; }, { signal: ac2.signal });
    m.eoAnchor = null; // прокрутка где угодно закрывает меню (feat/viewer-2.js: без якоря — любая)
    if (x || y) {
      const r = m.getBoundingClientRect();
      m.style.left = `${Math.round(Math.max(8, Math.min(x, innerWidth - r.width - 8)))}px`;
      m.style.top = `${Math.round(Math.max(8, y + r.height > innerHeight - 8 ? y - r.height : y))}px`;
      return;
    }
    // Открыли с клавиатуры — закрытие (Esc, выбор пункта) возвращает фокус туда, откуда открыли: общее закрытие
    // .eo-ctx (D.menu.shut) — просто remove(), фокус ушёл бы в body. Мышью — не трогаем: щелчок сам ставит фокус.
    const rm = m.remove;
    m.remove = () => { const had = m.contains(document.activeElement); rm(); if (had && btn.isConnected) btn.focus({ preventScroll: true }); };
  }
  function hvtPinSet(on) {
    hvLs(HVT_PIN_KEY, on ? '1' : null);
    hvtPinApply(on);
  }
  // Выбор один на все вкладки: сменили в другой вкладке — событие storage, применяем здесь без записи.
  addEventListener('storage', (e) => { if (e.key === HVT_PIN_KEY) hvtPinApply(e.newValue === '1'); }, { signal });
  function hvtPinApply(on) {
    hvtPinOn = on;
    if (on) { hvtDd(true, true); return; }
    // «Сворачивать»: снять и щелчковое удержание — мышь не над панелью, кнопкой, превью — спрячется через HVT_DD_SHUT.
    hvtDdPin = false;
    hvtDdCheck();
  }
  function hvtDdFocus(to) {
    const tiles = hvt ? [...hvt.querySelectorAll('.eo-hvt-tile')] : [];
    if (!tiles.length) return;
    const i = tiles.indexOf(document.activeElement);
    const at = to === 'cur' ? Math.max(0, tiles.findIndex((b) => b.getAttribute('aria-pressed') === 'true' || b.dataset.win === 'top'))
      : to === 'last' ? tiles.length - 1 : to === 'first' ? 0 : (Math.max(i, 0) + to + tiles.length) % tiles.length;
    const b = tiles[at];
    b.focus({ preventScroll: true });
    b.scrollIntoView({ block: 'nearest' });
    if (b.eoT) hvTileShow(b, b.eoT);
  }
  function hvtDdKey(e) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    const to = step || { Home: 'first', End: 'last' }[e.key];
    if (!to || !e.target.closest?.('.eo-hvt-tile, .eo-hvt-all')) return;
    e.preventDefault();
    e.stopPropagation();
    hvtDdFocus(to);
  }
  /* Наведение на плитку — она «раздвигается» вправо и показывает заголовок HTML.
     Полоса плиток с прокруткой режет всё, что шире её, — поэтому раздвинутая часть отдельной плашкой под плиткой.
     Заголовок — <title> файла (background.js, darhanio:title), запоминаем в списке плиток; нет — имя файла. */
  let hvtTip = null;
  let hvtCur = null;
  let hvtCurT = null;
  // Плашка залипала над левым меню: полоса плиток
  // перерисовывается под мышью — старая плитка уходит из DOM, и pointerleave не приходит. Гасим по любому движению,
  // прокрутке и уходу из окна, если мышь уже не над той плиткой.
  // у HTML-плитки плашка раскрывается в превью (hvpPop) — «жива», пока мышь над плиткой или превью; ушла с обоих —
  // гаснет через 200 мс (успеть перейти с плитки в превью); нажатие мимо, прокрутка, уход из окна — сразу.
  let hvtShutT = 0;
  const hvtAlive = () => !!hvtCur && ((hvtCur.isConnected && hvtCur.matches(':hover')) || !!D.hv.hvpPop?.box.matches(':hover'));
  const hvtTipCheck = (e) => {
    if (!hvtCur || hvtAlive()) { clearTimeout(hvtShutT); hvtShutT = 0; return; }
    if (!D.hv.hvpPop || /^(?:pointerdown|scroll|blur)$/.test(e?.type || '')) { hvTileTip(null); return; }
    hvtShutT ||= setTimeout(() => { hvtShutT = 0; if (!hvtAlive()) hvTileTip(null); }, 200);
  };
  for (const ev of ['pointermove', 'scroll', 'blur', 'pointerdown']) addEventListener(ev, hvtTipCheck, { capture: true, passive: true, signal });
  addEventListener('scroll', (e) => { if (e.target?.closest?.('.eo-hvt')) hvTileTip(null); }, { capture: true, passive: true, signal });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && hvtCur) hvTileTip(null); }, { capture: true, signal });
  document.addEventListener('mouseleave', () => hvTileTip(null), { signal });
  /* превью и плашка — через HVT_DELAY мс стоянки на плитке; ушла мышь раньше —
     ничего не показываем. Уже показано (или погасло меньше HVT_WARM мс назад) — соседняя плитка сразу, как подсказки macOS. */
  const HVT_DELAY = 380;
  const HVT_WARM = 400;
  let hvtShownAt = 0; // когда превью или плашка были видны последний раз
  function hvTileTip(b, t) {
    const warm = !!D.hv.hvpPop || !!hvtTip?.classList.contains('eo-on') || Date.now() - hvtShownAt < HVT_WARM;
    if (warm) hvtShownAt = Date.now();
    // на соседнюю плитку — превью не гасим здесь, его сменит hvpPopOpen (плавно, без мигания).
    if (!b) D.hv.hvpPopClose();
    hvtCur = b || null;
    hvtCurT = b ? t : null;
    if (!b) { clearTimeout(hvtShowT); hvtTip?.classList.remove('eo-on'); return; }
    if (!warm) {
      hvtTip?.classList.remove('eo-on');
      clearTimeout(hvtShowT);
      hvtShowT = setTimeout(() => { if (hvtCur === b && b.isConnected && b.matches(':hover')) hvTileShow(b, t); }, HVT_DELAY);
      return;
    }
    hvTileShow(b, t);
  }
  let hvtShowT = 0;
  function hvTileShow(b, t) {
    clearTimeout(hvtShowT);
    hvtShownAt = Date.now();
    if (!hvtTip) {
      hvtTip = document.createElement('div');
      hvtTip.className = 'eo-hvt-tip';
      hvtTip.setAttribute('aria-hidden', 'true');
      hvtTip.append(document.createElement('b'), document.createElement('span'));
      document.body.append(hvtTip);
    }
    const [head, sub] = hvtTip.children;
    // Вторая строка — состояние словами (r19-znachki2, значок на углу номера), за ним — почему файл не открылся в превью
    // или имя файла под заголовком.
    const fill = (title) => {
      head.textContent = t.kind === 'imgs' ? hvImgsLabel(t) : title || t.name;
      head.translate = t.kind === 'imgs'; // имя файла — данные: смена языка его не переводит (kit/text.js)
      const bad = D.hv.hvpBad.get(t.url);
      const why = bad ? (bad === 'noaccess' ? D.t('Нет доступа к файлам', 'No file access') : D.t('Файла нет на этом Маке', 'File isn’t on this Mac')) : title && title !== t.name ? t.name : '';
      sub.textContent = [HVT_ST[hvTileState(t)], why].filter(Boolean).join(' · ');
    };
    fill(t.title);
    const r = b.getBoundingClientRect();
    const k = D.uizoom.stripK(); // плашка — в полосе: её единицы
    Object.assign(hvtTip.style, { left: `${Math.round(r.left / k)}px`, top: `${Math.round(r.top / k)}px`, height: `${Math.round(r.height / k)}px` });
    hvtTip.classList.toggle('eo-cur', b.getAttribute('aria-pressed') === 'true');
    // HTML-плитка — сразу превью, без плашки с заголовком. PDF, .md, сайт, файл не открылся — прежняя плашка.
    clearTimeout(D.hv.hvpPopT);
    const pv = D.hv.hvpCan(t);
    hvtTip.classList.toggle('eo-on', !pv);
    if (pv) D.hv.hvpPopOpen(b, t); else D.hv.hvpPopClose();
    hvtPopSt(b, t);
    hvTileTitle(t, (title) => { if (hvtTip.classList.contains('eo-on') && b.matches(':hover')) fill(title); });
  }
  // HTML-номер показывает превью вместо плашки — состояние словами одной строкой в его правом верхнем углу (там же, где
  // значок на номере), не второй всплывашкой (r19-znachki2).
  function hvtPopSt(b, t) {
    const pop = D.hv.hvpPop;
    if (pop?.b !== b) return;
    let s = pop.box.querySelector(':scope > .eo-hvp-st');
    if (!s) {
      s = document.createElement('div');
      s.className = 'eo-hvp-st';
      s.setAttribute('aria-hidden', 'true');
      pop.box.append(s);
    }
    s.textContent = HVT_ST[hvTileState(t)];
  }
  /* Текст чата — не впритык к плиткам: справа от плиток тот же зазор, что слева. Меряем край текста без нашего отступа — только когда сдвинулись чат или плитки;
     при «Рядом с чатом» отступ ленты даёт hvArea (--eo-hv-pad). */
  let hvtPadKey = '';
  let hvtPadT = 0;
  function hvTilePad(tl) {
    const p = tl == null ? null : document.querySelector(HV_SCOPE);
    const pr = p?.getBoundingClientRect();
    const side = html.classList.contains('eo-hv-side');
    // В ключе и край самой ленты (уже с нашим отступом): лента сдвигается и без перемены панели — старый отступ тогда
    // не годится.
    const reg = p?.querySelector('[data-perf-region="transcript"]');
    const keyOf = () => { const rr = reg?.getBoundingClientRect(); return [tl, Math.round(pr.left), Math.round(pr.width), Math.round(rr?.left ?? -1), Math.round(rr?.width ?? -1), location.pathname, side, html.style.getPropertyValue('--eo-feed-s')].join(); };
    const key = pr ? keyOf() : '';
    if (key === hvtPadKey) return;
    // r7-dergane2: переход на другой чат — ленты ещё нет (0,2–2 с, пока грузится), отступ держим прежний: снятый, он
    // приходил обратно через кадр после ленты — текст и лупы прыгали на 34 px вправо (layout-shift на живом). Мерим, когда
    // лента придёт; на /code (новая сессия, ленты нет) — как прежде.
    if (pr && !reg && !side && html.classList.contains('eo-hvt-pad') && /^\/code\/session_/.test(location.pathname)) { hvtPadKey = ''; return; }
    html.classList.remove('eo-hvt-pad');
    html.style.removeProperty('--eo-hvt-pad');
    // r20-masshtab: колонки скрыты (D.uizoom.colsOff) — плитки плавают поверх узкого поля, текст от них не отступает.
    const off = !!pr && D.uizoom.colsOff();
    if (!pr || side || off) { hvtPadKey = side || off ? key : ''; return; }
    // Край — сама лента [data-perf-region="transcript"] (её левый край = край колонки ответов), а не видимые абзацы:
    // по абзацам экран из одних карточек превью HTML мерился по заголовку и полю ввода справа, а прокрутка к
    // отступленным блокам (код, карточки строк инструментов) давала край правее — отступ 12 px вместо 44 запоминался,
    // и карточки ложились под плитки (r4–r8, «12345» → «12»). Ленты нет — как прежде, по видимому тексту панели.
    // r11-lenta («левая такая широкая»): край — текст строки ленты, не край самой ленты: у ленты внутреннее
    // поле (~46 px), отступ от него уводил текст на это поле дальше от плиток, чем зазор слева от них.
    let x = Infinity;
    const rr = reg?.getBoundingClientRect();
    const row = reg?.getElementsByClassName('group/message-row')[0]?.getBoundingClientRect();
    if (row?.width > 40) x = row.left;
    else if (rr?.width > 40) x = rr.left;
    else for (const e of [...p.querySelectorAll('p, li, pre, h1, h2, h3')].slice(0, 60)) {
      const r = e.getBoundingClientRect();
      if (r.width > 40 && r.height > 0 && r.bottom > 0 && r.top < innerHeight) x = Math.min(x, r.left);
    }
    if (x === Infinity) { hvtPadKey = ''; return; } // лента ещё не пришла — мерим в следующий раз
    const pad = Math.round(tl + 32 * D.uizoom.stripK() + Math.max(6, tl - pr.left) - x); // плитка 32 px полосы (× zoom)
    if (pad > 0) { html.style.setProperty('--eo-hvt-pad', `${Math.round(pad + parseFloat(getComputedStyle(p).paddingLeft || '0'))}px`); html.classList.add('eo-hvt-pad'); }
    hvtPadKey = keyOf();
    // Лента может доехать после замера (сворачивание меню — переход CSS, перемен DOM в конце нет, и hvTiles не зовётся):
    // через 0,35 с сверить ключ ещё раз; сдвинулась — перемерить. Стоит на месте — ключ тот же, проверка кончается (r7–r8:
    // замер посреди сворачивания дал отступ 12 px вместо 44, карточки на 20 px — под плитками).
    clearTimeout(hvtPadT);
    hvtPadT = setTimeout(hvTiles, 350);
  }
  Object.defineProperties(D.hv, Object.getOwnPropertyDescriptors({
     get hvt() { return hvt; }, get uzShift() { return uzShift; }, set uzShift(v$) { uzShift = v$; }, hvTiles,
    hvtDdIsOpen, hvtDdMake, hvtDdShow, get hvtCur() { return hvtCur; }, get hvtCurT() { return hvtCurT; }, HVT_DELAY,
    hvTileTip,
  }));
})();
