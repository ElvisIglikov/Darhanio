// feat/annot-panel.js — редактор скриншотов: вид панели рисования (разделители, серые «Отменить/Повторить», меню в окне, ⌘Z).
// Часть 2 из 2 раздела «9. Редактор скриншотов» (распил-2); инструменты рисования — feat/annot.js выше.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/14-annot.css.
// Опоры: D.signal, feat/annot.js (D.annot.q, D.annot.outer, D.annot.HISTORY),
//   feat/viewer-6.js (D.viewer.cacheToolbar), feat/viewer-2.js (D.viewer.sess), feat/viewer-7.js (D.viewer.lbz),
//   feat/video.js (D.video.vid).
// Зовут: feat/annot.js ×1.
// Отдаёт D.annotPanel: toolbarSeps.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от инструментов: здесь только вид и клавиши панели claude.ai, общего состояния с выбором фигур нет
//     (берёт D.annot.q, outer, HISTORY; отдаёт D.annotPanel.toolbarSeps — его зовёт annotator в feat/annot.js).
//     Ищешь «панель прыгает», «две полоски», «меню толщины обрезано», «⌘Z отменил не то» — здесь.
//   - разделители групп Ручка | фигуры | Текст | цвет, толщина | отменить, повторить; «Сохранить»,
//     «Очистить всё» и ✕ внизу спрятаны — закрыть = сохранить.
//   - пока настоящих «Отменить / Повторить» нет — серые копии из localStorage darhanio.annGhost: панель одной ширины
//
//   - меню панели рисования не обрезается краем окна: у панели справа раскрывается влево.
//   - ⌘Z / ⌘⇧Z / Ctrl+Y при открытом редакторе или нашем окне не уходят странице.
// Камни:
//   - подписи claude.ai Сохранить/Save, Закрыть/Close, Отменить/Undo, Повторить/Redo, Очистить всё/Clear all —
//     кнопки ищем по ним; не нашли — разделитель не ставим. Строка панели — первый ребёнок `[data-cds="EditorToolbar"]`
//     (у неё gap): разделители и копии — её прямыми детьми.
//   - сдвиг меню — свойство translate у обёртки (позицию Base UI не трогаем), пересчёт каждый кадр, пока меню открыто;
//     после нажатия ждём до 30 кадров — меню появляется не сразу.
//   - outer и HISTORY остались в feat/annot.js: их берут и чужие файлы (feat/header.js, feat/context.js,
//     feat/viewer-2.js) под прежними именами D.annot.outer / D.annot.HISTORY. Своя зона D.annotPanel, а не дописка в
//     D.annot: дописывать зону может только часть «-2.js» того же файла (tools/check, п. 1).
//   - слушатели (⌘Z, annFitKick) стоят сразу после feat/annot.js — тот же порядок регистраций, что до распила.
// Проверка: tools/test/zones/prosmotr/ (меню панели рисования); подробно — docs/resheniya/prosmotr.md.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const { q, outer, HISTORY } = D.annot;

  // Тонкие вертикальные разделители между группами и синяя «Сохранить»:
  // Ручка | фигуры | Текст | цвет, толщина | отменить, повторить, удалить | Сохранить ✕.
  // Ищем кнопки по подписям; не нашли какую-то — этот разделитель просто не ставим.
  function sep(editor, name, anchor, where) {
    if (!anchor || editor.querySelector(`.eo-sep[data-eo-sep="${name}"]`)) return;
    const s = document.createElement('span');
    s.className = 'eo-sep';
    s.setAttribute('data-eo-sep', name);
    s.setAttribute('aria-hidden', 'true');
    // В строке панели — прямым её ребёнком (у строки gap; внутри обёрток разделитель ломал промежутки).
    const row = anchor.closest('[data-cds="EditorToolbar"]')?.firstElementChild;
    let at = anchor;
    if (row && row.contains(anchor) && (name === 'undo' || name === 'save')) { while (at.parentElement !== row) at = at.parentElement; } else at = outer(anchor, editor); // Ручка и Текст — внутри группы инструментов
    at[where](s);
  }
  function toolbarSeps(editor) {
    const buttons = [...editor.querySelectorAll('button')];
    const save = buttons.find((b) => /^(Сохранить|Save)$/.test(b.textContent.trim()));
    if (save && !save.hasAttribute('data-eo-save')) save.setAttribute('data-eo-save', '');
    sep(editor, 'pen', q(editor, ['Ручка', 'Pen']), 'after');
    sep(editor, 'text', q(editor, ['Текст', 'Text']), 'after');
    ghostHistory(editor, save);
    sep(editor, 'undo', [...editor.querySelectorAll('button')].find((b) => /^(Отменить|Undo)/.test(b.getAttribute('aria-label') || '')), 'before');
    toolbarExtras(editor, save);
    D.viewer.cacheToolbar(editor);
    // Разделителя перед «Сохранить» больше нет: он и давал «две подряд полоски» — claude.ai вставляет
    // «Отменить / Повторить» перед блоком «Сохранить», то есть после него, рядом с нашим разделителем «undo».
    editor.querySelectorAll('.eo-sep[data-eo-sep="save"]').forEach((x) => x.remove());
  }
  /* Без «Сохранить», «Очистить всё» и ✕ внизу: закрыть = сохранить
     (✕ сверху, щелчок мимо, Esc — раздел 16, saveAndClose), не нужно — «Отменить». Кнопки остаются на странице
     невидимыми: «Сохранить» и «Закрыть» нажимаем сами. Прячем блок целиком (прямой ребёнок строки) — без пустого места. */
  function toolbarExtras(editor, save) {
    const close = [...editor.querySelectorAll('[data-cds="EditorToolbar"] button')].find((b) => /^(Закрыть|Close)$/.test(b.getAttribute('aria-label') || ''));
    const clear = [...editor.querySelectorAll('button[aria-label]')].filter((b) => /^(Очистить всё|Clear all)$/.test(b.getAttribute('aria-label')));
    for (const b of [save, close, ...clear]) {
      if (!b) continue;
      const row = b.closest('[data-cds="EditorToolbar"]')?.firstElementChild;
      let at = b;
      while (row && at.parentElement && at.parentElement !== row) at = at.parentElement;
      if (at.parentElement !== row || at.querySelector('button:not([data-eo-save]):not([aria-label="Закрыть"]):not([aria-label="Close"]):not([aria-label="Очистить всё"]):not([aria-label="Clear all"])')) at = b;
      if (!at.hasAttribute('data-eo-gone')) at.setAttribute('data-eo-gone', '');
    }
  }

  /* «Отменить / Повторить / Очистить всё» claude.ai показывает, только когда есть что отменять: нарисовал — панель
     шире, «Сохранить» — кнопки пропали, панель снова уже, «✕» уехал из-под руки.
     Пока настоящих нет — на их месте серые копии (неактивные, недоступные), так панель всегда одной ширины. Копии
     снимаем с настоящих, когда они есть, и помним в localStorage, чтобы были и при самом первом открытии. */
  const GHOST_KEY = 'darhanio.annGhost';
  function ghostHistory(editor, save) {
    const real = [...editor.querySelectorAll('button[aria-label]')].filter((b) => HISTORY.test(b.getAttribute('aria-label')) && !b.closest('[data-eo-ghost]'));
    const ghosts = editor.querySelectorAll('[data-eo-ghost]');
    if (real.length) {
      ghosts.forEach((g) => g.remove());
      const top = real[0].closest('[data-cds="EditorToolbar"]')?.firstElementChild;
      const wraps = real.map((b) => { let w = b; while (top && w.parentElement && w.parentElement !== top) w = w.parentElement; return w.parentElement === top ? w : b; });
      const htmlText = wraps.map((w) => w.outerHTML.replace(/\s(id|aria-describedby|aria-labelledby)="[^"]*"/g, '')).join('');
      if (localStorage.getItem(GHOST_KEY) !== htmlText) localStorage.setItem(GHOST_KEY, htmlText);
      return;
    }
    if (ghosts.length || !save) return;
    const cached = localStorage.getItem(GHOST_KEY);
    if (!cached) return;
    const tpl = document.createElement('template');
    tpl.innerHTML = cached;
    const nodes = [...tpl.content.children];
    for (const n of nodes) {
      n.setAttribute('data-eo-ghost', '');
      n.setAttribute('aria-hidden', 'true');
      n.inert = true;
      for (const b of n.querySelectorAll('button')) { b.disabled = true; b.tabIndex = -1; }
    }
    // Прямыми детьми строки панели (у неё gap — промежутки как у настоящих): перед блоком с «Сохранить»
    // и перед его разделителем, если он стоит рядом.
    const top = save.closest('[data-cds="EditorToolbar"]')?.firstElementChild;
    if (!top) return;
    let at = save;
    while (at.parentElement && at.parentElement !== top) at = at.parentElement;
    if (at.parentElement !== top) return;
    const prev = at.previousElementSibling;
    if (prev?.matches('.eo-sep[data-eo-sep="save"]')) at = prev;
    at.before(...nodes);
  }

  /* пока открыт редактор скриншота или наш просмотр (поле, чат,
     плеер, менеджер закладок), ⌘Z / ⌘⇧Z / Ctrl+Z / Ctrl+Y на страницу не уходят — ни в поле ввода (родная отмена
     браузера), ни в возврат удалённого скрина (раздел 15), ни к claude.ai. В редакторе — его «Отменить» / «Повторить»
     (нечего отменять — просто ничего). Своё поле внутри окна (подпись, поиск) отменяет своё, дальше не идёт. Слушатель
     стоит раньше остальных ⌘Z (раздел 15). */
  function ownModal() {
    const ed = document.querySelector('[data-image-annotator-popup]');
    if (ed) return ed;
    try {
      return D.viewer.sess?.overlay?.isConnected && D.viewer.sess.overlay || (D.viewer.lbz?.dlg?.isConnected && D.viewer.lbz.dlg) || (D.video.vid?.box?.isConnected && D.video.vid.box)
        || document.querySelector('.eo-bmm-veil, .eo-vw-dim') || null;
    } catch { return document.querySelector('.eo-bmm-veil, .eo-vw-dim'); }
  }
  addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.isComposing) return;
    const redo = (e.code === 'KeyZ' && e.shiftKey) || (e.code === 'KeyY' && e.ctrlKey && !e.metaKey);
    if (e.code !== 'KeyZ' && !redo) return;
    const root = ownModal();
    if (!root) return;
    const ed = document.querySelector('[data-image-annotator-popup]');
    const field = e.target instanceof Element && e.target.closest('input, textarea, [contenteditable=""], [contenteditable="true"]');
    if (field && (root.contains(field) || ed?.contains(field) || field.closest('.eo-bmm-veil'))) { e.stopImmediatePropagation(); return; }
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!ed) return;
    const want = redo ? /^(Повторить|Redo)$/ : /^(Отменить|Undo)$/;
    const b = [...ed.querySelectorAll('button[aria-label]')].find((x) => !x.closest('[data-eo-ghost]') && want.test(x.getAttribute('aria-label')));
    if (b && !b.disabled && b.getAttribute('aria-disabled') !== 'true') b.click();
  }, { capture: true, signal });

  /* ── Меню панели рисования — целиком в окне: панель сбоку (раскладка просмотра, раздел 16) — родное меню (толщина, цвет)
     claude.ai ставит под или над кнопкой от её левого края: у панели справа оно уходило за край области просмотра
     (в режиме «слева» окно редактора обрезано по правой панели, clip-path — CSS 16), подписи срезаны. Каждое меню
     кнопки панели рисования: панель сбоку — меню сбоку от неё, в сторону картинки (места нет — в другую), середина —
     на высоте кнопки; любое — не за краем области просмотра и окна (8 px). Сдвиг — свойством translate у обёртки меню
     (позицию Base UI не трогаем, пересчёт — каждый кадр, пока меню открыто). */
  const ANN_TB = '[data-cds="EditorToolbar"]', ANN_POP = '[data-image-annotator-popup]', ANN_OPEN = '[role="menu"][data-open]';
  const ANN_EXP = `${ANN_TB} [aria-haspopup][aria-expanded="true"]`;
  function annMenuFit(menu, trig) {
    const tbar = trig.closest(ANN_TB);
    const par = menu.parentElement;
    const pos = par && par !== document.body && /^(fixed|absolute)$/.test(getComputedStyle(par).position) ? par : menu;
    const was = pos.eoFit || [0, 0];
    const r = menu.getBoundingClientRect();
    if (!r.width || !tbar) return;
    const l0 = r.left - was[0], t0 = r.top - was[1];
    const ar = trig.closest(ANN_POP)?.getBoundingClientRect();
    const A = { l: Math.max(0, ar?.left ?? 0), t: Math.max(0, ar?.top ?? 0), r: Math.min(innerWidth, ar?.width ? ar.right : innerWidth), b: Math.min(innerHeight, ar?.height ? ar.bottom : innerHeight) };
    const PAD = 8, GAP = 6, tb = tbar.getBoundingClientRect(), b = trig.getBoundingClientRect();
    let x = l0, y = t0;
    if (tb.height > tb.width * 1.5) {
      const toL = tb.left - GAP - r.width, toR = tb.right + GAP;
      x = tb.left + tb.width / 2 > (A.l + A.r) / 2 ? (toL >= A.l + PAD ? toL : toR) : (toR + r.width <= A.r - PAD ? toR : toL);
      y = b.top + b.height / 2 - r.height / 2;
    } else if (y < A.t + PAD && t0 + r.height / 2 < tb.top + tb.height / 2) y = tb.bottom + GAP; // над панелью не входит — под неё
    else if (y + r.height > A.b - PAD && t0 + r.height / 2 > tb.top + tb.height / 2) y = tb.top - GAP - r.height; // и наоборот
    x = Math.max(A.l + PAD, Math.min(x, A.r - PAD - r.width));
    y = Math.max(A.t + PAD, Math.min(y, A.b - PAD - r.height));
    const d = [Math.round(x - l0), Math.round(y - t0)];
    if (d[0] === was[0] && d[1] === was[1]) return;
    pos.eoFit = d;
    pos.style.translate = d[0] || d[1] ? `${d[0]}px ${d[1]}px` : '';
  }
  let annFitRaf = 0, annFitN = 0;
  function annFitLoop() {
    annFitRaf = 0;
    let open = false;
    for (const m of document.querySelectorAll(ANN_OPEN)) {
      const id = m.getAttribute('aria-labelledby');
      let t = id ? document.getElementById(id) : null;
      if (!t) { const ex = document.querySelectorAll(ANN_EXP); if (ex.length === 1) t = ex[0]; }
      if (!t?.closest(ANN_TB)) continue;
      open = true;
      annMenuFit(m, t);
    }
    if (open || --annFitN > 0) annFitRaf = requestAnimationFrame(annFitLoop);
  }
  const annFitKick = (e) => {
    if (!(e.target instanceof Element) || !e.target.closest(ANN_TB)) return;
    annFitN = 30; // меню появляется не в том же кадре — ждём до полусекунды
    if (!annFitRaf) annFitRaf = requestAnimationFrame(annFitLoop);
  };
  for (const t of ['pointerdown', 'click', 'keydown']) addEventListener(t, annFitKick, { capture: true, passive: true, signal });
  signal.addEventListener('abort', () => cancelAnimationFrame(annFitRaf));
  D.annotPanel = {
    toolbarSeps,
  };
})();
