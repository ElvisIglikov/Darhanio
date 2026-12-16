// feat/bookmarks-5.js — закладки в ленте, часть 5 из 5: переход к закладке, «вниз» и полоса закладок справа с приглашениями.
// Распил-2 раздела «62. Закладки в ленте»; значки и плитки — feat/bookmarks-3.js выше.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/39-html.css, css/59-bookmarks.css, css/62-bookmarks.css.
// Опоры: D.SEL, D.html, D.signal, D.t, feat/bookmarks.js (D.bm.BM_SVG, D.bm.bmList, D.bm.bmBlocks +8),
//   feat/bookmarks-3.js (D.bm.bmLayerEl, D.bm.bmBusy, D.bm.bmIcons +3),
//   feat/sync.js (D.sync.SYNC_SCROLLER, D.sync.SYNC_ROW, D.sync.rowId +1),
//   feat/bookmarks-4.js (D.bm.bmShotGet, D.bm.bmFragGet, D.bm.bmFragSave),
//   feat/uizoom.js (D.uizoom.sideOver, D.uizoom.stripK), feat/bookmarks-send.js (D.bmSend.keepRd),
//   kit/toast.js (D.ui.toast), feat/bm-manager.js (D.bmMan.bmShot), feat/uizoom-2.js (D.uizoom.uzMidR),
//   kit/prompt.js (D.prompt.field).
// Зовут: feat/bookmarks-3.js ×6, feat/html-panel.js ×1, feat/html-win.js ×1, feat/feed-polya.js ×1,
//   feat/bookmarks-send.js ×1, feat/bm-manager.js ×1.
// Отдаёт D.bm: bmScrollBy, bmGo, bmBottom, bmWheelFwd, bmZone, bmZdraw, bmZr, bmZon.
// Пишет в чужое: D.bmSend.keepRd.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - всё, что крутит ленту, — одним файлом: переход (bmGo), «вниз» по нажатию в полосу, Shift+↓ и двойная «/» (bmBottom), колесо над
//     значками (bmWheelFwd). Ищешь «переход дёргается», «закладка не найдена», «полоса горит под окном заметок» — здесь.
//   - переход к закладке мгновенный: плавная прокрутка в
//     длинном чате тормозит — отвергнута.
//   - лента при переходе едет только скрытой, показ — когда место стоит:
//     видимые шаги поиска и поправки каждый кадр после показа спорят с виртуальной лентой claude.ai — дёргается.
//   - нижняя полоска «в самый низ» убрана — не возвращать; «вниз» — нажатие в пустое место полосы.
//   - слушатели — последними из закладок, в прежнем порядке: обрыв перехода (wheel/pointerdown/keydown) раньше
//     нажатия в полосу.
// Камни:
//   - прокрутка — scrollTo с behavior: instant: у ленты может стоять scroll-behavior: smooth.
//   - лента у дна «прилипает» к низу и возвращает прокрутку кодом — перед прыжком колесо (bmWheel); обрыв перехода —
//     только по isTrusted.
//   - прямоугольник полосы (bmZr) считает bmPlace (bookmarks-3.js) каждый кадр, здесь мышь только сверяет.
// Проверка: tools/test/zones/zakladki/perehod.js, zakladki.js (переход); подробно — docs/resheniya/zakladki.md.
// Образец вызова: D.bm.bmGo(id) — к закладке этого чата; D.bm.bmScrollBy(лента, dy) — сдвиг с колесом.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/59-bookmarks.css, css/62-bookmarks.css.
// Опоры: D.html, D.signal, feat/sync.js (D.sync.SYNC_SCROLLER, D.sync.SYNC_ROW, D.sync.rowId +1),
//   feat/bookmarks-send.js (D.bmSend.keepRd), kit/toast.js (D.ui.toast), feat/bm-manager.js (D.bmMan.bmShot),
//   feat/bookmarks-3.js (D.bm.bmSide), feat/uizoom.js (D.uizoom.stripK), feat/uizoom-2.js (D.uizoom.uzMidR).
// Зовут: feat/bookmarks-3.js ×6, feat/bookmarks-send.js ×1, feat/bm-manager.js ×1.
// Отдаёт D.bm: bmScrollBy, bmGo, bmWheelFwd, bmZone, bmZdraw, bmZr, bmZon.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  const { BM_SVG, bmList, bmBlocks, bmBox, bmY, bmFind, bmFirstShown, bmReal, bmIdOf, bmName, bmAdd, bmLayerEl,
    bmBusy, bmIcons, bmRiLive, bmPosLive, bmShotGet, bmFragGet, bmFragSave } = D.bm;

  /* Переход.
     Блок в DOM — одна запись прокрутки, scrollTo instant (у ленты может стоять scroll-behavior: smooth). Нет — ленту
     прячем (opacity 0: промежуточные кадры и домер высот не видны), прыгаем по оценке (место блока, виденное в этой
     вкладке, или номер строки и средняя высота отрисованных) — каждый кадр новая оценка; строка появилась — в середину.
     Цель выше догруженной истории — к верху, claude.ai догружает (0,6–1,6 с; ждём дольше 250 мс — лента видна, стоит у
     края), сразу после — к цели.: было —
     скрытие не дольше 250 мс, дальше шаги поиска и поправки на виду (11 видимых сдвигов на lenta-dogruzka), а прыжок к
     блоку в DOM — без скрытия, с поправками каждый кадр, что спорят с виртуальной лентой claude.ai. Теперь лента едет
     только скрытой: прыжок дальше полэкрана — под скрытием, показ — когда место стоит 3 кадра; после показа 0,5 с
     поправка только сдвига, что держится 3 кадра. Настоящие колесо, нажатие, клавиша — обрыв. Лента у дна «прилипает»
     к низу и возвращает прокрутку, заданную кодом, — перед прыжком колесо (событие без прокрутки), как у человека; поэтому обрыв — только
     по isTrusted. Удержание места чтения после отправки (раздел 64) переход снимает — иначе вернуло бы назад. */
  let bmGoing = 0, bmGoBusy = false, bmHid = null, bmHidRun = 0;
  const bmWheel = (s, dy) => s.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, bubbles: true, cancelable: true }));
  const bmScrollBy = (s, dy) => { bmWheel(s, dy); s.scrollTo({ top: s.scrollTop + dy, behavior: 'instant' }); };
  const bmRowOf = (bm) => [...document.querySelectorAll(`${D.sync.SYNC_SCROLLER} ${D.sync.SYNC_ROW}`)].find((r) => D.sync.rowId(r) === bm.rid) || null;
  const bmShow = () => { if (bmHid) { bmHid.style.removeProperty('opacity'); bmHid = null; } };
  signal.addEventListener('abort', bmShow);
  for (const ev of ['wheel', 'pointerdown', 'keydown']) {
    addEventListener(ev, (e) => { if (bmGoBusy && e.isTrusted) { bmGoing++; bmGoBusy = false; bmShow(); } }, { capture: true, passive: true, signal });
  }
  const bmFrame = () => new Promise((r) => requestAnimationFrame(r));
  async function bmGo(id) {
    const bm = bmList().find((b) => b.id === id);
    if (!bm) return;
    const run = ++bmGoing;
    bmShow();
    D.bmSend.keepRd = null;
    let f = bmFind(bm);
    const s = f?.s || document.querySelector(`${D.sync.SYNC_SCROLLER}:has(${D.sync.SYNC_ROW})`);
    if (!s) return;
    bmGoBusy = true;
    const live = () => run === bmGoing && !signal.aborted;
    const H = s.clientHeight;
    // Смещение блока от середины ленты (высокий блок — его верх ближе к середине).
    const off = () => { const er = f.el.getBoundingClientRect(), sr = s.getBoundingClientRect(); return er.top + Math.min(er.height, H * 0.6) / 2 - (sr.top + sr.height / 2); };
    // лента едет (шаги поиска, прыжок, поправки) — только скрытой; показ — когда стоит.
    const tr = s.querySelector('[data-perf-region="transcript"]') || s;
    const hidden = () => bmHid === tr && bmHidRun === run;
    const hide = () => { if (hidden()) return; bmShow(); bmHid = tr; bmHidRun = run; tr.style.setProperty('opacity', '0', 'important'); };
    if (!f) {
      const start = s.scrollTop;
      // фото с известным номером
      // даём дорисоваться. Если его так и нет, не переходим к целой строке и не снимаем её вместо фото.
      const photo = bm.n != null && bm.sig?.startsWith('IMG');
      hide();
      // Блок видели в этой вкладке, лента с тех пор не меняла высоту — сразу туда.
      const pos = bmPosLive.get(bm.id);
      if (pos && Math.abs(s.scrollHeight - pos.sh) < 2) bmScrollBy(s, pos.y + Math.min(pos.h, H * 0.6) / 2 - H / 2 - s.scrollTop);
      let dir = 0, turned = false, still = 0, sh = 0, rowWait = 0, k = 1, shown = false;
      const t0 = performance.now();
      for (let i = 0; i < 2000 && live(); i++) {
        if (hidden() && performance.now() - t0 > 1500) { bmShow(); shown = true; } // скрыта дольше 1,5 с — показать как есть
        if (bmRowOf(bm)) {
          // Строка есть, блок дорисовывается. Для текста через 60 мс остаётся переход к строке.
          const t1 = performance.now();
          while (!(f = bmFind(bm)) && performance.now() - t1 < (photo ? 600 : 60) && live()) await bmFrame();
          break;
        }
        const rows = [...s.querySelectorAll(D.sync.SYNC_ROW)];
        const idx = rows.map(D.sync.rowIdx);
        const lo = Math.min(...idx), hi = Math.max(...idx);
        const ri = bmRiLive.get(bm.id) ?? bm.ri;
        // Направление — каждый шаг заново: оценка высоты промахнулась и цель уже позади — назад, шаг вдвое короче (без
        // «маятника»). После разворота у края (номера сдвинуты) — как развернулись.
        if (!turned) { const nd = ri < lo ? -1 : 1; if (dir && nd !== dir) k /= 2; dir = nd; }
        // Строка с этим номером уже на месте, но ещё заглушка (без содержимого) — ждём, пока claude.ai её дорисует
        // (рисует, когда лента не крутится): кадры без прокрутки, до 0,3 с. Строка с содержимым, но другая — номера
        // сдвинуты (история догружена не вся), не ждём.
        const rw = rows[idx.indexOf(ri)];
        if (rw && !rw.querySelector('[data-item-key]') && performance.now() - (rowWait ||= performance.now()) < 300) { await bmFrame(); continue; }
        // Шаг — сразу к строке цели (средняя высота отрисованных строк), не меньше 0,9 экрана.
        const fr = rows[0]?.getBoundingClientRect(), lr = rows[rows.length - 1]?.getBoundingClientRect();
        const avg = fr && lr ? Math.max(40, (lr.bottom - fr.top) / Math.max(1, rows.length)) : H;
        const gap = dir < 0 ? lo - ri : ri - hi;
        const was = s.scrollTop;
        // У края не крутим (колесо каждый кадр — claude.ai не дорисовывает строки), пока лента не подросла. Шаг, который
        // сдвинет ленту, — под скрытием (видимые шаги и прыжки — «дёргается»); после показа у края (ждали
        // догрузку) — уже нет: скрывать каждую порцию истории — мигание.
        if (!still || s.scrollHeight !== sh) {
          if (!shown && (dir < 0 ? was > 1 : s.scrollHeight - was - s.clientHeight > 1)) hide();
          bmScrollBy(s, dir * Math.max(H * 0.9 * Math.max(k, 0.5), gap > 0 ? gap * avg * k : 0));
        }
        await bmFrame();
        if (Math.abs(s.scrollTop - was) < 2) {
          // Упёрлись в край — ждём по кадру: у верха claude.ai догружает старую историю (на стенде 0,6–1,6 с, бывает
          // дольше) — пока лента растёт, но не дольше 2,5 с без роста; у низа — 0,4 с. Ждём дольше 250 мс — лента
          // видна как есть (стоит у края, догрузка место не сдвигает), без новых скрытий, пока не поедет снова.
          const now = performance.now();
          if (!still || s.scrollHeight !== sh) { still = now; sh = s.scrollHeight; }
          if (now - still > 250 && hidden()) { bmShow(); shown = true; }
          if (now - still < (dir < 0 ? 2500 : 400)) continue;
          if (turned) break;
          turned = true; dir = -dir; still = 0;
        } else still = 0;
      }
      if (!live()) { if (bmHidRun === run) bmShow(); return; } // скрытие нового перехода не трогаем
      const row = !f && !photo && bmRowOf(bm);
      if (!f && !row) {
        bmScrollBy(s, start - s.scrollTop);
        bmShow();
        bmGoBusy = false;
        D.ui.toast(D.t('Закладка не найдена: этот блок изменился или удалён', 'Bookmark not found: this block changed or was deleted'));
        return;
      }
      if (!f) f = { el: row };
    }
    // Прыжок дальше полэкрана — под скрытием (и блок в DOM): строки у места дорисовываются и домеряются невидимо,
    // поправки — пока скрыта; показ — один раз, когда место стоит 3 кадра подряд (не дольше 0,6 с). Место у края ленты
    // в середину не встаёт — «стоит» значит не двигается, а не «в середине».
    const d0 = off();
    const to = Math.max(0, Math.min(s.scrollTop + d0, s.scrollHeight - s.clientHeight));
    if (Math.abs(to - s.scrollTop) > H / 2) hide();
    if (Math.abs(d0) > 1) bmScrollBy(s, d0);
    if (hidden()) {
      const t1 = performance.now();
      let prev = NaN;
      for (let calm = 0; calm < 3 && performance.now() - t1 < 600;) {
        await bmFrame();
        if (!live()) { if (bmHidRun === run) bmShow(); return; }
        if (!f.el.isConnected) f = bmFind(bm) || f;
        if (!f.el.isConnected) { calm = 0; prev = NaN; continue; }
        const d = off();
        calm = Math.abs(d - prev) <= 2 ? calm + 1 : 0;
        prev = d;
        if (Math.abs(d) > 2) { const was = s.scrollTop; bmScrollBy(s, d); if (Math.abs(s.scrollTop - was) >= 1) { calm = 0; prev = NaN; } }
      }
    }
    bmShow(); // место уже стоит: первый видимый кадр — место закладки
    // 0,5 с после показа: строки над блоком домеряются (лента виртуальная) — поправка только сдвига, что держится
    // 3 кадра; мимолётный (claude.ai сам возвращает место кадром позже) не трогаем — иначе лента дёргается туда-сюда.
    const t2 = performance.now();
    let last = 0, same = 0;
    while (live() && performance.now() - t2 < 500) {
      await bmFrame();
      if (!live()) return;
      if (!f.el.isConnected) f = bmFind(bm) || f;
      if (!f.el.isConnected) continue;
      const d = off();
      if (Math.abs(d) <= 2) { same = 0; continue; }
      same = Math.abs(d - last) <= 2 ? same + 1 : 1;
      last = d;
      if (same >= 3) { const was = s.scrollTop; bmScrollBy(s, d); same = 0; if (Math.abs(s.scrollTop - was) < 1) break; } // у края — дальше некуда
    }
    if (run === bmGoing) bmGoBusy = false;
    // старая закладка без снимка — снять место сейчас, пока оно на экране (превью при наведении).
    if (live() && f.el.isConnected) {
      Promise.all([bmShotGet(bm.id), bmFragGet(bm.id)]).then(([d, fr]) => {
        if (!live() || !f.el.isConnected) return;
        if (!fr) bmFragSave(bm.id, f.row, f.el);
        if (!d) D.bmMan.bmShot(bm.id, f.el);
      });
    }
  }
  /* Вниз: одной записью к дну;
     колеса нет — у дна лента сама «прилипает» к низу и держит его. Дно ещё дорисовывается — ещё 2 кадра, если лента
     выросла или не у дна. */
  const bmFeed = () => document.querySelector(`${D.sync.SYNC_SCROLLER}:has(${D.sync.SYNC_ROW})`);
  async function bmBottom() {
    const s = bmFeed();
    if (!s) return;
    const run = ++bmGoing;
    bmGoBusy = false;
    bmShow();
    D.bmSend.keepRd = null;
    const down = () => s.scrollTo({ top: s.scrollHeight, behavior: 'instant' });
    down();
    for (let k = 0; k < 2; k++) {
      const h = s.scrollHeight;
      await bmFrame();
      if (run !== bmGoing || signal.aborted) return;
      if (s.scrollHeight !== h || s.scrollHeight - s.scrollTop - s.clientHeight > 2) down();
    }
  }
  /* Полоса закладок Полоса — колонка (от числа недели до низа ленты), шире кнопок на 6 px с боков;
     мышь 1 с в ней — горит, ушла (из полосы, из окна, окно без фокуса) — гаснет сразу. Сама полоса мышь не ловит
     (pointer-events: none): колесо над ней крутит ленту, правая кнопка левее ленты ставит закладку, как прежде; нажатие
     в пустое место ловим на document по прямоугольнику. Приглашения — контур ленточки по оси колонки напротив каждой
     видимой строки без закладки (у первого блока строки), нажатие — закладка на этот блок. */
  let bmZr = null, bmZt = 0, bmZon = false, bmZel = null;
  const bmZadd = []; // кнопки-приглашения (запас, лишние прячем)
  // Прямоугольник полосы — считает bmPlace (каждый кадр обновления и прокрутки), движение мыши только сверяет.
  /* Полоса — на оси закладок справа: от верха колонки закладок до низа ленты, с полями: над первой плиткой
     до 14 px (не выше верха ленты), снизу 10 px от низа ленты. Значки и приглашения — не ближе 22 px (центр) к краям. */
  /* полоса — на 3 px шире кнопок с боков (было 6) и на столько же выше первой плитки (было 14 px над ней —
     в полном просмотре полоса прилипала к верху окна). */
  function bmZone(s, ax) {
    if (!s || !ax) return null;
    const bmSide = D.bm.bmSide; // колонка плиток — feat/bookmarks-3.js
    const sc = bmSide && !bmSide.hidden ? bmSide.getBoundingClientRect() : null;
    const h = ax.w / 2 + 3, box = bmBox(s);
    const z = { l: ax.x - h, r: ax.x + h, t: Math.max(box.t + 2, ax.t - 3), b: Math.max((sc?.height ? sc.bottom : ax.t) + 10, box.b - 10), s, x: ax.x };
    // круг 5 (ревью Astra): полоса заходит под выехавшую левую панель (feat/uizoom.js sideOver) — полосы нет: не
    // горит под мышью на пункте панели, приглашения «Сделать закладку» не встают поверх (bmZdraw без полосы их гасит).
    // Круг 6: гаснущая полоса (0,5 с) под панелью — сразу не видна (CSS 45-nav, eo-uz-under), не поверх панели.
    const under = D.uizoom.sideOver(z.l, z.t, z.b, z.r);
    if (bmZel && bmZel.classList.contains('eo-uz-under') !== under) bmZel.classList.toggle('eo-uz-under', under);
    return under ? null : z;
  }
  const BMZ_OVER = '.eo-hvw, .eo-wdock, .eo-wbar, .eo-ctx, [role="menu"], [role="dialog"]';
  const bmInZ = (x, y) => !!bmZr && x >= bmZr.l && x <= bmZr.r && y >= bmZr.t && y <= bmZr.b;
  function bmZoff() {
    clearTimeout(bmZt);
    bmZt = 0;
    if (!bmZon) return;
    bmZon = false;
    html.classList.remove('eo-bmz-on');
    if (bmZel) bmZel.hidden = true;
    for (const a of bmZadd) { a.hidden = true; a.eoC = null; } // ревью Astra (круг 4): не держим строку и ленту прежнего чата
  }
  signal.addEventListener('abort', () => clearTimeout(bmZt));
  function bmZlight() {
    // Не зажигаем: меню поверх, нет чата (полосы нет), расширение выгружено.
    if (signal.aborted || !bmZr || document.querySelector('.eo-ctx, [role="menu"]')) return;
    bmZon = true;
    html.classList.add('eo-bmz-on');
    bmZdraw();
  }
  // Колесо над приглашением или значком — в ленту (они ловят мышь, лента под ними не крутилась бы).
  function bmWheelFwd(e) {
    if (e.ctrlKey || !e.deltaY) return; // щипок-масштаб и боковая прокрутка — не лента
    const s = bmZr?.s || document.querySelector(`${D.sync.SYNC_SCROLLER}:has(${D.sync.SYNC_ROW})`);
    if (!s) return;
    e.preventDefault();
    if (e.isTrusted) D.bmSend.keepRd = null; // человек крутит — удержание места после отправки (раздел 64) отпускает
    const k = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? s.clientHeight : 1;
    bmScrollBy(s, e.deltaY * k); // с колесом ленте: у дна она «прилипает» и иначе вернёт прокрутку
  }
  function bmZdraw() {
    if (!bmZon) return;
    const z = bmZr;
    if (!z) { bmZoff(); return; }
    if (!bmZel) {
      bmZel = document.createElement('div');
      bmZel.className = 'eo-bmz';
      bmZel.setAttribute('aria-hidden', 'true');
      bmLayerEl().before(bmZel);
      signal.addEventListener('abort', () => { bmZel?.remove(); bmZel = null; html.classList.remove('eo-bmz-on'); });
    }
    const st = { left: `${Math.round(z.l)}px`, top: `${Math.round(z.t)}px`, width: `${Math.round(z.r - z.l)}px`, height: `${Math.round(z.b - z.t)}px` };
    for (const [k, v] of Object.entries(st)) if (bmZel.style[k] !== v) bmZel.style[k] = v;
    if (bmZel.hidden) bmZel.hidden = false;
    // Приглашения: видимые строки без закладки; место — середина первой строки первого блока, как у значка закладки.
    const box = bmBox(z.s);
    const busy = [...bmBusy(), ...[...bmIcons.values()].filter((b) => !b.hidden).map((b) => b.getBoundingClientRect())];
    const marked = new Set(bmList().map((b) => b.rid));
    let n = 0;
    for (const row of z.s.querySelectorAll(D.sync.SYNC_ROW)) {
      const rr = row.getBoundingClientRect();
      if (rr.bottom < box.t || rr.top > box.b) continue;
      if (marked.has(D.sync.rowId(row)) || !bmReal(row)) continue;
      const blocks = bmBlocks(row);
      // Место — первый блок ответа на виду (не свёрнутый текст служебного хода, не кнопка раскрытия).
      const el = bmFirstShown(row, blocks.filter((b) => { const r = b.getBoundingClientRect(); return r.height > 0 && r.width > 4; })) || row;
      const y = bmY(el);
      if (y < box.t + 22 || y > z.b - 22 || busy.some((r) => r.height && y + 14 > r.top && y - 14 < r.bottom && z.x + 14 > r.left && z.x - 14 < r.right)) continue;
      // («две закладки рядом… наложение закладок. Такого не должно происходить»): короткие строки подряд —
      // приглашение у верхней, следующее — не ближе своего размера (поставленное — в занятое).
      busy.push({ top: y - 13, bottom: y + 13, left: z.x - 13, right: z.x + 13, height: 26 });
      let a = bmZadd[n];
      if (!a) {
        a = document.createElement('button');
        a.type = 'button';
        a.tabIndex = -1;
        a.className = 'eo-bmz-add';
        a.innerHTML = BM_SVG(false, 20);
        a.title = D.t('Сделать закладку', 'Add bookmark');
        a.setAttribute('aria-label', D.t('Сделать закладку', 'Add bookmark'));
        a.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
        a.addEventListener('mousedown', (e) => e.preventDefault());
        a.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const c = a.eoC;
          if (!c?.row.isConnected) return;
          bmAdd(bmIdOf(c), bmName(c.el));
        });
        a.addEventListener('wheel', bmWheelFwd, { passive: false });
        bmLayerEl().append(a);
        bmZadd.push(a);
      }
      a.eoC = { el, row, s: z.s, blocks };
      const zk = D.uizoom.stripK(); // приглашение — в слое значков (.eo-bm-ui, полоса с zoom): его единицы
      const l = `${Math.round(z.x / zk - 13)}px`, t = `${Math.round(y / zk - 13)}px`;
      if (a.style.left !== l) a.style.left = l;
      if (a.style.top !== t) a.style.top = t;
      if (a.hidden) a.hidden = false;
      n++;
    }
    for (let i = n; i < bmZadd.length; i++) { if (!bmZadd[i].hidden) bmZadd[i].hidden = true; bmZadd[i].eoC = null; }
  }
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    // мышь
    // над нашим окном (заметки, калькулятор, окна HTML), меню или панелью над полем — полоса под ними не горит.
    if (!bmInZ(e.clientX, e.clientY) || e.target.closest?.(BMZ_OVER)) { bmZoff(); return; }
    // Тянут плитку или выделяют — не зажигаем. (ревью Astra п. 1): протяжка с ленты (выделение) — и гасим: поле
    // ленты при зажатой кнопке гаснет (feat/feed-polya.js), полоса не должна проявиться вместо него. Своё (плитка,
    // значок, приглашение) — не гасим: нажатие на приглашение со сдвигом спрятало бы его до отпускания.
    if (e.buttons) { if (!e.target.closest?.('.eo-bmc, .eo-bm-ui')) bmZoff(); return; }
    if (bmZon || bmZt) return;
    bmZt = setTimeout(() => { bmZt = 0; bmZlight(); }, 1000);
  }, { capture: true, passive: true, signal });
  addEventListener('mouseout', (e) => { if (!e.relatedTarget) bmZoff(); }, { capture: true, passive: true, signal });
  addEventListener('blur', bmZoff, { signal });
  addEventListener('keydown', (e) => { if (bmZon && e.key === 'Escape') bmZoff(); }, { capture: true, passive: true, signal });
  // Нажатие в пустое место полосы — вниз; плитки, значки, приглашения, кнопки — своё.
  // Отключено (r11-lenta): переход вниз по нажатию в пустое место правой панели не нужен. Вернуть — BM_TAP_DOWN = true.
  const BM_TAP_DOWN = false;
  addEventListener('pointerdown', (e) => {
    if (!BM_TAP_DOWN) return;
    // вниз — и до загорания. Текст ленты
    // (узкое поле — полоса заходит на него) и кнопки (столбик шапки в полном просмотре) — своё.
    if (!e.isTrusted || e.button !== 0 || !bmInZ(e.clientX, e.clientY) || (D.uizoom.uzMidR != null && e.clientX < D.uizoom.uzMidR + 2)) return;
    if (e.target.closest?.(`.eo-bmc > *, .eo-bm, .eo-bmh, .eo-bmz-add, .eo-ctx, button, a, input, textarea, [contenteditable], [role="menu"], [role="dialog"], ${BMZ_OVER}`)) return;
    e.preventDefault();
    e.stopPropagation();
    bmBottom();
  }, { capture: true, signal });
  /* Shift+↓ — на дно ленты, где бы ни был фокус: тот же bmBottom. Захват на window — раньше
     поля: полю клавиша не доходит, текст и курсор как были (Shift+↓ в поле больше не выделяет строку ниже; до конца —
     Shift+⌘↓). Автоповтор — глушим без нового прыжка; ⌘/⌥/Ctrl, набор IME, нет ленты — клавиша как была. */
  addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' || !e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || !e.isTrusted || e.defaultPrevented || !bmFeed()) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) bmBottom();
  }, { capture: true, signal });
  /* Двойная «/» — на дно, как Shift+↓: клавиша у правого Shift (e.code Slash — «/» в английской, «.» в русской)
     дважды за 300 мс, без модификаторов и автоповтора. Набор «//», «..», «https://», «код // комментарий» не ломаем: в поле
     claude.ai — только если до первого нажатия оно пустое (или одни пробелы); поле с текстом, наши и чужие поля — ничего.
     Вне полей — всегда. Камень: claude.ai по первому знаку вне поля сам ставит фокус в поле и вписывает знак — второе
     нажатие приходит уже в поле. Узнаём точно (ревью Astra): курсор стоит сразу за знаком первого нажатия, и без этого
     знака текст поля ровно прежний (у пустого поля — прежний без выделенного, его знак заменил). Тогда выделяем ровно этот
     знак и убираем штатно (execCommand 'delete' — ProseMirror видит правку, меню «/» гаснет само), второй не пускаем;
     черновик не трогаем. Нажатие мыши между нажатиями — пару сбрасывает. Рамки HTML-окон — сами, 'hv-down' (hvframe.js,
     copy.js, viewer.js). */
  const SLASH2_MS = 300;
  // Шаг правила (юнит slash-dvazhdy). k — нажатие { code, key, shift, meta, ctrl, alt, repeat, composing, t, ctx, txt, sel }:
  // ctx — 'page' (не поле), 'prompt' (поле claude.ai), 'field' (другое поле); txt — текст поля claude.ai сейчас ('' — нет
  // поля); sel — выделение в нём [начало, конец] (смещения в txt) или null. prev — взведённое первое нажатие { t, ctx, key,
  // base } (base — каким текст поля должен стать, если убрать знак) или null. Отдаёт { fire, undo, arm }: fire — на дно;
  // undo — смещение знака первого нажатия в поле (убрать) или -1; arm — новое взведённое (или null).
  function slash2Step(prev, k) {
    const no = { fire: false, undo: -1, arm: null };
    if (k.code !== 'Slash' || k.key?.length !== 1 || k.shift || k.meta || k.ctrl || k.alt || k.composing || k.repeat) return no;
    const dt = prev ? k.t - prev.t : -1;
    if (dt >= 0 && dt <= SLASH2_MS) {
      if (prev.ctx === 'page' && k.ctx === 'page' && k.txt === prev.base) return { fire: true, undo: -1, arm: null }; // поле изменилось — пары нет
      const c = k.sel && k.sel[0] === k.sel[1] ? k.sel[0] : -1;
      if (k.ctx === 'prompt' && c > 0 && k.txt[c - 1] === prev.key && k.txt.slice(0, c - 1) + k.txt.slice(c) === prev.base) return { fire: true, undo: c - 1, arm: null };
    }
    if (k.ctx === 'page') return { ...no, arm: { t: k.t, ctx: 'page', key: k.key, base: k.txt } };
    if (k.ctx === 'prompt' && k.sel && !k.txt.trim()) return { ...no, arm: { t: k.t, ctx: 'prompt', key: k.key, base: k.txt.slice(0, k.sel[0]) + k.txt.slice(k.sel[1]) } };
    return no;
  }
  // Смещение места (узел, смещение) в тексте поля — как в textContent; и обратно: узел текста и смещение в нём.
  const slash2Off = (ed, node, off) => { const r = document.createRange(); r.setStart(ed, 0); r.setEnd(node, off); return r.toString().length; };
  const slash2At = (ed, i, end) => {
    const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { if (end ? i <= n.length : i < n.length) return [n, i]; i -= n.length; }
    return null;
  };
  // Выделить ровно знак первого нажатия (смещение at) и удалить; true — поле стало прежним (prev.base).
  function slash2Undo(ed, at, prev) {
    const a = slash2At(ed, at, false), b = a && slash2At(ed, at + 1, true);
    if (!b) return false;
    const rg = document.createRange();
    rg.setStart(...a); rg.setEnd(...b);
    if (rg.toString() !== prev.key) return false;
    const s = getSelection();
    s.removeAllRanges(); s.addRange(rg);
    return document.execCommand('delete') && ed.textContent === prev.base;
  }
  let slash2 = null;
  addEventListener('pointerdown', () => { slash2 = null; }, { capture: true, passive: true, signal });
  addEventListener('keydown', (e) => {
    if (!e.isTrusted) return;
    const k = { code: e.code, key: e.key, shift: e.shiftKey, meta: e.metaKey, ctrl: e.ctrlKey, alt: e.altKey, repeat: e.repeat, composing: e.isComposing, t: e.timeStamp, sel: null };
    const ed = k.code === 'Slash' ? D.prompt?.field() : null;
    if (k.code === 'Slash') {
      const t = e.composedPath()[0]; // поле в Shadow DOM — сам узел, а не его хозяин
      k.ctx = ed && t instanceof Node && ed.contains(t) ? 'prompt' : t?.closest?.(D.SEL.field) ? 'field' : 'page';
      k.txt = ed?.textContent || '';
      const s = getSelection();
      if (ed && s.rangeCount && ed.contains(s.anchorNode) && ed.contains(s.focusNode)) {
        const r = s.getRangeAt(0);
        k.sel = [slash2Off(ed, r.startContainer, r.startOffset), slash2Off(ed, r.endContainer, r.endOffset)];
      }
    }
    const prev = slash2;
    const r = slash2Step(prev, k);
    slash2 = r.arm;
    if (!r.fire || e.defaultPrevented || !bmFeed()) return;
    // Знак первого нажатия не убрался (delete не вышел, поле стало не прежним) — второе не глушим: ляжет как обычно.
    if (r.undo >= 0 && !slash2Undo(ed, r.undo, prev)) return;
    e.preventDefault();
    e.stopPropagation();
    bmBottom();
  }, { capture: true, signal });
  Object.defineProperties(D.bm, Object.getOwnPropertyDescriptors({
    bmScrollBy, bmGo, bmBottom, bmWheelFwd, bmZone, bmZdraw, get bmZr() { return bmZr; }, set bmZr(v$) { bmZr = v$; },
    get bmZon() { return bmZon; },
  }));
})();
