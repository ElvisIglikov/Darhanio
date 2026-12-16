// core/loop.js — общий цикл: update, schedule, scheduleFeed, watch, главный наблюдатель; общая уборка darhanio:stop.
// Пила (tools/pila) из content.js: «Общий цикл». Часть 1 из 3: порядок действий при загрузке (п. 2.3).
//
// Разделы: Общий цикл.
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL, D.html, D.signal, feat/watchdog.js (D.wd.wdErr, D.wd.frameError, D.wd.health),
//   feat/dock-2.js (D.dock.queueHint), feat/fullview.js (D.fullview.fullView), feat/pole-menu.js (D.pole.pads),
//   feat/sync.js (D.sync.syncDraft).
// Зовут: 67 файлов (feat/ 58, core/ 7, kit/ 2); главные: core/loop-2.js ×7, core/start.js ×4, feat/dock.js ×3,
//   feat/fullview.js ×3, feat/pole-menu.js ×3, feat/uizoom.js ×2, feat/improve.js ×2, feat/themes.js ×2,
//   feat/themes-svoy.js ×2, feat/themes-more.js ×2.
// Отдаёт D.loop: schedule, scheduleFeed, schedulePole, stepErr, guard, ro, watch, warm, chatSlotMark, chatSlot, stats,
//   moduli, steps.
// Отдаёт D: step, on, emit, onStop.
// Пишет в чужое: D.wd.wdErr.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так (Р2.1): порядок шагов кадра — один список имён STEPS; шаг ставит зона сама — D.step('имя', fn,
//   { after }), пока не поставила — имя ведёт на нынешнюю D.<зона>.<имя> (OLD), поведение то же. Каждый шаг — под своей
//   защитой: ошибка одного не обрывает остальные, сторож называет шаг. D.loop.stats(true) — время по шагам, выключено
//   по умолчанию (лишний performance.now() в каждом шаге стоил бы замера). Шина D.on/D.emit и D.onStop (по отмене
//   signal копии, с событием stop) — здесь же. Областей (region) пока нет: поле принимается и не действует.
// Камни:
//   - Шпион стенда (tools/test/lib/spy.js) узнаёт общий кадр по тексту колбэка requestAnimationFrame («update()») —
//     колбэк schedule() не менять.
//   - Файлы выше по манифесту (core/ns.js … feat до core/loop.js) D.on/D.step на верхнем уровне звать не могут — только
//     из функций или D.onStart.
//   - Подпись ошибки шага из OLD — имя самой функции (fn.name), как до Р2.1: сторож и sideErr узнают повтор по нему.
//   - для проверок, не мёртвое: D.loop.stats — его читают tools/test/lib (stend.js, spy.js, zamer.js) и сценарий
//     lenta/skorost; модули не читают — не убирать.
// Образец вызова:
//   D.onStart(() => D.step('xApply', xApply, { after: 'applyTheme' }));   // новое имя — только с after; → off()
//   D.step('bmSync', mySync);                     // имя из STEPS — своя функция встаёт на его место
//   D.loop.schedule();       // настройка поменялась — один полный кадр (так зовут после переключателей)
//   D.loop.scheduleFeed();   // поменялась только лента (пишется ответ) — тот же полный кадр update(), не чаще 150 мс
//   D.loop.schedulePole();   // набор в поле — короткий проход шагов поля
//   D.loop.stats(true); …; D.loop.stats()  // → { on, frames, ms, steps: [{ name, n, ms, max }] }
//   const off = D.on('stop', fn); D.emit('имя', data); D.onStop(fn);   // шина: шлёт stop, fonts (feat/fonts.js), lang (kit/text.js)
// Проверка: tools/test/kit/cikl/ (полигон), --only zamer (время кадра).
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal } = D;

  /* ───────────── Общий цикл ───────────── */

  // WF1 09.12: ошибки вне кадра — путь наблюдателя mo (core/loop-2.js), короткий проход поля, стили (core/css.js).
  // Держим, пока тот же вызов не пройдёт чисто (в mo, в проходе поля или шагом update() с тем же именем); стили — до
  // перезагрузки. Раньше их держал один флаг до ближайшего кадра, а кадр идёт сразу за пачкой: чистый кадр снимал
  // wdErr, и в окошке сторожа ошибка мелькала на кадр (ревью Г1, «Корректность», п. 2).
  const sideErr = new Map(); // имя без «mo: »/«поле: » → { name, err, rec } (rec — запись сторожа, когда он уже есть)
  // Повтор узнаём по имени шага и тексту ошибки, не по стеку: шаг, который зовут и mo, и update(), бросает с двумя
  // разными стеками, а frameError (feat/watchdog.js) сравнивает по стеку — каждая пачка шла в console.error, подпись в
  // окошке мигала между «шаге X» и «шаге mo: X» (там же, п. 1). Тот же сбой — прежняя запись, без консоли; забываем
  // всё первым кадром без единой ошибки — снова сломалось, снова в консоль, как раньше.
  const told = new Map(); // ключ → запись сторожа { label, full }; true — записано только в консоль (сторожа не было)
  const baseName = (name) => name.replace(/^(mo|поле): /, '');
  // Сторожа нет (feat/watchdog.js не загрузился) — хотя бы в консоль: исключение отсюда сорвало бы саму защиту.
  function wdTell(name, err) {
    const key = `${baseName(name)}\n${err?.message ?? err}`, rec = told.get(key);
    if (!D.wd) {
      if (!rec) { told.set(key, true); console.error(`Darhanio: ${name}`, err); }
      return null;
    }
    if (rec && rec !== true) { D.wd.wdErr = rec; return rec; }
    D.wd.frameError(name, err);
    told.set(key, D.wd.wdErr);
    return D.wd.wdErr;
  }
  function stepErr(name, err) { sideErr.set(baseName(name), { name, err, rec: wdTell(name, err) }); }
  // Вызов вне кадра под защитой; прошёл чисто — его прежняя ошибка снята (Map пуст почти всегда — проверка дешёвая).
  function guard(name, fn) {
    try { fn(); if (sideErr.size) sideErr.delete(baseName(name)); } catch (err) { stepErr(name, err); }
  }
  // Шаги — под одной защитой: исключение в любом из них раньше обрывало кадр до health(), и сторож умирал
  // вместе с тем, что сторожит. Теперь ошибка идёт в список сторожа, а health() вызывается всегда.
  // WF1 09.12, уточнение: защита — на каждом шаге, не одна на все. С одной защитой сломанный виджет обрывал
  // раскладку поля и все шаги после себя. Зона — через ?.: файл зоны не загрузился — шага нет, а не TypeError; такой
  // шаг пропускаем и называем сторожу один раз.
  // Р2.1: порядок — именами. Новый шаг зоны — D.step('имя', fn, { after: 'имя' }) в её файле, сюда не дописывать.
  const STEPS = [
    'navWatch', 'chatDay' /* первым после адреса — ошибка чужого шага не мешает имени и карточке */, 'keepSideOpen', 'sidebarRail', 'syncRail', 'readContext', 'tokenButton', 'ctxSync', 'ownWordmark', 'peekSbFit' /* до надписи — она меряет кнопку панели */, 'weekUsage', 'weekDays', 'limSync', 'queueHint',
    'annotator', 'viewerSync', 'applyPanelLook' /* шрифт и размер правой панели — до раскладки, она меряет буквы */, 'applyFonts', 'layout', 'wpinWatch', 'redgeSync', 'tabCloseButton', 'titleButtons', 'fitRow', 'tileShapes', 'attachOrder', 'claudeNums', 'themeButton', 'lookChatSync', 'applyTheme',
    'chatBgSync', 'hideChangeCards', 'rowMenuItem', 'chevMenuItems', 'lightboxShare', 'lightboxBm', 'lightboxMode',
    'lightboxMarks', 'lightboxTools', 'lightboxZoom', 'temaCards', 'hvLayout', 'uiZoomButtons', 'bmSync' /* кнопка закладок под лупами — до колонки номеров */, 'hvTileHarvest', 'wideTiles', 'hvTiles', 'promptAlign' /* после отступа под номера */, 'hvwMarks', 'hvCards', 'pdfSheets', 'fileDlButtons', 'cardMenuItem', 'selSync',
    'folderChip', 'recButton', 'wbarPlace', 'wdockSync', 'micView', 'manualHint', 'navExtras', 'improveFeed', 'fullView', 'syncLink', 'syncDraft', 'syncTiles',
    'lentaFade' /* после раскладок — меряет, где поле и шапка легли на ленту */,
  ];
  // Где шаг живёт сейчас: зона → имена в D.<зона>. Зона перешла на D.step — её строку убрать (Р3.*).
  const OLD = {
    dock: 'navWatch keepSideOpen queueHint layout wpinWatch redgeSync fitRow', chatday: 'chatDay', nav: 'sidebarRail syncRail navExtras',
    context: 'readContext tokenButton ctxSync', limits: 'ownWordmark weekUsage weekDays limSync', uizoom: 'peekSbFit uiZoomButtons',
    annot: 'annotator', viewer: 'viewerSync lightboxShare lightboxBm lightboxMode lightboxMarks lightboxTools lightboxZoom',
    fonts: 'applyPanelLook applyFonts', header: 'tabCloseButton titleButtons folderChip', tiles: 'tileShapes attachOrder', cn: 'claudeNums',
    themeMenu: 'themeButton', store: 'lookChatSync', themes: 'applyTheme', wd: 'chatBgSync hideChangeCards', newtab: 'rowMenuItem chevMenuItems',
    svoy: 'temaCards', hv: 'hvLayout hvTileHarvest hvTiles hvCards', bm: 'bmSync', cols: 'wideTiles promptAlign', hvw: 'hvwMarks', pdf: 'pdfSheets',
    files: 'fileDlButtons cardMenuItem', select: 'selSync', rec: 'recButton', ext: 'wbarPlace wdockSync', mic: 'micView', modes: 'manualHint',
    improve: 'improveFeed', fullview: 'fullView', sync: 'syncLink syncDraft syncTiles', feed: 'lentaFade',
  };
  const zoneOf = new Map();
  for (const [z, names] of Object.entries(OLD)) for (const n of names.split(' ')) zoneOf.set(n, z);
  /* D.step(имя, fn, { after, region }) → off. Имя из STEPS — шаг встаёт на своё место вместо D.<зона>.<имя>; новое имя —
     только с { after: 'имя' } (шаг STEPS или уже поставленный): встаёт сразу за ним, за ранее вставленными туда же.
     region — на будущее (области, Р2.1б), пока не действует. Ошибки вызова — в консоль, шаг не ставится. */
  const own = new Map(); // имя из STEPS → fn
  const added = []; // [{ name, fn, after }] — новые имена в порядке регистрации
  let order = [];  // [{ name, zone, fn }] — порядок кадра; fn null — взять D[zone][name]
  function rebuild() {
    const out = STEPS.map((name) => ({ name, zone: zoneOf.get(name), fn: own.get(name) || null }));
    let rest = added;
    for (let moved = true; rest.length && moved;) {
      moved = false;
      rest = rest.filter((a) => {
        let i = out.findIndex((x) => x.name === a.after);
        if (i < 0) return true;
        while (i + 1 < out.length && out[i + 1].after === a.after) i++;
        out.splice(i + 1, 0, { name: a.name, zone: null, fn: a.fn, after: a.after });
        moved = true;
        return false;
      });
    }
    for (const a of rest) out.push({ name: a.name, zone: null, fn: a.fn, after: a.after }); // after снят off() — в конец
    order = out;
  }
  rebuild();
  D.step = (name, fn, opts = {}) => {
    const { after } = opts || {};
    const bad = typeof name !== 'string' || !name ? 'имя — не строка' : typeof fn !== 'function' ? 'fn — не функция'
      : STEPS.includes(name) ? (own.has(name) && 'шаг уже поставлен') : !after ? 'нового имени нет в STEPS, нужен { after }'
      : added.some((a) => a.name === name) ? 'шаг уже поставлен' : !STEPS.includes(after) && !added.some((a) => a.name === after) ? `нет шага «${after}» для after` : '';
    if (bad) { console.error(`Darhanio: D.step('${name}') — ${bad}`); return () => {}; }
    if (signal.aborted) return () => {};
    const rec = { name, fn, after };
    if (STEPS.includes(name)) own.set(name, fn); else added.push(rec);
    rebuild();
    let on = true;
    return () => {
      if (!on) return;
      on = false;
      if (own.get(name) === fn) own.delete(name);
      const i = added.indexOf(rec);
      if (i >= 0) added.splice(i, 1);
      rebuild();
    };
  };
  /* D.loop.stats(on) — время по шагам. stats(true) — включить и обнулить, stats(false) — выключить; без аргумента —
     снимок { on, frames, ms, steps: [{ name, n, ms, max }] } (мс — сумма за включение, по убыванию). Только кадр
     update(); короткий проход поля и вызовы наблюдателя (core/loop-2.js) не считаются. */
  let timing = false, frames = 0, frameMs = 0;
  const tally = new Map(); // имя → { n, ms, max }
  function stats(on) {
    if (on !== undefined) { timing = !!on; if (timing) { tally.clear(); frames = 0; frameMs = 0; } }
    const r2 = (x) => Math.round(x * 100) / 100;
    const steps = [...tally].map(([name, x]) => ({ name, n: x.n, ms: r2(x.ms), max: r2(x.max) })).sort((a, b) => b.ms - a.ms);
    return { on: timing, frames, ms: r2(frameMs), steps };
  }
  function tick(name, ms) {
    const x = tally.get(name);
    if (x) { x.n++; x.ms += ms; if (ms > x.max) x.max = ms; } else tally.set(name, { n: 1, ms, max: ms });
  }
  const stepMissed = new Set(); // имена шагов, о пропаже которых сторож уже знает: одна запись за жизнь копии
  let missRec = null; // эта запись: кадр с пропуском, но без ошибок, показывает её, а не старую ошибку
  function update() {
    if (signal.aborted) return;
    // Этот кадр уже учитывает и ленту, и набор. Иначе таймер ленты будил ещё один полный проход через остаток 150 мс.
    if (feedT) { clearTimeout(feedT); feedT = 0; }
    if (fieldT) { clearTimeout(fieldT); fieldT = 0; }
    if (html.classList.contains('eo-new') !== (location.pathname === '/code')) html.classList.toggle('eo-new'); // CSS, раздел 37
    let missed = false, err0 = false; // missed — пропуск шага; err0 — ошибка в этом кадре
    try { chatSlotMark(); if (sideErr.size) sideErr.delete('chatSlotMark'); } catch (err) { err0 = true; wdTell('chatSlotMark', err); }
    let prev = 'начала';
    const t0 = timing ? performance.now() : 0;
    const list = order; // D.step или off() из шага пересобирает order — этот кадр идёт по своему списку до конца
    for (let i = 0; i < list.length; i++) {
      const s = list[i], step = s.fn || D[s.zone]?.[s.name];
      if (typeof step !== 'function') {
        missed = true;
        if (!stepMissed.has(s.name)) {
          stepMissed.add(s.name);
          missRec = wdTell(`№${i + 1} (нет шага, после ${prev})`, new Error(`нет шага №${i + 1}, после ${prev}`));
        }
        continue;
      }
      const label = s.fn ? s.name : step.name; // шаг из OLD — по имени функции, как до Р2.1
      const ts = timing ? performance.now() : 0;
      try { step(); if (sideErr.size) sideErr.delete(label); } catch (err) { err0 = true; wdTell(label, err); }
      if (timing) tick(s.name, performance.now() - ts);
      prev = label;
    }
    if (timing) { frames++; frameMs += performance.now() - t0; }
    // Кадр без своих ошибок: сторожу — держащаяся ошибка вне кадра (последняя), иначе пропуск шага, иначе чисто.
    // Ошибка вне кадра, записанная до загрузки сторожа (стили грузятся раньше него), — передаём, как только он есть.
    if (D.wd && !err0) {
      let side = null;
      for (const s of sideErr.values()) side = s.rec ||= wdTell(s.name, s.err);
      if (!sideErr.size) told.clear();
      D.wd.wdErr = side || (missed && missRec) || null;
    }
    try { D.wd.health(); } catch (err) { console.error('Darhanio: сторож', err); }
  }

  let queued = null;
  function schedule() {
    if (queued !== null || signal.aborted) return;
    // Полный проход включает все шаги поля. Если набор успел заказать короткий, дважды их не выполняем.
    if (poleQueued !== null) { cancelAnimationFrame(poleQueued); poleQueued = null; }
    queued = requestAnimationFrame(() => { queued = null; feedLast = performance.now(); update(); });
  }
  /*
     пока пишется ответ, лента меняется каждый кадр, и общий проход update() (60 шагов, многие обходят всю ленту:
     карточки файлов, номера, кнопки) шёл 60 раз в секунду — чем длиннее чат, тем дороже кадр. Перемены только внутри
     ленты (текст ответа, строки) теперь будят проход не чаще раза в FEED_GAP мс: первая — сразу, следующие — пачкой.
     Всё остальное (панели, меню, поле ввода, размер окна) — как было, в ближайший кадр. Замер на стенде (300 ходов,
     10 с потока) — в коммите. */
  const FEED_GAP = 150;
  let feedLast = 0, feedT = 0;
  function scheduleFeed() {
    if (queued !== null || feedT || signal.aborted) return;
    const wait = FEED_GAP - (performance.now() - feedLast);
    if (wait <= 0) { schedule(); return; }
    feedT = setTimeout(() => { feedT = 0; schedule(); }, wait);
  }
  /* WF1 09.12 (разведка H2: на 1000 ходах 14 мс скрипта на клавишу — полный проход на каждую букву). Пачка перемен
     только внутри редактора поля (наблюдатель mo, core/loop-2.js) — свой короткий проход в ближайшем кадре: только
     шаги, которые читают текст поля или меняются от набора. Полный кадр — не чаще раза в FIELD_GAP мс и обязательно
     один после последней клавиши: первая буква после паузы — сразу (подсказка поля, свёрнутое поле), дальше — таймер,
     update() его снимает (кадр после клавиши уже был). Новая или убранная строка (Shift+Enter, Backspace в начале
     строки — в редакторе встал или ушёл узел) — полный кадр в том же кадре (mo, core/loop-2.js): шаги, которые меряют
     поле (lentaFade, dock.layout, promptAlign), иначе отрисовали бы кадр выросшего поля со старым затемнением и
     раскладкой. Перенос длинной строки узлов не меняет — его ловит ro на поле (кадр позже, как задумано планом).
     Не троттлинг: троттлинг оставил бы до FIELD_GAP мс без шагов поля. Шаги прохода — по коду (отчёт WF1, Г1):
     queueHint — подсказка поля; fullView — свёрнутое поле и «строка» раскрываются от текста (pminView, tabletOpen);
     syncDraft — черновик в другие окна. attachOrder, tileShapes, fitRow, dock.layout текст редактора не читают: плитки,
     строка модели и высота поля приходят другими переменами — полным путём или через ro.
     FIELD_GAP 1000, не 400 (доводка Г1): шаги полного кадра текст поля не читают (по коду текст читают только шаги
     прохода), а свой полный кадр набора раз в 0,4 с лишь добавлял кадры к эху chatBgSync (feat/watchdog.js) и
     hvHarvestSoon (feat/html.js), которое и так идёт чаще раза в секунду и снимает таймер поля. Замер lenta-1000, 40
     клавиш через 150 мс: при 400 — 26 полных кадров (9 от поля), при 1000 — 16 (1 от поля, 15 — эхо, задача Г2).
     Ловушка: в тексте polePass нет вызова общего цикла — шпион стенда (tools/test/lib/spy.js) узнаёт общий кадр по
     исходнику колбэка requestAnimationFrame и принял бы короткий проход за него. */
  const FIELD_GAP = 1000;
  let fieldT = 0, poleQueued = null;
  function schedulePole() {
    if (queued !== null || signal.aborted) return; // полный кадр уже в очереди — он разложит и поле
    const wait = FIELD_GAP - (performance.now() - feedLast);
    if (wait <= 0 && !fieldT) { schedule(); return; }
    poleQueued ??= requestAnimationFrame(polePass);
    fieldT ||= setTimeout(() => { fieldT = 0; schedule(); }, Math.max(0, wait));
  }
  function polePass() {
    poleQueued = null;
    if (signal.aborted) return;
    // polePads — после fullView, как в полном кадре (feat/pole-menu.js: отступы поля без этажа).
    for (const [name, fn] of [['queueHint', D.dock?.queueHint], ['fullView', D.fullview?.fullView], ['polePads', D.pole?.pads], ['syncDraft', D.sync?.syncDraft]]) {
      if (typeof fn !== 'function') continue; // пропажу шага сторож узнает от полного кадра
      guard(`поле: ${name}`, fn);
    }
  }
  signal.addEventListener('abort', () => {
    clearTimeout(feedT);
    clearTimeout(fieldT);
    if (queued !== null) cancelAnimationFrame(queued);
    if (poleQueued !== null) cancelAnimationFrame(poleQueued);
  });

  // Страница — одностраничное приложение: панель и чат появляются и пропадают без перезагрузки.
  const ro = new ResizeObserver(schedule);
  const watched = new WeakSet();
  function watch() {
    // Все совпадения, не первое: первой side_pane бывает невидимая закрытая вкладка (0.6.80) — ресайз видимой панели
    // тогда никого не будил, и затемнение просмотра «слева» оставалось по старой ширине.
    // только панель, шапка и поле — не весь SEL: с 08.12 в нём и «все кнопки», и колонки сообщений, и обход
    // их по всей ленте шёл на каждую перемену страницы, а ResizeObserver висел на тысячах кнопок длинного чата.
    for (const s of [SEL.panel, SEL.title, SEL.prompt]) {
      for (const el of document.querySelectorAll(s)) if (!watched.has(el)) { watched.add(el); ro.observe(el); }
    }
  }
  // Жёлтая метка «нужно действие» у чата в левом меню — всегда видна. CSS 8 приглушает все значки строк до 0.12; жёлтые по цвету помечаем data-eo-attn — им 1.
  // По цвету, а не по классу: класс точки у claude.ai не знаем и он меняется, а цвет — смысл метки.
  function warm(c) {
    const m = c && c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/);
    if (!m || (m[4] !== undefined && +m[4] < 0.3)) return false;
    const [r, g, b] = [+m[1], +m[2], +m[3]], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mx < 120 || mx - mn < 90 || mx !== r) return false;
    const h = 60 * (g - b) / (mx - mn); // красный 0°, жёлтый 60°
    return h >= 28 && h <= 66;
  }
  // слот колонки чата — меткой data-eo-chatslot для content.css вместо «.tiles-slot:has(…) ~ *»:
  // :has на предке ленты перед соседом или потомком — пересчёт стилей всей страницы на каждую вставку строки.
  /* WF2 09.12 (проба lenta-4000: 0,45 мс на каждый вызов, 357 мс за поток — два обхода всего документа на 80 тыс.
     узлов: живой список колонок после любой перемены и поиск помеченных). Теперь:
     - снимаем метку по своему списку помеченных (slotMarked: слот → его колонка чата), без поиска по документу; первый
       полный проход один раз берёт и чужие метки (прежняя копия расширения после обновления) — иначе они остались бы
       навсегда;
     - full — полный проход (наблюдатель, перемена вне ленты: могла появиться или уйти колонка); без full (кадр
       update) — только сверка своего списка: слот и колонка на месте, классы те же, метка стоит. Список пуст или
       сверка не сошлась — полный проход. Колонка вне ленты не появляется от перемен в ленте и в поле, а их пачки сюда
       full не передают; ключа в D.qsAll нет нарочно — память не видит смены класса на месте, сверка видит. */
  /* метка — по видимой колонке. claude.ai держит и скрытые колонки, а слот и
     колонку прячет и показывает стилем и классом на месте — наблюдатель узлов их не видит (attributeFilter без style и
     class), сверка своего списка проходила, метка оставалась на прежнем слоте. Теперь:
     - колонок две и больше — метка только слотам видимых (checkVisibility: стиль, без раскладки); видимых нет — всем,
       как раньше. Скрытый помеченный слот перед видимым дал бы ему «[data-eo-chatslot] ~ *» (CSS 52) — потолок 0;
     - за размером всех колонок следит slotRo: колонку скрыли или показали (размер в 0 и из 0), окно сменило размер —
       полный проход в ближайшем кадре (schedule, rAF); на кадр сверки ничего не добавлено — замер только по событию;
       наблюдение переставляем, только когда сменился список колонок (новое наблюдение — один отклик, один проход);
     - chatSlot() — [слот, колонка] видимой колонки (полный просмотр закрепляет его, feat/fullview.js slotFit). */
  let slotMarked = null, slotVis = null, slotRe = false, slotObs = []; // slotVis — [слот, колонка]; slotObs — под slotRo
  const slotRo = new ResizeObserver(() => { slotRe = true; schedule(); });
  signal.addEventListener('abort', () => slotRo.disconnect());
  addEventListener('resize', () => { slotRe = true; }, { signal });
  function chatSlotMark(full) {
    if (slotRe) { slotRe = false; full = true; }
    if (!full && slotMarked?.size) {
      let ok = true;
      for (const [t, p] of slotMarked) {
        if (!p.isConnected || !p.classList.contains(SEL.chatPanel) || p.closest(SEL.tileSlot) !== t || !t.hasAttribute('data-eo-chatslot')) { ok = false; break; }
      }
      if (ok) return;
    }
    slotMarked ||= new Map([...document.querySelectorAll('[data-eo-chatslot]')].map((t) => [t, null]));
    const all = new Map();
    for (const p of document.getElementsByClassName(SEL.chatPanel)) { const t = p.closest(SEL.tileSlot); if (t && !all.has(t)) all.set(t, p); }
    let want = all;
    if (all.size > 1) { want = new Map([...all].filter(([, p]) => p.checkVisibility())); if (!want.size) want = all; }
    slotVis = want.size ? want.entries().next().value : null;
    for (const t of slotMarked.keys()) if (!want.has(t)) t.removeAttribute('data-eo-chatslot');
    for (const t of want.keys()) if (!t.hasAttribute('data-eo-chatslot')) t.setAttribute('data-eo-chatslot', '');
    slotMarked = want;
    const obs = [...all.values()];
    if (obs.length !== slotObs.length || obs.some((p, i) => p !== slotObs[i])) { slotRo.disconnect(); for (const p of obs) slotRo.observe(p); slotObs = obs; }
  }
  const chatSlot = () => (slotVis?.[1].isConnected ? slotVis : null);
  /* Шина (Р2.1): D.on(событие, fn) → off; D.emit(событие, данные) — fn по порядку подписки, каждая под своей защитой
     (ошибка — сторожу с именем «событие X», следующим не мешает; держится, пока emit этого события не пройдёт чисто). События — docs/STANDART.md: route, viewer:open,
     look:change, theme:change, prompt:sent, feed:rows, stop; шлёт их зона-хозяин, шина имена не проверяет.
     D.onStop(fn) → off — уборка по отмене signal копии (пришла новая копия, darhanio:stop): fn получает событие stop.
     После отмены подписки не ставятся, emit молчит. */
  const bus = new Map(); // событие → [{ fn }]
  D.on = (ev, fn) => {
    if (typeof fn !== 'function') { console.error(`Darhanio: D.on('${ev}') — fn не функция`); return () => {}; }
    if (signal.aborted) return () => {};
    const rec = { fn };
    let list = bus.get(ev);
    if (!list) bus.set(ev, (list = []));
    list.push(rec);
    return () => { const l = bus.get(ev), i = l ? l.indexOf(rec) : -1; if (i >= 0) l.splice(i, 1); };
  };
  D.emit = (ev, data) => {
    const list = bus.get(ev);
    if (!list?.length || (signal.aborted && ev !== 'stop')) return;
    const name = `событие ${ev}`;
    let bad = false;
    for (const rec of list.slice()) try { rec.fn(data); } catch (err) { bad = true; stepErr(name, err); }
    if (!bad && sideErr.size) sideErr.delete(name);
  };
  D.onStop = (fn) => {
    if (!signal.aborted || typeof fn !== 'function') return D.on('stop', fn);
    try { fn(); } catch (err) { stepErr('событие stop', err); } // копия уже снята — уборка сразу
    return () => {};
  };
  signal.addEventListener('abort', () => { D.emit('stop'); bus.clear(); });

  D.loop = {
    schedule, scheduleFeed, schedulePole, stepErr, guard, ro, watch, warm, chatSlotMark, chatSlot, stats,
    moduli: null, // итог сверки модулей — ставит core/start.js: { want, failed }
    get steps() { return order.map((x) => x.name); },
  };
})();
