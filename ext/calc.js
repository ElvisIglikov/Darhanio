/* Darhanio — расширение «Калькулятор». Оно же — образец своего расширения.



   КАК СДЕЛАТЬ СВОЁ РАСШИРЕНИЕ (по этому файлу):
   1. Скопируй файл в ext/<имя>.js (имя — латиница, цифры, дефис), стили — в ext/<имя>.css.
   2. feat/ext.js: строка в EXT_LIST — { id: '<имя>', ru: 'Название', en: 'Name', icon: '<значок>' }
      (значок — путь SVG в HV_ICONS там же). Пункт появится в меню «…» справа, над «Моё расширение».
   3. manifest.json: ext/<имя>.css — в web_accessible_resources (стили модуль читает сам, X.style).
   4. Файл грузится только когда человек выбрал пункт (bg/tabs.js, darhanio:ext) — в мир скриптов Darhanio: ему виден
      globalThis.DarhanioExt (ниже — X), странице claude.ai — нет. Модуль регистрируется: X.register(id, { open }).
   5. Маленькое расширение — один файл. Большое — частями, как этот: в строке EXT_LIST поле
      files: ['ext/<имя>-<часть>.js', 'ext/<имя>.js'] — фон выполняет их по порядку в одном мире; часть отдаёт своё
      глобальным именем (здесь globalThis.DarhanioCalcSchet из ext/calc-schet.js — счётчик), главный файл берёт его
      в начале и без него не регистрируется. Копируешь калькулятор — копируй обе части или впиши счётчик к себе.
   Что даёт X: float — плавающее окно (как окна HTML: шапка с кружками, перетаскивание, края, слой, место помнится);
   menu — меню правой кнопкой с подменю (вид и клавиши — как у меню Darhanio); ask — самая быстрая модель (тратит лимит
   подписки — звать, только когда сам не справился); fonts/fontLoad — шрифты Darhanio; toast; signal — новая копия
   скрипта (автообновление): всё своё снять.
   Правила Darhanio: вид и клавиши — как у соседей (Esc закрывает, правая кнопка — меню, Shift/Option + правая — меню
   Chrome); подсказки — 1–3 слова; в чат ничего не отправлять; без eval (его запрещает CSP расширения). */
