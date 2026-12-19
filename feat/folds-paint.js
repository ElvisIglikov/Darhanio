// feat/folds-paint.js — свёртки: проход разметки paint — головы свёрток, тела, крупные головы, строка «Развернуть» и отбор записей needs.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: folds.css.
// Опоры: D.on, folds.js (D.folds.signal, D.folds.st, D.folds.HEAD +31),
//   feat/folds-ans.js (D.folds.ansPaint, D.folds.wordsPaint, D.folds.ansHotSet),
//   kit/toast.js (D.ui.tipOf, D.ui.tipMove, D.ui.tipFocus), feat/folds-whole.js (D.folds.barPlace),
//   core/ns.js (D.input.kbFocus).
// Зовут: feat/folds-start.js ×3.
// Отдаёт D.folds: paint, safePaint, needs.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - сердце свёрток: один проход по ответам ленты (find в folds.js) ставит головы и метки тел ровно по тому, что
//     сейчас в ленте, и снимает ушедшее. Здесь же то, что нужно только ему: подпись крупной головы (BIG_RE,
//     bigLabel — «🟢 Делаем», «❓ Вопросы», «💬 Отвечаю», «🔨 В работе», «⏸ Висит») и needs —
//     будить ли проход по записям наблюдателя (сам наблюдатель — feat/folds-start.js).
//   - распил-2 (10.12): перенос строк 51–71, 766–906, 1337–1395 прежнего folds.js без правок. Замер высоты
//     для «Свернуть ответ» (ResizeObserver ro) снят вместе с кнопкой.
//   - связь частей — D.folds (место создаёт folds.js): в начале файла «const {…} = D.folds; // <файл>» по файлам-
//     источникам, в конце — Object.defineProperties(D.folds, …). По этим строкам генератор (tools/karta-papok.js)
//     и пишет «Опоры» и «Зовут» выше.
// Камни:
//   - paint раскладку не читает (его зовёт наблюдатель на каждой порции ответа).
//   - узлы React не переносим: головы — свои узлы перед тегом, тела — метки data-eo-fold-body, строки-теги — пустой
//     nodeValue (st.blank, вернуть при снятии).
// Проверка: tools/test/zones/lenta/svertki.js (свёртка туда и обратно), снимки зон lenta и zakladki.
(() => {
  const D = globalThis.Darhanio;
  const { // folds.js
    signal, st, HEAD, LABEL, RAW, BODY, FLAT, ATTRS, DEEP, deep, EMPTY, emptyOf, ALL_MIN,
    WAIT_RE, ANS_ITEM, ANS_OPT, LINE, load, save, remember, known, chosen, own, set, valueOf, rawOf, bareOf, edgesOf, within,
    answers, liveOf, find, makeHead, place,
  } = D.folds;
  const { barPlace } = D.folds; // feat/folds-whole.js
  const { ansPaint, wordsPaint, ansHotSet } = D.folds; // feat/folds-ans.js

  // Крупная голова: «💬 …» и «❗ ЖДЁТ ТЕБЯ — N» — главные блоки ответа, на плашке.
  const BIG = 'data-eo-fold-big';
  /* крупные —
     все три блока ответа: «❓ ЖДЁТ ТЕБЯ» (и прежний «❗»), «💬 ОТВЕЧАЮ», «🔨 ДЕЛАЮ» (и прежний «⚙️ В РАБОТЕ»).
     «Отвечаю», «Делаю» и «В работе» — только как голова блока: слово и «— N» или ничего (свёртка «Делаю дальше…» —
     обычная).
     11.12 (r7-visit, висяк должен быть таким же крупным, как остальные блоки): «⏸ ВИСИТ — N» — четвёртый блок ответа
     (ждут события) — в том же списке BIG_WORDS.
     16.12: пять блоков — «🟢 Делаем — N», «❓ Вопросы — N» (прежний «Ждёт тебя»), «💬 Отвечаю», «🔨 В работе»
     (прежний «Делаю»), «⏸ Висит»; «Делаем» и «Вопросы» — тоже только как голова блока, слово и «— N» или ничего. */
  const BIG_WORDS = ['Делаем', 'Вопросы', 'Отвечаю', 'Делаю', 'В\\s+работе', 'Висит'];
  /* любая
     голова вида «значок Слова — N» («🌙 Пока спишь — 20», «📒 Поправка — 3») — тоже плашка, без списка слов. */
  const BIG_RE = new RegExp(`^(?:💬|[^\\p{L}\\p{N}]*Жд[её]т\\s+тебя(?![\\p{L}])|[^\\p{L}\\p{N}]*(?:${BIG_WORDS.join('|')})(?:\\s*[—–-]\\s*\\d+)?$|\\p{Extended_Pictographic}\\uFE0F?\\s*\\p{L}[\\p{L}\\s«»"]{0,40}?\\s*[—–]\\s*\\d+$)`, 'iu');
  /* Подпись крупной головы — в одном виде, что бы ни написал старый ответ: «❗ ЖДЁТ ТЕБЯ» и «Ждёт тебя» → «❓ ВОПРОСЫ» /
     «❓ Вопросы» (вопрос красный, не восклицательный), «🔨 ДЕЛАЮ» и «⚙️ В РАБОТЕ» → «🔨 В РАБОТЕ» (слово 16.12 17:59 выше;
     регистр — как в ответе). Текст ответа не трогаем — только подпись (плашка pillPaint, в копию не идёт). WORK — голова
     «🔨 В работе» (и прежнего «Делаю») в последнем ответе ленты: молоток в плашке стучит (картинка фоном, css), значок из
     текста подписи тогда убран, чтобы молотков не было два.
     «⏸» пишет без U+FE0F — на плашке он выходил серым значком-текстом рядом с цветными ❓/💬/🔨 (r7-visit, живой
     кадр 11.12): в подписи — цветной «⏸️». */
  const WAIT_HEAD_RE = /^[^\p{L}\p{N}]*(Жд[её]т\s+тебя|Вопросы)/iu;
  const WORK_HEAD_RE = /^[^\p{L}\p{N}]*(Делаю|В\s+работе)/iu;
  const VISIT_ICON_RE = /^⏸(?!️)/u;
  const WORK = 'data-eo-fold-work';
  const caseOf = (w, s) => (w === w.toUpperCase() ? s.toUpperCase() : s); // «ДЕЛАЮ» → «В РАБОТЕ», «Делаю» → «В работе»
  const bigLabel = (t, work) => {
    if (VISIT_ICON_RE.test(t)) return t.replace(VISIT_ICON_RE, '⏸️');
    if (WAIT_HEAD_RE.test(t)) return t.replace(WAIT_HEAD_RE, (_, w) => `❓ ${caseOf(w, 'Вопросы')}`);
    if (!WORK_HEAD_RE.test(t)) return t;
    return t.replace(WORK_HEAD_RE, (_, w) => `${work ? '' : '🔨 '}${caseOf(w, 'В работе')}`);
  };
  /* Плашка крупной головы (главный чат 14.12, узкая лента) — свой span из частей: значок, текст, «— N» (или «— N из M»);
     слова — в атрибуте data-eo-fold-t (::before), подпись как есть, textContent головы пустой, как был. Части — head.eoPill.
     Всегда одной строкой при любой ширине (главный чат 04:0a, перенос с 01:3a отменён): значок и «— N» целиком, текст —
     многоточие («❓ Ждёт… — 12»); полный текст — в подсказке (kit/toast.js data-eo-tip; пустая не встаёт) при наведении и
     при фокусе с клавиатуры; замер — только тогда и при смене подписи у активной плашки. */
  const PILL = 'data-eo-fold-pill';
  const PILL_T = 'data-eo-fold-t';
  // «— N» / «– N» — и без пробела перед тире после буквы («Ждёт тебя—0», как пропускает BIG_RE); дефис — только после
  // пробела; диапазоны «1-2», «1–2», «0.8-132» остаются текстом (ревью Astra R-cl-plashka-stroka3 блокер, 4 важно 4)
  const PILL_RE = /^([^\p{L}\p{N}\s]*\s*)(\S.*?)(?:(\s+(?=[—–-])|(?<=\p{L})(?=[—–]))([—–-]\s*\d+(?:\s+из\s+\d+)?))?$/u;
  // Текст режется по содержимому (главный чат 04:7a: «❓ Ж…   — 2» — дыра после «…»): «…» CSS режет по символу внутри
  // ячейки шириной «сколько осталось», и число отъезжает. Режем сами: самая длинная голова подписи с «…», что влезает в
  // место ячейки при полном тексте; ячейка — по содержимому, «— N» сразу за «…». Не меньше первой буквы с «…» (min-width
  // ячейки: значок, «Ж…» и весь «— N из M» видны всегда; короткая «Я» — по себе, без запаса под «…»). Замер — при смене
  // подписи, ширины родителя головы (голова — fit-content, её ширина сама от плашки) и ширины самой плашки не от нашего
  // замера (шрифт и его догрузка, сужение головы), не каждый проход; голова — раз за уведомление. Canvas не знает
  // вариативных настроек шрифта — обрезка сверяется по самой ячейке (Astra R-cl-plashka-stroka9 и 10, важно 1–5).
  const pillCut = (s, room, w) => {
    if (w(s) <= room) return null;
    const g = [...new Intl.Segmenter().segment(s)].map((x) => x.segment);
    let lo = 1, hi = g.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (w(g.slice(0, mid).join('').trimEnd() + '…') <= room) lo = mid; else hi = mid - 1; }
    return g.slice(0, lo).join('').trimEnd() + '…';
  };
  let pillCtx = null;
  const pillFit = (p) => {
    set(p.tx, PILL_T, p.full);
    p.cut = false;
    const cs = getComputedStyle(p.tx, '::before');
    pillCtx ??= document.createElement('canvas').getContext('2d');
    pillCtx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const w = (t) => pillCtx.measureText(t).width;
    const g0 = [...new Intl.Segmenter().segment(p.full)][0]?.segment || '';
    p.tx.style.minWidth = `${Math.ceil(Math.min(w(p.full), w(`${g0}…`))) + 1}px`;
    const room = p.tx.clientWidth;
    if (room && p.tx.scrollWidth > room) {
      // переполнение есть по ячейке: canvas недомерил (вариативный шрифт, кернинг) — без голой «…» CSS, укоротить по ячейке
      const g = [...new Intl.Segmenter().segment(p.full)].map((x) => x.segment);
      let cut = pillCut(p.full, room - 1, w) ?? (g.length > 1 ? `${g.slice(0, -1).join('').trimEnd()}…` : null);
      if (cut) {
        set(p.tx, PILL_T, cut);
        p.cut = true;
        for (let k = [...new Intl.Segmenter().segment(cut.slice(0, -1))].length; k > 1 && p.tx.scrollWidth > p.tx.clientWidth;) {
          k -= 1;
          cut = `${g.slice(0, k).join('').trimEnd()}…`;
          set(p.tx, PILL_T, cut);
        }
      }
    }
    p.w = p.pill.offsetWidth;
  };
  // Ширина сменилась — та же сверка подсказки, что при смене подписи: под мышью или в фокусе обрезка могла появиться или
  // уйти без нового входа (ревью Astra R-cl-plashka-stroka8, важно 1: широкая → 170 px → широкая без повторного Tab)
  // Голова ушла вместе с обёрткой (родитель снят — уведомление с нулём) — плашку снять сразу, не ждать прохода.
  // Открытая подсказка этой плашки при той же обрезке — на новое место без нового появления (kit/toast.js tipMove).
  // Голова снята (обёртка ответа ушла без вставок) — и проход: st.heads/st.marked не держат снятое (Astra 11, важно 1).
  const pillRefit = (h) => {
    if (!h.isConnected) { pillPaint(h, null); pillGone = true; return; }
    const c0 = h.eoPill.cut;
    pillFit(h.eoPill);
    if (c0 !== h.eoPill.cut) pillTipSync(h);
    else if (D.ui?.tipOf?.() === h) D.ui.tipMove?.(h);
  };
  // Перемер — в кадре после уведомления, не в нём: своя смена ширины плашки внутри доставки давала «ResizeObserver loop
  // completed with undelivered notifications» (Astra 11, важно 3). Шрифт ленты сменился или догрузился (feat/fonts.js
  // событие fonts, document.fonts) — перемер всех: минимум ячейки «Д…» в пикселях от прежнего шрифта (Astra 11, важно 2).
  const pillBoxW = new WeakMap();
  const fit = new Set(), move = new Set();
  let pillRaf = 0, pillGone = false;
  const pillRun = () => {
    pillRaf = 0;
    for (const h of fit) if (h.eoPill) pillRefit(h);
    for (const h of move) if (!fit.has(h) && h.eoPill && D.ui?.tipOf?.() === h) D.ui.tipMove?.(h);
    fit.clear(); move.clear();
    if (pillGone) { pillGone = false; safePaint(); }
  };
  const pillLater = () => { pillRaf ||= requestAnimationFrame(pillRun); };
  const pillAll = () => { for (const h of st.heads.values()) if (h.eoPill) fit.add(h); pillLater(); };
  signal.addEventListener('abort', D.on('fonts', pillAll));
  document.fonts?.addEventListener('loadingdone', pillAll, { signal });
  const pillRo = new ResizeObserver((es) => {
    for (const e of es) {
      const t = e.target;
      if (t.parentElement?.eoPill?.pill === t) { if (t.offsetWidth !== t.parentElement.eoPill.w || !t.isConnected) fit.add(t.parentElement); continue; }
      const wd = e.contentRect.width;
      const heads = [...t.children].filter((h) => h.eoPill);
      if (pillBoxW.get(t) === wd && t.isConnected) { for (const h of heads) if (D.ui?.tipOf?.() === h) move.add(h); continue; } // одна высота: текст выше вырос
      pillBoxW.set(t, wd);
      for (const h of heads) fit.add(h);
    }
    if (fit.size || move.size) pillLater();
  });
  signal.addEventListener('abort', () => { // стоп свёрток свой (darhanio:folds-stop), не D.signal; подсказка плашки — с ним
    pillRo.disconnect();
    cancelAnimationFrame(pillRaf);
    if (D.ui?.tipOf?.()?.eoPill) D.ui.tipFocus(null);
  });
  const pillTip = (e) => {
    const head = e.currentTarget, p = head.eoPill;
    if (!p) return;
    set(head, 'data-eo-tip', p.cut ? head.getAttribute(LABEL) : '');
    if (e.type === 'focus' && D.input.kbFocus(head) && head.getAttribute('data-eo-tip')) D.ui?.tipFocus?.(head);
  };
  const pillPaint = (head, label) => {
    const m = label ? PILL_RE.exec(label) : null;
    if (!m) {
      if (D.ui?.tipOf?.() === head) D.ui.tipFocus(null); // открытая подсказка этой плашки — с ней
      if (head.eoPill) {
        const { box, pill } = head.eoPill;
        pillRo.unobserve(pill);
        pill.remove(); head.eoPill = null; set(head, 'data-eo-tip', null);
        if (box && ![...box.children].some((h) => h.eoPill)) pillRo.unobserve(box);
      }
      return;
    }
    if (!head.eoPill) {
      const pill = document.createElement('span');
      const [ic, tx, n] = ['ic', 'tx', 'n'].map((part) => Object.assign(document.createElement('span'), { className: `eo-fold-pill-${part}` }));
      pill.append(ic, tx, n);
      head.append(pill);
      head.eoPill = { pill, ic, tx, n };
      pillRo.observe(pill);
      head.addEventListener('pointerenter', pillTip);
      head.addEventListener('focus', pillTip);
    }
    const p = head.eoPill;
    const box = head.parentElement;
    if (p.box !== box) {
      const old = p.box;
      p.box = box;
      if (old && ![...old.children].some((h) => h.eoPill)) { pillRo.unobserve(old); pillBoxW.delete(old); }
      if (box) pillRo.observe(box);
    }
    p.num = Boolean(m[4]);
    set(p.pill, PILL, p.num ? 'n' : '');
    set(p.ic, PILL_T, m[1] || null);
    // пробел перед тире — с числом: текст режется «…», «— N» целиком («❓ Ждёт… — 12», главный чат 04:0a)
    p.full = m[2];
    set(p.n, PILL_T, m[4] ? (m[3] || '') + m[4] : null);
    // Подпись сменилась: замер — только у плашки под мышью или в фокусе (остальные — пусто, замер при входе);
    // открытая подсказка — её владельца (kit/toast.js tipOf), чужую не трогать; ничьей нет, а плашка активна и
    // стала обрезанной — показать (ревью Astra R-cl-plashka-stroka4, важно 1–3)
    const label0 = p.label;
    p.label = label;
    if (label0 !== label) { pillFit(p); pillTipSync(head); }
    else if (!head.hasAttribute('data-eo-tip')) set(head, 'data-eo-tip', '');
  };
  function pillTipSync(head) {
    const p = head.eoPill;
    const act = head.matches(':hover') || D.input.kbFocus(head); // фокус, возвращённый меню после Esc, — не с клавиатуры
    const tip = act && p.cut ? p.label : '';
    set(head, 'data-eo-tip', tip);
    const by = D.ui?.tipOf?.();
    // ничьей нет: показать, только если мышь не на другой кнопке с подсказкой — её ожидание не сбивать (Astra 5, важно 3);
    // поиск по документу — только у активной обрезанной, не на каждой плашке при загрузке ленты (Astra 6, важно 2)
    if (by === head) D.ui.tipFocus(tip ? head : null);
    else if (act && !by && tip) { const hov = document.querySelector('[data-eo-tip]:hover'); if (!hov || hov === head) D.ui.tipFocus(head); }
  }

  // Разметка ровно по тому, что сейчас в ленте; ушедшее снято.
  function paint() {
    if (location.pathname !== st.path) { st.path = location.pathname; st.open = load(st.path); }
    const marks = new Map();
    const mark = (n, name, value) => {
      if (!marks.has(n)) marks.set(n, new Map());
      const m = marks.get(n);
      if (name === BODY && m.get(name) === 'closed') return; // закрытая внешняя прячет и раскрытую внутреннюю
      if (name === DEEP && m.get(name) >= value) return; // ступень узла тела — по самой внутренней свёртке (folds.js DEEP)
      m.set(name, value);
    };
    const heads = new Map();
    const bars = new Map();
    const ends = new Map();
    const ans = new Map();
    const ansOpts = new Set();
    const ansWords = [];
    let ansWait = false;
    const inside = new Set();
    const blanks = new Set();
    const waves = new Map();
    let pending = 0;
    const works = []; // [голова, свёртка] «🔨 В работе» (и прежний «Делаю») по порядку ленты
    const list = answers();
    const live = liveOf(list);
    // При замене ряда одновременно с появлением id
    // переносим временный выбор только при одном совпадении до и после замены.
    const waiting = new Map();
    for (const h of st.heads.values()) {
      const old = h.eoFold;
      if (!old.turn && known(old)) waiting.set(old.key, waiting.has(old.key) ? null : old);
    }
    const parsed = new Map();
    const matches = new Map();
    for (const answer of list) {
      const folds = find(answer, live(answer), waves);
      parsed.set(answer, folds);
      if (waiting.size) for (const f of folds) {
        if (waiting.get(f.temp)) matches.set(f.temp, matches.has(f.temp) ? null : f);
      }
    }
    for (const [answer, folds] of parsed) {
      pending += folds.filter((f) => f.pending).length;
      let opened = 0;
      for (const f of folds) {
        // Один DOM-узел может обслуживать разные ходы. У известного id выбор остаётся своим.
        const prev = st.heads.get(f.open)?.eoFold;
        const was = prev ?? (f.turn && matches.get(f.temp) === f ? waiting.get(f.temp) : null);
        if (was && (!was.turn || was.turn === f.turn) && was.key !== f.key && known(was)) {
          if (!known(f)) remember(f, chosen(was));
          if (!was.turn) st.open.delete(was.key);
          save();
        }
        const empty = emptyOf(f);
        const open = empty || (known(f) ? chosen(f) : f.start);
        const head = st.heads.get(f.open) ?? makeHead();
        // Вложенные с тем же местом (строки хвоста): внешняя встаёт перед уже поставленными головами своих.
        const kinHeads = new Set(folds.filter((o) => within(o, f)).map((o) => heads.get(o.open)).filter(Boolean));
        /* соседние с тем же местом («❓ Ждёт тебя — 0⏎💬 Отвечаю — 6» строками хвоста одного абзаца) —
           ранняя встаёт перед уже стоящими головами поздних. Без этого головы менялись местами на каждом проходе, а
           пока ответ пишется, перестановка снова звала проход — вкладка зависала. */
        const later = new Set(folds.filter((o) => o !== f && o.parent === f.parent && o.at > f.at).map((o) => st.heads.get(o.open)).filter(Boolean));
        let before = f.before ?? (st.ends.get(answer)?.parentNode === f.parent ? st.ends.get(answer) : null); // нижняя строка — последней
        for (let prev = before ? before.previousElementSibling : f.parent.lastElementChild; prev && (kinHeads.has(prev) || later.has(prev)); prev = prev.previousElementSibling) before = prev;
        // после вводной готовая плашка встаёт перед переносом дописываемой строки.
        if (!place(head, before?.parentElement ?? f.parent, before)) continue;
        heads.set(f.open, head);
        set(head, HEAD, open ? 'open' : 'closed');
        set(head, 'aria-expanded', empty ? null : String(open));
        set(head, 'role', empty ? null : 'button');
        set(head, 'tabindex', empty ? null : '0');
        set(head, EMPTY, empty ? '' : null);
        // Крупная — стрелка своим ::before (вне плашки), в подписи её нет.
        const big = BIG_RE.test(f.title);
        set(head, BIG, big ? '' : null); // до pillPaint: замер подписи — уже в виде крупной (Astra 5, важно 2)
        // «🔨 В работе» и прежний «Делаю» (не пустая) — подпись и молоток после прохода: живой — только последний в ленте (works ниже).
        // ▸/▾ обычной головы — её ::before шириной в ступень (folds.css, «Ступени»): подпись встаёт ровно на ступень
        // правее края головы — там же текст её тела и головы вложенных; в подписи стрелки нет.
        if (big && !empty && WORK_HEAD_RE.test(f.title)) works.push([head, f]);
        else { set(head, WORK, null); set(head, LABEL, big ? bigLabel(f.title) : f.title); pillPaint(head, big && head.getAttribute(LABEL)); }
        // пустая свёртка без числа: подпись обрезается «…» — фокус с клавиатуры ради подсказки с полным текстом
        // (действия нет, от переключения бережёт folds-start.js:67–69; ревью Astra R-cl-plashka-stroka3, важно 2)
        if (empty) set(head, 'tabindex', head.eoPill ? '0' : null);
        set(head, 'aria-label', f.title);
        if (open && !empty) opened += 1;
        head.eoFold = f;
        mark(head, DEEP, f.depth);
        for (const n of f.hide) if (n.nodeType === 3) blanks.add(n); else mark(n, RAW, '');
        const nested = kinHeads.size > 0 || f.body.some((n) => heads.has(n));
        for (const n of f.body) {
          mark(n, BODY, open ? 'open' : 'closed');
          mark(n, DEEP, f.depth + 1);
          if (nested && !inside.has(n)) mark(n, FLAT, '');
          const inner = heads.get(n);
          if (inner) { mark(inner, BODY, open ? 'open' : 'closed'); mark(inner, FLAT, ''); }
        }
        for (const inner of kinHeads) { mark(inner, BODY, open ? 'open' : 'closed'); mark(inner, FLAT, ''); }
        for (const n of f.body) inside.add(n);
      }
      if (!live(answer)()) ansPaint(answer, folds, heads, ans, ansOpts, ansWords);
      else if (folds.some((f) => WAIT_RE.test(f.title))) ansWait = true;
      // Кнопки «Свернуть ответ» посреди ответа и свёрнутого целиком ответа нет: ответ всегда раскрыт, блоки идут по порядку
      // Делаем → Вопросы → Отвечаю → В работе → Висит. Строка — только если есть что разворачивать: хотя бы одна непустая свёртка.
      if (folds.length >= ALL_MIN && folds.some((f) => !emptyOf(f))) {
        const placed = barPlace(answer, folds, opened, heads);
        if (placed?.bar) bars.set(answer, placed.bar);
        if (placed?.end) ends.set(answer, placed.end);
      }
    }
    works.forEach(([head, f], i) => {
      const now = i === works.length - 1;
      set(head, WORK, now ? '' : null);
      set(head, LABEL, bigLabel(f.title, now));
      pillPaint(head, head.getAttribute(LABEL));
    });
    // голова ушла целиком — сперва её плашка: подсказка закрыта, родитель снят с наблюдения после последней (Astra 9, важно 1)
    for (const [open, head] of st.heads) if (heads.get(open) !== head) { pillPaint(head, null); head.remove(); }
    st.heads = heads;
    for (const [at, wrap] of st.ans) if (ans.get(at) !== wrap) { wrap.remove(); if (!ans.has(at)) set(at, ANS_ITEM, null); }
    for (const li of st.ansOpt) if (!ansOpts.has(li)) { set(li, ANS_OPT, null); set(li, 'tabindex', null); }
    st.ans = ans; st.ansOpt = ansOpts; st.ansWait = ansWait;
    // Слово под курсором — то же место в новом списке (перерисовка пересоздаёт записи), иначе снято.
    const hot = st.ansHot && ansWords.find((w) => w.range.startContainer === st.ansHot.range.startContainer && w.range.startOffset === st.ansHot.range.startOffset);
    st.ansWords = ansWords;
    if (hot) st.ansHot = hot; else ansHotSet(null);
    wordsPaint();
    for (const [answer, bar] of st.bars) if (bars.get(answer) !== bar) bar.remove();
    for (const [answer, end] of st.ends) if (ends.get(answer) !== end) end.remove();
    st.bars = bars;
    st.ends = ends;
    // в смешанном абзаце прячем
    // только строку времени с её переносом. Возврат текста при замене узлов и остановке общий с головами.
    for (const { hide } of waves.values()) {
      for (const n of hide) if (n.nodeType === 3) blanks.add(n); else mark(n, RAW, '');
    }
    st.waveLines = waves.size ? new WeakMap(waves) : null;
    for (const n of st.marked) {
      const m = marks.get(n);
      for (const name of ATTRS) if (!m?.has(name)) set(n, name, null);
      if (!m?.has(DEEP)) deep(n, null);
    }
    for (const [n, m] of marks) for (const [name, value] of m) if (name === DEEP) deep(n, value); else set(n, name, value);
    st.marked = new Set(marks.keys());
    // Строки-теги: текст прячем пустым nodeValue (только непустой — без лишней записи наблюдателю);
    // тег ушёл — вернуть, если узел всё ещё пуст (React мог вписать новый текст).
    for (const [n, value] of st.blank) {
      if (blanks.has(n)) continue;
      if (n.nodeValue === '') n.nodeValue = value;
      st.blank.delete(n);
    }
    for (const n of blanks) if (n.nodeValue !== '') { st.blank.set(n, valueOf(n)); n.nodeValue = ''; }
    st.pending = pending;
  }
  const safePaint = () => { try { paint(); } catch (e) { console.warn('Darhanio folds:', e); } };

  // Нужен ли проход: сырой тег (новый абзац, текст абзаца стал тегом), новый сосед у размеченных узлов (тело
  // дописывается), ответ дописан (метка снялась / кнопка «Стоп» ушла — свёртка без пары раскрывается обратно).
  // Свои заголовки в отбор не входят — повторного прохода от своей же вставки нет.
  const needs = (records) => {
    for (const r of records) {
      if (r.type === 'attributes') { if (st.pending || st.ansWait) return true; continue; }
      const target = r.target?.nodeType === 1 ? r.target : r.target?.parentElement;
      if (!target) continue;
      const para = target.closest(LINE);
      if (st.waveLines?.has(para) || st.waveRaw.has(para)) return true;
      if (r.type === 'characterData') {
        if (para && (para.hasAttribute(RAW) || rawOf(para) || bareOf(para) || edgesOf(para, true))) return true;
        continue;
      }
      if (st.pending && r.removedNodes.length) return true;
      // Подгрузка пунктов меняет границу между плашками.
      for (const n of r.removedNodes) if (!own(n) && n.hasAttribute?.(BODY)) return true;
      // снята обёртка с нашей головой внутри (ответ скрыли, потом убрали) — проход: st.heads не держит снятое (Astra 12, важно 2)
      for (const n of r.removedNodes) if (n.nodeType === 1 && !own(n) && n.firstElementChild) for (const h of st.heads.values()) if (n.contains(h)) return true;
      if ((target.tagName === 'OL' || target.tagName === 'UL') && [...r.addedNodes, ...r.removedNodes].some((n) => n.tagName === 'LI')) {
        for (const k of target.parentElement?.children ?? []) if (k.hasAttribute(HEAD)) return true;
      }
      // старый абзац шапки могут снять за проход до вставки нового.
      for (const n of r.removedNodes) if (st.waveLines?.has(n) || st.waveRaw.has(n)) return true;
      const added = [...r.addedNodes].filter((n) => !own(n));
      if (!added.length) continue;
      if (para && (rawOf(para) || bareOf(para) || edgesOf(para, true))) return true;
      for (const k of target.children) if (k.hasAttribute(HEAD) || st.marked.has(k)) return true;
      for (const n of added) {
        if (n.nodeType !== 1) continue;
        const paras = n.matches(LINE) ? [n, ...n.querySelectorAll(LINE)] : [...n.querySelectorAll(LINE)];
        if (paras.some((p) => rawOf(p) || bareOf(p) || edgesOf(p, true))) return true;
      }
    }
    return false;
  };

  Object.defineProperties(D.folds, Object.getOwnPropertyDescriptors({
    paint, safePaint, needs,
  }));
})();
