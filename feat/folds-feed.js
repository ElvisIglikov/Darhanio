// feat/folds-feed.js — свёртки: лента вне свёрток — ответ-точка «·» спрятана, волнистая линия с временем между ответами, цены в таблицах одной строкой.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: folds.css.
// Опоры: D.SEL, D.t, folds.js (D.folds.st, D.folds.HEAD, D.folds.NOT_ANSWER +26).
// Зовут: feat/folds-start.js ×22.
// Отдаёт D.folds: scrollerOf, dotRO, dotPaint, dotNeeds, safeDots, wavePaint, waveNeeds, safeWaves, NOWRAP, nowrap,
//   tablePaint, tableNeeds, safeTables, newPaint, newNeeds, newWatch, newClear, NEW_ATTR, agoText, agoWake, agoStop,
//   waveRows, waveIdx.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - три прохода одного устройства — xxxPaint (разметка), xxxNeeds (нужен ли проход по записям наблюдателя),
//     safeXxx (сбой не гасит остальное): точка (dotPaint), линия (wavePaint), таблицы (tablePaint). Свёрток они не
//     касаются, но живут в той же копии folds.js (свой стоп, свой наблюдатель в feat/folds-start.js). Точка и линия
//     связаны: ход, законченный точкой, держит линию над рядом выше, память ходов — keep, turnOf.
//   - по отдельности точка и таблицы мельче 150 строк — поэтому одним файлом (распил-2: перенос строк
//     908–1335 прежнего folds.js без правок).
//   - связь частей — D.folds (место создаёт folds.js): в начале файла «const {…} = D.folds; // <файл>» по файлам-
//     источникам, в конце — Object.defineProperties(D.folds, …). По этим строкам генератор (tools/karta-papok.js)
//     и пишет «Опоры» и «Зовут» выше.
//   - waveRows и waveIdx отданы через get/set: стоп (feat/folds-start.js) обнуляет их у старой копии.
// Камни:
//   - время хода берётся из React через мир страницы (fiber.js, событие darhanio:fiber-time — синхронно, атрибут
//     data-eo-fiber-time); нет мостика — линии по времени хода нет, заготовка «〰… ЧЧ:ММ 〰…» работает и без него.
//   - лента виртуальная: ряды уходят при прокрутке, поэтому время и «ход с заготовкой» помним по id (waveTimes,
//     st.waveTurns, st.dotTurns), а не на узле.
//   - проход линий у дописываемого ответа — только тронутые ряды (only); устаревший список строк — весь проход.
// Проверка: снимки зон lenta и zakladki (линии и точки в макете ленты); tools/test/zones/lenta/svertki.js;
//   «N минут назад» — tools/test/unit/vremya-nazad.test.js, tools/test/zones/lenta/vremya-nazad.js.
(() => {
  const D = globalThis.Darhanio;
  const { // folds.js
    st, HEAD, NOT_ANSWER, LIVE, STOP, ROW, ENTRY, PROSE, ACTIONS, MEDIA, DOT, DOT_TEXT, WAVE, WAVE_RAW, WAVE_CHAR,
    WAVE_RE, WAVE_BLOCK, RAW, waveParagraph, WAVE_AREA, hasCode, turnKey, norm, own, set, valueOf, textOf, place,
    signal,
  } = D.folds;

  // Ответ-точка: строка ленты Claude, весь видимый текст которой — «·». Ход из одной точки — строка целиком (и
  // строки того же хода без текста — панель действий отдельно); точка в конце хода с другим текстом — только её
  // текст: панель действий хода (копия, время) — общая для хода и остаётся. Узлы на месте, высота 0.
  const kindOfRow = (n) => String(n?.getAttribute?.('data-perf-row') ?? '');
  const assistantRow = (n) => {
    const row = n?.closest?.(ROW);
    return row && kindOfRow(row).startsWith('assistant') ? row : null;
  };
  const turnOf = (row) => {
    const n = row.matches(ENTRY) ? row : row.querySelector(ENTRY);
    return n?.getAttribute('data-epitaxy-entry') || n?.getAttribute('data-turn-key') || null;
  };
  // Не для глаза: панель действий, текст для чтения с экрана (1×1).
  const unseen = (el) => {
    if (!el || el.closest(ACTIONS) || el.closest('.sr-only')) return true;
    const r = el.getBoundingClientRect();
    return r.width <= 1 && r.height <= 1;
  };
  // 'dot' — одна точка, 'empty' — ничего на виду, null — что-то ещё (текст, картинка, свёртка).
  const dotKind = (row) => {
    if (row.querySelector(`[${HEAD}]`)) return null;
    for (const m of row.querySelectorAll(MEDIA)) if (!unseen(m)) return null;
    let out = '';
    const walk = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    for (let t = walk.nextNode(); t && out.length < 40; t = walk.nextNode()) {
      const v = norm(valueOf(t));
      if (v && !unseen(t.parentElement)) out += v;
    }
    return out === DOT_TEXT ? 'dot' : out ? null : 'empty';
  };
  const maybeDot = (row) => {
    const t = row.textContent ?? '';
    return t.length < 2000 && t.includes(DOT_TEXT);
  };
  const markText = (el, actions, marks) => {
    for (const k of el.children) {
      if (k === actions || own(k)) continue;
      if (k.contains(actions)) markText(k, actions, marks);
      else if (norm(k.textContent)) marks.set(k, 'text');
    }
  };
  const scrollerOf = (n) => {
    for (let p = n?.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const o = getComputedStyle(p).overflowY;
      if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p;
    }
    return null;
  };
  // Строка-кандидат может прийти раньше раскладки: размеры 0, текст «не на виду», dotKind — 'empty'; раскладка мутаций
  // не даёт, и точка висела до случайной правки строки (4–10+ с после загрузки). Ждём смены размера кандидатов.
  const dotRO = new ResizeObserver(() => safeDots());
  let dotWatch = new Set();
  function dotPaint() {
    const rows = [...document.querySelectorAll(ROW)];
    const marks = new Map();
    const near = new Set();
    const watch = new Set();
    rows.forEach((row, i) => {
      if (!kindOfRow(row).startsWith('assistant') || !maybeDot(row)) return;
      watch.add(row);
      if (dotKind(row) !== 'dot') {
        // Точка своим абзацем в одной строке со статусом хода («Printed test string ›» + «·» — ответ после команды,
        // круг 4 К6): строка остаётся, прячется только абзац точки.
        for (const p of row.querySelectorAll('[data-cds="Prose"]')) if (norm(p.textContent) === DOT_TEXT && !p.closest(ACTIONS)) marks.set(p, 'text');
        return;
      }
      const turn = turnOf(row);
      const same = (o) => o && kindOfRow(o).startsWith('assistant') && (!turn || !turnOf(o) || turnOf(o) === turn);
      // Текст хода в соседнем ряду помним по id хода: лента снимает соседа при прокрутке — иначе панель
      // действий хода то пряталась вместе с рядом-точкой, то возвращалась.
      let other = Boolean(turn && st.dotTurns.has(turn));
      for (let j = i - 1; j >= 0 && same(rows[j]) && !other; j -= 1) other = dotKind(rows[j]) === null;
      const after = [];
      for (let j = i + 1; j < rows.length && same(rows[j]) && !other; j += 1) {
        const k = dotKind(rows[j]);
        if (k === null) other = true; else after.push(rows[j]);
      }
      if (other && turn) keep(st.dotTurns, turn, true);
      const actions = row.querySelector(ACTIONS);
      if (other && actions) markText(row, actions, marks);
      else marks.set(row, 'row');
      if (!other) for (const o of after) marks.set(o, 'row');
      for (const o of [rows[i - 1], ...after, rows[i + after.length + 1]]) if (o) near.add(o);
    });
    st.dotNear = near;
    for (const n of dotWatch) if (!watch.has(n)) dotRO.unobserve(n);
    for (const n of watch) if (!dotWatch.has(n)) dotRO.observe(n);
    dotWatch = watch;
    let changed = marks.size !== st.dots.size;
    if (!changed) for (const [n, v] of marks) if (st.dots.get(n) !== v || n.getAttribute(DOT) !== v) { changed = true; break; }
    if (!changed) return;
    // Лента стояла у низа — у низа и остаётся.
    const feed = scrollerOf(rows[rows.length - 1]);
    const pinned = Boolean(feed) && feed.scrollHeight - feed.scrollTop - feed.clientHeight < 2;
    for (const n of st.dots.keys()) if (!marks.has(n)) set(n, DOT, null);
    for (const [n, v] of marks) set(n, DOT, v);
    st.dots = marks;
    if (pinned) feed.scrollTop = feed.scrollHeight;
  }
  // Нужен ли проход точек: тронута строка-кандидат (короткая, с «·»), спрятанная или её соседка; пришла новая строка.
  const dotNeeds = (records) => {
    const seen = new Set();
    let removed = false;
    for (const r of records) {
      if (r.type === 'attributes') continue;
      const row = assistantRow(r.target?.nodeType === 1 ? r.target : r.target?.parentElement);
      if (row && !seen.has(row)) {
        seen.add(row);
        if (st.dots.has(row) || st.dotNear?.has(row) || [...st.dots.keys()].some((n) => row.contains(n)) || maybeDot(row)) return true;
      }
      if (r.type !== 'childList') continue;
      for (const n of r.addedNodes) {
        if (n.nodeType !== 1 || own(n)) continue;
        if (n.matches(ROW) || n.querySelector(ROW)) return true;
      }
      for (const n of r.removedNodes) {
        if (n.nodeType !== 1) continue;
        removed = true;
        if (st.dots.has(n) || n.querySelector?.(`[${DOT}]`)) return true;
      }
    }
    // Под замером и обычные строки с «·» внутри текста. Метки DOT у них нет.
    if (removed) for (const row of dotWatch) if (!row.isConnected) return true;
    return false;
  };
  const safeDots = () => { try { dotPaint(); } catch (e) { console.warn('Darhanio folds (·):', e); } };

  // Волнистая линия с временем. Время конца хода — из пропсов React ряда (мостик fiber.js, синхронно).
  // решение
  // зависело от того, что лента держит смонтированным сейчас, — память была на узле сообщения (уходит с рядом при
  // прокрутке), а «ход закончен, это его хвост» спрашивался заново у пропсов, которые меняются, когда хук продолжает
  // ход. Теперь время законченного ответа помним по id ряда (row.id из пропсов) в Map, которая переживает снятие ряда:
  // ряд встаёт из памяти сразу, и линия у законченного ответа остаётся, даже если ход потом продолжился.
  const WAVE_KEEP = 5000;
  const waveTimes = new Map(); // id ряда → время конца хода (ISO)
  const amIds = new WeakMap(); // узел сообщения → id ряда: повторно мостик не спрашиваем
  // узел сообщения законченного хода, не хвост (линии нет, мостик не спрашиваем; WF3) → строка ленты ниже в тот момент
  const amNone = new WeakMap();
  const rowNext = (row) => { const i = waveIdx.get(row); return i === undefined ? null : waveRows?.[i + 1] ?? null; };
  const keep = (map, key, value) => {
    map.delete(key);
    map.set(key, value);
    if (map.size > WAVE_KEEP) map.delete(map.keys().next().value);
  };
  const turnTime = (row, live) => {
    const am = row.querySelector('[data-cds="AssistantMessage"]');
    if (!am) return '';
    if (live) { amIds.delete(am); amNone.delete(am); } // пишется — после конца спросим заново: время конца хода сдвинется
    const known = amIds.get(am);
    if (known && waveTimes.has(known)) return waveTimes.get(known);
    if (amNone.has(am) && amNone.get(am) === rowNext(row)) return '';
    let v = null;
    try {
      am.dispatchEvent(new CustomEvent('darhanio:fiber-time', { bubbles: true }));
      const raw = am.getAttribute('data-eo-fiber-time');
      am.removeAttribute('data-eo-fiber-time');
      if (raw) v = JSON.parse(raw);
    } catch { v = null; }
    // id нет (мостик старше 6) — ключ из хода и времени: тот же ряд даст тот же ключ.
    const id = v?.id || (v?.ts ? `${turnOf(row)}|${v.ts}` : '');
    if (!id) return '';
    if (!live) amIds.set(am, id);
    /* WF3 13.12: у законченного хода запоминаем и пустой ответ ряда не-хвоста (линии нет) — на узле (amNone): раньше
       его не помнили, и каждый полный проход заново спрашивал мостик у всех таких рядов. Не в waveTimes: там предел
       WAVE_KEEP, пустые ответы вытесняли бы время хвостов. Запомненное время id (ход продолжился) проверяется
       раньше amNone — линия остаётся. Хвост без времени не запоминаем: время может прийти следующим проходом.
       Ревью WF3, п. 5: вместе с ответом помним строку ниже — ряды хода ниже сняты (правка, перегенерация), и ряд мог
       стать хвостом: строка ниже другая — мостик спрашиваем заново. */
    if (v.ended && v.tail && v.ts) keep(waveTimes, id, v.ts);
    else if (v.ended && !v.tail && !live) amNone.set(am, rowNext(row));
    return waveTimes.get(id) ?? '';
  };
  const two = (n) => String(n).padStart(2, '0');
  /* подпись линии моложе часа — «только что», «N минут назад»;
     час и больше — ЧЧ:ММ, как было; точное время — подсказкой (newMark). Минуты — по часам, как ЧЧ:ММ на линии (17:28 в
     17:29 — «1 минуту назад»): подпись сходится с подсказкой, и один таймер на границе минуты обновляет все линии (agoArm). */
  const AGO_MAX = 60; // минут: с часа — точное время
  const agoRu = (m) => {
    const a = m % 10, b = m % 100;
    return a === 1 && b !== 11 ? 'минуту' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'минуты' : 'минут';
  };
  const agoText = (at, now = Date.now()) => {
    if (typeof at !== 'number' || !Number.isFinite(at)) return null;
    const m = Math.floor(now / 60000) - Math.floor(at / 60000);
    if (m >= AGO_MAX || m < -5) return null; // впереди больше 5 минут — часы разошлись: точное время
    if (m < 1) return D.t('только что', 'just now');
    return D.t(`${m} ${agoRu(m)} назад`, m === 1 ? '1 minute ago' : `${m} minutes ago`);
  };
  // Момент заготовки «ЧЧ:ММ» — последний такой не позже ref (конец хода или «сейчас»); запас 5 минут на расход часов.
  const clockAt = (time, ref) => {
    const [h, m] = time.split(':').map(Number);
    const d = new Date(ref);
    d.setHours(h, m, 0, 0);
    if (d.getTime() > ref + 5 * 60000) d.setDate(d.getDate() - 1);
    return d.getTime();
  };
  const liveRow = (row) => row.getAttribute('data-perf-row-streaming') === 'true' || Boolean(row.querySelector(LIVE));
  /* У заготовки только часы — день берём у времени конца её хода (ряд заготовки или ряд ниже того же хода: хвост). Нет его
     (ход пишется, хвост снят прокруткой) — «сейчас», и момент помним по ходу: вкладка, открытая сутки, не примет
     вчерашние 17:28 за сегодняшние. */
  const agoSeen = new Map(); // ход|ЧЧ:ММ → { at, ts }: ts — день от конца хода, дальше не ищем
  const agoOfA = (row, time) => {
    const turn = turnOf(row);
    const key = turn ? `${turn}|${time}` : null;
    const seen = key ? agoSeen.get(key) : null;
    if (seen?.ts) return seen.at;
    const i = waveIdx.get(row);
    for (let j = i ?? -1, k = 0; j >= 0 && j < (waveRows?.length ?? 0) && k < 40; j += 1, k += 1) {
      const r = waveRows[j];
      if (j !== i && (!turn || turnOf(r) !== turn)) break;
      if (!kindOfRow(r).startsWith('assistant') || liveRow(r)) continue;
      const ts = Date.parse(turnTime(r, false));
      if (!Number.isFinite(ts)) continue;
      const at = clockAt(time, ts);
      if (key) keep(agoSeen, key, { at, ts: true });
      return at;
    }
    if (seen) return seen.at;
    const at = clockAt(time, Date.now());
    if (key) keep(agoSeen, key, { at, ts: false });
    return at;
  };
  // Коробка первого блока текста ряда — без абзаца-точки «·» (ход, законченный точкой, линию терял).
  const proseBox = (row) => {
    for (const prose of row.querySelectorAll(PROSE)) {
      if (norm(prose.textContent) === DOT_TEXT) continue;
      const block = prose.querySelector(WAVE_BLOCK);
      if (block?.parentElement) return block.parentElement;
    }
    return null;
  };
  /* замер на стенде — ход главного чата кончается
     служебной точкой «·». Точка своим абзацем в ряду с текстом (dotPaint прячет только абзац) снимала линию со всего
     ряда; точка отдельным рядом — хвост хода, а время конца хода есть только у хвоста, — и линии у хода не было вовсе.
     Теперь точка не мешает: линия — над первым текстом ряда, а у хвоста-точки — над текстом ряда выше того же хода
     (dotTail, wavePaint). Ряд-точка целиком (DOT=row, ход без текста) — по-прежнему без линии. */
  /* заготовку ищем в любом ряду ленты, кроме реплики человека и служебной метки
     (не только data-perf-row^="assistant"), и все заготовки ряда, а не первую (ряд с несколькими текстами хода).
     Линия по времени хода (B) — по-прежнему только у ответа Claude. */
  /*
     ход, начатый письмом субагента («2 субагента отправили обновления») и без вызовов инструментов, — единственный
     такой за день, и только он не встал: по всем признакам его текст лежит в ряду, который фильтр рода ряда
     (human|user|marker) отбрасывал целиком (живую ленту человека не мерили: у стенда нет подписки). Теперь заготовка
     решается по абзацу, не по роду ряда: внутри ответа Claude (AssistantMessage) — всегда линия, где бы ни стоял
     ряд; вне его — если абзац не в реплике человека и ряд не его. */
  const USER_TURN = `${NOT_ANSWER},[data-cds="UserMessage"],[data-testid="user-message"]`;
  const CLAUDE_MSG = '[data-cds="AssistantMessage"]';
  const waveRow = (n) => {
    const row = n?.closest?.(ROW);
    return row && !row.closest(NOT_ANSWER) ? row : null;
  };
  /* Живую
     ленту стенд не видит (Д3), поэтому заготовка решается только по абзацу: не в реплике человека и не в поле ввода — линия,
     какого бы рода ни была строка; и вне строки ленты (ход, который claude.ai ещё не сложил в transcript-row) — waveStray. */
  const waveRawOk = (p) => p.closest(CLAUDE_MSG) || !p.closest(USER_TURN);
  /* заготовка первой строкой абзаца, ниже — голые головы блоков «❓ Ждёт тебя
     — 0» (folds.js BARE_RE) одним абзацем через <br>. Свёртки прячут строки голов (st.blank), а textOf отдаёт их
     оригинал — заготовка не узнавалась, и под линией по времени хода оставалась сырая строка «〰… 01:16 〰…». Узнаём
     и по видимому тексту абзаца: спрятанное свёртками не в счёт. */
  const shown = (n) => (n.nodeType === 3 ? n.nodeValue
    : n.nodeType === 1 && !own(n) && !n.hasAttribute(RAW) ? [...n.childNodes].map(shown).join('') : '');
  const waveHit = (p) => WAVE_RE.exec(norm(textOf(p))) ?? WAVE_RE.exec(norm(shown(p)));
  const waveFrom = (p) => {
    // первую строку уже спрятал paint.
    // Остаток абзаца виден, а линия идёт выше его готовых плашек, даже пока пишется следующая.
    const line = st.waveLines?.get(p);
    if (!line && (!p.textContent.includes(WAVE_CHAR) || hasCode(p))) return null;
    const time = line?.time ?? waveHit(p)?.[1];
    if (!time) return null;
    let before = line?.owner ?? p;
    while (p.contains(before.previousElementSibling?.eoFold?.open ?? null)) before = before.previousElementSibling;
    if (before.previousElementSibling?.eoAnswer) before = before.previousElementSibling;
    return { rule: 'A', time, label: time, parent: before.parentElement, before, p, raw: line?.hide.length ? null : p };
  };
  const waveStray = () => {
    const out = [];
    for (const area of document.querySelectorAll(WAVE_AREA)) {
      if (area.parentElement?.closest(WAVE_AREA)) continue; // вложенная область — уже во внешней
      // У смешанного абзаца строка уже скрыта. Ищем также её перенос.
      const line = st.waveLines ? ` or br[@${RAW}]` : '';
      const it = document.evaluate(`.//p[contains(., '${WAVE_CHAR}')${line}][not(ancestor::code or ancestor::pre)]`, area, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
      for (let i = 0; i < it.snapshotLength; i++) {
        const p = it.snapshotItem(i);
        if (p.closest(ROW) || p.closest(USER_TURN) || !waveParagraph(p) || !p.parentElement || out.some((w) => w.p === p)) continue;
        const hit = waveFrom(p);
        if (hit) out.push({ ...hit, at: clockAt(hit.time, Date.now()) }); // ход ещё не в ленте — пишется сейчас
      }
    }
    return out;
  };
  let waveStrayHits = [];
  const waveOf = (row, dateLabel) => {
    if (row.hasAttribute(DOT)) return null; // ответ-точка «·» целиком — без линии
    // A: абзац-заготовка главного чата — время из его текста.
    if ((row.textContent ?? '').includes(WAVE_CHAR) || (st.waveLines && row.querySelector(`br[${RAW}]`))) {
      const hits = [];
      for (const p of row.querySelectorAll('p')) {
        if (!waveParagraph(p) || !waveRawOk(p) || !p.parentElement) continue;
        const hit = waveFrom(p);
        if (hit) hits.push({ ...hit, at: agoOfA(row, hit.time) });
      }
      if (hits.length) return hits.length > 1 ? { ...hits[0], more: hits.slice(1) } : hits[0];
    }
    if (!kindOfRow(row).startsWith('assistant')) return null;
    // B: законченный ход — над первым блоком итогового текста. Пишущийся ряд — только если его ответ уже был
    // законченным (ход продолжил хук): линия остаётся с прежним временем.
    const live = liveRow(row);
    const box = proseBox(row);
    const dotTail = !box && [...row.querySelectorAll(PROSE)].some((p) => norm(p.textContent) === DOT_TEXT);
    if (!box && !dotTail) return null;
    const ts = turnTime(row, live);
    if (!ts) return null;
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return null;
    let label = `${two(d.getHours())}:${two(d.getMinutes())}`;
    try { label = dateLabel(d); } catch {}
    // Хвост-точка — коробки нет (box null): раньше здесь читался box.children, ход падал TypeError и с ним весь проход —
    // заготовки всех ходов оставались сырой строкой, пока ряд-точка в ленте (жалоба 09.12, снимки 110–111).
    if (dotTail) return { rule: 'B', time: `${two(d.getHours())}:${two(d.getMinutes())}`, label, at: d.getTime(), dotTail: true };
    const before = [...box.children].find((k) => !k.hasAttribute(WAVE)) ?? null;
    // C: серая полоска первой строкой ответа — линия вместо неё.
    return { rule: 'B', time: `${two(d.getHours())}:${two(d.getMinutes())}`, label, at: d.getTime(), parent: box, before, raw: before?.tagName === 'HR' ? before : null };
  };
  // Строки ленты для линий — в памяти между полными проходами: весь проход собирает список заново, путь only (порция
  // текста) берёт готовый. Зачем: путь only обходил всю ленту (querySelectorAll и два closest на строку) на каждую
  // порцию текста. Проба WF2 09.12 на 4000 ходах: wavePaint за загрузку 1,2 с → 61 мс; в потоке 180 дописок main уже
  // 3,4 мс (0,7 с прежних проб — хвост загрузки на старом стенде), ветка 0,1 мс. waveIdx — место строки в списке:
  // хвосту-точке нужен ряд выше того же хода, и линии собираются в порядке ленты.
  let waveRows = null;
  let waveIdx = new Map();
  const waveRowsNow = () => {
    if (!waveRows) {
      waveRows = [...document.querySelectorAll(ROW)].filter((r) => waveRow(r) === r);
      waveIdx = new Map(waveRows.map((r, i) => [r, i]));
    }
    return waveRows;
  };
  // only — тронутые ряды (дописывание ответа): заново считаются только они, остальные берут прошлый расчёт
  // (st.waveWant — только ряды с линией), и проход идёт по рядам с линией, а не по всей ленте.
  function wavePaint(only = null) {
    if (!only) waveRows = null; // весь проход — список строк заново, как до памяти: устаревший список дальше не живёт
    const rows = waveRowsNow();
    // Догрузка будит весь проход. У тысяч подписей один язык и часовой пояс на проход.
    let fmt;
    const dateLabel = (d) => {
      fmt ||= new Intl.DateTimeFormat(D.t('ru-RU', 'en-US'), { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      return fmt.format(d);
    };
    const want = new Map();
    const turns = st.waveTurns;
    const previous = st.waveWant;
    if (!only) st.waveWant = new Map(); // весь проход — каждый ряд заново: ушедшие ряды выпадают сами
    let moved = false; // у ряда появилась линия — он встал в конец Map: порядок ленты восстановить
    for (const row of only ? only : rows) {
      // В only — только строки (waveNeeds берёт их через waveRow): нет в списке — ряд стал строкой без прихода узла
      // (у предка снят класс реплики человека, наблюдатель классы не слушает) — список устарел, весь проход.
      if (only && !waveIdx.has(row)) return wavePaint();
      // Сбой одного ряда — без линии только у него, проход идёт дальше (иначе одна ошибка гасит все линии ленты).
      let w = null;
      try { w = waveOf(row, dateLabel); } catch (e) { console.warn('Darhanio folds (〰 ряд):', e); }
      // React заменил заготовку обычным ответом на том же месте. При снятии ряда
      // из ленты сюда не заходим — память хода при прокрутке остаётся.
      if (w?.rule !== 'A' && (previous.get(row)?.rule === 'A' || w?.rule === 'B')) {
        const { id, index } = turnKey(row);
        if (index ? turns.get(id) === index : previous.get(row)?.rule === 'A') turns.delete(id);
      }
      if (!w) { st.waveWant.delete(row); continue; }
      if (only && !st.waveWant.has(row)) moved = true;
      st.waveWant.set(row, w);
    }
    if (moved) st.waveWant = new Map([...st.waveWant].sort((a, b) => waveIdx.get(a[0]) - waveIdx.get(b[0])));
    for (const [row, w] of st.waveWant) {
      // Ряд с линией ушёл в реплику человека или поле (класс предка) — список устарел, весь проход его линию снимет
      // (раньше путь only собирал строки заново и снимал её на первой же порции). Один closest на ряд с линией.
      if (only && (!row.isConnected || row.closest(NOT_ANSWER))) return wavePaint(); // ушедший ряд — запас (ревью 10.12)
      const turn = turnOf(row);
      if (w.rule === 'A' && turn) keep(turns, turn, turnKey(row).index);
      for (const m of w.more || []) want.set(m.p, m); // ещё заготовки того же ряда — ключ их абзац
      if (!w.dotTail) { want.set(row, w); continue; }
      // Хвост хода — точка: линия с его временем над текстом ближайшего ряда выше того же хода.
      if (!turn) continue;
      for (let j = waveIdx.get(row) - 1; j >= 0 && turnOf(rows[j]) === turn; j -= 1) {
        const box = kindOfRow(rows[j]).startsWith('assistant') ? proseBox(rows[j]) : null;
        if (!box) continue;
        const before = [...box.children].find((k) => !k.hasAttribute(WAVE)) ?? null;
        if (!want.has(rows[j])) want.set(rows[j], { rule: 'B', time: w.time, label: w.label, at: w.at, parent: box, before, raw: before?.tagName === 'HR' ? before : null });
        break;
      }
    }
    if (!only) waveStrayHits = waveStray(); // заготовки вне строк ленты — ключ их абзац
    for (const w of waveStrayHits) want.set(w.p, w);
    // Заготовка в другом ряду того же хода — вторая линия по B не нужна. Ходы с заготовкой помним: ряд с ней
    // лента снимает при прокрутке, и линия B у хвоста того же хода иначе появлялась и пропадала.
    for (const [row, w] of want) if (w.rule === 'B' && turns.has(turnOf(row))) want.delete(row);
    const raws = new Set([...want.values()].map((w) => w.raw).filter(Boolean));
    let changed = want.size !== st.waves.size || raws.size !== st.waveRaw.size;
    if (!changed) {
      for (const [row, w] of want) {
        const n = st.waves.get(row);
        if (!n || !n.isConnected || n.parentNode !== w.parent || n.nextElementSibling !== w.before || n.eoLabel !== w.label || n.eoAt !== (w.at ?? null)) { changed = true; break; } // подпись — исходная: «Новые, …» ставит newMark
      }
    }
    if (!changed) for (const n of raws) if (!st.waveRaw.has(n) || !n.hasAttribute(WAVE_RAW)) { changed = true; break; }
    if (!changed) return;
    // Лента стояла у низа — у низа и остаётся.
    const feed = scrollerOf(rows[rows.length - 1]);
    const pinned = Boolean(feed) && feed.scrollHeight - feed.scrollTop - feed.clientHeight < 2;
    const nodes = new Map();
    for (const [row, n] of st.waves) if (!want.has(row)) n.remove();
    for (const [row, w] of want) {
      let n = st.waves.get(row);
      if (!n) {
        n = document.createElement('div');
        n.setAttribute(WAVE, '');
        n.setAttribute('role', 'separator');
        n.append(document.createElement('span'));
      }
      // подпись и время без «Новые» — newPaint возвращает их, когда родная черта ушла
      n.eoTime = w.time;
      n.eoLabel = w.label;
      n.eoAt = w.at ?? null; // момент для «N минут назад»
      newMark(n, st.newLines?.get(n) ?? null);
      if (place(n, w.parent, w.before)) nodes.set(row, n); else n.remove();
    }
    for (const n of st.waveRaw) if (!raws.has(n)) set(n, WAVE_RAW, null);
    for (const n of raws) set(n, WAVE_RAW, '');
    st.waves = nodes;
    st.waveRaw = raws;
    newPaint();
    agoArm();
    if (pinned) feed.scrollTop = feed.scrollHeight;
  }
  /* родная
     черта claude.ai «Новые» (непрочитанное) вставала прямо над нашей линией ответа — две волны подряд. Когда между ними
     нет ничего видимого, это одна черта: наша линия с подписью «Новые · 02:01» (и «Новые, …» для читалки), родная
     спрятана (NEW_ATTR, folds.css; при выключенных волнах — видна она, наша скрыта). Классов родной черты не знаем и на
     них не опираемся: узнаём по тексту — узел, весь видимый текст которого «Новые» / «New», вне реплики человека, ответа
     Claude, кнопки и поля. Прячем только саму черту: вверх по дереву — пока у обёртки нет ничего, кроме неё (картинка,
     звук, значок рядом — обёртку не трогаем). Сообщение между ними (ход без линии, реплика, картинка, звук, значок) или
     спрятанная сторона — черты разные, как были. Круг 2 (ревью Astra и Claude): соседство пересчитывается при любом
     изменении промежутка — вставка, уход, текст, видимость (newNeeds, newSeg). */
  const NEW_RE = /^(?:Новые|New)$/;
  const NEW_ATTR = 'data-eo-wave-new';
  const NEW_XP = ".//text()[normalize-space()='Новые' or normalize-space()='New']";
  const NEW_BREAK = 'img, picture, video, audio, canvas, iframe, object, embed, hr, [role="separator"], [role="img"], svg[aria-label], '
    + 'button, [role="button"], a[href], input, select, textarea';
  D.SEL.add('lenta', {
    newHidden: '[hidden]', // спрятанный узел (запасной путь без checkVisibility)
    // внутри этого текст «Новые» — не родная черта: реплика человека (все три вида рядов), ответ Claude, наша линия,
    // кнопка, ссылка, пункт меню, вкладка, поле
    newNotLine: `${USER_TURN},${CLAUDE_MSG},${PROSE},[${WAVE}],[data-perf-row="user"],[data-perf-row="human"],button,a[href],`
      + '[role="button"],[role="menuitem"],[role="tab"],[role="option"],[role="textbox"],[contenteditable],textarea,input,label',
    // не текст между чертами: спрятанная заготовка волны и текст для читалок — заголовок «Ответ Claude» (h3.sr-only) в
    // начале каждого ответа: стоит между родной чертой и нашей линией, глазу не виден (стенд 14.12)
    newUnseen: `[${WAVE_RAW}], .sr-only, .visually-hidden, [style*="clip: rect(0"], [style*="clip-path: inset(50%)"]`,
    // видимая вещь между чертами — черты разные: картинка, звук, видео, рамка, черта, значок без текста (кнопка, значок с
    // именем); у обёртки черты — та же причина не подниматься выше (её прятать нельзя)
    newBreak: NEW_BREAK,
    newStuff: `${NEW_BREAK}, svg`, // то же и любой svg (значок или волна-украшение — решает iconSvg)
    newWave: `[${WAVE}]`, // наша линия
  });
  const { SEL } = D;
  // Видим ли узел. display: contents — без коробки, checkVisibility у него всегда false (стенд 14.12: обёртка Prose линии —
  // div.contents) — спрашиваем ближайшего предка с коробкой. Запасной путь (jsdom, старый Chrome) — [hidden] и
  // display: none по цепочке предков.
  const shownEl = (el) => {
    while (el.parentElement && getComputedStyle(el).display === 'contents') el = el.parentElement;
    if (el.checkVisibility) return el.checkVisibility({ visibilityProperty: true });
    if (el.closest(SEL.newHidden)) return false;
    for (let n = el; n; n = n.parentElement) if (getComputedStyle(n).display === 'none') return false;
    return true;
  };
  // svg без имени: значок (квадратный, от 10 px) — вещь; волна-украшение черты (широкая и низкая) — нет.
  const iconSvg = (n) => {
    if (n.localName !== 'svg') return false;
    const r = n.getBoundingClientRect();
    return r.height >= 10 && r.width <= r.height * 3;
  };
  const isBreak = (n) => (n.matches(SEL.newBreak) || iconSvg(n)) && shownEl(n);
  // Есть ли в box вне el видимая вещь (картинка, звук, значок) — тогда box не только черта.
  const hasStuff = (box, el) => [...box.querySelectorAll(SEL.newStuff)].some((n) => !el.contains(n) && isBreak(n));
  // Узел родной черты «Новые» для текстового узла t (или null): от подписи вверх, пока у обёртки тот же текст и нет
  // ничего видимого, кроме черты.
  const newLineOf = (t) => {
    const v = norm(t.nodeValue);
    let el = t.parentElement;
    if (!NEW_RE.test(v) || !el || el.closest(SEL.newNotLine)) return null;
    for (let up = el.parentElement; up && !up.matches(WAVE_AREA) && norm(up.textContent) === v && !hasStuff(up, el); up = up.parentElement) el = up;
    return el;
  };
  // Первая видимая вещь после родной черты: наша линия (её обёртка видна) — она; текст, картинка, значок — null.
  const waveAfter = (line, area) => {
    const it = document.createTreeWalker(area, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    it.currentNode = line;
    for (let n = it.nextNode(), k = 0; n && k < 400; n = it.nextNode(), k += 1) {
      if (line.contains(n)) continue;
      if (n.nodeType === 3) {
        if (norm(n.nodeValue) && n.parentElement && !n.parentElement.closest(SEL.newUnseen) && shownEl(n.parentElement)) return null;
        continue;
      }
      if (n.hasAttribute(WAVE)) return n.parentElement && shownEl(n.parentElement) ? n : null; // волны выключены — CSS, не здесь
      if (isBreak(n)) return null;
    }
    return null;
  };
  // Наша линия: подпись и время — с «Новые», когда рядом родная черта line, иначе исходные (wavePaint: eoTime, eoLabel).
  const newMark = (w, line) => {
    const word = line ? norm(line.textContent) : '';
    const span = w.firstElementChild;
    if (span && w.eoTime != null) {
      const time = agoText(w.eoAt) ?? w.eoTime; // моложе часа — «N минут назад»
      set(span, 'data-eo-wave-time', word ? `${word} · ${time}` : time);
      set(span, 'title', w.eoLabel ?? w.eoTime); // точное время при наведении (folds.css: подпись ловит мышь)
    }
    if (w.eoLabel != null) set(w, 'aria-label', word ? `${word}, ${w.eoLabel}` : w.eoLabel);
  };
  /* «N минут назад» — один таймер на все линии, на границе минуты. Нет линий моложе часа или вкладка скрыта — не
     заводим; вернулась — подписи сразу свежие (agoWake, слушатель в feat/folds-start.js). */
  let agoTimer = 0;
  const agoStop = () => { clearTimeout(agoTimer); agoTimer = 0; };
  const agoArm = () => {
    if (agoTimer || signal.aborted || document.hidden) return;
    const now = Date.now();
    for (const n of st.waves.values()) {
      if (agoText(n.eoAt, now) == null) continue;
      agoTimer = setTimeout(agoTick, 60000 - (now % 60000) + 50);
      return;
    }
  };
  function agoTick() {
    agoStop();
    if (signal.aborted || document.hidden) return;
    for (const n of st.waves.values()) newMark(n, st.newLines?.get(n) ?? null);
    agoArm();
  }
  const agoWake = () => (document.hidden ? agoStop() : agoTick());
  // Снять слияние со всех пар (стоп свёрток, уборка): метка с родной черты, подпись линии — исходная.
  const newClear = () => {
    for (const [w, line] of st.newLines ?? []) { line.removeAttribute(NEW_ATTR); newMark(w, null); }
    st.newLines = new Map();
    st.newCand = [];
  };
  function newPaint() {
    const was = st.newLines ?? new Map();
    // своя метка прячет родную — без неё видимость черты честная (атрибут вне фильтра наблюдателя: петли нет)
    for (const line of was.values()) line.removeAttribute(NEW_ATTR);
    const want = new Map(); // наша линия → родная черта
    const cand = []; // все родные черты (и спрятанные): промежуток до линии — newNeeds
    for (const area of document.querySelectorAll(WAVE_AREA)) {
      if (area.parentElement?.closest(WAVE_AREA)) continue; // вложенная область — уже во внешней
      const it = document.evaluate(NEW_XP, area, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
      let waves = null;
      for (let i = 0; i < it.snapshotLength; i++) {
        const line = newLineOf(it.snapshotItem(i));
        if (!line || cand.some((c) => c.line === line)) continue;
        const w = shownEl(line) ? waveAfter(line, area) : null;
        waves ??= [...area.querySelectorAll(SEL.newWave)];
        const stop = w ?? waves.find((x) => line.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING) ?? null;
        cand.push({ line, area, stop });
        if (w && !want.has(w)) want.set(w, line);
      }
    }
    for (const [w, line] of was) if (want.get(w) !== line) newMark(w, null);
    for (const [w, line] of want) { line.setAttribute(NEW_ATTR, ''); newMark(w, line); }
    st.newLines = want;
    st.newCand = cand;
  }
  // Промежуток родной черты: от неё до её линии (или следующей линии области, нет — до конца области).
  const newSeg = (c) => {
    const r = document.createRange();
    r.setStartAfter(c.line);
    if (c.stop?.isConnected) r.setEndBefore(c.stop); else r.setEnd(c.area, c.area.childNodes.length);
    return r;
  };
  const newHas = (n) => (n.nodeType === 3 ? NEW_RE.test(norm(n.nodeValue))
    : n.nodeType === 1 && !own(n) && /Новые|New/.test(n.textContent ?? '')
      && Boolean(document.evaluate(NEW_XP, n, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue));
  // Нужен ли проход newPaint: пришла черта «Новые» (и внутри большого узла), ушла черта или её линия, в промежутке между
  // ними что-то появилось, ушло, сменило текст или видимость (hidden, style, class — их наблюдатель шлёт, пока черты
  // есть: newWatch, feat/folds-start.js).
  const newNeeds = (records) => {
    const cand = st.newCand ?? [];
    if (cand.some((c) => !c.line.isConnected || (c.stop && !c.stop.isConnected))) return true;
    let segs = null;
    const inSeg = (n) => (segs ??= cand.map((c) => [c, newSeg(c)])).some(([c, r]) => c.line.contains(n) || r.intersectsNode(n));
    const atSeg = (parent, next) => (segs ??= cand.map((c) => [c, newSeg(c)])).some(([, r]) => {
      try { return r.isPointInRange(parent, next ? [...parent.childNodes].indexOf(next) : parent.childNodes.length); } catch { return false; }
    });
    for (const r of records) {
      const t = r.target;
      if (!t || own(t.nodeType === 1 ? t : t.parentElement)) continue;
      if (r.type === 'characterData') {
        if (NEW_RE.test(norm(t.nodeValue)) || (cand.length && inSeg(t))) return true;
        continue;
      }
      if (r.type === 'attributes') {
        if (cand.length && t.isConnected && cand.some((c) => c.area.contains(t) && c.area !== t) && inSeg(t)) return true;
        continue;
      }
      for (const n of r.addedNodes) if (newHas(n) || (cand.length && n.isConnected && !own(n) && inSeg(n))) return true;
      for (const n of r.removedNodes) if (n.nodeType === 1 && n.hasAttribute(NEW_ATTR)) return true;
      if (cand.length && r.removedNodes.length && t.isConnected && atSeg(t, r.nextSibling?.parentNode === t ? r.nextSibling : null)) return true;
    }
    return false;
  };
  // Есть ли родные черты — наблюдатель слушает видимость (hidden, style, class) только тогда (feat/folds-start.js).
  const newWatch = () => (st.newCand?.length ?? 0) > 0;
  // Нужен ли проход линий: пришёл или ушёл ряд или узел в ряду Claude (свои вставки — мимо, иначе петля; ушедший свой —
  // да: React перерисовал коробку), изменился текст с «〰» или спрятанного абзаца, ход закончился (data-is-streaming).
  // Ответ: null — не нужен, true — весь проход, Set — только эти ряды. Пришла или ушла строка — ещё и список строк
  // waveRows устарел: поэтому записи читаются до конца и после «весь проход» (строка могла прийти дальше в той же пачке).
  const waveRowsMoved = (r) => {
    if (r.type !== 'childList') return false;
    for (const n of r.removedNodes) if (n.nodeType === 1 && (n.matches(ROW) || n.querySelector(ROW))) return true;
    for (const n of r.addedNodes) if (n.nodeType === 1 && !own(n) && (n.matches(ROW) || n.querySelector(ROW))) return true;
    return false;
  };
  const waveNeeds = (records) => {
    const only = new Set();
    let all = false;
    for (const r of records) {
      if (waveRowsMoved(r)) { waveRows = null; return true; }
      if (all) return true; // весь проход сам собирает список строк заново (wavePaint(null)) — дальше читать незачем
      if (r.type === 'attributes') { all = true; continue; }
      const target = r.target?.nodeType === 1 ? r.target : r.target?.parentElement;
      if (!target) continue;
      const row = waveRow(target);
      const p = target.closest('p');
      if (p && (st.waveLines?.has(p) || p.hasAttribute(WAVE_RAW) || (p.textContent ?? '').includes(WAVE_CHAR)
          || st.waves.has(p) || (row && st.waveWant.get(row)?.p === p))) {
        if (row) only.add(row);
        else if (!p.closest(ROW) && p.closest(WAVE_AREA)) all = true; // вне строки ленты (waveStray) — весь проход
      }
      if (r.type === 'characterData') continue;
      for (const n of r.removedNodes) {
        if (n.nodeType !== 1) continue;
        if (row) only.add(row);
        else if (own(n) || st.waveRaw.has(n) || st.waves.has(n) || n.querySelector(`[${WAVE}]`)) all = true;
      }
      const added = [...r.addedNodes].filter((n) => n.nodeType === 1 ? !own(n) : n.nodeType === 3 && (n.nodeValue ?? '').includes(WAVE_CHAR));
      if (!added.length) continue;
      if (row) only.add(row);
      else if (target.closest(WAVE_AREA) && added.some((n) => (n.textContent ?? '').includes(WAVE_CHAR))) all = true; // waveStray
    }
    return all || (only.size ? only : null);
  };
  const safeWaves = () => { try { wavePaint(); } catch (e) { console.warn('Darhanio folds (〰):', e); } };

  // Цены в таблицах — одной строкой. CSS по тексту не отличит цену от фразы: ячейка с ценой (число с валютой,
  // единицей или разрядами через пробел) получает метку NOWRAP; ячейка, где число — часть фразы (длиннее NOWRAP_MAX или
  // больше NOWRAP_WORDS слов), — нет: таблица не разъезжается вширь. Текст React не трогаем — только атрибут на td/th.
  // Таблица, что ещё пишется (внутри [data-is-streaming], без метки — последняя, пока видна «Стоп»), ждёт конца потока;
  // готовая переразмечается, только когда сменились число строк или текст последней строки.
  const NOWRAP = 'data-eo-nowrap';
  const NOWRAP_MAX = 32;
  const NOWRAP_WORDS = 2;
  const NOWRAP_MONEY_RE = /[$€£¥₽₸₴₼₾]|(?<![\p{L}])(?:руб|р|тг|тенге|сум|usd|eur|kzt|rub|долл|евро)\.?(?![\p{L}])/iu;
  const NOWRAP_UNIT_RE = /\d\s?(?:%|(?:шт|кг|г|л|мл|м|см|мм|км|кВт|Вт|В|А|мАч|ч|мин|сек|мес|дн|ГБ|МБ|ТБ|GB|MB|TB|kW|W|бар|атм)\.?(?![\p{L}]))/iu;
  const NOWRAP_GROUP_RE = /\d[\s\u00a0\u202f]\d{3}(?!\d)/u;
  // Слова, что не делают ячейку фразой: валюта, единицы, «от/до/за/по».
  const NOWRAP_QUIET_RE = /^(?:от|до|за|по|около|руб|тг|тенге|сум|usd|eur|kzt|rub|долл|евро|шт|кг|мл|см|мм|км|квт|вт|мач|мин|сек|мес|дн|гб|мб|тб|gb|mb|tb|kw|бар|атм)$/iu;
  const nowrap = { marked: new Set(), seen: new WeakMap() };
  const nowrapCell = (raw) => {
    const text = norm(raw);
    if (!text || text.length > NOWRAP_MAX || !/\d/.test(text)) return false;
    if (!NOWRAP_MONEY_RE.test(text) && !NOWRAP_UNIT_RE.test(text) && !NOWRAP_GROUP_RE.test(text)) return false;
    const words = (text.match(/\p{L}{2,}/gu) ?? []).filter((w) => !NOWRAP_QUIET_RE.test(w));
    return words.length <= NOWRAP_WORDS;
  };
  // Подпись таблицы: число строк и длина текста последней — дёшево, без обхода всех ячеек.
  const tableSign = (table) => {
    const rows = table.rows ?? table.querySelectorAll('tr');
    return `${rows.length}:${String(rows[rows.length - 1]?.textContent ?? '').length}`;
  };
  function tablePaint() {
    const tables = [...document.querySelectorAll('table')];
    const streaming = tables.length ? [...document.querySelectorAll(LIVE)] : [];
    const last = tables.length && !streaming.length && document.querySelector(STOP) ? tables[tables.length - 1] : null;
    for (const table of tables) {
      if (table === last || streaming.some((m) => m.contains(table)) || table.closest('[contenteditable="true"]')) continue;
      const sign = tableSign(table);
      if (nowrap.seen.get(table) === sign) continue;
      nowrap.seen.set(table, sign);
      for (const cell of table.querySelectorAll('td,th')) {
        const want = nowrapCell(cell.textContent);
        if (want === cell.hasAttribute(NOWRAP)) continue;
        if (want) { cell.setAttribute(NOWRAP, ''); nowrap.marked.add(cell); } else { cell.removeAttribute(NOWRAP); nowrap.marked.delete(cell); }
      }
    }
    for (const cell of nowrap.marked) if (!cell.isConnected) nowrap.marked.delete(cell);
  }
  // Нужен ли проход таблиц: тронута таблица, пришла таблица или строка, снялась метка потока, ушла кнопка «Стоп».
  const NOWRAP_SEL = `[${NOWRAP}]`;
  const tableNeeds = (records) => {
    for (const r of records) {
      if (r.type === 'attributes') { if (r.attributeName === 'data-is-streaming') return true; continue; }
      const target = r.target?.nodeType === 1 ? r.target : r.target?.parentElement;
      if (target?.closest('table')) return true;
      if (r.type !== 'childList') continue;
      for (const n of r.addedNodes) if (n.nodeType === 1 && (n.tagName === 'TABLE' || n.tagName === 'TR' || n.querySelector('table'))) return true;
      for (const n of r.removedNodes) if (n.nodeType === 1 && (n.matches(STOP) || n.querySelector(STOP) ||
          (nowrap.marked.size && !n.isConnected && n.querySelector(NOWRAP_SEL)))) return true;
    }
    return false;
  };
  const safeTables = () => { try { tablePaint(); } catch (e) { console.warn('Darhanio folds (таблицы):', e); } };

  Object.defineProperties(D.folds, Object.getOwnPropertyDescriptors({
    scrollerOf, dotRO, dotPaint, dotNeeds, safeDots, wavePaint, waveNeeds, safeWaves, NOWRAP, nowrap, tablePaint,
    tableNeeds, safeTables, newPaint, newNeeds, newWatch, newClear, NEW_ATTR, agoText, agoWake, agoStop,
    get waveRows() { return waveRows; }, set waveRows(v) { waveRows = v; },
    get waveIdx() { return waveIdx; }, set waveIdx(v) { waveIdx = v; },
  }));
})();
