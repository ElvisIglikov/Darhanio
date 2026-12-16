// bg/tabs.js — фон: открыть чат или файл вкладкой Chrome, окном на мониторе, перейти на вкладку; подключить во вкладку своё расширение.
//
// Опоры: — (D.* в фоне нет; только chrome.*; часть грузит background.js через importScripts).
// Зовут: никто — только сообщения chrome.runtime: darhanio:open-tab, chat-swing, open-file, displays, open-on-display,
//   focus-tab, fon, ext, read-check (кто шлёт — shared/consts.js).
// Отдаёт: — (слушатели chrome.runtime.onMessage при загрузке).
// Почему так:
//   - распил-2 фона: всё, что открывает вкладки и окна Chrome или кладёт файл во вкладку, — в одном месте.
//     Ищешь «Новая вкладка», «Отобразить на мониторе», «два раза открылся файл», «не грузится фон/расширение» — сюда.
//   - фон и своё расширение (fon, ext) — тот же executeScript во вкладку, поэтому здесь, а не отдельным файлом
//     (20 строк). Загрузку расширения не менять: имена (ext/<id>.js или files из EXT_LIST) проверяются только по виду,
//     список — feat/ext.js.
//   - кусок исходного background.js целиком и по порядку: слушатели ставятся в том же порядке, что до распила.
// Камни:
//   - части фона — обычные скрипты в одном глобальном окружении: верхние const/let/function видны всем частям bg/.
//     Новое имя верхнего уровня не должно повторять имя другой части (SyntaxError — фон не запустится).
//   - адреса вкладок claude.ai и file:// видны без права «tabs» только благодаря host_permissions; адрес чужого сайта
//     tabs.query может не отдать — помним свои веб-вкладки до закрытия или следующей загрузки.
//   - слушатель с ответом позже — return true; без него Chrome закроет канал до reply.
// Проверка: node tools/check.js --base main; прогон зон html (sboku, rezhimy) и rasshireniya под замком (tools/test/run.js).
// Образец вызова (со страницы):
//   chrome.runtime.sendMessage({ type: 'darhanio:open-file', url, viewer: true }).then((r) => r?.ok);

