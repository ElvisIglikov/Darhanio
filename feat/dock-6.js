// feat/dock-6.js — поле и раскладка: шапка и поле в правой панели, правая панель, «Панель активности», строка под полем, ⌘⏎.
// Пила (tools/pila) из content.js: «71. Линия правой панели — как у левой», «71б. Правая панель не дёргается, когда …». Часть 6 из 6: порядок действий при загрузке (п. 2.3).
//
// Разделы: 71б. Правая панель не дёргается, когда прячут и показывают левую.
// Стили: css/02-dock.css, css/04-dock.css, css/10-dock.css, css/12-dock.css, css/16-dock.css, css/29-dock.css,
//   css/32-dock.css, css/34-dock.css, css/48-dock.css, css/53-dock.css, css/68-dock.css.
// Опоры: D.html, D.signal, D.t, feat/dock.js (D.dock.paneBox, D.dock.sideButton, D.dock.SIDE_KEY +4),
//   feat/dock-5.js (D.dock.redgeDown, D.dock.redge), feat/fullview.js (D.fullview.fullPage, D.fullview.setFull),
//   core/store-2.js (D.store.lookSet), core/loop.js (D.loop.schedule).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт D.dock: redgeSync, wpinWatch.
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
    const b = D.dock.sideButton();
    if (!b) return;
    D.store.lookSet(D.dock.SIDE_KEY, show ? '0' : '1');
    b.click();
    D.loop.schedule();
  }
  function redgeSync() {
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
  Object.defineProperties(D.dock, Object.getOwnPropertyDescriptors({
    redgeSync, wpinWatch,
  }));
})();
