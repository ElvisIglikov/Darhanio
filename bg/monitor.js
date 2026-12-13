// bg/monitor.js — фон: «Второй экран» (Second display; был «HTML-монитор») — отдельное окно Chrome, куда уходят HTML-файлы, ссылки и копии файлов из чата.
//
// Опоры: — (D.* в фоне нет; только chrome.*; DISP_PERM — bg/tabs.js, грузится раньше).
// Зовут: никто — только сообщения chrome.runtime: darhanio:html-monitor (feat/html-monitor.js, monitor.js) и пункт
//   «Второй экран» в меню значка (правая кнопка по «D»).
// Отдаёт: — (слушатели при загрузке).
// Почему так:
//   - монитор — окно второго экрана, которое становится просмотрщиком: человек ставит его один раз, дальше всё, что
//     он открывает в чате, грузится в одну вкладку этого окна (подмена адреса, вкладки не плодятся).
//   - место окна: два экрана и есть право system.display — второй экран во весь экран; один экран — пополам с окном
//     чата (чат — своя половина, монитор — другая); человек потом двигал окно — следующий раз ставим туда же
//     (HMON_PLACE). Выключили — чату, поделённому нами, возвращаем прежнее место, если его с тех пор не трогали.
//   - состояние в chrome.storage.local (HMON_KEY): его читает и слушает страница claude.ai — кнопка горит, щелчок
//     уходит на монитор. Окно или вкладку монитора закрыли — ключ убираем, режим выключен.
// Камни:
//   - адрес чужого сайта во вкладке монитора без права «tabs» не виден — вкладку держим по id (HMON_KEY.tab).
//   - после перезапуска Chrome id окон другие — ключ чистим при старте (onStartup) и при каждом обращении (hmonAlive).
//   - имена верхнего уровня — с hmon/HMON: части фона в одном окружении.
// Проверка: стенд live/ — включить кнопкой просмотра, открыть 2–3 HTML из ленты, закрыть окно монитора.
// Образец вызова (со страницы):
//   chrome.runtime.sendMessage({ type: 'darhanio:html-monitor', cmd: 'show', url, viewer: false }, (r) => r?.ok);

const HMON_KEY = 'darhanio-hmon'; // { win, tab, chat, prev, chatSet, set, half } — монитор включён
const HMON_PLACE = 'darhanio-hmon-place'; // { left, top, width, height, state, half } — где окно было в прошлый раз
const HMON_MENU = 'darhanio-hmon';
const HMON_IMG = 'darhanio-hmon-img'; // картинка из чата (data:) для monitor.html?img — storage.session, до 10 МБ
const hmonGet = () => chrome.storage.local.get(HMON_KEY).then((r) => r[HMON_KEY] || null);
const hmonWin = (id) => (id == null ? Promise.resolve(null) : chrome.windows.get(id).catch(() => null));
const hmonBox = (w) => ({ left: w.left, top: w.top, width: w.width, height: w.height });
const hmonNear = (a, b) => !!(a && b) && ['left', 'top', 'width', 'height'].every((k) => Math.abs(a[k] - b[k]) < 24);
const hmonRu = () => bgRu(); // язык claude.ai (bg/icon.js)
const hmonTitle = () => (hmonRu() ? 'Второй экран' : 'Second display');
// Запросы из разных вкладок и меню значка идут по очереди: второй «вкл» должен увидеть запись первого.
let hmonQ = Promise.resolve();
const hmonDo = (run) => { const p = hmonQ.then(run); hmonQ = p.catch(() => {}); return p; };
const hmonFailed = new Map(); // окно → адрес монитора, если вкладку не удалось определить при откате
// Сменился язык claude.ai (darhanio.lang, bg/icon.js) — пункт меню значка на новом языке.
chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && ch['darhanio.lang']) chrome.contextMenus.update(HMON_MENU, { title: hmonTitle() }, () => void chrome.runtime.lastError); });

function hmonMenuSet(on) {
  const no = () => void chrome.runtime.lastError;
  chrome.contextMenus.update(HMON_MENU, { checked: !!on }, () => {
    if (!chrome.runtime.lastError) return;
    chrome.contextMenus.create({ id: HMON_MENU, type: 'checkbox', checked: !!on, title: hmonTitle(), contexts: ['action'] }, no);
  });
}