// «Открыть в новой вкладке» у чата в левом меню (content.js, раздел 20). Чат уже открыт в какой-то вкладке —
// переключаемся на неё и на её окно; нет — новая вкладка справа от текущей. Адреса вкладок claude.ai видны
// благодаря доступу к claude.ai (host_permissions), отдельное право «tabs» не нужно.
// only (качели чатов, feat/nav-pryzhok.js): только перейти на другую вкладку с чатом, новую не открывать;
// ответ { ok } — перешли ли. Только из выбранной вкладки окна в фокусе и только на вкладку с тем же чатом целиком
// (session_A не берёт session_AB и session_A/…). Перед самим переходом — снова: вкладка-отправитель всё ещё выбрана,
// её окно в фокусе и в ней тот же путь и query, что при вопросе (from); нет — { ok: false, stale: true }, пока
// искали вкладку, человек ушёл в другой чат или вкладку — его не уводим.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  if (msg?.type !== 'darhanio:open-tab' || typeof msg.url !== 'string') return;
  const answer = (r) => { if (msg.only) reply(r === 'stale' ? { ok: false, stale: true } : { ok: !!r }); };
  let url;
  try { url = new URL(msg.url); } catch { return void answer(false); }
  const m = url.origin === 'https://claude.ai' && url.pathname.match(/^\/code\/(session_[A-Za-z0-9_-]+)/);
  if (!m) return void answer(false);
  if (msg.only && (url.pathname !== `/code/${m[1]}` || !sender.tab?.active)) return void answer(false);
  (async () => {
    if (msg.only && !(await chrome.windows.get(sender.tab.windowId)).focused) return false;
    const same = (t) => { try { const u = new URL(t.url); return u.origin === url.origin && u.pathname === url.pathname; } catch { return false; } };
    const tabs = (await chrome.tabs.query({ url: `https://claude.ai/code/${m[1]}*` })).filter((t) => !msg.only || same(t));
    const open = tabs.find((t) => t.id !== sender.tab?.id) || tabs[0];
    if (open && open.id !== sender.tab?.id) {
      if (msg.only && !(await swingSenderHere(sender, msg.from, msg.jump))) return 'stale';
      // цель — заново по id: пока сверяли отправителя, в ней мог открыться другой чат — тогда промах (страница пойдёт сама)
      const to = msg.only ? await chrome.tabs.get(open.id).catch(() => null) : open;
      if (!to || (msg.only && !same(to))) return false;
      await chrome.tabs.update(to.id, { active: true });
      await chrome.windows.update(to.windowId, { focused: true });
      return true;
    }
    if (msg.only) return false;
    const from = sender.tab;
    const t = await chrome.tabs.create({ url: url.href, active: true, ...(from ? { windowId: from.windowId, index: from.index + 1, openerTabId: from.id } : {}) });
    await chrome.windows.update(t.windowId, { focused: true }); // вкладка могла встать в другое окно — показать сразу
    return true;
  })().catch(() => false).then(answer);
  return !!msg.only;
});
// Отправитель качелей на месте: вкладка выбрана, окно в фокусе, путь и query — те же, что при вопросе, и сам документ
// подтверждает, что этот прыжок (jump — его метка) ещё жив: не отменён уходом и не истёк (darhanio:swing-alive).
async function swingSenderHere(sender, from, jump) {
  const t = await chrome.tabs.get(sender.tab.id).catch(() => null);
  if (!t?.active || typeof from !== 'string') return false;
  let here = '';
  try { const u = new URL(t.url); here = u.pathname + u.search; } catch { return false; }
  if (here !== from || !(await chrome.windows.get(t.windowId).catch(() => null))?.focused) return false;
  const to = sender.documentId ? { documentId: sender.documentId } : { frameId: sender.frameId ?? 0 };
  return (await chrome.tabs.sendMessage(t.id, { type: 'darhanio:swing-alive', jump }, to).catch(() => false)) === true;
}

// Качели чатов (feat/nav-pryzhok.js): журнал событий пары в chrome.storage.local под SWING_KEY. Пишет его
// только фон — по очереди: событие вкладки (seen — чат на виду, left — ушли, gone — чат удалён) с меткой времени и
// документа ложится в журнал на своё место по времени (swingPut); смысл — свёртка журнала по времени (swingFold),
// поэтому порядок доставки событий смысла не меняет. Старое (дольше SWING_KEEP_MS от последнего, сверх SWING_MAX)
// сворачивается в основу base; событие старше основы — поверх неё.
// chatPath … swingFold — копии из feat/nav-pryzhok.js (страница сворачивает тот же журнал со своими событиями);
// одинаковый смысл обеих копий держат общие наборы событий в tools/test/unit/kacheli-chatov.test.js.
const SWING_KEY = 'darhanio.chatSwing';
const SWING_KEEP_MS = 60000, SWING_MAX = 64;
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
function swingPut(log, e) {
  if (e.at <= log.baseAt) return { ...log, base: swingFold({ base: log.base, ev: [e] }) };
  let { base, baseAt, ev } = swingJoin(log, { base: null, baseAt: 0, ev: [e] });
  const cut = Math.max(ev[ev.length - 1].at - SWING_KEEP_MS, ev.length > SWING_MAX ? ev[ev.length - SWING_MAX - 1].at : 0);
  if (cut > baseAt) {
    base = swingFold({ base, ev: ev.filter((x) => x.at <= cut) });
    baseAt = cut;
    ev = ev.filter((x) => x.at > cut);
  }
  return { base, baseAt, ev };
}
let swingQ = Promise.resolve();
// Журнал качелей пишет только верхняя страница чата (как у остальных команд фона, 0.8.458): hvframe.js на стороннем сайте
// с тем же id расширения не должен подменять пару «предыдущий чат».
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!fromChat(sender)) return;
  const e = msg?.type === 'darhanio:chat-swing' ? swingEvent(msg) : null;
  if (!e) return;
  swingQ = swingQ.then(async () => {
    const log = swingLog((await chrome.storage.local.get(SWING_KEY))?.[SWING_KEY]);
    const nx = swingPut(log, e);
    if (JSON.stringify(nx) !== JSON.stringify(log)) await chrome.storage.local.set({ [SWING_KEY]: nx });
  }).catch(() => {});
});

