// feat/sync-scroll.js — окна вместе: общая прокрутка ленты — якорь по содержимому, ведущее окно, плавный догон ведомого.
// Распил-2 (10.12) из feat/sync.js (раздел 57): часть 2 из 3, порядок действий при загрузке (п. 2.3) — сразу за ядром.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL, D.feedFresh, D.feedN, D.feedRows, D.signal,
//   feat/sync.js (D.sync.SYNC_ROW, D.sync.rowIdx, D.sync.rowId +10), feat/bookmarks.js (D.bm.bmRowAt).
// Зовут: feat/sync.js ×2.
// Отдаёт D.syncScroll: anchorGet, scrollRecv.
// Пишет в чужое: D.sync.syncSt.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - самая сложная и самая чинимая часть зоны (переделка 07.12, «лихорадит», «телепортироваться»): отдельным файлом —
//     чтобы правка прокрутки не задевала поле и картинки и читалась целиком. Ядро (feat/sync.js) только передаёт
//     сюда «scroll» и якорь из «state» (scrollRecv) и берёт якорь для ответа на «hello» (anchorGet).
//   - всё о выборе ведущего, якоре и догоне — комментарии у функций ниже (перенесены как были).
// Камни:
//   - syncSt ядра заменяется при смене чата: функции берут D.sync.syncSt в начале и сверяют после ожиданий и кадров.
//   - слушатель scroll — захватом на window, ставится при загрузке; ведомое помечает свою запись (syncSet → wrTop),
//     иначе своя прокрутка сочлась бы жестом и окна перехватывали бы ведение друг у друга.
//   - SYNC_BLOCK — с .epitaxy-codeblock: с 12.2026 код claude.ai рисуется без <pre>, иначе якорь вставал на следующий
//     абзац.
// Проверка: tools/test/zones/okna/ (счётчики data-eo-sync-sent/got/mv/fe на <html> — dev-сборка).
(() => {
  const D = globalThis.Darhanio;
  const { SEL, signal } = D;
  // Строка ленты и её ключ — общие с закладками.
  const SYNC_ROW = D.sync.SYNC_ROW, rowIdx = D.sync.rowIdx, rowId = D.sync.rowId;
  // .epitaxy-codeblock — блок кода claude.ai (с 12.2026 рисуется diffs-container в тени, без <pre>): иначе якорь внутри кода
  // вставал на верх следующего абзаца.
  const SYNC_BLOCK = 'p, li, pre, .epitaxy-codeblock, h1, h2, h3, h4, h5, h6, tr, blockquote, img, summary, hr';

  /* Прокрутка (переделана 07.12 вечером: «все поля лихорадят… дёргаются вверх-вниз… телепортироваться»).
     Что было не так (стенд, три окна, длинный чат, запись каждого кадра): data-turn-key один у всех строк ответа —
     ведомое брало первую строку ответа, а не ту, что у ведущего (прыжки на сотни px туда-сюда); data-index у окон разный
     — claude.ai догружает старую историю сверху (та же строка — 14 в одном окне и 31 в другом), а запас «доля всей ленты»
     ставился жёстко каждый кадр — телепорт; у дна ведущее слало «низ», а в 4 px выше — блок у верха экрана: у окна другой
     высоты это на 400 px выше его низа — рывок туда и обратно.
     Якорь — точка содержимого на линии чтения ведущего (верх видимой ленты + 8 px):
     • строка ленты — по сдвигу индексов: ведущее шлёт свой индекс строки и пары [id, индекс] отрисованных строк рядом
       (id — data-item-key; у строки без него — t:+data-turn-key, он повторяется); ведомое берёт самый частый сдвиг по
       data-item-key (запас — t:, единственные у обоих) и помнит data-item-key → индекс увиденных строк (сменился индекс —
       подгрузилась история, забываем);
     • внутри строки — опоры: верх строки (низ предыдущей), верх каждого листового блока (скрытый — как предыдущий, по
       нарастающей), низ строки; якорь — промежуток k между соседними опорами и доля t: поля между абзацами входят в
       промежуток, на границах прыжков нет. Число блоков у окон разное (ответ ещё пишется, группа раскрыта только в одном) —
       концы промежутка по подписи (тег + начало текста), не нашли — доля всей строки;
     • выше первой строки (верх истории) — px над ней; ниже последней — доля пути до конца ленты.
     Края: ведомое ставит точку на свою линию (T₀) и смешивает положение у краёв: T = μ·((1 − λ)·T₀ + λ·max), λ —
     насколько ведущее близко к дну (0 — дальше линии, 1 — в самом низу), μ — к верху. Так у дна все окна в своём низу,
     а отход от дна плавный и в ту же сторону, что у ведущего.
     Строки нет в DOM (далеко, лента виртуальная) — цель по расстоянию до конца ленты (низ у окон общий), к ней — тем же
     плавным ходом; уточняется, когда строка появится. */
  const clamp01 = (x) => (x > 0 ? (x < 1 ? x : 1) : 0);
  const leafsOf = (row) => [...row.querySelectorAll(SYNC_BLOCK)].filter((b) => !b.querySelector(SYNC_BLOCK));
  const leafSig = (b) => {
    if (!b) return '';
    let s = '';
    const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    while (s.length < 32 && w.nextNode()) s += w.currentNode.data;
    return b.tagName + s.trim().slice(0, 24);
  };
  // Видимая лента: от верха (под шапкой чата, если она лежит поверх) до низа (над полем ввода, если оно поверх; не ниже
  // окна), по 8 px. tau — линия чтения от верха ленты, D — от линии до низа.
  function readBox(s) {
    const sr = s.getBoundingClientRect();
    const cover = (sel, top) => {
      const r = document.querySelector(sel)?.getBoundingClientRect();
      if (!r?.width || r.left >= sr.right || r.right <= sr.left) return 0;
      if (top) return r.top <= sr.top + 1 && r.bottom > sr.top ? r.bottom - sr.top : 0;
      return r.top < sr.bottom && r.bottom >= sr.bottom - 1 ? sr.bottom - r.top : 0;
    };
    const h = Math.min(s.clientHeight, innerHeight - sr.top);
    const tau = Math.max(8, Math.min(h / 3, cover(SEL.title, true) + 8)); // лента ниже края окна — не 0 (μ = 0/0)
    return { sr, tau, D: Math.max(40, h - cover(SEL.prompt, false) - 8 - tau) };
  }
  // Верх строки — низ предыдущей, если она отрисована рядом: поле между строками входит в строку.
  const rowTop = (row, rb) => {
    const p = row.previousElementSibling;
    return p?.matches(SYNC_ROW) && rowIdx(p) === rowIdx(row) - 1 ? Math.min(rb.top, p.getBoundingClientRect().bottom) : rb.top;
  };
  // Опоры строки (y в окне): [верх, верх каждого листового блока, низ], по нарастающей.
  function rowMarks(row, rb) {
    const bl = leafsOf(row);
    const P = [rowTop(row, rb)];
    for (const b of bl) {
      const r = b.getBoundingClientRect();
      const prev = P[P.length - 1];
      P.push(r.width || r.height ? Math.min(rb.bottom, Math.max(prev, r.top)) : prev);
    }
    P.push(Math.max(P[P.length - 1], rb.bottom));
    return { P, bl };
  }
  // Оба окна считают якорь каждый кадр. Догрузка меняет массив D.feedRows, движение ленты — нет.
  const scrollLists = new WeakMap();
  function scrollRows(s) {
    const all = D.feedRows(), mem = scrollLists.get(all);
    if (mem?.s === s) return mem.rows;
    const rows = all.filter((r) => s.contains(r));
    if (!rows.length) return [...s.querySelectorAll(SYNC_ROW)];
    scrollLists.set(all, { s, rows });
    return rows;
  }
  function anchorGet(s) {
    const rows = scrollRows(s);
    if (!rows.length) return null;
    const { sr, tau, D: height } = readBox(s);
    const max = Math.max(0, s.scrollHeight - s.clientHeight);
    const d = max - s.scrollTop;
    const y = sr.top + tau;
    const hit = D.bm?.bmRowAt?.(s, y, null, true);
    const i = hit ? rows.indexOf(hit) : rows.findIndex((r) => r.getBoundingClientRect().bottom > y);
    const a = {
      lam: max <= 0 ? 1 : +clamp01(1 - d / height).toFixed(4),
      mu: +clamp01(s.scrollTop / tau).toFixed(4),
      bot: d <= 1 ? 1 : 0,
      fe: Math.round(s.scrollHeight - s.scrollTop - tau), // от точки до конца ленты, px
    };
    const near = i < 0 ? rows.length - 1 : i;
    a.ids = rows.slice(Math.max(0, near - 24), near + 24).map((r) => [rowId(r), rowIdx(r)]);
    const f = rows[0].getBoundingClientRect();
    if (y < f.top) return Object.assign(a, { ri: rowIdx(rows[0]), id: rowId(rows[0]), hd: +(f.top - y).toFixed(1), rh: f.height });
    if (i < 0) {
      const last = rows[rows.length - 1];
      const lb = last.getBoundingClientRect();
      const end = sr.top - s.scrollTop + s.scrollHeight;
      return Object.assign(a, { ri: rowIdx(last), id: rowId(last), tl: +clamp01((y - lb.bottom) / Math.max(1, end - lb.bottom)).toFixed(5), rh: lb.height });
    }
    const row = rows[i];
    const rb = row.getBoundingClientRect();
    const { P, bl } = rowMarks(row, rb);
    let k = 0;
    while (k < P.length - 2 && P[k + 1] <= y) k++;
    const len = P[k + 1] - P[k];
    return Object.assign(a, {
      ri: rowIdx(row), id: rowId(row), rh: rb.height, k, K: P.length,
      t: +(len > 0 ? clamp01((y - P[k]) / len) : 0).toFixed(5),
      s0: k > 0 ? leafSig(bl[k - 1]) : '', s1: k < bl.length ? leafSig(bl[k]) : '',
      rt: +clamp01((y - P[0]) / Math.max(1, P[P.length - 1] - P[0])).toFixed(5),
    });
  }
  // Повторный кадр ведомого меряет живые координаты. Если ответ дописывают, сверяем
  // ключ и номер только у тронутых строк. Новая пачка строк или сессия (свой seen) — новый индекс.
  const scrollIndex = new WeakMap();
  function rowIndex(rows, seen) {
    const mem = scrollIndex.get(rows);
    if (mem?.seen === seen) {
      if (mem.n === D.feedN) return mem;
      const same = rows.every((r, i) => D.feedFresh(r, mem) || (mem.ids[i] === rowId(r) && mem.byIdx.get(rowIdx(r)) === r));
      if (same) { mem.n = D.feedN; return mem; }
    }
    const here = new Map(), byIdx = new Map(), byId = new Map(), ids = [];
    for (const r of rows) {
      const id = rowId(r), i = rowIdx(r);
      ids.push(id);
      here.set(id, here.has(id) ? -1 : i);
      if (!byIdx.has(i)) byIdx.set(i, r);
      if (!byId.has(id)) byId.set(id, []);
      byId.get(id).push(r);
    }
    for (const [id, i] of here) {
      if (id.startsWith('t:') || i < 0) continue;
      const o = seen.get(id);
      if (o !== undefined && o !== i) { seen.clear(); break; } // история подгрузилась — индексы сдвинулись
    }
    for (const [id, i] of here) if (!id.startsWith('t:') && i >= 0) seen.set(id, i);
    const index = { seen, n: D.feedN, byIdx, byId, ids, here };
    scrollIndex.set(rows, index);
    return index;
  }
  // Строка ведущего здесь — по сдвигу индексов (у окон разная догруженная история сверху).
  function rowFind(rows, a) {
    const st = D.sync.syncSt;
    const seen = st.ids;
    const { byIdx, byId } = rowIndex(rows, seen);
    const votes = new Map();
    const vote = (d) => votes.set(d, (votes.get(d) || 0) + 1);
    for (const [id, i] of a.ids || []) if (!id.startsWith('t:') && seen.has(id)) vote(seen.get(id) - i);
    if (!votes.size) {
      // data-item-key нет — t:+data-turn-key, он один у всех строк хода: голосуют все пары строк с одним id — верный
      // сдвиг набирает больше всех (по числу строк хода), ложные расходятся
      for (const [id, i] of a.ids || []) if (id !== 't:') for (const r of byId.get(id) || []) vote(rowIdx(r) - i);
    }
    let shift = null;
    let best = 0;
    for (const [d, n] of votes) if (n > best || (n === best && d === st.shift)) { shift = d; best = n; }
    if (shift === null) shift = st.shift;
    else st.shift = shift;
    if (shift !== null) {
      const row = byIdx.get(a.ri + shift);
      if (row && rowId(row) === a.id) return row;
    }
    if (a.id?.startsWith('t:')) return null;
    return byId.get(a.id)?.[0] || null;
  }
  // Точка якоря в строке (y в окне): промежуток k и доля t; число блоков другое — концы по подписи; нет — доля строки.
  function rowPoint(row, rb, a) {
    const { P, bl } = rowMarks(row, rb);
    const lerp = (i, j) => P[i] + a.t * (P[j] - P[i]);
    if (a.K === P.length && a.k < P.length - 1 && (a.k === 0 || leafSig(bl[a.k - 1]) === a.s0)) return lerp(a.k, a.k + 1);
    const sigs = bl.map(leafSig);
    const find = (sig, near, from) => {
      let best = -1;
      for (let j = from; j < sigs.length; j++) if (sigs[j] === sig && (best < 0 || Math.abs(j - near) < Math.abs(best - near))) best = j;
      return best;
    };
    const i0 = a.s0 ? find(a.s0, a.k - 1, 0) + 1 : 0; // номер опоры: блок j — опора j + 1
    const i1 = !a.s1 ? P.length - 1 : find(a.s1, a.k, Math.max(0, i0)) + 1;
    if (i0 >= 0 && (a.s0 === '' || i0 > 0) && i1 > i0) return lerp(i0, i1);
    return P[0] + (a.rt || 0) * (P[P.length - 1] - P[0]);
  }
  //
  // Для границы истории годятся только уникальные data-item-key в текущих списках. Без прямого совпадения
  // первой строки нужны хотя бы два согласных соседа. Старый st.shift и повторяемые ключи хода здесь ненадёжны.
  function packetRows(a) {
    const ids = new Map();
    for (const [id, i] of a.ids || []) if (!id.startsWith('t:')) ids.set(id, ids.has(id) ? -1 : i);
    return ids;
  }
  // undefined — мало данных, null — совпадения противоречат друг другу (прежнюю границу тоже снимаем).
  function commonShift(ids, other) {
    let shift = null, n = 0;
    for (const [id, i] of ids) {
      const j = other.get(id);
      if (i < 0 || j === undefined || j < 0) continue;
      if (n && shift !== j - i) return null;
      shift = j - i;
      n++;
    }
    return n >= 2 ? shift : undefined;
  }
  const edgeLive = (goal, st) => goal.lead === st.lead && goal.tok === st.tok && goal.wheel === D.sync.scrollHumanAt &&
    D.sync.lastHuman <= st.glAt && performance.now() - st.glAt < 5000;
  // На 24-й строке вверх первая наша строка выпадает из пакета. Сопоставляем соседние пакеты ведущего:
  // индексы и у него могут сдвинуться при вставке. Последний пакет после остановки повторяет то же место.
  function carryEdge(prev, goal, st) {
    const a = goal.a;
    if (!prev?.edge || !edgeLive(prev, st) || a.dir > 0 || a.mv > 0) return null;
    goal.ids = packetRows(a);
    const shift = commonShift(goal.ids, prev.ids);
    if (shift == null) return null;
    const i = a.ri + shift;
    return i < prev.a.ri || (i === prev.a.ri && a.id === prev.a.id && !(a.rt > prev.a.rt)) ? prev.edge : null;
  }
  // Цель — scrollTop этого окна для якоря a.
  function anchorTarget(s, a, glide) {
    const st = D.sync.syncSt;
    const edge = glide?.edge;
    if (glide) glide.edge = null;
    const max = Math.max(0, s.scrollHeight - s.clientHeight);
    if (a.bot) return max;
    const { sr, tau } = readBox(s);
    const rows = scrollRows(s);
    const row = rows.length ? rowFind(rows, a) : null;
    const here = rows.length ? rowIndex(rows, st.ids).here : new Map(); // id → индекс строки здесь (тот же кадр — из памяти)
    let T0;
    if (!row) {
      T0 = s.scrollHeight - (a.fe || 0) * st.rho - tau;
      D.sync.syncDbg('fe');
      // У окон картинки разной высоты: оценка от низа может увести вниз, мимо догрузки. Верх первой
      // отрисованной строки ограничивает цель (в виртуальной ленте это не обязательно начало прокрутки).
      const first = rows[0];
      if (first) {
        const id = rowId(first), index = rowIdx(first);
        const ids = glide ? (glide.ids ||= packetRows(a)) : packetRows(a);
        const direct = here.get(id) >= 0 && ids.get(id) >= 0;
        const shift = direct ? index - ids.get(id) : commonShift(ids, here);
        const above = shift === undefined ? edge?.first === first && edge.id === id && edge.index === index :
          shift !== null && a.ri + shift < index;
        const r = above ? first.getBoundingClientRect() : null;
        if (r?.height) {
          T0 = Math.min(T0, s.scrollTop + r.top - sr.top - tau);
          if (glide) glide.edge = { first, id, index };
        }
      }
    } else {
      const rb = row.getBoundingClientRect();
      let y;
      if (a.hd != null) y = rb.top - a.hd;
      else if (a.tl != null) y = rb.bottom + a.tl * Math.max(0, sr.top - s.scrollTop + s.scrollHeight - rb.bottom);
      else y = rowPoint(row, rb, a);
      if (a.rh > 0 && rb.height > 0) st.rho += (Math.min(3, Math.max(0.33, rb.height / a.rh)) - st.rho) * 0.2;
      T0 = s.scrollTop + y - sr.top - tau;
    }
    T0 = Math.min(max, Math.max(0, T0));
    const lam = a.lam || 0;
    // μ (ведущее у верха) — только если сверху здесь не больше строк, чем у ведущего: у него верх догруженной части, а здесь
    // выше ещё история — цель ушла бы на тысячи px вверх, потом назад
    const mu = row && rowIdx(row) <= a.ri ? (a.mu ?? 1) : 1;
    const T = Math.min(max, Math.max(0, mu * ((1 - lam) * T0 + lam * max)));
    return Number.isFinite(T) ? T : s.scrollTop; // якорь чужого вида (NaN) — стоим, не в самый верх
  }

  // Ведомое ставит ленту — и помнит, куда (после округления браузером): её scroll — не жест человека.
  // предохранитель качелей на единственной
  // записи ведомого. Разворот — наш шаг против нашего прошлого шага или против того, куда ленту сдвинул сам claude.ai
  // (прилипание к низу при потоковом ответе против «держать якорь»), оба больше 20 px. Три разворота за 1 с — качели:
  // догон и «держать якорь» снимаем, 600 мс не пишем; новый якорь ведущего — догон заново.
  const syncSet = (s, v) => {
    const st = D.sync.syncSt, now = performance.now();
    if (now < (st.jitUntil || 0)) return;
    const cur = s.scrollTop, d = v - cur, ext = st.wrTop == null ? 0 : cur - st.wrTop;
    if (Math.abs(d) > 20) {
      const dir = Math.sign(d);
      const rev = (st.wrDir && dir === -st.wrDir) || (Math.abs(ext) > 20 && Math.sign(ext) === -dir);
      st.wrDir = dir;
      if (rev) {
        st.revs = (st.revs || []).filter((t) => now - t < 1000);
        st.revs.push(now);
        if (st.revs.length >= 3) {
          st.revs = [];
          st.jitUntil = now + 600;
          st.tok++;
          st.glA = null;
          D.sync.syncDbg('jitter');
          return;
        }
      }
    }
    s.scrollTop = v;
    st.wrTop = s.scrollTop;
  };

  // Ведущее — окно, где человек последним начал жест прокрутки (во всех окнах вместе). Становится ведущим на первой
  // прокрутке ленты в 150 мс после жеста здесь, если жест новее жеста нынешнего ведущего (хвост инерции старого жеста
  // ведение не забирает). Шлёт якорь раз в кадр, пока жест свежий (1,5 с), и точный — через 150 мс после остановки.
  addEventListener('scroll', (e) => {
    const st = D.sync.syncSt;
    if (!D.sync.syncBc || !st || !D.sync.syncOn() || !(e.target instanceof Element) || e.target !== D.sync.syncScroller()) return;
    const now = Date.now();
    if (st.lead !== D.sync.SYNC_WIN) {
      // своя запись (ведомое догоняет) — не жест, даже если только что было колесо у края ленты, где она не сдвинулась
      if (st.wrTop !== null && Math.abs(e.target.scrollTop - st.wrTop) < 1) return;
      if (now - D.sync.scrollHumanAt > 150 || D.sync.scrollGestAt < st.leadG || (D.sync.scrollGestAt === st.leadG && D.sync.SYNC_WIN < st.lead)) return;
      st.lead = D.sync.SYNC_WIN;
      st.tok++; // догон и «держать якорь» — долой: теперь ведём мы
      st.glA = null;
      cancelAnimationFrame(st.glRaf);
      st.glRaf = 0;
      clearTimeout(st.hidT);
      st.sTop = null;
    } else if (now - D.sync.scrollHumanAt > 1500) {
      // жест давно (End, полоса: лента ещё догружается и подмеряется) — каждый кадр не шлём, точный якорь — по затишью, до 5 с
      if (now - D.sync.scrollHumanAt < 5000) { clearTimeout(st.tailT); st.tailT = setTimeout(() => { if (st === D.sync.syncSt) scrollSend(true); }, 150); }
      return;
    }
    st.leadG = Math.max(st.leadG, D.sync.scrollGestAt);
    st.sendRaf ||= requestAnimationFrame(() => { st.sendRaf = 0; if (st === D.sync.syncSt) scrollSend(false); });
    clearTimeout(st.tailT);
    st.tailT = setTimeout(() => { if (st === D.sync.syncSt) scrollSend(true); }, 150);
  }, { capture: true, passive: true, signal });
  function scrollSend(tail) {
    const st = D.sync.syncSt;
    const s = D.sync.syncScroller();
    if (!s || !D.sync.syncBc || !D.sync.syncOn() || st.lead !== D.sync.SYNC_WIN) return;
    const now = performance.now();
    const top = s.scrollTop;
    // Видимый сдвиг ленты с прошлого якоря — по строке прошлого якоря: scrollTop скачет на тысячи px, когда claude.ai
    // догружает историю сверху, а на экране ничего не сдвинулось.
    const vm = st.vRow?.isConnected ? st.vTop - st.vRow.getBoundingClientRect().top : st.sTop == null ? 0 : top - st.sTop;
    if (st.sTop == null || now - st.sT > 150) st.sDir = 0;
    else if (Math.abs(vm) >= 0.5) st.sDir = Math.sign(vm);
    st.sTop = top;
    st.sT = now;
    const a = anchorGet(s);
    if (!a) return;
    st.vRow = s.querySelector(`${SYNC_ROW}[data-index="${a.ri}"]`);
    st.vTop = st.vRow ? st.vRow.getBoundingClientRect().top : 0;
    a.dir = tail ? 0 : st.sDir; // направление ведущего: ведомое не делает мелких шагов против него
    a.mv = +vm.toFixed(1); // на сколько ведущее сдвинулось на экране — ведомое отличает его ход от перестройки своей ленты
    st.scrollAt = Date.now();
    D.sync.syncPost({ t: 'scroll', a, g: st.leadG, at: st.scrollAt });
    D.sync.syncDbg('sent');
  }
  function scrollRecv(m, hold) {
    const st = D.sync.syncSt;
    if (!m?.a) return;
    if (!hold) {
      // Ведущий — окно с самым поздним началом жеста (при равных — с большим id); от остальных — мимо.
      if (m.from !== st.lead) {
        if (!(m.g > st.leadG || (m.g === st.leadG && m.from > st.lead))) return;
        st.lead = m.from;
      }
      st.leadG = Math.max(st.leadG, m.g || 0);
    }
    if (!(m.at > st.scrollAt)) return; // старое — мимо
    st.scrollAt = m.at;
    D.sync.syncDbg('got');
    scrollApply(m.a, hold);
  }
  // hold — якорь из ответа на «hello» (окно пришло или проснулось): ставим сразу и ещё несколько раз (картинки и код
  // догружаются), а claude.ai грузит ленту и сам уводит её вниз когда угодно — поэтому ждём строки до 2 мин и держим якорь
  // до первого жеста человека здесь или пока claude.ai не затихнет: строки ленты есть уже 8 с, а 4 с подряд ни высота
  // ленты, ни строки не менялись и якорь не сбивался (потоковый ответ — не дольше 2 мин от появления строк).
  function scrollApply(a, hold) {
    const st = D.sync.syncSt;
    if (!hold) return glideTo(a);
    cancelAnimationFrame(st.glRaf);
    st.glRaf = 0;
    st.glA = null;
    const tok = ++st.tok;
    const t0 = performance.now();
    const w0 = Date.now();
    const at = [0, 80, 150, 300, 500, 800, 1200];
    let k = 0;
    let waits = 0;
    let rowsAt = 0;
    let calmAt = 0;
    let sig = '';
    const go = () => {
      if (st !== D.sync.syncSt || tok !== st.tok || signal.aborted || D.sync.scrollHumanAt > w0 || st.lead === D.sync.SYNC_WIN || !D.sync.syncOn()) return;
      const s = D.sync.syncScroller();
      if (!s?.querySelector(SYNC_ROW)) { if (++waits < 480) setTimeout(go, 250); return; }
      const now = performance.now();
      rowsAt ||= now;
      const top = s.scrollTop;
      syncSet(s, anchorTarget(s, a));
      if (++k < at.length) { setTimeout(go, at[k] - at[k - 1]); return; }
      if (D.sync.lastHuman > t0) return; // держим до первого жеста (Esc, набор, отправка — claude.ai сам уводит вниз)
      const rows = scrollRows(s);
      const sg = `${s.scrollHeight}|${rows.length}|${rows[0]?.getAttribute('data-index')}|${rows[rows.length - 1]?.getAttribute('data-index')}`;
      if (sg !== sig || Math.abs(s.scrollTop - top) >= 1) { sig = sg; calmAt = now; }
      if (now - rowsAt < 120000 && (now - rowsAt < 8000 || now - calmAt < 4000)) setTimeout(go, 200);
    };
    go();
  }

  /* Ведомое догоняет ведущее плавно: каждый кадр — 30 % пути до цели за 16,7 мс (на 120 Гц так же по
     времени), цель пересчитывается каждый кадр по живой раскладке (догрузка картинок и подмер строк не сбивают). Без
     перелёта и без разворотов: шаг против хода ведущего меньше 24 px (ведущее стоит — против своего прошлого шага, 3 px)
     не делаем. Потолок шага — скорость самой цели за 100 мс ×1,5, не меньше 36 px за 16,7 мс: щелчок колеса 100 px
     расходится на несколько кадров; далеко — не меньше 10 % пути за кадр. Ведущее прыгнуло (End, Home, полоса), а мы
     отстали больше чем на 1,5 экрана дольше 50 мс — сразу в цель. Цель скакнула сильнее, чем сдвинулось ведущее (раскладка здесь на ходу), — 50 мс стоим, пока не устоится.
     Человек крутит здесь (своё колесо, хвост инерции) — ленту не трогаем. Стоп — 1 с после последнего якоря и на
     месте. Скрытое окно (кадров нет) — ставим сразу и ещё раз через 150 и 500 мс. */
  const GLIDE = 0.3;
  function glideTo(a) {
    const st = D.sync.syncSt;
    const glide = { a, lead: st.lead, wheel: D.sync.scrollHumanAt };
    glide.edge = carryEdge(st.glA, glide, st);
    // Смена цели отменяет и «держать якорь» после hello, и ожидание старой догрузки.
    glide.tok = ++st.tok;
    st.glA = glide;
    st.glAt = performance.now();
    st.mvAcc += Math.abs(a.mv || 0);
    if (Math.abs(a.mv || 0) > 400) st.jmpAt = performance.now(); // ведущее само прыгнуло (End, Home, полоса)
    if (document.visibilityState !== 'visible') {
      clearTimeout(st.hidT);
      const go = (n) => {
        if (st !== D.sync.syncSt || st.glA !== glide || st.lead === D.sync.SYNC_WIN || !D.sync.syncOn() || signal.aborted) return;
        const s = D.sync.syncScroller();
        if (s?.querySelector(SYNC_ROW)) syncSet(s, anchorTarget(s, a, glide));
        if (n < 2) st.hidT = setTimeout(() => go(n + 1), n ? 350 : 150);
      };
      go(0);
      return;
    }
    if (st.glRaf) return;
    let last = performance.now();
    let farAt = 0;
    let pT = null;
    let holdTo = 0;
    let holdFrom = 0;
    // цель прыгает туда и
    // обратно — её качает наш же ход (строки ленты здесь то дорисованы, то нет, якорь считается то по строке, то от низа).
    // Прыжок, обратный прошлому за 400 мс, — качели: 400 мс ходим только вперёд (по ходу ведущего или своему), без разворотов.
    let jSign = 0, jAt = 0, flipAt = -1e9;
    const hist = [];
    // у верха дождаться поздней вставки в пределах тех же 5 с. В покое только сверка ссылки на
    // список, без покадрового разбора ленты. Смена цели или местный жест снимает ожидание.
    const waitRows = (goal, rows) => {
      if (st !== D.sync.syncSt || signal.aborted || st.glA !== goal || !D.sync.syncOn()) return;
      if (!edgeLive(goal, st)) { goal.edge = null; return; }
      if (rows !== D.feedRows()) { st.glRaf = requestAnimationFrame(step); return; }
      setTimeout(() => waitRows(goal, rows), Math.min(150, 5000 - (performance.now() - st.glAt)));
    };
    const step = () => {
      st.glRaf = 0;
      if (st !== D.sync.syncSt || signal.aborted || !D.sync.syncOn() || !st.glA || st.lead === D.sync.SYNC_WIN) return;
      if (st.glA.edge && !edgeLive(st.glA, st)) { st.glA.edge = null; return; }
      const now = performance.now();
      const dt = Math.min(100, now - last);
      last = now;
      const s = D.sync.syncScroller();
      if (!s?.querySelector(SYNC_ROW)) { if (now - st.glAt < 6000) st.glRaf = requestAnimationFrame(step); return; }
      let busy = Date.now() - D.sync.scrollHumanAt < 120; // человек крутит здесь (и хвост его инерции, паузы до 120 мс) — ждём
      if (!busy) {
        const T = anchorTarget(s, st.glA.a, st.glA);
        // Цель скакнула за кадр сильнее, чем сдвинулось ведущее на экране (×4 + 64 px), — раскладка здесь или у ведущего на
        // ходу: claude.ai дорисовывает строки сверху, подмеряет их и поправляет прокрутку кадром позже. Стоим 50 мс, пока цель
        // не устоится, скорость цели — заново (замер: +539 и сразу −299 px, −428 и назад).
        const lm = st.mvAcc;
        st.mvAcc = 0;
        if (pT !== null && Math.abs(T - pT) > 64 + 4 * lm) {
          const js = Math.sign(T - pT);
          if (js === -jSign && now - jAt < 400) { flipAt = now; D.sync.syncDbg('flip'); }
          jSign = js;
          jAt = now;
          hist.length = 0;
          holdFrom ||= now;
          if (now - holdFrom < 150) holdTo = now + 50; // цель скачет дольше 150 мс подряд — идём за ней
        } else if (now >= holdTo) holdFrom = 0;
        pT = T;
        hist.push([now, T]);
        while (hist.length > 2 && now - hist[0][0] > 100) hist.shift();
        const e = T - s.scrollTop;
        const ae = Math.abs(e);
        const q = 1 / (devicePixelRatio || 1); // шаг прокрутки — целый пиксель экрана
        // Сразу в цель — только если само ведущее прыгнуло (End, Home, полоса) и мы отстали больше чем на 1,5 экрана; отстали
        // по своей причине (своя инерция после смены ведущего) — догоняем ходом, шаг не меньше 10 % пути (замер: +1437 разом).
        farAt = ae > 1.5 * s.clientHeight && now - st.jmpAt < 400 ? farAt || now : 0;
        if (now < holdTo) { farAt = 0; busy = true; }
        else if (farAt && now - farAt >= 50) { D.sync.syncDbg('mv', T - s.scrollTop); syncSet(s, T); farAt = 0; busy = true; }
        else if (ae >= q) {
          const dir = Math.sign(e);
          const ld = st.glA.a.dir || 0;
          const back = ld ? dir === -ld : st.glDir === -dir;
          if (!back || (now - flipAt >= 400 && ae >= (ld ? 24 : 3))) {
            const vT = hist.length > 1 ? Math.abs(T - hist[0][1]) / Math.max(1, now - hist[0][0]) : 0;
            const cap = Math.max(36, 1.5 * vT * 16.7, 0.1 * ae) * dt / 16.7;
            let mv = e * (1 - (1 - GLIDE) ** (dt / 16.7));
            if (Math.abs(mv) > cap) mv = dir * cap;
            if (Math.abs(mv) < q) mv = dir * Math.min(ae, q);
            syncSet(s, s.scrollTop + mv);
            D.sync.syncDbg('mv', mv);
            st.glDir = dir;
            busy = true;
          }
        }
      }
      if (now - st.glAt < 1000 || (busy && now - st.glAt < 5000)) st.glRaf = requestAnimationFrame(step);
      else if (st.glA.edge) waitRows(st.glA, D.feedRows());
    };
    st.glRaf = requestAnimationFrame(step);
  }
  D.syncScroll = { anchorGet, scrollRecv };
})();
