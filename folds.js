// folds.js — свёртки <details> в ответах Claude: вход и ядро — стоп старой копии, свой CSS, имена атрибутов, память выбора, разбор сырых тегов.
// Перенос под claude.ai/code.
//
// Части (порядок манифеста — после core/start.js): folds.js — ядро; feat/folds-whole.js — «Развернуть / Свернуть»;
// feat/folds-ans.js — ответы щелчком «да / нет»; feat/folds-feed.js — ответ-точка,
// волнистая линия, цены в таблицах; feat/folds-paint.js — проход разметки paint; feat/folds-start.js — наблюдатель,
// нажатия, Esc, запуск и стоп. Вид — folds.css.
// Разделы: — (часть раздела выше по манифесту).
// Стили: folds.css.
// Опоры: D.t.
// Зовут: feat/folds-paint.js ×34, feat/folds-feed.js ×29, feat/folds-start.js ×20, feat/folds-ans.js ×14,
//   feat/folds-whole.js ×8.
// Отдаёт D.folds: ac, signal, st, HEAD, LABEL, RAW, BODY, FLAT, ATTRS, DEEP, deep, EMPTY, emptyOf, ALL, ALL_END,
//   ALL_MIN, WAITS, WAIT_RE, ANS, ANS_ITEM, ANS_OPT, WAVES, ANSWER, NOT_ANSWER, LIVE, STOP, LINE, ROW, ENTRY, PROSE,
//   ACTIONS, MEDIA, DOT, DOT_TEXT, WAVE, WAVE_RAW, WAVE_CHAR, WAVE_RE, WAVE_BLOCK, load, save, remember, known,
//   chosen, norm, own, set, valueOf, textOf, rawOf, bareOf, edgesOf, within, answers, liveOf, find, makeHead, place,
//   BARE_RE, waveParagraph, WAVE_AREA, hasCode, turnKey.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   claude.ai/code сырой HTML в ответе не рисует: теги видны текстом. Каждая строка-тег — отдельный <p>
//   (`<p>&lt;details&gt;&lt;summary&gt;…&lt;/summary&gt;</p>`, `<p>&lt;/details&gt;</p>`), а без пустой строки
//   перед тегом — строкой соседнего абзаца или пункта после <br>: `<p>текст<br>&lt;/details&gt;</p>`,
//   `<li>пункт<br>&lt;/details&gt;</li>`, `<p>&lt;details&gt;<br>&lt;summary&gt;…</p>`.
//   Узлы React не переносим и не пересоздаём (лента дописывается по частям): перед открытием встаёт свой заголовок
//   role=button (подпись — из атрибута, в копию не идёт), сырые теги прячутся (целый <p> — атрибутом, строка абзаца —
//   пустым текстом узла, при снятии текст возвращается), узлы между тегами — меткой closed|open. По умолчанию закрыто,
//   `<details open>` — открыто. Вложенные — стеком. Ответ ещё пишется — свёртка встаёт сразу на открытии и прячет
//   всё после него; в законченном ответе тег без пары не трогаем. Нажатие, Enter, пробел — открыть/закрыть,
//   ⌥-нажатие — все свёртки ответа, Esc — закрыть открытую под фокусом.
//   Выбор человека держится, пока он сам не переключит: ключ — id хода Claude в строке ленты + подпись + номер свёртки с этой подписью в ответе (тело в
//   ключ не входит — дописывание и перерисовка его не меняют), запасной — по началу текста ответа; выбор лежит в
//   sessionStorage по пути чата — переживает перерисовку, виртуальную ленту, смену чата туда-обратно и перезапуск
//   folds.js при автообновлении расширения.
//   Ответ Claude, весь видимый текст которого — «·» (служебный молчаливый ход), не виден: строка ленты на месте, высота 0.
//   Ответы Claude делит жёлтая волнистая линия с временем посередине: свой узел перед итоговым текстом хода, время — только в атрибуте (в копию
//   не идёт). Абзац-заготовка главного чата «〰〰〰 15:28 〰〰〰» прячется, линия встаёт с его временем; иначе у законченного
//   хода — время конца хода из данных страницы (fiber.js, «darhanio:fiber-time»); серая полоска <hr> первой строкой
//   ответа прячется — линия встаёт вместо неё. У пишущегося хода и ответа-точки линии нет.
//   - распил-2 (10.12): 1613 строк одной обёртки разнесены по подсистемам (части выше), переносом без правок.
//     Здесь — то, на что опираются все части: словарь атрибутов, st, разбор тегов и поиск свёрток (find). Файл в
//     корне под прежним именем: его знают background.js (список автообновления), shared/consts.js (протокол
//     darhanio:folds-stop) и тесты; новичок ищет «свёртки» по имени.
//   - связь частей — D.folds (здесь «D.folds ??= {}»), в каждой части — «const {…} = D.folds; // <файл>».
// Камни:
//   - свой стоп и свой signal: новая копия шлёт darhanio:folds-stop первой строкой, старая (feat/folds-start.js)
//     снимает всё своё. Это не D.signal — свёртки исторически жили без D и гасятся отдельно.
//   - свой CSS: folds.css грузится fetch в свой <style id="darhanio-folds-css">, не через core/css.js.
//   - опоры claude.ai (ANSWER, ROW, ENTRY, LIVE, STOP, PROSE, ACTIONS) — здесь, не в D.SEL.
//   - узлы React не переносим и не пересоздаём: свои узлы и атрибуты, текст строки-тега — пустым nodeValue.
// Проверка: tools/test/zones/lenta/svertki.js, tools/test/zones/zakladki/prevyu.js; снимки зон lenta и zakladki.
(() => {
  const D = globalThis.Darhanio;
  D.folds ??= {}; // место частей свёрток (feat/folds-*.js) — в одной копии скрипта
  // Копия от прошлой загрузки расширения (автообновление разработчика) выключается — работает новая.
  document.dispatchEvent(new CustomEvent('darhanio:folds-stop'));
  const ac = new AbortController();
  const signal = ac.signal;

  fetch(chrome.runtime.getURL('folds.css'))
    .then((r) => r.text())
    .then((css) => {
      if (signal.aborted) return;
      document.getElementById('darhanio-folds-css')?.remove();
      const st = document.createElement('style');
      st.id = 'darhanio-folds-css';
      st.textContent = css;
      document.documentElement.append(st);
    })
    .catch(() => {});

  const HEAD = 'data-eo-fold-head';   // свой заголовок: closed | open
  const LABEL = 'data-eo-fold-label'; // подпись заголовка (::after)
  const RAW = 'data-eo-fold-raw';     // абзац сырого тега — спрятан
  const BODY = 'data-eo-fold-body';   // узел тела: closed (спрятан) | open
  const FLAT = 'data-eo-fold-flat';   // тело свёртки со вложенными — без своей полосы
  const LONG = 'data-eo-fold-long';   // узел под кнопкой свёрнутого ответа: closed (спрятан)
  const ATTRS = [RAW, BODY, FLAT, LONG];
  /* Ступени вложенности. Головы и узлы тела стоят рядом, не друг в друге: отступ глубины сам не складывается
     (уровни 2 и 3 были на одном отступе, текст уровня 4 — левее подписи своей головы). Глубину считает find (f.depth —
     среди свёрток того же родителя: внутри пункта списка или цитаты отступ родителя даёт сама страница), проход paint
     кладёт её CSS-переменной DEEP в style узла: голова — глубина своей свёртки (0 — верхняя), узел тела — глубина самой
     внутренней свёртки, в чьём он теле, + 1. Отступ — folds.css, «Ступени». Переменная, а не атрибут: глубина без
     предела, а attr() с числом есть только в новом Chrome. */
  const DEEP = '--eo-fold-d';
  const deep = (n, value) => {
    const s = n.style;
    if (!s) return;
    if (value == null) {
      if (!s.getPropertyValue(DEEP)) return;
      s.removeProperty(DEEP);
      if (!s.length) n.removeAttribute('style'); // узел React — без пустого style
    } else if (s.getPropertyValue(DEEP) !== String(value)) s.setProperty(DEEP, String(value));
  };

  // Пустая свёртка — «— 0» в подписи («❗ ЖДЁТ ТЕБЯ — 0», «💬 ОТВЕЧАЮ — 0»): всегда открыта, без ▸/▾ и без отклика на
  // нажатие и клавиши; строку «Развернуть / Свернуть» не считает.
  const EMPTY = 'data-eo-fold-empty';
  // У обеих плашек ноль бывает без пробела перед тире.
  const EMPTY_RE = /[—–-]\s*0$/u; // «— 0» и «—0»: тот же ноль, что принимает BARE_RE (не «— 10»)
  // Голая голова или пустая свёртка одной строкой (whole) без тела и без свёрток-детей (subs, find) — пустая.
  // При снятии пунктов могут остаться заголовок и пустой список. У них тоже нечего раскрывать.
  const isList = (n) => n.tagName === 'OL' || n.tagName === 'UL';
  const emptyOf = (f) => EMPTY_RE.test(f.title) || Boolean((f.bare || f.whole) && !f.subs && !f.body?.some((n) =>
    isList(n) ? n.childElementCount : !n.matches(HEADING)));
  // Строка «Развернуть · Свернуть» над свёртками ответа с двумя свёртками и больше (
  // ): bar — строка, open | close — её кнопки; ALL_END — нижняя.
  const ALL = 'data-eo-fold-all';
  const ALL_END = 'data-eo-fold-all-end';
  const ALL_MIN = 2;
  // Кнопки «Свернуть ответ» и копии «Ждёт тебя» над свёрнутым ответом нет:
  // WAITS и LONG — только чтобы при старте снять их у прошлой копии скрипта (feat/folds-start.js, ATTRS).
  const WAITS = 'data-eo-asum';            // прежняя копия «Ждёт тебя»
  // «Ждёт тебя» с 16.12 — «❓ Вопросы — N»: ответы
  // щелчком и счёт пунктов голой головы — у обеих; «Вопросы» — только головой блока: слово и «— N» или ничего.
  const WAIT_RE = /^[^\p{L}\p{N}]*(?:Жд[её]т\s+тебя(?![\p{L}])|Вопросы(?=\s*(?:[—–-]\s*\d|$)))/iu;
  // Ответы щелчком: свои кнопки «да» / «нет» пункта, голова-свёртка пункта с ними, вариант пункта (li ответа).
  const ANS = 'data-eo-ans';
  const ANS_ITEM = 'data-eo-ans-item';
  const ANS_OPT = 'data-eo-ans-opt';
  const HEADING = 'h1,h2,h3,h4,h5,h6,[role="heading"]';
  const WAVES = '[data-eo-wave],[data-eo-wave-raw]'; // линия между ответами стоит первой — строка под ней
  // Ответ Claude — внешний из совпадений; реплика человека и поле ввода — мимо. Копия ленты в превью закладки и в
  // миниатюре окна закладок (.eo-bm-prev-live, feat/bookmarks.js bmFragNode) — тоже мимо: в ней уже наши головы и строка
  // «Развернуть».
  const ANSWER = '[data-cds="AssistantMessage"],[data-testid="transcript-row"][data-perf-row^="assistant"],[data-testid="assistant-message"],.font-claude-response';
  const NOT_ANSWER = '.epitaxy-user-turn,.epitaxy-prompt,[contenteditable="true"],.eo-bm-prev-live';
  const LIVE = '[data-is-streaming="true"]';
  const STOP = '[data-testid="code-prompt-stop"],[data-testid="chat-input-stop"]';
  const LINE = 'p,li';
  const KEY_CHARS = 60;
  const ROW = '[data-testid="transcript-row"]';
  const ENTRY = '[data-epitaxy-entry],[data-turn-key]'; // id хода (msg_…) на строке ленты
  const PROSE = '[data-cds="Prose"]';
  const ACTIONS = '[data-cds="MessageActions"]';
  const MEDIA = 'img,video,canvas,iframe,audio,svg';
  const DOT = 'data-eo-dot'; // ответ-точка: row (строка целиком) | text (текст, панель хода остаётся)
  const DOT_TEXT = '·';
  const WAVE = 'data-eo-wave';         // свой узел: волнистая линия с временем
  const WAVE_RAW = 'data-eo-wave-raw'; // абзац-заготовка «〰… ЧЧ:ММ 〰…» или <hr> первой строкой — спрятан
  const WAVE_CHAR = '〰';
  const WAVE_RE = /^(?:〰\ufe0f?){3,}\s*(\d{1,2}:\d{2})\s*(?:〰\ufe0f?){3,}$/;
  const WAVE_AREA = '[data-epitaxy-behind-title-bar="scroller"],[data-perf-region="transcript"]';
  const WAVE_BLOCK = 'p,ul,ol,pre,hr,h1,h2,h3,h4,h5,h6,table,blockquote';
  const STORE = 'darhanio-folds-open:';
  const STORE_MAX = 400;

  // Пустая свёртка одной строкой «<details><summary>❓ Ждёт тебя — 0</summary></details>» — открытие с whole.
  const OPEN_RE = /^<details(\s+open(?:\s*=\s*["']?[^"'>]*["']?)?)?\s*>\s*(?:<summary>((?:(?!<\/?(?:summary|details)\b)[\s\S])*?)<\/summary>)?(\s*<\/details>)?$/i;
  const SUMMARY_RE = /^<summary>((?:(?!<\/?(?:summary|details)\b)[\s\S])*?)<\/summary>$/i;
  const CLOSE_RE = /^<\/details>$/i;
  /* главный чат пишет головы блоков ответа и без тегов —
     голой строкой «❓ Ждёт тебя — 0», «💬 Отвечаю — 4» (образец SkilZZZ/templates/otvet-glavnogo-chata.md так их и
     показывает), сразу под строкой «〰… ЧЧ:ММ 〰…» одним абзацем. Такая строка — голова свёртки без </details>: тело —
     до следующей такой головы или конца (find); заголовок кончает тело, только когда в нём уже N пунктов.
     Строго: значок, слово блока и «— N», вся строка. С 16.12 ещё «🟢 Делаем — N» и «❓ Вопросы — N» (слово 17:59). */
  const BARE_RE = /^[^\p{L}\p{N}\s<]+\s*(?:Делаем|Вопросы|Жд[её]т\s+тебя|Отвечаю|Делаю|В\s+работе|Висит)\s*[—–-]\s*\d+$/iu;

  // Выбор человека: ключ → открыта ли; по пути чата в sessionStorage вкладки (перезапуск folds.js его не теряет).
  const load = (path) => {
    try {
      const raw = JSON.parse(sessionStorage.getItem(STORE + path) || '[]');
      return new Map((Array.isArray(raw) ? raw : []).filter((e) => Array.isArray(e) && typeof e[0] === 'string').map(([k, v]) => [k, Boolean(v)]));
    } catch { return new Map(); }
  };
  const st = { path: location.pathname, open: load(location.pathname), heads: new Map(), marked: new Set(), blank: new Map(), pending: 0, dots: new Map(), waves: new Map(), waveRaw: new Set(), waveWant: new Map(), waveTurns: new Map(), dotTurns: new Map() };
  const save = () => {
    try { sessionStorage.setItem(STORE + st.path, JSON.stringify([...st.open].slice(-STORE_MAX))); } catch { /* полно или запрещено — живёт в памяти */ }
  };
  const remember = (f, value) => {
    for (const k of [f.key, f.alias]) { st.open.delete(k); st.open.set(k, value); }
  };
  const known = (f) => st.open.has(f.key) || st.open.has(f.alias);
  const chosen = (f) => (st.open.has(f.key) ? st.open.get(f.key) : st.open.get(f.alias));
  // Поля сверх литерала st — отдельно от него (литерал правит и main: слияние без конфликта).
  st.bars = new Map(); st.ends = new Map(); // ответ → верхняя / нижняя строка «Развернуть · Свернуть»
  st.ans = new Map(); st.ansOpt = new Set(); st.ansWait = false; // пункт → кнопки «да / нет»; варианты; раздел в пишущемся ответе
  const norm = (v) => String(v ?? '').replace(/[\u200b\ufeff]/g, '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  const own = (n) => Boolean(n?.hasAttribute?.(HEAD) || n?.hasAttribute?.(WAVE) || n?.hasAttribute?.(ALL) || n?.hasAttribute?.(ANS));
  const set = (n, name, value) => {
    if (value == null) { if (n.hasAttribute(name)) n.removeAttribute(name); }
    else if (n.getAttribute(name) !== value) n.setAttribute(name, value);
  };

  const tagOf = (value) => {
    const text = norm(value);
    if (!text.startsWith('<')) return null;
    let hit = OPEN_RE.exec(text);
    if (hit) return { kind: 'open', start: Boolean(hit[1]), title: hit[2] ?? null, whole: Boolean(hit[3]) };
    hit = SUMMARY_RE.exec(text);
    if (hit) return { kind: 'summary', title: hit[1] };
    return CLOSE_RE.test(text) ? { kind: 'close' } : null;
  };
  const bareTag = (value) => {
    const text = norm(value);
    return BARE_RE.test(text) ? { kind: 'open', start: false, title: text, bare: true, n: Number(/\d+$/.exec(text)[0]) } : null;
  };
  // Текст узла, как его дал React: спрятанный нами — по оригиналу.
  const valueOf = (n) => {
    const value = String(n.nodeValue ?? '');
    const saved = st.blank.get(n);
    if (!saved) return value;
    if (!value) return saved;
    // в смешанном абзаце за вводной скрыта только подпись. appendData('2') у
    // обнулённой «Отвечаю — 1» дописывает цифру к её оригиналу. Новая полная строка заменяет его.
    return st.pending && n === n.parentNode?.lastChild && st.waveLines?.has(n.parentNode)
      && /^\d+$/.test(value) && bareTag(saved) ? saved + value : value;
  };
  const blanked = (n) => st.blank.size > 0 && [...n.childNodes].some((k) => k.nodeType === 3 && k.nodeValue === '' && st.blank.has(k));
  const textOf = (n) => {
    if (n?.nodeType === 3) return valueOf(n);
    if (!st.blank.size || ![...st.blank.keys()].some((t) => n?.contains?.(t))) return n?.textContent ?? '';
    let out = '';
    for (const k of n.childNodes) out += k.nodeType === 1 || k.nodeType === 3 ? textOf(k) : '';
    return out;
  };
  // Сырой <p>: весь текст — тег, без кода внутри (`<details>` в строке кода — не тег).
  const hasCode = (n) => Boolean(n.querySelector('code'));
  const plainP = (n) => n?.tagName === 'P' && !hasCode(n) && !blanked(n);
  const waveParagraph = (p) => !p.closest('code,pre,table');
  const rawOf = (n) => (plainP(n) ? tagOf(n.textContent) : null);
  // Абзац — голая голова блока (BARE_RE): только для find, остальные читатели тегов её не видят.
  const bareOf = (n) => (plainP(n) ? bareTag(n.textContent) : null);
  // Строки абзаца (пункта) — прямые дети между прямыми <br>.
  const linesOf = (p) => {
    const lines = [{ nodes: [], br: null }];
    for (const n of p.childNodes) {
      if (n.nodeType === 1 && n.tagName === 'BR') lines.push({ nodes: [], br: n });
      else if (n.nodeType === 3 || (n.nodeType === 1 && !own(n))) lines[lines.length - 1].nodes.push(n);
    }
    return lines;
  };
  const lineText = (line) => {
    let text = '';
    for (const n of line.nodes) {
      if (n.nodeType === 3) { text += valueOf(n); continue; }
      if (n.tagName === 'CODE' || hasCode(n)) return null;
      text += n.textContent ?? '';
    }
    return text;
  };
  // Строки-теги в начале (голова) и в конце (хвост) абзаца; все строки — теги — всё хвостом.
  const edgesOf = (p, bare = false) => {
    if ((p?.tagName !== 'P' && p?.tagName !== 'LI') || ![...p.childNodes].some((n) => n.tagName === 'BR') || rawOf(p) || (bare && bareOf(p))) return null;
    const lines = linesOf(p);
    if (lines.length < 2) return null;
    const texts = lines.map(lineText);
    const tags = texts.map((text) => text && (tagOf(text) ?? (bare ? bareTag(text) : null)));
    /* код проверяем построчно. Пока в абзаце только
       время и готовые плашки, прячем его целиком. Последний текст остаётся у React для дописки цифр.
       Пустой перенос в конце шапки не должен стать первым пунктом «Отвечаю». */
    let wave = null;
    let fragment = null;
    const time = bare && p.tagName === 'P' && WAVE_RE.exec(norm(texts[0]))?.[1];
    if (time && waveParagraph(p) && (p.closest(ROW) || p.closest(WAVE_AREA))) {
      while (lines.length > 1 && lines.at(-1).nodes.every((n) => n.nodeType === 3 && !norm(valueOf(n)))) {
        lines.pop(); tags.pop(); texts.pop();
      }
      const whole = tags.slice(1).every((t) => t?.bare);
      wave = { time, hide: whole ? [] : [...lines[0].nodes, lines[1].br] };
      if (!whole) {
        lines.shift(); tags.shift();
        // Последняя подпись ещё не дописана. Готовые строки перед ней остаются плашками,
        // фрагмент остаётся на виду, даже если предыдущий счётчик больше нуля.
        if (tags.at(-2)?.bare && !tags.at(-1) && /^[❓❗💬🔨⚙⏸]/u.test(norm(texts.at(-1)))) {
          fragment = lines.pop().br;
          tags.pop();
        }
      }
    }
    let head = 0;
    while (head < tags.length && tags[head]) head += 1;
    const all = !fragment && head === tags.length;
    if (all) head = 0;
    let tail = tags.length;
    while (tail > head && tags[tail - 1]) tail -= 1;
    if (!head && tail === tags.length && !wave) return null;
    const group = [];
    const item = (i, side) => {
      const line = lines[i];
      const hide = wave && !wave.hide.length ? [] : side === 'head'
        ? [...line.nodes, lines[i + 1]?.br ?? fragment] : [line.br, ...line.nodes];
      const at = side === 'head' ? line.nodes[0] : line.br ?? line.nodes[0];
      const e = { edge: true, side, p, all, group, at, fragment, hide: hide.filter(Boolean), ...tags[i] };
      group.push(e);
      return e;
    };
    const heads = [];
    for (let i = 0; i < head; i += 1) heads.push(item(i, 'head'));
    const tails = [];
    for (let i = tail; i < tags.length; i += 1) tails.push(item(i, 'tail'));
    return { head: heads, tail: tails, wave };
  };
  // Хозяин строк края: от абзаца вверх через пункт, список, цитату, пока узел — последний (хвост) / первый (голова).
  const UP = new Set(['LI', 'UL', 'OL', 'BLOCKQUOTE']);
  const ownerOf = (p, last) => {
    let n = p;
    while (n.parentElement && UP.has(n.parentElement.tagName)) {
      const kids = [...n.parentElement.children].filter((k) => !own(k));
      if ((last ? kids[kids.length - 1] : kids[0]) !== n) break;
      n = n.parentElement;
    }
    return n;
  };
  const within = (fold, outer) => { for (let up = fold?.up; up; up = up.up) if (up === outer) return true; return false; };
  const titleOf = (raw) => norm(String(raw ?? '').replace(/<[^>]*>/g, '')) || D.t('Подробнее', 'Details');

  const answers = () => {
    const list = [...document.querySelectorAll(ANSWER)].filter((n) => !n.closest(NOT_ANSWER));
    // верхние — без предка из списка; был обход всего списка на каждый ответ (1000 ответов — миллион
    // contains на каждую догрузку ленты сверху, ~150 мс кадр).
    const set = new Set(list);
    return list.filter((n) => { for (let p = n.parentElement; p; p = p.parentElement) if (set.has(p)) return false; return true; });
  };
  // Ответ ещё пишется: метка Claude у сообщения; меток нет — последний ответ, пока видна кнопка «Стоп».
  const liveOf = (list) => {
    let marks = null;
    return (answer) => () => {
      marks ??= [...document.querySelectorAll(LIVE)];
      if (marks.length) return marks.some((m) => m === answer || m.contains(answer) || answer.contains(m));
      return answer === list[list.length - 1] && Boolean(document.querySelector(STOP));
    };
  };

  // Свёртки одного ответа: по каждому родителю сырых тегов — проход стеком.
  const find = (answer, live, waves) => {
    const folds = [];
    const parents = new Set();
    const edges = new Map();
    const starts = new Set();
    const lay = (owner, side, items) => {
      if (!edges.has(owner)) edges.set(owner, { head: [], tail: [] });
      edges.get(owner)[side].push(...items);
      if (owner.parentElement) parents.add(owner.parentElement);
    };
    for (const p of answer.querySelectorAll(LINE)) {
      if (!p.parentElement) continue;
      if (rawOf(p) || bareOf(p)) { parents.add(p.parentElement); continue; }
      const edge = edgesOf(p, true);
      if (edge?.wave || (p.tagName === 'P' && p.textContent.includes(WAVE_CHAR) && WAVE_RE.test(norm(p.textContent)) && waveParagraph(p) && !hasCode(p))) {
        // волна и обе плашки имеют одного хозяина. Если в цитате ещё есть
        // вводная или другой ответ, не выносим плашки за границы цитаты.
        const start = ownerOf(p, false);
        starts.add(p);
        starts.add(start);
        if (edge?.wave) {
          const owner = start === ownerOf(p, true) ? start : p;
          waves?.set(p, { ...edge.wave, owner });
          for (const it of [...edge.head, ...edge.tail]) it.owner = owner;
        }
      }
      if (!edge) continue;
      for (const it of edge.head) it.owner ??= ownerOf(p, false);
      for (const it of edge.tail) it.owner ??= ownerOf(p, true);
      if (edge.head.length) lay(edge.head[0].owner, 'head', edge.head);
      if (edge.tail.length) lay(edge.tail[0].owner, 'tail', edge.tail);
    }
    // в одном Prose бывают соседние ответы. Подбор владельца и всё тело, включая
    // вводную, ограничены следующей шапкой. Хвост предыдущего ответа ставим перед её волной.
    const groups = [];
    for (const parent of parents) {
      let group;
      for (const k of parent.children) {
        if (own(k)) continue;
        if (!group || starts.has(k)) {
          if (group) group.next = k;
          group = { parent, kids: [], next: null };
          groups.push(group);
        }
        group.kids.push(k);
      }
    }
    for (const { parent, kids, next } of groups) {
      let end = next;
      while (end && next.contains(end.previousElementSibling?.eoFold?.open ?? null)) end = end.previousElementSibling;
      if (end?.previousElementSibling?.hasAttribute(WAVE)) end = end.previousElementSibling;
      const seq = kids.flatMap((k) => [...(edges.get(k)?.head ?? []), k, ...(edges.get(k)?.tail ?? [])]);
      const tag = (it) => (it?.edge ? it : rawOf(it) ?? bareOf(it));
      const stack = [];
      const made = [];
      /* Голая голова (bare) кончается перед следующей голой головой или в конце.: «💬 Отвечаю — 3⏎⏎# В работе: …⏎1.–3.» —
         заголовок сразу под головой резал тело, плашка выходила пустой (без ▸, щелчок мимо). Теперь заголовок кончает
         тело, только когда в нём уже N пунктов (ориентир — «— N»: пункт списка или абзац); «— 0» — сразу.
         Головы подряд без строк между («❓ Ждёт тебя — 0⏎💬 Отвечаю — 6»): строки после них берёт голова с N > 0;
         если разделить пункты нельзя (sections) — та, чьё N равно числу пунктов до следующей головы, иначе первая.
         «❓ Ждёт тебя — 0» строкой, следом свёртки
         <details> «💬 Отвечаю», «🔨 Делаю», «⏸ Висит» — вкладывались в голую голову и получали «да / нет» пунктов.
         Открытие <details> кончает тело голой головы, когда это шапка раздела (подпись по BARE_RE: ❓ 💬 🔨 ⏸ …) или
         когда у головы уже набраны её N пунктов («— 0» — сразу); иначе свёртка — её пункт или тема, и в пункте списка
         тоже (ревью Astra и Claude: «Ждёт тебя — 2» + две свёртки-пункта, «Отвечаю — 1» + тема «1 · …»). Граница
         раздела (голая голова или шапка-свёртка) — и у owner(): пункты чужого раздела в счёт не идут. */
      const section = (i) => {
        const raw = tag(seq[i]);
        if (raw?.bare) return true;
        if (raw?.kind !== 'open') return false;
        const title = raw.title ?? (tag(seq[i + 1])?.kind === 'summary' ? tag(seq[i + 1]).title : null);
        return title != null && BARE_RE.test(titleOf(title));
      };
      /* Пункты верхнего уровня в seq[from, to): свёртка — один пункт (её тело мимо), пункты списков, абзацы; строки-теги и
         абзацы из одних строк-тегов — мимо. wait — для «Ждёт тебя» пункт только то, на что ответить: li и свёртка, абзац
         нет (ревью Astra, круг 2: вводный абзац выносил вопрос из раздела). Один счёт — у got (отсечение) и owner. */
      const lined = (n) => [...(edges.get(n)?.head ?? []), ...(edges.get(n)?.tail ?? [])].some((it) => it.all && it.p === n);
      const items = (from, to, wait) => {
        let sum = 0;
        let depth = 0;
        for (let k = from; k < to; k += 1) {
          const n = seq[k];
          const t = tag(n);
          if (t?.kind === 'open' && !t.bare) { if (!depth) sum += 1; if (!t.whole) depth += 1; continue; }
          if (t?.kind === 'close') { depth = Math.max(0, depth - 1); continue; }
          if (t || n.edge || depth || lined(n)) continue;
          sum += n.tagName === 'OL' || n.tagName === 'UL' ? [...n.children].filter((x) => x.tagName === 'LI').length : n.tagName === 'P' && !wait ? 1 : 0;
        }
        return sum;
      };
      const got = (e, i, wait = WAIT_RE.test(e.title)) => items(e.from, i, wait);
      const bareEnd = (to) => { const e = stack.pop(); e.to = to; made.push(e); };
      const itemCount = (n) => n.edge ? 0
        : isList(n) ? [...n.children].filter((k) => k.tagName === 'LI').length
          : n.tagName === 'P' ? 1 : 0;
      const filled = (e, to) => seq.slice(e.from, to).some((n) => !n.edge);
      const run = []; // голые головы подряд, тело каждой пусто
      /*
         Каждой непустой плашке — свой список, даже пока он дописывается. У абзацев границу даёт
         число пунктов. Итог после последнего блока остаётся снаружи. Теги разбирает обычный стек. */
      const sections = (full, at) => {
        if (full.length < 2) return null;
        const parts = [];
        for (let j = 0; j < full.length; j += 1) {
          const from = at;
          while (seq[at]?.matches?.(HEADING)) at += 1;
          const node = seq[at];
          if (!node || tag(node)) break;
          if (isList(node)) {
            // При снятии соседнего списка оставшийся узел сохраняет хозяина. Если вопросов
            // не было и сразу пришли три ответа при 2 / 3, выбираем по числу пунктов.
            const count = itemCount(node);
            const prev = full.findIndex((o, k) => k >= j && st.heads.get(o.open)?.eoFold.body.includes(node));
            if (prev >= j && count <= full[prev].n) j = prev;
            else if (count > full[j].n || (!parts.length && at + 1 === seq.length)) {
              const exact = full.findIndex((o, k) => k >= j && o.n === count);
              if (exact >= 0) j = exact;
            }
            if (count > full[j].n) return null;
            at += 1;
          } else {
            let count = 0;
            while (count < full[j].n && seq[at]?.tagName === 'P' && !tag(seq[at])) { count += 1; at += 1; }
            if (count !== full[j].n) break;
          }
          parts.push({ fold: full[j], from, to: at });
        }
        return parts.length ? parts : null;
      };
      const owner = (full, at) => {
        if (full.length < 2) return full[0];
        let end = at;
        while (end < seq.length && !section(end)) end += 1;
        return full.find((e) => e.n === items(at, end, WAIT_RE.test(e.title))) ?? full[0];
      };
      for (let i = 0; i < seq.length; i += 1) {
        const raw = tag(seq[i]);
        const top = stack[stack.length - 1];
        if (!seq[i].edge && !raw?.bare && top?.bare && run.length && !filled(top, i)) {
          const full = [...run, top].filter((e) => e.n > 0);
          const parts = sections(full, i);
          if (parts) {
            bareEnd(i);
            for (const { fold, from, to } of parts) { fold.from = from; fold.to = to; }
            run.length = 0;
            i = parts[parts.length - 1].to - 1;
            continue;
          }
          const e = owner(full, i) ?? top;
          if (e !== top) { bareEnd(i); made.splice(made.indexOf(e), 1); e.from = i; stack.push(e); }
        }
        if (!seq[i].edge && !raw?.bare) run.length = 0;
        const cur = stack[stack.length - 1];
        const cut = cur?.bare && (section(i) || (raw?.kind === 'open' && got(cur, i) >= cur.n) || (!seq[i].edge && seq[i].matches?.(HEADING) && got(cur, i, false) >= cur.n));
        if (cut && raw?.bare) { if (filled(cur, i)) run.length = 0; else run.push(cur); }
        if (cut) bareEnd(i);
        if (raw?.kind === 'open') {
          const e = { open: raw.edge ? raw.at : seq[i], title: raw.title, start: raw.start, from: i + 1, at: i, answer, parent, up: stack[stack.length - 1] ?? null, tags: [seq[i]], bare: Boolean(raw.bare), n: raw.n ?? 0 };
          e.depth = e.up ? e.up.depth + 1 : 0; // ступень (DEEP): стек — свёртки этого родителя, up — та, в чьём теле
          const next = raw.title == null && !raw.whole ? tag(seq[i + 1]) : null;
          if (next?.kind === 'summary') { e.tags.push(seq[i + 1]); e.title = next.title; e.from = i + 2; i += 1; }
          e.title = titleOf(e.title);
          if (raw.whole) { e.whole = true; e.to = e.from; made.push(e); } else stack.push(e); // пустая одной строкой — сразу закрыта
        } else if (raw?.kind === 'close' && stack.length) {
          const e = stack.pop();
          e.tags.push(seq[i]);
          e.to = i;
          made.push(e);
        }
      }
      while (stack[stack.length - 1]?.bare && (next || !live())) bareEnd(seq.length);
      // Без пары — только пока ответ пишется: тело — всё после тега.
      while (stack.length && live()) {
        const e = stack.pop();
        e.pending = true;
        e.to = seq.length;
        made.push(e);
      }
      // Абзац из одних строк-тегов, все в деле, — прячется целиком и в тело не входит.
      const used = new Set(made.flatMap((e) => e.tags));
      const spent = new Set();
      for (const it of used) if (it.edge && it.all && it.group.every((o) => used.has(o))) spent.add(it.p);
      for (const e of made) {
        e.hide = [];
        for (const t of e.tags) {
          if (!t.edge) e.hide.push(t);
          else if (!spent.has(t.p)) e.hide.push(...t.hide);
          else if (!e.hide.includes(t.p)) e.hide.push(t.p);
        }
        const first = seq[e.at];
        e.body = seq.slice(e.from, e.to).filter((n) => !n.edge && !spent.has(n) && !(first.fragment && n === first.owner));
        e.subs = made.some((m) => m.up === e);
        // Куда встаёт заголовок: перед сырым <p>; строка головы — перед хозяином; строка хвоста — перед следующим
        // настоящим ребёнком, нет его — в конец.
        // Если целая шапка спрятана, её абзац — постоянная опора перед телом, даже когда
        // следующий ответ уже пришёл, а волна над ним ещё не вставлена.
        e.before = !first.edge ? first : first.side === 'head' || !first.hide.length ? first.owner
          : first.fragment ?? seq.slice(e.at + 1).find((n) => !n.edge) ?? end;
        delete e.tags;
        folds.push(e);
      }
    }
    keys(answer, folds);
    return folds;
  };
  // Ключи свёрток ответа: ход + подпись + номер среди свёрток с той же подписью по порядку в ответе (порядок
  // массива не трогаем — вложенные идут раньше внешних). Запасной ключ — начало текста ответа вместо id хода.
  const turnKey = (answer) => {
    const row = answer.closest(ROW) ?? answer;
    const entry = row.matches(ENTRY) ? row : row.querySelector(ENTRY);
    return { id: entry?.getAttribute('data-epitaxy-entry') || entry?.getAttribute('data-turn-key') || '',
      index: entry?.getAttribute('data-epitaxy-item-index') ?? row.getAttribute('data-epitaxy-item-index') ?? '' };
  };
  const keys = (answer, folds) => {
    if (!folds.length) return;
    const { id, index } = turnKey(answer);
    const prose = [...answer.querySelectorAll(PROSE)].filter((n) => !n.parentElement?.closest(PROSE));
    const base = norm((prose.length ? prose : [answer]).map(textOf).join(' ')).slice(0, KEY_CHARS);
    const order = [...folds].sort((a, b) => (a.open === b.open ? 0 : a.open.compareDocumentPosition(b.open) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    const twins = new Map();
    for (const e of order) {
      const n = twins.get(e.title) ?? 0;
      twins.set(e.title, n + 1);
      // при подгрузке одинаковое начало другого хода не переносит выбор.
      e.turn = id;
      e.temp = `t|${base}|${e.title}|${n}`;
      e.alias = id ? `t|${id}|${base}|${e.title}|${n}` : e.temp;
      e.key = id ? `id|${id}|${index}|${e.title}|${n}` : e.alias;
    }
  };

  const makeHead = () => {
    const h = document.createElement('div');
    h.setAttribute(HEAD, 'closed');
    h.setAttribute('role', 'button');
    h.setAttribute('tabindex', '0');
    return h;
  };
  const place = (h, parent, before) => {
    if (h.parentNode === parent && h.nextElementSibling === before) return true;
    try { parent.insertBefore(h, before); return true; } catch { return false; }
  };

  Object.defineProperties(D.folds, Object.getOwnPropertyDescriptors({
    ac, signal, st, HEAD, LABEL, RAW, BODY, FLAT, ATTRS, DEEP, deep, EMPTY, emptyOf, ALL, ALL_END, ALL_MIN, WAITS,
    WAIT_RE, ANS, ANS_ITEM, ANS_OPT, WAVES, ANSWER, NOT_ANSWER, LIVE, STOP, LINE, ROW, ENTRY, PROSE, ACTIONS, MEDIA, DOT,
    DOT_TEXT, WAVE, WAVE_RAW, WAVE_CHAR, WAVE_RE, WAVE_BLOCK, load, save, remember, known, chosen, norm, own, set,
    valueOf, textOf, rawOf, bareOf, edgesOf, within, answers, liveOf, find, makeHead, place, BARE_RE, waveParagraph,
    WAVE_AREA, hasCode, turnKey,
  }));
})();
