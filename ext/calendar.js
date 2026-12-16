// ext/calendar.js — расширение «Календарь»: компактное плавающее окно месяца, недели и года, без сети.
// Опоры: globalThis.DarhanioExt (X: float, menu, fonts, on, t, ru, signal — feat/ext-api.js); Date и Intl.
// Зовут: фон (bg/tabs.js, darhanio:ext) — когда человек выбрал пункт: строка EXT_LIST «Календарь» в feat/ext-2.js;
//   панель над полем — feat/ext-dock.js (WBAR, dock: true).
// Отдаёт: X.register('calendar', { open, dock, close, test }) — test для юнитов (isoWeek, weekStart, set).
// Почему так:
//   - устроен по образцу ext/calc.js: плавающее окно, шапка вида — одна тонкая строка, месяц плотной сеткой;
//     размер — в меню. Без сети: только Date и Intl.
//   - выключатель в «Лаборатории» (feat/ext-2.js, darhanio.lab.calendar).
// Камни:
//   - клавиши — только окну, claude.ai их не видит; Esc закрывает окно общим обработчиком.
//   - номер недели — ISO 8601 (isoWeek: с понедельника, первая — с первым четвергом года); первый день недели в
//     сетке — своя настройка (set.first), с номером недели их не путать.
// Проверка: юниты kalendar, yazyk-podpisi, lokali.
/* Darhanio — расширение «Календарь». Устроено по образцу ext/calc.js (там — как
   сделать своё расширение).


   Отсюда: плавающее окно, как у калькулятора (X.float); шапка вида — одна тонкая строка «‹ Декабрь 2026 ›», без
   огромной даты сверху; месяц — плотной сеткой, цифры крупные и читаемые (размер — в меню), «сегодня» — кружком
   акцента; неделя и год — тоже компактно. Без сети: только Date и Intl, ничего не грузим.

   Клавиши (только окну — claude.ai их не видит, кроме Esc: им окно закрывается, общий обработчик content.js):
   ← → и колесо — листать (месяц, неделю, год); T или Home — сегодня; ↑ — крупнее вид (неделя → месяц → год),
   ↓ — мельче (год → месяц → неделя); Enter по месяцу в виде «год» — открыть месяц. Щелчок по дню — день выбран, внизу
   строка «пт, 25 декабря · через 17 дней»; ⌘C — копировать выбранную дату.
   Меню (правая кнопка и «…» в шапке окна): вид, номера недель, первый день недели, размер цифр, шрифт, сегодня,
   копировать дату. Настройки — localStorage darhanio.calendar; другая вкладка поменяла — подхватываем (storage). */
