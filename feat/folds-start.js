// feat/folds-start.js — свёртки: запуск — наблюдатель мутаций, нажатия и клавиши (Enter, пробел, ⌥, Esc), первая разметка и выключение старой копии.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.on, folds.js (D.folds.ac, D.folds.signal, D.folds.st +16),
//   feat/folds-feed.js (D.folds.scrollerOf, D.folds.dotRO, D.folds.dotPaint +12),
//   feat/folds-paint.js (D.folds.paint, D.folds.safePaint, D.folds.ro +3),
//   feat/folds-ans.js (D.folds.ansWordAt, D.folds.ansHotSet, D.folds.ansOf +1).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - всё, что folds.js делал при загрузке после определений, — одним файлом и в прежнем порядке: наблюдатель mo,
//     слушатели (ответы щелчком раньше голов свёрток — stopImmediatePropagation), Esc на document, уборка сирот
//     прошлой копии, четыре первых прохода, слушатель darhanio:folds-stop. Последний файл свёрток в манифесте.
//   - что открыть по щелчку и Esc — toggle, toggleAll, sumStep, openUnder здесь же: это поведение нажатий.
//   - распил-2 (10.12): перенос строк 1396–1612 прежнего folds.js; одна правка — стоп обнуляет
//     D.folds.waveRows / waveIdx (были let той же обёртки).
//   - связь частей — D.folds (место создаёт folds.js): в начале файла «const {…} = D.folds; // <файл>» по файлам-
//     источникам, в конце — Object.defineProperties(D.folds, …). По этим строкам генератор (tools/karta-papok.js)
//     и пишет «Опоры» и «Зовут» выше.
// Камни:
//   - Esc — на document в фазе захвата: после слушателей захвата на window (меню, плеер гасят своё Esc там), до
//     claude.ai (Esc на странице — «остановить ответ»); открыто меню или окно — Esc его, свёртка не закрывается.
//   - свои слушатели — с signal копии (D.folds.signal, не D.signal): стоп свёрток свой, по darhanio:folds-stop.
//   - колбэк наблюдателя — микрозадача до кадра: разметка встаёт раньше, чем тег мелькнёт сырым.
// Проверка: tools/test/zones/lenta/svertki.js (нажатие, клавиши), снимки зон lenta и zakladki.
(() => {
  const D = globalThis.Darhanio;
  const { // folds.js
    ac, signal, st, HEAD, ATTRS, EMPTY, ALL, ALL_END, WHOLE, WAITS, ANS, ANS_ITEM, ANS_OPT, NOT_ANSWER, DOT, WAVE,
    WAVE_RAW, save, remember,
  } = D.folds;
  const { ansWordAt, ansHotSet, ansOf, ansDo } = D.folds; // feat/folds-ans.js
  const { // feat/folds-feed.js
    scrollerOf, dotRO, dotPaint, dotNeeds, safeDots, wavePaint, waveNeeds, safeWaves, NOWRAP, nowrap, tablePaint,
    tableNeeds, safeTables,
  } = D.folds;
  const { paint, safePaint, ro, watching, watchNew, needs } = D.folds; // feat/folds-paint.js

  // Колбэк наблюдателя — микрозадача до отрисовки кадра: разметка встаёт раньше, чем тег мелькнёт сырым.
  const mo = new MutationObserver((records) => {
    try { watchNew(records); } catch (e) { console.warn('Darhanio folds (ответ):', e); }
    try { if (needs(records)) paint(); } catch (e) { console.warn('Darhanio folds:', e); }
    try { if (dotNeeds(records)) dotPaint(); } catch (e) { console.warn('Darhanio folds (·):', e); }
    try { const only = waveNeeds(records); if (only) wavePaint(only === true ? null : only); } catch (e) { console.warn('Darhanio folds (〰):', e); }
    try { if (tableNeeds(records)) tablePaint(); } catch (e) { console.warn('Darhanio folds (таблицы):', e); }
  });
  mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-is-streaming', 'data-perf-row-streaming'] });

  // Открыть / закрыть (all — все свёртки того же ответа в то же состояние).
  const toggle = (head, all = false) => {
    const w = head?.eoWhole;
    if (w) { remember(w, head.getAttribute(WHOLE) !== 'closed'); save(); safePaint(); return; } // свёрнут ↔ весь
    const f = head?.eoFold;
    if (!f) return;
    const next = head.getAttribute(HEAD) !== 'open';
    const list = all ? [...st.heads.values()].map((h) => h.eoFold).filter((o) => o?.answer === f.answer) : [f];
    for (const o of list) remember(o, next);
    save();
    safePaint();
  };
  const headOf = (t) => {
    const h = t?.closest?.(`[${HEAD}]`);
    if (h?.eoWhole) return st.wholes.get(h.eoWhole.answer) === h ? h : null;
    return h && !h.hasAttribute(EMPTY) && st.heads.get(h.eoFold?.open) === h ? h : null;
  };
  // Копия «Ждёт тебя» → её ответ; shut — свернуть обратно (Esc) или развернуть весь; focus — на кнопку ответа.
  const sumOf = (t) => {
    const n = t?.closest?.(`[${WAITS}]`);
    return n && st.sums.get(n.eoAnswer)?.node === n ? n.eoAnswer : null;
  };
  const sumStep = (answer, shut, focus) => {
    const whole = st.wholes.get(answer);
    if (!whole) return;
    remember(whole.eoWhole, shut);
    save();
    safePaint();
    if (focus && whole.isConnected) whole.focus();
  };
  // «Развернуть / Свернуть»: все свёртки ответа. Нажата нижняя — она остаётся под курсором (что над ней выросло или
  // сжалось, ленту сдвигает).
  const toggleAll = (button) => {
    if (button.getAttribute('aria-disabled') === 'true') return; // погасшая: всё уже так — не писать и не перерисовывать
    const bar = button.closest(`[${ALL}="bar"]`);
    const answer = bar?.eoAnswer;
    if (!answer || (st.bars.get(answer) !== bar && st.ends.get(answer) !== bar)) return;
    const open = button.getAttribute(ALL) === 'open';
    const top = bar.hasAttribute(ALL_END) ? bar.getBoundingClientRect().top : null;
    for (const h of st.heads.values()) if (h.eoFold?.answer === answer) remember(h.eoFold, open);
    if (open && st.wholes.has(answer)) remember(st.wholes.get(answer).eoWhole, false); // «Развернуть» — и сам ответ
    save();
    safePaint();
    const now = top == null ? null : st.ends.get(answer);
    const feed = now ? scrollerOf(now) : null;
    const delta = feed ? Math.round(now.getBoundingClientRect().top - top) : 0;
    if (Math.abs(delta) > 1) feed.scrollTop += delta;
  };
  const allOf = (t) => t?.closest?.(`[${ALL}="open"],[${ALL}="close"]`) ?? null;
  // Esc — ближайшая (самая внутренняя) открытая свёртка, в чьём заголовке или теле фокус.
  const openUnder = (node) => {
    let best = null;
    for (const h of st.heads.values()) {
      if (h.getAttribute(HEAD) !== 'open' || h.hasAttribute(EMPTY)) continue; // пустая не закрывается
      if (h === node || h.eoFold.body.some((b) => b.contains(node))) {
        if (!best || best.eoFold.body.some((b) => b.contains(h))) best = h;
      }
    }
    return best;
  };
  // Ответы щелчком: раньше щелчка по голове свёртки (кнопки — внутри неё). Протяжка-выделение и ссылка — мимо.
  addEventListener('click', (e) => {
    const w = st.ansWords.length && !e.target?.closest?.('a[href]') ? ansWordAt(e.clientX, e.clientY, e.target) : null;
    if (w && !String(getSelection()?.toString() ?? '')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.detail > 1) return;
      ansDo({ el: w.item, num: w.num, line: `${w.num}. ${w.word}` });
      return;
    }
    const a = ansOf(e.target);
    if (!a || (a.el.hasAttribute(ANS_OPT) && String(getSelection()?.toString() ?? ''))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.detail > 1) return;
    ansDo(a);
  }, { capture: true, signal });
  addEventListener('mousemove', (e) => {
    if (st.ansWords.length || st.ansHot) ansHotSet(st.ansWords.length ? ansWordAt(e.clientX, e.clientY, e.target) : null);
  }, { passive: true, signal });
  addEventListener('keydown', (e) => {
    if ((e.key !== 'Enter' && e.key !== ' ') || e.target !== e.target?.closest?.(`[${ANS}],[${ANS_OPT}]`)) return;
    const a = ansOf(e.target);
    if (!a) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    ansDo(a);
  }, { capture: true, signal });
  addEventListener('click', (e) => {
    const all = allOf(e.target);
    if (all) {
      e.preventDefault();
      e.stopPropagation();
      if (e.detail > 1) return;
      toggleAll(all);
      return;
    }
    const sum = sumOf(e.target);
    if (sum) {
      // Ссылка — открывается сама; выделяли протяжкой — не нажатие.
      if (e.target.closest('a[href]') || String(getSelection()?.toString() ?? '')) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.detail > 1) return;
      sumStep(sum, false, false);
      return;
    }
    const head = headOf(e.target);
    if (!head) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.detail > 1) return; // двойной щелчок не переключает дважды
    toggle(head, e.altKey);
  }, { capture: true, signal });
  addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const all = allOf(e.target);
      if (all) {
        e.preventDefault();
        e.stopPropagation();
        toggleAll(all);
        all.isConnected && all.focus();
        return;
      }
      const sum = sumOf(e.target);
      if (sum) {
        if (e.target.closest('a[href]')) return;
        e.preventDefault();
        e.stopPropagation();
        sumStep(sum, false, true);
        return;
      }
      const head = headOf(e.target);
      if (!head) return;
      e.preventDefault();
      e.stopPropagation();
      toggle(head, e.altKey);
      head.isConnected && head.focus();
    }
  }, { capture: true, signal });
  // Esc — на document в фазе захвата: после всех слушателей захвата на window (плеер, подсказка, меню тем, рисунок
  // content.js гасят своё Esc там — до свёртки оно не доходит), но до claude.ai (React на корне, меню и окна — на
  // document позже нас, Esc на странице — «остановить ответ»). Открыто меню или окно — Esc его, свёртка под фокусом не
  // закрывается сама. Закрыли свёртку — Esc дальше не идёт.
  const OVERLAY = '[role="menu"][data-open],[role="listbox"][data-open],[role="dialog"][data-open],[role="dialog"][aria-modal="true"]';
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    if ([...document.querySelectorAll(OVERLAY)].some((d) => d.getClientRects().length)) return;
    const focus = document.activeElement ?? e.target;
    if (!focus || focus === document.body || focus.closest?.(NOT_ANSWER)) return;
    // Копия «Ждёт тебя» — ответ остаётся свёрнутым, фокус на его кнопку.
    const sum = focus.closest?.('a[href]') ? null : sumOf(focus);
    if (sum) {
      e.preventDefault();
      e.stopPropagation();
      sumStep(sum, true, true);
      return;
    }
    // Открытая свёртка под фокусом, иначе раскрытая кнопка «Свернуть ответ» в фокусе — свернуть ответ.
    const whole = headOf(focus);
    const head = openUnder(focus) ?? (whole?.getAttribute(WHOLE) === 'open' ? whole : null);
    if (!head) return;
    e.preventDefault();
    e.stopPropagation();
    toggle(head);
    head.isConnected && head.focus();
  }, { capture: true, signal });

  // Сироты прошлой копии — до первой разметки.
  for (const n of document.querySelectorAll(`[${HEAD}],[${WAVE}],[${WAITS}]`)) n.remove(); // [HEAD] — и кнопки «Свернуть ответ»
  for (const n of document.querySelectorAll(`[${ALL}="bar"]`)) n.remove();
  for (const n of document.querySelectorAll(`[${ANS}=""]`)) n.remove();
  for (const n of document.querySelectorAll(`[${ANS_OPT}]`)) { n.removeAttribute(ANS_OPT); n.removeAttribute('tabindex'); }
  for (const n of document.querySelectorAll(`[${ANS_ITEM}]`)) n.removeAttribute(ANS_ITEM);
  for (const n of document.querySelectorAll(`[${NOWRAP}]`)) n.removeAttribute(NOWRAP);
  for (const a of [...ATTRS, DOT, WAVE_RAW]) for (const n of document.querySelectorAll(`[${a}]`)) n.removeAttribute(a);
  safePaint();
  safeDots();
  safeWaves();
  safeTables();
  // Подписи свёрток — наши слова в строках ленты («▸ Развернуть ответ», «Свернуть» над ответом) в data-eo-fold-label:
  // общий перевод (kit/text.js) их не трогает — смена языка claude.ai перерисовывает их сразу (r21-yazyk2).
  ac.signal.addEventListener('abort', D.on('lang', safePaint));

  document.addEventListener('darhanio:folds-stop', () => {
    ac.abort();
    mo.disconnect();
    ro.disconnect();
    dotRO.disconnect();
    for (const h of st.heads.values()) h.remove();
    for (const n of [...st.wholes.values(), ...[...st.sums.values()].map((x) => x.node)]) n?.remove();
    st.wholes.clear(); st.sums.clear(); watching.clear();
    for (const n of st.marked) for (const a of ATTRS) n.removeAttribute(a);
    for (const [n, value] of st.blank) if (n.nodeValue === '') n.nodeValue = value;
    for (const n of st.dots.keys()) n.removeAttribute(DOT);
    for (const n of st.waves.values()) n.remove();
    for (const n of st.waveRaw) n.removeAttribute(WAVE_RAW);
    for (const b of [...st.bars.values(), ...st.ends.values()]) b.remove();
    st.bars.clear(); st.ends.clear();
    for (const [at, wrap] of st.ans) { wrap.remove(); at.removeAttribute(ANS_ITEM); }
    for (const li of st.ansOpt) { li.removeAttribute(ANS_OPT); li.removeAttribute('tabindex'); }
    st.ans.clear(); st.ansOpt.clear();
    ansHotSet(null); st.ansWords = [];
    globalThis.CSS?.highlights?.delete('eo-ans');
    for (const n of nowrap.marked) n.removeAttribute(NOWRAP);
    nowrap.marked.clear();
    st.heads.clear(); st.marked.clear(); st.blank.clear(); st.dots.clear(); st.waves.clear(); st.waveRaw.clear(); st.waveWant.clear();
    D.folds.waveRows = null; D.folds.waveIdx = new Map(); // список строк линий — не держать до 4000 рядов старой копии
    document.getElementById('darhanio-folds-css')?.remove();
  }, { once: true });
})();