async function hmonDrop(st, close) {
  // В окно могли добавить другие вкладки или утащить монитор в окно чата. Закрываем только свою вкладку.
  if (close && st.tab != null) {
    try { await chrome.tabs.remove(st.tab); } catch (e) {
      // Человек мог уже закрыть вкладку сам. Если она жива, оставляем привязку для повторного выключения.
      if (await chrome.tabs.get(st.tab).catch(() => null)) { hmonMenuSet(true); throw e; }
    }
  }
  // Чат делили пополам — вернуть ему прежнее место, если его с тех пор не двигали.
  const c = st.prev && await hmonWin(st.chat);
  if (c && hmonNear(c, st.chatSet)) {
    await chrome.windows.update(c.id, st.prev.state === 'normal' ? hmonBox(st.prev) : { state: st.prev.state }).catch(() => {});
  }
  await chrome.storage.local.remove(HMON_KEY);
  hmonMenuSet(false);
}

async function hmonAlive() {
  const st = await hmonGet();
  if (st && await hmonWin(st.win)) return st;
  if (st) await hmonDrop(st, false);
  return null;
}

// Рабочая область другого экрана (не того, где чат); нет права или экран один — null.
async function hmonOther(chat) {
  if (!chrome.system?.display || !await chrome.permissions.contains(DISP_PERM).catch(() => false)) return null;
  const ds = (await chrome.system.display.getInfo().catch(() => [])).filter((d) => d.isEnabled !== false && !d.mirroringSourceId);
  const cx = chat ? chat.left + chat.width / 2 : NaN;
  const cy = chat ? chat.top + chat.height / 2 : NaN;
  const away = ds.filter((d) => { const b = d.bounds; return !(cx >= b.left && cx < b.left + b.width && cy >= b.top && cy < b.top + b.height); });
  if (!away.length || ds.length < 2) return null;
  const d = away.find((x) => !x.isPrimary) || away[0];
  return hmonBox(d.workArea || d.bounds);
}

const hmonArea = (a) => a && ['left', 'top', 'width', 'height'].every((k) => Number.isFinite(a[k])) && a.width >= 600 && a.height >= 300;

async function hmonOpen(msg, chatId) {
  const old = await hmonAlive();
  if (old) return old;
  const place = (await chrome.storage.local.get(HMON_PLACE).catch(() => ({})))[HMON_PLACE] || null;
  const chat = await hmonWin(chatId);
  const url = chrome.runtime.getURL(`monitor.html?theme=${msg.theme === 'light' ? 'light' : 'dark'}&lang=${msg.lang === 'en' ? 'en' : 'ru'}`);
  let b = null, state = 'normal', half = null, prev = null, chatSet = null;
  if (place && !place.half && hmonArea(place)) { b = hmonBox(place); state = ['maximized', 'fullscreen'].includes(place.state) ? place.state : 'normal'; }
  if (!b && msg.ext) { b = await hmonOther(chat); if (b) state = 'maximized'; }
  // Один экран (или нет права на список экранов): чат и монитор — пополам рабочей области экрана чата.
  if (!b && chat && chat.type === 'normal' && hmonArea(msg.area)) {
    const a = msg.area;
    const w1 = Math.round(a.width / 2);
    half = place?.half === 'left' ? 'left' : 'right';
    b = half === 'left' ? { left: a.left, top: a.top, width: w1, height: a.height } : { left: a.left + w1, top: a.top, width: a.width - w1, height: a.height };
    chatSet = half === 'left' ? { left: a.left + w1, top: a.top, width: a.width - w1, height: a.height } : { left: a.left, top: a.top, width: w1, height: a.height };
    prev = { ...hmonBox(chat), state: chat.state };
    if (chat.state !== 'normal') await chrome.windows.update(chat.id, { state: 'normal' }).catch(() => {});
    await chrome.windows.update(chat.id, chatSet).catch(() => {});
  }
  // Место известно — окно не забирает фокус у чата; нет — в фокусе, чтобы его заметили и перенесли.
  const st = { win: null, tab: null, chat: chat?.id ?? null, prev, chatSet, set: b, half };
  try {
    const w = await chrome.windows.create({ url, type: 'normal', focused: !b, ...(b || { width: 1100, height: 800 }) });
    st.win = w.id;
    st.tab = w.tabs?.[0]?.id ?? null;
    if (st.tab == null) {
      const tabs = await chrome.tabs.query({ windowId: w.id });
      st.tab = tabs.find((t) => t.url === url || t.pendingUrl === url)?.id ?? null;
      // Без права tabs Chrome может скрыть даже адрес monitor.html. Не угадывать по порядку вкладок.
      if (st.tab == null && chrome.runtime.getContexts) {
        const contexts = await chrome.runtime.getContexts({ contextTypes: ['TAB'], windowIds: [w.id] });
        const own = contexts.filter((x) => x.windowId === w.id && x.frameId === 0 && x.tabId >= 0 && x.documentUrl === url);
        if (own.length === 1) st.tab = own[0].tabId;
      }
      if (st.tab == null) throw new Error('monitor-tab');
    }
    if (b) await chrome.windows.update(w.id, b).catch(() => {}); // create границы иногда не берёт (другой экран, headless)
    if (state !== 'normal') await chrome.windows.update(w.id, { state }).catch(() => {});
    await chrome.storage.local.set({ [HMON_KEY]: st, [HMON_PLACE]: { ...(b || hmonBox(w)), state, half } });
  } catch (e) {
    // create вернул окно без ID вкладки. Перед откатом ещё раз проверяем, не добавили ли туда чужую.
    if (st.tab == null && st.win != null && st.win !== chatId) {
      const tabs = await chrome.tabs.query({ windowId: st.win }).catch(() => null);
      const own = tabs?.find((t) => (t.pendingUrl || t.url) === url);
      if (own?.id != null) st.tab = own.id;
      else if (tabs?.length === 0 || (tabs?.length === 1 && own)) await chrome.windows.remove(st.win).catch(() => hmonFailed.set(st.win, url));
      else hmonFailed.set(st.win, url);
    }
    await hmonDrop(st, true); // окно не открылось или запись не прошла — вернуть чат на место
    throw e;
  }
  hmonMenuSet(true);
  return st;
}

