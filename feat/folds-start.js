// feat/folds-start.js — свёртки: запуск — наблюдатель мутаций, нажатия и клавиши (Enter, пробел, ⌥, Esc), первая разметка и выключение старой копии.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.on, feat/folds-feed.js (D.folds.scrollerOf, D.folds.dotRO, D.folds.dotPaint +19),
//   folds.js (D.folds.ac, D.folds.signal, D.folds.st +17),
//   feat/folds-ans.js (D.folds.ansWordAt, D.folds.ansHotSet, D.folds.ansOf +1),
//   feat/folds-paint.js (D.folds.paint, D.folds.safePaint, D.folds.needs).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// Пишет в чужое: D.folds.waveIdx, D.folds.waveRows.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - всё, что folds.js делал при загрузке после определений, — одним файлом и в прежнем порядке: наблюдатель mo,
//     слушатели (ответы щелчком раньше голов свёрток — stopImmediatePropagation), Esc на document, уборка сирот
//     прошлой копии, четыре первых прохода, слушатель darhanio:folds-stop. Последний файл свёрток в манифесте.
//   - что открыть по щелчку и Esc — toggle, toggleAll, openUnder здесь же: это поведение нажатий.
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
    ac, signal, st, HEAD, ATTRS, BODY, deep, EMPTY, ALL, ALL_END, WAITS, ANS, ANS_ITEM, ANS_OPT, NOT_ANSWER, DOT, WAVE,
    WAVE_RAW, save, remember,
  } = D.folds;
  const { ansWordAt, ansHotSet, ansOf, ansDo } = D.folds; // feat/folds-ans.js
  const { // feat/folds-feed.js
    scrollerOf, dotRO, dotPaint, dotNeeds, safeDots, wavePaint, waveNeeds, safeWaves, NOWRAP, nowrap, tablePaint,
    tableNeeds, safeTables, newPaint, newNeeds, newWatch, newClear, NEW_ATTR, agoWake, agoStop,
  } = D.folds;
  const { paint, safePaint, needs } = D.folds; // feat/folds-paint.js

  // Колбэк наблюдателя — микрозадача до отрисовки кадра: разметка встаёт раньше, чем тег мелькнёт сырым.
  // Лента может переиспользовать ряд, сменив только id.
  // За этой сменой следят только свёртки, остальные проходы получают прежний набор записей.
  const turnAttrs = ['data-turn-key', 'data-epitaxy-entry'];
  // круг 2: видимость промежутка между родной чертой «Новые» и нашей линией (feat/folds-feed.js newNeeds) —
  // наблюдатель слушает hidden, style и class, только пока такие черты есть (newWatch), и только для newNeeds: другие
  // проходы этих записей не видят (у waveNeeds любая запись атрибута — весь проход).
  const visAttrs = ['hidden', 'style', 'class'];
  let moVis = false;
  const moOpts = () => ({ childList: true, subtree: true, characterData: true, attributes: true,
    attributeFilter: ['data-is-streaming', 'data-perf-row-streaming', ...turnAttrs, ...(moVis ? visAttrs : [])] });
  const moSync = () => { if (newWatch() !== moVis) { moVis = !moVis; mo.observe(document.documentElement, moOpts()); } };
  const mo = new MutationObserver((records) => {
    let vis = [];
    if (moVis) { vis = records.filter((r) => visAttrs.includes(r.attributeName)); if (vis.length) records = records.filter((r) => !visAttrs.includes(r.attributeName)); }
    const turnChanged = records.some((r) => turnAttrs.includes(r.attributeName));
    if (turnChanged) records = records.filter((r) => !turnAttrs.includes(r.attributeName));
    if (records.length || turnChanged) {
      try { if ((turnChanged && st.heads.size) || needs(records)) paint(); } catch (e) { console.warn('Darhanio folds:', e); }
    }
    if (records.length) {
      try { if (dotNeeds(records)) dotPaint(); } catch (e) { console.warn('Darhanio folds (·):', e); }
      try { const only = waveNeeds(records); if (only) wavePaint(only === true ? null : only); } catch (e) { console.warn('Darhanio folds (〰):', e); }
    }
    try { if (newNeeds(records) || (vis.length && newNeeds(vis))) newPaint(); moSync(); } catch (e) { console.warn('Darhanio folds (Новые):', e); }
    if (records.length) try { if (tableNeeds(records)) tablePaint(); } catch (e) { console.warn('Darhanio folds (таблицы):', e); }
  });
  mo.observe(document.documentElement, moOpts());

  // Открыть / закрыть (all — все свёртки того же ответа в то же состояние).
  const toggle = (head, all = false) => {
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
    return h && !h.hasAttribute(EMPTY) && st.heads.get(h.eoFold?.open) === h ? h : null;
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
    const head = openUnder(focus);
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
  // NEW_ATTR — Ступень прошлой копии (folds.js DEEP) — у её голов (сняты выше) и узлов тела: снимаем с BODY.
  for (const a of [...ATTRS, DOT, WAVE_RAW, NEW_ATTR]) for (const n of document.querySelectorAll(`[${a}]`)) { n.removeAttribute(a); if (a === BODY) deep(n, null); }
  safePaint();
  safeDots();
  safeWaves();
  moSync(); // родные черты «Новые» уже есть — слушать и видимость промежутка
  safeTables();
  // Подписи свёрток — наши слова в строках ленты («▸ Развернуть ответ», «Свернуть» над ответом) в data-eo-fold-label:
  // общий перевод (kit/text.js) их не трогает — смена языка claude.ai перерисовывает их сразу (r21-yazyk2).
  ac.signal.addEventListener('abort', D.on('lang', safePaint));
  // «N минут назад» на линиях — вкладка скрыта, таймер стоит; вернулась — подписи сразу свежие.
  document.addEventListener('visibilitychange', agoWake, { signal });

  document.addEventListener('darhanio:folds-stop', () => {
    ac.abort();
    mo.disconnect();
    dotRO.disconnect();
    for (const h of st.heads.values()) h.remove();
    for (const n of st.marked) { for (const a of ATTRS) n.removeAttribute(a); deep(n, null); }
    for (const [n, value] of st.blank) if (n.nodeValue === '') n.nodeValue = value;
    for (const n of st.dots.keys()) n.removeAttribute(DOT);
    agoStop(); // таймер подписей «N минут назад»
    for (const n of st.waves.values()) n.remove();
    for (const n of st.waveRaw) n.removeAttribute(WAVE_RAW);
    newClear(); // родная черта «Новые» снова видна (метки — только у пар st.newLines, newPaint)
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
