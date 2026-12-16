// feat/uizoom.js — масштаб вкладки и полосы: ⌘+ / ⌘−.
// Пила (tools/pila) из content.js: «6. «Панель активности»», «46. ⌘+ / ⌘− под значком левой панели, к…». Часть 1 из 2: порядок действий при загрузке (п. 2.3).
//
// Разделы: 46. ⌘+ / ⌘− под значком левой панели, когда меню свёрнуто.
// Стили: css/45-nav.css.
// Опоры: D.KEYS, D.SEL, D.calm, D.html, D.icon, D.moveN, D.onStart, D.outN, D.pct, D.qsAll, D.signal, D.step, D.t,
//   feat/uizoom-2.js (D.uizoom.colsOff, D.uizoom.colsSet, D.uizoom.zoomMenuItems +4),
//   feat/html-tiles-view.js (D.hv.uzShift, D.hv.hvtDdMake, D.hv.hvtDdShow +1),
//   feat/html-panel.js (D.hv.hv, D.hv.hvPost, D.hv.HIDE_SB),
//   feat/html-win.js (D.hvw.hvWins, D.hvw.hvwLast, D.hvw.hvwZoom), core/store-2.js (D.store.lookGet, D.store.lookSet),
//   core/store.js (D.store.get, D.store.set), feat/bookmarks-3.js (D.bm.headEnd, D.bm.bmHeadBtns),
//   core/loop.js (D.loop.schedule), feat/html.js (D.hv.HV_Z_KEY), kit/toast.js (D.ui.toast),
//   feat/viewer-2.js (D.viewer.updOrphan), feat/pole-menu.js (D.pole.stepRow), kit/menu.js (D.menu.open),
//   feat/limits-days.js (D.limits.ancestorShiftX), feat/dock.js (D.dock.onCode), feat/html-tiles.js (D.hv.hvTileList),
//   kit/overlay.js (D.overlay.sheetOpen).
// Зовут: feat/html-tiles-view.js ×6, feat/bookmarks-3.js ×6, feat/uizoom-2.js ×5, feat/html-panel.js ×3,
//   feat/html-win.js ×3, feat/html-menu.js ×2, feat/bookmarks-2.js ×2, feat/bookmarks-5.js ×2, feat/limits.js ×1,
//   feat/themes.js ×1, feat/themes-more.js ×1, feat/themes-first.js ×1, feat/nav.js ×1, feat/html-2.js ×1,
//   feat/bookmarks-4.js ×1, feat/select-3.js ×1.
// Отдаёт D.uizoom: stripK, asideW, SHOW_SB, uz, hvZoom, hvZoomNext, uiZoomAsk, hvZoomShow, uiZoomButtons, peekSbFit,
//   sideBox, sideOver, uzHeadSize, uzSbDx, zoomDef, zoomItems, zoomRow, colsItem, zoomTab, NEAR_DEF, NEAR_MIN,
//   NEAR_MAX, NEAR_STEP, nearR, setNearR, nearAsk.
// Пишет в чужое: D.hv.hv, D.hv.uzShift.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - ⌘+ / ⌘− под значком левой панели, когда меню свёрнуто; при открытом — «+» справа от ряда шапки меню,
//     «−» по наведению: масштаб нужен рядом, вторая кнопка — только по наведению.
//   - значок лупы — очертание Lucide, по центру кнопки.
// Камни:
//   - масштаб вкладки ставит фон: быстрые «+» и «−» подряд идут очередью по вкладке (background.js).
//   - ширину aside мерить без нашего zoom: свёрнутое меню при 25 % иначе «шире 80 px» — и мигает.
//   - лупа не наезжает на ленту в полном просмотре.
//   - для проверок, не мёртвое: D.uizoom.zoomItems — его читает только юнит; модули не читают — не убирать.
// Проверка: tools/test/zones/levaya/ (lupy-*.js); подробно — docs/resheniya/levaya.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal } = D;

  /* 0.6.81: левое меню свёрнуто — от него остаётся квадрат 32×32 вокруг кнопки
     «Показать боковую панель» с фоном меню (в цветных темах — тёмно-синий квадрат с острыми углами). Помечаем
     свёрнутое меню (data-eo-rail), CSS 35 делает его прозрачным; кнопка остаётся. */
  /* Масштаб вкладки (⌘+/⌘−, лупы) и полоса слева. Меню свёрнуто (/code) — полоса слева (кнопка панели, лупы, закладки, номера HTML) стоит на
     месте и своего стандартного размера, как полоса вкладок Chrome; крупнее и мельче — только содержимое. Масштаб —
     Chrome (chrome.tabs.setZoom), поэтому полосе — CSS zoom = стандартный масштаб / масштаб вкладки (html.eo-strip-k,
     --eo-strip-k, CSS 46б); её места пишем в её же единицах (делим на stripK()). Меню открыто — всё как было: масштабируется всё. */
  let stripZ = 1; // масштаб вкладки
  let stripDef = 1; // стандартный масштаб Chrome (настройка «Масштаб страницы»)
  let stripDpr = devicePixelRatio;
  const stripK = () => (html.classList.contains('eo-strip-k') ? stripDef / stripZ : 1);
  // Ширина aside без нашего zoom (свёрнутое меню при 25 % иначе «шире 80 px» — и мигало бы).
  const asideW = (a) => a.getBoundingClientRect().width / (a.matches('aside.dframe-sidebar[data-eo-rail]') ? stripK() : 1);
  function stripAsk() {
    let ask;
    try { ask = chrome.runtime.sendMessage({ type: 'darhanio:zoom', step: 0 }); } catch { return; }
    ask?.then?.((r) => {
      if (!(r?.zoom > 0)) return;
      const d = r.def > 0 ? r.def : 1;
      if (Math.abs(r.zoom - stripZ) < 1e-3 && Math.abs(d - stripDef) < 1e-3) return;
      stripZ = r.zoom;
      stripDef = d;
      D.loop.schedule();
    }, () => {});
  }
  stripAsk();
  // Смена масштаба — смена devicePixelRatio и resize: спросить фон (окно на другой монитор — тоже resize, спросить не вредно).
  // r20-masshtab: окно то же (outerWidth), а CSS-ширина другая — сменился масштаб вкладки: новый берём сразу из отношения
  // devicePixelRatio, не ждём ответа фона (~200 мс) — колонки на 140 % скрываются в том же кадре, лента не прыгает дважды
  // (135 ↔ 140 % на стенде: кадр с полями 54 при новом масштабе, через 220 мс — 26). Ответ фона сверяет.
  let stripIw = innerWidth, stripOw = outerWidth;
  addEventListener('resize', () => {
    const dpr = devicePixelRatio;
    if (dpr !== stripDpr) {
      if (outerWidth === stripOw && innerWidth !== stripIw) {
        stripZ = Math.round(stripZ * dpr / stripDpr * 1e4) / 1e4;
        D.loop.schedule();
        // При ⌘+/⌘− неподвижная мышь остаётся на том же пикселе экрана, но clientX/Y уже другие.
        // Считаем от последнего движения, даже если оно было между шагами или уже в новом масштабе.
        if (nearPt) {
          nearPt.x = nearPt.px / dpr;
          nearPt.y = nearPt.py / dpr;
          nearAsk(true);
        }
      } else if (nearPt) {
        // Другая плотность экрана без смены масштаба вкладки — сохраняем координаты страницы.
        nearPt.px = nearPt.x * dpr;
        nearPt.py = nearPt.y * dpr;
      }
      stripDpr = dpr; stripAsk();
    }
    stripIw = innerWidth; stripOw = outerWidth;
  }, { signal });
  function stripSet(on) {
    const k = on ? stripDef / stripZ : 1;
    on = on && Math.abs(k - 1) > 0.004;
    const v = on ? String(Math.round(k * 10000) / 10000) : '';
    if (html.style.getPropertyValue('--eo-strip-k') !== v) { if (v) html.style.setProperty('--eo-strip-k', v); else html.style.removeProperty('--eo-strip-k'); }
    if (html.classList.contains('eo-strip-k') !== on) html.classList.toggle('eo-strip-k', on);
  }
  signal.addEventListener('abort', () => stripSet(false));

  /* ───────────── 46. ⌘+ / ⌘− под значком левой панели, когда меню свёрнуто ─────────────
     Меню открыто — «+» справа от ряда его шапки, по центру ряда, «−» выезжает вниз так же.
     «под панелью вот этим значком добавить ещё такого же оформления, такого же размера. Две кнопочки… вертикально…
     сверху увеличить, а снизу уменьшить… Command+, Command минус». Кнопки — копия кнопки «Показать боковую панель»
     (её классы и размер), стоят под ней столбиком; меню выехало поверх при наведении — прячутся. Меню развёрнуто
     — стоят у края чата там
     же, где в свёрнутом виде (отступ от края чата помним), значка панели второй раз нет: он уже в самом меню. Масштаб
     вкладки меняет фон (background.js, chrome.tabs.setZoom) теми же шагами, что ⌘+/⌘− в Chrome. */
  const SHOW_SB = 'button:is([aria-label="Показать боковую панель"], [aria-label="Show sidebar"], [aria-label="Open sidebar"])';
  /* Значок лупы: очертание Lucide zoom-in /
     zoom-out в сетке 24 — круг с ручкой занимает поле 2…22 ровно по центру (у прежней 20-сетки круг жался влево-вверх,
     ручка торчала за край плашки недели). Штрих 1.8 в 24 → 1,5 px при 20 px: как у значков столбика шапки справа и рамки
     плашки недели. Тот же вид и у «Открытые HTML» (feat/html.js, HVT_DD_ICON). */
  const UZ_ICON = (plus, px = 20) => `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"`
    + ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11a8 8 0 1 0 16 0a8 8 0 1 0-16 0z M21 21l-4.3-4.3M8 11h6'
    + (plus ? 'M11 8v6' : '') + '"/></svg>';
  let uz = null;
  /* Масштаб HTML: открыт просмотр файла —
     ⌘+/⌘− меняют масштаб только HTML (viewer.js → hvframe.js, CSS zoom), чат не трогают; помним в localStorage. */
  const HV_ZOOMS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5];
  function hvZoom() { const z = parseFloat(D.store.lookGet(D.hv.HV_Z_KEY)); return z >= HV_ZOOMS[0] && z <= HV_ZOOMS[HV_ZOOMS.length - 1] ? z : 1; }
  // Следующий шаг масштаба от z: step 1 / -1 / 'reset' / 0 (тот же).
  function hvZoomNext(z, step, fine) {
    if (fine && step && step !== 'reset') return zoomFine(z, step, HV_ZOOMS[0], HV_ZOOMS[HV_ZOOMS.length - 1]);
    let i = HV_ZOOMS.findIndex((x) => x > z - 0.005);
    if (i < 0) i = HV_ZOOMS.length - 1;
    const near = Math.abs(HV_ZOOMS[i] - z) < 0.005;
    return step === 'reset' ? 1 : step > 0 ? HV_ZOOMS[Math.min(HV_ZOOMS.length - 1, near ? i + 1 : i)] : step < 0 ? HV_ZOOMS[Math.max(0, i - 1)] : z;
  }
  // Мелкий шаг луп слева вверху — 5 %. ⌘+/⌘− — по-прежнему шаги Chrome.
  function zoomFine(z, step, lo, hi) {
    const k = z * 20;
    const next = (step > 0 ? Math.floor(k + 1e-3) + 1 : Math.ceil(k - 1e-3) - 1) / 20;
    return Math.round(Math.max(lo, Math.min(hi, next)) * 100) / 100;
  }
  function uiZoomAsk(step, fine) {
    // Плавающее окно HTML: просмотра рядом нет, а последнее тронутое окно живо — ⌘+/⌘− ему.
    const win = D.hv.hv?.state !== 'ok' && D.hvw.hvWins.get(D.hvw.hvwLast);
    if (win) { D.hvw.hvwZoom(win, step, fine); return; }
    if ((D.hv.hv?.found?.kind === 'file' || D.hv.hv?.found?.kind === 'web') && D.hv.hv.state === 'ok') {
      const z = hvZoom();
      const next = hvZoomNext(z, step, fine);
      if (next !== z) { D.store.lookSet(D.hv.HV_Z_KEY, String(next)); D.hv.hvPost({ cmd: 'zoom', z: next }); }
      hvZoomShow(next);
      if (uz) {
        const pct = D.pct(Math.round(next * 100));
        uz.in.dataset.eoTip = D.t(`Увеличить (${pct})`, `Zoom in (${pct})`);
        uz.out.dataset.eoTip = D.t(`Уменьшить (${pct})`, `Zoom out (${pct})`);
        uz.in.disabled = next >= HV_ZOOMS[HV_ZOOMS.length - 1];
        uz.out.disabled = next <= HV_ZOOMS[0];
      }
      if (step) D.ui.toast(D.t(`Масштаб HTML: ${Math.round(next * 100)}\u00a0%`, `HTML zoom: ${Math.round(next * 100)}%`), 1200);
      return;
    }
    // Копия отключилась от расширения — окошко сторожа; фон молчит ~3 с или ответил отказом — на нажатие короткая
    // подсказка (на наведение, step 0, — молча).
    let alive = false;
    try { alive = !!chrome.runtime?.id; } catch {}
    if (!alive) { if (step) D.viewer.updOrphan(); return; }
    let done = false;
    const fail = () => { if (done) return; done = true; if (step) D.ui.toast(D.t('Масштаб: Darhanio не ответил — обновите страницу', 'Zoom: Darhanio didn’t respond. Reload the page'), 3000); };
    const wait = setTimeout(fail, 3000);
    let ask;
    try { ask = chrome.runtime.sendMessage({ type: 'darhanio:zoom', step, fine: !!fine, def: zoomDef() }); } catch { ask = Promise.reject(); }
    // ответ фона — и вызывающему (строка «Масштаб − 100 % +» меню, r25-shrift): { zoom, min, max } или undefined
    return ask.then((r) => {
      clearTimeout(wait);
      if (!r?.zoom) { fail(); return; }
      done = true;
      if (!uz) return r;
      const pct = D.pct(Math.round(r.zoom * 100));
      uz.in.dataset.eoTip = D.t(`Увеличить (${pct})`, `Zoom in (${pct})`);
      uz.out.dataset.eoTip = D.t(`Уменьшить (${pct})`, `Zoom out (${pct})`);
      uz.in.disabled = !!r.max;
      uz.out.disabled = !!r.min;
      return r;
    }, () => { clearTimeout(wait); fail(); });
  }
  /* r20-masshtab: пункты масштаба — то же, что лупы (шаг
     5 %; клавиши Chrome — серым справа), и «Скрыть / Показать колонки» (feat/uizoom-2.js, colsSet). У луп правой кнопкой
     масштаб сверху, черта, колонки — везде одним списком (r21-lenta-menu: меню луп, «Масштаб» ленты в uizoom-2.js). */
  const MOD = /Mac|iP/.test(navigator.platform) ? '⌘' : 'Ctrl ';
  // значки пунктов — по имени (D.icon.add, без innerHTML): лупы те же, что у кнопок, 16 px; 'uz-in' — и у «Масштаб» в меню ленты
  D.icon.add('uz-in', UZ_ICON(true, 16));
  D.icon.add('uz-out', UZ_ICON(false, 16));
  D.icon.add('uz-100', UZ_ICON(false, 16).replace('M8 11h6', ''));
  D.icon.add('uz-cols', '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<path d="M5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-11A2.5 2.5 0 0 1 5.5 4z M8.5 4v16M15.5 4v16"/></svg>');
  /* сброс масштаба вкладки (пункт меню,
     ⌘0 — feat/html-menu.js) — к масштабу этого человека по умолчанию: метка darhanio.zoom.def (новому 130 %, core/store.js
     NEW_LOOK; её же читает zoom.js), без метки — 100 %, как было. Файл или окно HTML сбрасываются к своим 100 % (hvZoomNext). */
  const zoomDef = () => { const z = parseFloat(D.store.get('darhanio.zoom.def')); return z >= HV_ZOOMS[0] && z <= HV_ZOOMS[HV_ZOOMS.length - 1] ? z : 1; };
  const resetTo = () => ((D.hv.hv?.state !== 'ok' && D.hvw.hvWins.get(D.hvw.hvwLast)) || ((D.hv.hv?.found?.kind === 'file' || D.hv.hv?.found?.kind === 'web') && D.hv.hv.state === 'ok') ? 1 : zoomDef());
  const zoomItems = () => [
    { id: 'zin', icon: 'uz-in', label: D.t('Увеличить', 'Zoom in'), value: `${MOD}+`, run: () => uiZoomAsk(1, true) },
    { id: 'zout', icon: 'uz-out', label: D.t('Уменьшить', 'Zoom out'), value: `${MOD}−`, run: () => uiZoomAsk(-1, true) },
    { id: 'z100', icon: 'uz-100', label: D.pct(Math.round(resetTo() * 100)), value: `${MOD}0`, run: () => uiZoomAsk('reset') },
  ];
  /* r25-shrift: масштаб в меню — одной строкой «Масштаб − 100 % +», как «Размер» у «Шрифт ленты ›» (stepRow,
     feat/pole-menu.js): «−» и «+» — шаг 5 %, как лупы; число — вернуть умолчание (resetTo); щелчки меню не
     закрывают. Было — три пункта «Увеличить ⌘+», «Уменьшить ⌘−», «100 % ⌘0» (zoomItems — остались для клавиш в
     подсказках). Значок — лупа (у «Шрифт ленты ›» — «Aa»). Масштаб Chrome — у фона (uiZoomAsk(0) при сборке строки), до
     ответа — последний известный. Строку ставит build меню масштаба (feat/uizoom-2.js zoomBuild). */
  let zNow = 0, zLo = false, zHi = false;
  function zoomRow() {
    let row = null;
    if (!zNow) zNow = Math.round(resetTo() * 100);
    const take = (r) => { if (r?.zoom) { zNow = Math.round(r.zoom * 100); zLo = !!r.min; zHi = !!r.max; } if (row?.isConnected) row.eoLang?.(); };
    const ask = (step, fine) => Promise.resolve(uiZoomAsk(step, fine)).then(take, () => {});
    row = D.pole.stepRow({ label: D.t('Масштаб', 'Zoom'), icon: D.icon('uz-in'), title: D.t('Масштаб страницы', 'Page zoom'),
      tips: [`${D.t('Уменьшить', 'Zoom out')} ${MOD}−`, `${D.t('Увеличить', 'Zoom in')} ${MOD}+`], get: () => zNow,
      step: (d) => ask(d || 'reset', !!d), min: () => (zLo ? zNow : 0), max: () => (zHi ? zNow : Infinity), def: Math.round(resetTo() * 100), fmt: (n) => D.pct(n) });
    ask(0);
    return row;
  }
  const colsItem = () => {
    const off = D.uizoom.colsOff();
    return { id: 'cols', icon: 'uz-cols', label: off ? D.t('Показать колонки', 'Show columns') : D.t('Скрыть колонки', 'Hide columns'),
      tip: D.t('Лупы и закладки', 'Zoom and bookmarks'), run: () => D.uizoom.colsSet(!off) };
  };
  function zoomMenu(e, b) {
    // r21-lenta-menu: тот же список, что «Масштаб» в меню ленты (feat/uizoom-2.js zoomMenuItems): масштаб, черта, колонки
    D.menu.open({ id: 'uz', at: { x: e.clientX, y: e.clientY }, anchor: b, head: D.t('Масштаб', 'Zoom'), items: D.uizoom.zoomMenuItems(), build: D.uizoom.zoomBuild });
  }
  function hvZoomShow(z) {
    if (!D.hv.hv?.pct) return;
    D.hv.hv.pct.textContent = D.pct(Math.round(z * 100));
    const [o, i] = [D.hv.hv.bar.querySelector('[data-eo-hv="zout"]'), D.hv.hv.bar.querySelector('[data-eo-hv="zin"]')];
    if (o) o.disabled = z <= HV_ZOOMS[0];
    if (i) i.disabled = z >= HV_ZOOMS[HV_ZOOMS.length - 1];
  }
  /* WF2 09.12 (лупы, п. 4): кнопка панели — из памяти D.qsAll по селектору обеих надписей (Показать и Скрыть, SB_ANY), а
     нужная надпись сверяется на каждом кадре по 1–2 узлам. Было — document.querySelector(SHOW_SB) каждый кадр: при
     открытом меню кнопки «Показать…» нет, и поиск обходил весь документ (80 тыс. узлов на lenta-4000). Память не видит
     смены aria-label на месте (не в QS_ATTR, core/ns.js), но узел с любой из двух надписей в списке уже есть — смену
     надписи ловит matches(SHOW_SB); пришёл или ушёл такой узел вне ленты — память сбрасывается сама. */
  const SB_ANY = 'button:is([aria-label="Показать боковую панель"], [aria-label="Скрыть боковую панель"], [aria-label="Show sidebar"], [aria-label="Hide sidebar"], [aria-label="Open sidebar"], [aria-label="Close sidebar"])';
  const RG_OPEN = `:is(${SEL.sideTop}) :is([role="radiogroup"], [data-compact-mode-switcher])`; // переключатель «чат | код» в шапке открытого меню (с рельсом — в .df-top-row; — и обёртка claude.ai, как limits-days)
  const SIDE_OPEN = 'aside.dframe-sidebar:not([data-eo-rail]), aside[data-app-frame-sidebar]:not([data-shut] > *)'; // открытое меню (рельс уже 80 px метит nav.js)
  // повтор: в живой новой оболочке claude.ai левая панель — aside[data-app-frame-sidebar] без класса dframe-sidebar
  // (стили _lvj0s), свёрнута — у родителя [data-shut] (ширина 0, панель выезжает поверх). Без неё лупы при открытом меню
  // пропадали: переключатель в шапке не искался. SIDE_ANY — та же панель в любом виде (держим колонку луп на переезде).
  const SIDE_ANY = 'aside.dframe-sidebar, aside[data-app-frame-sidebar]';
  /* пока левая панель сворачивается или разворачивается, кнопки-якоря нет
     ни в каком виде (aside сузился меньше 80 px — метка рельса, а кнопки «Показать…» ещё нет; или наоборот). Колонка луп в
     это время стоит на прежнем месте и переезжает, как только якорь встал; прячется, только если якоря нет дольше
     UZ_HOLD (панели нет совсем — другая страница). Таймер будит кадр: в покое кадров может не быть. */
  const UZ_HOLD = 2000;
  let uzLostAt = 0; // когда пропал якорь при видимой колонке; 0 — якорь есть
  /* круг 2: левая панель выехала поверх — прячем не только колонку луп (uzPlace), но и наши фиксированные
     элементы у левого края, что легли под неё: поднятие слоя панели (CSS 45-nav) держится на классах claude.ai и на новой
     вёрстке не срабатывает. Рамки — до записей кадра.
     После 0.8.533 (срез peekCut): целиком — только SEL.sideHide (карточка «Продолжить»); тянулки и «Свернуть» за
     «+» срезает peekCut по рамке панели (sideBox — запасная к рамке шторки peekQ): широкая тянулка, задевшая панель
     краем, видна вне панели, и мерить её до fullView (он двигает её позже) не нужно. */
  const sideHidden = new Set();
  let sideC; // рамка панели (sideBox): undefined — в этой задаче ещё не мерили; null — панели над краем нет
  let nearCols = false; // nearPaint: прошлый кадр яркости был при скрытых колонках (eo-cols-off)
  function uiZoomButtons() {
    const cv = sideBox();
    // Они все — дети body (chatday, fullview, dock): обход детей body, не поиск по документу каждый кадр.
    const hide = cv ? [...document.body.children].filter((e) => e.matches(SEL.sideHide)).map((e) => [e, e.getBoundingClientRect()]) : [];
    uzPlace();
    const on = new Set();
    for (const [e, q] of hide) if (q.width && q.left < cv.right && q.right > cv.left && q.top < cv.bottom && q.bottom > cv.top) on.add(e);
    for (const e of sideHidden) if (!on.has(e)) e.classList.remove('eo-uz-under');
    for (const e of on) if (!e.classList.contains('eo-uz-under')) e.classList.add('eo-uz-under');
    sideHidden.clear();
    for (const e of on) sideHidden.add(e);
  }
  const uzUnder = (on) => { if (uz.box.classList.contains('eo-uz-under') !== on) uz.box.classList.toggle('eo-uz-under', on); };
  function uzPlace() {
    let sb = D.qsAll(SB_ANY).find((e) => e.isConnected && e.matches(SHOW_SB)) || null;
    let r = sbNoPeek(sb, sb?.getBoundingClientRect()); // «подглядывание» кнопку увеличивает — колонке луп место прежнее
    // меню открыто (кнопки «Показать…» нет) — «+» справа от ряда его шапки
    // (кнопка панели · «45% week» · переключатель), по центру ряда; вид и размер — от кнопки панели в этой шапке.
    // «Подглядывание» (меню выехало при наведении) — не «открыто»: кнопка «Показать…» видна, ветка ниже прячет лупу.
    let side = null;
    if (!(r?.width && r.height)) {
      // WF2: переключатель — внутри aside из памяти D.qsAll (aside маленький), не querySelectorAll по всему документу.
      let rg = null;
      for (const a of D.qsAll('aside')) {
        if (!a.isConnected || !a.matches(SIDE_OPEN)) continue;
        rg = [...a.querySelectorAll(RG_OPEN)].find((e) => e.getBoundingClientRect().width) || null;
        if (rg) break;
      }
      // кнопка панели — в .df-titlebar, переключатель с рельсом — в .df-top-row: в новой шапке claude.ai
      // (header[data-sidebar-top-bar], флаг navHeader) кнопка — в той же шапке, без .df-sidebar-hover-reveal (как limits-days);
      // в живой оболочке (повтор) — прямой ребёнок aside (слот controls), не в шапке
      sb = rg?.closest(SEL.sideTop)?.querySelector(D.hv.HIDE_SB) || rg?.closest('aside')?.querySelector(`.df-sidebar-hover-reveal button, :scope > ${D.hv.HIDE_SB}`);
      r = sb?.getBoundingClientRect();
      if (rg && r?.width && r.height) side = { g: rg.getBoundingClientRect(), tx: D.limits.ancestorShiftX(rg), a: rg.closest('aside') };
    }
    // Меню свёрнуто, но выехало поверх (шире 80 px, sidebarRail) — кнопки под ним не показываем.
    // WF1 09.12: список aside — память D.qsAll (узлы вне ленты), не поиск по документу каждый кадр.
    const open = !side && D.qsAll('aside').some((a) => { const w = a.getBoundingClientRect(); return asideW(a) >= 80 && r && w.left <= r.left && w.right > r.left; });
    const show = !!(r?.width && r.height) && !open;
    peekOverSet(show && !side ? r : null); // шторка поверх полосы — полоса скрыта (CSS 46г)
    // якоря нет, а левая панель есть (переезжает) — колонка стоит, как стояла (UZ_HOLD выше).
    if (!show && !open && uz && !uz.box.hidden && D.qsAll('aside').some((a) => a.isConnected && a.matches(SIDE_ANY))) {
      const now = performance.now();
      if (!uzLostAt) { uzLostAt = now; setTimeout(() => D.loop.schedule(), UZ_HOLD + 50); }
      // Колонка стоит, но панель могла выехать на неё (или уехать) — видимость по её нынешней рамке (круг 2).
      if (now - uzLostAt < UZ_HOLD) { const q = uz.box.getBoundingClientRect(); uzUnder(sideOver(q.left, q.top, q.bottom, q.right)); return; }
    }
    uzLostAt = 0;
    // меню свёрнуто (/code) — полоса слева своего размера при любом масштабе (раздел 6, stripSet). Выключено
    //
    // при масштабе вкладки 150 % zoom полосы делал кнопку панели, лупы и закладки на треть мельче (28 → 18,7 px) —
    // полоса снова в масштабе вкладки, как до 1a19b02.
    const strip = false;
    if (strip !== html.classList.contains('eo-strip-k') || (strip && html.style.getPropertyValue('--eo-strip-k') !== String(Math.round((stripDef / stripZ) * 10000) / 10000))) {
      stripSet(strip);
      r = sbNoPeek(sb, sb.getBoundingClientRect()); // кнопка панели — в полосе: её место после смены zoom
    }
    if (!show) { if (uz && !uz.box.hidden) uz.box.hidden = true; D.hv.uzShift = 0; uzSbDx(0); uzSbZ(1); D.uizoom.uiZoomPad(0); uzRim(null); return; }
    // Цвет — как у значка панели: у Claude цвет задан на svg. WF2 09.12
    // (лупы, доводка): читаем здесь, до наших записей этого кадра (uzSbZ, uzSbDx на <html>, отступ шапки, стиль колонки) —
    // после замеров кнопки выше стиль уже чистый, чтение ничего не пересчитывает. Было — в конце, после записей: запись на
    // <html> и тут же чтение пересчитывали стили всего документа. Кеш по ключу (первая версия WF2) снят: держал старый
    // цвет (#b8b6ae вместо --eo-dim — сравнение снимков с main), не видел темы claude.ai и переходов цвета.
    const uzCol = sb.matches(':hover') ? null : getComputedStyle(sb.querySelector('svg') || sb).color;
    // Кнопку панели сдвигаем к оси колонки сами (uzSbDx) — её прежнее место: без нашего сдвига (px страницы).
    const sbX = r.left - (side ? 0 : uzSbDxPx());
    // полный просмотр — панель 1 (кнопка панели с числом недели, лупы, номера HTML) размером с панель 2 (столбик
    // кнопок шапки справа, uzHeadSize): кнопку панели увеличиваем scale (не zoom: место и сдвиг не меняются), лупы — размер,
    // шаг и значок его кнопок. Столбика нет — как было, от кнопки панели.
    const hs = side ? null : uzHeadSize();
    const f0 = html.classList.contains('eo-sb-z') ? parseFloat(html.style.getPropertyValue('--eo-sb-z')) || 1 : 1;
    const f = hs ? hs.w / (r.width / f0) : 1;
    if (Math.abs(f - f0) > 0.005) { uzSbZ(f); r = sbNoPeek(sb, sb.getBoundingClientRect()); }
    if (!uz) {
      const box = document.createElement('div');
      box.className = 'eo-uz';
      const mk = (plus) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', plus ? D.t('Увеличить', 'Zoom in') : D.t('Уменьшить', 'Zoom out'));
        b.dataset.eoTip = plus ? D.t('Увеличить (+5\u00a0%)', 'Zoom in (+5%)') : D.t('Уменьшить (−5\u00a0%)', 'Zoom out (−5%)');
        b.innerHTML = UZ_ICON(plus);
        b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); uiZoomAsk(plus ? 1 : -1, true); });
        b.addEventListener('pointerenter', () => uiZoomAsk(0));
        b.addEventListener('contextmenu', (e) => { if (e.shiftKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); zoomMenu(e, b); });
        return b;
      };
      // число недели — в самом значке панели (раздел 12, weekCorner), в колонке его больше нет.
      uz = { box, in: mk(true), out: mk(false), dd: D.hv.hvtDdMake() };
      for (const b of [uz.in, uz.out, uz.dd]) { b.setAttribute('data-eo-near', ''); box.append(b); }
      D.hv.hvtDdShow(D.dock.onCode() && D.hv.hvTileList().length > 0); // номера HTML — подменю под лупами
      document.body.append(box);
      signal.addEventListener('abort', () => { box.remove(); uz = null; D.uizoom.uiZoomPad(0); uzRim(null); uzSbZ(1); });
    }
    // Вид — как у кнопки панели: её классы (цвет, наведение, скругление) и размер., повтор: в живой новой оболочке
    // у кнопки ещё класс места из CSS-модуля claude.ai (`_lvj0z`: position absolute !important, отступы слота, opacity .7) —
    // лупы с ним горели в покое 0.7 вместо 0.3 (сторож косяков, п. 2); хэш-классы модулей (`_` + буквы, цифры) не берём.
    for (const b of [uz.in, uz.out, uz.dd]) if (b.dataset.cls !== sb.className) { b.dataset.cls = sb.className; b.className = `${sb.className.split(' ').filter((c) => !/^_[a-z0-9]+$/i.test(c)).join(' ')} eo-uz-btn${b === uz.dd ? ' eo-hvt-dd' : ''}`; }
    if (uz.dd.classList.contains('eo-on') !== D.hv.hvtDdIsOpen()) uz.dd.classList.toggle('eo-on', D.hv.hvtDdIsOpen());
    const st = uz.box.style;
    // Поле ввода снизу: кнопка панели — в ряд с шапкой чата, под шапкой линия. Лупу
    // опускаем под линию: от линии до лупы такой же зазор, как от значка панели до линии. Иначе — 6px под кнопкой.
    const g = hs ? hs.gap : 6; // шаг колонки: зазор между кнопками (px страницы)
    let top = r.bottom + g, left = side ? r.left : sbX, underBar = false;
    // Обычный чат (/new, /chat): шапка claude.ai — main[data-page] > header, значок кнопки — span, не svg.
    // WF1 09.12: шапка — из памяти со сверкой и запасным поиском, как в titleButtons (feat/header.js: память не видит смены class)
    const bar = D.qsAll(SEL.title).find((e) => e.isConnected && e.matches(SEL.title)) || document.querySelector(SEL.title) || document.querySelector('main[data-page] > header');
    const tb = !html.classList.contains('eo-dock') && bar?.getBoundingClientRect();
    const ink = (sb.querySelector('svg') || sb.firstElementChild)?.getBoundingClientRect();
    if (side) {
      // Меню открыто: по вертикали — центр «+» на центре ряда «кнопка панели · week · переключатель» («по центру вот
      // этих элементов»: середина между верхом и низом кнопки панели и переключателя; «week» раздел 13 ставит по центру
      // переключателя); по горизонтали — посередине поля между краем меню и текстом ленты (ниже), но не ближе
      // 6 px (тот же зазор, что между «+» и «−») к рамке переключателя или краю меню, что правее: «+» за краем меню, не на
      // нём (снимок 1, кружок 1). Шапка меню въезжает анимацией — вычитаем сдвиг предков и ставим туда, где она встанет.
      const a = side.a.getBoundingClientRect();
      const ax = side.a.firstElementChild ? D.limits.ancestorShiftX(side.a.firstElementChild) : 0;
      left = Math.round((Math.max(side.g.right - side.tx, a.right - ax) + 6) * 10) / 10;
      const cy = (Math.min(r.top, side.g.top) + Math.max(r.bottom, side.g.bottom)) / 2;
      top = Math.round((cy - r.height / 2) * 10) / 10;
    } else if (tb?.height && ink?.height && tb.top <= r.top + r.height / 2 && tb.bottom > ink.bottom && tb.bottom - ink.bottom < 80) {
      top = tb.bottom + (tb.bottom - ink.bottom) - (r.height - ink.height) / 2; // значок в кнопке-лупе — по центру
      underBar = true;
    }
    const k = stripK();
    let wu = r.width, hu = r.height;
    if (k !== 1) {
      // полоса с zoom — места в её единицах (= как при стандартном масштабе). Кнопка панели и лупы — в полосе
      // (их размер / k — стандартный), шапка — нет: её низ в единицах полосы — tb.bottom / k. Лупа там же, где при
      // стандартном масштабе, но не выше линии шапки (крупный масштаб опускает линию — лупа на неё не залезает).
      wu = r.width / k; hu = r.height / k;
      left = Math.round((sbX / k) * 10) / 10;
      if (!underBar) top = r.bottom / k + g / k;
      else {
        const gap = tb.bottom - ink.bottom / k - (hu - ink.height / k) / 2;
        top = Math.max(tb.bottom, tb.bottom / k) + gap;
      }
      top = Math.round(top * 10) / 10;
    }
    // в чате кода колонка — посередине между краем чата и текстом ленты, не левее прежнего
    // места. В обычном чате (/new, /chat) текст сам отступает от лупы (uzRim) — там как было. uzMid — px страницы,
    // left — в единицах полосы, uzShift — px страницы.
    const left0 = left;
    // при HTML «Рядом с чатом» поле левее текста — это панель просмотра; колонка уезжала на её середину и
    // пряталась под панелью (hvArea ставит панель правее колонки, только пока та у края) — колонка остаётся у края;
    // замер uzMid идёт и тогда (по нему поле под закладки, bmPadFit).
    if (D.dock.onCode()) { const mid = D.uizoom.uzMid(r.width); if (mid != null && mid / k > left && !html.classList.contains('eo-hv-side')) left = Math.round((mid / k) * 10) / 10; }
    D.hv.uzShift = (left - left0) * k;
    // Снимок 293:
    // кнопка панели с числом недели — на той же оси, что лупы, закладки и номера (колонка ушла на середину поля).
    uzSbDx(side ? 0 : D.hv.uzShift / k);
    // «И на текст тогда эта лупа не будет залезать»: название сессии в шапке чата стоит в том же ряду — если начинается
    // левее правого края «+», сдвигаем его вправо (лупу не двигаем). Нет наезда — сдвиг 0.
    // WF2 09.12 (лупы, п. 2): отступ — на шапке чата (uiZoomPad, uizoom-2.js), не на <html>; h2 — в той же шапке bar
    // (память D.qsAll выше), а не поиском по документу.
    let pad = 0;
    const h2 = side && !html.classList.contains('eo-full') && bar?.matches(SEL.title) ? bar.querySelector('h2, h1') : null; // h1 — «New session» новой сессии /code // не false: false?.x() падает
    const q = h2?.getBoundingClientRect();
    if (q?.width && q.top < top + r.height && q.bottom > top) {
      const cur = D.uizoom.uiZoomPadPx(bar);
      pad = Math.max(0, Math.ceil(left + r.width + 6 - (q.left - cur)));
    }
    D.uizoom.uiZoomPad(pad, bar);
    if (hs) hu = hs.h / k;
    const v = { left: `${left}px`, top: `${top}px`, '--eo-uz-w': `${wu}px`, '--eo-uz-h': `${hu}px` };
    v['--eo-uz-g'] = hs ? `${Math.round((g / k) * 10) / 10}px` : '';
    v['--eo-uz-i'] = hs ? `${Math.round((hs.i / k) * 10) / 10}px` : '';
    if (uzCol != null) v['--eo-uz-c'] = uzCol; // цвет значка панели — прочитан выше, до записей
    let moved = uz.box.hidden;
    for (const [k, x] of Object.entries(v)) {
      const old = st.getPropertyValue(k);
      if (old === x) continue;
      if (x) st.setProperty(k, x); else st.removeProperty(k);
      if (k !== '--eo-uz-c' && st.getPropertyValue(k) !== old) moved = true;
    }
    // После переезда колонки старая рамка до секунды гасила подсветку у нового места. Перемеряем и при неподвижной мыши.
    if (moved) nearAsk(true);
    if (uz.box.hidden) uz.box.hidden = false;
    //
    // свёрнутая панель claude.ai выезжает поверх колонки не шириной aside (он остаётся рельсом 32 px — проверка open выше
    // её не видит), а своим телом .dframe-sidebar-body (#frame-peek-popover: «подглядывание», «Показать…» в узком окне,
    // шторка). Колонка под ним — не видна вовсе (CSS 45-nav, eo-uz-under), а не только ниже слоем: на сборке claude.ai
    // человека слой панели оказался ниже нашего z-index 30. Место и поля колонки не трогаем — лента и закладки не скачут.
    // Рамка панели — прочитана до записей (sideBox); высота колонки — три кнопки с шагом, без замера после записей.
    uzUnder(!side && sideOver(left * k, top * k, (top + 3 * hu) * k, (left + wu) * k));
    uzRim(side ? null : r); // меню открыто — лупа не над колонкой, поле колонки не трогаем
  }
  /* обычный чат (/new, /chat), меню скрыто — лупа стоит над колонкой у её левого края. При узкой колонке (правая
     панель открыта) текст ленты начинался с x ≈ 24 и уходил под лупу (12…40). Поле колонки claude.ai (--rim: лента
     и поле ввода, с обеих сторон) делаем до правого края лупы: текст правее её на рамку ленты (--gutter, 8 px). Широкая
     колонка — лента по центру, поле её не сдвигает. Шапку --rim не двигает, лупа (по кнопке в шапке) стоит на месте. */
  function uzRim(r) {
    const m = r && document.querySelector('main[data-page]')?.getBoundingClientRect();
    const px = m?.width && r.left >= m.left - 1 && r.left < m.right ? Math.min(64, Math.ceil(r.right - m.left)) : 0;
    const v = px > 12 ? `${px}px` : '';
    if (html.style.getPropertyValue('--eo-uz-rim') === v) return;
    if (v) html.style.setProperty('--eo-uz-rim', v); else html.style.removeProperty('--eo-uz-rim');
    html.classList.toggle('eo-uz-rim', !!v);
  }
  /* Сдвиг кнопки «Показать боковую панель» к оси колонки луп (снимок 293): dx — в её единицах (у неё zoom полосы, CSS 46б),
     CSS 46в — translate. uzSbDxPx — нынешний сдвиг в px страницы (замер места кнопки — без него). */
  const uzSbDxPx = () => (html.classList.contains('eo-sb-dx') ? (parseFloat(html.style.getPropertyValue('--eo-sb-dx')) || 0) * stripK() : 0);
  // увеличение кнопки панели в полном просмотре (CSS 46в, scale от левого верхнего угла); 1 — снять.
  function uzSbZ(f) {
    const on = Math.abs(f - 1) > 0.005;
    const v = on ? String(Math.round(f * 1000) / 1000) : '';
    if (html.style.getPropertyValue('--eo-sb-z') !== v) { if (v) html.style.setProperty('--eo-sb-z', v); else html.style.removeProperty('--eo-sb-z'); }
    if (html.classList.contains('eo-sb-z') !== on) html.classList.toggle('eo-sb-z', on);
  }
  /*
     «подглядывание» — кнопка панели с числом недели размером с кнопки переключателя «чат | код» той же шапки и по их
     середине по высоте. Включает CSS 46в (только пока панель выехала, --eo-q-peek); здесь — размер и сдвиг: scale от
     левого верхнего угла (место слева то же), translate по высоте; scale полного просмотра (uzSbZ) на это время
     заменяется; сдвиг — transform, не translate: translate кнопки держит сдвиг к оси колонки (CSS 46в, eo-sb-dx).
     Переключатель не меряется (панель скрыта до показа) — прежние значения. */
  // Функции, не const: шаги кадра (STEPS) могут позвать их раньше, чем дойдёт до этой строки.
  function peekOpen() { return !!document.querySelector(SEL.peekOpen); }
  /* (кадры, v8): шторка свёрнутого меню (#frame-peek-popover, role=dialog) — внутри .epitaxy-root, а он
     position: fixed — свой контекст наложения: её z-index (59, r24-prosvet) действует только внутри него, и наша полоса
     слева на body (лупы, «Файлы чата», закладки, номера HTML; z-index 25–30) всё равно лежала поверх шторки и «+» у
     «Новой сессии» — и во вкладке (aside без класса), и в приложении. Поднять шторку над body нельзя, не подняв весь
     claude.ai над нашими слоями, — поэтому, пока шторка выехала над осью полосы (не inert, видна), метка eo-peek-over
     прячет полосу (CSS 46г, visibility: места и замеры те же, лента не дёргается); фокус со спрятанной кнопки снимаем.
     Свёрнуто — метка data-eo-rail или ширина aside меньше 80 (как themes.js leftPanel): метку ставит только nav.js
     sidebarRail и только у aside.dframe-sidebar, а во вкладке класса нет с загрузки (ревью). Уход: claude.ai
     ставит inert в начале анимации — пока анимация шторки идёт и рамка на оси, метка держится; пока идёт (уход или
     выезд с −100 %) — проход повторяем кадром, иначе мутаций нет и последний вид не дошёл бы. */
  /* круг 2 (кадры r42-shtorka-knopki: поверх шторки ещё тянулка .eo-grip и «Свернуть» .eo-plead — fixed на body,
     z-index 51–52; на 1000 «поле» в замерах — скруглённый угол шторки, поле claude.ai под ней): не список классов, а
     рамки — каждый наш слой на body (класс eo-*, не static, ниже наших окон --eo-z-float) срезаем по рамке шторки
     (clip-path с дыркой, evenodd, в % своей рамки): шторка как будто выше, остальное на месте, щелчок в дырке — шторке;
     поле ввода не трогаем — оно в слое claude.ai и шторку не задевает. Полоса (PEEK_HIDE) — метка выше. Закрыли — срез
     снят. Срез — отдельный шаг peekCut после lentaFade (ревью: fullView двигает «Свернуть» и тянулку позже
     uiZoomButtons — дырка ложилась по рамке прошлого прохода); рамку шторки peekOverSet запоминает в peekQ. Дырка — вся
     шторка в % рамки слоя, внешний контур с запасом 100vmax: тень и обводка фокуса вне шторки не режутся, над шторкой —
     да. Слой со своим clip-path (не наш срез) не трогаем. Повтор кадром — не дольше PEEK_MOVE_MS с начала движения (как
     lpArm в feat/themes.js); бесконечная анимация шторки — не движение (метку не держит, цикл не крутит, счёт сброшен);
     конец перехода самой шторки — ещё проход. */
  const PEEK_HIDE = '.eo-uz, .eo-hvt, .eo-hvt-tip, .eo-bmc, .eo-bmz, .eo-bm-ui, .eo-bm-prev, .eo-hvp-pop, .eo-hvt-card'; // CSS 46г
  const PEEK_MOVE_MS = 600;
  let peekRaf = 0, peekMoveT = 0, peekZTop = 0, peekQ = null;
  const peekCut = new Set(), peekEnd = new WeakSet();
  function peekOverSet(r) {
    let on = false, moving = false, q = null;
    const x = r?.width ? r.left + r.width / 2 : NaN;
    for (const a of D.qsAll('aside')) {
      if (!a.isConnected || !(a.hasAttribute('data-eo-rail') || asideW(a) < 80)) continue;
      const p = a.querySelector(SEL.leftPeek);
      if (!p) continue;
      if (!peekEnd.has(p)) {
        peekEnd.add(p);
        const end = (ev) => { if (ev.target === p) D.loop.schedule(); };
        for (const t of ['transitionend', 'animationend']) p.addEventListener(t, end, { signal });
      }
      const run = p.getAnimations().some((n) => n.playState === 'running' && n.effect?.getComputedTiming?.().iterations !== Infinity);
      moving ||= run;
      if ((p.inert && !run) || !p.checkVisibility({ visibilityProperty: true })) continue;
      const b = p.getBoundingClientRect();
      if (!b.width) continue;
      q ||= b;
      if (b.left <= x && b.right > x) { on = true; q = b; break; }
    }
    peekQ = q;
    const now = performance.now();
    if (!moving) peekMoveT = 0;
    else if (!peekMoveT) peekMoveT = now;
    if (moving && now - peekMoveT < PEEK_MOVE_MS && !peekRaf) peekRaf = requestAnimationFrame(() => { peekRaf = 0; D.loop.schedule(); });
    if (html.classList.contains('eo-peek-over') === on) return;
    html.classList.toggle('eo-peek-over', on);
    if (on && document.activeElement?.closest?.(PEEK_HIDE)) document.activeElement.blur();
  }
  // Срез наших слоёв на body по рамке шторки q (null — шторки нет: срезы сняты).
  function peekCutSet(q) {
    const now = new Set();
    if (q) {
      peekZTop ||= parseFloat(getComputedStyle(html).getPropertyValue('--eo-z-float')) || 60; // css/00-tokens.css
      for (const e of document.body?.children || []) {
        if (!e.classList || ![...e.classList].some((c) => c.startsWith('eo-')) || e.matches(PEEK_HIDE)) continue;
        const b = e.getBoundingClientRect();
        const L = Math.max(b.left, q.left), R = Math.min(b.right, q.right), T = Math.max(b.top, q.top), B = Math.min(b.bottom, q.bottom);
        if (R - L < 1 || B - T < 1) continue;
        const c = getComputedStyle(e);
        if (c.position === 'static' || +c.zIndex >= peekZTop || (c.clipPath !== 'none' && !peekCut.has(e))) continue;
        const px = (v) => `${Math.round(((v - b.left) / b.width) * 1e4) / 100}%`, py = (v) => `${Math.round(((v - b.top) / b.height) * 1e4) / 100}%`;
        const [x1, x2, y1, y2] = [px(q.left), px(q.right), py(q.top), py(q.bottom)], a = '-100vmax', z = 'calc(100% + 100vmax)';
        e.style.clipPath = `polygon(evenodd, ${a} ${a}, ${z} ${a}, ${z} ${z}, ${a} ${z}, ${a} ${a}, ${x1} ${y1}, ${x2} ${y1}, ${x2} ${y2}, ${x1} ${y2}, ${x1} ${y1})`;
        now.add(e);
      }
    }
    for (const e of peekCut) if (!now.has(e)) e.style.removeProperty('clip-path');
    peekCut.clear();
    for (const e of now) peekCut.add(e);
  }
  // Рамка — шторка свёрнутого меню (peekQ, по классам claude.ai) или, если её нет, выехавшая панель по геометрии
  // (sideBox: вкладка без классов, панель узкого окна): наши слои на body под ней срезаны так же.
  function peekCutStep() { peekCutSet(peekQ || sideBox()); }
  D.onStart(() => D.step('peekCut', peekCutStep, { after: 'lentaFade' }));
  signal.addEventListener('abort', () => { cancelAnimationFrame(peekRaf); html.classList.remove('eo-peek-over'); peekCutSet(null); });
  /* левая панель claude.ai над полосой x…x1 на высоте y0…y1 (px страницы). Круг 2 (ревью: claude.ai
     перестроили — на снимках человека 295, 302 в шапке «Code» вместо нашего «N% week»): без имён классов claude.ai. Что
     нарисовано в точке левого края (x 64 — правее рельса, середина окна), кроме нашего на body: лежит в панели
     (SEL.sideCover — aside, nav, роль navigation) — рамка панели = самый внешний её узел, что содержит точку (тело
     выезжает за узкий aside-рельс). Закрытое тело — inert: мимо elementsFromPoint (как pointer-events: none).
     Закреплённая панель колонке не мешает: колонка и наши элементы за её краем, рамки не пересекаются. Рамка — одна на
     задачу (кадр цикла: колонка луп, номера HTML, закладки), сбрасывается микрозадачей: отдельный проход закладок при
     прокрутке меряет свежую.
     Круг 3 (ревью Astra, Claude): в точке — весь список слоёв, не первый чужой (чужое меню над панелью); три высоты —
     промежуток между разделами списка панели не даёт null.
     Круг 4 (ревью Astra, Claude): рамка — всё тело панели, а не список в нём (роль navigation бывает только у списков):
     от узла в панели вверх, пока предок содержит точку и прижат к левому краю окна (left ≈ 0), до узла во всю ширину
     окна (обёртка страницы). Узел в панели, что к краю не прижат (чужое меню с ролью navigation), — не панель.
     Закреплённая — по геометрии, не по надписи кнопки (в узком окне панель, открытая щелчком, без «Показать…»):
     за её краем узел колонки чата начинается у самого края, и ничего, кроме обёрток во всю ширину окна, не уходит
     под панель.
     Круг 5 (ревью Astra): шторка меню в окне ≤ 600 px — тело во всю ширину окна, отсев обёрток его не берёт, а список
     в нём с отступом 8 px не прижат к краю: видимая шторка (SEL.sideSheet) в точке — рамка она сама, до отсева, без
     проверки «закреплена» (под шторкой всё). */
  /* (lenta-4000, пишется ответ: sideBox 16 мс на кадр — elementsFromPoint перебирает все строки ленты): итог
     помним, как paneRects (feat/bookmarks-3.js): то же окно, вне строк ленты ничего не менялось (D.outN, core/ns.js —
     панель, шторка, inert приходят туда) и прошло меньше SIDE_TTL — точек не ищем, рамку берём у того же узла заново.
     Найденное, когда ключ уже держался SIDE_TTL (since), верно, пока ключ тот же — как paneMemo (feat/bookmarks-3.js):
     иначе на наборе (полный кадр раз в 1000 мс) срок истекал к каждому кадру. */
  const SIDE_TTL = 1000;
  let sideMemo = null; // { key, since, at, n } — n: узел рамки (панель, шторка) или null — панели над краем нет
  // mv — как у paneMemo: в миг поиска ничего не ехало (D.calm, core/ns.js) и через срок D.moveN тот же — второй раз не ищем.
  const sideKeep = (n) => { sideMemo = { key: sideMemo?.key, since: sideMemo?.since, at: performance.now(), mv: D.calm() ? D.moveN : -1, n }; return (sideC = n ? n.getBoundingClientRect() : null); };
  function sideBox() {
    if (sideC !== undefined) return sideC;
    sideC = null;
    queueMicrotask(() => { sideC = undefined; });
    const key = `${innerWidth}x${innerHeight}|${D.outN}`, m = sideMemo;
    if (m && m.key === key && (performance.now() - m.at < SIDE_TTL || m.at - m.since >= SIDE_TTL || m.mv === D.moveN && D.calm()) && (!m.n || m.n.isConnected)) return (sideC = m.n ? m.n.getBoundingClientRect() : null);
    sideMemo = { key, since: m?.key === key && m.since != null ? m.since : performance.now() };
    const x = 64, W = innerWidth - 2;
    const at = (p, y) => { const q = p.getBoundingClientRect(); return q.left <= 2 && q.right > x && q.top <= y && q.bottom > y && q.right < W ? q : null; };
    for (const f of [0.5, 0.3, 0.7]) { // середина, выше, ниже
      const y = innerHeight * f;
      let pan = null, q = null;
      const seen = new Set();
      for (const e of document.elementsFromPoint(x, y)) {
        if (e.closest(SEL.sideOurs)) continue;
        const sh = e.closest(SEL.sideSheet); // открыта — видна и во всю ширину окна (метка остаётся и после закрытия)
        if (sh && D.overlay.sheetOpen(sh)) return sideKeep(sh);
        const side = e.closest(SEL.sideCover);
        if (!side || seen.has(side)) continue;
        seen.add(side);
        let p = e;
        while (p && !at(p, y)) p = p.parentElement; // первый прижатый к краю предок с точкой
        for (let a; p && (a = at(p, y)); p = p.parentElement) { pan = p; q = a; }
        if (pan) break;
      }
      if (!pan) continue;
      // Закреплена: за краем панели (обёртки во всю ширину окна — мимо) узел начинается у самого края, левее — ни один.
      const x2 = q.right + 4;
      let edge = false, under = false;
      if (x2 < innerWidth) for (const e of document.elementsFromPoint(x2, y)) {
        if (e.contains(pan) || pan.contains(e) || e.closest(SEL.sideOurs)) continue;
        const r = e.getBoundingClientRect();
        if (r.left <= 2 && r.right >= W) continue;
        if (r.left < q.right - 1) under = true; else if (r.left <= q.right + 1) edge = true;
      }
      return sideKeep(edge && !under ? null : pan);
    }
    return sideKeep(null);
  }
  function sideOver(x, y0, y1, x1 = x) {
    const q = sideBox();
    return !!q && q.left <= x1 && q.right > x && q.top < y1 && q.bottom > y0;
  }
  // Место кнопки панели без сдвига «подглядывания» (для колонки луп), px страницы.
  function sbNoPeek(sb, r) {
    if (!r || !html.classList.contains('eo-sb-pk') || !peekOpen() || !sb.matches(SHOW_SB)) return r;
    const k = stripK(), z = parseFloat(html.style.getPropertyValue('--eo-sb-pz')) || 1;
    const f0 = html.classList.contains('eo-sb-z') ? parseFloat(html.style.getPropertyValue('--eo-sb-z')) || 1 : 1;
    const top = r.top - (parseFloat(html.style.getPropertyValue('--eo-sb-pdy')) || 0) * k, w = (r.width * f0) / z, h = (r.height * f0) / z;
    return { left: r.left, top, width: w, height: h, right: r.left + w, bottom: top + h, x: r.left, y: top };
  }
  function peekSbFit() {
    const rs = [...document.querySelectorAll(SEL.peekRadio)].map((e) => e.getBoundingClientRect()).filter((q) => q.width && q.height);
    /* WF1 09.12 (Г3, 3.5): «подглядывание» не выехало и нашей метки нет — делать нечего, кнопку панели не ищем. Её поиск
       (button с aria-label на весь документ) стоил 0,13 мс каждый кадр (lenta-1000). Ниже без изменений: без переключателя
       нужна только уборка метки eo-sb-pk, когда кнопки нет. */
    if (!rs.length && !html.classList.contains('eo-sb-pk')) return;
    const sb = document.querySelector(SHOW_SB);
    if (!sb?.offsetHeight || !rs.length) {
      if (!sb && html.classList.contains('eo-sb-pk')) { html.classList.remove('eo-sb-pk'); html.style.removeProperty('--eo-sb-pz'); html.style.removeProperty('--eo-sb-pdy'); }
      return;
    }
    const k = stripK();
    const top = Math.min(...rs.map((q) => q.top)), bot = Math.max(...rs.map((q) => q.bottom));
    const H = Math.max(...rs.map((q) => q.height));
    const z = H / (sb.offsetHeight * k);
    // Верх кнопки без нашего сдвига по высоте (стоит, пока панель выехала; в её px, у неё zoom полосы).
    const ty = html.classList.contains('eo-sb-pk') && peekOpen() ? parseFloat(html.style.getPropertyValue('--eo-sb-pdy')) || 0 : 0;
    const top0 = sb.getBoundingClientRect().top - ty * k;
    const dy = ((top + bot) / 2 - (top0 + H / 2)) / k;
    const zv = String(Math.round(z * 1000) / 1000), dv = `${Math.round(dy * 10) / 10}px`;
    if (html.style.getPropertyValue('--eo-sb-pz') !== zv) html.style.setProperty('--eo-sb-pz', zv);
    if (html.style.getPropertyValue('--eo-sb-pdy') !== dv) html.style.setProperty('--eo-sb-pdy', dv);
    if (!html.classList.contains('eo-sb-pk')) html.classList.add('eo-sb-pk');
  }
  // размер кнопок столбика шапки справа в полном просмотре (панель 2), px страницы: { w, h, gap, i — значок }; нет — null.
  function uzHeadSize() {
    const te = D.bm.headEnd();
    const hb = D.bm.bmHeadBtns(te).sort((a, b) => a.top - b.top);
    if (!hb.length) return null;
    const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
    const gaps = hb.slice(1).map((q, i) => q.top - hb[i].bottom).filter((d) => d >= 0 && d < 40);
    let i = 0;
    for (const sv of te.querySelectorAll(SEL.btnSvg)) { const q = sv.getBoundingClientRect(); if (q.width > 4) { i = Math.max(q.width, q.height); break; } }
    const w = med(hb.map((q) => q.width)), h = med(hb.map((q) => q.height));
    return { w, h, gap: gaps.length ? med(gaps) : 6, i: i || Math.round(w * 0.7) };
  }
  function uzSbDx(dx) {
    const on = Math.abs(dx) >= 0.5;
    const v = on ? `${Math.round(dx * 10) / 10}px` : '';
    if (html.style.getPropertyValue('--eo-sb-dx') !== v) { if (v) html.style.setProperty('--eo-sb-dx', v); else html.style.removeProperty('--eo-sb-dx'); }
    if (html.classList.contains('eo-sb-dx') !== on) html.classList.toggle('eo-sb-dx', on);
  }
  /* r23-bystro: кнопки угла ленты — «23%» (кнопка панели),
     лупы, «Файлы чата» — проявляются по близости мыши. Одна функция на все: --eo-near (0…1) у каждой кнопки — от
     расстояния мыши до её рамки (вплотную — 1, от радиуса nearR() — 0); яркость считает CSS (32-dock, 45-nav, 57-themes): покой +
     (1 − покой) × --eo-near; наведение и фокус с клавиатуры — полная, как было; мышь ушла из окна — покой. Плавно —
     переходом opacity у кнопок; «Уменьшить движение» — без перехода, яркость та же. Мышь далеко, кнопки в покое — рамки
     не читаем (угол перемеряем раз в секунду).
     r24-ugol: радиус вдвое меньше — 120 px вместо 240 (в 150 px от кнопки —
     покой, было 0.56), и ползунок «Проявление кнопок» (Оформление → Ещё → Дополнительно, feat/themes-more.js): 40…400 px,
     ключ darhanio.near.
     в видимой колонке близость яркость больше
     не меняет (CSS 32-dock, 57-themes: покой 0.3) — --eo-near читают только скрытые колонки (eo-cols-off, CSS 45-nav).
     Круг 2 (ревью): вне eo-cols-off рамки не читаем и --eo-near снимаем; кнопку панели не считаем (её яркость — CSS 32);
     колонки скрыли или вернули — кадр просит сама смена класса (feedFit, feedOff), яркость — по последней позиции мыши. */
  D.KEYS.add('levaya', { 'darhanio.near': { where: 'local' } });
  const NEAR_KEY = 'darhanio.near', NEAR_DEF = 120, NEAR_MIN = 40, NEAR_MAX = 400, NEAR_STEP = 20; // px страницы
  let nearRc = 0; // радиус из хранилища — один раз, не на каждом движении мыши; ползунок и другая вкладка сбрасывают
  const nearR = () => nearRc || (nearRc = Math.min(NEAR_MAX, Math.max(NEAR_MIN, Number(D.store.get(NEAR_KEY)) || NEAR_DEF)));
  let nearPt = null, nearRaf = 0, nearBox = null, nearAt = 0, nearOn = false;
  const nearD = (p, r) => Math.hypot(Math.max(r.left - p.x, 0, p.x - r.right), Math.max(r.top - p.y, 0, p.y - r.bottom));
  function nearPaint() {
    nearRaf = 0;
    if (signal.aborted) return;
    const cols = html.classList.contains('eo-cols-off');
    if (!cols) {
      if (nearCols && uz) for (const b of [uz.in, uz.out, uz.dd]) b.style.removeProperty('--eo-near');
      nearCols = false; nearBox = null; nearOn = false;
      return;
    }
    if (!nearCols) { nearCols = true; nearBox = null; }
    const now = performance.now();
    const R = nearR();
    if (!nearOn && nearBox && now - nearAt < 1000 && (!nearPt || nearD(nearPt, nearBox) >= R)) return;
    let on = false, box = null;
    const buttons = uz && !uz.box.hidden ? [uz.in, uz.out, uz.dd] : [];
    const rects = buttons.map((b) => b.getBoundingClientRect()); // все замеры до первой записи в style
    for (let i = 0; i < buttons.length; i++) {
      const b = buttons[i], r = rects[i];
      let v = 0;
      if (r.width) {
        box = box ? { left: Math.min(box.left, r.left), top: Math.min(box.top, r.top), right: Math.max(box.right, r.right), bottom: Math.max(box.bottom, r.bottom) } : r;
        if (nearPt) v = Math.round(Math.max(0, 1 - nearD(nearPt, r) / R) * 100) / 100;
      }
      const s = v > 0 ? String(v) : '';
      if (b.style.getPropertyValue('--eo-near') !== s) { if (s) b.style.setProperty('--eo-near', s); else b.style.removeProperty('--eo-near'); }
      if (v > 0) on = true;
    }
    nearBox = box; nearAt = now; nearOn = on;
  }
  // Колонки скрыли или вернули (eo-cols-off, feedFit / feedOff в uizoom-2) — яркость по последней мыши (круг 3).
  // moved — кнопки сдвинулись или заменились при неподвижной мыши: старую рамку не верим, перемеряем (0.8.449).
  function nearAsk(moved = false) {
    if (moved) nearBox = null;
    if (!nearRaf) nearRaf = requestAnimationFrame(nearPaint);
  }
  const nearAway = () => { if (nearPt) { nearPt = null; nearAsk(); } };
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const x = e.clientX, y = e.clientY, dpr = devicePixelRatio;
    nearPt = { x, y, px: x * dpr, py: y * dpr };
    nearAsk();
  }, { capture: true, passive: true, signal });
  addEventListener('mouseout', (e) => { if (!e.relatedTarget) nearAway(); }, { capture: true, passive: true, signal });
  // При смене окна или вкладки с клавиатуры mouseout может не прийти. Потеря фокуса отдельной кнопкой не мешает мыши.
  addEventListener('blur', nearAway, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) nearAway(); }, { signal });
  const setNearR = (n) => { D.store.set(NEAR_KEY, n === NEAR_DEF ? null : String(n)); nearRc = 0; nearBox = null; nearAsk(); };
  addEventListener('storage', (e) => { if (e.key === NEAR_KEY) { nearRc = 0; nearBox = null; } }, { signal });
  D.uizoom = {
    stripK, asideW, SHOW_SB, get uz() { return uz; }, hvZoom, hvZoomNext, uiZoomAsk, hvZoomShow, uiZoomButtons,
    peekSbFit, sideBox, sideOver, uzHeadSize, uzSbDx, zoomDef, zoomItems, zoomRow, colsItem, get zoomTab() { return stripZ; },
    NEAR_DEF, NEAR_MIN, NEAR_MAX, NEAR_STEP, nearR, setNearR, nearAsk,
  };
})();
