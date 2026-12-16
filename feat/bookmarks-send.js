// feat/bookmarks-send.js — отправка не уводит ленту вниз.
// Пила (tools/pila) из content.js: «64. Отправка не уводит ленту вниз».
//
// Разделы: 64. Отправка не уводит ленту вниз.
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL, D.feedRows, D.signal, feat/sync.js (D.sync.SYNC_SCROLLER, D.sync.SYNC_ROW, D.sync.rowId +1),
//   feat/bookmarks.js (D.bm.bmBox, D.bm.bmRowAt, D.bm.bmRowsFor),
//   feat/dock-4.js (D.dock.promptHasContent, D.dock.SEND_BTN), feat/dock.js (D.dock.onCode),
//   feat/bookmarks-5.js (D.bm.bmScrollBy), kit/prompt.js (D.prompt.aimed).
// Зовут: feat/bookmarks-5.js ×1.
// Отдаёт D.bmSend: keepRd.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отправка не уводит ленту вниз: отправили не от дна — строку, что была вверху экрана, держим на месте 4 с.
// Камни:
//   - claude.ai после отправки сам уводит ленту вниз — мы возвращаем; отправка — только настоящий Enter в поле или
//     кнопка отправки (D.dock.SEND_BTN), от дна ленты ничего не держим.
//   - строку ищем по D.sync.rowId и D.sync.SYNC_ROW в прокрутчике D.sync.SYNC_SCROLLER — сменит их feat/sync.js,
//     и удержание пропадёт молча.
// Проверка: tools/test/zones/zakladki/; подробно — docs/resheniya/zakladki.md.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;

  /* ───────────── 64. Отправка не уводит ленту вниз ─────────────
     Отправили не от дна ленты (настоящий Enter в поле или кнопка отправки) — строку, что была
     вверху экрана, держим на том же месте 4 с: claude.ai после отправки уводит ленту вниз, мы возвращаем. Строка ушла
     из DOM (лента виртуальная) — сперва прежняя прокрутка, потом по строке. Человек сам тронул ленту (колесо, касание,
     нажатие, клавиши прокрутки) — отпускаем. У дна — как было. */
  let keepRd = null;
  function keepReadArm() {
    keepRd = null;
    if (!D.dock.onCode() || !D.dock.promptHasContent()) return;
    const s = [...document.querySelectorAll(D.sync.SYNC_SCROLLER)].find((x) => x.querySelector(D.sync.SYNC_ROW) && x.getBoundingClientRect().height > 0);
    if (!s || s.scrollHeight - s.scrollTop - s.clientHeight < 80) return;
    const top = D.bm.bmBox(s).t;
    const row = D.bm.bmRowAt(s, top + 1, null, true) || [...s.querySelectorAll(D.sync.SYNC_ROW)].find((r) => r.getBoundingClientRect().bottom > top + 1);
    if (!row) return;
    const k = keepRd = { s, row, rid: D.sync.rowId(row), ri: D.sync.rowIdx(row), path: location.pathname,
      dy: row.getBoundingClientRect().top - s.getBoundingClientRect().top, st: s.scrollTop, until: performance.now() + 4000 };
    requestAnimationFrame(() => keepReadTick(k));
  }
  function keepReadTick(k) {
    if (k !== keepRd || signal.aborted) return; // повторная отправка не заводит второй цикл
    if (performance.now() > k.until || !k.s.isConnected || k.path !== location.pathname) { keepRd = null; return; }
    // Держим сам узел. У соседних строк одного ответа общий data-turn-key, а у заглушек вообще нет ключа.
    let row = k.row;
    if (!row || !k.s.contains(row) || D.sync.rowId(row) !== k.rid) {
      row = k.row = k.rid === 't:' ? null : D.bm.bmRowsFor(D.feedRows(), k.rid).find((r) =>
        k.s.contains(r) && (!k.rid.startsWith('t:') || D.sync.rowIdx(r) === k.ri));
    }
    const rect = row?.getBoundingClientRect();
    const d = rect?.height ? rect.top - k.s.getBoundingClientRect().top - k.dy : k.st - k.s.scrollTop;
    if (Math.abs(d) > 1) D.bm.bmScrollBy(k.s, d);
    if (rect?.height) { k.st = k.s.scrollTop; k.ri = D.sync.rowIdx(row); } // догрузка сверху сдвигает и номер, и запасную позицию
    requestAnimationFrame(() => keepReadTick(k));
  }
  addEventListener('keydown', (e) => {
    if (!e.isTrusted) return;
    // отправка из бокового чата claude.ai (⌘;) ленту основного не держит
    if (e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.isComposing && e.target.closest?.('.epitaxy-prompt')) { if (D.prompt.aimed(e.target) === 'main') keepReadArm(); return; }
    if (keepRd && /^(PageUp|PageDown|Home|End|ArrowUp|ArrowDown| )$/.test(e.key) && !e.target.closest?.(`.epitaxy-prompt, ${D.SEL.field}`)) keepRd = null;
  }, { capture: true, signal });
  addEventListener('click', (e) => { if (e.isTrusted && e.target.closest?.(D.dock.SEND_BTN) && D.prompt.aimed(e.target) === 'main') keepReadArm(); }, { capture: true, signal });
  for (const ev of ['wheel', 'touchstart', 'pointerdown']) {
    addEventListener(ev, (e) => { if (keepRd && e.isTrusted && keepRd.s.contains(e.target)) keepRd = null; }, { capture: true, passive: true, signal });
  }
  D.bmSend = {
    get keepRd() { return keepRd; }, set keepRd(v$) { keepRd = v$; },
  };
})();
