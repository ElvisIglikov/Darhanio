// feat/dock-6.js — поле и раскладка: шапка и поле в правой панели, правая панель, «Панель активности», строка под полем, ⌘⏎.
// Пила (tools/pila) из content.js: «71. Линия правой панели — как у левой», «71б. Правая панель не дёргается, когда …». Часть 6 из 6: порядок действий при загрузке (п. 2.3).
//
// Разделы: 71б. Правая панель не дёргается, когда прячут и показывают левую;
//   71в. Узкое окно: правая панель поверх чата.
// Стили: css/02-dock.css, css/04-dock.css, css/10-dock.css, css/12-dock.css, css/16-dock.css, css/29-dock.css,
//   css/32-dock.css, css/34-dock.css, css/48-dock.css, css/53-dock.css, css/68-dock.css.
// Опоры: D.SEL, D.early, D.html, D.signal, D.t, feat/dock.js (D.dock.paneBox, D.dock.sideCol, D.dock.sideButton +6),
//   feat/dock-5.js (D.dock.redgeDown, D.dock.redge), feat/fullview.js (D.fullview.fullPage, D.fullview.setFull),
//   kit/overlay.js (D.overlay.add, D.overlay.shown), core/store-2.js (D.store.lookSet),
//   core/loop.js (D.loop.schedule).
// Зовут: feat/dock.js ×1.
// Отдаёт D.dock: redgeSync, wpinWatch, sheetSync.
// Пишет в чужое: D.dock.redge, D.dock.redgeDown.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - правая панель не дёргается, когда прячут и показывают левую.
// Камни:
//   - гонка с перерасчётом claude.ai: правая плитка держит ширину в пикселях в кадре ResizeObserver до его пересчёта
//     (e79ba01) — снять раньше, и панель мигнёт.
// Проверка: tools/test/zones/pole/; подробно — docs/resheniya/pole.md.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  // Родная ручка между колонкой чата и правой панелью: у левого края панели (±8px) и с курсором ресайза (так её узнаём —
  // наши шапка и поле лежат в панели с обычным курсором, щелчок по ним не трогаем).
  addEventListener('pointerdown', (e) => {
    D.dock.redgeDown = null;
    if (!e.isTrusted || e.button !== 0 || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || !D.fullview.fullPage() || html.classList.contains('eo-full')) return;
    const r = D.dock.paneBox();
    if (!r || r.width < 240 || e.clientY < r.top || e.clientY > r.bottom || Math.abs(e.clientX - r.left) > 8) return;
    if (!/resize/.test(getComputedStyle(e.target).cursor)) return;
    D.dock.redgeDown = { x: e.clientX, y: e.clientY, t: performance.now() };
  }, { capture: true, signal });
  addEventListener('pointermove', (e) => {
    if (D.dock.redgeDown && Math.hypot(e.clientX - D.dock.redgeDown.x, e.clientY - D.dock.redgeDown.y) > 3) D.dock.redgeDown = null; // тянут — ширина, не щелчок
  }, { capture: true, signal });
  addEventListener('pointercancel', () => { D.dock.redgeDown = null; }, { capture: true, signal });
  addEventListener('pointerup', (e) => {
    const d = D.dock.redgeDown;
    D.dock.redgeDown = null;
    if (!d || e.button !== 0 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 3 || performance.now() - d.t > 700) return;
    rightPanelToggle(false);
  }, { capture: true, signal });
  // Как кнопка 2: при поле сбоку — полный просмотр (вход и выход), иначе — родная кнопка и память «человек скрыл/открыл».
  function rightPanelToggle(show) {
    if (html.classList.contains('eo-full') || (!show && html.classList.contains('eo-dock'))) { D.fullview.setFull(!show); return; }
    if (show && D.dock.sideCol()) { sheetOpen(); return; } // узкое окно: панель уже открыта под чатом — выдвинуть (71в)
    if (!show && sheetOn()) { sheetClose(true); return; } // выдвинута поверх чата — только убрать, родную не закрывать и «скрыл» не писать (П-шапка-14)
    const b = D.dock.sideButton();
    if (!b) return;
    D.store.lookSet(D.dock.SIDE_KEY, show ? '0' : '1');
    if (show) sheetWant = performance.now();
    b.click();
    D.loop.schedule();
  }
  function redgeSync() {
    sheetSync();
    const hidden = D.fullview.fullPage() && (html.classList.contains('eo-full') || (!D.dock.sideOpen() && !D.dock.chatHidden() && !!D.dock.sideButton()));
    if (!hidden) { if (D.dock.redge && !D.dock.redge.hidden) D.dock.redge.hidden = true; return; }
    if (!D.dock.redge) {
      D.dock.redge = document.createElement('div');
      D.dock.redge.className = 'eo-redge';
      D.dock.redge.title = D.t('Показать панель', 'Show panel');
      D.dock.redge.setAttribute('role', 'button');
      D.dock.redge.setAttribute('aria-label', D.t('Показать правую панель', 'Show right panel'));
      D.dock.redge.addEventListener('pointerdown', (e) => { if (e.button === 0) e.preventDefault(); }); // фокус из поля не уводим
      D.dock.redge.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); rightPanelToggle(true); });
      document.body.append(D.dock.redge);
      signal.addEventListener('abort', () => D.dock.redge?.remove());
    }
    if (D.dock.redge.hidden) D.dock.redge.hidden = false;
  }

  /* ───────────── 71б. Правая панель не дёргается, когда прячут и показывают левую ─────
     Причина: колонки рабочей области — плитки .tiles-slot
     с flex: <ширина> 1 0, то есть ширины лежат долями. Левая панель скрылась — область шире на её ширину, и обе колонки
     растут в той же пропорции: правая панель 242 → 305 (из 1000 по кадру, ровно 0,317 области до и после), шапка и поле в
     ней (раздел 1) за ней. claude.ai пересчитывает доли в пиксели позже (на видео ~1,2 с) — панель прыгает назад. Держим
     ширину правой плитки в пикселях от смены ширины левой панели до пересчёта claude.ai: в том же кадре (ResizeObserver —
     до отрисовки) плитке своим стилем flex: 0 0 <прежняя ширина> с приоритетом (доли claude.ai пишет в style плитки — их
     перебивает только приоритет; пометка [data-eo-wpin]), снимаем, когда без нашей заморозки ширина та же (claude.ai
     пересчитал), при щелчке, при смене размера окна и не позже 4 с. Колонке чата при этом не меньше 360 px — иначе не держим.
     claude.ai переписал style плитки, пока держим, — запоминаем его долю и сразу (до отрисовки) ставим заморозку назад. */
  const WPIN_CHAT_MIN = 360;
  const WPIN_STEP = 120; // мс между проверками «claude.ai пересчитал»
  const WPIN_MAX = 4000; // мс — дольше не держим
  // Опоры claude.ai этого раздела (как SEL вверху; в SEL не кладём — watch() следит за всеми его узлами).
  const RP_SEL = { aside: 'aside.dframe-sidebar' };
  const leftAside = () => document.querySelector(RP_SEL.aside);
  let wpinSlot = null, wpinW = 0, wpinUntil = 0, wpinT = 0, wpinPrev = '';
  let wpinAside = null, wpinObs = null, wpinAsideW = -1, wpinSlotW = 0;
  const rpaneSlot = () => D.dock.paneSlot(); // плитка панели рядом с плиткой чата (dock.js)
  // Заморозка: наш flex с приоритетом; снять — вернуть долю claude.ai (если он её не переписал сам).
  function wpinPut(s) { s.style.setProperty('flex', `0 0 ${wpinW}px`, 'important'); }
  function wpinOff(s) {
    if (s.style.getPropertyPriority('flex') !== 'important') return;
    if (wpinPrev) s.style.setProperty('flex', wpinPrev); else s.style.removeProperty('flex');
  }
  const wpinMo = new MutationObserver(() => {
    const s = wpinSlot;
    if (!s || s.style.getPropertyPriority('flex') === 'important') return;
    wpinPrev = s.style.getPropertyValue('flex');
    wpinPut(s);
  });
  function wpinRelease() {
    clearTimeout(wpinT);
    wpinT = 0;
    if (!wpinSlot) return;
    const s = wpinSlot;
    wpinSlot = null;
    wpinMo.disconnect();
    wpinOff(s);
    s.removeAttribute('data-eo-wpin');
    D.loop.schedule();
  }
  // Снять, если claude.ai уже пересчитал: без заморозки ширина та же. Меряем в одной задаче — промежуточный вид не рисуется.
  function wpinTry() {
    wpinT = 0;
    const s = wpinSlot;
    if (!s) return;
    if (!s.isConnected || performance.now() > wpinUntil) { wpinRelease(); return; }
    wpinOff(s);
    const w = s.getBoundingClientRect().width;
    if (Math.abs(w - wpinW) <= 1) { wpinRelease(); return; }
    wpinPut(s);
    wpinT = setTimeout(wpinTry, WPIN_STEP);
  }
  function wpinCheck() {
    const a = leftAside();
    const s = rpaneSlot();
    if (!a || !s) { wpinAsideW = -1; return; }
    const aw = a.getBoundingClientRect().width;
    const sw = s.getBoundingClientRect().width;
    const asideMoved = wpinAsideW >= 0 && Math.abs(aw - wpinAsideW) > 1;
    wpinAsideW = aw;
    if (wpinSlot) return; // держим — прежнюю ширину не перезаписываем (левую панель могли щёлкнуть ещё раз)
    const room = (s.parentElement?.getBoundingClientRect().width ?? 0) - wpinSlotW;
    if (asideMoved && wpinSlotW >= 240 && Math.abs(sw - wpinSlotW) > 1 && room >= WPIN_CHAT_MIN) {
      wpinSlot = s;
      wpinW = wpinSlotW;
      wpinUntil = performance.now() + WPIN_MAX;
      wpinPrev = s.style.getPropertyValue('flex');
      wpinPut(s);
      s.setAttribute('data-eo-wpin', '');
      wpinMo.observe(s, { attributes: true, attributeFilter: ['style'] });
      clearTimeout(wpinT);
      wpinT = setTimeout(wpinTry, WPIN_STEP);
      return;
    }
    wpinSlotW = sw;
  }
  // Шаг цикла: следим за левой панелью и правой плиткой (их узлы claude.ai пересоздаёт).
  function wpinWatch() {
    const a = leftAside();
    const s = rpaneSlot();
    if (a === wpinAside && s === wpinObs) return;
    wpinCheckRo.disconnect();
    wpinAside = a; wpinObs = s; wpinAsideW = -1;
    if (a) wpinCheckRo.observe(a);
    if (s) wpinCheckRo.observe(s);
    if (s && !wpinSlot) wpinSlotW = s.getBoundingClientRect().width;
    wpinCheck();
  }
  /* Шапка и поле в панели (раздел 1) стоят fixed внутри общего предка с contain: strict — он начинается у правого края
     левой панели и сдвигается вместе с ним. Раскладка шла кадром позже (её будит ResizeObserver правой панели, а та
     теперь не меняется) — кадр поле и шапка стояли сдвинутыми на ширину левой панели. Перемеряем здесь, до отрисовки. */
  const wpinCheckRo = new ResizeObserver(() => { wpinCheck(); if (html.classList.contains('eo-dock')) D.dock.layout(); });
  // Взялись за ручку правой панели (у её левого края) — тянут ширину, не мешаем. Щелчок по левой ручке заморозку не снимает:
  // иначе до её отпускания панель на миг вставала бы по долям.
  addEventListener('pointerdown', (e) => {
    const r = wpinSlot?.getBoundingClientRect();
    if (r && Math.abs(e.clientX - r.left) <= 8) wpinRelease();
  }, { capture: true, signal });
  addEventListener('resize', () => { if (wpinSlot) wpinRelease(); }, { signal });
  signal.addEventListener('abort', () => { wpinCheckRo.disconnect(); wpinRelease(); });
  /* ───────────── 71в. Узкое окно: правая панель поверх чата (14.12.2026) ─────────────
     Уже 600 px claude.ai ставит панель под колонку чата, во второй экран общей прокрутки — его мы обрезаем (css/10-dock.css,
     11а): панели не видно, а кнопка и ⌘. её только закрывали. В столбике кнопка «Боковая панель», ⌘. и правая кромка
     выдвигают панель справа поверх чата (html.eo-side-sheet, CSS 11б), чат не двигается; Esc (D.overlay), щелчок мимо, та же
     кнопка или ⌘. — убирают. Панель claude.ai остаётся открытой, память «человек скрыл» не пишем: шире 600 px она снова
     рядом с чатом (П-шапка-14). Фокус вошёл в спрятанную панель от клавиш (Tab, ⌘↓ «Боковой чат», ⇧⌘F «Файлы») — выдвигаем
     её; фокус остался в панели, ушедшей в столбик (сузили окно, автофокус claude.ai), — переводим в поле: невидимого фокуса
     нет; убрали Esc — фокус из панели в поле. Панель была закрыта — нажатие пропускаем к claude.ai и выдвигаем
     панель, когда она появится (sheetWant, до 3 с). */
  D.SEL.add('shapka', {
    sideToggle: 'button[data-testid="side-panel-toggle"]', // aria-expanded="true" — панель claude.ai открыта
    sheetPop: '[role="menu"], [role="dialog"], [role="listbox"], [role="tooltip"]', // меню и окна панели — в портале, не «мимо»
    sheetBack: '.epitaxy-chat-panel .epitaxy-prompt [contenteditable="true"]', // поле ввода чата — сюда фокус из убранной панели
  });
  const SHEET = 'eo-side-sheet';
  let sheetWant = 0, sheetOff = null, keyAt = -1e9; // keyAt — последнее нажатие клавиши (фокус от клавиш, focusin)
  const sheetOn = () => html.classList.contains(SHEET);
  function sheetOpen(col = D.dock.sideCol()) {
    sheetWant = 0;
    if (sheetOn() || !col) return;
    html.classList.add(SHEET);
    sheetOff = D.overlay.add({ id: 'side-sheet', prio: 2090, isOpen: sheetOn, close: () => sheetClose(true) });
    D.loop.schedule();
  }
  function sheetClose(focus) {
    sheetWant = 0;
    if (!sheetOn()) return;
    const col = D.dock.sideCol();
    html.classList.remove(SHEET);
    sheetOff?.();
    sheetOff = null;
    if (focus && col?.contains(document.activeElement)) sheetFocusOut(col);
    D.loop.schedule();
  }
  /* Фокус из убранной панели — в поле чата, нет поля (архивный чат, заглушка вместо редактора) или не взяло — на видимую
     кнопку «Боковая панель» вне панели. body.focus() без tabindex фокус не переводил: он оставался в панели за обрезом,
     и redgeSync тут же выдвигал её снова (ревью Astra). Фокус всё ещё в панели (сразу и через кадр) — снимаем его. */
  function sheetFocusOut(col) {
    const to = [document.querySelector(D.SEL.sheetBack), ...document.querySelectorAll(D.SEL.sideToggle)];
    for (const el of to) {
      if (!el || col.contains(el) || !D.overlay.shown(el)) continue;
      el.focus({ preventScroll: true });
      if (!col.contains(document.activeElement)) break;
    }
    const drop = () => { if (!sheetOn() && col.contains(document.activeElement)) document.activeElement.blur(); };
    drop();
    requestAnimationFrame(drop);
  }
  // Запрос выдвинуть (sheetWant) живёт 3 с и снимается, когда панель встала рядом с чатом: иначе открытие в широком окне
  // выдвигало её поверх после сужения. «Весь экран» (eo-full): панели не видно — не выдвигаем, выдвинутую убираем.
  // Зовут и до замера раскладки (D.dock.layout, feat/dock.js): шире 600 px класс выдвижения снят в том же кадре — иначе
  // первый замер панели шёл со сдвигом translate 0 −100% (ревью Astra круга 2).
  // Фокус в панели без запроса (сузили окно, когда фокус был в ней, — хоть сразу после ввода) — не выдвигаем, переводим в
  // поле: выдвигает только новый вход фокуса от клавиш (focusin ниже), а не любая клавиша за последнюю секунду.
  function sheetSync() {
    if (sheetWant && performance.now() - sheetWant > 3000) sheetWant = 0;
    const col = html.classList.contains('eo-full') ? null : D.dock.sideCol();
    if (!col) { if (sheetOn()) sheetClose(false); if (sheetWant && D.dock.sideUp()) sheetWant = 0; return; }
    if (sheetOn()) return;
    if (sheetWant) sheetOpen();
    else if (col.contains(document.activeElement)) sheetFocusOut(col);
  }
  // Кнопка и ⌘. в столбике — выдвинуть или убрать; раньше dock-2.js (память «скрыл») и claude.ai (закрыл бы панель).
  function sheetKey(e, b) {
    if (!e.isTrusted || html.classList.contains('eo-full') || !b) return;
    if (b.getAttribute('aria-expanded') !== 'true') { sheetWant = performance.now(); return; }
    if (!D.dock.sideCol()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (sheetOn()) sheetClose(true); else sheetOpen();
  }
  D.early('click', (e) => { const b = e.target.closest?.(D.SEL.sideToggle); if (b) sheetKey(e, b); }, 1090);
  D.early('keydown', (e) => {
    if (!e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.code !== 'Period') return;
    // Зажатый ⌘.: в столбике переключаем только первым нажатием — повторы не доходят до dock-2.js (память «скрыл»).
    if (e.repeat) { if (e.isTrusted && D.dock.sideCol()) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    sheetKey(e, document.querySelector(D.SEL.sideToggle));
  }, 1090);
  const sheetOwn = (t) => t === document.body || D.dock.sideCol()?.contains(t) || t.closest?.(`${D.SEL.sideToggle}, .eo-redge, ${D.SEL.sheetPop}`);
  // Фокус вошёл в спрятанную панель — выдвинуть; ушёл из выдвинутой (Tab, Esc в её поле отдал фокус полю чата) — убрать.
  // Выдвигает только вход фокуса от клавиш перехода (keyAt за 1 с): Tab, ⇧Tab, стрелки, сочетания ⌘ / Ctrl с ⇧ или ⌥
  // (⇧⌘F «Файлы») и ⌘↓ «Боковой чат». Буква, ввод и вставка в поле, отдельный ⇧ и нажатие мышью ожидание сбрасывают: автофокус
  // claude.ai после них панель не выдвигает, фокус из неё уводит sheetSync (ревью Astra круга 3).
  const navKey = (e) => e.key === 'Tab' || e.key.startsWith('Arrow') ||
    ((e.metaKey || e.ctrlKey) && (e.shiftKey || e.altKey) && !['Meta', 'Control', 'Shift', 'Alt'].includes(e.key));
  addEventListener('keydown', (e) => { if (e.isTrusted) keyAt = navKey(e) ? performance.now() : -1e9; }, { capture: true, signal });
  // Вставка и ввод — не переход, хоть сочетание и с ⇧ (⇧⌘V, Ctrl+Shift+V «без форматирования»): ожидание сброшено,
  // автофокус claude.ai после них панель не выдвигает (ревью Astra круга 4).
  for (const type of ['paste', 'beforeinput']) addEventListener(type, () => { keyAt = -1e9; }, { capture: true, signal });
  // Панель — от цели, не из памяти D.qsAll: ⇧⌘F «Файлы» пересоздаёт side_pane и тут же ставит в него фокус, список
  // перемеряется позже (MutationObserver) — sideCol() без панели давал null: фокус уходил в поле (стенд круга 3), а у уже
  // выдвинутой панели sheetOwn не узнавал новый узел и убирал её (ревью Astra круга 3). Столбик — по месту фокуса, до развилки.
  addEventListener('focusin', (e) => {
    const pane = html.classList.contains('eo-full') ? null : e.target.closest?.(D.SEL.panel);
    const col = pane ? D.dock.sideCol(pane) : null;
    if (sheetOn()) { if (!col?.contains(e.target) && !sheetOwn(e.target)) sheetClose(false); return; }
    if (col?.contains(e.target) && performance.now() - keyAt < 1000) sheetOpen(col);
    else sheetSync();
  }, { capture: true, signal });
  addEventListener('pointerdown', (e) => {
    if (!e.isTrusted) return;
    keyAt = -1e9;
    if (sheetOn() && !sheetOwn(e.target)) sheetClose(false); // щелчок мимо: фокус уйдёт туда, куда щёлкнули
  }, { capture: true, signal });
  signal.addEventListener('abort', () => { html.classList.remove(SHEET); sheetOff?.(); });
  Object.defineProperties(D.dock, Object.getOwnPropertyDescriptors({
    redgeSync, wpinWatch, sheetSync,
  }));
})();
