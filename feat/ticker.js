// feat/ticker.js — бегущие строки работы: под строкой «••• заголовок · 1 мин 51 с» маленькое окно в духе терминала,
// где одна за другой печатаются шаги хода (заголовки вызовов инструментов, смена заголовка работы).
//
// Разделы: — (своя зона).
// Стили: css/56-limits.css (.eo-tk*).
// Опоры: D.SEL (lenta: cwLine, cwRow — feat/clawd-work.js), D.KEYS, D.store, D.menu, D.onStart, D.step, D.signal.
// Почему так:
//   -.
//   - источник — только то, что claude.ai уже показывает: заголовок строки работы и строки инструментов в ленте
//     (TurnStatus[data-tool-anchor]); свернутые команды claude.ai в DOM не держит — их не выдумываем. Пока новых шагов
//     нет — тусклые служебные строки, чтобы окно жило.
//   - окно фиксированной высоты (4 строки), шире колонки не бывает; ход кончился — гаснет через 1,5 с.
//   - выключатель — правая кнопка по окну или по строке работы; ключ darhanio.ticker ('0' — выкл; нет ключа — вкл).
// Камни: разметку строки работы меняет claude.ai — селекторы общие с feat/clawd-work.js.
// Проверка: глазами — идущий ход с вызовами инструментов.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const KEY = 'darhanio.ticker';
  D.KEYS.add('temy', { [KEY]: { where: 'local' } });
  const LINE = '[data-testid="code-working-line"]';
  const BUSY = `${LINE} [data-cds="TurnStatus"]:is([data-state="busy"], [data-state="pending"]), [data-cds="TurnStatus"][data-tool-anchor][data-state="busy"]`;
  const TOOL = '[data-cds="TurnStatus"][data-tool-anchor]';
  const ROWS = 4, CPS = 3, TICK = 22;
  const FILL = ['tokens ▸ streaming', 'context ▸ sync', 'plan ▸ next step', 'tools ▸ ready', 'cache ▸ warm', 'diff ▸ scan', 'model ▸ thinking'];
  const on = () => D.store.get(KEY) !== '0';
  // Текст строки без служебного: подпись для читалок (.sr-only) и время («3 мин 33 с», «выполняется») убираем где угодно;
  // claude.ai дублирует заголовок (видимый и для подсказки) — «XX» → «X».
  const textOf = (el) => {
    if (!el) return '';
    const c = (el.querySelector('.cds-row-line') || el).cloneNode(true);
    c.querySelectorAll('.sr-only, [aria-hidden="true"], .eo-tk').forEach((x) => x.remove());
    return c.textContent;
  };
  const clean = (t) => {
    t = (t || '').replace(/\d+\s*(ч|мин|с|h|m|s)(?![\p{L}])\.?/giu, ' ').replace(/^\s*(Время работы|Elapsed|Working for)\s*:?\s*$/i, '').replace(/выполняется|running|›/gi, ' ').replace(/[\s·\u200b\ufffd]+/g, ' ').trim();
    const h = t.length / 2;
    if (Number.isInteger(h) && t.slice(0, h) === t.slice(h)) t = t.slice(0, h);
    return t.slice(0, 160);
  };
  let box = null, lines = [], queue = [], typing = '', typed = 0, timer = 0, idleAt = 0, offT = 0, fillI = 0;
  const seen = new Set();
  let lastTitle = '';
  function render() {
    if (!box) return;
    const all = typing ? [...lines, typing.slice(0, typed)] : lines;
    box.replaceChildren(...all.slice(-ROWS).map((t, i, a) => D.el('div', { class: 'eo-tk-l' + (i === a.length - 1 ? ' eo-tk-cur' : '') }, t)));
  }
  // Два окна разом: после ↻ расширения старая копия
  // скрипта жила во вкладке до её обновления и печатала своё окно. Копия выключена (signal) — окно убирает и молчит;
  // новая при создании снимает чужие окна.
  signal.addEventListener('abort', () => { clearInterval(timer); timer = 0; box?.remove(); box = null; });
  function tick() {
    if (!box || signal.aborted) { clearInterval(timer); timer = 0; return; }
    if (!typing) {
      if (!queue.length) {
        if (performance.now() - idleAt > 1400) { queue.push(`· ${FILL[fillI++ % FILL.length]} ${Math.random().toString(16).slice(2, 8)}`); }
        else return;
      }
      typing = queue.shift();
      typed = 0;
    }
    // Догон: каждая строка
    // в очереди прибавляет скорость; больше 6 ждущих — печатаем строку разом.
    typed = queue.length > 6 ? typing.length : Math.min(typing.length, typed + CPS * (1 + queue.length));
    if (typed >= typing.length) { lines.push(typing); lines = lines.slice(-ROWS); typing = ''; idleAt = performance.now(); }
    render();
  }
  const push = (t) => { if (t && !seen.has(t)) { seen.add(t); queue.push(t); queue = queue.slice(-20); idleAt = performance.now(); } };
  function sync() {
    if (signal.aborted) return;
    const line = document.querySelector(LINE);
    // Ход идёт, пока строка работы не «done».
    const ls = line?.querySelector('[data-cds="TurnStatus"]')?.getAttribute('data-state');
    const busy = on() && line && ((ls && ls !== 'done') || document.querySelector(BUSY));
    if (!busy) {
      if (box && !offT) offT = setTimeout(() => { box?.remove(); box = null; lines = []; queue = []; typing = ''; seen.clear(); lastTitle = ''; offT = 0; }, 1500);
      return;
    }
    clearTimeout(offT);
    offT = 0;
    if (!box) {
      document.querySelectorAll('.eo-tk').forEach((x) => x.remove());
      box = D.el('div', { class: 'eo-tk', 'aria-hidden': 'true' });
      const tools = [...document.querySelectorAll(TOOL)];
      tools.forEach((r) => seen.add('$ ' + clean(textOf(r)))); // прежние ходы — не печатаем
      tools.slice(-2).forEach((r) => { const t = '$ ' + clean(textOf(r)); seen.delete(t); push(t); });
      idleAt = performance.now();
    }
    // Вплотную под строкой: внутри строки работы
    // сразу за её первой строкой; у строки ниже ещё пустое место под другие ряды claude.ai.
    // Пока идёт вызов инструмента, claude.ai прячет строку работы (invisible — и окно в ней) и ставит человечка в строку
    // инструмента в ленте: окно — за ним.
    const host = line.matches('[data-quiet], [aria-hidden="true"]') || getComputedStyle(line).visibility === 'hidden'
      ? [...document.querySelectorAll(`${TOOL}[data-state="busy"]`)].pop() || line : line;
    const row = host.querySelector('.cds-row-line');
    if (row ? box.previousElementSibling !== row : box.previousElementSibling !== host) (row || host).after(box);
    const title = clean(textOf(line));
    if (title && !/[:：]$/.test(title) && title !== lastTitle) { lastTitle = title; push('› ' + title); }
    for (const r of document.querySelectorAll(TOOL)) { const t = clean(textOf(r)); if (t && !/[:：]$/.test(t)) push('$ ' + t); }
    if (!timer) timer = setInterval(tick, TICK);
  }
  addEventListener('contextmenu', (e) => {
    const t = e.target;
    if (!(t instanceof Element) || !(t.closest('.eo-tk') || t.closest(LINE))) return;
    e.preventDefault();
    const was = on();
    D.menu.open({ id: 'ticker', at: { x: e.clientX, y: e.clientY }, anchor: t.closest('.eo-tk') || t.closest(LINE), items: [
      { id: 'tk', label: D.t('Бегущие строки работы', 'Live work lines'), check: () => was,
        run: () => { D.store.set(KEY, was ? '0' : null); if (was) { box?.remove(); box = null; } sync(); } },
    ] });
  }, { capture: true, signal });
  D.onStart(() => D.step('ticker', sync, { after: 'clawdWork' }));
})();
