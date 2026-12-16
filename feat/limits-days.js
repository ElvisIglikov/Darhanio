// feat/limits-days.js — под надписью «N% week»: семь чёрточек дней недели, полоса 5-часового лимита и маскот на ней.
//
// Разделы: 13. Дни недели под «6% week».
// Стили: css/09-limits.css.
// Опоры: D.SEL, D.html, D.signal, feat/limits.js (D.limits.wmAll, D.limits.week), feat/html-panel.js (D.hv.HIDE_SB),
//   feat/dock.js (D.dock.ctx2d).
// Зовут: feat/watchdog.js ×2, feat/limits-sys.js ×1, feat/limits-pop.js ×1, feat/clawd-work.js ×1, feat/uizoom.js ×1,
//   core/loop-2.js ×1.
// Отдаёт D.limits: DAY, mascotCalm, ancestorShiftX, weekDays, wmCentr, WM_CENTR_DOPUSK.
// Пишет в чужое: D.dock.ctx2d.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - распил-2 (10.12): отдельный файл — всё, что рисуется под и над надписью и ставит её по центру шапки
//     (weekDaysFor, сдвиги wmSh); число и текст надписи — feat/limits.js, окошко — feat/limits-pop.js. Жалоба «надпись
//     прыгает / съехала / чёрточки не там / маскот» — сюда. Перенос строк 287–563 прежнего limits.js без правок, кроме
//     week → D.limits.week (изменяемое значение feat/limits.js) и разбора «Сброс: …» (nextReset — в feat/limits.js).
//   - маскот на полосе 5-часового лимита идёт по времени окна, печатает при работе, спит, когда всё стоит.
//   - DAY и mascotCalm отданы в D.limits: доля суток в плитке «Сброс» (feat/limits-pop.js) и неподвижный Clawd при
//     «уменьшить движение» (feat/limits-sys.js) считаются так же, как здесь.
// Камни:
//   - бегущая сессия — `[data-state="running"]` на строке левого меню (e648dce): у Desktop был .status-dot.
//   - сдвиги надписи — на самой надписи и в памяти wmSh, не на <html> (WF2 09.12, Г5а): переменная на <html> — пересчёт
//     стилей всего документа; сдвиг ставится тем же шагом, что чёрточки, — иначе «2–3 кадра у кнопки».
//   - при 200 % масштаба полосы не сыплются — проверять на крупном масштабе.
// Проверка: tools/test/zones/limity/ (снимки шапки с надписью), зона shapka.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  const { wmAll } = D.limits; // feat/limits.js

  /* ───────────── 13. Дни недели под «6% week» ─────────────
     7 чёрточек шириной с надпись: прошедшие дни светлые, будущие тусклые, сегодняшний заполнен на долю дня.
     Неделя кончается в момент сброса — его берём из подписи кольца внизу («… Сброс: вс 15:00»), поэтому
     «день» здесь — сутки от времени сброса (с 15:00 до 15:00), а не от полуночи. Надпись с чёрточками —
     по центру рамки переключателя справа. Нажатие на «6% week» — окно «Настройки → Использование»
     (#settings/usage) с раскрытым «На этой неделе», где виден и Fable. */
  const DAY = 864e5;
  const WM_GAP = 12; // px от надписи до кнопки панели и до переключателя — меньше не бывает
  // Надписей бывает две: в шапке открытой левой панели (.df-titlebar) и в «подглядывании» — шапке, которая
  // выезжает при наведении на скрытую панель (.df-peek-wordmark). У каждой свой сдвиг: --eo-wm-x/y и --eo-wm-px/py
  /* WF2 09.12 (Г5а): сдвиги — в памяти (wmSh) и на самой надписи, а не на <html>. Перемена переменной на <html> —
     пересчёт стилей всего документа: 10 раз за загрузку lenta-4000 (533 мс), платил weekDaysFor своим же чтением
     после записи. Память — по виду надписи K: '' шапка, p «подглядывание», o своя, s шторка; новой надписи
     wmShPut ставит сдвиг её вида в том же шаге, что вставляет чёрточки (.eo-days, по ним CSS 9 включает сдвиг), —
     иначе вернулись бы «2–3 кадра у кнопки». «Подглядыванию» — ещё и сдвиг шапки
     (--eo-wm-x/y): CSS 9 берёт его, пока своего нет. */
  const wmSh = { '': {}, p: {}, o: {}, s: {} }; // K → { x, y }: строки вида '12.5px'; нет — сдвига не было
  const wmKind = new WeakMap(); // надпись → её вид K (ставит weekDaysFor): wmShSet находит «подглядывания» без поисков
  function wmShPut(wm, K) {
    const put = (v, x) => { if (wm.style.getPropertyValue(v) !== (x || '')) { if (x) wm.style.setProperty(v, x); else wm.style.removeProperty(v); } };
    put(`--eo-wm-${K}x`, wmSh[K].x);
    put(`--eo-wm-${K}y`, wmSh[K].y);
    if (K === 'p') { put('--eo-wm-x', wmSh[''].x); put('--eo-wm-y', wmSh[''].y); }
  }
  // Сдвиг вида K сменился — на надпись; у шапки ('') — и на стоящие «подглядывания»: пока своего сдвига у них нет, CSS 9
  // берёт сдвиг шапки, а их собственный weekDaysFor мог уже пройти в этом кадре (раньше переменная на <html> доходила до
  // всех надписей сразу).
  function wmShSet(wm, K) {
    wmShPut(wm, K);
    if (K === '') for (const w of wmAll()) if (w !== wm && wmKind.get(w) === 'p') wmShPut(w, 'p');
  }
  // Сумма горизонтальных сдвигов (transform и translate) у предков элемента — анимации появления панелей claude.ai.
  function ancestorShiftX(el) {
    let tx = 0;
    for (let e = el.parentElement; e && e !== html; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.transform !== 'none') { try { tx += new DOMMatrixReadOnly(cs.transform).e; } catch {} }
      if (cs.translate !== 'none') tx += parseFloat(cs.translate) || 0;
    }
    return Math.abs(tx) < 0.05 ? 0 : tx;
  }
  /* Маскот на полосе 5-часового лимита: маленький человечек стоит над полосой там,
     какая доля 5-часового окна прошла (сравнить с заливкой — сколько потрачено); печатает за ноутбуком, пока идёт
     работа (ответ в открытом чате, кнопка стопа, бегущая сессия в левом меню); 20 с без работы подряд — спит;
     сдвинулся на 2+ px — идёт. Свой рисунок пиксельной сеткой 12×11, без картинок. Узел — ребёнок .eo-five и уходит
     вместе с полосой; дальше меняются только data-state и --t. Терминалы на маке браузер не видит — только сессии
     левого меню. Отладка: localStorage['darhanio.mascot'] = 'walk' | 'type' | 'sleep' навязывает состояние. */
  const MASCOT_W = 12;
  const MASCOT_H = 11;
  const MASCOT_SVG = '<svg width="12" height="11" viewBox="0 0 12 11" shape-rendering="crispEdges">'
    + '<g class="m-walk"><rect class="m-b" x="3" y="3" width="6" height="5"/><rect class="m-b" x="2" y="5" width="1" height="2"/><rect class="m-b" x="9" y="5" width="1" height="2"/><rect class="m-e" x="4" y="4" width="1" height="2"/><rect class="m-e" x="7" y="4" width="1" height="2"/>'
    + '<g class="m-fa"><rect class="m-b" x="4" y="8" width="1" height="3"/><rect class="m-b" x="7" y="8" width="1" height="2"/></g>'
    + '<g class="m-fb"><rect class="m-b" x="4" y="8" width="1" height="2"/><rect class="m-b" x="7" y="8" width="1" height="3"/></g></g>'
    + '<g class="m-type"><rect class="m-b" x="1" y="4" width="6" height="5"/><rect class="m-e" x="3" y="5" width="1" height="2"/><rect class="m-e" x="5" y="5" width="1" height="2"/><rect class="m-b" x="2" y="9" width="1" height="2"/><rect class="m-b" x="5" y="9" width="1" height="2"/><rect class="m-l" x="7" y="8" width="5" height="1"/><rect class="m-l" x="11" y="3" width="1" height="5"/>'
    + '<g class="m-fa"><rect class="m-b" x="7" y="6" width="2" height="1"/></g>'
    + '<g class="m-fb"><rect class="m-b" x="7" y="7" width="2" height="1"/></g></g>'
    + '<g class="m-sleep"><rect class="m-b" x="2" y="9" width="1" height="2"/><rect class="m-b" x="5" y="9" width="1" height="2"/><rect class="m-l" x="7" y="7" width="5" height="2"/>'
    + '<g class="m-fa"><rect class="m-b" x="1" y="5" width="6" height="4"/><rect class="m-e" x="3" y="7" width="1" height="1"/><rect class="m-e" x="5" y="7" width="1" height="1"/><rect class="m-z" x="8" y="1" width="4" height="1"/><rect class="m-z" x="10" y="2" width="1" height="1"/><rect class="m-z" x="9" y="3" width="1" height="1"/><rect class="m-z" x="8" y="4" width="4" height="1"/></g>'
    + '<g class="m-fb"><rect class="m-b" x="1" y="4" width="6" height="5"/><rect class="m-e" x="3" y="7" width="1" height="1"/><rect class="m-e" x="5" y="7" width="1" height="1"/><rect class="m-z" x="8" y="0" width="4" height="1"/><rect class="m-z" x="10" y="1" width="1" height="1"/><rect class="m-z" x="9" y="2" width="1" height="1"/><rect class="m-z" x="8" y="3" width="4" height="1"/></g></g>'
    + '</svg>';
  const MASCOT_WORK = '[data-is-streaming="true"],[data-testid="code-prompt-stop"],[data-testid="chat-input-stop"]'; // LIVE и STOP из folds.js
  // Бегущая сессия левого меню: в браузере строка — li[data-row-key="code:…"] с data-state="running" (код строки меню
  // claude.ai: data-row-key и data-state на одном li, то же состояние даёт значку aria-label «Running»/«Выполняется» —
  // раздел 26 content.css); «ждёт ответа» — data-state="awaiting", не работа. .status-dot[data-kind] — разметка
  // Desktop.
  const MASCOT_RUN = 'aside.dframe-sidebar [data-row-key^="code:"][data-state="running"]';
  let mascotIdleAt = 1; // с какого момента работы нет; 1 — «давно»: после загрузки без работы сразу спит
  let mascotBase = 'sleep';
  let mascotForced = false;
  let mascotEntered = false; // въезд — раз за страницу: claude.ai пересоздаёт надпись (показ панели, «подглядывание»)
  const mascotWalk = new WeakMap(); // узел → { t — где стоял, until — до какого момента идёт }
  const mascotCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function mascotWorking() {
    if (document.querySelector(MASCOT_WORK)) return true;
    // Сессия ждёт разрешения (жёлтая метка data-eo-attn, раздел 12) — не работа
    return [...document.querySelectorAll(MASCOT_RUN)].some((row) => !row.querySelector('[data-eo-attn]'));
  }
  function mascotSet(el, now) {
    const at = D.limits.week?.fiveAt;
    // Сброс окна неизвестен или уже прошёл — места на полосе нет: маскота убираем, а не ставим в начало.
    if (!(at > now)) { el.remove(); return; }
    const t = Math.max(0, Math.min(1, 1 - (at - now) / (5 * 36e5)));
    const calm = mascotCalm();
    let w = mascotWalk.get(el);
    if (!w) { // первый раз — въезд от левого края до своего места
      w = { t: calm || mascotEntered ? t : 0, until: 0 };
      mascotEntered = true;
      mascotWalk.set(el, w);
      el.style.setProperty('--t', String(w.t));
      void el.offsetWidth;
    }
    if (!calm && Math.abs(t - w.t) * ((el.parentElement?.offsetWidth || 0) - MASCOT_W) >= 2) {
      w.t = t;
      w.until = now + 1100;
      setTimeout(mascotTick, 1150);
    }
    const v = String(Math.round(t * 1000) / 1000);
    if (el.style.getPropertyValue('--t') !== v) el.style.setProperty('--t', v);
    const st = !mascotForced && !calm && now < w.until ? 'walk' : mascotBase;
    if (el.getAttribute('data-state') !== st) el.setAttribute('data-state', st);
  }
  function mascotTick() {
    if (signal.aborted || document.visibilityState !== 'visible') return;
    const els = document.querySelectorAll('.eo-five > .eo-mascot');
    if (!els.length) return;
    const now = Date.now();
    let forced = '';
    try { forced = localStorage.getItem('darhanio.mascot') || ''; } catch {}
    mascotForced = /^(walk|type|sleep)$/.test(forced);
    if (mascotWorking()) mascotIdleAt = 0;
    else if (!mascotIdleAt) mascotIdleAt = now;
    mascotBase = mascotForced ? forced : !mascotIdleAt || now - mascotIdleAt < 20e3 ? 'type' : 'sleep';
    for (const el of els) mascotSet(el, now);
  }
  const mascotTimer = setInterval(mascotTick, 4000);
  signal.addEventListener('abort', () => clearInterval(mascotTimer));
  function weekDays() {
    for (const wm of wmAll()) weekDaysFor(wm);
  }
  function weekDaysFor(wm) {
    // Родной подсказки нет: всё, что в ней было, — в окошке лимитов (раздел 53). Снимаем и оставшуюся от прежней копии.
    if (wm.hasAttribute('title')) wm.removeAttribute('title');
    let box = wm.querySelector(':scope > .eo-days');
    const reset = wm.querySelector('span[data-eo-week]') && D.limits.week?.resetAt ? new Date(D.limits.week.resetAt) : null;
    if (!reset) {
      box?.remove();
      wm.querySelector(':scope > .eo-five')?.remove();
      return;
    }
    if (!box) {
      box = document.createElement('div');
      box.className = 'eo-days';
      box.setAttribute('aria-hidden', 'true');
      box.innerHTML = '<i></i>'.repeat(7);
      wm.append(box);
    }
    // Вид надписи: шапка, «подглядывание», своя, шторка.: на 200 % (окно ≤ 600 px) меню — шторка во весь
    // экран, надпись в её шапке со «×» слева; переключатель справа — не в шапке, а в той же панели (.df-peek-mode-switch).
    const peek = wm.closest('.df-peek-wordmark');
    const sheet = wm.closest('.df-phone-sheet-header');
    const own = !!wm.closest('.eo-wm-own');
    const K = own ? 'o' : sheet ? 's' : peek ? 'p' : '';
    wmKind.set(wm, K);
    // Сдвиг вида этой надписи из памяти — тем же шагом, что чёрточки (см. wmSh); у стоящей — только при перемене.
    wmShPut(wm, K);
    const start = new Date(reset);
    start.setDate(start.getDate() - 7);
    const now = Date.now();
    box.querySelectorAll(':scope > i').forEach((d, i) => {
      const f = String(Math.round(Math.max(0, Math.min(1, (now - start - i * DAY) / DAY)) * 1000) / 1000);
      if (d.style.getPropertyValue('--f') !== f) d.style.setProperty('--f', f);
    });
    // Полоса 5-часового лимита над надписью: сплошная, фон бледный, заполнение — как чёрточки.
    let five = wm.querySelector(':scope > .eo-five');
    if (D.limits.week.five == null) five?.remove();
    else {
      if (!five) { five = document.createElement('div'); five.className = 'eo-five'; five.setAttribute('aria-hidden', 'true'); wm.append(five); }
      const man = five.querySelector(':scope > .eo-mascot');
      if (!man && D.limits.week.fiveAt > now) {
        const m = document.createElement('div');
        m.className = 'eo-mascot';
        m.setAttribute('aria-hidden', 'true');
        m.innerHTML = MASCOT_SVG;
        five.append(m);
        mascotTick();
        if (m.isConnected && !m.hasAttribute('data-state')) mascotSet(m, now); // вкладка скрыта — таймер не поставил
      } else if (man) mascotSet(man, now);
      const f = String(Math.round(D.limits.week.five * 10) / 1000);
      if (five.style.getPropertyValue('--f') !== f) five.style.setProperty('--f', f);
    }
    // По горизонтали — по центру между рамкой кнопки слева и рамкой переключателя справа.
    // Шапка открытой панели — .df-titlebar; у claude.ai с рельсом (12.2026) надпись и переключатель — в .df-top-row, а кнопка
    // панели — в соседней .df-titlebar той же aside: без неё сдвигов не было — надпись стояла не по центру.
    // новая шапка claude.ai (флаг navHeader) — `header[data-sidebar-top-bar]` без классов: кнопка панели,
    // надпись и переключатель в одном ряду. Шапку берёт D.SEL.sideTop (и её), кнопку — сперва в своей шапке по
    // aria-label, потом прежняя в .df-sidebar-hover-reveal (с рельсом — в соседней .df-titlebar), переключатель — и
    // [data-compact-mode-switcher]. Без этого сдвига не было — надпись стояла вплотную к кнопке.
    // повтор: в живой новой
    // оболочке кнопка панели не в шапке, а прямой ребёнок aside (слот controls, `aside > button`, position: absolute,
    // шапка оставляет ей padding-left 40 px) — в шапке её не было, сдвиг не ставился. Ищем и там.
    const bar0 = wm.closest(D.SEL.sideTop) || ((peek || sheet) && wm.closest('aside'));
    const lb = (sheet ? sheet.querySelector('button')
      : peek ? document.querySelector('button:is([aria-label="Показать боковую панель"], [aria-label="Show sidebar"], [aria-label="Open sidebar"])')
      : bar0?.querySelector(D.hv.HIDE_SB) || (wm.closest('aside') || bar0)?.querySelector(`.df-sidebar-hover-reveal button, :scope > ${D.hv.HIDE_SB}`))?.getBoundingClientRect();
    const rb = bar0?.querySelector('[role="radiogroup"], [data-compact-mode-switcher]')?.getBoundingClientRect();
    if (!bar0 || !wm.getBoundingClientRect().width) return; // не та надпись или не видна — сдвиг не трогаем
    // У своей надписи и шапки шторки — свои сдвиги: иначе после узкого окна родное «подглядывание» на миг
    // встало бы по чужому сдвигу (скачок на десятки px).
    const sh = wmSh[K];
    // Пока у «подглядывания» своего сдвига нет, CSS берёт сдвиг шапки — от него и считаем (стоящий — из памяти, см. wmShPut).
    const inh = peek && !own;
    const cur = parseFloat(sh.x || (inh ? wmSh[''].x : '')) || 0;
    if (lb?.width && rb?.width) {
      // «Подглядывание» въезжает с анимацией (сдвиг −4 → 0 px за ~0,2 с). Раньше сдвиг надписи считали по ещё едущей
      // панели: надпись уезжала на 2–4 px вправо, а после анимации прыгала назад — «чик».
      // Теперь вычитаем анимационный сдвиг предков и считаем по месту, где панель остановится.
      const tx = ancestorShiftX(wm);
      // кнопка панели бывает и справа от
      // переключателя ([надпись][переключатель][кнопка]) — тогда середина «между ними» ложилась на сами значки. Слева
      // рамки нет — левая граница — край шапки с её отступом, середина — между ним и переключателем.
      const b0 = bar0.getBoundingClientRect();
      const lx = lb.right <= rb.left ? lb.right : b0.left + (parseFloat(getComputedStyle(bar0).paddingLeft) || 0);
      // В «подглядывании» переключатель на 4 px левее, чем в шапке; ставим надпись туда же, где она будет в шапке,
      // иначе при показе панели она сдвинется на пару пикселей. Центр из шапки помним (и после перезагрузки).
      let cx = (lx + rb.left - tx) / 2;
      const cx0 = sessionStorage.getItem('darhanio.wmCx') ?? localStorage.getItem('darhanio.wmCx'); // свой у окна
      if (!peek && !sheet) { if (!tx && cx0 !== String(cx)) { try { sessionStorage.setItem('darhanio.wmCx', String(cx)); } catch {} localStorage.setItem('darhanio.wmCx', String(cx)); } }
      else if (inh) cx = parseFloat(cx0) || cx; // своя и шторка — центр живой: меню другой ширины
      // длинный свой текст (до 24 знаков, 22 px) налезал на кнопку слева и переключатель справа. Ширина надписи —
      // не больше места вокруг её центра без зазора WM_GAP с каждой стороны (как отступ кнопки панели от края шапки);
      // лишнее CSS 9 прячет под «…». Края берём из уже снятых рамок — нового замера нет; на надпись — только при перемене.
      const half = Math.min(cx - lx, rb.left - tx - cx) - WM_GAP; // кнопка слева не едет, переключатель — с панелью (tx)
      const mw = `${Math.max(0, Math.floor(half * 2))}px`;
      if (wm.style.getPropertyValue('--eo-wm-w') !== mw) wm.style.setProperty('--eo-wm-w', mw);
      // по центру — то, что видно: надпись вместе со своим текстом. В новой шапке текст (свой span .eo-wm-txt)
      // стоит левее рамки ссылки-надписи на ~4 px — середину берём по обоим, иначе слева зазор меньше.
      const w0 = wm.getBoundingClientRect(), t0 = wm.querySelector(D.SEL.weekMark)?.getBoundingClientRect();
      const c0 = t0?.width ? (Math.min(w0.left, t0.left) + Math.max(w0.right, t0.right)) / 2 : (w0.left + w0.right) / 2;
      const x = `${Math.round((cx - c0 + tx + cur) * 10) / 10}px`;
      if (sh.x !== x) { sh.x = x; wmShSet(wm, K); }
    }
    // По вертикали: надпись вместе с чёрточками — по центру рамки
    // переключателя справа, поровну сверху и снизу. Буквы «6% week» рисует ::after (текстового узла нет),
    // поэтому чернила считаем по его шрифту: базовая линия = верх строки + половина лишней высоты + высота над ней.
    const sp = wm.querySelector('span[data-eo-week]'); // и вложенный (feat/limits.js, wmSpan)
    const cs = getComputedStyle(sp, '::after');
    D.dock.ctx2d.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const m = D.dock.ctx2d.measureText(sp.getAttribute('data-eo-week'));
    // Обрезана — полный текст в подсказке; влезла — подсказки нет. Ширина букв — тем же замером, что ниже.
    const cut = m.width > sp.getBoundingClientRect().width + 1 ? sp.getAttribute('data-eo-week') : null;
    if (sp.getAttribute('title') !== cut) { if (cut) sp.setAttribute('title', cut); else sp.removeAttribute('title'); }
    const A = m.fontBoundingBoxAscent;
    const lh = parseFloat(cs.lineHeight) || A + m.fontBoundingBoxDescent;
    const base = (lh - A - m.fontBoundingBoxDescent) / 2 + A; // от верха надписи до базовой линии
    const track = bar0?.querySelector('[role="radiogroup"]')?.getBoundingClientRect();
    // Есть 5-часовой: полоса — по верху рамки переключателя, чёрточки — по низу, надпись между ними
    // с равными отступами сверху и снизу.
    const T = box.offsetHeight;
    const fiveOn = !!(five && track?.height);
    const BAR_GAP = fiveOn ? Math.max(3, (track.height - 2 * T - m.actualBoundingBoxAscent) / 2) : 5; // от базовой линии до чёрточек
    const barTop = `${Math.round((base + BAR_GAP) * 10) / 10}px`;
    if (box.style.top !== barTop) box.style.top = barTop;
    if (five) {
      const ft = `${Math.round((base - m.actualBoundingBoxAscent - BAR_GAP - T) * 10) / 10}px`;
      if (five.style.top !== ft) five.style.top = ft;
    }
    const curY = parseFloat(sh.y || (inh ? wmSh[''].y : '')) || 0;
    if (track?.height) {
      const inkTop0 = wm.getBoundingClientRect().top - curY + base - m.actualBoundingBoxAscent;
      const H = m.actualBoundingBoxAscent + BAR_GAP + box.offsetHeight + (fiveOn ? BAR_GAP + T : 0);
      // Маскоту нужно место над полосой: весь блок опускаем, но низ чёрточек — не ниже края шапки; не хватило — полоса ближе к буквам. Не хватило и этого —
      // маскот не обрезаем краем окна: до 3 px — без «z» (три верхних ряда рисунка заняты только ими), больше — прячем.
      let drop = 0;
      let squeeze = 0;
      const man = fiveOn && five.querySelector(':scope > .eo-mascot');
      if (man) {
        const r0 = bar0.getBoundingClientRect();
        const need = Math.max(0, MASCOT_H + 2 - (track.top - r0.top));
        drop = Math.min(need, Math.max(0, r0.bottom - 2 - track.bottom));
        squeeze = Math.min(need - drop, Math.max(0, BAR_GAP - 1));
        const rest = need - drop - squeeze;
        const tight = rest > 3 ? 'none' : rest > 0 ? 'z' : null;
        if (man.getAttribute('data-tight') !== tight) { if (tight) man.setAttribute('data-tight', tight); else man.removeAttribute('data-tight'); }
      }
      const y = `${Math.round((track.top + (track.height - H) / 2 + (fiveOn ? BAR_GAP + T : 0) + drop - inkTop0) * 10) / 10}px`;
      if (sh.y !== y) { sh.y = y; wmShSet(wm, K); }
      // Полоса и чёрточки — точно по кромкам рамки: от того места, где надпись встанет со сдвигом y.
      if (fiveOn) {
        const wt = wm.getBoundingClientRect().top - curY + parseFloat(y);
        const ft = `${Math.round((track.top + drop + squeeze - wt) * 10) / 10}px`;
        const dt = `${Math.round((track.bottom - T + drop - wt) * 10) / 10}px`;
        if (five.style.top !== ft) five.style.top = ft;
        if (box.style.top !== dt) box.style.top = dt;
      }
    }
  }
  /* замер того, что видит человек, —
     независимо от weekDaysFor (тот мог не найти шапку и не сдвинуть надпись). Видимая надпись с чёрточками (ссылка,
     её текст, чёрточки) и ближайшие в том же ряду: кнопка панели слева, переключатель справа. Ответ — [{ l, r }]
     зазоров в px по каждой надписи; нет кнопки слева или переключателя справа (кнопка справа; надпись скрыта) —
     надпись не мерим. Зовут: сторож (feat/watchdog.js, «надпись «week» по центру»); тот же замер — п. 14
     tools/storozh-kosyakov.js. */
  const WM_SB = 'button:is([aria-label="Скрыть боковую панель"], [aria-label="Hide sidebar"], [aria-label="Close sidebar"], [aria-label="Показать боковую панель"], [aria-label="Show sidebar"], [aria-label="Open sidebar"])';
  const WM_SW = '[role="radiogroup"], [data-compact-mode-switcher]';
  D.SEL.add('limity', { wmAside: 'aside' }); // левая панель надписи: в ней ищем переключатель (wmCentr)
  const WM_CENTR_DOPUSK = 6; // px: зазоры слева и справа расходятся больше — не по центру (подглядывание само даёт до 4)
  function wmCentr() {
    const out = [];
    if (html.hasAttribute('data-eo-wm-off')) return out; // «Скрыть» — надписи не видно
    const vis = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    for (const wm of wmAll()) {
      const days = wm.querySelector(':scope > .eo-days');
      const r0 = wm.getBoundingClientRect();
      if (!days || !r0.width || !vis(wm)) continue;
      const rs = [r0, days.getBoundingClientRect(), wm.querySelector(D.SEL.weekMark)?.getBoundingClientRect()].filter((r) => r?.width);
      const L = Math.min(...rs.map((r) => r.left)), R = Math.max(...rs.map((r) => r.right));
      const T = Math.min(...rs.map((r) => r.top)), B = Math.max(...rs.map((r) => r.bottom));
      const row = (e) => { const r = e.getBoundingClientRect(); return r.width && r.height && r.top < B && r.bottom > T && vis(e) ? r : null; };
      let lb = null, rb = null;
      for (const b of document.querySelectorAll(WM_SB)) { const r = row(b); if (r && r.right <= L + 1 && (!lb || r.right > lb.right)) lb = r; }
      for (const g of (wm.closest(D.SEL.wmAside) || document).querySelectorAll(WM_SW)) { const r = row(g); if (r && r.left >= R - 1 && (!rb || r.left < rb.left)) rb = r; }
      if (lb && rb) out.push({ l: Math.round((L - lb.right) * 10) / 10, r: Math.round((rb.left - R) * 10) / 10 });
    }
    return out;
  }
  Object.defineProperties(D.limits, Object.getOwnPropertyDescriptors({ DAY, mascotCalm, ancestorShiftX, weekDays, wmCentr, WM_CENTR_DOPUSK }));
})();