// Адрес для вкладки монитора — как у «Новой вкладки» (bg/tabs.js, open-file): .md и локальный файл — страницей
// просмотра, сайт — сам; копия файла с claude.ai (вложение, PDF из чата) — страницей просмотра по ссылке копии.
function hmonPage(msg) {
  const v = (q) => chrome.runtime.getURL(`viewer.html?${q}`);
  const lang = `lang=${msg.lang === 'en' ? 'en' : 'ru'}`;
  const COPY = /^https:\/\/claude\.ai\/api\/organizations\/[\w-]+\/files\/[\w-]+\/contents(?=[?#]|$)/;
  const copy = typeof msg.copy === 'string' && COPY.test(msg.copy) ? msg.copy : '';
  const name = `n=${encodeURIComponent(typeof msg.name === 'string' ? msg.name.slice(0, 300) : '')}`;
  if (typeof msg.url === 'string' && msg.url) {
    let u;
    try { u = new URL(msg.url); } catch { return ''; }
    if (!['file:', 'http:', 'https:'].includes(u.protocol)) return '';
    const page = Number.isInteger(msg.page) && msg.page > 0 ? msg.page : 0;
    const vu = v(`u=${encodeURIComponent(u.href)}${copy ? `&c=${encodeURIComponent(copy)}` : ''}${page ? `&pg=${page}` : ''}`);
    return msg.viewer ? vu : u.protocol === 'file:' ? `${vu}&go=1` : u.href;
  }
  if (copy && msg.pdf) return v(`c=${encodeURIComponent(copy)}&${name}&${lang}`);
  if (copy) return v(`h=1&d=${encodeURIComponent(copy)}&${name}&${lang}`);
  return '';
}

async function hmonShow(msg) {
  const st = await hmonAlive();
  if (!st) return { ok: false, off: true };
  if (st.tab == null) return { error: 'monitor-tab' };
  let page = hmonPage(msg);
  // Картинка из чата (data:image, feat/html-monitor.js showImg): адрес вкладке не дать — несём через storage.session.
  if (!page && typeof msg.img === 'string' && /^data:image\//i.test(msg.img)) {
    await chrome.storage.session.set({ [HMON_IMG]: msg.img });
    page = chrome.runtime.getURL(`monitor.html?img=${Date.now()}&lang=${msg.lang === 'en' ? 'en' : 'ru'}`);
  }
  if (!page) return { error: 'bad' };
  const t = st.tab != null ? await chrome.tabs.get(st.tab).catch(() => null) : null;
  if (t && t.windowId === st.win) await chrome.tabs.update(t.id, { url: page, active: true });
  else {
    const n = await chrome.tabs.create({ windowId: st.win, url: page, active: true });
    await chrome.storage.local.set({ [HMON_KEY]: { ...st, tab: n.id } });
  }
  const w = await hmonWin(st.win);
  if (w?.state === 'minimized') await chrome.windows.update(st.win, { state: 'normal' }).catch(() => {});
  return { ok: true };
}

// Кнопка «На второй экран» страницы монитора (право дали только что): окно — на другой экран, во весь экран; чату,
// поделённому нами пополам, — прежнее место.
async function hmonPlace() {
  const st = await hmonAlive();
  if (!st) return { ok: false, off: true };
  const chat = await hmonWin(st.chat) || await chrome.windows.getLastFocused({ windowTypes: ['normal'] }).catch(() => null);
  const b = await hmonOther(chat?.id === st.win ? null : chat);
  if (!b) return { ok: false, one: true };
  await chrome.windows.update(st.win, { state: 'normal' }).catch(() => {});
  await chrome.windows.update(st.win, b);
  await chrome.windows.update(st.win, { state: 'maximized' }).catch(() => {});
  const c = st.prev && await hmonWin(st.chat);
  if (c && hmonNear(c, st.chatSet)) await chrome.windows.update(c.id, st.prev.state === 'normal' ? hmonBox(st.prev) : { state: st.prev.state }).catch(() => {});
  await chrome.storage.local.set({ [HMON_KEY]: { ...st, prev: null, chatSet: null, set: b, half: null }, [HMON_PLACE]: { ...b, state: 'maximized', half: null } });
  return { ok: true };
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender) && !(sender.id === chrome.runtime.id && sender.url?.startsWith(chrome.runtime.getURL('monitor.html?'))
      && ['off', 'place', 'ready'].includes(msg?.cmd))) return;
  if (msg?.type !== 'darhanio:html-monitor') return;
  const run = {
    // ready идёт в той же очереди, после завершения on. Закрыться может только сама страница этого запуска.
    ready: () => {
      const win = sender.tab?.windowId;
      return { close: sender.frameId === 0 && !!sender.url && hmonFailed.get(win) === sender.url && hmonFailed.delete(win) };
    },
    on: () => hmonOpen(msg, sender.tab?.windowId).then(() => ({ ok: true })),
    off: async () => {
      const st = await hmonGet();
      if (st && st.tab == null) return { error: 'monitor-tab' };
      if (st) await hmonDrop(st, true);
      return { ok: true };
    },
    show: () => hmonShow(msg),
    place: () => hmonPlace(),
  }[msg.cmd];
  if (!run) return;
  hmonDo(run).then(reply, (e) => reply({ error: String(e?.message || e) }));
  return true;
});

