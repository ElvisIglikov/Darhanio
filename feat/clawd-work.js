// feat/clawd-work.js — Clawd с ноутбуком на месте знаков работы: достаёт, печатает, убирает и машет.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL, D.feedN, D.onStart, D.outN, D.signal, D.step, feat/limits-sys.js (D.limits.clawdWork),
//   feat/limits-days.js (D.limits.mascotCalm).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - знак работы claude.ai — оранжевые точки [data-cds="WorkingMark"] в слоте [data-cds-row-mark] строки TurnStatus.
//     Он один на все случаи и стоит в двух местах: в строке работы внизу ленты ([data-testid="code-working-line"]:
//     «••• заголовок · 2 мин 3 с», «Размышление», ожидание ответа — data-state busy / pending) и в строке инструмента
//     в ленте (TurnStatus[data-tool-anchor], busy: «Выполнение команд 26 с», «Выполнение подагента»). Ещё работа —
//     строка «N субагент работает, N фоновая задача выполняется» (кнопка .epitaxy-status-control, ход уже done, знака
//     нет). Clawd — на месте каждого знака и в строке фоновых задач.
//   - работа — одна на всю ленту. На время вызова инструмента claude.ai прячет строку работы (data-quiet,
//     aria-hidden, invisible; ход при этом busy) и ставит точки в строку инструмента: это та же работа, не конец.
//     Пока она идёт хоть где-то — Clawd печатает: знак перешёл в другую строку — там Clawd печатает сразу (ноутбук
//     уже достал), в прежней исчезает без взмаха. Убирает ноутбук и машет один раз — когда работа кончилась везде;
//     машет в строке работы (строка инструмента после конца остаётся в ленте без места под знак). Спрятана строка
//     работы, а знака в ленте нет — печатает на её месте.
//   - старт работы — достаёт ноутбук, пока идёт — печатает по кругу, ждёт разрешения (blocked) — убирает ноутбук и
//     смотрит, конец — убирает и машет рукой, потом уходит: в покое внизу ленты не стоит.
//   - рисунок, его размер и роли кадров (достаёт, печатает, убирает, машет) — только из feat/clawd-art.js (через
//     D.limits.clawdWork): тот же Clawd, что в шапке окошка лимитов; здесь ни номеров кадров, ни размеров. Рисунка
//     нет (пакет магазина) — модуль ничего не делает, знаки работы остаются родными.
//   - место — в колонке ленты слева от текста: в слоте оранжевых точек (слот шириной с Clawd, точки прячем), у строки
//     фоновых задач — в отступе перед текстом (CSS); в поле слева не выходит — отступы колонки те же. Нажатия
//     проходят насквозь.
//   - строку React убирает целиком, когда работа кончилась, — взмах доигрывает копия в её прежнем родителе.
//   - стили .eo-cwk* — в css/56-limits.css рядом с .eo-clawd шапки окошка (генератор связей их здесь не видит);
//     класс не .eo-cw: тот у окошка контекста (feat/context.js).
// Камни:
//   - строка бывает «тихой» (data-quiet, aria-hidden): ход done — покой; ход busy — идёт вызов инструмента.
//   - «уменьшить движение» (D.limits.mascotCalm) — без переходов: печатает одним кадром, конец — сразу уходит.
//   - кадр анимации (12 в секунду) страницу не меряет и строки по всей странице не ищет (раз в полсекунды): замер
//     в каждом кадре вешал вкладку. Место в строке инструмента меряется один раз, при постановке.
// Проверка: живой claude.ai — сессия с идущим ответом, вызовами инструментов и фоновой задачей (кадры —
//   plans/shots/r15-chelovechek/).
(() => {
  const D = globalThis.Darhanio;
  const { SEL, signal } = D;
  // Рисунок, размер и роли кадров — feat/clawd-art.js (через feat/limits-sys.js). Рисунка нет (пакет магазина) —
  // ничего не подменяем: знаки работы claude.ai остаются родными.
  const ART = D.limits.clawdWork;
  if (!ART) return;
  D.SEL.add('lenta', {
    cwLine: '[data-testid="code-working-line"]', // строка работы внизу ленты
    cwStatus: '[data-cds="TurnStatus"]', // её состояние: data-state busy / pending / blocked / done; и строка инструмента в ленте
    cwTasks: '.epitaxy-status-control', // «N субагент работает, N фоновая задача…»
    cwRow: '.cds-row-line', // первая строка: знак работы и текст
    cwMark: '[data-cds-row-mark]', // место знака работы (оранжевые точки)
    cwDots: '[data-cds="WorkingMark"]', // сам знак работы — оранжевые точки
    cwHidden: '.sr-only', // текст для читалок — не место начала текста
  });
  const PLAY = {
    in: [ART.in, 'type'],
    back: [ART.back, 'type'],
    put: [ART.out, 'look'],
    out: [ART.out, 'wave'],
    wave: [ART.wave, 'off'],
  };
  const SEEK = 6; // строки по всей странице из кадров анимации ищем раз в столько кадров
  const calm = () => D.limits.mascotCalm();
  const NS = 'http://www.w3.org/2000/svg';
  function paths(g, f) {
    g.replaceChildren(...ART.parts(f).map(([c, d]) => {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('fill', c);
      p.setAttribute('d', d);
      return p;
    }));
  }
  const made = (f) => {
    const el = document.createElement('span');
    el.className = 'eo-cwk';
    el.setAttribute('aria-hidden', 'true');
    el.style.width = `${ART.w}px`;
    el.style.height = `${ART.h}px`;
    const svg = document.createElementNS(NS, 'svg');
    for (const [k, v] of Object.entries({ viewBox: `0 0 ${ART.w} ${ART.h}`, width: ART.w, height: ART.h, 'shape-rendering': 'crispEdges' })) svg.setAttribute(k, v);
    const g = document.createElementNS(NS, 'g');
    svg.append(g);
    el.append(svg);
    paths(g, f);
    el.dataset.f = String(f);
    return el;
  };
  const lines = new Map(); // строка → { el, phase, list, at, ups }; ghosts — взмахи после строки, { host }
  let timer = 0;
  const isLine = (host) => host.matches(SEL.cwLine);
  // Метка строки с Clawd: класс (строка работы и строка инструмента — разные правила CSS) и ширина рисунка для
  // стилей (слот под Clawd, отступ строки фоновых задач) — из данных, не числом в CSS.
  const clsOf = (host) => (isLine(host) ? 'eo-cwk-line' : 'eo-cwk-row');
  function dress(host, on) {
    host.classList.toggle(clsOf(host), on);
    if (on) host.style.setProperty('--eo-cwk-w', `${ART.w}px`);
    else host.style.removeProperty('--eo-cwk-w');
  }
  const statusOf = (line) => line.querySelector(SEL.cwStatus);
  // Работа строки. Строка работы: ход идёт (busy/pending, data-turn-working) или в ней «N субагент работает, N фоновая
  // задача…» (кнопка фоновых задач) — 'work'; ждёт разрешения (blocked) — 'wait': не печатает, смотрит; спрятана на
  // время вызова инструмента, а ход идёт — 'hid-work' / 'hid-wait': работа есть, знак — в строке инструмента.
  // Строка инструмента в ленте: работа, пока в её первой строке стоят точки.
  function workOf(line) {
    if (!line.isConnected) return '';
    if (!isLine(line)) {
      if (!line.querySelector(`:scope > ${SEL.cwRow} ${SEL.cwDots}`)) return '';
      return line.getAttribute('data-state') === 'blocked' ? 'wait' : 'work';
    }
    const st = statusOf(line)?.getAttribute('data-state') || '';
    const turn = line.getAttribute('data-turn-working') === 'true' || /^(busy|pending|blocked)$/.test(st);
    const w = st === 'blocked' ? 'wait' : turn ? 'work' : '';
    if (line.hasAttribute('data-quiet') || line.getAttribute('aria-hidden') === 'true') return w && `hid-${w}`;
    return w || (line.querySelector(SEL.cwTasks) ? 'work' : '');
  }
  function draw(s, f) {
    if (s.el.dataset.f === String(f)) return;
    s.el.dataset.f = String(f);
    paths(s.el.firstChild.firstChild, f);
  }
  // Правый край Clawd — у правого края родного знака работы (оранжевые точки, data-cds-row-mark; сам знак прячем CSS),
  // без знака — за 8 px до начала текста; середина тела (ряд ART.mid) — по середине первой строки.
  function textRect(row) {
    const w = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.textContent.trim() || n.parentElement.closest(`${SEL.cwHidden}, .eo-cwk`)) continue;
      const rg = document.createRange();
      rg.selectNodeContents(n);
      const r = rg.getBoundingClientRect();
      if (r.width) return r;
    }
    return null;
  }
  function place(s, line) {
    const host = s.el.parentElement;
    if (!host) return;
    const row = line.querySelector(SEL.cwRow) || line;
    const mark = row.querySelector(SEL.cwMark)?.getBoundingClientRect();
    const ref = mark?.width ? mark : textRect(row);
    if (!ref) return;
    const hr = host.getBoundingClientRect();
    const right = mark?.width ? mark.right : ref.left - 8;
    const y = ref.top + ref.height / 2 - ART.mid;
    // Сначала все замеры, потом запись (и только перемена): запись между замерами — лишняя раскладка всей страницы.
    // Место в родителях строки работы (до трёх вверх) — для взмаха, когда React уберёт строку, а то и её обёртку;
    // строке инструмента оно не нужно: в ней Clawd не машет.
    s.ups = [];
    for (let p = line.parentElement, i = 0; isLine(line) && p && i < 3 && p !== document.body; p = p.parentElement, i++) {
      const pr = p.getBoundingClientRect();
      s.ups.push([p, Math.round(right - pr.left - ART.w), Math.round(y - pr.top)]);
    }
    const left = `${Math.round(right - hr.left - ART.w)}px`;
    const top = `${Math.round(y - hr.top)}px`;
    if (s.el.style.left !== left) s.el.style.left = left;
    if (s.el.style.top !== top) s.el.style.top = top;
    s.moved = false;
  }
  function go(s, phase) {
    s.phase = phase;
    s.at = 0;
    const play = PLAY[phase];
    if (phase === 'off') { s.el.remove(); return; }
    if (play && calm()) { go(s, play[1] === 'wave' ? 'off' : play[1]); return; }
    s.list = play ? play[0] : null;
    draw(s, play ? play[0][0] : phase === 'type' ? (calm() ? ART.still : ART.type[0]) : ART.look);
  }
  // Строка пропала (React убрал её на конце хода) — доиграть «убрал и помахал» копией в прежнем родителе.
  function orphan(s) {
    const up = s.ups?.find(([p]) => p.isConnected);
    if (!up || calm() || s.phase === 'off') { s.el.remove(); return null; }
    const [host, x, y] = up;
    s.host = host;
    host.classList.add('eo-cwk-host');
    host.append(s.el);
    s.el.style.left = `${x}px`;
    s.el.style.top = `${y}px`;
    s.prev = { phase: s.phase, list: s.list, at: s.at, pass };
    if (!['out', 'wave'].includes(s.phase)) go(s, s.phase === 'look' || s.phase === 'put' ? 'wave' : 'out');
    return s;
  }
  let ghosts = [];
  let pass = 0;
  let seek = 0, seekAt = ''; // seekAt — feedN|outN последнего поиска строк
  let live = false; // на прошлом проходе работа шла: новый знак — продолжение той же работы
  // Строку пересоздал React (или она вернулась, пока Clawd машет) — тот же Clawd переходит в новую, без второго рядом;
  // пересоздана в том же проходе — продолжает, что делал.
  function adopt(s, line) {
    const g = ghosts.shift();
    if (!g) return false;
    const host = g.el.parentElement;
    line.append(g.el);
    s.moved = true;
    if (host && !host.querySelector(':scope > .eo-cwk')) host.classList.remove('eo-cwk-host');
    Object.assign(s, { el: g.el, phase: g.phase, list: g.list, at: g.at });
    if (g.prev?.pass === pass) Object.assign(s, { phase: g.prev.phase, list: g.prev.list, at: g.prev.at });
    return true;
  }
  function fresh(s, line, phase) {
    s.el = made(ART.look);
    s.moved = true;
    line.append(s.el);
    go(s, phase);
  }
  /* anim — проход из кадра анимации (12 в секунду): только сверка работы по атрибутам, без замеров — место Clawd
     ставят проходы общего цикла (лента поменялась, окно другого размера) и перенос в новую строку. Замер в каждом
     кадре — раскладка всей страницы 12 раз в секунду, пока идёт фоновая задача. */
  function sync(anim) {
    if (signal.aborted) return;
    anim = anim === true;
    pass++;
    // круг 2: строки ищем по документу, только если что-то на странице поменялось (D.feedN — в строках ленты,
    // D.outN — вне их): иначе кадр набора на lenta-4000 дважды обходил всю ленту впустую.
    const seekNow = `${D.feedN}|${D.outN}`;
    if ((!anim || ++seek % SEEK === 0) && seekNow !== seekAt) {
      seekAt = seekNow;
      for (const line of document.querySelectorAll(SEL.cwLine)) if (!lines.has(line)) lines.set(line, { el: null, phase: 'off' });
      for (const m of document.querySelectorAll(`${SEL.feed} ${SEL.cwMark} ${SEL.cwDots}`)) {
        const host = !m.closest(SEL.cwLine) && m.closest(SEL.cwStatus);
        if (host && !lines.has(host)) lines.set(host, { el: null, phase: 'off' });
      }
    }
    // Работа — одна на все строки: busy — идёт хоть где-то; shown — знак виден (не в спрятанной строке работы).
    const works = new Map();
    let busy = false;
    let shown = false;
    for (const line of lines.keys()) {
      const w = workOf(line);
      works.set(line, w);
      if (w) busy = true;
      if (w === 'work' || w === 'wait') shown = true;
    }
    // Работа кончилась везде, а Clawd — в строке инструмента: машет строка работы (после конца в строке инструмента
    // места под знак нет).
    let relay = live && !busy && [...lines].some(([line, s]) => s.phase !== 'off' && !isLine(line));
    for (const [line, s] of lines) {
      if (!line.isConnected) {
        lines.delete(line);
        if (s.el && s.phase !== 'off') {
          if (busy) go(s, 'off'); // работа идёт в другой строке — без взмаха
          else { const g = orphan(s); if (g) ghosts.push(g); }
        }
        continue;
      }
      const main = isLine(line);
      let w = works.get(line);
      if (w.startsWith('hid-')) w = shown ? '' : w.slice(4); // знак — в строке инструмента: Clawd там
      if (w && s.phase === 'off' && !adopt(s, line)) {
        fresh(s, line, w !== 'work' ? 'look' : live ? 'type' : 'in');
      } else if (!w && s.phase === 'off' && main && relay) {
        relay = false;
        fresh(s, line, 'out');
      } else if (s.phase !== 'off') {
        const laptop = ['in', 'back', 'type'].includes(s.phase);
        if (w === 'work' && !laptop) go(s, s.phase === 'out' || s.phase === 'wave' || s.phase === 'put' || s.phase === 'look' ? 'back' : 'in');
        else if (w === 'wait' && laptop) go(s, 'put');
        else if (!w && (busy || !main)) go(s, 'off'); // работа перешла в другую строку (или кончилась в строке инструмента) — без взмаха
        else if (!w && s.phase !== 'out' && s.phase !== 'wave') go(s, laptop || s.phase === 'put' ? 'out' : 'wave');
        if (s.el.parentElement !== line && s.phase !== 'off') { line.append(s.el); s.moved = true; } // React перерисовал детей строки
      }
      // Класс снимает React; ставим и снимаем только по перемене: classList.add/remove без перемены — тоже мутация,
      // и она будила бы общий цикл каждый кадр.
      const on = line.classList.contains(clsOf(line));
      if (s.phase !== 'off') {
        if (!on) { dress(line, true); s.moved = true; }
        // Строка работы внизу ленты: место под ней и над ней меняется — замер на проходах общего цикла; строка
        // инструмента — один замер при постановке (место знака в своей строке не меняется).
        if (s.moved || (!anim && main)) place(s, line);
      } else if (!w) {
        if (on) dress(line, false);
        if (!main) lines.delete(line); // строка инструмента кончила работу — больше не следим
      }
    }
    live = busy;
    tick();
    watch();
  }
  function step(s) {
    if (s.list) {
      s.at += 1;
      if (s.at < s.list.length) draw(s, s.list[s.at]);
      else go(s, PLAY[s.phase][1]);
    } else if (s.phase === 'type' && !calm()) {
      s.at = (s.at + 1) % ART.type.length;
      draw(s, ART.type[s.at]);
    }
  }
  function tick() {
    const moving = [...lines.values(), ...ghosts].some((s) => s.phase !== 'off' && (s.list || (s.phase === 'type' && !calm())));
    if (!moving || document.hidden) { clearInterval(timer); timer = 0; return; }
    if (!timer) timer = setInterval(frame, 1000 / ART.fps);
  }
  function frame() {
    if (signal.aborted) return;
    for (const s of lines.values()) if (s.phase !== 'off') step(s);
    for (const s of ghosts) step(s);
    ghosts = ghosts.filter((s) => {
      if (s.phase !== 'off') return true;
      if (!s.host.querySelector(':scope > .eo-cwk')) s.host.classList.remove('eo-cwk-host');
      return false;
    });
    sync(true); // строка могла смениться или пропасть без мутаций, что видит общий цикл (атрибуты data-state)
  }
  /* Побудка по атрибутам строк (r17-hvosty): общий цикл атрибуты data-state / data-quiet / aria-hidden /
     data-turn-working не видит, а кадр анимации стоит, пока Clawd неподвижен («смотрит», «уменьшить движение») — смена
     одного атрибута (разрешение дали, ход кончился) ждала следующей перемены ленты. Наблюдаем только строки из lines,
     только эти атрибуты; идёт кадр — сверку делает он. */
  const WAKE = ['data-state', 'data-quiet', 'aria-hidden', 'data-turn-working'];
  const wake = new MutationObserver((ms) => { if (!timer && ms.some((m) => !m.target.closest?.('.eo-cwk'))) sync(); });
  let watched = new Set();
  function watch() {
    if (lines.size === watched.size && [...lines.keys()].every((l) => watched.has(l))) return;
    wake.disconnect();
    watched = new Set(lines.keys());
    for (const l of watched) wake.observe(l, { attributes: true, subtree: true, attributeFilter: WAKE });
  }
  D.onStart(() => D.step('clawdWork', sync, { after: 'improveFeed' }));
  document.addEventListener('visibilitychange', sync, { signal });
  // Окно другого размера — место в строке инструмента перемерить (на проходах оно не меряется).
  window.addEventListener('resize', () => { for (const s of lines.values()) s.moved = true; }, { signal });
  signal.addEventListener('abort', () => {
    clearInterval(timer);
    wake.disconnect();
    document.querySelectorAll('.eo-cwk').forEach((x) => x.remove());
    document.querySelectorAll('.eo-cwk-line, .eo-cwk-row').forEach((x) => dress(x, false));
    document.querySelectorAll('.eo-cwk-host').forEach((x) => x.classList.remove('eo-cwk-host'));
  });
})();
