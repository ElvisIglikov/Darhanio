// feat/dock-tablet.js — планшет: одна строка, фокус, вставка.
// Пила (tools/pila) из content.js: «54. Планшет: одна строка, фокус, вставка».
//
// Разделы: 54. Планшет: одна строка, фокус, вставка, 06.12.2026.
// Стили: css/04-dock.css, css/10-dock.css, css/53-dock.css.
// Опоры: D.SEL, D.html, D.signal, feat/fullview.js (D.fullview.pmin, D.fullview.ownOpen),
//   feat/dock-2.js (D.dock.rowNeed), feat/context-2.js (D.context.pointerDown), feat/html-panel.js (D.hv.hv),
//   feat/video.js (D.video.vid), feat/modes.js (D.modes.mh), core/loop.js (D.loop.schedule).
// Зовут: feat/fullview.js ×3.
// Отдаёт D.tablet: dragUntil, tabletOpen, tabletFocus.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - режим чтения «как с планшета»: поле внизу одной
//     строкой слева от «Opus · Авто · токены», полностью свёрнутый — дальше.
//   - голос потом вставляется в поле ввода — поле не прячем, фокус и вставка работают.
// Камни:
//   - поле не visibility: hidden: внешняя диктовка должна вставить текст (3d93334).
// Проверка: tools/test/zones/pole/ (planshet.js, strelka-planshet.js); подробно — docs/resheniya/pole.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal } = D;

  /* ───────────── 54. Планшет: одна строка, фокус, вставка, 06.12.2026 ─────────────
     Добавка к полному просмотру (раздел 53):
     html.eo-row — ступень «строка» (поле слева в строке модели, CSS 54), html.eo-open — поле раскрыто как обычно: в нём
     текст (Dictator вставил ⌘V), файлы, перетаскивание или карточка разрешения. Фокус — в редакторе поля, пока человек
     не выделяет текст и не открыл своё (меню, диалог, просмотрщик). */
  let dragUntil = 0;
  /* r26-ves-ekran: строку модели в «строке» подбор ужимает до 8 px (dock-3.js fitRow), в раскрытом поле — нет. Порог
     по её ширине в раскрытом поле держал поле раскрытым, хотя строка влезла бы: 900 px, ⌘., левую панель скрыли и вернули
     (или вышли из «Весь экран») — поле оставалось в два этажа. Мерим строку при 8 px — на миг (ниже). */
  /* r29-ves-ekran (⌘. на 900 в светлой при открытой левой панели — «Об… Ор… 83 тыс.»): мерили только правую
     группу (chin-trailing), без «Облако» слева, а в «строке» — её scrollWidth уже ужатой: на пределе шрифта claude.ai
     режет подписи «…», и обрезанная строка «влезала» — поле оставалось строкой. Теперь в обоих видах — вся строка модели
     при 8 px без ужатия (rowNeed, max-content): порог один, вид не дрожит. */
  let tmKey = '', tmW = 0;
  function trailMin(trail) {
    const row = trail.closest(SEL.modelRow);
    if (!row) return trail.scrollWidth;
    const key = `${row.textContent}|${row.getElementsByTagName('*').length}|${getComputedStyle(row).fontFamily}|${document.fonts.status}`;
    if (key === tmKey) return tmW;
    const fs = row.style.getPropertyValue('--eo-row-fs'), fit = row.hasAttribute('data-eo-fit');
    row.style.setProperty('--eo-row-fs', '8px');
    if (!fit) row.setAttribute('data-eo-fit', '');
    tmW = D.dock.rowNeed(row);
    if (fs) row.style.setProperty('--eo-row-fs', fs); else row.style.removeProperty('--eo-row-fs');
    if (!fit) row.removeAttribute('data-eo-fit');
    tmKey = key;
    return tmW;
  }
  function tabletOpen(full) {
    const prompt = document.querySelector(SEL.prompt);
    // Узкое окно: полю в строке осталось бы меньше 160 px — строку не собираем, поле родное в два этажа (ширину берём у
    // .epitaxy-prompt и у содержимого строки модели — они одни и те же в обоих видах, вид не дрожит).
    const trail = prompt?.querySelector('[data-cds-part="chin-trailing"]');
    // r21-ramka: порог — не меньше --eo-pmin-w (рамка не уже «+ ^ 🖼 N», 120 px текста и ↵ 🎙, fullview.js pminView):
    // иначе строка модели, ужатая рамкой до «min», давала малый scrollWidth и «строка» оставалась в колонке 360 px.
    const narrow = html.classList.contains('eo-row') && !!trail && prompt.getBoundingClientRect().width - trailMin(trail) - 24 < Math.max(160, parseFloat(html.style.getPropertyValue('--eo-pmin-w')) || 0);
    // свернул человек (раздел 53, pmin) — строка и со скринами, и с текстом; раскроет pminView.
    const open = full && (narrow || !D.fullview.pmin && (performance.now() < dragUntil || !!document.querySelector('.epitaxy-chat-panel .epitaxy-approval-card') ||
      !!prompt?.querySelector(SEL.promptTiles) ||
      !!prompt?.querySelector('.ProseMirror')?.textContent.trim()));
    if (open !== html.classList.contains('eo-open')) html.classList.toggle('eo-open', open);
    if (full) tabletFocus(false);
  }
  // Вернуть фокус в поле. force — вход в режим. Не трогаем: выделение (копирование), нажатую мышь, чужие поля и своё открытое.
  function tabletFocus(force) {
    if (!html.classList.contains('eo-full') || document.hidden) return;
    const ed = document.querySelector(SEL.prompt + ' .ProseMirror');
    const a = document.activeElement;
    // r21-poloska: ручка и «⌄» поля (в body, не в .epitaxy-prompt) — фокус с них не уводим: Enter и пробел с клавиатуры.
    if (!ed || a === ed || a?.closest?.('.epitaxy-prompt, .eo-grip, .eo-plead')) return;
    if (!force) {
      // isCollapsed здесь врёт (выделение в ответе — а он true): смотрим текст выделения.
      if (D.context.pointerDown || getSelection()?.toString()) return;
      if (a?.matches?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
      // r24-revizor2 (находка r24-tema-vpered): фокус с клавиатуры (Tab, стрелки, возврат из меню) — не уводим: кнопки
      // столбика шапки и остальное доступны с клавиатуры, как без ⌘.; мышь (фокус без :focus-visible) — в поле, как было.
      if (a && a !== document.body && a.matches?.(':focus-visible')) return;
      if (D.hv.hv || D.video.vid || D.modes.mh || html.classList.contains('eo-viewing') || html.classList.contains('eo-grip-drag') ||
        D.fullview.ownOpen()) return;
    }
    ed.focus({ preventScroll: true });
  }
  const refocus = () => requestAnimationFrame(() => tabletFocus(false));
  addEventListener('pointerup', refocus, { signal });
  addEventListener('focusout', refocus, { capture: true, signal });
  addEventListener('focus', refocus, { signal });
  // Перетаскивание файла: dragover идёт, пока файл над окном, — держим поле раскрытым ещё 300 мс после последнего.
  const dragOpen = (e) => {
    if (!(html.classList.contains('eo-full') || html.classList.contains('eo-pline')) || !e.dataTransfer?.types?.includes('Files')) return;
    const was = performance.now() < dragUntil;
    dragUntil = performance.now() + 300;
    setTimeout(D.loop.schedule, 320);
    if (!was) D.loop.schedule();
  };
  addEventListener('dragenter', dragOpen, { capture: true, signal });
  addEventListener('dragover', dragOpen, { capture: true, signal });
  addEventListener('drop', () => { dragUntil = 0; setTimeout(D.loop.schedule, 50); }, { capture: true, signal });
  D.tablet = {
    get dragUntil() { return dragUntil; }, tabletOpen, tabletFocus,
  };
})();