(() => {
  const X = globalThis.DarhanioExt;
  const S = globalThis.DarhanioCalcSchet; // счётчик — ext/calc-schet.js, часть этого расширения (блоки 2–3)
  if (!X || !S) return;
  const ID = 'calc';
  const ru = () => X.ru();
  const RU = { title: 'Калькулятор', expr: 'Выражение', menu: 'Настройки', mic: 'Голосом', back: 'Стереть', back1: 'Вернуть',
      dp: 'Знаки после запятой', all: 'Все', fs: 'Размер шрифта', font: 'Шрифт', sep: 'Пробелы в тысячах', copy: 'Копировать результат',
      clear: 'Очистить историю', copied: 'Скопировано', zero: 'Делить на ноль нельзя', big: 'Слишком большое число', bad: 'Не понял выражение', ask: 'Enter — спросить модель',
      asking: 'Считаю…', listen: 'Слушаю…', micNo: 'Микрофон запрещён', micSrc: 'Микрофон', micDef: 'Системный', voiceNo: 'Не расслышал', noTask: 'Это не задача на счёт',
      size: 'Размер', sz: { s: 'Маленький', m: 'Средний', l: 'Крупный' }, keysOff: 'Скрыть кнопки', keysOn: 'Показать кнопки' };
  const EN = { title: 'Calculator', expr: 'Expression', menu: 'Settings', mic: 'Voice', back: 'Delete', back1: 'Reuse',
      dp: 'Decimal places', all: 'All', fs: 'Font size', font: 'Font', sep: 'Group thousands', copy: 'Copy result',
      clear: 'Clear history', copied: 'Copied', zero: 'Cannot divide by zero', big: 'Number too large', bad: 'Not an expression', ask: 'Enter — ask the model',
      asking: 'Thinking…', listen: 'Listening…', micNo: 'Microphone blocked', micSrc: 'Microphone', micDef: 'System default', voiceNo: 'Didn\'t catch that', noTask: 'Not a calculation',
      size: 'Size', sz: { s: 'Small', m: 'Medium', l: 'Large' }, keysOff: 'Hide keypad', keysOn: 'Show keypad' };
  // r21-yazyk: слово — на языке claude.ai в момент чтения (как в заметках, ext/notes.js), пара — в общий перевод уже
  // стоящих подписей (X.t = D.t, kit/text.js): подписи окна меняют язык вместе с claude.ai без перезагрузки.
  const T = new Proxy(RU, { get: (o, k) => (RU[k] && typeof RU[k] === 'object'
    ? Object.fromEntries(Object.keys(RU[k]).map((j) => [j, X.t(RU[k][j], EN[k][j])])) : X.t(RU[k], EN[k])) });

  /* ── 1. Настройки: localStorage darhanio.calc — dp (знаков после запятой, −1 — все), fs (px строки выражения), font (id
     из X.fonts()), sep (пробел между тысячами). Другая вкладка поменяла — подхватываем (storage). ── */
  const SET_KEY = 'darhanio.calc';
  const HIST_KEY = 'darhanio.calc.hist';
  const HIST_MAX = 50;
  const DEF = { dp: 2, fs: 22, font: 'system', sep: true, size: 's', keys: true, mic: '' }; // mic — deviceId микрофона, '' — системный
  /* Три размера S M L: ряд S M L в меню «⋯» (кнопки в шапке нет — значок был непривычный),
     по умолчанию S. Размер — масштаб всего окна (zoom тела: шрифт, клавиши, отступы) и окно под него; S меньше прежнего
     маленького, L меньше прежнего крупного. hk — высота без клавиш («Скрыть кнопки» в «⋯», keys: false — набор с
     клавиатуры: строка и история). Нижний предел окна (lim) — по масштабу: клавиши и строка не слипаются.
     z — переход на эти размеры сделан: прежнее окно (по умолчанию 300×450) один раз становится маленьким. */
  const SIZE = { s: { w: 200, h: 292, hk: 160, k: 0.78 }, m: { w: 232, h: 338, hk: 180, k: 0.9 }, l: { w: 264, h: 384, hk: 200, k: 1 } };
  const sizeOf = () => (SIZE[set.size] ? set.size : 's');
  const limFor = (k, keys) => ({ w: 180, h: Math.round(37 + (keys ? 250 : 104) * SIZE[k].k) });
  const DPS = [0, 1, 2, 3, 4, 6, -1];
  const SIZES = [16, 18, 20, 22, 24, 28, 32];
  const readJson = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch { return d; } };
  function readSet() {
    const s = { ...DEF, ...readJson(SET_KEY, {}) };
    if (!DPS.includes(s.dp)) s.dp = DEF.dp; // toFixed не принимает произвольную точность
    if (!SIZES.includes(s.fs)) s.fs = DEF.fs;
    if (typeof s.size !== 'string' || !Object.hasOwn(SIZE, s.size)) s.size = DEF.size;
    return s;
  }
  let set = readSet();
  let hist = readJson(HIST_KEY, []);
  if (!Array.isArray(hist)) hist = [];
  const putSet = (v) => { set = { ...set, ...v }; try { localStorage.setItem(SET_KEY, JSON.stringify(set)); } catch {} look(); live(); };
  const putHist = () => { hist = hist.slice(-HIST_MAX); try { localStorage.setItem(HIST_KEY, JSON.stringify(hist)); } catch {} drawHist(); };

  /* ── 2–3. Счётчик — ext/calc-schet.js (распил-2): разбор выражения без eval (блок 2) и русские слова →
     выражение (блок 3). Чистые функции без окна; фон грузит его перед этим файлом (files в EXT_LIST, feat/ext.js). ── */
  const { evaluate, words } = S;

  // Что считать: цифры и знаки — сразу; слова — через блок 3. Возвращает { v, expr } или бросает Error('bad'|'zero'|'big'|'words').
  // После «=» в строке — ответ, округлённый для глаза (0,33); считаем дальше от точного (carry): 1 ÷ 3 = × 3 = 1, а не 0,99.
  let carry = null; // { s: что в строке, v: точное число }
  const withCarry = (s) => (carry && s.startsWith(carry.s) && !/^\s*[\d.,]/.test(s.slice(carry.s.length)) ? `(${String(carry.v)})${s.slice(carry.s.length)}` : s);
  function calc(src) {
    let s = withCarry(String(src).trim());
    // 5x3 и 5 х 3 — умножение, 1e20 — число, ans/sqrt/pi — знакомые слова; остальные буквы — русская речь (блок 3)
    s = s.replace(/([\d)%])\s*[xх]\s*(?=[\d(√])/gi, '$1×');
    if (/[a-zа-яё]/i.test(s.replace(/ans|sqrt|pi|\de[+\-−]?\d/gi, ''))) {
      const e = words(s);
      if (!e) throw new Error('words');
      // слова разобрались, а выражение не считается («умножь…» без второго числа) — пусть разберёт модель
      try { return { v: evaluate(e, last), expr: pretty(e) }; } catch (err) { throw err.message === 'zero' || err.message === 'big' ? err : new Error('words'); }
    }
    return { v: evaluate(s, last), expr: '' };
  }
  const pretty = (e) => e.replace(/\*/g, '×').replace(/\//g, '÷').replace(/(\d|\)|%)\s*-\s*/g, '$1 − ').replace(/-\s*/g, '−')
    .replace(/(\d)\.(\d)/g, `$1${DEC}$2`).replace(/\s*([+×÷])\s*/g, ' $1 ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\(([\d.,]+)\)/g, '$1').replace(/\s+/g, ' ').trim();

  // ── Вывод: округление до set.dp (хвостовые нули не пишем), запятая, пробел между тысячами (узкий неразрывный). ──
  const DEC = X.ru() ? ',' : '.'; // запятая или точка — по языку при загрузке: строка и история не меняют формат на ходу
  // Сдвиг запятой через запись числа (1.005 → 100.5 точно, без ошибки двоичной дроби), 5e-7 — тоже.
  const shift = (x, e) => { const [m, ex = '0'] = String(x).split('e'); return +`${m}e${+ex + e}`; };
  function fmt(v, group = set.sep) {
    if (!Number.isFinite(v)) return '';
    const neg = v < 0;
    // Крупные числа округлит toExponential. Промежуточное округление MAX_VALUE до 15 цифр даёт Infinity.
    const a = Math.abs(v) >= 1e15 ? Math.abs(v) : Math.abs(+v.toPrecision(15));
    let s;
    if (a !== 0 && (a >= 1e15 || (set.dp < 0 && a < 1e-9))) s = a.toExponential(6).replace(/\.?0+e/, 'e').replace('e+', 'e');
    else if (set.dp < 0) s = String(+a.toPrecision(15));
    else {
      s = shift(Math.round(shift(a, set.dp)), -set.dp).toFixed(set.dp);
      if (s.includes('.')) s = s.replace(/\.?0+$/, ''); // хвостовые нули дроби не пишем; «100» при 0 знаков — 100
    }
    if (/e/.test(s)) return (neg ? '−' : '') + s.replace('.', DEC).replace('-', '−');
    let [i, f] = s.split('.');
    if (group && i.length > 3) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
    return (neg && +s !== 0 ? '−' : '') + i + (f ? DEC + f : '');
  }
  // Строка результата: «= 0,33»; меньше, чем видно при этих знаках (0,001 при двух), — «≈ 0», а не «= 0».
  const eqText = (v) => { const f = fmt(v); return `${f === '0' && v !== 0 ? '≈' : '='} ${f}`; };
  const plain = (v) => fmt(v, false).replace(/ /g, '');

  // ── 4. Окно: история сверху (новые внизу), строка выражения с живым результатом, клавиши в четыре колонки. ──
  /* Окно — общее D.win (kit/win.js, переход Р3.10): место — прежним ключом darhanio.ext.calc.rect (после перехода не
     теряется), развёрнутое не помним (как X.float), «⋯» — своя кнопка (noMenuBtn), её меню и правая кнопка — D.menu
     (блок 6). Классы eo-xw и data-eo-ext остаются у окна: стили окна расширения (css/64-ext.css) и сценарии ищут по ним.
     Кнопки рейла, закреплённая строка, кнопка шапки и подъём после F5 ищут окна расширений в D.hvw.extWins и в списке
     darhanio.ext.open (feat/ext.js, feat/nav-order.js, feat/html-win.js), пока X.float не на D.win, — калькулятор
     пишется туда сам (extRec, openList); свёрнутое улетает в ту же кнопку, что у X.float (dockBtn). */
  const D = globalThis.Darhanio;
  const OPEN_KEY = 'darhanio.ext.open';
  const openList = (on) => { // как extOpenList (feat/ext.js): ключ во вкладке, D.store (core/store.js)
    const was = D.store.get(OPEN_KEY, { json: true });
    const l = (Array.isArray(was) ? was : []).filter((x) => x !== ID);
    if (on) l.push(ID);
    D.store.set(OPEN_KEY, l.length ? l : null);
  };
  const extSync = () => { try { D.navOrder.extWinsChanged(); } catch (err) { reportError(err); } };
  const dockBtn = () => [document.querySelector(`.eo-wbar [data-eo-wb="${ID}"]`), D.navOrder?.railBtns?.get(ID), D.navOrder?.pinRows?.get(ID)]
    .find((b) => b?.isConnected && !b.hidden && b.getClientRects().length && b.getBoundingClientRect().width > 0) || null;
  // Запись окна в D.hvw.extWins — в той форме, что читают рейл, строка, кнопка шапки, E13 и раскладка окон HTML.
  // close('stop') не наш: новая копия скрипта — D.win закроет окно сам с 'stop', список открытых не трогаем.
  // feat/ext.js на resize зовёт D.hvw.hvwPlace и для этой записи: стили окна — по lim и rect отсюда, set rect пустой;
  // D.win на тот же resize ставит окно сам (kit/win.js), место в его памяти не меняется.
  const extRec = (w) => ({
    id: ID, ext: true, max: null, save() {}, api: { raise: () => w.restore() },
    get box() { return w.el; }, get min() { return w.isMin(); },
    get rect() { return w.rect(); }, set rect(v) {}, get lim() { return limFor(sizeOf(), set.keys); },
    close: (why) => { if (why !== 'stop') w.close(); },
  });
  let win = null;
  let box = null, dockApi = null; // где калькулятор сейчас: окно (win.el) или место в левой панели (dock, feat/nav-vidzhet.js)
  let inp = null, res = null, note = null, histEl = null, keysEl = null, micBtn = null;
  let last = 0; // прошлый ответ (ans)
  let lastShown = null; // число, которое сейчас в строке результата (⌘C, «Копировать результат»)
  let fresh = false; // только что нажали «=»: цифра начинает новое, знак продолжает ответ
  let histAt = -1; // ↑↓ по истории
  let draft = { v: '', carry: null }; // что было набрано до ↑
  const histCarry = (h) => (typeof h.c === 'number' && typeof h.cs === 'string' ? { s: h.cs, v: h.c } : null);
  let askAc = null; // идёт вопрос модели
  let rec = null; // идёт распознавание речи
  let wac = null; // слушатели окна
  const KEYS = [
    ['C', 'fn'], ['(', 'fn'], [')', 'fn'], ['÷', 'op'],
    ['7'], ['8'], ['9'], ['×', 'op'],
    ['4'], ['5'], ['6'], ['−', 'op'],
    ['1'], ['2'], ['3'], ['+', 'op'],
    ['%', 'fn'], ['0'], [DEC], ['=', 'eq'],
  ];
  const el = (tag, cls, attrs = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  function look() {
    const root = box?.querySelector('.eo-calc');
    if (!root) return;
    const f = X.fonts().find((x) => x.id === set.font) || X.fonts()[0];
    if (set.font === 'source') X.fontLoad();
    root.style.setProperty('--calc-fs', `${set.fs}px`);
    root.style.zoom = String(SIZE[sizeOf()].k);
    root.dataset.size = sizeOf();
    root.toggleAttribute('data-nokeys', !set.keys);
    root.style.setProperty('--calc-font', f.css);
    drawHist();
  }
  function open(opts = {}) {
    if (win) { win.restore(); inp.focus(); return; }
    const d = dockApi; dockApi = null; d?.close(); // был в левой панели — калькулятор один: там закрываем
    X.style('ext/calc.css');
    set = readSet(); // модуль остаётся в памяти и после закрытия окна, слушатель storage — нет
    wac = new AbortController();
    const sig = AbortSignal.any([X.signal, wac.signal]);
    const migrate = !set.z; // окно прежних размеров — один раз маленьким (блок 1)
    if (migrate) set = { ...set, size: 's', z: 1 }; // записываем ниже, когда окно собрано (putSet)
    const sz = SIZE[sizeOf()];
    const w = D.win.open({
      id: ID, title: T.title, min: limFor(sizeOf(), set.keys), noMax: true, noMaxMem: true, noMenuBtn: true, remember: 'darhanio.ext.calc.rect',
      rect: { l: innerWidth - sz.w - 24, t: Math.max(56, innerHeight - sz.h - 96), w: sz.w, h: set.keys ? sz.h : sz.hk },
      onClose: (why) => {
        askAc?.abort(); const r = rec; rec = null; r?.stop(); wac?.abort(); X.release(ID); win = null; box = null;
        if (D.hvw.extWins.get(ID)?.box === w.el) D.hvw.extWins.delete(ID);
        if (why === 'stop') return;
        openList(false);
        extSync();
      },
      buttons: [
        { id: 'calc-menu', icon: X.icon('more', 16), label: T.menu, menu: true, fn: (b) => menu(b) },
      ],
      dock: dockBtn,
      hint: ru() ? `Свёрнуто. Вернуть — «Расширения» → «${T.title}»` : `Minimized. Restore: Extensions → ${T.title}`,
      onCollapse: extSync,
    });
    win = w;
    w.el.classList.add('eo-xw');
    w.el.dataset.eoExt = ID;
    w.body.classList.add('eo-xw-body');
    D.hvw.extWins.set(ID, extRec(w));
    openList(true);
    extSync();
    build(w.body, w.el, sig, opts);
    if (migrate) { putSet({}); fit(); }
    // Клавиши окна — только окну: claude.ai и наши общие сочетания их не видят (кроме Esc — им и закрываем).
    w.el.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); }, { signal: sig });
  }
  /* Калькулятор на месте заметок в левой панели: тот же калькулятор без окна — в host, договор панели над полем ввода (feat/ext-dock.js):
     dock(host, { signal, close, focus }) → { close }. Окно калькулятора при этом закрываем — калькулятор один (строка,
     история, вопрос модели); открыли окно — закрываем здесь (open, dockApi.close). Клавиши места (не дальше host), Esc без
     набранного — фокус из калькулятора, как у заметок слева: место ставит feat/nav-vidzhet.js. */
  function dock(host, api) {
    win?.close();
    X.style('ext/calc.css');
    set = readSet();
    wac?.abort(); // прежнее место, если его не закрыли
    wac = new AbortController();
    const ac = wac;
    dockApi = api;
    build(host, host, AbortSignal.any([X.signal, ac.signal, api.signal]), { nofocus: !api.focus }); // фокус — только по нажатию строки
    return { close: () => { ac.abort(); if (wac !== ac) return; askAc?.abort(); const r = rec; rec = null; r?.stop(); X.release(ID); box = null; dockApi = null; } };
  }
  // Строка, история и клавиши — в body; at — узел места (окно или host): правая кнопка, «занят», фокус после меню.
  function build(body, at, sig, opts) {
    box = at;
    // Правая кнопка по окну — то же меню у точки, якорь — окно (D.menu.context, зона 12); Shift или Option — меню Chrome.
    sig.addEventListener('abort', D.menu.context.add({
      id: 'ext-calc', prio: 4120, cls: 'eo-cols-ctx eo-xw-ctx', checkSpace: true,
      match: (e) => !!box?.contains(e.target) && { anchor: box },
      items: (ctx) => (ctx.p = menuParts()).items,
      build: (m, ctx) => { m.setAttribute('aria-label', T.menu); ctx.p.build(m); },
      onClose: (why, ctx) => ctx.p?.onClose(why),
    }), { once: true });
    const root = el('div', 'eo-calc');
    histEl = el('div', 'eo-calc-hist', { role: 'list' });
    const screen = el('div', 'eo-calc-screen');
    const line = el('div', 'eo-calc-line');
    inp = el('input', 'eo-calc-in', { type: 'text', spellcheck: 'false', autocomplete: 'off', 'aria-label': T.expr, inputmode: 'decimal' });
    const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
    const iconBtn = (id, icon, label, fn) => {
      const b = el('button', 'eo-calc-ib', { type: 'button', title: label, 'aria-label': label, 'data-b': id });
      b.append(X.icon(icon, 17));
      b.addEventListener('pointerdown', (e) => e.preventDefault(), { signal: sig }); // фокус остаётся в строке
      b.addEventListener('click', (e) => { e.preventDefault(); fn(); inp.focus(); }, { signal: sig });
      return b;
    };
    line.append(inp);
    if (SR) { micBtn = iconBtn('mic', 'mic', T.mic, voice); line.append(micBtn); micsLoad(); }
    line.append(iconBtn('back', 'backspace', T.back, () => press('⌫')));
    res = el('div', 'eo-calc-res', { 'aria-live': 'polite' });
    note = el('div', 'eo-calc-note');
    screen.append(line, res, note);
    keysEl = el('div', 'eo-calc-keys');
    for (const [k, t] of KEYS) {
      const b = el('button', 'eo-calc-k', { type: 'button', 'data-k': k, ...(t ? { 'data-t': t } : {}) });
      b.textContent = k;
      b.addEventListener('pointerdown', (e) => e.preventDefault(), { signal: sig });
      b.addEventListener('click', (e) => { e.preventDefault(); press(k); inp.focus(); }, { signal: sig });
      keysEl.append(b);
    }
    root.append(histEl, screen, keysEl);
    // Нажатие по окну мимо строки (фон, история, правая кнопка) — фокус остаётся в строке: набор не уходит в чат.
    root.addEventListener('pointerdown', (e) => { if (e.target !== inp && document.activeElement === inp) e.preventDefault(); }, { signal: sig });
    body.append(root);
    look();
    inp.addEventListener('input', () => { fresh = false; histAt = -1; normalize(); live(); }, { signal: sig });
    inp.addEventListener('keydown', onKey, { signal: sig });
    addEventListener('storage', (e) => {
      if (e.key === SET_KEY || e.key === null) {
        const [ws, wk] = [sizeOf(), set.keys];
        set = readSet(); look(); live();
        if (ws !== sizeOf()) fit(); else if (wk !== set.keys) fit(win?.rect?.().w); // сменили в другой вкладке — окно под них
      }
      if (e.key === HIST_KEY) { hist = readJson(HIST_KEY, []); if (!Array.isArray(hist)) hist = []; drawHist(); }
    }, { signal: sig });
    live();
    // Курсор в строку, как при открытии кнопкой. Подняли сами после F5 (opts.restore) — только если фокус ничей (body):
    // человек мог начать печатать в чат — тогда фокус не забираем.
    setTimeout(() => {
      const a = document.activeElement;
      if (!opts.nofocus && (!opts.restore || !a || a === document.body || a === document.documentElement)) inp?.focus({ preventScroll: true });
    }, 30);
  }

  // Строка: * / - печатаются как × ÷ −, пока в ней нет слов (в словах дефис — это дефис).
  function normalize() {
    const v = inp.value;
    if (/[a-zа-яё]/i.test(v)) return;
    const n = v.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−').replace(/\./g, DEC === ',' ? ',' : '.');
    if (n === v) return;
    const [a, b] = [inp.selectionStart, inp.selectionEnd];
    inp.value = n;
    inp.setSelectionRange(a, b);
  }
  function show(state, text, title = '') {
    res.dataset.st = state;
    res.textContent = text;
    res.title = title;
  }
  // Живой результат: считаем на каждой букве; недописанное («12 × (3 +») — результат того, что уже понятно, бледно.
  function live() {
    if (!inp) return;
    const s = inp.value.trim();
    note.textContent = askAc ? T.asking : '';
    if (!s) { show('', ''); lastShown = null; return; }
    try {
      const r = calc(s);
      lastShown = r.v;
      show('ok', eqText(r.v), r.expr);
      if (r.expr && !askAc) note.textContent = r.expr;
    } catch (err) {
      lastShown = null;
      if (err.message === 'zero' || err.message === 'big') return show('err', T[err.message]);
      if (err.message === 'words') { show('', ''); if (!askAc) note.textContent = T.ask; return; }
      let t = s;
      for (let k = 0; k < 8 && t; k++) {
        t = t.replace(/[\s+\-−–×*·÷/^(√,.]+$/, '');
        try { const v = evaluate(withCarry(t), last); lastShown = null; return show('part', eqText(v)); } catch {}
        t = t.slice(0, -1);
      }
      show('', '');
    }
  }
  function insert(text) {
    if (fresh) {
      const op = /^[+−×÷^%)]$/.test(text);
      if (op) inp.setSelectionRange(inp.value.length, inp.value.length); // знак — продолжаем ответ
      fresh = false;
    }
    inp.setRangeText(text, inp.selectionStart ?? inp.value.length, inp.selectionEnd ?? inp.value.length, 'end');
    histAt = -1;
    live();
  }
  function flash(k) {
    const b = keysEl?.querySelector(`[data-k="${CSS.escape(k)}"]`);
    if (!b) return;
    b.dataset.press = '';
    setTimeout(() => delete b.dataset.press, 110);
  }
  function press(k) {
    if (k === 'C') { askAc?.abort(); inp.value = ''; carry = null; fresh = false; histAt = -1; live(); return; }
    if (k === '⌫') {
      fresh = false;
      const [a, b] = [inp.selectionStart, inp.selectionEnd];
      if (a !== b) inp.setRangeText('', a, b, 'end');
      else if (a > 0) inp.setRangeText('', a - 1, a, 'end');
      live();
      return;
    }
    if (k === '=') { commit(); return; }
    insert(k);
  }
  function commit() {
    const s = inp.value.trim();
    if (!s || askAc) return;
    if (fresh && carry && s === carry.s) { inp.select(); return; } // Enter ещё раз на готовом ответе — без новой строки в истории
    let r = null;
    try { r = calc(s); } catch (err) {
      if (err.message === 'words') { askModel(s); return; }
      show('err', T[err.message] && err.message !== 'words' ? T[err.message] : T.bad);
      return;
    }
    done(s, r.v, r.expr);
  }
  function done(src, v, expr, by) {
    last = v;
    // строка начиналась с округлённого ответа — помним и точный (из истории посчитается так же: 14,29 × 7 = 100)
    const c = carry && withCarry(src) !== src ? { c: carry.v, cs: carry.s } : {};
    hist.push({ e: src, r: v, ...(expr ? { x: expr } : {}), ...c });
    putHist();
    inp.value = plain(v);
    carry = { s: inp.value, v };
    inp.select();
    fresh = true;
    histAt = -1;
    lastShown = v;
    show('ok', eqText(v), expr || '');
    note.textContent = [expr, by].filter(Boolean).join(' · ');
  }
  function drawHist() {
    if (!histEl) return;
    histEl.replaceChildren();
    for (const h of hist) {
      const b = el('button', 'eo-calc-h', { type: 'button', role: 'listitem', title: T.back1 });
      const e = el('span', 'eo-calc-he');
      e.textContent = h.e;
      const r = el('span', 'eo-calc-hr');
      r.textContent = fmt(+h.r);
      b.append(e, r);
      b.addEventListener('pointerdown', (ev) => ev.preventDefault());
      b.addEventListener('click', () => { inp.value = h.e; carry = histCarry(h); fresh = false; live(); inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); });
      histEl.append(b);
    }
    histEl.scrollTop = histEl.scrollHeight;
  }

  // ── 5. Клавиатура: Enter и = — ответ; ↑↓ — история; Esc — стереть строку, пустая — закрыть; ⌘C без выделения — ответ. ──
  function onKey(e) {
    if (e.isComposing) return;
    const mod = e.metaKey || e.ctrlKey;
    if (e.key === 'Enter' || (e.key === '=' && !mod)) { e.preventDefault(); flash('='); commit(); return; }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (askAc) { askAc.abort(); return; }
      if (rec) { rec.stop(); return; }
      if (inp.value && !fresh) { inp.value = ''; fresh = false; live(); return; } // набранное — стереть; ответ или пусто — закрыть, как окна HTML
      if (win) win.close(); else inp.blur(); // в левой панели — фокус из калькулятора, как у заметок там
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (!hist.length || (e.key === 'ArrowDown' && histAt < 0)) return; // ↓ без листания — набранное не трогаем
      e.preventDefault();
      if (e.key === 'ArrowUp') { if (histAt < 0) draft = { v: inp.value, carry }; histAt = histAt < 0 ? hist.length - 1 : Math.max(0, histAt - 1); } else histAt += 1;
      if (histAt >= hist.length) { histAt = -1; inp.value = draft.v; carry = draft.carry; } else { inp.value = hist[histAt].e; carry = histCarry(hist[histAt]); } // ниже последней — снова набранное
      fresh = false;
      live();
      inp.setSelectionRange(inp.value.length, inp.value.length);
      return;
    }
    if (mod && e.key.toLowerCase() === 'c' && inp.selectionStart === inp.selectionEnd) { e.preventDefault(); copyRes(); return; }
    if (mod || e.altKey) return;
    const words = /[a-zа-яё]/i.test(inp.value);
    const map = { '*': '×', '/': '÷', '-': '−', 'x': '×', 'х': '×' };
    if (e.key in map && !words && (e.key !== 'x' && e.key !== 'х' ? true : fresh || /[\d)%]\s*$/.test(inp.value.slice(0, inp.selectionStart)))) {
      e.preventDefault();
      flash(map[e.key]);
      insert(map[e.key]);
      return;
    }
    if (/^[\d()+%^]$/.test(e.key) || e.key === ',' || e.key === '.') {
      flash(e.key === '.' || e.key === ',' ? DEC : e.key);
      if (fresh && /^[+%^)]$/.test(e.key)) { e.preventDefault(); insert(e.key); }
    }
    if (e.key === 'Backspace') flash('⌫');
  }
  function copyValue() {
    // Ошибка или часть ответа на экране — не подставляем прошлое число из истории.
    if (res?.dataset.st === 'err' || res?.dataset.st === 'part') return null;
    return lastShown ?? (hist.length ? +hist.at(-1).r : null);
  }
  function copyRes() {
    const v = copyValue();
    if (v === null) return;
    X.copyText(plain(v), `${T.copied}: ${plain(v)}`, 1400);
  }

  // ── 6. Правая кнопка (и «…» в шапке окна) — настройки: знаки, размер, шрифт, пробелы; копировать; очистить историю. ──
  const dpName = (d) => (d < 0 ? T.all : String(d));
  // Окно под размер и клавиши: ширина и высота размера (без клавиш — hk), нижний предел — тот же масштаб.
  const fit = (w) => { const k = sizeOf(), z = SIZE[k]; win?.size?.(w ?? z.w, set.keys ? z.h : z.hk, limFor(k, set.keys)); };
  function setSize(k) { putSet({ size: k }); fit(); } // тот же размер ещё раз — окно снова под него
  // Клавиши скрыть или показать: ширина окна та же, высота — под клавиши; фокус — в строке.
  function setKeys(on) { putSet({ keys: on }); fit(win?.rect?.().w); inp?.focus({ preventScroll: true }); }
  /* Меню — движок D.menu (kit/menu.js, переход Р3.10), вид прежний: классы меню расширения (eo-xw-ctx), ряд S M L —
     своим построителем (build) первой строкой: меняет сразу, меню не закрывается. Закрылось выбором, Esc или фокус ушёл
     на кнопку «⋯» — фокус снова в строке, иначе набор ушёл бы в поле чата. b — кнопка «⋯»: меню у кнопки (anchor без
     точки — у нижнего края встаёт над кнопкой, не закрывает её; повторное нажатие закрывает). Правая кнопка по окну —
     D.menu.context (блок 4) у точки, anchor окно: прокрутка ленты при ответе меню не закрывает. checkSpace — место под
     галочку у всех пунктов, как в прежнем меню: подписи всех пунктов на одной линии. */
  const ic = (name) => X.icon(name, 16);
  function sizeRow() {
    const r = el('div', 'eo-ctx-row');
    const lab = el('span');
    lab.textContent = T.size;
    r.append(lab);
    const ks = Object.keys(SIZE);
    const bs = ks.map((k) => {
      const b = el('button', 'eo-ctx-opt', { type: 'button', role: 'menuitemradio', 'aria-label': T.sz[k], title: T.sz[k], 'aria-checked': String(sizeOf() === k) });
      b.textContent = k.toUpperCase();
      b.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        setSize(k);
        bs.forEach((o, i) => o.setAttribute('aria-checked', String(sizeOf() === ks[i])));
      });
      return b;
    });
    r.append(...bs);
    return r;
  }
  function menuParts() {
    const fonts = X.fonts();
    X.fontLoad(); // «Source Serif 4» в списке — самим шрифтом
    if (micBtn) micsLoad(); // список микрофонов — к следующему открытию (подключили новый)
    const fontName = (f) => { const s = el('span', 'eo-pf-name'); s.textContent = f.name; s.style.fontFamily = f.css; return s; };
    const pin = X.pinItem?.(ID);
    return {
      cls: 'eo-cols-ctx eo-xw-ctx', checkSpace: true,
      build: (m) => m.prepend(sizeRow()),
      // фокус после меню — в строку выражения; кроме «…» шапки: на неё его вернул движок (Esc, выбор), как в заметках (r21-hvosty2)
      onClose: () => setTimeout(() => {
        const a = document.activeElement;
        if (inp?.isConnected && (!a || a === document.body || a === document.documentElement || (a !== inp && !a.closest('[data-eo-win-btn]') && box?.contains(a)))) inp.focus({ preventScroll: true });
      }, 0),
      items: [
        { id: 'calc-keys', icon: ic('calc'), label: set.keys ? T.keysOff : T.keysOn, run: () => setKeys(!set.keys) },
        { id: 'calc-dp', icon: ic('decimals'), label: T.dp, value: () => dpName(set.dp), sub: () => DPS.map((d) => ({ label: dpName(d), check: () => set.dp === d, run: () => putSet({ dp: d }) })) },
        { id: 'calc-fs', icon: ic('sizeA'), label: T.fs, value: () => `${set.fs}`, sub: () => SIZES.map((n) => ({ label: `${n}`, check: () => set.fs === n, run: () => putSet({ fs: n }) })) },
        { id: 'calc-font', icon: ic('fontA'), label: T.font, value: () => (fonts.find((f) => f.id === set.font) || fonts[0]).name,
          sub: () => fonts.map((f) => ({ label: fontName(f), check: () => set.font === f.id, run: () => putSet({ font: f.id }) })) },
        { id: 'calc-sep', icon: ic('space'), label: T.sep, check: () => !!set.sep, run: () => putSet({ sep: !set.sep }) },
        micBtn && { id: 'calc-mic', icon: ic('mic'), label: T.micSrc, value: () => mics.find((m) => m.mic === set.mic)?.label || T.micDef,
          sub: () => [{ label: T.micDef, check: () => !set.mic, run: () => putSet({ mic: '' }) }, ...mics.map((m) => ({ label: m.label, check: () => set.mic === m.mic, run: () => putSet({ mic: m.mic }) }))] },
        { sep: true },
        { id: 'calc-copy', icon: ic('copy'), label: T.copy, run: copyRes, disabled: copyValue() === null },
        { id: 'calc-clear', icon: ic('trash'), label: T.clear, run: () => { hist = []; putHist(); }, disabled: !hist.length },
        pin && { sep: true },
        pin && { id: 'calc-pin', icon: ic(pin.icon), label: pin.label, check: pin.checked, run: pin.fn },
      ],
    };
  }
  const menu = (btn) => D.menu.open({ id: 'ext-calc', at: null, anchor: btn, label: T.menu, ...menuParts() });

  /* ── 7. «Посчитай…» словами, которые блок 3 не понял («сколько будет, если три коробки по 598»): спрашиваем самую быструю
     модель (X.ask — служебный временный чат claude.ai, в живой чат ничего не уходит). Модель возвращает только выражение,
     считаем его сами — ответ не выдуман моделью. Ошибка — честным текстом в окне. ── */
  const ASK_SYS = 'Ты — калькулятор. Переведи запрос из тегов <q> в одно арифметическое выражение: числа (точка — десятичный разделитель), '
    + 'знаки + - * / ^ ( ) %, sqrt(…). Верни только выражение одной строкой — без слов, без знака = и без ответа. '
    + 'Если в запросе нет задачи на счёт, верни NO.';
  const modelName = (m) => { const f = /haiku|sonnet|opus/i.exec(m || '')?.[0]; return f ? f[0].toUpperCase() + f.slice(1).toLowerCase() : 'Claude'; };
  async function askModel(src) {
    askAc = new AbortController();
    const ac = askAc;
    show('part', '');
    note.textContent = T.asking;
    box?.setAttribute('data-busy', '');
    try {
      const r = await X.ask(`<q>${src.replace(/[<>]/g, ' ')}</q>`, { system: ASK_SYS, owner: ID, signal: ac.signal });
      if (ac !== askAc || !box) return;
      // Даже «42» может быть началом «420 + …». Показываем фрагмент без вычисления и записи в историю.
      if (r.partial) {
        show('part', r.text, r.text);
        note.textContent = X.t('Достигнут предел длины', 'Length limit reached');
        return;
      }
      const e = r.text.split('\n').map((l) => l.trim().replace(/^`+|`+$/g, '')).find(Boolean) || '';
      if (/^no\.?$/i.test(e)) throw Object.assign(new Error(T.noTask), { why: T.noTask });
      let v;
      try { v = evaluate(e, last); } catch (err) { throw Object.assign(new Error(T.bad), { why: err.message === 'zero' ? T.zero : `${T.bad}: ${e.slice(0, 40)}` }); }
      askAc = null;
      done(src, v, pretty(e), `${modelName(r.model)} · ${(r.ms / 1000).toFixed(1).replace('.', DEC)} ${ru() ? 'с' : 's'}`);
    } catch (err) {
      if (ac !== askAc) return;
      askAc = null;
      if (!box) return;
      if (ac.signal.aborted) { live(); return; }
      show('err', err.why || T.bad);
      note.textContent = '';
    } finally {
      if (ac === askAc) askAc = null;
      box?.removeAttribute('data-busy');
    }
  }
  // Голосом: распознавание Chrome (звук уходит на серверы Google); слова — прямо в строку, конец фразы — сразу ответ.
  // Нет микрофона или запрещён — честно в окне. Обычная диктовка macOS (Fn Fn) в строку работает и без кнопки.
  /* Голос — общий D.voice (kit/voice.js, переход Р3.10): распознавание Chrome, одна фраза. Микрофон — по выбору в меню
     «Микрофон» (set.mic; калькулятор писал с микрофона iPhone, а не с Mac); выбранного сейчас нет среди
     устройств (iPhone ушёл) — слушаем системный. Esc и второе нажатие — дослушать и посчитать услышанное, как раньше;
     закрыли окно или голос забрал другой сеанс — услышанное не считаем. */
  const V = () => globalThis.Darhanio?.voice;
  let mics = []; // встроенные микрофоны D.voice с номером устройства (без разрешения на микрофон — пусто, только «Системный»)
  function micsLoad() { V()?.sources().then((l) => { mics = l.filter((m) => m.source === 'builtin' && m.mic); }, () => {}); }
  async function voice() {
    if (rec) { rec.stop(); return; }
    if (!V()) { note.textContent = T.micNo; return; }
    let heard = '';
    micBtn?.setAttribute('data-on', '');
    note.textContent = T.listen;
    const h = { stop: () => { h.off = true; } }; // остановили, пока искали микрофон, — не начинаем
    rec = h;
    if (set.mic) mics = (await V().sources().catch(() => [])).filter((m) => m.source === 'builtin' && m.mic);
    if (rec !== h) return; // окно закрыли
    if (h.off) { rec = null; micBtn?.removeAttribute('data-on'); if (note.textContent === T.listen) note.textContent = ''; return; }
    const v = V().start({
      source: 'builtin', mic: mics.some((m) => m.mic === set.mic) ? set.mic : null, lang: ru() ? 'ru-RU' : 'en-US', continuous: false,
      onText: (text) => {
        if (rec !== h) return;
        heard = text.trim();
        inp.value = heard;
        fresh = false;
        live();
      },
      onEnd: (why, info) => {
        if (rec !== h) return;
        rec = null;
        micBtn?.removeAttribute('data-on');
        if (why === 'replaced') { if (note.textContent === T.listen) note.textContent = ''; return; }
        if (why === 'denied' || why === 'unsupported') note.textContent = T.micNo;
        else if (why === 'nospeech') note.textContent = T.voiceNo;
        else if (why !== 'stop' && why !== 'end') note.textContent = info?.why || `${T.voiceNo} (${info?.error || why})`;
        if (heard && box) { if (note.textContent === T.listen) note.textContent = ''; commit(); }
        else if (note.textContent === T.listen) note.textContent = '';
      },
    });
    h.stop = () => v.stop();
  }

  // Проверка разбора без окна (node: tools — сценарий проверки калькулятора; на странице не используется).
  X.register(ID, { open, dock, close: () => win?.close(), test: { evaluate, words, calc: (s) => calc(s).v, fmt, setDp: (d) => { set = { ...set, dp: d }; } } });
})();