(() => {
  const X = globalThis.DarhanioExt;
  if (!X) return;
  const ID = 'calendar';
  const ru = () => X.ru();
  const LOC = () => (ru() ? 'ru-RU' : 'en-US');
  const RU = { title: 'Календарь', menu: 'Настройки', prev: 'Назад', next: 'Вперёд', today: 'Сегодня', todayK: 'Сегодня (T)', view: 'Вид', week: 'Неделя', month: 'Месяц', year: 'Год',
      wk: 'Номера недель', first: 'Первый день', mon: 'Понедельник', sun: 'Воскресенье', fs: 'Размер цифр', font: 'Шрифт', copy: 'Копировать дату',
      copied: 'Скопировано', wkShort: 'н', in: (n) => `через ${n} ${plural(n, 'день', 'дня', 'дней')}`, ago: (n) => `${n} ${plural(n, 'день', 'дня', 'дней')} назад`,
      tomorrow: 'завтра', yesterday: 'вчера', isToday: 'сегодня', weekN: (n) => `неделя ${n}`, grid: 'Дни месяца', close: 'Закрыть', closeK: 'Закрыть (Esc)',
      short: { week: 'Нед', month: 'Мес', year: 'Год' } };
  const EN = { title: 'Calendar', menu: 'Settings', prev: 'Back', next: 'Forward', today: 'Today', todayK: 'Today (T)', view: 'View', week: 'Week', month: 'Month', year: 'Year',
      wk: 'Week numbers', first: 'First day', mon: 'Monday', sun: 'Sunday', fs: 'Number size', font: 'Font', copy: 'Copy date',
      copied: 'Copied', wkShort: 'w', in: (n) => `in ${n} day${n === 1 ? '' : 's'}`, ago: (n) => `${n} day${n === 1 ? '' : 's'} ago`,
      tomorrow: 'tomorrow', yesterday: 'yesterday', isToday: 'today', weekN: (n) => `week ${n}`, grid: 'Days of month', close: 'Close', closeK: 'Close (Esc)',
      short: { week: 'W', month: 'M', year: 'Y' } };
  // r21-yazyk: слово — на языке claude.ai в момент чтения (как в заметках), пара — в общий перевод уже стоящих подписей
  // (X.t = D.t, kit/text.js). Месяцы и дни недели — из Intl, их перерисовывает draw() по X.onLang (раздел 3).
  const T = new Proxy(RU, {
    get: (o, k) => (typeof RU[k] === 'function' ? (n) => X.t(RU[k](n), EN[k](n))
      : RU[k] && typeof RU[k] === 'object' ? Object.fromEntries(Object.keys(RU[k]).map((j) => [j, X.t(RU[k][j], EN[k][j])]))
        : X.t(RU[k], EN[k])),
  });
  function plural(n, one, few, many) {
    const a = Math.abs(n) % 100, b = a % 10;
    return a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many;
  }

  /* ── 1. Настройки: localStorage darhanio.calendar — view ('week' | 'month' | 'year'), wk (номера недель), first (1 —
     понедельник, 0 — воскресенье; по умолчанию — по языку), fs (px цифр в виде «месяц»), font (id из X.fonts()). ── */
  const SET_KEY = 'darhanio.calendar';
  const VIEWS = ['week', 'month', 'year'];
  const SIZES = [13, 15, 17, 19, 22, 26];
  const DEF = { view: 'month', wk: false, first: X.ru() ? 1 : 0, fs: 17, font: 'system' };
  const readJson = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch { return d; } };
  const clean = (v) => {
    const s = { ...DEF, ...(v && typeof v === 'object' ? v : {}) };
    if (!VIEWS.includes(s.view)) s.view = DEF.view;
    if (s.first !== 0 && s.first !== 1) s.first = DEF.first;
    if (!SIZES.includes(s.fs)) s.fs = DEF.fs;
    s.wk = !!s.wk;
    return s;
  };
  let set = clean(readJson(SET_KEY, {}));
  const putSet = (v) => { set = clean({ ...set, ...v }); try { localStorage.setItem(SET_KEY, JSON.stringify(set)); } catch {} look(); draw(); };

  // ── 2. Даты: только локальные сутки (полночь), без часовых поясов в расчётах. ──
  const day0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const same = (a, b) => !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const daysBetween = (a, b) => Math.round((day0(b) - day0(a)) / 864e5);
  const weekStart = (d) => addDays(d, -((d.getDay() - set.first + 7) % 7));
  function isoWeek(d) { // ISO 8601: неделя с понедельника, первая — с первым четвергом года
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const wd = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - wd);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t - y0) / 864e5 + 1) / 7);
  }
  const thu = (ws) => addDays(ws, (4 - ws.getDay() + 7) % 7); // четверг строки недели — по нему её ISO-номер
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  // Форматы дат — на языке момента: сменился язык claude.ai — собираются заново (r21-yazyk).
  const fmts = (loc) => ({
    month: new Intl.DateTimeFormat(loc, { month: 'long' }),
    monthShort: new Intl.DateTimeFormat(loc, { month: 'short' }),
    wd: new Intl.DateTimeFormat(loc, { weekday: 'short' }),
    dayLong: new Intl.DateTimeFormat(loc, { weekday: 'short', day: 'numeric', month: 'long' }),
    full: new Intl.DateTimeFormat(loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    dm: new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short' }),
    time: new Intl.DateTimeFormat(loc, { hour: '2-digit', minute: '2-digit' }),
  });
  let fLoc = '', fNow = null;
  const F = new Proxy({}, { get: (o, k) => { if (fLoc !== LOC()) { fLoc = LOC(); fNow = fmts(fLoc); } return fNow[k]; } });
  const monthName = (d) => cap(F.month.format(d));
  const wdNames = () => Array.from({ length: 7 }, (_, i) => F.wd.format(new Date(2024, 0, 7 + ((set.first + i) % 7))).replace(/\.$/, '')); // 7.01.2024 — воскресенье
  const isWeekend = (d) => d.getDay() === 0 || d.getDay() === 6;

  // ── 3. Окно ──
  let win = null, wac = null, root = null, headLbl = null, grid = null, foot = null;
  let cur = day0(new Date()); // что показываем: в «месяц» — любой день этого месяца, в «неделя» — день недели, в «год» — год
  let sel = null; // выбранный день (щелчком)
  let today = day0(new Date());
  const el = (tag, cls, attrs = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  function look() {
    if (!root) return;
    const f = X.fonts().find((x) => x.id === set.font) || X.fonts()[0];
    if (set.font === 'source') X.fontLoad();
    root.style.setProperty('--cal-fs', `${set.fs}px`);
    root.style.setProperty('--cal-font', f.css);
    root.dataset.view = set.view;
    root.toggleAttribute('data-wk', set.wk);
  }
  /* Окно и панель над полем ввода. Одно и то же содержимое (build): в окне переключатель вида — в шапке вместо имени, в
     панели над полем — первым в строке, там же «…» и ×. Календарь живёт в одном месте: открыли окно — панель закрылась,
     и наоборот. */
  let dockApi = null, seg = null;
  function segEl(sig) {
    const s = el('div', 'eo-cal-seg', { role: 'radiogroup', 'aria-label': T.view });
    for (const v of VIEWS) {
      const b = el('button', 'eo-cal-segb', { type: 'button', role: 'radio', 'data-v': v, title: T[v], 'aria-label': T[v] });
      b.textContent = T.short[v];
      b.addEventListener('pointerdown', (e) => e.preventDefault(), { signal: sig });
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (set.view !== v) { if (v === 'week' && set.view === 'month') zoom(-1); else putSet({ view: v }); } }, { signal: sig });
      s.append(b);
    }
    return s;
  }
  function build(host, sig, mode) {
    set = clean(readJson(SET_KEY, {})); // пока окно было закрыто, выбор мог измениться в другой вкладке
    root = el('div', 'eo-cal', { tabindex: '0', role: 'application', 'aria-label': T.title });
    if (mode === 'dock') root.dataset.dock = '';
    const bar = el('div', 'eo-cal-bar');
    const nav = (cls, icon, label, d) => {
      const b = el('button', `eo-cal-ib ${cls}`, { type: 'button', title: label, 'aria-label': label });
      b.append(X.icon(icon, 16));
      b.addEventListener('pointerdown', (e) => e.preventDefault(), { signal: sig }); // фокус остаётся на календаре
      b.addEventListener('click', (e) => { e.preventDefault(); step(d); }, { signal: sig });
      return b;
    };
    headLbl = el('button', 'eo-cal-lbl', { type: 'button' });
    headLbl.addEventListener('pointerdown', (e) => e.preventDefault(), { signal: sig });
    headLbl.addEventListener('click', (e) => { e.preventDefault(); zoom(1); }, { signal: sig }); // как ↑: крупнее вид
    const todayB = el('button', 'eo-cal-today', { type: 'button', title: T.todayK, 'aria-label': T.today });
    todayB.textContent = T.today;
    todayB.addEventListener('pointerdown', (e) => e.preventDefault(), { signal: sig });
    todayB.addEventListener('click', (e) => { e.preventDefault(); goToday(); }, { signal: sig });
    seg = segEl(sig);
    if (mode === 'dock') bar.append(seg);
    bar.append(nav('eo-cal-prev', 'left', T.prev, -1), headLbl, todayB, nav('eo-cal-next', 'right', T.next, 1));
    if (mode === 'dock') {
      const more = el('button', 'eo-cal-ib', { type: 'button', title: T.menu, 'aria-label': T.menu, 'aria-haspopup': 'menu' });
      more.append(X.icon('more', 16));
      more.addEventListener('pointerdown', (e) => e.preventDefault(), { signal: sig });
      // «…» не берёт фокус щелчком (pointerdown выше) — фокус на неё до меню: Esc и выбор вернут его на «…» (как в заметках)
      more.addEventListener('click', (e) => { e.preventDefault(); more.focus({ preventScroll: true }); const r = more.getBoundingClientRect(); menu(r.left, r.bottom + 4); }, { signal: sig });
      const x = el('button', 'eo-cal-ib', { type: 'button', title: T.closeK, 'aria-label': T.close });
      x.append(X.icon('close', 15));
      x.addEventListener('click', (e) => { e.preventDefault(); dockApi?.close(); }, { signal: sig });
      bar.append(more, x);
      root.addEventListener('contextmenu', (e) => { if (e.shiftKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); menu(e.clientX, e.clientY); }, { signal: sig });
    }
    grid = el('div', 'eo-cal-grid', { role: 'grid', 'aria-label': T.grid });
    foot = el('div', 'eo-cal-foot', { 'aria-live': 'off' });
    foot.title = T.copy;
    foot.addEventListener('click', copyDate, { signal: sig });
    root.append(bar, grid, foot);
    host.append(root);
    look();
    draw();
    root.addEventListener('keydown', onKey, { signal: sig });
    root.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) < 4 && Math.abs(e.deltaX) < 4) return;
      if (set.view === 'year' && e.target.closest('.eo-cal-year') && Math.abs(e.deltaY) > Math.abs(e.deltaX)) return; // год прокручивается сам
      e.preventDefault();
      const now = performance.now();
      if (now - lastWheel < 180) return; // трекпад шлёт десятки событий — один шаг на жест
      lastWheel = now;
      step((Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) > 0 ? 1 : -1);
    }, { passive: false, signal: sig });
    grid.addEventListener('click', (e) => {
      const c = e.target.closest('[data-d], [data-m]');
      if (!c) return;
      if (c.dataset.m) { cur = new Date(+c.dataset.y, +c.dataset.m, 1); putSet({ view: 'month' }); return; } // месяц в виде «год»
      const [y, m, d] = c.dataset.d.split('-').map(Number);
      sel = same(sel, new Date(y, m, d)) ? null : new Date(y, m, d);
      if (sel && set.view === 'month' && sel.getMonth() !== cur.getMonth()) cur = sel; // день соседнего месяца — туда
      draw();
    }, { signal: sig });
    addEventListener('storage', (e) => { if (e.key === SET_KEY || e.key === null) { set = clean(readJson(SET_KEY, {})); look(); draw(); } }, { signal: sig });
    // Сменился язык claude.ai: подписи уже перевёл kit/text.js; месяцы, дни недели и низ — заново, вид (Нед/Мес/Год —
    // у «Год» две пары: «Y» и «Year») — своими словами.
    const offLang = X.onLang?.(() => {
      for (const b of seg?.children || []) { const v = b.dataset.v; if (!v) continue; b.textContent = T.short[v]; b.title = T[v]; b.setAttribute('aria-label', T[v]); }
      draw();
    });
    if (offLang) sig.addEventListener('abort', offLang);
    // Время внизу — по смене минуты; полночь — «сегодня» переезжает само.
    let minute = -1;
    const tick = setInterval(() => {
      const n = new Date();
      if (n.getMinutes() !== minute) { minute = n.getMinutes(); const t = day0(n); if (!same(t, today)) { today = t; draw(); } else drawFoot(); }
    }, 5e3);
    sig.addEventListener('abort', () => clearInterval(tick));
  }
  function open(opts = {}) {
    if (win) { win.raise(); root?.focus({ preventScroll: true }); return; }
    if (dockApi) X.undock(ID);
    X.style('ext/calendar.css');
    wac = new AbortController();
    const sig = AbortSignal.any([X.signal, wac.signal]);
    win = X.float({
      id: ID, title: T.title, lim: { w: 200, h: 200 },
      rect: { l: innerWidth - 256 - 24, t: Math.max(56, innerHeight - 270 - 96), w: 256, h: 262 },
      onClose: () => { wac?.abort(); win = null; root = null; },
      onMenu: (e) => menu(e.clientX, e.clientY),
      buttons: [{ id: 'cal-menu', icon: 'more', label: T.menu, menu: true, fn: (b) => { b.focus({ preventScroll: true }); const r = b.getBoundingClientRect(); menu(r.left, r.bottom + 4); } }],
    });
    build(win.body, sig, 'win');
    if (win.nameEl) { win.nameEl.replaceChildren(seg); win.nameEl.classList.add('eo-cal-head'); }
    // Клавиши окна — только окну (кроме Esc — им закрываем окно, общий обработчик content.js).
    win.box.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); }, { signal: sig });
    // Фокус в календарь, как при открытии кнопкой. Подняли сами после F5 (opts.restore) — только если фокус ничей (body):
    // человек мог начать печатать в чат — тогда фокус не забираем (как ext/calc.js).
    setTimeout(() => {
      const a = document.activeElement;
      if (!opts.restore || !a || a === document.body || a === document.documentElement) root?.focus({ preventScroll: true });
    }, 30);
  }
  function dock(host, api) {
    if (win) win.close();
    X.style('ext/calendar.css');
    wac = new AbortController();
    dockApi = api;
    const ac = wac;
    build(host, AbortSignal.any([X.signal, wac.signal, api.signal]), 'dock');
    return { close: () => { ac.abort(); if (wac === ac) { root = null; dockApi = null; } } };
  }
  let lastWheel = 0;

  // ── 4. Листание и вид ──
  function step(d) {
    if (set.view === 'month') cur = new Date(cur.getFullYear(), cur.getMonth() + d, 1);
    else if (set.view === 'week') cur = addDays(cur, 7 * d);
    else cur = new Date(cur.getFullYear() + d, cur.getMonth(), 1);
    draw();
  }
  function goToday() { today = day0(new Date()); cur = today; sel = null; draw(); }
  function zoom(d) { // +1 — крупнее (неделя → месяц → год), −1 — мельче
    const i = VIEWS.indexOf(set.view) + d;
    if (i < 0 || i >= VIEWS.length) return;
    // В неделю — неделя выбранного дня, сегодняшняя (если месяц этот) или первая неделя месяца.
    if (VIEWS[i] === 'week' && set.view === 'month') {
      const inMonth = (d) => d && d.getFullYear() === cur.getFullYear() && d.getMonth() === cur.getMonth();
      cur = inMonth(sel) ? sel : inMonth(today) ? today : new Date(cur.getFullYear(), cur.getMonth(), 1);
    }
    putSet({ view: VIEWS[i] });
  }
  function onKey(e) {
    if (e.metaKey && e.key.toLowerCase() === 'c' && !getSelection()?.toString()) { e.preventDefault(); copyDate(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'PageUp') step(-1);
    else if (k === 'ArrowRight' || k === 'PageDown') step(1);
    else if (k === 'ArrowUp') zoom(1);
    else if (k === 'ArrowDown') zoom(-1);
    else if (k === 'Home' || k.toLowerCase() === 't' || k.toLowerCase() === 'е') goToday();
    else return;
    e.preventDefault();
  }

  // ── 5. Отрисовка: целиком заново (сетка — до 49 ячеек, год — 12 маленьких месяцев; дешевле, чем следить за изменениями). ──
  const key = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  function dayCell(d, cls, inMonth = true) {
    const c = el('div', `eo-cal-d ${cls || ''}`, { role: 'gridcell', 'data-d': key(d), title: F.full.format(d) });
    c.textContent = String(d.getDate());
    if (!inMonth) c.dataset.out = '';
    if (isWeekend(d)) c.dataset.we = '';
    if (same(d, today)) { c.dataset.today = ''; c.setAttribute('aria-current', 'date'); }
    if (same(d, sel)) { c.dataset.sel = ''; c.setAttribute('aria-selected', 'true'); }
    return c;
  }
  function wdRow() {
    const r = el('div', 'eo-cal-wds', { role: 'row' });
    if (set.wk) r.append(el('div', 'eo-cal-wkh'));
    wdNames().forEach((n, i) => { const c = el('div', 'eo-cal-wd', { role: 'columnheader' }); c.textContent = n; if ((set.first + i) % 7 === 0 || (set.first + i) % 7 === 6) c.dataset.we = ''; r.append(c); });
    return r;
  }
  function draw() {
    if (!root) return;
    grid.replaceChildren();
    root.dataset.view = set.view;
    seg?.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.v === set.view)));
    if (set.view === 'month') {
      headLbl.textContent = `${monthName(cur)} ${cur.getFullYear()}`;
      const first = new Date(cur.getFullYear(), cur.getMonth(), 1);
      const start = weekStart(first);
      const last = new Date(cur.getFullYear(), cur.getMonth() + 1, 0);
      const weeks = Math.ceil((daysBetween(start, last) + 1) / 7); // 4–6 строк: лишних пустых строк нет
      grid.style.setProperty('--cal-rows', String(weeks));
      grid.append(wdRow());
      for (let w = 0; w < weeks; w++) {
        const r = el('div', 'eo-cal-row', { role: 'row' });
        const ws = addDays(start, w * 7);
        if (set.wk) { const wn = isoWeek(thu(ws)); const n = el('div', 'eo-cal-wk', { title: T.weekN(wn) }); n.textContent = String(wn); r.append(n); }
        for (let i = 0; i < 7; i++) { const d = addDays(ws, i); r.append(dayCell(d, '', d.getMonth() === cur.getMonth())); }
        grid.append(r);
      }
    } else if (set.view === 'week') {
      const ws = weekStart(cur), we = addDays(ws, 6);
      const lbl = ws.getMonth() === we.getMonth() ? `${ws.getDate()}–${we.getDate()} ${F.monthShort.format(we).replace(/\.$/, '')}` : `${F.dm.format(ws).replace(/\.$/, '')} – ${F.dm.format(we).replace(/\.$/, '')}`;
      headLbl.textContent = `${lbl} ${we.getFullYear()}`;
      const r = el('div', 'eo-cal-week', { role: 'row' });
      const names = wdNames();
      for (let i = 0; i < 7; i++) {
        const d = addDays(ws, i);
        const c = dayCell(d, 'eo-cal-wday');
        const n = el('span', 'eo-cal-wdn');
        n.textContent = names[i];
        c.prepend(n);
        r.append(c);
      }
      grid.append(r);
      const wn = el('div', 'eo-cal-wknote');
      wn.textContent = `${T.weekN(isoWeek(thu(ws)))} · ${monthName(cur)}`;
      grid.append(wn);
    } else {
      headLbl.textContent = String(cur.getFullYear());
      const y = cur.getFullYear();
      const wrap = el('div', 'eo-cal-year');
      for (let m = 0; m < 12; m++) {
        const box = el('button', 'eo-cal-mini', { type: 'button', 'data-m': String(m), 'data-y': String(y), title: `${monthName(new Date(y, m, 1))} ${y}` });
        if (y === today.getFullYear() && m === today.getMonth()) box.dataset.now = '';
        const h = el('span', 'eo-cal-mini-h');
        h.textContent = monthName(new Date(y, m, 1));
        const g = el('span', 'eo-cal-mini-g');
        const first = new Date(y, m, 1);
        const pad = (first.getDay() - set.first + 7) % 7;
        for (let i = 0; i < pad; i++) g.append(el('span'));
        const n = new Date(y, m + 1, 0).getDate();
        for (let d = 1; d <= n; d++) {
          const s = el('span');
          s.textContent = String(d);
          const dd = new Date(y, m, d);
          if (same(dd, today)) s.dataset.today = '';
          else if (isWeekend(dd)) s.dataset.we = '';
          g.append(s);
        }
        box.append(h, g);
        box.addEventListener('pointerdown', (e) => e.preventDefault());
        wrap.append(box);
      }
      grid.append(wrap);
      // Год не влез в окно — прокрутка; текущий (или открытый) месяц — сразу на виду.
      const m0 = wrap.querySelector(`.eo-cal-mini[data-m="${cur.getMonth()}"]`);
      if (m0) {
        const d = m0.getBoundingClientRect().bottom - wrap.getBoundingClientRect().bottom;
        if (d > 0) wrap.scrollTop += d + 4;
      }
    }
    drawFoot();
  }
  // Низ: сегодня —
  // «13:50 · вт, 8 декабря»; выбран другой день — «пт, 25 декабря · через 17 дней». Щелчок — копировать дату.
  function drawFoot() {
    if (!foot) return;
    const d = sel || today;
    const n = daysBetween(today, d);
    const t = n === 0 ? `${F.time.format(new Date())} · ${F.dayLong.format(d)}`
      : `${F.dayLong.format(d)} · ${n === 1 ? T.tomorrow : n === -1 ? T.yesterday : n > 0 ? T.in(n) : T.ago(-n)}`;
    if (foot.textContent !== t) foot.textContent = t;
  }

  // ── 6. Меню: правая кнопка и «…» в шапке окна — вид, номера недель, первый день, размер, шрифт; сегодня, копировать. ──
  function copyDate() {
    const t = F.full.format(sel || today);
    X.copyText(t, `${T.copied}: ${t}`, 1400);
  }
  function menu(x, y) {
    const fonts = X.fonts();
    X.fontLoad();
    const vn = { week: T.week, month: T.month, year: T.year };
    X.menu(x, y, [
      { id: 'cal-view', icon: 'calendar', label: T.view, value: () => vn[set.view], items: VIEWS.map((v) => ({ label: vn[v], on: () => set.view === v, pick: () => putSet({ view: v }) })) },
      { label: T.wk, icon: 'hash', checked: set.wk, fn: () => putSet({ wk: !set.wk }) },
      { id: 'cal-first', icon: 'sliders', label: T.first, value: () => (set.first ? T.mon : T.sun), items: [1, 0].map((f) => ({ label: f ? T.mon : T.sun, on: () => set.first === f, pick: () => putSet({ first: f }) })) },
      { id: 'cal-fs', icon: 'sizeA', label: T.fs, value: () => `${set.fs}`, items: SIZES.map((n) => ({ label: `${n}`, on: () => set.fs === n, pick: () => putSet({ fs: n }) })) },
      { id: 'cal-font', icon: 'fontA', label: T.font, value: () => (fonts.find((f) => f.id === set.font) || fonts[0]).name,
        items: fonts.map((f) => ({ label: f.name, font: f.css, on: () => set.font === f.id, pick: () => putSet({ font: f.id }) })) },
      { sep: true },
      { label: T.today, icon: 'today', fn: goToday },
      { label: T.copy, icon: 'copy', fn: copyDate },
      ...(X.pinItem ? [{ sep: true }, X.pinItem(ID)] : []),
    ], win?.box || root);
  }

  X.register(ID, { open, dock, close: () => win?.close(), test: { isoWeek, weekStart: (d) => weekStart(d), set: () => ({ ...set }) } });
})();