// Окно монитора двигали или тянули — запомнить место; осталось ровно нашей половиной — помним «пополам».
chrome.windows.onBoundsChanged.addListener((w) => {
  hmonGet().then((st) => {
    if (!st || w.id !== st.win) return;
    const half = st.half && hmonNear(w, st.set) ? st.half : null;
    chrome.storage.local.set({ [HMON_PLACE]: { ...hmonBox(w), state: w.state || 'normal', half } }).catch(() => {});
  }, (e) => console.debug('Darhanio: не прочитано окно монитора', e));
});
chrome.windows.onRemoved.addListener((id) => {
  hmonFailed.delete(id);
  hmonDo(async () => {
    const st = await hmonGet();
    if (st && st.win === id) await hmonDrop(st, false);
  });
});
chrome.tabs.onRemoved.addListener((id, info) => {
  if (!info.isWindowClosing) hmonDo(async () => {
    const st = await hmonGet();
    if (st && st.tab === id) await hmonDrop(st, false);
  });
});
// Вкладку монитора утащили в другое окно — монитор теперь там.
chrome.tabs.onAttached.addListener((id, info) => {
  hmonDo(async () => {
    const st = await hmonGet();
    if (st && st.tab === id) await chrome.storage.local.set({ [HMON_KEY]: { ...st, win: info.newWindowId } });
  });
});
chrome.runtime.onStartup.addListener(() => { chrome.storage.local.remove(HMON_KEY).catch(() => {}); });

// Меню значка «D»: «Второй экран» с галочкой (меню Chrome подписи под пунктом не даёт — пояснение и схема в окне
// монитора, monitor.html). Включение отсюда — без деления экрана: места чата фон не знает.
// Пункт создаётся после removeAll из bg/sys.js (вызовы contextMenus идут по порядку) — первым в меню значка.
chrome.runtime.onInstalled.addListener(() => { hmonMenuSet(false); hmonDo(hmonAlive).then((st) => hmonMenuSet(!!st), (e) => console.debug('Darhanio: не проверено окно монитора', e)); });
chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId !== HMON_MENU) return;
  hmonDo(async () => {
    const st = await hmonAlive();
    if (st) return hmonDrop(st, true);
    const w = await chrome.windows.getLastFocused({ windowTypes: ['normal'] }).catch(() => null);
    return hmonOpen({ ext: true, lang: hmonRu() ? 'ru' : 'en' }, w?.id);
  }).catch(() => hmonMenuSet(!!info.wasChecked));
});
