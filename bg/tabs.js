// bg/tabs.js — фон: открыть чат или файл вкладкой Chrome, окном на мониторе, перейти на вкладку; подключить во вкладку своё расширение.
//
// Опоры: — (D.* в фоне нет; только chrome.*; часть грузит background.js через importScripts).
// Зовут: никто — только сообщения chrome.runtime: darhanio:open-tab, open-file, displays, open-on-display, focus-tab,
//   fon, ext, read-check (кто шлёт — shared/consts.js).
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
//     tabs.query не отдаёт — поэтому OPENED (id вкладки, открытой нами) в storage.session.
//   - слушатель с ответом позже — return true; без него Chrome закроет канал до reply.
// Проверка: node tools/check.js --base main; прогон зон html (sboku, rezhimy) и rasshireniya под замком (tools/test/run.js).
// Образец вызова (со страницы):
//   chrome.runtime.sendMessage({ type: 'darhanio:open-file', url, viewer: true }).then((r) => r?.ok);

// «Открыть в новой вкладке» у чата в левом меню (content.js, раздел 20). Чат уже открыт в какой-то вкладке —
// переключаемся на неё и на её окно; нет — новая вкладка справа от текущей. Адреса вкладок claude.ai видны
// благодаря доступу к claude.ai (host_permissions), отдельное право «tabs» не нужно.
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!fromChat(sender)) return;
  if (msg?.type !== 'darhanio:open-tab' || typeof msg.url !== 'string') return;
  let url;
  try { url = new URL(msg.url); } catch { return; }
  const m = url.origin === 'https://claude.ai' && url.pathname.match(/^\/code\/(session_[A-Za-z0-9_-]+)/);
  if (!m) return;
  (async () => {
    const tabs = await chrome.tabs.query({ url: `https://claude.ai/code/${m[1]}*` });
    const open = tabs.find((t) => t.id !== sender.tab?.id) || tabs[0];
    if (open && open.id !== sender.tab?.id) {
      await chrome.tabs.update(open.id, { active: true });
      await chrome.windows.update(open.windowId, { focused: true });
      return;
    }
    const from = sender.tab;
    const t = await chrome.tabs.create({ url: url.href, active: true, ...(from ? { windowId: from.windowId, index: from.index + 1, openerTabId: from.id } : {}) });
    await chrome.windows.update(t.windowId, { focused: true }); // вкладка могла встать в другое окно — показать сразу
  })().catch(() => {});
});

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
const OPENED = 'openedTabs'; // адрес (norm) → id вкладки, открытой «Новой вкладкой» или сайтом без рамки
let openFileQ = Promise.resolve(); // поиск → открытие → запись id: два быстрых щелчка не должны оба увидеть пусто
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  if (msg?.type !== 'darhanio:open-file' || typeof msg.url !== 'string') return;
  let url;
  try { url = new URL(msg.url); } catch { reply({ error: 'bad' }); return; }
  if (!['file:', 'http:', 'https:'].includes(url.protocol)) { reply({ error: 'bad' }); return; }
  const from = sender.tab;
  // Копия PDF на claude.ai: файла нет на этом Маке — страница просмотра покажет её (viewer.js проверяет адрес так же).
  const copy = typeof msg.copy === 'string' && /^https:\/\/claude\.ai\/api\/organizations\/[\w-]+\/files\/[\w-]+\/contents(?=[?#]|$)/.test(msg.copy) ? msg.copy : '';
  // Лист PDF (раздел 56: «Новая вкладка» из меню листа) — p, как у рамки панели; viewer.js ставит его и при переходе на файл.
  const page = Number.isInteger(msg.page) && msg.page > 0 ? msg.page : 0;
  const viewer = () => chrome.runtime.getURL(`viewer.html?u=${encodeURIComponent(url.href)}${copy ? `&c=${encodeURIComponent(copy)}` : ''}${page ? `&pg=${page}` : ''}`);
  // Файл уже открыт вкладкой — переключаемся на неё, вторую не открываем. Адреса file:// видны благодаря host_permissions.
  const norm = (u) => {
    // %23 и %3F — часть имени файла. У сайта параметры запроса могут выбирать разные документы.
    const s = (u || '').split('#', 1)[0];
    if (!s.startsWith('file:')) return s;
    const path = s.split('?', 1)[0];
    try { return decodeURIComponent(path); } catch { return path; }
  };
  const want = [norm(url.href)];
  const ownTab = (t) => [t.url, t.pendingUrl].some((u) => {
    if (!u) return false;
    if (want.includes(norm(u))) return true;
    if (!u.startsWith(chrome.runtime.getURL('viewer.html'))) return false;
    try { return want.includes(norm(new URL(u).searchParams.get('u'))); } catch { return false; }
  });
  // Только вкладки обычных окон Chrome: файл, открытый в окне без интерфейса Chrome (popup «Отдельным окном» 0.7.3,
  // оставшееся или восстановленное после перезапуска), не берём — иначе ↗ выводит в фокус «непонятное окно» (сн.5).
  const normalWin = (id) => chrome.windows.get(id).then((w) => w.type === 'normal', () => false);
  openFileQ = openFileQ.then(() => chrome.tabs.query({ windowType: 'normal' })).then(async (tabs) => {
    let same = tabs.find(ownTab);
    // Вкладка, которую открыли мы сами: адрес сайта без права на него (github) tabs.query не отдаёт — узнаём по id
    // (круг 3 проверки: сайт без рамки на каждый клик открывал ещё вкладку). Адрес виден и уже другой — не она.
    if (!same) {
      const opened = (await chrome.storage.session.get(OPENED).catch(() => ({})))[OPENED] || {};
      const id = opened[want[0]];
      const t = id != null && tabs.find((x) => x.id === id);
      // Пустой адрес — «та же» только для сайта: адрес file: виден всегда, пуст — вкладка ушла на чужой сайт (
      // r3: фокус уходил туда, а в чате ничего). Устаревшую запись убираем.
      if (t && ((!(t.url || t.pendingUrl) && /^https?:$/.test(url.protocol)) || ownTab(t))) same = t;
      else if (id != null) {
        delete opened[want[0]];
        await chrome.storage.session.set({ [OPENED]: opened }).catch(() => {});
      }
    }
    // Свою страницу просмотра tabs.query без права tabs отдаёт без адреса — ищем её среди страниц расширения. Только
    // страницу вкладки в другой вкладке: рамка просмотра в самом чате — тоже «TAB», с ней кнопка ↗ не открывала ничего.
    if (!same && chrome.runtime.getContexts) {
      for (const x of await chrome.runtime.getContexts({ contextTypes: ['TAB'] })) {
        if (!(x.tabId >= 0 && x.frameId === 0 && x.tabId !== sender.tab?.id && ownTab({ url: x.documentUrl }))) continue;
        if (await normalWin(x.windowId)) { same = { id: x.tabId, windowId: x.windowId }; break; }
      }
    }
    if (!same) return false;
    // Клик по ссылке: сами не переключаем — называем вкладку чату; переключит он (darhanio:focus-tab), только
    // если ещё ждёт. Срок у чата 1 с: проверка срока здесь не спасала — переключение могло кончиться после него, и
    // выходило два исхода сразу (просмотр рядом и фокус на вкладку).
    if (msg.focusOnly) return same;
    await chrome.tabs.update(same.id, { active: true });
    await chrome.windows.update(same.windowId, { focused: true }).catch(() => {}); // вкладка уже выбрана, дубль не нужен
    return true;
  }).catch(() => false).then((done) => {
    if (done && msg.focusOnly) { reply({ ok: true, tabId: done.id, windowId: done.windowId }); return; }
    if (done) { reply({ ok: true, reused: true }); return; }
    // Клик по ссылке на файл: только переключить на уже открытую вкладку; нет её — чат откроет просмотр рядом.
    if (msg.focusOnly) { reply({ ok: false }); return; }
    // Новой вкладкой Chrome рядом с чатом, в фокусе. .md и локальный файл без доступа — страницей просмотра.
    // Чат сам в окне не типа normal (popup, «Открыть в приложении»): вкладку туда не положить — в последнее обычное окно.
    const tab = async (u) => {
      const near = from && await normalWin(from.windowId) ? { index: from.index + 1, windowId: from.windowId, openerTabId: from.id }
        : await chrome.windows.getLastFocused({ windowTypes: ['normal'] }).then((w) => ({ windowId: w.id }), () => ({}));
      const t = await chrome.tabs.create({ url: u, active: true, ...near });
      await chrome.storage.session.get(OPENED).then((v) => chrome.storage.session.set({
        [OPENED]: Object.fromEntries([...Object.entries(v[OPENED] || {}).filter(([k]) => k !== want[0]), [want[0], t.id]].slice(-50)),
      })).catch(() => {});
      await chrome.windows.update(t.windowId, { focused: true }).catch(() => {}); // вкладка уже есть, не открывать вторую при отказе фокуса
      return t;
    };
    // Локальный файл — через страницу просмотра: она проверит, что он есть на Маке, и перейдёт на него (файл облачной
    // сессии напрямую давал страницу ошибки Chrome).
    return (msg.viewer ? tab(viewer()) : url.protocol === 'file:' ? tab(`${viewer()}&go=1`) : tab(url.href))
      .catch(() => tab(viewer()))
      .then(() => reply({ ok: true }), (e) => reply({ error: String(e?.message || e) }));
  }).catch(() => {}); // вкладка отправителя могла закрыться до reply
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
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  if (msg?.type !== 'darhanio:ext' || typeof msg.id !== 'string' || !/^[a-z0-9-]{1,24}$/.test(msg.id) || !sender.tab?.id) return;
  const files = msg.files ?? [`ext/${msg.id}.js`];
  if (!Array.isArray(files) || !files.length || files.length > 8 || !files.every((f) => typeof f === 'string' && /^ext\/[a-z0-9-]{1,24}\.js$/.test(f))) return reply({ error: 'bad files' });
  chrome.scripting.executeScript({ target: { tabId: sender.tab.id, frameIds: [sender.frameId ?? 0] }, files })
    .then(() => reply({ ok: true }), (e) => reply({ error: String(e?.message || e) }));
  return true;
});
