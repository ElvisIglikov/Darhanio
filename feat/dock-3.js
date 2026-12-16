// feat/dock-3.js — поле и раскладка: шапка и поле в правой панели, правая панель, «Панель активности», строка под полем, ⌘⏎.
// Пила (tools/pila) из content.js: «10. Строка под полем ввода без многоточ…», «12. Запись: что происходит с правой пан…». Часть 3 из 6: порядок действий при загрузке (п. 2.3).
//
// Разделы: 12. Запись: что происходит с правой панелью при открытии новой сессии.
// Стили: css/02-dock.css, css/04-dock.css, css/10-dock.css, css/12-dock.css, css/16-dock.css, css/29-dock.css,
//   css/32-dock.css, css/34-dock.css, css/48-dock.css, css/53-dock.css, css/68-dock.css.
// Опоры: D.SEL, D.html, D.signal, feat/dock-2.js (D.dock.fitSig, D.dock.ROW_EN, D.dock.ownText +5),
//   feat/fonts.js (D.fonts.panelScale, D.fonts.panelFont, D.fonts.pfFaceState), core/loop.js (D.loop.schedule),
//   feat/dock.js (D.dock.setVar).
// Зовут: feat/dock-4.js ×1.
// Отдаёт D.dock: fitRow, navPath.
// Пишет в чужое: D.dock.fitSig.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - плавная подгонка строки: раскладка и шрифт — в
//     один кадр, глазу — доезд кнопок.
//   - «Bypass» коротко; и без дока (поле внизу, узкая колонка) «…» быть не должно.
// Камни:
//   - fitRow: обрезку проверяем и дробно, и в целых пикселях, шрифт подбираем за один кадр — по 0,5 px за кадр он
//     уменьшался и не рос обратно (d9b2879).
//   - шрифт строки и метка подгона data-eo-fit — атрибутами на узле, не классом: класс у узла claude.ai React
//     перепишет при своей отрисовке.
//   - окно переехало на монитор другой плотности — ширина букв другая, строку перемеряем.
//   - волна диктовки — вне замера: иначе «Opus» становился мелким.
// Проверка: tools/test/zones/pole/; подробно — docs/resheniya/pole.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal } = D;
  // Догрузился шрифт (страницы или панели) — буквы стали шире или уже: строку перемерить.
  try { document.fonts.addEventListener('loadingdone', () => { D.dock.fitSig = ''; D.loop.schedule(); }, { signal }); } catch {}
  // окно переехало на монитор другой плотности (Odyssey — 1×, экран Мака — 2×): ширина букв другая, а ширина
  // поля и текст те же — подпись строки не сменилась. Перемерить.
  (function dprWatch() {
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { D.dock.fitSig = ''; D.loop.schedule(); if (!signal.aborted) dprWatch(); }, { once: true, signal });
  })();
  addEventListener('resize', () => { D.dock.fitSig = ''; }, { signal }); // подстраховка: дробный масштаб (110 %) запрос выше может не поймать
  // Плавная подгонка строки: раскладка и подбор шрифта — как были, в один кадр; глазу — доезд кнопок
  // через transform за 150 мс (приём FLIP), новое число проявляется. transform не трогает замеры rowCut().
  let rowWas = null;
  let rowAnims = [];
  const ROW_MS = 150;
  function rowSnap(row) {
    const left = row.getBoundingClientRect().left;
    const m = new Map();
    for (const b of row.querySelectorAll('button:not([data-cds-icon-only])')) {
      const cs = getComputedStyle(b);
      const pad = parseFloat(cs.paddingLeft) || 0;
      m.set(b, { shown: cs.display !== 'none', pad, x: b.getBoundingClientRect().left + pad - left, fs: parseFloat(cs.fontSize) || 0 });
    }
    return m;
  }
  function rowGlide(was, now) {
    for (const [b, n] of now) {
      if (!n.shown) continue;
      const o = was.get(b);
      let a;
      if (!o || !o.shown) {
        a = b.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], ROW_MS);
      } else {
        const dx = o.x - n.x;
        const s = n.fs ? o.fs / n.fs : 1;
        if (Math.abs(dx) < 0.05 && Math.abs(s - 1) < 0.001) continue;
        // Только по горизонтали: высоту букв (вертикальный scale) мерит раскладка поля (inkBox строки, раздел 1) —
        // с ней всё поле ввода дёргалось на 0,6 px вниз на время анимации и обратно.
        const origin = `${n.pad}px 50%`;
        a = b.animate([{ transformOrigin: origin, transform: `translateX(${dx}px) scaleX(${s})` },
          { transformOrigin: origin, transform: 'none' }], { duration: ROW_MS, easing: 'ease-out' });
      }
      a.id = 'eo-row';
      rowAnims.push(a);
    }
  }
  /* WF2 09.12 (Г2а): шрифт строки (--eo-row-fs, --eo-row-base) и метка подгона (data-eo-fit) — на самой
     строке, не на <html>: перемена инлайн-стиля или класса <html> — пересчёт стилей всего документа (загрузка lenta-4000 —
     8 раз по 40–130 мс), на строке — только её поддерево; слова [data-eo-en] — внутри строки и наследуют переменные.
     Метка — атрибут, не класс: класс у узла claude.ai React перепишет при своей отрисовке. fitEl — строка, которую вёл
     подбор: метки снимаем с неё, а не поиском по документу (0,4 мс на круг на lenta-4000); undefined — ещё не искали
     (первый вызов один раз снимает метки, оставленные прежней копией). */
  const ROW_VARS = ['--eo-row-fs', '--eo-row-base'];
  let fitEl;
  /* noch-kacheli2 (kosyaki п.32, капсула поля шире-уже на ~5 px, «87 тыс.» прыгает): в полном
     просмотре «строкой» правый край поля — по кольцу строки модели (kit/cols.js promptAlign, по чернилам svg), а отступ
     кольца от края строки зависит от её шрифта; шрифт подбирает fitRow по ширине поля. Петля ширина → шрифт → ширина:
     окно 788 (pole-rod) — поле 427 px, влезает 9,5 px → кольцо сдвинулось, поле 425,5 → 9,5 не влезает, 9 → поле 427 → …
     каждый кадр (рамка 258 ↔ 263). Решение с памятью, как uzkoStep (feat/dock-tablet.js) и tabMin: шрифт, ужатый на
     ширине w (больший там не влез), не растёт обратно, пока поле не станет шире w на FIT_H — окно раздвинули; другое
     содержимое строки (текст, слова, шрифт панели) или другая строка — память снимаем. Ужимать — всегда сразу.
     Память — своя у каждого вида поля (vid: «строка» / раскрытое, html.eo-open; kosyaki п.32, вторая петля): ширина
     поля в двух видах разная (382 ↔ 402 px), и шрифт, ужатый «строкой» на 384, раскрытое держало 8 px, хотя там влезает
     13, — а следующим кадром отпускало (402 > 384 + FIT_H): шрифт строки менялся, и uzkoStep (dock-tablet.js) снимал
     «узко» — раскрытое ↔ «строка» по кругу (окно 768 после прохода шагом 4 px; прямой переход 1440 → 768 — смен 0).
     Смена вида — подбор с чистого листа. */
  const FIT_H = 8;
  const fitMem = { el: null, key: '', vid: false, w: 0, fs: 0 };
  // fs — шрифт, подобранный замером этого кадра (base — не ужимали), pw — ширина поля, vid — поле раскрыто. Возвращает шрифт строки.
  const fitStep = (mem, el, key, vid, pw, fs, base) => {
    if (mem.el === el && mem.key === key && mem.vid === vid && fs > mem.fs && pw < mem.w + FIT_H) return mem.fs;
    if (fs < base) Object.assign(mem, { el, key, vid, w: pw, fs });
    else mem.el = null;
    return fs;
  };
  const unfit = (e) => { e.removeAttribute('data-eo-fitrow'); e.removeAttribute('data-eo-fit'); for (const n of ROW_VARS) e.style.removeProperty(n); };
  function fitRow() {
    const prompt = document.querySelector(SEL.prompt);
    const row = prompt?.querySelector('[data-size][data-touch-size]');
    // С <html> — только остатки прежней копии скрипта (она писала туда): нет их — запись пустая, стили не трогает.
    const reset = () => { row?.removeAttribute('data-eo-fit'); row?.style.removeProperty('--eo-row-fs'); };
    const dock = html.classList.contains('eo-dock');
    // Строка, которую ведёт подбор, помечена: колонке модели — полная ширина (CSS раздел 21); на пределе шрифта — родная.
    if (fitEl === undefined) {
      for (const e of document.querySelectorAll('[data-eo-fitrow], [data-eo-fit]')) if (e !== row) unfit(e);
      // С <html> — остатки прежней копии скрипта (она писала туда); один раз: запись класса <html> будит наблюдатель.
      if (html.classList.contains('eo-fit')) html.classList.remove('eo-fit');
      for (const n of ROW_VARS) if (html.style.getPropertyValue(n)) html.style.removeProperty(n);
    }
    else if (fitEl && fitEl !== row) unfit(fitEl);
    fitEl = row || null;
    if (!row || !dock) {
      // «Bypass» коротко и без пристыкованного поля; остальные слова строки без дока — родные.
      const bypass = (e) => D.dock.ROW_EN[D.dock.ownText(e)] === 'Bypass';
      for (const e of document.querySelectorAll('[data-eo-en]')) if (!row?.contains(e) || !bypass(e)) e.removeAttribute('data-eo-en');
      const by = row ? [...row.querySelectorAll('span')].filter(bypass) : [];
      if (by.length) D.dock.setVar('--eo-row-base', parseFloat(getComputedStyle(row.querySelector('button') || row).fontSize) || 12, row);
      for (const e of by) if (!e.hasAttribute('data-eo-en')) e.setAttribute('data-eo-en', 'Bypass');
      if (!row) { D.dock.fitSig = ''; rowWas = null; return reset(); }
      // и без дока (поле внизу, узкая колонка, строка «поле + модель») «…» быть не должно — тот же подбор шрифта.
    } else D.dock.rowEnglish(row);
    const waves = D.dock.rowWaves(row); // волна диктовки — вне замера
    const k = dock ? D.fonts.panelScale() : 1; // размер текста правой панели — только в доке
    // Ширина самой строки — тоже: место у строки меняется и при той же ширине поля (соседи в подвале поля).
    const pw = prompt.getBoundingClientRect().width;
    const sig = Math.round(pw) + ':' + Math.round(row.getBoundingClientRect().width) + '|' + row.textContent + '|' + row.getElementsByTagName('*').length + '|' +
      [...row.querySelectorAll('[data-eo-en]')].map((e) => e.getAttribute('data-eo-en')).join(',') + '|' + D.fonts.panelFont().id + D.fonts.pfFaceState + '|' + k; // состояние файла шрифта: догрузился — перемерить
    /* у него
       «Opus …» и «Aut» на 0.8.56 и на большом мониторе, а подбор шёл только при смене подписи (sig) — ширина поля, текст,
       шрифт панели. Строку, ставшую тесной позже без смены подписи (догрузился шрифт страницы, сосед в строке, раскладка
       панели доехала), никто не перемерял. Теперь и при той же подписи: что-то в строке шире своего бокса (scrollWidth —
       видит и «…» у «Opus», и обрезанный ::after «Auto»), а шрифт ещё не на пределе — подбираем заново. */
    if (!row.hasAttribute('data-eo-fitrow')) D.dock.fitSig = '';
    if (sig === D.dock.fitSig && D.dock.rowOver(row) && (parseFloat(row.style.getPropertyValue('--eo-row-fs')) || Infinity) > 8.01) D.dock.fitSig = '';
    if (sig === D.dock.fitSig) {
      if (!rowAnims.some((a) => a.playState === 'running')) rowWas = rowSnap(row);
      return;
    }
    const was = rowWas;
    const sameWidth = !!D.dock.fitSig && D.dock.fitSig.split('|')[0] === sig.split('|')[0];
    for (const a of rowAnims) a.cancel();
    rowAnims = [];
    D.dock.fitSig = sig;
    reset();
    row.setAttribute('data-eo-fitrow', '1');
    for (const w of waves) w.style.setProperty('max-width', '0px', 'important'); // подбор — как без волны
    // Мельче 11px не уменьшаем (размер 12 давал 8.7px — не читается; CSS поля — тот же предел).
    const raw = parseFloat(getComputedStyle(row.querySelector('button') || row).fontSize) || 12;
    const base = Math.max(raw * k, Math.min(raw, 11));
    D.dock.setVar('--eo-row-base', base, row); // размер английского слова, пока шрифт строки не уменьшали (CSS, раздел 21)
    // Метку — только если её нет: setAttribute с тем же значением — всё равно перемена для наблюдателей и стилей.
    const fitOn = () => { if (!row.hasAttribute('data-eo-fit')) row.setAttribute('data-eo-fit', ''); };
    if (k !== 1) { D.dock.setVar('--eo-row-fs', base, row); fitOn(); } // при 100 % режим подгона не включаем
    // Подбор сразу, в этом же кадре (раньше по 0,5 px за кадр — строка заметно «ужималась»).
    let fs = base;
    while (D.dock.rowCut(row) && fs > 8) {
      fs -= 0.5;
      row.style.setProperty('--eo-row-fs', `${fs}px`);
      fitOn();
    }
    // Больший шрифт влез, а поле — в пределах FIT_H от ширины, где он не влезал: держим прежний (петля с promptAlign, выше).
    const keep = fitStep(fitMem, row, sig.slice(sig.indexOf('|')), html.classList.contains('eo-open'), pw, fs, base);
    if (keep !== fs) { row.style.setProperty('--eo-row-fs', `${keep}px`); fitOn(); }
    // Мельче нельзя, а всё равно не влезло — пусть claude.ai сам ужмёт колонку с «…», чем строка наедет на кнопки.
    if (D.dock.rowCut(row)) row.setAttribute('data-eo-fitrow', 'min');
    // волне диктовки — только то, что осталось после строки (с промежутком у её родителя).
    if (waves.length) {
      const free = row.getBoundingClientRect().width - D.dock.rowNeed(row);
      for (const w of waves) {
        const gap = parseFloat(getComputedStyle(w.parentElement).columnGap) || 0;
        w.style.setProperty('max-width', `${Math.max(0, Math.floor(free - gap * 2 - 1))}px`, 'important');
      }
    }
    rowWas = rowSnap(row);
    if (was && sameWidth && !matchMedia('(prefers-reduced-motion: reduce)').matches) rowGlide(was, rowWas);
  }

  /* ───────────── 12. Запись: что происходит с правой панелью при открытии новой сессии ─────────────
     при старте нового чата справа на секунду видна пустая панель. Повторить без
     отправки сообщения нельзя, поэтому 6 с после смены адреса раз в 100 мс записываем, что видно справа:
     ширина панели, перенесены ли шапка и поле ввода. Хранится в localStorage (ключ — ниже, в блоке dev)
     (три последних перехода), читает только разработчик; в сборке для магазина записи нет. Переписку не читаем: только размеры и флаги. */
  // 0.6.33: пишем и с момента отправки с «Новой сессии» (/code) — пока идёт «Запуск сессии», лента сужена,
  // а справа пусто. Ещё пишем ряд плиток: кто в нём, какой ширины, есть ли правая панель.
  let navPath = location.pathname;
  Object.defineProperties(D.dock, Object.getOwnPropertyDescriptors({
    fitRow, get navPath() { return navPath; }, set navPath(v$) { navPath = v$; },
  }));
})();
