// kit/cols.js — колонки ленты: wideTiles и promptAlign.
// Пила (tools/pila) из content.js: «42. HTML-файлы — просмотр рядом с чатом».
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/03-cols.css.
// Опоры: D.SEL, D.feedFresh, D.feedN, D.feedRows, D.html, D.signal, feat/dock.js (D.dock.onCode).
// Зовут: feat/fullview.js ×1.
// Отдаёт D.cols: wideTiles, promptAlign.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - картинки ответа Claude и ряд превью HTML шире колонки текста — до правого края ленты: плитка прежняя, колонок больше; одна картинка и вложения человека — как
//     были.
//   - поле ввода под лентой — по краям колонки сообщений;
//     разница меньше пикселя — ничего не трогаем.
//   - проход — только когда есть что пересчитать (ускорение 09.12): обход всей ленты стоил 0,19 мс на кадр.
// Камни:
//   - колонка — полоса .mx-auto самих широких рядов, не первая .mx-auto ленты: ею может оказаться центрированный
//     элемент внутри сообщения.
//   - сначала все чтения геометрии, потом все записи: чтение после записи раскладывало страницу на каждый ряд.
//   - promptAlign выключен при eo-dock, eo-tall, eo-pmin, eo-hv-side и во «Весь экран» (поле скрыто) — там поле живёт по
//     своим правилам; в «строке» (eo-row) правый край поля — кольцо строки модели (r24-pole-kraya).
//   - рамку системных плашек над полем (eo-pa-n, --eo-pa-fx/-fw) меряем всегда, когда видна лента: при правой
//     панели поле в ней, а плашки — внизу колонки чата, по её тексту.
//     Края поля и плашек — одна функция kraya: поле под лентой в колонке текста уже 200 px не ровняем — плашки по нему.
// Образец вызова:
//   D.cols.wideTiles();   // шаг кадра (core/loop.js): ряды картинок шире колонки, переменная --eo-wide
//   D.cols.promptAlign(); // шаг кадра: рамка поля по краям колонки — переменные CSS 3б
// Проверка: tools/test/zones/lenta/, tools/test/zones/pole/; подробно — docs/resheniya/lenta.md,
//   docs/resheniya/pole.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal, feedFresh } = D;

  /* ряд
     картинок в ответе Claude (родной flex-wrap, плитка — высота 360 px) и ряд превью HTML (раздел 42б) шире колонки
     текста — до правого края ленты, с тем же полем справа, что у колонки. Размер плитки прежний, колонок больше.
     Одна картинка и вложения в сообщении человека — как были. */
  /* WF1 09.12 (Г3, 3.4): проход — только когда есть что пересчитать. Входы шага: строки ленты (тот же массив D.feedRows()
     и тот же D.feedN — ни одна строка не менялась, наши метки data-eo-* в них тоже; догрузка картинки метит строку) и
     ширина колонки — края ленты и полосы .mx-auto (окно, панели, режимы, ширина колонки двигают их). Совпало — пропуск:
     было 0,19 мс на кадр (lenta-1000) на обход всей ленты. Ряды — по строкам: строка не менялась (D.feedFresh) — её ряды
     из памяти. Ряд вне своей строки (flex-wrap выше строки) — обход всей ленты, как было. Геометрия — сначала все чтения,
     потом все записи: чтение после записи заставляло Chrome раскладывать страницу заново на каждый ряд. */
  const wideRowMemo = new WeakMap(); // строка ленты → { n, ws — ряды плиток и превью HTML в ней, out — ряд вышел за строку }
  const wideOn = new Set(); // где стоит data-eo-wide
  let wideLast = { rows: null, n: -1, key: '', reg: null, set: null, lanes: [] };
  /* Ширина колонки: края ленты и полос .mx-auto самих широких рядов (по ним и считается --eo-wide). Только при рядах —
     иначе не нужна. Не первая .mx-auto ленты (ревью WF1): ею может оказаться центрированный элемент внутри сообщения, и
     при симметричном сужении колонки (центр на месте) ключ не менялся бы, а --eo-wide оставался старым. */
  const wideKey = (R, lanes) => [R.left, R.right, ...lanes.flatMap((l) => { const r = l.getBoundingClientRect(); return [r.left, r.right]; })].join();
  function wideScanRow(row) {
    const ws = [];
    let out = false;
    for (const m of row.querySelectorAll('[data-cds="CardMedia"]')) {
      if (m.closest('[data-cds="UserMessage"]')) continue;
      const w = m.closest('.flex-wrap');
      if (!w) continue;
      if (!row.contains(w)) { out = true; continue; }
      if (!ws.includes(w) && w.querySelectorAll('[data-cds="CardMedia"]').length >= 2) ws.push(w);
    }
    for (const h of row.querySelectorAll('.eo-hvp-row')) ws.push(h);
    return { n: D.feedN, ws, out };
  }
  function wideSetFull(reg) {
    const set = new Set();
    for (const m of reg.querySelectorAll('[data-cds="CardMedia"]')) {
      if (m.closest('[data-cds="UserMessage"]')) continue;
      const w = m.closest('.flex-wrap');
      if (w && reg.contains(w) && !set.has(w) && w.querySelectorAll('[data-cds="CardMedia"]').length >= 2) set.add(w);
    }
    for (const h of reg.querySelectorAll('.eo-hvp-row')) set.add(h);
    return set;
  }
  function wideTiles() {
    const reg = document.querySelector('[data-perf-region="transcript"]');
    const rows = D.feedRows();
    const same = rows === wideLast.rows && D.feedN === wideLast.n && reg === wideLast.reg;
    if (same && !wideLast.set?.size) return; // лента та же, широких рядов нет — геометрия не нужна
    const R = reg?.getBoundingClientRect();
    if (same && wideKey(R, wideLast.lanes) === wideLast.key) return;
    let set = new Set();
    if (same) set = wideLast.set; // сменилась только ширина — ряды те же
    else if (reg) {
      let out = false;
      for (const row of rows) {
        if (!reg.contains(row)) continue; // строки других лент (D.feedRows — все ленты страницы)
        let e = wideRowMemo.get(row);
        if (!feedFresh(row, e)) wideRowMemo.set(row, (e = wideScanRow(row)));
        if (e.out) { out = true; break; }
        for (const w of e.ws) set.add(w);
      }
      if (out) set = wideSetFull(reg);
      // вложенный ряд — уже в широком (по предкам, не обход всего набора на каждый ряд)
      for (const w of [...set]) for (let p = w.parentElement; p && p !== reg; p = p.parentElement) if (set.has(p)) { set.delete(w); break; }
    }
    const put = [], lanes = [];
    for (const w of set) {
      let p = w.parentElement;
      while (p && p !== reg && !p.getBoundingClientRect().width) p = p.parentElement; // обёртки display: contents
      const lane = w.closest('.mx-auto');
      if (!p || p === reg || !lane || !reg.contains(lane)) continue;
      const pr = p.getBoundingClientRect().right;
      if (!lanes.includes(lane)) lanes.push(lane);
      put.push([w, `${Math.max(0, Math.floor(R.right - (lane.getBoundingClientRect().right - pr) - pr))}px`]);
    }
    const key = set.size ? wideKey(R, lanes) : '';
    // записи — после всех чтений
    for (const w of wideOn) if (!set.has(w)) { w.removeAttribute('data-eo-wide'); w.style.removeProperty('--eo-wide'); wideOn.delete(w); }
    for (const [w, v] of put) {
      wideOn.add(w);
      if (!w.hasAttribute('data-eo-wide')) w.setAttribute('data-eo-wide', '');
      if (w.style.getPropertyValue('--eo-wide') !== v) w.style.setProperty('--eo-wide', v);
    }
    /* Свои записи (data-eo-wide, --eo-wide в style строки) двинут D.feedN уже после кадра (наблюдатель — микрозадачей):
       следующий проход повторится один раз — без записей, с памятью строк, — дальше пропуск. */
    wideLast = { rows, n: D.feedN, key, reg, set, lanes };
  }
  signal.addEventListener('abort', () => document.querySelectorAll('[data-eo-wide]').forEach((w) => { w.removeAttribute('data-eo-wide'); w.style.removeProperty('--eo-wide'); }));

  /* поле ввода под лентой (не в правой панели; в полном просмотре — «строкой» и раскрытым, r24) —
     рамка поля по краям колонки сообщений: левый край — где начинается текст ответов, правый — где кончается колонка (там же правый край карточек
     в ней). Меряем: колонка — полоса .mx-auto ленты (её поле внутри не считаем), рамка — карточка поля; поле внутри
     .epitaxy-prompt (от его края до рамки) сохраняем. Сдвиг и ширину ставим переменными (CSS 3б), разница меньше
     пикселя — ничего не трогаем. */
  let paKey = '', pnV = ''; // pnV — рамка плашек над полем «fx,fw» (CSS 3б)
  // r-d-input: внутри ответа встречаются свои .mx-auto (например, у картинки). Ищем полосу со строкой
  // сообщения, в ленте без таких строк — первую видимую полосу вне содержимого сообщения.
  function promptLane(reg) {
    const lanes = reg.getElementsByClassName('mx-auto');
    let fallback;
    for (let i = 0, e; (e = lanes[i]); i++) {
      const r = e.getBoundingClientRect();
      if (r.width <= 200 || r.height <= 0 || r.bottom <= 0 || r.top >= innerHeight) continue;
      if (e.matches(SEL.msgRow) || e.querySelector(SEL.msgRow)) return e;
      if (!fallback && !e.closest(SEL.msg)) fallback = e;
    }
    return fallback;
  }
  function promptAlign() {
    const pr = document.querySelector(SEL.prompt);
    const reg = pr?.closest(SEL.chatPanelSel)?.querySelector(SEL.feed); // лента той же колонки, что поле (r-d-input)
    /* r24-pole-kraya: в полном просмотре поле под лентой видно «строкой» (eo-row) и раскрытым (eo-open) —
       та же ось, что у поля внизу; без неё рамка стояла по колонке поля claude.ai, шире текста ленты на её отступ строк
       и полосу прокрутки. Скрыто поле только во «Весь экран» без раскрытия — там не ровняем. */
    const full = html.classList.contains('eo-full'), row = full && html.classList.contains('eo-row') && !html.classList.contains('eo-open') ||
      html.classList.contains('eo-pline-row'); // r24-svertka: свёрнутое поле в строке модели и без полного просмотра
    const base = !!pr && !!reg && D.dock.onCode();
    const on = base && !['eo-dock', 'eo-tall', 'eo-pmin', 'eo-hv-side'].some((c) => html.classList.contains(c)) &&
      (!full || html.classList.contains('eo-row') || html.classList.contains('eo-open'));
    const lane = base && promptLane(reg);
    const ls = lane && getComputedStyle(lane);
    const lr = lane && lane.getBoundingClientRect();
    const L = lane && lr.left + (parseFloat(ls.paddingLeft) || 0) + (parseFloat(ls.borderLeftWidth) || 0);
    const R = lane && lr.right - (parseFloat(ls.paddingRight) || 0) - (parseFloat(ls.borderRightWidth) || 0);
    // Отступ слева — от края содержимого родителя (поле прижато к нему, CSS 3б), тогда место не зависит от центровки.
    // r23-simmetriya: у claude.ai между полем и родителем теперь обёртки display: contents — их рамка 0 (x = 0), отступ
    // считали от края окна: поле снизу уезжало вправо за край (1440: рамка 976…1712). Родитель — первый с рамкой.
    let par = lane && pr.parentElement;
    while (par?.parentElement && getComputedStyle(par).display === 'contents') par = par.parentElement;
    const ps = par && getComputedStyle(par);
    const P = par && par.getBoundingClientRect().left + (parseFloat(ps.paddingLeft) || 0) + (parseFloat(ps.borderLeftWidth) || 0);
    /* п. 2: системные плашки над полем (соседи поля в его колонке,
       CSS 3б) — по краям текста ленты [L, R], и когда само поле не ровняем: при правой панели (eo-dock) поле стоит в
       ней, а плашки остаются внизу колонки чата. (ревью Astra): и в узкой колонке (правая панель, чат уже 320 px,
       текст при 150 % ~194 px) — порог 200 px только у самого поля, у плашек — любая ширина текста.
       kosyaki п. 2 (r42-plashki-rebase, окно 1000, правая открыта, текст 190 px): поле под лентой в узкой колонке родное,
       а плашки шли по тексту — уже поля на 16 и 24 px. Края поля и плашек — одна функция kraya: поле под лентой (c) в
       колонке текста уже 200 px — по краям поля, иначе по тексту [L, R]. */
    const ramka = ([a, b]) => (lane && b > a ? `${Math.round((a - P) * 10) / 10}px,${Math.round((b - a) * 10) / 10}px` : '');
    // Запись плашек — pnSet(…) на каждом выходе, после всех чтений кадра (шапка модуля: сначала чтения, потом записи).
    const card = on && lane && (pr.querySelector(SEL.composerCard) || pr.querySelector(':scope > div > [data-cds-part]') || pr.firstElementChild);
    if (!card) { if (html.classList.contains('eo-pa')) { paOff(); paKey = ''; } return pnSet(ramka(kraya(L, R))); }
    const p = pr.getBoundingClientRect(), cr = card.getBoundingClientRect();
    // «Строка»: справа от рамки — строка модели, правый край поля — её последний значок (кольцо), по чернилам svg.
    // r-d-input: пока значки не отрисованы, край — правая группа строки модели, не вся её ширина.
    const ink = row && (Math.max(0, ...[...pr.querySelectorAll(SEL.chinInk)].map((s) => s.getBoundingClientRect().right)) ||
      pr.querySelector(SEL.chinTrail)?.getBoundingClientRect().right || 0);
    const c = { left: cr.left, right: Math.max(cr.right, ink), width: cr.width };
    if (!(c.width > 100)) return pnSet(ramka(kraya(L, R)));
    /* Колонка сузилась ниже 200 px при выровненном поле (r43 pravaya-pereh: правая открыта, окно 1440 → 1000): рамка
       поля оставалась прежней, 340…951 при тексте 340…530. Поле — родное, его края перечитываем (раз на переход). */
    if (R - L < 200 && html.classList.contains('eo-pa')) { paOff(); paKey = ''; return promptAlign(); }
    const [eL, eR] = kraya(L, R, c), n = ramka([eL, eR]);
    // R - L < 200 — в ключе: на субпиксельном переходе через 200 края в целых те же, а рамка kraya другая (поле ↔ текст).
    const key = [L, R, p.left, p.width, c.left, c.right].map((x) => Math.round(x)).join() + (R - L < 200 ? ',u' : '');
    if (key === paKey) return pnSet(n);
    // Нужная рамка [eL, eR]: поле .epitaxy-prompt — на столько же шире рамки, сколько сейчас.
    const inL = c.left - p.left, inR = p.right - c.right;
    if (Math.abs(c.left - eL) < 1 && Math.abs(c.right - eR) < 1) { paKey = key; return pnSet(n); }
    const x = Math.round((eL - inL - P) * 10) / 10;
    const w = Math.round((eR - eL + inL + inR) * 10) / 10;
    html.style.setProperty('--eo-pa-x', `${x}px`);
    html.style.setProperty('--eo-pa-w', `${w}px`);
    html.classList.add('eo-pa');
    paKey = '';
    pnSet(n);
  }
  // Края рамки поля и плашек над ним: текст ленты [L, R]; поле под лентой c в колонке текста уже 200 px не ровняем — края поля.
  function kraya(L, R, c) { return c && R - L < 200 ? [c.left, c.right] : [L, R]; }
  // Рамка плашек над полем n = «fx,fw» (CSS 3б); '' — снять.
  function pnSet(n) {
    if (n === pnV) return;
    pnV = n;
    if (!n) { pnOff(); return; }
    const [fx, fw] = n.split(',');
    html.style.setProperty('--eo-pa-fx', fx); html.style.setProperty('--eo-pa-fw', fw); html.classList.add('eo-pa-n');
  }
  function paOff() { html.classList.remove('eo-pa'); html.style.removeProperty('--eo-pa-x'); html.style.removeProperty('--eo-pa-w'); }
  function pnOff() { html.classList.remove('eo-pa-n'); html.style.removeProperty('--eo-pa-fx'); html.style.removeProperty('--eo-pa-fw'); }
  signal.addEventListener('abort', () => { paOff(); pnOff(); });
  D.cols = {
    wideTiles, promptAlign,
  };
})();