// без права tabs у чужого сайта не видно адреса.
// Помним только открытые нами вкладки. Старые openedTabs без запроса и якоря для этого не годятся.
const OPENED = 'openedWebTabs';
const WEB_MAX = 50; // предел записей: старые уходят первыми
const WEB_SAVE_MS = 100; // пачка событий (закрытие окна) — одной записью
let webList = {};
const webOpening = new Map(); // полный URL → незаконченный переход по этому адресу
const webEarly = new Map(); // id вкладки → её события до записи (пока идёт открытие, запись ещё не легла)
let webSaveT = 0;
const webAsked = new Map(); // rid запроса open-file → его ответ: повтор того же запроса не открывает вкладку второй раз
const ASKED_MAX = 20;
let webKnown = false; // список из storage.session прочитан (или заменён своим — см. webEvent)
const WEB_TRIES = 3; // сбой storage.session — ещё две попытки с паузой
const WEB_PAUSE_MS = 100;
const webPause = () => new Promise((r) => setTimeout(r, WEB_PAUSE_MS));
// Предел ожидания chrome.* внутри шага очереди (Astra, круг 6): один зависший запрос держал все веб-ссылки. По пределу
// шаг кончается ошибкой webSlow, очередь идёт дальше; запоздалый ответ отброшен — список и фокус не трогает.
const WEB_WAIT_MS = 2000;
const webSlow = new Error('chrome.* не ответил за 2 с');
function webWait(p) {
  let t;
  const late = new Promise((_, no) => { t = setTimeout(() => no(webSlow), WEB_WAIT_MS); });
  return Promise.race([p, late]).finally(() => clearTimeout(t));
}
// now — сразу: новая запись, подтверждение и снятие при переходе должны пережить обрыв фона (иначе после перезапуска
// вернётся устаревшая A). Иначе — одной записью на пачку: закрытие окна с N вкладками — N onRemoved, список пишется раз.
// Сбой записи (Astra, круг 5): снятие уже в памяти — пишем ещё раз; не вышло — стираем ключ: устаревший список после
// перезапуска фона вывел бы чужую вкладку, пустой даст только вторую. Стирает только последний по номеру вызов (Astra,
// круг 7): запоздалый таймаут старой записи стирал уже подтверждённую новую — после перезапуска фона был дубль.
let webPutN = 0;
async function webPut() {
  const n = ++webPutN;
  for (let i = 0; i < WEB_TRIES; i++) {
    if (i) await webPause();
    const done = await webWait(chrome.storage.session.set({ [OPENED]: webList })).then(() => true, (e) => (e === webSlow ? null : false));
    if (done) return;
    if (done === null) break; // завис — ещё две попытки по 2 с держали бы очередь
  }
  if (n !== webPutN) return;
  await webWait(chrome.storage.session.remove(OPENED)).catch(() => {});
}
function saveWebTabs(now) {
  clearTimeout(webSaveT);
  const put = webPut;
  if (now) return put();
  webSaveT = setTimeout(put, WEB_SAVE_MS);
}
// Фильтр { properties } у onUpdated есть только в Firefox: Chrome бросает «This event does not support filters», и
// остаток файла не ставится. Чтобы не будить фон на каждой загрузке любой вкладки, слушатель стоит, только пока есть
// записи или идёт открытие. При старте ставим сразу (иначе событие, разбудившее фон, потеряется), пустой список — снимаем.
const webOnUpdated = (id, change) => { if (change.status || change.url) webTabChanged(id, change); };
function webListen() {
  const need = !webKnown || webOpening.size > 0 || Object.keys(webList).length > 0;
  if (need !== chrome.tabs.onUpdated.hasListener(webOnUpdated)) chrome.tabs.onUpdated[need ? 'addListener' : 'removeListener'](webOnUpdated);
}
chrome.tabs.onUpdated.addListener(webOnUpdated);
// Одна очередь (Astra, круг 5): чтение списка, события вкладок и выбор вкладки кликом — строго по порядку прихода. Клик
// встаёт в неё, только когда список прочитан, то есть после событий, пришедших за время чтения (сон фона): иначе он брал
// id A раньше, чем применялся уход этой вкладки на B, и выводил B.
let webQ = Promise.resolve();
function webStep(fn) { const p = webQ.then(fn); webQ = p.catch(() => {}); return p; }
// Сбой чтения — не пустой список (Astra, круг 5): ещё две попытки; не вышло — список неизвестен, слушатель остаётся, клик
// по сайту без видимого адреса открывает вкладку обычным путём и перед этим пробует прочитать снова.
async function webLoad() {
  if (webKnown) return;
  let list = null;
  for (let i = 0; i < WEB_TRIES && !list; i++) {
    if (i) await webPause();
    list = await webWait(chrome.storage.session.get(OPENED)).then((s) => s[OPENED] || {}, (e) => { if (e === webSlow) throw e; return null; });
  }
  if (list) {
    for (const u of Object.keys(webList)) { delete list[u]; list[u] = webList[u]; } // открытые за время сбоя — новее
    webList = list;
    webKnown = true;
  }
  webListen();
}
const webTabs = webStep(webLoad).catch(() => {}); // завис — список неизвестен, клик перечитает (find)
// Адрес вкладки не виден — подтверждаем запись только по статусам. До первого complete loading не считаем: Chrome шлёт их
// по нескольку на одну загрузку (tabs.create, редирект http→https, www, вход через SSO). Первый complete подтверждает
// адрес; любой loading после него (переход, а также обновление той же страницы — их не различить) запись снимает: лучше
// дубль, чем чужая вкладка. Исключения П-лента-09 (docs/povedenie/lenta.md): обновление A и повторный клик — вторая
// вкладка; уход на B, пока A ещё грузился, — клик по A выведет B (редко). Стенд 14.12 (адрес скрыт): открытие —
// loading, {}, complete; редирект http→https — пять loading до complete; смена #якоря и pushState без загрузки — тоже
// loading → complete (запись снимается); смена заголовка — пустой {} (не сигнал: бывает и при обычной загрузке).
function webApply(url, change) {
  const tab = webList[url];
  if (!change || (change.url && change.url !== url) || (change.status === 'loading' && tab.ready)) delete webList[url];
  else if (change.status === 'complete' && !tab.ready) tab.ready = true;
  else return false;
  return true;
}
// Событие вкладки — в очередь. Внутри шага очереди звать webEvent напрямую (ждать свой же шаг — тупик).
// Сразу при получении — отметка «у id есть неприменённое событие» (Astra, круг 7): активация скрытой вкладки при отметке
// ждёт, пока события применятся (Astra, круг 8). Снимает отметку шаг последнего события этого id.
const webPending = new Map(); // id вкладки → отметка последнего события в очереди
function webTabChanged(id, change, later) {
  const mark = {};
  webPending.set(id, mark);
  return webStep(() => {
    if (webPending.get(id) === mark) webPending.delete(id);
    return webEvent(id, change, later);
  });
}
// Список не прочитан (сбой чтения): событие могло касаться записи, которой не видно, — прочитанный позже список был бы
// устаревшим (A ушла на B, а клик по A вывел бы B). Отказываемся от него: правда — список в памяти, пишем его поверх.
function webEvent(id, change, later) {
  const lost = !webKnown;
  webKnown = true;
  const urls = Object.keys(webList).filter((u) => webList[u].id === id);
  if (!urls.length && change?.status && webOpening.size) webEarly.set(id, [...(webEarly.get(id) || []), change]);
  let dirty = lost;
  for (const u of urls) dirty = webApply(u, change) || dirty;
  if (dirty) { saveWebTabs(lost || !later); webListen(); }
}
chrome.tabs.onRemoved.addListener((id) => webTabChanged(id, undefined, true)); // закрытой вкладки уже нет — можно пачкой
// Предзагрузка или выгрузка подменяет вкладку новой с другим id. Что в новой, без адреса не проверить — запись снимаем;
// видимый точный адрес найдёт ownTab.
chrome.tabs.onReplaced.addListener((added, removed) => webTabChanged(removed));

