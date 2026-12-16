// feat/file-nums.js — номера «К…» у файлов и картинок Claude.
// Пила (tools/pila) из content.js: «15. Плитки картинок в поле ввода — по ф…».
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.KEYS, D.feedN, D.feedRows, D.html, D.onStart, D.outN, D.signal, D.t,
//   feat/tiles.js (D.tiles.shotStore, D.tiles.domSid), kit/prompt.js (D.prompt.field, D.prompt.insert),
//   core/store.js (D.store.get, D.store.set), core/loop.js (D.loop.schedule), kit/toast.js (D.ui.toast).
// Зовут: feat/viewer-8.js ×7, core/ns.js ×3, feat/bookmarks-3.js ×2, feat/tiles.js ×1, feat/attach-menu.js ×1.
// Отдаёт D.cn: CF_PRE, cfCards, claudeNums, cnHit, cnHover, cnInsert, NUM_KEY, TILE_SIZES, tileKey, numCfg, numLoad,
//   scrollRowEnd.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - файлам и картинкам Claude — номера «К1», «К2»…: буква К отличает их от скринов человека, у тех — просто числа.
//   - нажатие на номер вставляет цитату «К73» в поле ввода;
//     в режиме выделения нажатие по карточке — выделить, не вставить.
//   - номер в одном углу и на превью, и в крупном просмотре; размер и яркость — отдельно у списка и у просмотрщика.
// Камни:
//   - номер выдаётся по порядку появления в чате один раз и держится после перезагрузки (chrome.storage.local):
//     пересчитывать по месту в ленте нельзя — ссылки в тексте разъедутся.
//   - у карточки без картинки (Workflow) номер налезал на имя: ей сверху строка номера и 4 px, исходный отступ — в
//     data-eo-cn-room, ставится один раз.
// Проверка: tools/test/zones/prosmotr/, tools/test/zones/fajly/; подробно — docs/resheniya/prosmotr.md.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  /* ── Номера файлов Claude ──
     Карточкам файлов и картинок в ответах Claude — «К1», «К2»… (К — Claude; скрины человека — просто числа, выше).
     Номер выдаётся по порядку появления в чате один раз и держится после перезагрузки: chrome.storage.local,
     darhanio.cfiles.<сессия> = { v, next, map: { ключ: n }, at }. Ключ — data-item-key вызова (сообщение и инструмент;
     нет — data-turn-key ответа) и место карточки в нём. Лента виртуальная — ставим на каждом проходе. Рисует CSS 29
     из data-eo-cn: у картинки — атрибут на карточке (угол картинки), у файла — на строке «тип · имя · размер». */
  const CF_KEY = 'darhanio.cfiles.';
  const CF_PRE = 'К';
  const cfMem = new Map();
  const cf = { sid: null, rec: null, pruned: false };
  const cfCards = () => [...document.querySelectorAll('[data-perf-region="transcript"] [data-cds="AssistantMessage"] [data-cds="Card"]')]
    .filter((c) => !c.parentElement?.closest('[data-cds="Card"]') && c.querySelector('[data-cds="CardLink"], img'));
  function cfLoad(sid) {
    const done = (r) => {
      if (cf.sid !== sid || cf.rec) return;
      cf.rec = r && r.v === 1 && r.map ? r : cfMem.get(sid) || { v: 1, next: 1, map: {}, at: 0 };
      D.loop.schedule();
    };
    let st = null;
    try { st = D.tiles.shotStore(); } catch {}
    if (!st) return done(null);
    try {
      st.get(CF_KEY + sid).then((o) => done(o?.[CF_KEY + sid]), () => done(null));
      if (!cf.pruned) { // один раз за жизнь страницы: записей больше 400 — самые старые долой
        cf.pruned = true;
        st.get(null).then((all) => {
          const ks = Object.keys(all).filter((k) => k.startsWith(CF_KEY)).sort((a, b) => (all[a]?.at || 0) - (all[b]?.at || 0));
          if (ks.length > 400) st.remove(ks.slice(0, ks.length - 400)).catch(() => {});
        }, () => {});
      }
    } catch { done(null); }
  }
  /* (lenta-4000: claudeNums ~4,5 мс на каждый полный кадр — два обхода всей ленты, карточки и data-eo-cn): номера
     зависят только от узлов ленты и записи чата. Ни строка ленты (D.feedN), ни что-то вне строк (D.outN) не менялись,
     список строк и запись те же — номера на месте, обход не нужен. Свои data-eo-cn двигают D.feedN после кадра: следующий
     кадр обойдёт ещё раз (без записей), дальше — пропуск. */
  let cnLast = null; // { rec, rows, n, out } последнего обхода
  function claudeNums() {
    const sid = D.tiles.domSid() || (location.pathname.match(/^\/chat\/([\w-]+)/) || [])[1] || '';
    if (sid !== cf.sid) {
      Object.assign(cf, { sid, rec: null });
      for (const x of document.querySelectorAll('[data-eo-cn]')) x.removeAttribute('data-eo-cn');
      if (sid && sid !== 'new') cfLoad(sid);
    }
    const rec = cf.rec;
    if (!rec) return;
    const rows = D.feedRows(), l = cnLast;
    if (l && l.rec === rec && l.rows === rows && l.n === D.feedN && l.out === D.outN) return;
    const k = { rec, rows, n: D.feedN, out: D.outN };
    let dirty = false;
    const seen = new Map(), on = new Set();
    for (const card of cfCards()) {
      const own = card.closest('[data-item-key]')?.getAttribute('data-item-key') || card.closest('[data-turn-key]')?.getAttribute('data-turn-key');
      if (!own) continue;
      const i = seen.get(own) || 0;
      seen.set(own, i + 1);
      const key = `${own}#${i}`;
      if (!rec.map[key]) { rec.map[key] = rec.next++; dirty = true; }
      const v = CF_PRE + rec.map[key];
      const el = card.querySelector('img') ? card : card.querySelector('[data-cds="CardLink"] [data-cds="Badge"]')?.parentElement || card;
      if (el.getAttribute('data-eo-cn') !== v) el.setAttribute('data-eo-cn', v);
      if (el === card && !card.querySelector('img')) cnRoom(card);
      on.add(el);
    }
    for (const x of document.querySelectorAll('[data-eo-cn]')) if (!on.has(x)) { x.removeAttribute('data-eo-cn'); cnRoomOff(x); }
    cnLast = k; // после обхода: сорвался — следующий кадр обойдёт заново
    if (dirty) {
      rec.at = Date.now();
      cfMem.set(cf.sid, rec);
      try { D.tiles.shotStore()?.set({ [CF_KEY + cf.sid]: rec }).catch(() => {}); } catch {}
    }
  }
  /* у карточки без картинки (Workflow: имя, «Рабочий процесс», точки) номер в углу
     налезал на имя. Ей сверху место под номер: --eo-cn-line и 4 px (исходный отступ — в data-eo-cn-room, ставим один
     раз), номер — строкой над именем, вровень с его началом (--eo-cn-x), цветом подписи, как у номера файла. */
  function cnRoom(card) {
    if (card.hasAttribute('data-eo-cn-room')) return;
    const pt = parseFloat(getComputedStyle(card).paddingTop) || 0;
    const cr = card.getBoundingClientRect();
    let x = null;
    const w = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
    while (x === null && w.nextNode()) {
      if (!w.currentNode.nodeValue.trim()) continue;
      const r = document.createRange();
      r.selectNodeContents(w.currentNode);
      const b = r.getBoundingClientRect();
      if (b.width) x = b.left - cr.left;
    }
    card.setAttribute('data-eo-cn-room', String(pt));
    card.style.setProperty('--eo-cn-x', `${Math.max(6, Math.round(x ?? 12))}px`);
    card.style.paddingTop = `calc(${pt + 4}px + var(--eo-cn-line, 16px))`;
  }
  function cnRoomOff(card) {
    if (!card.hasAttribute('data-eo-cn-room')) return;
    card.style.paddingTop = '';
    card.style.removeProperty('--eo-cn-x');
    card.removeAttribute('data-eo-cn-room');
  }
  signal.addEventListener('abort', () => document.querySelectorAll('[data-eo-cn-room]').forEach(cnRoomOff));
  /* номер «К73» у картинки или файла Claude —
     курсор-палец над самим номером; нажатие — «К73» в поле ввода, в место курсора поля (пробел перед ним, если впритык
     к слову, и после). Номер рисует CSS (::before, событий у него нет) — попадание считаем по его прямоугольнику. */
  function cnHit(e) {
    if (html.hasAttribute('data-eo-selmode')) return null; // режим выделения: нажатие по карточке — выделить
    const el = e.target?.closest?.('[data-eo-cn]');
    if (!el || !el.closest('[data-perf-region="transcript"]')) return null;
    const cs = getComputedStyle(el, '::before');
    const w = parseFloat(cs.width);
    if (!(w > 0) || cs.content === 'none') return null;
    const r = el.getBoundingClientRect();
    let x0, y0, h;
    if (cs.position === 'absolute') { x0 = r.left + el.clientLeft + (parseFloat(cs.left) || 0); y0 = r.top + el.clientTop + (parseFloat(cs.top) || 0); h = parseFloat(cs.height) || 18; }
    else { const st = getComputedStyle(el); x0 = r.left + el.clientLeft + (parseFloat(st.paddingLeft) || 0); y0 = r.top; h = r.height; }
    const x = e.clientX, y = e.clientY;
    return x >= x0 - 3 && x <= x0 + w + 3 && y >= y0 - 3 && y <= y0 + h + 3 ? el : null;
  }
  let cnHot = null;
  /* WF1 09.12 (Г3, 3.6): наведение — не чаще раза в кадр, по последней точке (образец — bmMoveRaf, feat/bookmarks.js).
     pointermove приходит чаще кадров (мышь 120–1000 Гц), а cnHit на каждое — стили ::before и прямоугольник номера:
     100 движений мыши стоили 80 мс скрипта (lenta-1000). Палец над номером встаёт в ближайшем кадре — глаз разницы не
     видит. Нажатия (cnHit из core/ns.js) не троттлим: вставка номера — по точке самого нажатия. Отдельного слушателя
     abort нет: колбэк кадра сам проверяет signal.aborted (лишний слушатель — новая строка в журнале шпиона). */
  let cnRaf = 0, cnPt = null;
  function cnHover(e) {
    cnPt = e;
    if (!cnRaf) cnRaf = requestAnimationFrame(() => { cnRaf = 0; const p = cnPt; cnPt = null; if (p && !signal.aborted) cnHoverNow(p); });
  }
  function cnHoverNow(e) {
    const el = e.buttons ? null : cnHit(e);
    if (el === cnHot) return;
    const tip = (x) => D.t(`Вставить «${x.getAttribute('data-eo-cn')}»`, `Insert “${x.getAttribute('data-eo-cn')}”`); // подсказка 1–3 слова
    // title — на всей карточке, а он про номер: палец ушёл с номера — снять, иначе «Вставить К1» висит над карточкой
    if (cnHot) { cnHot.removeAttribute('data-eo-cn-hot'); if (cnHot.title === tip(cnHot)) cnHot.removeAttribute('title'); }
    cnHot = el;
    if (el) { el.setAttribute('data-eo-cn-hot', ''); el.title = tip(el); }
  }
  // Номер — в поле у курсора (нет курсора — в конец), через пробел от слова перед ним и с пробелом после: общая вставка
  // D.prompt.insert (kit/prompt.js — ⌘Z снимает, не лёг — событием paste).
  async function cnInsert(v) {
    if (!v || !D.prompt.field()) { D.ui.toast(D.t('Нет поля ввода', 'No input field'), 1600); return; }
    if (!await D.prompt.insert(`${v} `, { gap: ' ' }) && !signal.aborted) {
      D.ui.toast(D.t(`Номер не вставился. Введите «${v}» вручную`, `Couldn’t insert the number. Type “${v}” manually`), 3500);
    }
  }

  // Тот же чат в другой вкладке: номера — объединить, следующий — больший.
  try {
    const onCh = (ch, area) => {
      const v = area === 'local' && cf.rec && ch[CF_KEY + cf.sid]?.newValue;
      if (!v || v === cf.rec || !v.map) return;
      cf.rec.map = { ...v.map, ...cf.rec.map };
      cf.rec.next = Math.max(cf.rec.next, v.next || 1);
      D.loop.schedule();
    };
    chrome.storage.onChanged.addListener(onCh);
    signal.addEventListener('abort', () => { try { chrome.storage.onChanged.removeListener(onCh); } catch {} });
  } catch {}
  /* Вид кругляша (поручение 0150 п.1): угол — свой у списка (полоска поля и плитки ленты) и у просмотрщика
     (оба просмотра), размер, прозрачность, скрыть. Меняет меню по правой кнопке на кругляше (раздел 16).
     В списке по умолчанию было слева снизу («номер слева сверху мне что-то не нравится… слева снизу или справа
     снизу»), с — слева сверху (ниже, NUM_DEF); в просмотре — слева сверху, как на скрине 4 (06.12 01:47), и
     внизу кадра у плеера свои кнопки. */
  /* угол — один на
     миниатюре и в просмотре (view = list; прежний свой угол просмотра уступает углу миниатюры), размер и яркость —
     свои: sizeList/opList у миниатюр, sizeView/opView в просмотре. Прежние общие size/op — обоим, пока не меняли. */
  const NUM_KEY = 'darhanio.num';
  /* tile — высота плиток поля, ряд «Размер» в меню плитки
     (раздел 16, tileMenu); CSS 29 — --eo-tile-h по html[data-eo-tile-size]. По умолчанию было M — 88 px; с — L, 120 px.
     tileMain — поле внизу (обычный и
     полный вид), tileSide — поле в правой панели (html.eo-dock; атрибут data-eo-tile-size-side); по умолчанию L. Прежний
     общий tile — обоим; сохранённое 'm' — прежнее умолчание (numSet пишет всю настройку разом), не выбор — станет L. */
  const TILE_SIZES = [['s', 'S', 'Мелкие', 'Small'], ['m', 'M', 'Средние', 'Medium'], ['l', 'L', 'Крупные', 'Large'], ['xl', 'XL', 'Очень крупные', 'Extra large']];
  /* угол по
     умолчанию — слева сверху (с был слева снизу). Сохранённый старый «слева снизу» — почти всегда не выбор:
     numSet пишет всю настройку разом — сбрасываем его один раз (метка darhanio.num.tl), дальше выбор в меню держится. */
  const NUM_DEF = { list: 'tl', view: 'tl', listOff: false, viewOff: false, sizeList: 'm', sizeView: 'm', opList: 100, opView: 100, tileMain: 'l', tileSide: 'l', bmAt: 'right' }; // bmAt — колонка закладок справа / слева
  let numCfg = { ...NUM_DEF };
  const tileOk = (v) => TILE_SIZES.some(([k]) => k === v);
  // Ключ размера плиток того поля, что сейчас на экране: в правой панели — свой.
  const tileKey = () => (html.classList.contains('eo-dock') && !html.classList.contains('eo-full') ? 'tileSide' : 'tileMain');
  function numLoad() {
    let raw = {};
    try { raw = JSON.parse(localStorage.getItem(NUM_KEY) || '{}') || {}; } catch {}
    numCfg = { ...NUM_DEF, ...raw };
    numCfg.view = numCfg.list;
    if (raw.size && !raw.sizeList) numCfg.sizeList = raw.size;
    if (raw.size && !raw.sizeView) numCfg.sizeView = raw.size;
    if (raw.op && !raw.opList) numCfg.opList = raw.op;
    if (raw.op && !raw.opView) numCfg.opView = raw.op;
    // Сохранённый 'm' — сбрасываем любой: явный выбор M от старого умолчания не отличить (признака выбора нет, numSet
    // писал полный объект с tile: 'm' и при смене угла номера). Принято, (круг 2).
    const tileOld = raw.tile !== 'm' && tileOk(raw.tile) ? raw.tile : '';
    if (!tileOk(raw.tileMain)) numCfg.tileMain = tileOld || NUM_DEF.tileMain;
    if (!tileOk(raw.tileSide)) numCfg.tileSide = tileOld || NUM_DEF.tileSide;
    delete numCfg.tile;
    html.setAttribute('data-eo-num-list', numCfg.list);
    html.setAttribute('data-eo-num-view', numCfg.view);
    html.setAttribute('data-eo-num-size-list', numCfg.sizeList);
    html.setAttribute('data-eo-num-size-view', numCfg.sizeView);
    html.setAttribute('data-eo-tile-size', numCfg.tileMain);
    html.setAttribute('data-eo-tile-size-side', numCfg.tileSide);
    html.toggleAttribute('data-eo-num-list-off', !!numCfg.listOff);
    html.toggleAttribute('data-eo-num-view-off', !!numCfg.viewOff);
    html.style.setProperty('--eo-num-op-list', String((+numCfg.opList || 100) / 100));
    html.style.setProperty('--eo-num-op-view', String((+numCfg.opView || 100) / 100));
  }
  numLoad();
  // разовый сброс старого умолчания «слева снизу» (метка в описи; D.store — core/store.js, ниже по манифесту).
  D.KEYS.add('prosmotr', { 'darhanio.num.tl': { where: 'local' } });
  D.onStart(() => {
    if (D.store.get('darhanio.num.tl')) return;
    const raw = D.store.get(NUM_KEY, { json: true });
    if (raw?.list === 'bl') {
      if (!D.store.set(NUM_KEY, { ...raw, list: 'tl', view: 'tl' })) return; // не записалось — метку не ставим, сброс в следующий раз
      numLoad();
    }
    D.store.set('darhanio.num.tl', '1');
  });
  addEventListener('storage', (e) => { if (e.key === NUM_KEY || e.key === null) { numLoad(); D.loop.schedule(); } }, { signal });
  signal.addEventListener('abort', () => {
    for (const a of ['data-eo-num-list', 'data-eo-num-view', 'data-eo-num-size-list', 'data-eo-num-size-view', 'data-eo-num-list-off', 'data-eo-num-view-off', 'data-eo-tile-size', 'data-eo-tile-size-side']) html.removeAttribute(a);
    html.style.removeProperty('--eo-num-op-list');
    html.style.removeProperty('--eo-num-op-view');
  });
  function scrollRowEnd(tile) {
    const row = tile.parentElement;
    const go = () => row.isConnected && row.scrollTo({ left: row.scrollWidth, behavior: 'smooth' });
    requestAnimationFrame(go);
    for (const ms of [150, 400, 900]) setTimeout(go, ms);
  }
  // Картинка догрузилась (событие load не всплывает — ловим на подъёме).
  document.addEventListener('load', (e) => { if (e.target.tagName === 'IMG') D.loop.schedule(); }, { capture: true, signal });
  D.cn = {
    CF_PRE, cfCards, claudeNums, cnHit, cnHover, cnInsert, NUM_KEY, TILE_SIZES, tileKey,
    get numCfg() { return numCfg; }, set numCfg(v$) { numCfg = v$; }, numLoad, scrollRowEnd,
  };
})();
