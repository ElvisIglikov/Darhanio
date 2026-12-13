// feat/folds-ans.js — свёртки: ответы щелчком в «❓ Ждёт тебя» — «да / нет» у пункта, варианты, вставка строки в поле ввода.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: folds.css.
// Опоры: folds.js (D.folds.st, D.folds.HEAD, D.folds.RAW +11).
// Зовут: feat/folds-start.js ×4, feat/folds-paint.js ×3.
// Отдаёт D.folds: ansPaint, wordsPaint, ansWordAt, ansHotSet, ansOf, ansDo.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - ответы щелчком — своя подсистема поверх свёрток: находит пункты в свёртке «Ждёт тебя» (ansItems),
//     ставит кнопки или подсвечивает готовые слова «да» / «нет» (ansWordsIn, CSS Custom Highlight), пишет строку
//     «N. да» в поле claude.ai (ansPut). Ставит их проход paint (feat/folds-paint.js), слушатели щелчка, наведения
//     и Enter — feat/folds-start.js (ansWordAt, ansOf, ansDo): им нужен прежний порядок регистрации.
//   - распил-2 (10.12): перенос строк 592–764 прежнего folds.js без правок.
//   - связь частей — D.folds (место создаёт folds.js): в начале файла «const {…} = D.folds; // <файл>» по файлам-
//     источникам, в конце — Object.defineProperties(D.folds, …). По этим строкам генератор (tools/karta-papok.js)
//     и пишет «Опоры» и «Зовут» выше.
// Камни:
//   - узлы React не трогаем: слова-кнопки — только подсветка (::highlight(eo-ans) в folds.css) и попадание по
//     прямоугольникам Range; перерисовка React пересоздаёт текст — проход paint собирает слова заново.
//   - поле ввода — ProseMirror: execCommand insertText (⌘Z снимает), не лёг — событие paste; селектор поля —
//     .epitaxy-prompt [contenteditable] (опора claude.ai).
// Проверка: снимки зоны lenta (макет с «Ждёт тебя»); руками — щелчок по «да» в живом чате.
(() => {
  const D = globalThis.Darhanio;
  const { st, HEAD, RAW, BARE_RE, emptyOf, WAIT_RE, ANS, ANS_ITEM, ANS_OPT, norm, own, set, rawOf, place } = D.folds; // folds.js

  /* Ответы щелчком. В свёртке «❗ Ждёт тебя» пункт — вложенная
     свёртка (номер — из подписи «17 · …» / «1. …», нет номера — по порядку) или строка нумерованного списка; у пункта —
     кнопки «да» и «нет», у его вариантов (нумерованный список внутри) — щелчок по тексту. Щелчок — строка «N. да» /
     «N. текст варианта» в конец поля ввода, каждая с новой строки; строку того же пункта, ещё не правленую, заменяет.
     Ничего не отправляем. Ответ ещё пишется — не трогаем (кнопки встанут, когда допишется). */
  const NUM_RE = /^\s*(\d{1,3})\s*[.·):]\s*/u;
  const listNo = (li) => {
    const ol = li.parentElement;
    return (Number.parseInt(ol?.getAttribute('start'), 10) || 1) + [...ol.children].filter((k) => k.tagName === 'LI').indexOf(li);
  };
  const olItems = (n) => [...(n.tagName === 'OL' ? [n] : n.querySelectorAll(':scope > ol'))].flatMap((ol) => [...ol.children].filter((k) => k.tagName === 'LI'));
  const ansItems = (folds, heads) => {
    const out = [];
    for (const w of folds) {
      if (!WAIT_RE.test(w.title) || emptyOf(w)) continue; // «Ждёт тебя — 0» — ждать нечего
      // Дети-свёртки; шапка раздела («💬 Отвечаю — 0» внутри) — не пункт, и её тело мимо поиска пунктов.
      const kids = folds.filter((o) => o.up === w && heads.get(o.open));
      const subs = kids.filter((o) => !BARE_RE.test(o.title));
      const inSub = (n) => kids.some((o) => o.body.some((b) => b === n || b.contains(n)));
      const items = subs.map((o) => ({ at: heads.get(o.open), title: o.title, roots: o.body, opts: o.body.flatMap((b) => [...(b.tagName === 'OL' ? [b] : []), ...b.querySelectorAll('ol')]).flatMap((ol) => [...ol.children].filter((k) => k.tagName === 'LI')) }));
      for (const b of w.body) {
        if (own(b) || rawOf(b) || inSub(b)) continue;
        for (const li of olItems(b)) items.push({ at: li, num: listNo(li), roots: [li], opts: [...li.querySelectorAll(':scope > ol > li')] });
      }
      items.sort((a, b) => (a.at.compareDocumentPosition(b.at) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      items.forEach((it, i) => { it.num ??= Number(NUM_RE.exec(it.title)?.[1] ?? i + 1); out.push(it); });
    }
    return out;
  };
  const makeAns = () => {
    const wrap = document.createElement('span');
    wrap.setAttribute(ANS, '');
    for (const v of ['да', 'нет']) {
      const b = document.createElement('span');
      b.setAttribute(ANS, v);
      b.setAttribute('role', 'button');
      b.setAttribute('tabindex', '0');
      wrap.append(b);
    }
    return wrap;
  };
  // Кнопки — в голову-свёртку (своя) или в конец первой строки пункта списка (до вложенного списка).
  // Слова «да» / «нет» уже в тексте пункта: в кавычках («да», "нет") или парой «да или нет» /
  // «да/нет»; варианты (вложенный список) и код — мимо. Узлы React не трогаем: вид — CSS Custom Highlight
  // (::highlight(eo-ans), folds.css), нажатие — по прямоугольникам слова (ansWordAt); своих «да нет» у пункта тогда нет.
  const WORD_RE = /(?<![\p{L}\p{N}])(?:да|нет)(?![\p{L}\p{N}])/giu;
  const PAIR_RE = /(?<![\p{L}\p{N}])да\s*(?:или|\/)\s*нет(?![\p{L}\p{N}])/giu;
  const QUOTE_L = /[«"“„'‘]\s*$/u;
  const QUOTE_R = /^\s*[»"”'’]/u;
  const WORD_SKIP = new Set(['OL', 'UL', 'CODE', 'PRE']);
  const ansWordsIn = (roots) => {
    const out = [];
    const skip = (n) => WORD_SKIP.has(n.tagName) || own(n) || n.hasAttribute(RAW);
    for (const root of roots ?? []) {
      if (root?.nodeType !== 1 || skip(root) || rawOf(root)) continue;
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.nodeType === 3 ? NodeFilter.FILTER_ACCEPT : skip(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP),
      });
      for (let t = tw.nextNode(); t; t = tw.nextNode()) {
        const v = t.nodeValue;
        if (!v || !/да|нет/iu.test(v)) continue;
        const pairs = [...v.matchAll(PAIR_RE)].map((m) => [m.index, m.index + m[0].length]);
        for (const m of v.matchAll(WORD_RE)) {
          const a = m.index;
          const b = a + m[0].length;
          if (!pairs.some(([x, y]) => a >= x && b <= y) && !QUOTE_L.test(v.slice(0, a)) && !QUOTE_R.test(v.slice(b))) continue;
          const range = new Range();
          range.setStart(t, a);
          range.setEnd(t, b);
          out.push({ range, word: m[0].toLowerCase() });
        }
      }
    }
    return out;
  };
  // Кнопки — в голову-свёртку (своя) или в конец первой строки пункта списка (до вложенного списка); слова «да» / «нет»
  // есть в тексте пункта — они и есть кнопки (words), своих нет.
  const ansPaint = (answer, folds, heads, ans, opts, words) => {
    for (const it of ansItems(folds, heads)) {
      for (const li of it.opts) {
        set(li, ANS_OPT, String(it.num));
        set(li, 'tabindex', '0');
        opts.add(li);
      }
      const found = ansWordsIn(it.roots);
      if (found.length) { for (const w of found) words.push({ ...w, num: it.num, item: it.at }); continue; }
      const wrap = st.ans.get(it.at) ?? makeAns();
      const head = it.at.hasAttribute(HEAD);
      const p = !head && it.at.firstElementChild?.tagName === 'P' ? it.at.firstElementChild : null;
      const parent = head ? it.at : p ?? it.at;
      const before = head || p ? null : it.at.querySelector(':scope > ol, :scope > ul');
      if (!place(wrap, parent, before)) continue;
      if (head) set(it.at, ANS_ITEM, '');
      wrap.eoNum = it.num;
      for (const b of wrap.children) set(b, 'aria-label', `${it.num}. ${b.getAttribute(ANS)}`);
      ans.set(it.at, wrap);
    }
  };
  // Слова-кнопки: подсветка (все и под курсором) и попадание точкой.
  st.ansWords = []; st.ansHot = null;
  const HOT = 'data-eo-ans-hot'; // родитель слова под курсором — курсор-рука (folds.css)
  const wordsPaint = () => {
    const reg = globalThis.CSS?.highlights;
    if (!reg || typeof Highlight !== 'function') return;
    if (st.ansWords.length) reg.set('eo-ans', new Highlight(...st.ansWords.map((w) => w.range))); else reg.delete('eo-ans');
    if (st.ansHot) { const h = new Highlight(st.ansHot.range); h.priority = 1; reg.set('eo-ans-hot', h); } else reg.delete('eo-ans-hot');
  };
  const ansWordAt = (x, y, t) => {
    for (const w of st.ansWords) {
      const el = w.range.startContainer.parentElement;
      if (!el?.isConnected || !el.contains(t)) continue;
      for (const r of w.range.getClientRects()) if (x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1) return w;
    }
    return null;
  };
  const ansHotSet = (w) => {
    if (w === st.ansHot) return;
    const was = st.ansHot?.range.startContainer.parentElement;
    if (was) set(was, HOT, null);
    st.ansHot = w;
    const el = w?.range.startContainer.parentElement;
    if (el) set(el, HOT, '');
    wordsPaint();
  };
  // Короткий текст варианта: без «(рекомендую)» и вложенного, до тире (одна ★ — с тем, что после), до 60 знаков.
  const optText = (li) => {
    const c = li.cloneNode(true);
    for (const n of c.querySelectorAll(`ol,ul,[${ANS}]`)) n.remove();
    const t = norm(c.textContent).replace(/\(\s*рекомендую\s*\)/iu, '').replace(/\s+/g, ' ').trim();
    const parts = t.split(/\s+[—–-]\s+/u);
    let s = parts[0];
    if (!/[\p{L}\p{N}]/u.test(s) && parts[1]) s = `${s} ${parts[1]}`.trim();
    return s.length > 60 ? `${s.slice(0, 59).replace(/\s+\S*$/u, '')}…` : s;
  };
  // Поле ввода claude.ai (ProseMirror): тем же способом, что «Свой» в content.js (promptInsert) — execCommand
  // insertText (⌘Z снимает), не лёг — событием paste.
  const ansLines = new Map(); // номер пункта → вставленная строка (пока не правлена — щелчок её заменяет)
  const ansPut = async (num, line) => {
    const ed = document.querySelector('.epitaxy-chat-panel .epitaxy-prompt [contenteditable="true"]') ?? document.querySelector('.epitaxy-prompt [contenteditable="true"]');
    if (!ed) return false;
    ed.focus();
    const was = ansLines.get(num);
    const block = was ? [...ed.querySelectorAll('p')].find((p) => norm(p.textContent) === was) : null;
    const r = document.createRange();
    if (block) r.selectNodeContents(block); else { r.selectNodeContents(ed); r.collapse(false); }
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    const before = ed.textContent;
    const text = block || !norm(before) ? line : `\n${line}`;
    try { document.execCommand('insertText', false, text); } catch {}
    if (ed.textContent === before) {
      try { const d = new DataTransfer(); d.setData('text/plain', text); ed.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); } catch {}
      await new Promise((done) => setTimeout(done, 80));
    }
    if (ed.textContent === before) return false;
    ansLines.set(num, line);
    const end = document.createRange(); end.selectNodeContents(ed); end.collapse(false);
    s.removeAllRanges(); s.addRange(end);
    return true;
  };
  const ansOf = (t) => {
    const b = t?.closest?.(`[${ANS}]:not([${ANS}=""])`);
    if (b && st.ans.get(b.parentElement?.closest(`[${ANS_ITEM}],li`) ?? null) === b.parentElement) return { el: b, num: b.parentElement.eoNum, line: `${b.parentElement.eoNum}. ${b.getAttribute(ANS)}` };
    const li = b ? null : t?.closest?.(`[${ANS_OPT}]`);
    if (!li || !st.ansOpt.has(li) || t.closest('a[href]')) return null;
    const num = Number(li.getAttribute(ANS_OPT));
    return { el: li, num, line: `${num}. ${optText(li)}` };
  };
  const ansDo = async (a) => {
    const ok = await ansPut(a.num, a.line);
    if (ok) return;
    a.el.setAttribute('data-eo-ans-fail', '');
    setTimeout(() => a.el.removeAttribute('data-eo-ans-fail'), 1400);
  };

  Object.defineProperties(D.folds, Object.getOwnPropertyDescriptors({
    ansPaint, wordsPaint, ansWordAt, ansHotSet, ansOf, ansDo,
  }));
})();