// Номер вкладки и адрес рамки сообщает Chrome. Сама рамка передаёт только одноразовый номер, без содержимого файла.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type !== 'darhanio:read-check' || typeof msg.nonce !== 'string' || !msg.nonce) return;
  if (sender.id !== chrome.runtime.id || sender.tab?.id == null || !(sender.frameId > 0)) return;
  const src = sender.url;
  if (src !== chrome.runtime.getURL('vidfile.html') && src !== chrome.runtime.getURL('pdfthumb.html')
      && !src?.startsWith(chrome.runtime.getURL('viewer.html?'))) return;
  chrome.tabs.sendMessage(sender.tab.id, { type: 'darhanio:read-ok', nonce: msg.nonce, src }, { frameId: 0 })
    .then((ok) => reply(ok === true), () => reply(false));
  return true;
});

// «Новая вкладка» у просмотра HTML (content.js, раздел 42): файл или ссылка — вкладкой Chrome рядом.
// Локальный файл Chrome открывает расширению только с доступом к файлам; не вышло — та же страница просмотра
// вкладкой (она сама скажет, почему файла нет). Ответ — { ok } или { error }.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  if (msg?.type !== 'darhanio:open-file' || typeof msg.url !== 'string') return;
  let url;
  try { url = new URL(msg.url); } catch { reply({ error: 'bad' }); return; }
  if (!['file:', 'http:', 'https:'].includes(url.protocol)) { reply({ error: 'bad' }); return; }
  // Повтор с тем же rid (Astra, круг 5: «Рядом с чатом» переспрашивает, если ответ фона потерялся) — прежний ответ, без
  // второй вкладки. Помним последние ASKED_MAX; после сна фона rid забыт — тогда спасает поиск вкладки ниже.
  const rid = typeof msg.rid === 'string' ? msg.rid : '';
  if (rid && webAsked.has(rid)) { webAsked.get(rid).then(reply); return true; }
  if (rid) {
    const answer = reply;
    let keep;
    webAsked.set(rid, new Promise((r) => { keep = r; }));
    for (const k of [...webAsked.keys()].slice(0, -ASKED_MAX)) webAsked.delete(k);
    reply = (r) => { keep(r); answer(r); };
  }
  const from = sender.tab;
  // Копия PDF на claude.ai: файла нет на этом Маке — страница просмотра покажет её (viewer.js проверяет адрес так же).
  const copy = typeof msg.copy === 'string' && /^https:\/\/claude\.ai\/api\/organizations\/[\w-]+\/files\/[\w-]+\/contents(?=[?#]|$)/.test(msg.copy) ? msg.copy : '';
  // Лист PDF (раздел 56: «Новая вкладка» из меню листа) — p, как у рамки панели; viewer.js ставит его и при переходе на файл.
  const page = Number.isInteger(msg.page) && msg.page > 0 ? msg.page : 0;
  const viewer = () => chrome.runtime.getURL(`viewer.html?u=${encodeURIComponent(url.href)}${copy ? `&c=${encodeURIComponent(copy)}` : ''}${page ? `&pg=${page}` : ''}`);
  // Файл уже открыт вкладкой — переключаемся на неё, вторую не открываем. Адреса file:// видны благодаря host_permissions.
  const norm = (u) => {
    // 0.8.463: %23 и %3F — часть имени файла: якорь и запрос отрезаем до раскодирования.
    const path = (u || '').split('#', 1)[0].split('?', 1)[0];
    try { return decodeURIComponent(path); } catch { return path; }
  };
  // у сайта запрос и якорь меняют цель. Путь упрощаем только у файла.
  const web = url.protocol !== 'file:';
  const want = web ? url.href : norm(url.href);
  const ownTab = (t) => web ? (t.pendingUrl || t.url) === want : [t.url, t.pendingUrl].some((u) => {
    if (!u) return false;
    if (norm(u) === want) return true;
    if (!u.startsWith(chrome.runtime.getURL('viewer.html'))) return false;
    try { return norm(new URL(u).searchParams.get('u')) === want; } catch { return false; }
  });
  // Только вкладки обычных окон Chrome: файл, открытый в окне без интерфейса Chrome (popup «Отдельным окном» 0.7.3,
  // оставшееся или восстановленное после перезапуска), не берём — иначе ↗ выводит в фокус «непонятное окно» (сн.5).
  const normalWin = (id) => chrome.windows.get(id).then((w) => w.type === 'normal', () => false);
  // Вкладка уже активна. Ошибка фокуса окна не должна открыть сайт второй раз.
  const focusWin = async (id) => {
    try { await chrome.windows.update(id, { focused: true }); }
    catch (err) {
      if (!web) throw err;
      return { ok: true, focused: false, otherWindow: id !== from?.windowId };
    }
    return { ok: true };
  };
  const find = async () => {
    // Список неизвестен — ещё попытка до query (Claude, круг 6); нет — честное «не знаю»: без фокуса, вкладкой.
    if (web) await webLoad();
    const tabs = await (web ? webWait(chrome.tabs.query({ windowType: 'normal' })) : chrome.tabs.query({ windowType: 'normal' }));
    let same = tabs.find(ownTab);
    if (!same && web && webKnown) {
      const saved = webList[want];
      if (saved) {
        same = tabs.find((t) => t.id === saved.id && !t.url && !t.pendingUrl);
        if (!same) webEvent(saved.id);
      }
    }
    // Свою страницу просмотра tabs.query без права tabs отдаёт без адреса — ищем её среди страниц расширения. Только
    // страницу вкладки в другой вкладке: рамка просмотра в самом чате — тоже «TAB», с ней кнопка ↗ не открывала ничего.
    if (!same && !web && chrome.runtime.getContexts) {
      for (const x of await chrome.runtime.getContexts({ contextTypes: ['TAB'] })) {
        if (!(x.tabId >= 0 && x.frameId === 0 && x.tabId !== sender.tab?.id && ownTab({ url: x.documentUrl }))) continue;
        if (await normalWin(x.windowId)) { same = { id: x.tabId, windowId: x.windowId }; break; }
      }
    }
    return same;
  };
  // Сайт: поиск — шагом очереди, после прочитанного списка и всех событий до него.
  const run = () => (web ? webTabs.then(() => webStep(find)) : find()).then(async (same) => {
    if (!same) return false;
    // Клик по ссылке: сами не переключаем — называем вкладку чату; переключит он (darhanio:focus-tab), только
    // если ещё ждёт. Срок у чата 1 с: проверка срока здесь не спасала — переключение могло кончиться после него, и
    // выходило два исхода сразу (просмотр рядом и фокус на вкладку).
    if (msg.focusOnly) return same;
    try {
      // Скрытый адрес (Astra, круг 6): пока find ждал query, могли прийти события ухода A на B — они в очереди за find.
      // Проверка привязки — шагом в хвост очереди, после них, и активация в том же шаге; привязка снята — обычное открытие.
      // События, пришедшие уже за этим шагом (очередь была занята другой ссылкой, Astra круг 7), — по отметке webPending:
      // проверка уходит новым шагом за них (Astra, круг 8: первый complete A подтверждает запись, отказ давал вторую A) и
      // смотрит отметку и id снова. Новый шаг — снаружи текущего: ждать свой шаг изнутри — тупик.
      if (web && !same.url && !same.pendingUrl) {
        const activate = async () => {
          if (webList[want]?.id !== same.id) return false;
          if (webPending.has(same.id)) return null;
          await webWait(chrome.tabs.update(same.id, { active: true }));
          return true;
        };
        let still;
        do { still = await webStep(activate); } while (still === null);
        if (!still) return false;
      } else await chrome.tabs.update(same.id, { active: true });
    } catch (err) {
      if (!web) throw err;
      return { error: 'activate' };
    }
    return focusWin(same.windowId);
  }).catch((e) => (web && e !== webSlow ? { error: 'query' } : false)).then((done) => { // сбой поиска у сайта — не «вкладки нет»: ошибка (hvTabFail), без дубля; завис — обычным путём
    if (done && msg.focusOnly) { reply({ ok: true, tabId: done.id, windowId: done.windowId }); return; }
    if (done?.error) { reply(done); return; }
    if (done) { reply({ ...done, reused: true }); return; }
    // Клик по ссылке на файл: только переключить на уже открытую вкладку; нет её — чат откроет просмотр рядом.
    if (msg.focusOnly) { reply({ ok: false }); return; }
    // Новой вкладкой Chrome рядом с чатом, в фокусе. .md и локальный файл без доступа — страницей просмотра.
    // Чат сам в окне не типа normal (popup, «Открыть в приложении»): вкладку туда не положить — в последнее обычное окно.
    const tab = async (u) => {
      const near = from && await normalWin(from.windowId) ? { index: from.index + 1, windowId: from.windowId, openerTabId: from.id }
        : await chrome.windows.getLastFocused({ windowTypes: ['normal'] }).then((w) => ({ windowId: w.id }), () => ({}));
      const t = await chrome.tabs.create({ url: u, active: true, ...near });
      if (web) await webStep(async () => {
        delete webList[want]; // новая запись — в конец, старые уходят первыми
        webList[want] = { id: t.id, ready: false };
        // События, пришедшие раньше записи (loading, а то и complete), — по порядку с пустого состояния, иначе ready
        // застрял бы; затем статус из ответа tabs.create. Ответ — снимок вкладки на момент создания, не позднее событий;
        // complete в нём (страница уже была загружена) лишь подтверждает уцелевшую запись, loading ничего не меняет.
        for (const c of webEarly.get(t.id) || []) if (webList[want]) webApply(want, c);
        webEarly.delete(t.id);
        if (webList[want] && t.status === 'complete') webList[want].ready = true;
        for (const u of Object.keys(webList).slice(0, -WEB_MAX)) delete webList[u];
        webListen();
        await saveWebTabs(true);
      });
      return focusWin(t.windowId);
    };
    // Локальный файл — через страницу просмотра: она проверит, что он есть на Маке, и перейдёт на него (файл облачной
    // сессии напрямую давал страницу ошибки Chrome).
    return (web ? tab(url.href) : tab(msg.viewer ? viewer() : `${viewer()}&go=1`).catch(() => tab(viewer())))
      .then(reply, (e) => reply({ error: String(e?.message || e) }));
  });
  // Два быстрых щелчка: второй ищет вкладку, когда первый уже получил её id.
  if (web) {
    const task = (webOpening.get(want) || Promise.resolve()).catch(() => {}).then(run);
    webOpening.set(want, task);
    webListen();
    task.finally(() => {
      if (webOpening.get(want) === task) webOpening.delete(want);
      if (!webOpening.size) { webEarly.clear(); webListen(); }
    });
  } else run();
  return true;
});
/* «Отобразить на мониторе» у плавающего HTML-окна. darhanio:displays —
   список мониторов (system.display, предупреждения при установке нет), here — тот, где окно чата; darhanio:open-on-display —
   файл отдельным окном Chrome на выбранном мониторе, развёрнутым. Локальный файл — через страницу просмотра (go=1), как
   «Новая вкладка». Ответ — { ok } или { error }.
   system.display — необязательное право (r7-magazin2, решение 5: в магазине — только нужные права): нет его — { ok, list: [],
   perm: false }; с ask (нажатие на кнопку) — ещё окошко dispperm.html: попросить у Chrome может только страница расширения. */
