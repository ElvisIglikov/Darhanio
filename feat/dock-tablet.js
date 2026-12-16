// feat/dock-tablet.js — планшет: одна строка, фокус, вставка.
// Пила (tools/pila) из content.js: «54. Планшет: одна строка, фокус, вставка».
//
// Разделы: 54. Планшет: одна строка, фокус, вставка, 06.12.2026.
// Стили: css/04-dock.css, css/10-dock.css, css/29-dock.css, css/53-dock.css.
// Опоры: D.SEL, D.html, D.qsStill, D.signal, feat/fullview.js (D.fullview.pmin, D.fullview.ownOpen),
//   feat/context-2.js (D.context.pointerDown), core/ns.js (D.input.kbFocus), feat/html-panel.js (D.hv.hv),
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
     (или вышли из «Весь экран») — поле оставалось в два этажа. В раскрытом мерим строку при 8 px — на миг, как rowNeed
     (dock-2.js); замер помним по ширине строки и её тексту. */
  let tmKey = '', tmW = 0;
  function trailMin(trail) {
    const row = trail.closest(SEL.modelRow);
    if (!row || !html.classList.contains('eo-open')) return trail.scrollWidth; // в «строке» шрифт уже подобран
    const key = `${Math.round(row.getBoundingClientRect().width)}|${row.textContent}`;
    if (key === tmKey) return tmW;
    const fs = row.style.getPropertyValue('--eo-row-fs'), fit = row.hasAttribute('data-eo-fit');
    row.style.setProperty('--eo-row-fs', '8px');
    if (!fit) row.setAttribute('data-eo-fit', '');
    tmW = trail.scrollWidth;
    if (fs) row.style.setProperty('--eo-row-fs', fs); else row.style.removeProperty('--eo-row-fs');
    if (!fit) row.removeAttribute('data-eo-fit');
    tmKey = key;
    return tmW;
  }
  /* pole-kacheli: входы порога «узко» в двух видах разные — в «строке» .epitaxy-prompt ровняется по
     кольцу строки модели (kit/cols.js promptAlign), а подбор (dock-3.js fitRow) ужимает её шрифт кадр за кадром: поле
     в строке 400 → 391 → 382 px; в раскрытом — 394 px. «Строка» на 382 решала «узко» → раскрытое на 394 — «не узко» →
     «строка» → … (макет pole-rod, окно 752–768). Решение — с памятью, как tabMin (feat/header) и plusStep (fullview.js):
     «узко», решённое в «строке», держим в раскрытом, пока поле (ширина в раскрытом виде, первым его кадром) не станет
     шире на UZKO_H — окно раздвинули; сменился шрифт строки модели — память снимаем. Вне режима — памяти нет.
     Шрифт здесь — до подбора (--eo-row-base, dock-3.js fitRow: шрифт панели и масштаб), не подобранный: подобранный
     сам зависит от ширины поля, то есть от вида (kosyaki п.32 — две памяти на связанных входах: подбор с памятью fitStep
     менял шрифт вторым кадром раскрытого, и «узко» снималось — раскрытое ↔ «строка» по кругу). */
  const UZKO_H = 16;
  const uzko = { on: false, pw: null, fs: '' };
  // open — вид сейчас раскрытый (eo-open), raw — замер этого кадра, pw — ширина .epitaxy-prompt, fs — шрифт строки модели до подбора.
  const uzkoStep = (mem, open, raw, pw, fs) => {
    if (!open) { mem.on = raw; mem.pw = null; return raw; } // «строка»: замер как есть, «узко» — запомнили
    if (!mem.on) return raw; // раскрыто текстом, скринами — порог как был
    if (mem.pw == null) { mem.pw = pw; mem.fs = fs; return true; } // первый кадр раскрытого — его ширина
    if (mem.fs === fs && pw < mem.pw + UZKO_H) return true;
    mem.on = false; mem.pw = null;
    return raw;
  };
  /* noch-usadka (kosyaki п.32, «усадка»): в «строке» строка модели и на 8 px не влезла (fitRow — data-eo-fitrow="min"),
     а порог по trailMin ещё «не узко» (строка модели — это и «Облако» слева, не только trail): содержимое строки вылезало
     за поле, кольцо стояло на месте, promptAlign (kit/cols.js, край поля — по чернилам кольца) ужимал поле на этот вылет
     каждый кадр (2,8–3,5 px, ~10 кадров), пока порог не скажет «узко» (pole-rod: окно 768 — поле 407 → 384 → раскрыто).
     «Не влезло на 8 px» — уже «узко», решение одним кадром; вид тот же, что в конце усадки. В раскрытом — порог как был. */
  // pw — ширина .epitaxy-prompt, tw — trailMin, pmin — --eo-pmin-w, cut — в «строке» строка модели обрезана на пределе шрифта.
  const uzkoRaw = (pw, tw, pmin, cut) => cut || pw - tw - 24 < Math.max(160, pmin);
  function tabletOpen(full) {
    const prompt = D.qsStill(SEL.prompt); // короткий проход поля — на каждую клавишу, без обхода ленты
    // Узкое окно: полю в строке осталось бы меньше 160 px — строку не собираем, поле родное в два этажа (ширину берём у
    // .epitaxy-prompt и у содержимого строки модели; в двух видах они разные — решение с памятью, uzkoStep выше).
    const trail = prompt?.querySelector('[data-cds-part="chin-trailing"]');
    // r21-ramka: порог — не меньше --eo-pmin-w (рамка не уже «+ ^ 🖼 N», 120 px текста и ↵ 🎙, fullview.js pminView):
    // иначе строка модели, ужатая рамкой до «min», давала малый scrollWidth и «строка» оставалась в колонке 360 px.
    const rowOn = html.classList.contains('eo-row') && !!trail;
    const pw = rowOn ? prompt.getBoundingClientRect().width : 0;
    const was = html.classList.contains('eo-open'), mRow = rowOn ? trail.closest(SEL.modelRow) : null;
    const narrow = rowOn && uzkoStep(uzko, was, uzkoRaw(pw, trailMin(trail), parseFloat(html.style.getPropertyValue('--eo-pmin-w')) || 0,
      !was && mRow?.getAttribute('data-eo-fitrow') === 'min'), pw, mRow?.style.getPropertyValue('--eo-row-base') || '');
    if (!rowOn) uzko.on = false;
    // свернул человек (раздел 53, pmin) — строка и со скринами, и с текстом; раскроет pminView.
    const open = full && (narrow || !D.fullview.pmin && (performance.now() < dragUntil || !!D.qsStill('.epitaxy-chat-panel .epitaxy-approval-card') ||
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
      // poteri-b: одного :focus-visible мало — меню, открытое щелчком, на Esc возвращает фокус своей кнопке (Radix у
      // claude.ai, kit/menu.js), а Chrome после любой клавиши ставит ей :focus-visible: кнопка шапки держала фокус, и
      // столбик горел в покое (сценарий shapka/rejka). Не уводим, только если до кнопки шли с клавиатуры (D.input, core/ns.js).
      if (a && a !== document.body && D.input.kbFocus(a)) return;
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
