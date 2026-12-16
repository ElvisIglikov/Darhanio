// feat/nav-pryzhok.js — качели чатов: двойной ⌘ (Dictator) прыгает в предыдущий чат, если последней была смена чата.
//   Помнит два последних разных чата и что было последним — смена чата или уход из Claude.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.KEYS, D.SEL, D.onStart, D.signal, D.step, D.t, core/store-2.js (D.store.TAB_ID), kit/toast.js (D.ui.toast).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   -. Сам прыжок «браузер ↔ Claude» живёт
//     не здесь — в Dictator (двойной ⌘, ChromeClaudeWindow.swift): он выбирает вкладку Apple Events и страниц не
//     читает. Здесь — память и ход в чат; Dictator спрашивает, кто ходит, — фрагментом адреса вкладки.
//   - память — chrome.storage.local (общая всем вкладкам; не localStorage — его меняет страница; нет хранилища — пустая
//     память, ответ «приложения»): журнал событий (seen, left, gone) с меткой времени и документа; смысл — свёртка
//     журнала по времени событий (swingFold), пара — два последних чата (swingMerge); прочтённое чистим swingClean и
//     swingEvent — чужой путь в цель не попадёт. Пишет его только фон (bg/tabs.js, darhanio:chat-swing): кладёт событие
//     в журнал на его место по времени, старое (дольше минуты, больше 64) сворачивает в основу. Вкладка держит
//     объединение снимков и свои события отдельно и сворачивает их вместе: порядок доставки событий и снимков смысла не
//     меняет (таблица смысла и перестановки — юнит). Смена чата —
//     другой /code/session_… на виду: переход в той же вкладке или фокус вкладки с другим чатом; новый чат и главная —
//     не чаты (память их пропускает). Уход — окно без фокуса (другая программа, другая вкладка) или вкладка скрыта;
//     пишет его только вкладка текущего чата: при переходе между вкладками фокус новой мог прийти раньше ухода старой.
//   - контракт с Dictator: он ставит вкладке адрес «<тот же адрес>#darhanio-swing» (только фрагмент — без перезагрузки).
//     Последней была смена чата и предыдущий есть — фрагмент убираем (ответ «мой ход») и идём в предыдущий чат; нет —
//     ответ «#darhanio-swing-app» (Dictator качает приложения как раньше), фрагмент уберём при уходе или через 3 с.
//     Вопрос в фоновой вкладке или без фокуса — тоже «#darhanio-swing-app»: Dictator спрашивает только переднюю.
//     Повторный вопрос посреди прыжка (новая страница ещё не встала) — «мой ход» без второго перехода; путь уже
//     сменился, а кадр цикла ещё нет — цель выбираем по чату на виду (swingSeen до swingTarget). Вопрос старше ASK_MS
//     (Dictator уже качнул приложения), после ухода или без фокуса после чтения памяти — «приложения». Прыжок
//     отменяет уход (другая программа, вкладка, скрыли), срок JUMP_MS, смена адреса и остановка копии; уход пишется
//     всегда (и при выгрузке своим переходом — новая страница цели скажет seen позже). Фон выводит вкладку цели,
//     только если документ подтвердил, что этот прыжок (метка id) ещё жив (darhanio:swing-alive). Проверка «чат не
//     удалён» ждёт не дольше NET_MS. Свой якорь страницы (#section; Dictator его отрезает) — в history.state записи,
//     откуда прыгнули (рядом с данными роутера): вернём после ответа или при «Назад» к ней. Остаток вопроса или ответа в
//     адресе после обновления или «Назад» (обход истории — navigate traverse) — не жест.
//   - ход в чат — родной навигацией, как карточка «Продолжить» (feat/chatday.js, goChat): ссылка чата в левой панели;
//     чат открыт в другой вкладке — её вперёд (фон, darhanio:open-tab с only); ссылки нет — адрес (с перезагрузкой);
//     чат удалён (404/410; проверяем до любого хода — и при ссылке, и при открытой вкладке) — плашка «Чата нет»,
//     предыдущий забываем.
// Камни:
//   - фокус в рамке страницы (окна HTML) — для окна тоже blur: уход только если document.hasFocus() ложно и после
//     такта.
//   - адрес меняем history.replaceState с прежним history.state: роутер claude.ai держит в нём своё.
// Проверка: юнит — tools/test/unit/kacheli-chatov.test.js (память, выбор цели, гонки вопроса, фон); стенд —
//   plans/shots/r41-chat-pryzhok/.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const KEY = 'darhanio.chatSwing';
  D.KEYS.add('levaya', { [KEY]: { where: 'ext' } });
  // Ссылка чата в левой панели (ищем по href — как goChat в feat/chatday.js).
  D.SEL.add('levaya', { navChatLink: 'aside a[href^="/code/session_"], nav a[href^="/code/session_"]' });
  const ANS_MS = 3000; // ответ «#darhanio-swing-app» в адресе — пока Dictator его не прочёл
  const ANCHOR_MS = 1000; // свой якорь страницы — назад после ответа «мой ход» (Dictator ждёт до 0,4 с)
  const JUMP_MS = 8000; // прыжок не кончился (ссылка не сработала) — дальше снова отвечаем по памяти
  const ASK_MS = 300; // вопрос старше — Dictator (ждёт ответа 0,4 с) уже качнул приложения: не прыгаем
  const CLICK_MS = 1500; // клик по ссылке чата не сменил путь — роутер его не выполнил: запасной переход адресом
  const NET_MS = 2000; // проверка «чат не удалён» дольше — как сбой сети: идём (поздний ответ не ждём)
  const ANCHOR = 'darhanioAnchor'; // свой якорь страницы в history.state записи, откуда прыгнули
  const ASK = '#darhanio-swing'; // вопрос Dictator
  const ANS_APP = '#darhanio-swing-app'; // ответ «не мой ход — качели приложений»

  // Чат — только /code/session_…; новый чат (/code) и главная — нет.
  const chatPath = (p) => (typeof p === 'string' && /^\/code\/session_[\w-]+$/.test(p) ? p : '');
  // Пара — два последних разных чата, новый первым: { chats: [{ path, tab, at, tabAt, leftAt, goneAt }] }. Метки — время
  // события на вкладке: at — чат стал текущим, tabAt — его вкладка, leftAt — уход из его вкладки, goneAt — удалён.
  // Слияние — по чату, поле к полю, большая метка побеждает: порядок доставки событий и снимков смысла не меняет.
  function swingMerge(a, b) {
    const by = new Map();
    for (const c of [...(a?.chats || []), ...(b?.chats || [])]) {
      const o = by.get(c.path);
      if (!o) { by.set(c.path, { ...c }); continue; }
      if (c.tabAt > o.tabAt) Object.assign(o, { tab: c.tab, tabAt: c.tabAt });
      Object.assign(o, { at: Math.max(o.at, c.at), leftAt: Math.max(o.leftAt, c.leftAt), goneAt: Math.max(o.goneAt, c.goneAt) });
    }
    return { chats: [...by.values()].sort((x, y) => y.at - x.at || (x.path < y.path ? -1 : 1)).slice(0, 2) };
  }
  // Память из хранилища — только чаты, вкладки строками, метки числами; иное — как пустая память.
  function swingClean(v) {
    const s = (x) => (typeof x === 'string' ? x : ''), n = (x) => (Number.isFinite(x) && x > 0 ? x : 0);
    const list = Array.isArray(v?.chats) ? v.chats.filter((c) => chatPath(c?.path)) : [];
    return swingMerge(null, { chats: list.map((c) => ({ path: c.path, tab: s(c.tab), at: n(c.at), tabAt: n(c.tabAt), leftAt: n(c.leftAt), goneAt: n(c.goneAt) })) });
  }
  // На виду путь p во вкладке tab в момент t: другой чат — смена (at = t); тот же — только его вкладка (не смена:
  // возврат в тот же чат после ухода уход не перебивает). Без изменений — тот же объект.
  function swingSeen(st, p, tab, t) {
    const c = chatPath(p), cur = st?.chats?.[0];
    if (!c || (cur?.path === c && cur.tab === tab)) return st || { chats: [] };
    const e = cur?.path === c ? { ...cur, tab, tabAt: t } : { path: c, tab, at: t, tabAt: t, leftAt: 0, goneAt: 0 };
    return swingMerge(st, { chats: [e] });
  }
  // Ушли из вкладки tab (путь p) в момент t: уход — того чата, что эта вкладка показывала к моменту t (последний по at
  // не позже t); вкладка не записана — по пути. Поздний уход старой вкладки или дубля ложится на свой чат, не на текущий.
  function swingLeft(st, p, tab, t) {
    const list = st?.chats || [];
    const own = list.filter((c) => tab && c.tab === tab && c.at <= t).sort((x, y) => y.at - x.at)[0]
      || list.find((c) => !c.tab && c.path === chatPath(p));
    if (!own || own.leftAt >= t) return st;
    return swingMerge(st, { chats: [{ ...own, leftAt: t }] });
  }
  // Чат p удалён (404/410) в момент t: до следующего прихода в него — не цель.
  function swingGone(st, p, _tab, t) {
    const e = (st?.chats || []).find((c) => c.path === p);
    if (!e || e.goneAt >= t) return st;
    return swingMerge(st, { chats: [{ ...e, goneAt: t }] });
  }
  // Журнал (круг 6): смысл пары — свёртка событий по порядку их времени (swingFold), а не порядку доставки.
  // { base — пара до журнала, baseAt — события не позже этой метки уже в base, ev — события }; событие —
  // { op, path, tab, at, src — документ, n — его номер }. Порядок — at, затем src и n (внутри документа — как было).
  // Два журнала сливаются объединением (swingJoin): любая перестановка доставки и снимков даёт ту же свёртку.
  const swingKey = (e) => e.src + '#' + e.n;
  const swingOrder = (x, y) => x.at - y.at || (x.src < y.src ? -1 : x.src > y.src ? 1 : x.n - y.n);
  function swingEvent(e) {
    if (!e || !['seen', 'left', 'gone'].includes(e.op) || typeof e.path !== 'string' || typeof e.tab !== 'string'
      || typeof e.src !== 'string' || !Number.isFinite(e.at) || e.at <= 0 || !Number.isInteger(e.n) || e.n < 0) return null;
    return { op: e.op, path: e.path, tab: e.tab, at: e.at, src: e.src, n: e.n };
  }
  function swingJoin(a, b) {
    const baseAt = Math.max(a.baseAt, b.baseAt);
    const base = a.baseAt > b.baseAt ? a.base : b.baseAt > a.baseAt ? b.base : swingMerge(a.base, b.base);
    const by = new Map();
    for (const e of [...a.ev, ...b.ev]) if (e.at > baseAt) by.set(swingKey(e), e);
    return { base, baseAt, ev: [...by.values()].sort(swingOrder) };
  }
  // Журнал из хранилища: прежняя пара { chats } — основа без событий; чужое — отброшено (swingClean, swingEvent).
  function swingLog(v) {
    const isLog = Array.isArray(v?.ev), at = isLog && Number.isFinite(v.baseAt) && v.baseAt > 0 ? v.baseAt : 0;
    return swingJoin({ base: swingClean(isLog ? v.base : v), baseAt: at, ev: [] }, { base: null, baseAt: 0, ev: isLog ? v.ev.map(swingEvent).filter(Boolean) : [] });
  }
  function swingFold(log) {
    const op = { seen: swingSeen, left: swingLeft, gone: swingGone };
    return log.ev.reduce((st, e) => op[e.op](st, e.path, e.tab, e.at), log.base);
  }
  // Куда прыгать с пути p: в предыдущий чат, если последней была смена чата (не уход из него), стоим в текущем и
  // предыдущий не удалён; иначе null (не наш ход).
  function swingTarget(st, p) {
    const [cur, prev] = st?.chats || [];
    if (!cur || !prev || chatPath(p) !== cur.path || !chatPath(prev.path) || prev.path === cur.path) return null;
    if (!(cur.at > cur.leftAt) || prev.goneAt >= prev.at) return null;
    return { path: prev.path, tab: typeof prev.tab === 'string' ? prev.tab : '' };
  }

  // Память — только chrome.storage.local (страница её не видит; запасного localStorage нет — его может подложить сама
  // страница). Пишет — только фон (tell). Вкладка держит последний снимок журнала (snap, объединение всех
  // полученных) и свои события (own) отдельно: копия для выбора цели — свёртка их объединения (view). До первого
  // снимка свои события не сливаются с пустой памятью — они проигрываются на снимке, когда он придёт.
  const SRC = Math.random().toString(36).slice(2, 10); // метка этого документа в событиях
  let mem = { chats: [] }, snap = { base: { chats: [] }, baseAt: 0, ev: [] }, own = [], evN = 0, loaded = false;
  const readMem = async () => { try { return (await chrome.storage.local.get(KEY))?.[KEY]; } catch { return null; } };
  const view = () => { mem = swingFold(swingJoin(snap, { base: null, baseAt: 0, ev: own })); };
  const take = (v) => { snap = swingJoin(snap, swingLog(v)); own = own.filter((e) => e.at > snap.baseAt); view(); };
  const load = async () => { if (!loaded) { take(await readMem()); loaded = true; } return mem; };
  // Событие с меткой — фону и в свои (own, последние 64). sendMessage старой копии после автообновления бросает
  // сразу — цепочка ловит и это.
  const tell = (op, p) => {
    const e = { op, path: p, tab: tabId(), at: Date.now(), src: SRC, n: evN++ };
    own = [...own.slice(-63), e];
    view();
    return Promise.resolve({ type: 'darhanio:chat-swing', ...e }).then((m) => chrome.runtime.sendMessage(m)).catch(() => {});
  };
  const tabId = () => D.store.TAB_ID;
  const plainUrl = () => location.pathname + location.search;
  const setHash = (h, state = history.state) => history.replaceState(state, '', plainUrl() + h);
  const onView = () => document.visibilityState === 'visible' && document.hasFocus();
  // Идёт прыжок: { id, from — путь и query вопроса, to, at, anchor — свой якорь записи вопроса };
  // кончается сменой пути, загрузкой новой страницы, ответом фона, уходом или сроком.
  let jump = null, jumpN = 0;
  const jumping = () => !!jump && Date.now() - jump.at < JUMP_MS && plainUrl() === jump.from;
  // Прыжок j ещё в силе: не отменён, тот же адрес, вкладка на виду и в фокусе, срок не вышел.
  // Копия остановлена (автообновление, D.signal) — её таймеры и ожидания не ходят.
  const alive = (j) => !!j && jump === j && !signal.aborted && plainUrl() === j.from && onView() && Date.now() - j.at < JUMP_MS;
  // Фон перед тем, как вывести вкладку цели, спрашивает документ, жив ли его прыжок (bg/tabs.js, swingSenderHere).
  const onBgAsk = (m, _s, reply) => {
    if (m?.type !== 'darhanio:swing-alive' || signal.aborted) return;
    reply(!!jump && jump.id === m.jump && alive(jump));
  };
  let gen = 0; // счёт уходов: вопрос, начатый до ухода, устарел
  // Чат на виду — фону; своя копия — сразу (фон пришлёт свежую по onChanged).
  // on — вкладка была на виду и в фокусе после последнего ухода (путь любой, и /code); shown — чат, который она тогда
  // показала ('' — не чат).
  let shown = '', on = false;
  const seen = () => {
    if (!onView()) return;
    on = true;
    shown = chatPath(location.pathname);
    if (shown) tell('seen', shown);
  };
  // Свой якорь страницы — в history.state записи с ответом (данные роутера — рядом, не затираем): ответ снят, а
  // записи уже не на виду (роутер ушёл, таймер не успел) — вернём при «Назад» к ней (popstate, загрузка страницы).
  const keepAnchor = (anchor) => (anchor ? { ...history.state, [ANCHOR]: anchor } : history.state);
  let appT = 0, app = null; // ответ «#darhanio-swing-app» на виду: { url }
  const dropApp = () => {
    clearTimeout(appT);
    if (location.hash === ANS_APP) { setHash(''); backAnchor(); }
    app = null;
  };
  const answerApp = (anchor = '') => {
    setHash(ANS_APP, keepAnchor(anchor));
    clearTimeout(appT);
    app = { url: plainUrl() };
    appT = setTimeout(dropApp, ANS_MS);
  };
  // «Мой ход» — фрагмента нет; якорь страницы вернём, когда Dictator прочтёт ответ (непустой фрагмент он счёл бы
  // «ответа ещё нет»), если пользователь сам адрес не менял.
  // Якорь — тоже в history.state (keepAnchor): ссылка или загрузка увела раньше таймера — вернём при «Назад».
  const answerJump = (from, anchor) => {
    setHash('', keepAnchor(anchor));
    if (anchor) setTimeout(() => { if (plainUrl() === from) backAnchor(); }, ANCHOR_MS);
  };
  const backAnchor = () => {
    const s = history.state, a = s?.[ANCHOR];
    if (typeof a !== 'string' || location.hash) return;
    const rest = { ...s };
    delete rest[ANCHOR];
    setHash(/^#./.test(a) && a !== ASK && a !== ANS_APP ? a : '', rest);
  };
  // Остаток вопроса или ответа в адресе (обновление, восстановленная вкладка, «Назад») — не новый жест.
  const cleanStale = () => {
    if (location.hash === ANS_APP && app?.url !== plainUrl()) setHash('');
  };
  // Обход истории (navigate traverse; Dictator ставит вопрос обычным переходом): вопрос из прошлой записи снимаем
  // в popstate — hashchange за ним его уже не увидит.
  let trav = false;
  const onPop = () => {
    if (trav && location.hash === ASK) setHash('');
    trav = false;
    cleanStale();
    backAnchor();
  };
  const left = () => {
    dropApp();
    gen++;
    // ушли, пока ждали фон или сеть, — прыжок отменён. Уход пишем всегда, и при выгрузке своим переходом: новая
    // страница цели скажет seen позже по времени — свёртка по времени уход старой не засчитает; переход остановили
    // (Esc) — документ жив, уход настоящий.
    jump = null;
    // путь сменился на виду (и с /code), а кадр цикла (seen) не успел: сперва смена, потом уход (номер события —
    // порядок в той же миллисекунде). Скрытая вкладка (не была на виду) смены не пишет.
    const p = chatPath(location.pathname);
    if (on && p && p !== shown) tell('seen', p);
    on = false;
    shown = '';
    tell('left', location.pathname);
  };

  const chatLink = (p) => [...document.querySelectorAll(D.SEL.navChatLink)].find((a) => a.getAttribute('href') === p);
  // Ход в чат t по прыжку j. После каждого ожидания — тот ли ещё прыжок (уход его отменяет), тот ли чат на виду, в
  // фокусе ли и не истёк ли срок: нет — переход устарел. Удалён ли чат — до любого хода (ссылка и вкладка тоже).
  async function swingGo(t, j) {
    const live = () => alive(j);
    const end = () => { if (jump === j) jump = null; };
    const id = t.path.slice('/code/'.length);
    const r = await Promise.race([
      fetch(`/v1/code/sessions/${encodeURIComponent(id)}`, { credentials: 'include', headers: { accept: 'application/json', 'anthropic-version': '2023-06-01' } })
        .catch(() => null), // сеть — пробуем ходом
      new Promise((ok) => { setTimeout(() => ok(null), NET_MS); }), // зависла — тоже
    ]);
    if (!live()) return end();
    if (r?.status === 404 || r?.status === 410) {
      end();
      tell('gone', t.path); // был предыдущим — назад к «один чат»
      D.ui.toast(D.t('Чата нет', 'Chat is gone'));
      return;
    }
    if (t.tab !== tabId()) {
      const o = await chrome.runtime.sendMessage({ type: 'darhanio:open-tab', url: location.origin + t.path, only: true, from: j.from, jump: j.id }).catch(() => null);
      if (o?.ok || o?.stale || !live()) return end(); // та вкладка вперёд — память обновит её фокус
    }
    const a = chatLink(t.path);
    // ссылка: документ остаётся (роутер мог и не перейти) — уход по-прежнему в счёт; прыжок кончит смена пути. Через
    // CLICK_MS всё ещё тот же чат на виду и прыжок жив — роутер клик не выполнил: идём адресом.
    if (a) {
      a.click();
      setTimeout(() => { if (alive(j)) location.assign(t.path); else end(); }, CLICK_MS);
      return;
    }
    location.assign(t.path); // прыжок кончит загрузка новой страницы; память обновит она же (seen)
  }
  async function onAsk(e) {
    if (location.hash !== ASK) return;
    const from = plainUrl();
    let anchor = ''; // свой якорь страницы: Dictator, ставя вопрос, его отрезал (тот же путь и query в oldURL)
    const o = URL.canParse(e?.oldURL) ? new URL(e.oldURL) : null;
    if (o && o.pathname + o.search === from && o.hash !== ASK && o.hash !== ANS_APP) anchor = o.hash;
    // повторный ⌘⌘ посреди прыжка — «уже прыгаю», без второго хода; якорь — исходный прыжка, если новый не ставили
    if (jumping()) return answerJump(from, anchor || jump.anchor);
    // Вкладка в фоне или без фокуса — не жест Dictator (он спрашивает только переднюю вкладку): качели приложений.
    if (!onView()) return answerApp(anchor);
    const at = Date.now(), g = gen, st0 = await load();
    if (signal.aborted || location.hash !== ASK || plainUrl() !== from) return; // копию остановили или адрес сменили
    // пока читали: ушли, потеряли фокус или Dictator уже не ждёт — качели приложений
    if (g !== gen || !onView() || Date.now() - at > ASK_MS) return answerApp(anchor);
    // чат на виду, которого память ещё не видела (путь сменился до кадра цикла), — сперва в пару
    const st = swingSeen(st0, location.pathname, tabId(), Date.now());
    if (st !== st0) seen();
    const t = swingTarget(st, location.pathname);
    if (!t) return answerApp(anchor);
    jump = { id: ++jumpN, from, to: t.path, at: Date.now(), anchor };
    answerJump(from, anchor);
    swingGo(t, jump);
  }

  D.onStart(() => {
    let path = '';
    D.step('chatSwingPath', () => {
      if (location.pathname === path) return;
      path = location.pathname;
      if (jump && plainUrl() !== jump.from) jump = null;
      seen();
    }, { after: 'navWatch' });
    // при запуске контекст расширения живой (бросать chrome.storage может только старая копия после автообновления)
    chrome.storage?.onChanged.addListener((ch, area) => { if (!signal.aborted && area === 'local' && KEY in ch) take(ch[KEY].newValue); });
    cleanStale();
    backAnchor();
    if (location.hash === ASK) answerApp(); // вопрос остался в адресе с прошлой страницы — не прыгаем
  });
  addEventListener('hashchange', onAsk, { signal });
  globalThis.navigation?.addEventListener('navigate', (e) => { trav = e.navigationType === 'traverse'; }, { signal });
  addEventListener('popstate', onPop, { signal });
  chrome.runtime.onMessage.addListener(onBgAsk); // остановленная копия (signal.aborted) молчит сама
  addEventListener('focus', seen, { signal });
  addEventListener('blur', () => setTimeout(() => { if (!document.hasFocus()) left(); }, 0), { signal });
  addEventListener('visibilitychange', () => (document.visibilityState === 'hidden' ? left() : seen()), { signal });
})();