const DISP_PERM = { permissions: ['system.display'] };
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  if (msg?.type !== 'darhanio:displays') return;
  const win = sender.tab ? chrome.windows.get(sender.tab.windowId).catch(() => null) : Promise.resolve(null);
  chrome.permissions.contains(DISP_PERM).then(async (has) => {
    if (has) return true;
    if (msg.ask) await chrome.windows.create({ url: chrome.runtime.getURL(`dispperm.html?theme=${msg.theme === 'light' ? 'light' : 'dark'}&lang=${msg.lang === 'en' ? 'en' : 'ru'}`), type: 'popup', width: 420, height: 230, focused: true });
    return false;
  }).then((has) => (has ? Promise.all([chrome.system.display.getInfo(), win]) : null)).then((x) => {
    if (!x) { reply({ ok: true, list: [], perm: false }); return; }
    const [ds, w] = x;
    const cx = w ? w.left + w.width / 2 : NaN;
    const cy = w ? w.top + w.height / 2 : NaN;
    reply({ ok: true, list: ds.filter((d) => d.isEnabled !== false && !d.mirroringSourceId).map((d) => {
      const b = d.bounds;
      return { id: d.id, name: d.name || '', primary: !!d.isPrimary, w: b.width, h: b.height,
        here: cx >= b.left && cx < b.left + b.width && cy >= b.top && cy < b.top + b.height };
    }) });
  }, (e) => reply({ error: String(e?.message || e) }));
  return true;
});
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  if (msg?.type !== 'darhanio:open-on-display' || typeof msg.url !== 'string' || typeof msg.display !== 'string') return;
  let url;
  try { url = new URL(msg.url); } catch { reply({ error: 'bad' }); return; }
  if (!['file:', 'http:', 'https:'].includes(url.protocol)) { reply({ error: 'bad' }); return; }
  const viewer = chrome.runtime.getURL(`viewer.html?u=${encodeURIComponent(url.href)}`);
  const page = msg.viewer ? viewer : url.protocol === 'file:' ? `${viewer}&go=1` : url.href;
  Promise.resolve().then(() => chrome.system.display.getInfo()).then(async (ds) => { // нет права — chrome.system.display нет: ошибка в ответ
    const d = ds.find((x) => x.id === msg.display);
    if (!d) throw new Error('нет монитора');
    const a = d.workArea || d.bounds;
    // Сперва окно в границах монитора, потом «развернуть»: state вместе с границами Chrome не принимает.
    const w = await chrome.windows.create({ url: page, type: 'normal', focused: true, left: a.left, top: a.top, width: a.width, height: a.height });
    await chrome.windows.update(w.id, { state: 'maximized' }).catch(() => {});
  }).then(() => reply({ ok: true }), (e) => reply({ error: String(e?.message || e) }));
  return true;
});
// Фокус на вкладку уже открытого файла — по подтверждению чата (ответ open-file с focusOnly пришёл в срок).
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  if (msg?.type !== 'darhanio:focus-tab' || !Number.isInteger(msg.tabId)) return;
  chrome.tabs.update(msg.tabId, { active: true })
    .then((t) => chrome.windows.update(t.windowId, { focused: true }))
    .then(() => reply({ ok: true }), (e) => reply({ error: String(e?.message || e) }));
  return true;
});
// Расширения Darhanio (content.js раздел 68): модуль ext/<id>.js — по выбору пункта меню «…», в мир скрипта
// вкладки (ISOLATED, как content.js: ему виден globalThis.DarhanioExt, странице — нет). Только своими файлами из пакета;
// список — EXT_LIST в feat/ext.js, здесь проверяем лишь вид имени. Большое расширение — частями: files строки
// EXT_LIST (1–8 файлов ext/<имя>.js, по порядку — одним executeScript); нет files — [ext/<id>.js]. Ответ — { ok } или { error }.
// Заметки A и B — из своих папок: ext/notes-a/<имя>.js, ext/notes-b/<имя>.js (одна папка вглубь).
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  if (msg?.type !== 'darhanio:ext' || typeof msg.id !== 'string' || !/^[a-z0-9-]{1,24}$/.test(msg.id) || !sender.tab?.id) return;
  const files = msg.files ?? [`ext/${msg.id}.js`];
  if (!Array.isArray(files) || !files.length || files.length > 8 || !files.every((f) => typeof f === 'string' && /^ext\/(?:[a-z0-9-]{1,24}\/)?[a-z0-9-]{1,24}\.js$/.test(f))) return reply({ error: 'bad files' });
  chrome.scripting.executeScript({ target: { tabId: sender.tab.id, frameIds: [sender.frameId ?? 0] }, files })
    .then(() => reply({ ok: true }), (e) => reply({ error: String(e?.message || e) }));
  return true;
});
