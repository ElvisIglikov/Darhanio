// core/store-2.js — слой вида вкладки: своё оформление у каждой вкладки и чата поверх общего слоя (lookGet, lookSet, lookPut).
// Пила (tools/pila) из content.js: «18. Темы». Часть 2 из 2: порядок действий при загрузке (п. 2.3).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: feat/themes.js (D.themes.VIEWER_LOOK_KEY, D.themes.LOOK_KEYS, D.themes.lookDrop),
//   core/store.js (D.store.LOOK_PANELS, D.store.lookBase), feat/context.js (D.context.sessionId),
//   core/loop.js (D.loop.schedule).
// Зовут: feat/themes-menu.js ×10, feat/themes-cveta.js ×5, feat/theme-menu.js ×3, feat/themes-2.js ×3,
//   feat/dock.js ×2, feat/limits.js ×2, feat/uizoom.js ×2, feat/header.js ×2, feat/viewer.js ×2, core/store.js ×2,
//   feat/themes-svoy.js ×2, feat/themes-more.js ×2, feat/themes-first.js ×2, feat/html-panel.js ×2,
//   feat/header-2.js ×2, feat/fonts.js ×2, feat/improve.js ×1, feat/viewer-3.js ×1, feat/viewer-7.js ×1,
//   feat/themes.js ×1, feat/nav-pryzhok.js ×1, feat/html.js ×1, feat/html-menu.js ×1, feat/video.js ×1,
//   feat/fullview.js ×1, feat/dock-6.js ×1, feat/chatday.js ×1, feat/ext-dock.js ×1.
// Отдаёт D.store: LOOK_SHARED, LOOK_PUSH, LOOK_PING, TAB_KEY, TAB_ID, jsonGet, lookOk, look, lookGen, lookGet,
//   lookSnap, lookSave, lookPut, lookSet, lookChatSync, lookFresh.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - три слоя вида: снимок вкладки в sessionStorage (darhanio.look — переживает перезагрузку
//     и дубль вкладки), запись чата в localStorage (darhanio.look.chat.<чат> — «закрыл и открыл» тот же чат), общий
//     слой — ключи как есть в localStorage (вид новой вкладки; меняет только «Применить → Ко всем вкладкам»).
//   - LOOK_SHARED — общие для всех вкладок сразу, мимо снимка: шрифт и место шапки, вид просмотрщика.
//   - какой ключ идёт через этот слой, — опись D.KEYS (поле look, core/store.js); D.store.get/set зовут lookGet/lookSet.
// Камни:
//   - lookSet ключа не из D.themes.LOOK_KEYS кладёт его в снимок вкладки: ключ вида заводить в описи и в LOOK_KEYS.
//   - запись чата старше «Ко всем вкладкам» не берётся; панели из чужого экрана — тоже (lookScr).
// Проверка: tools/test/unit/store.test.js, зоны temy и pole.
(() => {
  const D = globalThis.Darhanio;
  /* шапка —
     шрифт и размер названия, место папки, «Заголовок чата: скрыть» — общие для всех чатов, вкладок и окон (localStorage,
     другие вкладки ловят storage), а не вид вкладки: прежде они жили в снимке вкладки, и новая вкладка или
     окно брали общий слой, пока не нажать «Применить → Ко всем вкладкам». Выбор, сделанный раньше во вкладке, при
     первом запуске переносится в общий слой, если там ещё пусто. */
  const LOOK_SHARED = ['darhanio.panel.font', 'darhanio.panel.size', 'darhanio.folder.pos', 'darhanio.title.off', D.themes.VIEWER_LOOK_KEY, 'darhanio.vwLayout'];
  const LOOK_SS = 'darhanio.look';
  const LOOK_ALL = 'darhanio.look.all';
  const LOOK_PUSH = 'darhanio.look.push';
  const LOOK_PING = 'darhanio.look.ping';
  const LOOK_CHAT = 'darhanio.look.chat.';
  const TAB_KEY = 'darhanio.tab.';
  const TAB_ID = Math.random().toString(36).slice(2, 10); // в памяти: у дубля вкладки свой
  const jsonGet = (st, k) => { try { return JSON.parse(st.getItem(k) || 'null'); } catch { return null; } };
  const lookOk = (x) => !!x?.v && typeof x.v === 'object';
  const allAt = () => jsonGet(localStorage, LOOK_ALL)?.at || 0;
  // Запись чата старше «Ко всем вкладкам» не берём — иначе старый чат открылся бы в прежнем виде.
  // запись чата одна на все окна этого чата («Окна вместе»): панели (поле сбоку или снизу, высота, просмотр HTML)
  // из неё берём, только если она записана на экране того же размера; окно с другого монитора — панели свои (общий слой).
  const lookScr = () => `${screen.width}x${screen.height}`;
  const lookOfChat = (s) => {
    const r = s ? jsonGet(localStorage, LOOK_CHAT + s) : null;
    if (!lookOk(r) || !(r.at >= allAt())) return null;
    const v = r.scr && r.scr !== lookScr() ? Object.fromEntries(Object.entries(r.v).filter(([k]) => !D.store.LOOK_PANELS.includes(k))) : r.v;
    return { v, src: 'chat', at: r.at };
  };
  let look = jsonGet(sessionStorage, LOOK_SS); // { v: {ключ: значение|null}, src: 'user'|'push'|'chat', at }
  // Вкладку, усыплённую Chrome, «Ко всем» не застало — её снимок старше, берём общий слой.
  // панели «Ко всем» не трогает — свои панели вкладки остаются, оформление — из общего слоя.
  if (lookOk(look) && !(look.at >= allAt())) look = { v: Object.fromEntries(D.store.LOOK_PANELS.filter((k) => k in look.v).map((k) => [k, look.v[k]])), src: 'user', at: allAt() };
  else if (!lookOk(look)) look = lookOfChat(D.context.sessionId());
  let lookChat = D.context.sessionId();
  for (const k of LOOK_SHARED) {
    const x = look?.v?.[k];
    try { if (x != null && localStorage.getItem(k) == null) localStorage.setItem(k, x); } catch {}
  }
  const lookGet = (k) => {
    if (!LOOK_SHARED.includes(k) && look && k in look.v) return look.v[k];
    try { return localStorage.getItem(k); } catch { return null; }
  };
  const lookSnap = () => Object.fromEntries(D.themes.LOOK_KEYS.map((k) => [k, lookGet(k)]));
  /* круг 3 (ревью Astra, блокер 1): запись чата — под чатом, с которого снимок взят (lookChat), а не под нынешним
     адресом: адрес сменился, а кадр с lookChatSync ещё не прошёл — снимок чата А ушёл бы в запись чата Б. */
  const lookSave = () => {
    try { sessionStorage.setItem(LOOK_SS, JSON.stringify(look)); } catch {} // не записалось — вид держится в памяти
    const s = lookChat;
    if (!s) return;
    try {
      localStorage.setItem(LOOK_CHAT + s, JSON.stringify({ v: look.v, at: look.at, scr: lookScr() }));
      const rows = []; // не больше 100 чатов: самые старые — вон
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(LOOK_CHAT)) rows.push([k, jsonGet(localStorage, k)?.at || 0]); }
      if (rows.length > 100) rows.sort((a, b) => a[1] - b[1]).slice(0, rows.length - 100).forEach(([k]) => localStorage.removeItem(k));
    } catch {}
  };
  // Полный снимок, а не правка одного ключа: иначе «Ко всем» с другой вкладки протекло бы сюда через общий слой.
  /* круг 11 (ревью Astra круга 10, важно 1 и 2): поколение выбора темы вкладки — +1 на каждую запись ключей темы
     (не панелей: высота поля, сторона, просмотр — LOOK_PANELS) и на каждую замену снимка целиком («Ко всем» из другой
     вкладки, переход в чат со своей записью). Прежде меткой служила ссылка на весь снимок (D.store.look): высота поля
     срывала назначение образца, а на первом запуске (look === null) ссылка не менялась вовсе. Счёт с 0. */
  let lookGen = 0;
  const lookPut = (vals, src = 'user', at = Date.now()) => {
    if (Object.keys(vals).some((k) => !D.store.LOOK_PANELS.includes(k))) lookGen++;
    look = { v: { ...lookSnap(), ...vals }, src, at }; lookSave();
  };
  const lookSet = (k, v) => {
    if (LOOK_SHARED.includes(k)) return D.store.lookBase(k, v == null ? null : String(v));
    lookPut({ [k]: v ?? null });
    return true; // снимок остаётся в памяти даже при отказе sessionStorage
  };
  // Вкладка перешла в другой чат (без перезагрузки): свой выбор едет с ней и запоминается для нового чата; вид,
  // взятый из записи прошлого чата, меняется на запись нового (нет её — общий слой).
  const lookChatSync = () => {
    const s = D.context.sessionId();
    if (s === lookChat) return;
    lookChat = s;
    if (look && look.src !== 'chat') return lookSave();
    look = lookOfChat(s);
    lookGen++;
    if (look) lookSave(); else try { sessionStorage.removeItem(LOOK_SS); } catch {}
    D.themes.lookDrop(); // панели нового чата; остальные ключи панелей читаются на каждом проходе
    D.loop.schedule();
  };
  /* круг 4 (ревью Astra круга 3, блокер 3): адрес сменился, а кадр с lookChatSync ещё не прошёл — снимок ещё
     прошлого чата. Щелчок палитры или меню в это окно читал бы основу и панели чата А, а писал результат под А и (следующим
     кадром) в Б. → true — снимок того чата, что в адресе; false — был чужой: синхронизирован сейчас, писать нельзя. */
  const lookFresh = () => { if (D.context.sessionId() === lookChat) return true; lookChatSync(); return false; };
  Object.defineProperties(D.store, Object.getOwnPropertyDescriptors({
    LOOK_SHARED, LOOK_PUSH, LOOK_PING, TAB_KEY, TAB_ID, jsonGet, lookOk,
    get look() { return look; }, set look(v$) { look = v$; lookGen++; }, get lookGen() { return lookGen; },
    lookGet, lookSnap, lookSave, lookPut, lookSet,
    lookChatSync, lookFresh,
  }));
})();
