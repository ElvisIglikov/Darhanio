// feat/folds-paint.js — свёртки: проход разметки paint — головы свёрток, тела, крупные головы, строка «Развернуть» и отбор записей needs.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: folds.css.
// Опоры: folds.js (D.folds.st, D.folds.HEAD, D.folds.LABEL +28),
//   feat/folds-ans.js (D.folds.ansPaint, D.folds.wordsPaint, D.folds.ansHotSet),
//   feat/folds-whole.js (D.folds.barPlace).
// Зовут: feat/folds-start.js ×3.
// Отдаёт D.folds: paint, safePaint, needs.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - сердце свёрток: один проход по ответам ленты (find в folds.js) ставит головы и метки тел ровно по тому, что
//     сейчас в ленте, и снимает ушедшее. Здесь же то, что нужно только ему: подпись крупной головы (BIG_RE,
//     bigLabel — «❓ ЖДЁТ ТЕБЯ», «💬 ОТВЕЧАЮ», «🔨 ДЕЛАЮ», «⏸ ВИСИТ») и needs —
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
    st, HEAD, LABEL, RAW, BODY, FLAT, ATTRS, EMPTY, emptyOf, ALL_MIN,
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
     (ждут события) — в том же списке BIG_WORDS. */
  const BIG_WORDS = ['Отвечаю', 'Делаю', 'В\\s+работе', 'Висит'];
  const BIG_RE = new RegExp(`^(?:💬|[^\\p{L}\\p{N}]*Жд[её]т\\s+тебя(?![\\p{L}])|[^\\p{L}\\p{N}]*(?:${BIG_WORDS.join('|')})(?:\\s*[—–-]\\s*\\d+)?$)`, 'iu');
  /* Подпись крупной головы — в одном виде, что бы ни написал старый ответ: «❗ ЖДЁТ ТЕБЯ» → «❓ ЖДЁТ ТЕБЯ» (вопрос красный,
     не восклицательный), «⚙️ В РАБОТЕ» → «🔨 ДЕЛАЮ». Текст ответа не трогаем — только подпись (::after, в копию не идёт).
     WORK — голова «🔨 ДЕЛАЮ» в последнем ответе ленты: молоток в подписи стучит (картинка ::after, css), значок из текста
     подписи тогда убран, чтобы молотков не было два.
     «⏸» пишет без U+FE0F — на плашке он выходил серым значком-текстом рядом с цветными ❓/💬/🔨 (r7-visit, живой
     кадр 11.12): в подписи — цветной «⏸️». */
  const WAIT_HEAD_RE = /^[^\p{L}\p{N}]*(Жд[её]т\s+тебя)/iu;
  const WORK_HEAD_RE = /^[^\p{L}\p{N}]*(Делаю|В\s+работе)/iu;
  const VISIT_ICON_RE = /^⏸(?!️)/u;
  const WORK = 'data-eo-fold-work';
  const bigLabel = (t, work) => {
    if (VISIT_ICON_RE.test(t)) return t.replace(VISIT_ICON_RE, '⏸️');
    if (WAIT_HEAD_RE.test(t)) return t.replace(WAIT_HEAD_RE, '❓ $1');
    if (!WORK_HEAD_RE.test(t)) return t;
    return t.replace(WORK_HEAD_RE, (_, w) => `${work ? '' : '🔨 '}${w === w.toUpperCase() ? 'ДЕЛАЮ' : 'Делаю'}`);
  };

  // Разметка ровно по тому, что сейчас в ленте; ушедшее снято.
  function paint() {
    if (location.pathname !== st.path) { st.path = location.pathname; st.open = load(st.path); }
    const marks = new Map();
    const mark = (n, name, value) => {
      if (!marks.has(n)) marks.set(n, new Map());
      const m = marks.get(n);
      if (name === BODY && m.get(name) === 'closed') return; // закрытая внешняя прячет и раскрытую внутреннюю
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
    const works = []; // [голова, свёртка] «🔨 ДЕЛАЮ» по порядку ленты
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
        // «🔨 ДЕЛАЮ» (не пустая) — подпись и молоток после прохода: живой — только последний в ленте (works ниже).
        if (big && !empty && WORK_HEAD_RE.test(f.title)) works.push([head, f]);
        else { set(head, WORK, null); set(head, LABEL, big ? bigLabel(f.title) : empty ? f.title : `${open ? '▾' : '▸'} ${f.title}`); }
        set(head, 'aria-label', f.title);
        set(head, BIG, big ? '' : null);
        if (open && !empty) opened += 1;
        head.eoFold = f;
        for (const n of f.hide) if (n.nodeType === 3) blanks.add(n); else mark(n, RAW, '');
        const nested = kinHeads.size > 0 || f.body.some((n) => heads.has(n));
        for (const n of f.body) {
          mark(n, BODY, open ? 'open' : 'closed');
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
      // Ждёт тебя → Отвечаю → Делаю → Висит. Строка — только если есть что разворачивать: хотя бы одна непустая свёртка.
      if (folds.length >= ALL_MIN && folds.some((f) => !emptyOf(f))) {
        const placed = barPlace(answer, folds, opened);
        if (placed?.bar) bars.set(answer, placed.bar);
        if (placed?.end) ends.set(answer, placed.end);
      }
    }
    works.forEach(([head, f], i) => {
      const now = i === works.length - 1;
      set(head, WORK, now ? '' : null);
      set(head, LABEL, bigLabel(f.title, now));
    });
    for (const [open, head] of st.heads) if (heads.get(open) !== head) head.remove();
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
    }
    for (const [n, m] of marks) for (const [name, value] of m) set(n, name, value);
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
