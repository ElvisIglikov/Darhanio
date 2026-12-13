// feat/annot.js — редактор скриншотов: инструменты рисования (фигуры, тонкая линия, память цвета и толщины).
// Пила (tools/pila) из content.js: «9. Редактор скриншотов». Часть 1 из 2; вид панели (разделители, серые копии
// «Отменить/Повторить», меню в окне, ⌘Z) — feat/annot-panel.js, сразу ниже в манифесте (распил-2).
//
// Разделы: 9. Редактор скриншотов.
// Стили: css/14-annot.css.
// Опоры: D.html, D.qsAll, D.signal, D.t, feat/context-2.js (D.context.wait), feat/viewer-2.js (D.viewer.sess),
//   feat/annot-panel.js (D.annotPanel.toolbarSeps).
// Зовут: feat/viewer-6.js ×4, feat/annot-panel.js ×3, feat/viewer-7.js ×2, feat/context.js ×1, kit/overlay.js ×1,
//   feat/header.js ×1, feat/viewer-2.js ×1, feat/viewer-3.js ×1, feat/viewer-4.js ×1, feat/viewer-5.js ×1,
//   feat/header-2.js ×1.
// Отдаёт D.annot: q, press, outer, HISTORY, stroking, annotator.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от вида панели: здесь всё, что выбирает инструмент через меню claude.ai, — у этих частей общее состояние
//     (замок selecting, shapesBusy, stickyShape, thinSaved), делить их — значит открывать его наружу. Ищешь «фигура не
//     выбирается», «тонкая толстеет», «цвет не запомнился» — здесь; «панель прыгает», «меню обрезано» — annot-panel.js.
//   - открыл скриншот в поле — сразу редактор с рисованием; фигуры — отдельными кнопками в ряд: наша кнопка сама
//     открывает меню «Фигуры» и выбирает пункт, как нажал бы человек.
//   - «Тонкая линия» — отдельный инструмент первым, «Толстая» под ней, значки 1 и 3,5 px.
//   - при открытии — всегда «Шаг» (цифры), цвет и толщина — последние (localStorage darhanio.annTool).
// Камни:
//   - панель `[data-cds="EditorToolbar"]` и подписи Фигуры/Shapes, Ручка/Pen, Линия/Line, Шаг/Step, Толщина/Line width:
//     claude.ai перерисовывает панель — кнопки фигур ставим заново, не больше 3 попыток (ae6d7fc).
//   - меню «Фигуры» claude.ai открывает на pointerdown. Пока открываем его сами, все меню страницы невидимы
//     (html.eo-menu-quiet) — класс снимается сам через 1,5 с и при выключении копии (feedef0): без срока у человека
//     пропали бы все меню claude.ai.
//   - толщину меняем только при нажатом инструменте: в покое resizeSelection claude.ai перекрашивает выделенную
//     фигуру (f27e4d7).
//   - снять фигуру можно только ею же: дважды жмём Ручку; eoKeep — первое нажатие запомненной фигуры в новом окне не
//     снимает (7e7bdef).
//   - D.annotPanel.toolbarSeps (вид панели) annotator зовёт уже в цикле — annot-panel.js к тому времени загружен.
// Проверка: tools/test/zones/prosmotr/; подробно — docs/resheniya/prosmotr.md.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;

  /* ───────────── 9. Редактор скриншотов ─────────────
     Открыл скриншот в поле ввода — сразу редактор с рисованием (сами нажимаем
     «Аннотировать изображение», как нажал бы человек). В панели редактора пункты меню «Фигуры» (линия,
     стрелка, прямоугольник, эллипс, шаг, скрыть) — отдельными кнопками в ряд. Наша кнопка, когда её нажимает
     человек, незаметно открывает то же меню и выбирает в нём пункт. */
  const seenPreview = new WeakSet();
  const seenEditor = new WeakSet();
  const q = (root, labels) => root.querySelector(labels.map((l) => `button[aria-label="${l}"]`).join(', '));
  /* Общие с видом панели (feat/annot-panel.js) и чужими файлами (D.annot.outer, D.annot.HISTORY): outer — внешняя
     обёртка-одиночка узла внутри root (разделители панели, «⌄» шапки); HISTORY — подписи «Отменить / Повторить /
     Очистить всё» claude.ai (серые копии на их месте — annot-panel.js). */
  const outer = (el, root) => { while (el.parentElement && el.parentElement !== root && el.parentElement.children.length === 1) el = el.parentElement; return el; };
  const HISTORY = /^(Отменить|Повторить|Очистить всё|Undo|Redo|Clear all)$/;
  /* Пока сами открываем меню «Фигуры», все меню страницы невидимы (CSS 17, html.eo-menu-quiet). Страховка: если выбор
     фигуры сорвётся посередине (ошибка, пришла новая копия скрипта), класс остался бы навсегда — и у человека пропали
     бы все меню claude.ai. Поэтому он сам снимается через 1,5 с после последнего включения и при выключении скрипта. */
  let quietTimer = 0;
  const quiet = (on) => {
    html.classList.toggle('eo-menu-quiet', on);
    clearTimeout(quietTimer);
    if (on) quietTimer = setTimeout(() => html.classList.remove('eo-menu-quiet'), 1500);
  };
  signal.addEventListener('abort', () => quiet(false));
  /* Нажатие целиком (нажал — отпустил — click). С 03.12.2026 claude.ai открывает меню «Фигуры» на нажатии кнопки
     мыши (pointerdown), а не на click — от одного .click() меню не открывалось, наших кнопок фигур не было и
     панель выглядела «сломанной». Второе такое нажатие меню закрывает. */
  function press(el) {
    const r = el.getBoundingClientRect();
    const o = { bubbles: true, cancelable: true, composed: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0, buttons: 1, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    el.dispatchEvent(new PointerEvent('pointerdown', o));
    el.dispatchEvent(new MouseEvent('mousedown', o));
    const up = { ...o, buttons: 0 };
    el.dispatchEvent(new PointerEvent('pointerup', up));
    el.dispatchEvent(new MouseEvent('mouseup', up));
    el.dispatchEvent(new MouseEvent('click', up));
  }
  const menuOpen = (shapes) => shapes.getAttribute('aria-expanded') === 'true';

  async function openShapesMenu(shapes, step = 25) {
    quiet(true);
    if (!menuOpen(shapes)) press(shapes);
    let menu = null;
    // Только открытое меню: закрывающееся (data-open уже снят) ещё висит в DOM, пока идёт анимация.
    for (let i = 0; i < 500 / step && !menu; i++) { await D.context.wait(step); menu = document.querySelector(`[role="menu"][data-open][aria-labelledby="${shapes.id}"]`) || document.querySelector('[role="menu"][data-open]'); }
    return menu;
  }

  // Подпись пункта без значка: значок — шрифтовой (span[data-cds="Icon"]), его символ попадал в подпись («?Прямоугольник»).
  const textWithoutIcons = (el) => { const c = el.cloneNode(true); c.querySelectorAll('svg, [data-cds="Icon"]').forEach((i) => i.remove()); return c.textContent.trim(); };

  /* Кнопки фигур ставим заново, если claude.ai перерисовал панель (наши пропали, снова видно «Фигуры»): раньше
     ставили один раз на окно, и после перерисовки панель оставалась родной. Не больше 3 попыток на кнопку. */
  const shapeTries = new WeakMap();
  let shapesBusy = false;
  /* Липкая фигура: наша кнопка нажата, а claude.ai после штриха стоит на указателе и держит новую фигуру
     выделенной — это покой, а не повод перевыбирать. Имя — здесь, а не только в aria-pressed: при пересборке панели
     «Фигуры» в покое не нажата, и без него липкость молча терялась бы. selecting — идущий выбор пункта (один на всех). */
  let stickyShape = '';
  let selecting = null;
  // Шаги выбора — по одному (тот же замок selecting, что у eoSelect).
  const viaLock = async (fn) => {
    while (selecting) await selecting;
    const run = (async () => { try { await fn(); } finally { quiet(false); } })();
    selecting = run;
    try { await run; } finally { if (selecting === run) { selecting = null; tbReady(); } }
  };

  /* ── «Тонкая линия» ──
     Отдельная кнопка после «Линии»: тот же пункт «Линия» меню «Фигуры», а толщина claude.ai — «Тонкая» (Thin, 2 px,
     первый пункт меню толщины). Толщина у claude.ai одна на все инструменты, поэтому толщину человека помним (thinSaved —
     номер пункта) и возвращаем, когда он берёт другой инструмент. Толщину меняем только после смены инструмента: тогда
     claude.ai уже снял выделение, и толщина не перекрасит нарисованную фигуру (resizeSelection). Человек сменил толщину,
     пока нажата тонкая, — это его толщина для остальных инструментов, а тонкая остаётся тонкой.
     тонкая — первой, значки — свои, штрих 1 и 3.5 px,
     подписи «Тонкая линия» и «Толстая линия» (толстая — пункт «Линия» с толщиной человека). Толщина у claude.ai
     перекрашивает выделенную фигуру (resizeSelection), а выделение есть только у «указателя» (ни один инструмент не нажат:
     после штриха claude.ai сам на нём, новая фигура выделена; при выборе инструмента выделение снимается). Было — снять
     тонкую в покое (и вернуть толщину человека) сразу после штриха: только что начерченная тонкая линия толстела. Теперь
     толщину меняем только при нажатом инструменте (toolOn), иначе — при следующем выборе инструмента. */
  const THIN = () => D.t('Тонкая линия', 'Thin line');
  const THICK = () => D.t('Толстая линия', 'Thick line');
  let thinSaved = null; // номер пункта толщины человека, пока стоит тонкая; null — толщину не трогали
  let thinDesc = null; // подпись кнопки толщины при тонкой (aria-description) — меню лишний раз не открываем
  const lineIcon = (w) => {
    const t = document.createElement('template');
    t.innerHTML = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" aria-hidden="true"><path d="M4.5 15.5 15.5 4.5"/></svg>`;
    return t.content.firstChild;
  };
  // Нажат инструмент рисования (Ручка, Фигуры, Текст) — не «указатель»: выделенной фигуры у claude.ai нет.
  const toolOn = (editor) => [['Ручка', 'Pen'], ['Фигуры', 'Shapes'], ['Текст', 'Text']].some((l) => q(editor, l)?.getAttribute('aria-pressed') === 'true');
  // Кнопка толщины: по подписи, иначе последняя кнопка-меню с текущим значением (aria-description) после «Фигур» и цвета.
  const widthBtn = (editor) => {
    const bar = editor.querySelector('[data-cds="EditorToolbar"]');
    if (!bar) return null;
    const named = [...bar.querySelectorAll('button[aria-label]')].find((x) => /^(Line width|Толщина( линии)?|Ширина линии)$/i.test(x.getAttribute('aria-label')));
    if (named) return named;
    const shapes = q(bar, ['Фигуры', 'Shapes']);
    const trig = [...bar.querySelectorAll('button[aria-description]')].filter((x) => x !== shapes && !x.closest('[data-eo-ghost]'));
    return trig.length >= 2 ? trig[trig.length - 1] : null;
  };
  // Отметить пункт толщины idx (−1 — только узнать). Ответ — какой пункт был отмечен (−1 — не понять; −2 — не трогали:
  // «указатель», выделенная фигура перекрасилась бы).
  async function widthPick(editor, idx, step) {
    const wb = widthBtn(editor);
    if (!wb) return -1;
    if (idx >= 0 && !toolOn(editor)) return -2;
    const menu = await openShapesMenu(wb, step);
    const its = menu ? [...menu.querySelectorAll('[role^="menuitem"]')] : [];
    const was = its.findIndex((x) => x.getAttribute('aria-checked') === 'true' || x.hasAttribute('data-checked'));
    if (idx >= 0 && its[idx] && idx !== was) its[idx].click();
    for (let k = 0; k < 100 / step && menuOpen(wb); k++) await D.context.wait(step);
    if (menuOpen(wb)) press(wb);
    await D.context.wait(30);
    quiet(false);
    return was;
  }
  async function thinWidth(editor, on, step) {
    const wb = widthBtn(editor);
    if (!wb) return;
    if (on) {
      if (thinDesc !== null && wb.getAttribute('aria-description') === thinDesc) return;
      const was = await widthPick(editor, 0, step);
      if (was === -2) return; // тонкую поставит выбор инструмента (eoSelect)
      if (thinSaved === null && was !== 0) thinSaved = was > 0 ? was : 1; // не поняли — «Средняя» (у claude.ai по умолчанию)
      await D.context.wait(Math.max(step, 25));
      thinDesc = wb.getAttribute('aria-description');
    } else if (thinSaved !== null) {
      const i = thinSaved;
      if (await widthPick(editor, i, step) === -2) return; // вернём при следующем выборе инструмента
      if (thinSaved === i) thinSaved = null;
      thinDesc = null;
    }
  }
  addEventListener('click', (e) => {
    if (!e.isTrusted || stickyShape !== THIN()) return;
    const it = e.target.closest?.('[role="menu"] [role^="menuitem"]');
    const ed = it && document.querySelector('[data-image-annotator-popup]');
    const wb = ed && widthBtn(ed);
    if (!wb) return;
    const menu = it.closest('[role="menu"]');
    if (menu.getAttribute('aria-labelledby') !== wb.id && !menuOpen(wb)) return;
    const idx = [...menu.querySelectorAll('[role^="menuitem"]')].indexOf(it);
    if (idx < 0) return;
    thinSaved = idx === 0 ? null : idx;
    thinDesc = null;
    setTimeout(() => viaLock(() => thinWidth(ed, true, 25)), 150);
  }, { capture: true, signal });

  async function shapeButtons(editor) {
    const shapes = q(editor, ['Фигуры', 'Shapes']);
    const pen = q(editor, ['Ручка', 'Pen']);
    const text = q(editor, ['Текст', 'Text']);
    seenEditor.add(editor);
    if (!shapes || !pen || shapesBusy || (shapeTries.get(shapes) || 0) >= 3) return;
    shapeTries.set(shapes, (shapeTries.get(shapes) || 0) + 1);
    shapesBusy = true;
    let items = [];
    try {
      editor.querySelectorAll('.eo-shape').forEach((b) => b.remove()); // от прошлой копии скрипта или старой панели
      const menu = await openShapesMenu(shapes);
      items = menu ? [...menu.querySelectorAll('[role^="menuitem"]')].map((m) => ({ label: textWithoutIcons(m), icon: m.querySelector('svg, [data-cds="Icon"]')?.cloneNode(true) })) : [];
      if (menuOpen(shapes)) press(shapes); // закрыть меню
      await D.context.wait(50);
    } finally {
      quiet(false);
      shapesBusy = false;
    }
    if (!items.length || !shapes.isConnected || editor.querySelector('.eo-shape')) return;

    const mine = [];
    const unpress = () => { stickyShape = ''; mine.forEach((b) => b.setAttribute('aria-pressed', 'false')); };
    const pick = (b) => { unpress(); b.setAttribute('aria-pressed', 'true'); stickyShape = b.getAttribute('aria-label'); };
    /* Снять фигуру: у claude.ai снимается только нажатием на тот же инструмент, а «Фигуры» открывает меню. Поэтому
       нажимаем Ручку дважды (выбрать и снять); пока идёт переключение, Ручка не выглядит выбранной (data-eo-mute). */
    const toolOff = async () => {
      pen.setAttribute('data-eo-mute', '');
      try {
        for (const want of ['true', 'false']) {
          if (pen.getAttribute('aria-pressed') !== want) pen.click();
          for (let k = 0; k < 8 && pen.getAttribute('aria-pressed') !== want; k++) await D.context.wait(25);
        }
      } finally {
        pen.removeAttribute('data-eo-mute');
      }
    };
    // «Тонкая линия» — та же «Линия» claude.ai, но всегда тонкой толщины (Thin, 2 px); см. thinWidth ниже.
    const lineAt = items.findIndex((it) => /^(Линия|Line)$/.test(it.label));
    const list = items.map((it, i) => (i === lineAt ? { label: THICK(), icon: lineIcon(3.5), i } : { ...it, i }));
    if (lineAt >= 0) list.splice(lineAt, 0, { label: THIN(), icon: lineIcon(1), i: lineAt, thin: true }); // тонкая — сверху
    list.forEach(({ label, icon, i, thin }) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `${pen.className} eo-shape${thin ? ' eo-thin' : ''}`;
      b.setAttribute('aria-label', label);
      b.setAttribute('aria-pressed', 'false');
      b.title = label;
      if (icon) b.append(icon); else b.textContent = label.slice(0, 2);
      const item = items[i].label; // пункт меню «Фигуры»: у тонкой — «Линия»
      // Инструмент срабатывал со второго нажатия: выбираем пункт, пока «Фигуры» не скажет,
      // что выбран именно он (aria-description = название, aria-pressed = true), — не больше трёх попыток.
      const chosen = () => shapes.getAttribute('aria-description') === item && shapes.getAttribute('aria-pressed') === 'true';
      // fast — шаг ожидания 5 мс: выбор идёт, пока человек уже держит кнопку мыши на холсте.
      // Выборы не идут разом (два пути открывали бы одно меню наперебой). Ответ — выбран ли пункт.
      // Толщину ставим после выбора инструмента: при смене инструмента claude.ai снимает выделение, и толщина не
      // перекрасит только что нарисованную фигуру (resizeSelection).
      b.eoSelect = async (fast) => {
        while (selecting) await selecting;
        const step = fast ? 5 : 25;
        const run = (async () => {
          try {
            for (let attempt = 0; attempt < 3 && !chosen(); attempt++) {
              const m = await openShapesMenu(shapes, step);
              const it = m && m.querySelectorAll('[role^="menuitem"]')[i];
              if (it) it.click(); else if (menuOpen(shapes)) press(shapes);
              for (let k = 0; k < 150 / step && !chosen(); k++) await D.context.wait(step);
            }
            if (chosen()) await thinWidth(editor, !!thin, step);
          } finally {
            quiet(false);
          }
        })();
        selecting = run;
        try { await run; } finally { if (selecting === run) { selecting = null; tbReady(); } }
        return chosen();
      };
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const keep = b.eoKeep;
        b.eoKeep = false;
        /* Повторное нажатие на нажатую фигуру её снимает — как у Ручки и Текста (проход чек-листа 03.12, группа 11).
           В покое (липкая, claude.ai на указателе) инструмент у claude.ai не выбран: снимаем только нажатие, иначе
           выбор инструмента сбил бы выделение фигуры. */
        if (!keep && b.getAttribute('aria-pressed') === 'true') {
          const was = chosen();
          unpress();
          (was ? toolOff() : Promise.resolve()).then(() => thin && viaLock(() => thinWidth(editor, false, 25)));
          return;
        }
        pick(b); // нажатая сразу, не дожидаясь меню
        b.eoSelect();
      });
      // Панель перерисована, а фигура уже выбрана (у claude.ai или липкая в покое) — наша кнопка этой фигуры сразу нажата.
      // «Линия» и «Тонкая линия» — один пункт claude.ai: какую нажать, говорит stickyShape.
      const mineSticky = stickyShape === label || (!stickyShape && !thin);
      if (shapes.getAttribute('aria-pressed') === 'true' ? shapes.getAttribute('aria-description') === item && (lineAt !== i || mineSticky)
        : stickyShape === label && pen.getAttribute('aria-pressed') !== 'true' && text?.getAttribute('aria-pressed') !== 'true') pick(b);
      mine.push(b);
    });
    shapes.before(...mine);
    shapes.setAttribute('data-eo-hidden', '');
    /* Нарисовал фигуру — claude.ai переключает на указатель, и каждую следующую надо снова выбирать. Перевыбирать сразу после штриха нельзя (выделение новой фигуры гасло, взять её было
       нельзя, следующий штрих терялся) — выбираем, когда человек начинает новый штрих по пустому месту (раздел 9,
       слушатель «липкой фигуры» ниже). */
    // Ручка и Текст — свои инструменты: наши кнопки фигур тогда не нажаты.
    for (const t of [pen, text]) t?.addEventListener('click', () => { unpress(); setTimeout(() => viaLock(() => thinWidth(editor, false, 25)), 80); }, { signal });
    // Тонкая не нажата, а толщина ещё «тонкая» с прошлого раза (редактор закрыли с тонкой линией) — вернуть свою.
    if (thinSaved !== null && stickyShape !== THIN()) setTimeout(() => viaLock(() => thinWidth(editor, false, 25)), 300);
    /* 0.6.83: только что открытый редактор — сразу инструмент «Шаг»
       (①), выбранный по-настоящему (через меню «Фигуры») и видный выбранным (html.eo-ann-fresh снимаем). Не трогаем,
       если инструмент выбирает другой путь: «рисовать» из просмотра чата (sess.fromChat) или переход к соседней
       картинке (sess.switching) — там выбирают свой инструмент, наш выбор с ним бы спорил. */
    const step = mine.find((x) => /^(Шаг|Step)$/.test(x.getAttribute('aria-label') || ''));
    if (step && html.classList.contains('eo-ann-fresh') && !D.viewer.sess?.fromChat && !D.viewer.sess?.switching) {
      html.classList.remove('eo-ann-fresh');
      // «Шаг» (цифры) — всегда; цвет и толщина — запомненные.
      annRestore(editor, () => { if (!chosenStep()) { pick(step); step.eoSelect(); } });
    }
    function chosenStep() { return shapes.getAttribute('aria-pressed') === 'true' && shapes.getAttribute('aria-description') === step.getAttribute('aria-label'); }
  }

  /* только что открытый редактор — все инструменты серые и «Сохранить» серая
     (раньше инструмент выглядел выбранным, а рисовать им было нельзя). Человек нажал инструмент или начал
     рисовать — html.eo-ann-fresh снимаем: выбранный инструмент виден, «Сохранить» голубая (CSS, раздел 17). */
  addEventListener('pointerdown', (e) => {
    if (!e.isTrusted || !html.classList.contains('eo-ann-fresh')) return;
    const t = e.target.closest?.('[data-image-annotator-popup] *');
    if (!t || t.closest('[data-eo-save], button[aria-label="Закрыть"], button[aria-label="Close"]')) return;
    html.classList.remove('eo-ann-fresh');
    // Нажали инструмент, который редактор запомнил с прошлого раза (он нажат, но выглядел серым): только показываем
    // его выбранным, а нажатие гасим — иначе claude.ai его бы снял (инструменты переключаются).
    const b = t.closest('button');
    if (b?.classList.contains('eo-shape') && b.getAttribute('aria-pressed') === 'true') b.eoKeep = true; // запомненная фигура: первое нажатие её не снимает
    if (b?.getAttribute('aria-pressed') === 'true' && !b.classList.contains('eo-shape') && !b.closest('[data-eo-away]')) {
      e.preventDefault();
      addEventListener('click', (c) => { if (c.target.closest?.('button') === b) { c.preventDefault(); c.stopImmediatePropagation(); } }, { capture: true, once: true, signal });
    }
  }, { capture: true, signal });

  /* Липкая фигура. Пока человек держит кнопку
     мыши на холсте и пока claude.ai держит выделение, мы ничего не нажимаем. Инструмент включаем, когда человек
     начинает штрих по пустому месту: claude.ai пишет в стиль холста, что под курсором — cursor: default (пусто),
     grab (контур фигуры), *-resize (ручки), crosshair (инструмент уже включён). Над фигурой не вмешиваемся вовсе —
     выделение, перенос и размер делает claude.ai. Нажатие человека держим, пока выбирается пункт меню «Фигуры» (иначе
     его движения и отпускание попали бы в невидимую подложку меню и закрыли его), потом отдаём холсту то же нажатие
     с исходной точки: дальше настоящие события идут в холст сами. stroking — идёт штрих (жесты окна его не трогают). */
  let stroking = false;
  let held = null; // { x, y, mx, my, up } — придержанное нажатие на холст
  const fireCanvas = (cv, type, x, y, buttons) => cv.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true,
    clientX: x, clientY: y, button: 0, buttons, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
  addEventListener('pointerdown', async (e) => {
    if (!e.isTrusted) return;
    const cv = e.target.closest?.('[data-image-annotator-popup] canvas');
    stroking = !!cv && e.button === 0;
    if (held) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (!stroking || cv.style.cursor !== 'default') return;
    const ed = cv.closest('[data-image-annotator-popup]');
    const on = ed.querySelector('.eo-shape[aria-pressed="true"]');
    const shapes = q(ed, ['Фигуры', 'Shapes']);
    if (!on?.eoSelect || !shapes || shapes.getAttribute('aria-pressed') === 'true' || shapesBusy) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const h = held = { x: e.clientX, y: e.clientY, mx: e.clientX, my: e.clientY, up: null };
    let ok = false;
    try { ok = await on.eoSelect(true); } finally { held = null; }
    if (!ok || !cv.isConnected) return; // не включилось — ничего не шлём
    fireCanvas(cv, 'pointerdown', h.x, h.y, 1);
    if (h.mx !== h.x || h.my !== h.y) fireCanvas(cv, 'pointermove', h.mx, h.my, 1);
    if (h.up) fireCanvas(cv, 'pointerup', h.up.x, h.up.y, 0);
  }, { capture: true, signal });
  for (const ev of ['mousedown', 'pointermove', 'mousemove', 'pointerup', 'mouseup', 'click', 'pointercancel']) {
    addEventListener(ev, (e) => {
      if (!e.isTrusted) return;
      if (ev === 'pointerup' || ev === 'pointercancel' || (ev === 'pointermove' && !(e.buttons & 1))) stroking = false;
      if (!held) return;
      if (ev === 'pointermove' && !held.up) { held.mx = e.clientX; held.my = e.clientY; }
      if (ev === 'pointerup') held.up = { x: e.clientX, y: e.clientY };
      e.preventDefault();
      e.stopImmediatePropagation();
    }, { capture: true, signal });
  }

  /* ── Редактор помнит цвет и толщину. Инструмент при открытии — всегда «Шаг» (цифры), как было; цвет и толщина — последние, в
     localStorage, общие для всех вкладок. Ставим их тем же меню claude.ai, что человек (невидимо, как фигуры), — только
     если они другие, и до «Шага» (выделения в свежем редакторе нет — нарисованное не перекрасится). Толщину при
     «Тонкой линии» не пишем: это не толщина человека. */
  const ANN_KEY = 'darhanio.annTool';
  const ANN_COLOR = /^(Цвет( чернил)?|Цвет линии|Ink colou?r|Colou?r|Stroke colou?r)$/i;
  const ANN_WIDTH = /^(Толщина( линии)?|Ширина линии|Line width|Stroke width|Thickness)$/i;
  let annBusy = false;
  const annMem = () => { try { const v = JSON.parse(localStorage.getItem(ANN_KEY) || 'null'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
  const annMenuBtn = (ed, re) => [...ed.querySelectorAll('[data-cds="EditorToolbar"] button[aria-haspopup]')].find((b) => re.test(b.getAttribute('aria-label') || ''));
  const annWidthBtn = (ed) => annMenuBtn(ed, ANN_WIDTH) || widthBtn(ed);
  function annRemember(ed) {
    if (annBusy || shapesBusy || selecting || html.classList.contains('eo-ann-fresh') || !ed.querySelector('.eo-shape')) return;
    const m = annMem();
    const color = annMenuBtn(ed, ANN_COLOR)?.getAttribute('aria-description') || '';
    const width = stickyShape === THIN() || thinSaved !== null ? '' : annWidthBtn(ed)?.getAttribute('aria-description') || ''; // тонкая ещё стоит — не толщина человека
    const next = { color: color || m.color || '', width: width || m.width || '' };
    if (next.color === m.color && next.width === m.width && !m.tool) return;
    try { localStorage.setItem(ANN_KEY, JSON.stringify(next)); } catch { /* хранилище закрыто — не помним */ }
  }
  // Пункт меню кнопки btn с подписью label — нажать (меню открываем тем же нажатием, что человек). Ответ — получилось ли.
  async function annMenuPick(btn, label) {
    if (!btn || !label || btn.getAttribute('aria-description') === label) return true;
    quiet(true);
    try {
      if (btn.getAttribute('aria-expanded') !== 'true') press(btn);
      let menu = null;
      for (let i = 0; i < 20 && !menu; i++) { await D.context.wait(25); menu = (btn.id && document.querySelector(`[role="menu"][data-open][aria-labelledby="${CSS.escape(btn.id)}"]`)) || document.querySelector('[role="menu"][data-open]'); }
      const item = menu && [...menu.querySelectorAll('[role^="menuitem"]')].find((m) => textWithoutIcons(m) === label || m.getAttribute('aria-label') === label);
      if (item) item.click(); else if (btn.getAttribute('aria-expanded') === 'true') press(btn);
      for (let k = 0; k < 8 && btn.getAttribute('aria-description') !== label; k++) await D.context.wait(25);
      return btn.getAttribute('aria-description') === label;
    } finally {
      quiet(false);
    }
  }
  // Свежий редактор: цвет и толщина — запомненные, потом then() — «Шаг».
  async function annRestore(ed, then) {
    const m = annMem();
    if (m.color || m.width) {
      annBusy = true;
      try {
        await annMenuPick(annMenuBtn(ed, ANN_COLOR), m.color);
        await annMenuPick(annWidthBtn(ed), m.width);
      } finally {
        annBusy = false;
      }
    }
    if (ed.isConnected) then();
    tbReady(); // выбор не начался (уже стоит) — панель готова
  }

  /* WF1 09.12 (Г3, 3.5): окна и редактор рисования — из памяти D.qsAll('[role="dialog"]') (узлы вне ленты: сбрасывается
     при приходе и уходе узла и смене role). Было — два поиска по атрибуту на весь документ каждый кадр (0,14 мс на
     lenta-1000), хотя окон почти всегда нет. Редактор у claude.ai — само окно role="dialog" с data-image-annotator-popup
     (так снят в макете стенда, mocks/obshchee/maket.js), поэтому ищем его среди окон: matches каждый кадр видит и метку,
     поставленную на уже стоящее окно. Память по самому data-image-annotator-popup так не умеет — этот атрибут не в
     QS_ATTR (core/ns.js), её сброс его не замечает; она — запас на случай, если на живом claude.ai редактор не окно
     (тогда расчёт на то, что claude.ai вставляет его узлом уже с атрибутом; на живом не проверено). */
  const ANN_POP = '[data-image-annotator-popup]'; // то же, что в feat/annot-panel.js
  const annEditor = () => {
    for (const d of D.qsAll('[role="dialog"]')) { const e = d.isConnected && (d.matches(ANN_POP) ? d : d.querySelector(ANN_POP)); if (e) return e; }
    return D.qsAll(ANN_POP).find((e) => e.isConnected && e.matches(ANN_POP)) || null;
  };
  /* Панель собрана: кнопки фигур стоят, меню фигур, цвета, толщины и выбор «Шага» отработали — метка data-eo-tb, по ней
     CSS 17 проявляет панель готовой (до метки панель прозрачна). Раз на редактор. Зовут annotator (шаг цикла)
     и конец выбора (eoSelect, viaLock): последний выбор кончается без перемен в DOM — шага цикла после него может не
     быть. Не пришла — CSS проявит сам через --eo-ready-wait. */
  const tbReady = (editor = annEditor()) => {
    if (editor && !shapesBusy && !annBusy && !selecting && !editor.hasAttribute('data-eo-tb') && editor.querySelector('.eo-shape')) editor.setAttribute('data-eo-tb', '');
  };
  function annotator() {
    for (const dlg of D.qsAll('[role="dialog"]')) {
      const annotate = q(dlg, ['Аннотировать изображение', 'Annotate image']);
      // Только когда просмотр начат с плитки поля ввода (раздел 16, html.eo-viewing).
      if (html.classList.contains('eo-viewing') && annotate && !seenPreview.has(dlg)) { seenPreview.add(dlg); annotate.click(); }
    }
    const editor = annEditor();
    /* WF2 09.12 (Б6): класс на <html> — только при перемене. classList.add/remove пишут атрибут class и тогда, когда
       класс уже есть или его нет: на каждом кадре без редактора remove давал запись на <html> (наблюдатели атрибутов
       страницы, проба TRACK=1 plans/wf2-1209/prof-gigant.js). */
    const fresh = html.classList.contains('eo-ann-fresh');
    if (editor && !seenEditor.has(editor) && !fresh) html.classList.add('eo-ann-fresh');
    if (editor && !editor.querySelector('.eo-shape') && q(editor, ['Фигуры', 'Shapes'])) shapeButtons(editor);
    if (!editor && fresh) html.classList.remove('eo-ann-fresh');
    if (editor) D.annotPanel.toolbarSeps(editor); // вид панели — feat/annot-panel.js
    tbReady(editor);
    if (editor) annRemember(editor);
  }
  D.annot = {
    q, press, outer, HISTORY, get stroking() { return stroking; }, annotator,
  };
})();
