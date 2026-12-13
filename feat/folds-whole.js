// feat/folds-whole.js — свёртки: кнопки ответа целиком — строка «Развернуть / Свернуть», «Свернуть ответ» у длинного ответа и копия «Ждёт тебя» над первым абзацем.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.t, folds.js (D.folds.st, D.folds.LABEL, D.folds.RAW +26).
// Зовут: feat/folds-paint.js ×5.
// Отдаёт D.folds: barPlace, longRoot, wholeKey, makeWhole, sumPlace.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - всё, что стоит над свёртками ответа и действует на ответ целиком, — здесь: где встаёт строка «Развернуть /
//     Свернуть» (barPlace), где кнопка «Свернуть ответ» (longRoot, wholeKey), что попадает в копию «Ждёт тебя»
//     (waitsRows, partsOf, sumPlace). Решает, ставить ли их, проход paint (feat/folds-paint.js), высоту ответа меряет
//     там же ResizeObserver; нажатия — feat/folds-start.js (toggleAll, sumStep).
//   - распил-2 (10.12): перенос строк 368–590 прежнего folds.js без правок.
//   - связь частей — D.folds (место создаёт folds.js): в начале файла «const {…} = D.folds; // <файл>» по файлам-
//     источникам, в конце — Object.defineProperties(D.folds, …). По этим строкам генератор (tools/karta-papok.js)
//     и пишет «Опоры» и «Зовут» выше.
// Камни:
//   - копия «Ждёт тебя» — не текст ответа: textOf (folds.js) её пропускает, иначе ключи свёрток поехали бы при
//     сворачивании ответа. Узлы копии — свои (own), наблюдатель на них не просыпается.
//   - нижней строки «Развернуть» нет (barPlace отдаёт end: null); st.ends живёт ради уборки старых строк.
//   - копия ловит раздел по тексту «Ждёт тебя» / «…сделай» (WAIT_RE, WAIT_DO_RE в folds.js).
// Проверка: tools/test/zones/zakladki/prevyu.js (строка «Развернуть» по одной), снимки зоны lenta.
(() => {
  const D = globalThis.Darhanio;
  const { // folds.js
    st, LABEL, RAW, emptyOf, ALL, ALL_END, WHOLE, WAITS, WAITS_HEAD, WAIT_RE, WAIT_DO_RE, WAIT_MAX, WAITS_LINES,
    WAITS_LINE_MAX, HEADING, WAVES, LINE, WAVE_RAW, WAVE_RE, norm, own, set, textOf, rawOf, edgesOf, titleOf, turnKey,
    makeHead, place,
  } = D.folds;

  const makeBar = (end = false) => {
    const bar = document.createElement('div');
    bar.setAttribute(ALL, 'bar');
    if (end) bar.setAttribute(ALL_END, '');
    for (const kind of ['open', 'close']) {
      const b = document.createElement('span');
      b.setAttribute(ALL, kind);
      b.setAttribute('role', 'button');
      b.setAttribute('tabindex', '0');
      bar.append(b);
    }
    return bar;
  };
  // Одна кнопка-переключатель: открыты все свёртки ответа и ответ не свёрнут — «Свернуть», иначе — «Развернуть».
  const barPaint = (bar, answer, count, opened, shut) => {
    bar.eoAnswer = answer;
    const [open, close] = bar.children;
    const all = opened === count && !shut;
    set(open, LABEL, D.t('Развернуть', 'Expand'));
    set(open, 'aria-label', D.t(`Развернуть все свёртки ответа: ${count}`, `Expand all sections: ${count}`));
    set(open, 'aria-disabled', 'false');
    set(open, 'hidden', all ? '' : null);
    set(close, LABEL, D.t('Свернуть', 'Collapse'));
    set(close, 'aria-label', D.t('Свернуть все свёртки ответа', 'Collapse all sections'));
    set(close, 'aria-disabled', 'false');
    set(close, 'hidden', all ? null : '');
  };
  // Корень — родитель самой внешней свёртки ответа; строка — перед его первым узлом (под ним, если это заголовок h1–h3).
  // Нижней строки нет: end всегда null — старые нижние снимает проход paint (st.ends).
  const barPlace = (answer, folds, opened, shut) => {
    const depth = (n) => { let d = 0; for (let up = n; up; up = up.parentNode) d += 1; return d; };
    const root = folds.map((f) => f.parent).filter(Boolean).sort((a, b) => depth(a) - depth(b))[0];
    if (!root) return null;
    const bar = st.bars.get(answer) ?? makeBar();
    let anchor = root.firstElementChild;
    while (anchor && (anchor === bar || anchor.matches(WAVES))) anchor = anchor.nextElementSibling;
    if (!anchor) return null;
    let before = anchor;
    if (/^H[1-3]$/.test(anchor.tagName)) {
      before = anchor.nextElementSibling;
      if (before === bar) before = bar.nextElementSibling;
    }
    if (!place(bar, root, before)) return null;
    barPaint(bar, answer, folds.filter((f) => !emptyOf(f)).length, opened, shut);
    return { bar, end: null };
  };

  // Первый абзац ответа: первый <p> вне списков, цитат, кода и таблиц, не сырой тег, не
  // заготовка линии и не в теле раздела-свёртки «Ждёт тебя» — в формате он первым, и кнопка не режет его пункты.
  const longRoot = (answer, folds) => {
    const waits = folds.filter((f) => WAIT_RE.test(f.title)).flatMap((f) => f.body);
    const first = [...answer.querySelectorAll('p')].find((p) => {
      if (p.parentElement?.closest('li,blockquote,pre,table') || p.hasAttribute(RAW) || rawOf(p) || p.hasAttribute(WAVE_RAW)) return false;
      if ([...(Object.values(edgesOf(p) ?? {}).flat())].some((e) => e.all)) return false; // абзац из одних строк-тегов
      return !WAVE_RE.test(norm(textOf(p))) && !waits.some((b) => b.contains(p));
    });
    if (!first?.parentElement || !first.nextElementSibling) return null;
    return { root: first.parentElement, first };
  };
  // Ключ ответа: ход + номер строки ленты; без id хода — начало первого абзаца; в той же памяти, true — свёрнут.
  // С id запасного ключа нет (alias = key): по началу абзаца свернулся бы и чужой ответ с тем же началом.
  const wholeKey = (answer, first) => {
    const { id, index } = turnKey(answer);
    const key = id ? `w|id|${id}|${index}` : `w|t|${norm(textOf(first)).slice(0, 120)}`;
    return { key, alias: key };
  };
  const makeWhole = () => {
    const h = makeHead();
    h.setAttribute(WHOLE, 'open');
    return h;
  };

  // Копия «Ждёт тебя». Раздел — заголовок или абзац «Ждёт тебя» / «…сделай»
  // (перед ним — значки и имя) либо свёртка с такой подписью, и всё до следующего заголовка или абзаца-подзаголовка
  // (у раздела-свёртки — до её </details>).
  const waitText = (t) => t.length <= WAIT_MAX && (WAIT_RE.test(t) || WAIT_DO_RE.test(t));
  const waitsHead = (n) => {
    const raw = String(n?.textContent ?? '');
    if (raw.length > WAIT_MAX || rawOf(n) || !n.matches?.(`${HEADING},p`)) return false;
    return waitText(norm(raw));
  };
  const waitsFold = (nodes, i) => {
    const raw = rawOf(nodes[i]);
    if (raw?.kind !== 'open') return null;
    const next = raw.title == null ? rawOf(nodes[i + 1]) : null;
    const title = raw.title ?? (next?.kind === 'summary' ? next.title : null);
    if (title == null) return null;
    const text = titleOf(title);
    return waitText(text) ? { title: text, skip: next ? 2 : 1 } : null;
  };
  // Абзац-подзаголовок («**Дальше делаю я**»): весь текст — одна жирная фраза, и она не фраза-ответ в «ёлочках».
  const WAIT_SAY_RE = /(?<![\p{L}])(?:скажи|скажешь|напиши|ответь|нужн[оа](?:\s+тво[её])?)\s+«([^«»]+)»/iu;
  const pseudoHead = (n) => {
    if (n?.tagName !== 'P') return false;
    const bold = n.querySelector('strong,b');
    const t = norm(bold?.textContent);
    return Boolean(bold) && t === norm(n.textContent) && !/^«[^«»]+»[.,;:!?]*$/u.test(t) && !WAIT_SAY_RE.test(t);
  };
  // Строки-теги краёв внутри узла: `<li>пункт<br></details></li>` закрывает раздел.
  const waitsEdges = (node) => {
    const out = { head: [], tail: [], hide: new Set() };
    for (const p of node.matches(LINE) ? [node, ...node.querySelectorAll(LINE)] : node.querySelectorAll(LINE)) {
      const e = edgesOf(p);
      if (!e) continue;
      out.head.push(...e.head);
      out.tail.push(...e.tail);
      for (const x of [...e.head, ...e.tail]) for (const n of x.hide) out.hide.add(n);
    }
    return out;
  };
  // Строка копии — куски текста по порядку, у ссылки — href (javascript: — просто текст); строки-теги — мимо.
  const partsOf = (node, hide) => {
    const parts = [];
    const walk = (n, href) => {
      if (hide.has(n)) return;
      if (n.nodeType === 3) { if (n.nodeValue) parts.push({ text: n.nodeValue, href }); return; }
      if (n.nodeType !== 1 || own(n)) return;
      if (n.tagName === 'BR') { parts.push({ text: ' ', href }); return; }
      let h = href;
      if (n.tagName === 'A' && n.hasAttribute('href')) {
        const v = n.getAttribute('href').trim();
        // Схему разбирает браузер: пробельные управляющие символы внутри неё он пропускает.
        h = v && /^(?:https?|mailto|tel|file|computer):$/.test(n.protocol) ? v : null;
      }
      for (const k of n.childNodes) walk(k, h);
    };
    walk(node, null);
    const out = [];
    for (const part of parts) {
      let t = part.text.replace(/[\u200b\ufeff]/g, '').replace(/\s+/g, ' ');
      if (!out.length || out[out.length - 1].text.endsWith(' ')) t = t.replace(/^ /, '');
      if (!t) continue;
      const last = out[out.length - 1];
      if (last && last.href === part.href) last.text += t; else out.push({ text: t, href: part.href });
    }
    if (out.length && !(out[out.length - 1].text = out[out.length - 1].text.replace(/ $/, ''))) out.pop();
    let left = WAITS_LINE_MAX;
    if (out.reduce((n, x) => n + x.text.length, 0) <= left) return out;
    const cut = [];
    left -= 1;
    for (const x of out) { if (left <= 0) break; cut.push({ text: x.text.slice(0, left), href: x.href }); left -= x.text.length; }
    cut.push({ text: '…', href: null });
    return cut;
  };
  const titleParts = (t) => [{ text: t.length > WAITS_LINE_MAX ? `${t.slice(0, WAITS_LINE_MAX - 1)}…` : t, href: null }];
  // Строки копии (первая — заголовок; у пункта-свёртки — только подпись) или [].
  const waitsRows = (nodes) => {
    const start = nodes.findIndex((n, i) => waitsHead(n) || waitsFold(nodes, i));
    if (start < 0) return [];
    const fold = waitsFold(nodes, start);
    const lines = [fold ? titleParts(fold.title) : partsOf(nodes[start], new Set())];
    const base = fold ? 1 : 0;
    let depth = base;
    // Тег (целый абзац или строка края) → false, когда раздел кончился.
    const step = (raw) => {
      if (raw.kind === 'open') {
        depth += 1;
        if (depth === base + 1 && raw.title != null) lines.push(titleParts(titleOf(raw.title)));
      } else if (raw.kind === 'summary') {
        if (depth === base + 1) lines.push(titleParts(titleOf(raw.title)));
      } else if (raw.kind === 'close') {
        depth = Math.max(0, depth - 1);
        if (depth < base) return false;
      }
      return true;
    };
    for (const n of nodes.slice(start + (fold?.skip ?? 1))) {
      if (lines.length >= WAITS_LINES) break;
      const raw = rawOf(n);
      if (!raw && !base && depth === 0 && (n.matches(HEADING) || n.querySelector(HEADING) || pseudoHead(n))) break;
      if (raw) { if (!step(raw)) break; continue; }
      const edges = waitsEdges(n);
      if (!edges.head.every(step)) break;
      if (depth === base) {
        for (const item of n.tagName === 'UL' || n.tagName === 'OL' ? n.querySelectorAll('li') : [n]) {
          const parts = partsOf(item, edges.hide);
          if (parts.length) lines.push(parts);
        }
      }
      if (!edges.tail.every(step)) break;
    }
    return lines.slice(0, WAITS_LINES).filter((l) => l.length);
  };
  const waitsPaint = (node, lines) => {
    const sign = JSON.stringify(lines);
    if (node.eoSign === sign) return;
    node.replaceChildren(...lines.map((parts, i) => {
      const row = document.createElement('div');
      if (!i) row.setAttribute(WAITS_HEAD, '');
      for (const x of parts) {
        if (!x.href) { row.append(x.text); continue; }
        const a = document.createElement('a');
        a.setAttribute('href', x.href);
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
        a.textContent = x.text;
        row.append(a);
      }
      return row;
    }));
    node.eoSign = sign;
  };
  // Узлы раздела — соседи после кнопки (без своих); пересчёт — сменился их состав или ответ ещё пишется. Копия — над
  // первым абзацем; раздела в спрятанном нет — копии нет.
  const sumPlace = (answer, first, whole, live, sums) => {
    const nodes = [];
    for (let n = whole.nextElementSibling; n; n = n.nextElementSibling) if (!own(n)) nodes.push(n);
    const sum = st.sums.get(answer) ?? { nodes: [], waits: [], node: null };
    if (live || nodes.length !== sum.nodes.length || nodes.some((n, i) => n !== sum.nodes[i])) { sum.nodes = nodes; sum.waits = waitsRows(nodes); }
    sums.set(answer, sum);
    if (!sum.waits.length || first.parentNode !== whole.parentNode) { sum.node?.remove(); return; }
    if (!sum.node) {
      sum.node = document.createElement('div');
      sum.node.setAttribute(WAITS, '');
      sum.node.setAttribute('role', 'button');
      sum.node.setAttribute('tabindex', '0');
      sum.node.setAttribute('aria-label', D.t('Ждёт тебя — показать весь ответ', 'Waiting: show the full answer'));
    }
    sum.node.eoAnswer = answer;
    waitsPaint(sum.node, sum.waits);
    if (first.previousElementSibling !== sum.node) place(sum.node, first.parentNode, first);
  };

  Object.defineProperties(D.folds, Object.getOwnPropertyDescriptors({
    barPlace, longRoot, wholeKey, makeWhole, sumPlace,
  }));
})();
