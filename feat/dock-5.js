// feat/dock-5.js — поле и раскладка: шапка и поле в правой панели, правая панель, «Панель активности», строка под полем, ⌘⏎.
// Пила (tools/pila) из content.js: «3. Cmd+Enter в поле ввода = новая строка», «71. Линия правой панели — как у левой». Часть 5 из 6: порядок действий при загрузке (п. 2.3).
//
// Разделы: 3. Cmd+Enter в поле ввода = новая строка; 71. Линия правой панели — как у левой.
// Стили: css/02-dock.css, css/04-dock.css, css/10-dock.css, css/12-dock.css, css/16-dock.css, css/29-dock.css,
//   css/32-dock.css, css/34-dock.css, css/48-dock.css, css/53-dock.css, css/68-dock.css.
// Опоры: D.signal.
// Зовут: feat/dock-6.js ×2.
// Отдаёт D.dock: redgeDown, redge.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - линия правой панели — как у левой: щелчок скрывает, у скрытой — линия у края, наведение и щелчок раскрывают.
//   - поле нужно человеку (печать, вставка, файлы) — режим не выключаем, поле раскрывает раздел 54.
// Камни:
//   - справа ручка claude.ai только тянет: наш — щелчок без сдвига, тянуть — родным; у левой панели линия — родная
//     ручка .dframe-resize-…
// Проверка: tools/test/zones/pole/; подробно — docs/resheniya/pole.md.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;

  /* ───────────── 3. Cmd+Enter в поле ввода = новая строка ─────────────
     Обычно Cmd+Enter отправляет (или ставит в очередь), Option+Enter — новая строка.
     Перехватываем Cmd+Enter, который нажал сам человек, и отдаём полю Option+Enter. */
  addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.isComposing) return;
    const editor = e.target.closest?.('.epitaxy-prompt [contenteditable="true"]');
    if (!editor) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, altKey: true, bubbles: true, cancelable: true }));
  }, { capture: true, signal });
  // Поле нужно человеку (печать, вставка, файлы) — раскрывает раздел 54, режим не выключаем.

  /* ───────────── 71. Линия правой панели — как у левой ─────────────
     У левой панели claude.ai линия — ручка .dframe-resize-
     handle: тянуть — ширина, щелчок без сдвига — скрыть; у скрытой у края полоса .df-sidebar-edge-strip — наведение
     зажигает линию (1px, --cds-fill-accent), щелчок раскрывает. Справа ручка claude.ai только тянет. Делаем так же:
     щелчок без сдвига по родной ручке у левого края правой панели — то же, что кнопка 2 «Боковая панель» (поле сбоку —
     вход в полный просмотр, раздел 53; иначе родное закрытие и «человек скрыл», раздел 5); тянуть — как было, родным.
     Панель скрыта — у правого края своя полоса .eo-redge (зеркало левой: 8px, линия по наведению), щелчок — вернуть. */
  let redgeDown = null;
  let redge = null;
  Object.defineProperties(D.dock, Object.getOwnPropertyDescriptors({
    get redgeDown() { return redgeDown; }, set redgeDown(v$) { redgeDown = v$; },
    get redge() { return redge; }, set redge(v$) { redge = v$; },
  }));
})();
