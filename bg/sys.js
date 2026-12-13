// bg/sys.js — фон: заголовок HTML-файла для плитки, процессор и память Мака для окошка лимитов, пункт «Добавить закладку» в меню Chrome и снимок места закладки.
//
// Опоры: — (D.* в фоне нет; только chrome.*; часть грузит background.js через importScripts).
// Зовут: никто — только сообщения chrome.runtime: darhanio:title, sys, kt-limits, bm-menu, bm-shot; сама шлёт во
//   вкладку darhanio:bm-add.
// Отдаёт: — (слушатели при загрузке; ktSystem, bmMenuMake — имена верхнего уровня только для себя).
// Почему так:
//   - распил-2 фона: то, что страница не может сама, — прочитать file://, спросить chrome.system и
//     127.0.0.1, поставить пункт в меню правой кнопки Chrome, снять видимую вкладку. Ищешь «плитка без заголовка»,
//     «лимиты: нет процессора/», «нет пункта „Добавить закладку“», «снимок закладки» — сюда.
//   - сведения (title, sys) и закладки — две соседние подсистемы исходного файла, каждая мельче 150 строк; кусок
//     исходного background.js целиком и по порядку.
// Камни:
//   - спрашиваем только с необязательным правом на http://127.0.0.1 (KT_ORIGINS); без ответа — раз в 30 с.
//   - пункт меню закладки создаётся в onInstalled (removeAll → create); пропал — update с ошибкой создаёт заново.
//     Там же — пункты меню значка iconMenuMake (bg/icon.js): один removeAll на всё меню.
//   - снимки закладок — IndexedDB расширения (blobPut, bg/blobs.js; список id — chrome.storage.local «bmshot-index»),
//     не больше BM_SHOTS; места нет — старшая половина вон.
// Проверка: прогон зон limity, zakladki, html под замком (tools/test/run.js); node tools/check.js --base main.
// Образец вызова (со страницы):
//   chrome.runtime.sendMessage({ type: 'darhanio:title', url: 'file:///…/a.html' }).then((r) => r?.title);

// Заголовок HTML для плитки слева (content.js hvTileTip): <title> или первый <h1>; у .md — первая строка «# …».
// Только file:// — к ним есть доступ (host_permissions); чужие сайты не трогаем. Ответ: файл прочитан — { ok: true, title }
// (title '' — заголовка в файле нет; h — отпечаток содержимого), не прочитан — { error: 'read' } (content.js спросит ещё раз).
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type !== 'darhanio:title' || typeof msg.url !== 'string' || !msg.url.startsWith('file:')) return;
  fetch(msg.url).then((r) => r.text()).then((t) => {
    // Комментарии — мимо: в заготовке HTML (SkilZZZ/templates) в комментарии сверху есть «<title> — «N · …»»,
    // его брали за заголовок — номер не находился, и плитка брала число из имени файла (kartochki-naborov-1207 → «1207»,
    // как у соседнего sajt-izmeneniya-1207 — «дубль» в колонке), а у файла без числа в имени — порядковый.
    const head = t.slice(0, 200000).replace(/<!--[\s\S]*?-->/g, '');
    const m = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || head.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || head.match(/^#\s+(.+)$/m);
    const title = m ? m[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim() : '';
    // h — отпечаток содержимого (длина и FNV-1a): сменился — у файла новая версия (плитка слева, feat/html-tiles.js).
    let f = 0x811c9dc5;
    for (let i = 0; i < t.length; i += 1) { f ^= t.charCodeAt(i); f = Math.imul(f, 16777619); }
    reply({ ok: true, title: title.slice(0, 200), h: `${t.length.toString(36)}.${(f >>> 0).toString(36)}` });
  }, () => reply({ error: 'read' }));
  return true;
});

// Блоки системы в окошке лимитов (content.js раздел 53б). Процессор и оперативка — chrome.system.cpu / .memory
// после «Разрешить» (необязательные права, sysperm.html). Температуру, видеокарту и диск браузер не видит — их отдаёт
// на этом Маке: GET http://127.0.0.1:47615/system → { app: '', version, load, memory, temperature, disk }
// (истории графиков — как в его файлах load-history.json и др., время — секунды от 01.01.2001; disk — { free, total }).
// Нет ответа — не стоит или старый: kt: null, спросим снова через 30 с.
const KT = 'http://127.0.0.1:47615';
const KT_ORIGINS = ['http://127.0.0.1/*'];
let ktSeen = { at: 0, data: null };
async function ktSystem() {
  if (Date.now() - ktSeen.at < (ktSeen.data ? 4e3 : 30e3)) return ktSeen.data;
  ktSeen.at = Date.now();
  let data = null;
  try {
    const r = await fetch(`${KT}/system`, { cache: 'no-store', signal: AbortSignal.timeout(1500) });
    const j = r.ok ? await r.json() : null;
    if (j?.app === 'KlodTray') data = j;
  } catch {}
  ktSeen = { at: Date.now(), data };
  return data;
}
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type !== 'darhanio:sys') return;
  (async () => {
    if (!(await chrome.permissions.contains({ permissions: ['system.cpu', 'system.memory'] }))) return { granted: false };
    const [cpu, mem] = await Promise.all([chrome.system.cpu.getInfo(), chrome.system.memory.getInfo()]);
    let idle = 0, total = 0; // счётчики с запуска; загрузку за промежуток считает content.js по двум ответам
    for (const p of cpu.processors) { idle += p.usage.idle; total += p.usage.total; }
    const kt = (await chrome.permissions.contains({ origins: KT_ORIGINS })) ? await ktSystem() : null;
    return { granted: true, cpu: { idle, total }, mem: { capacity: mem.capacity, available: mem.availableCapacity }, kt };
  })().then(reply, () => reply({ granted: false }));
  return true;
});
// Синхронизация с («синхронизируйся с ним»): свежий ответ /usage claude.ai (раз в 90 с, content.js
// weekFetch) — ему же, POST /limits { at, usage }: трей показывает то же число в ту же минуту, а не своё пятиминутное.
chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type !== 'darhanio:kt-limits' || !msg.usage) return;
  (async () => {
    if (!(await chrome.permissions.contains({ origins: KT_ORIGINS })) || !(await ktSystem())) return;
    await fetch(`${KT}/limits`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ at: msg.at, usage: msg.usage }), signal: AbortSignal.timeout(1500) });
  })().catch(() => {});
});

// Закладки (content.js раздел 62): пункт «Добавить закладку» в меню правой кнопки Chrome. Виден, пока мышь над
// лентой чата (вкладка говорит сама, darhanio:bm-menu); нажатие — вкладке: закладка у места, где нажали правую кнопку.
const BM_MENU = 'darhanio-bm';
const bmMenuMake = (visible = false, title = 'Добавить закладку') => chrome.contextMenus.create({ id: BM_MENU, title, contexts: ['all'],
  documentUrlPatterns: ['https://claude.ai/code/*'], visible }, () => void chrome.runtime.lastError);
// пункты меню значка (bg/icon.js) — в том же removeAll, после него: иначе removeAll снёс бы их
chrome.runtime.onInstalled.addListener(() => chrome.contextMenus.removeAll(() => { bmMenuMake(); iconMenuMake(); }));
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg?.type !== 'darhanio:bm-menu' || sender.frameId !== 0) return;
  const title = typeof msg.title === 'string' && msg.title ? msg.title.slice(0, 60) : undefined; // язык вкладки claude.ai
  chrome.contextMenus.update(BM_MENU, { visible: !!msg.on, ...(title ? { title } : {}) }, () => { if (chrome.runtime.lastError) bmMenuMake(!!msg.on, title); });
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== BM_MENU || !tab?.id) return;
  chrome.tabs.sendMessage(tab.id, { type: 'darhanio:bm-add' }, { frameId: 0 }).catch(() => {});
});

// Снимок места закладки (content.js раздел 66): видимая вкладка → вырез ленты (rect в CSS px, vw — ширина окна
// страницы) → до 600 px по ширине, JPEG; в IndexedDB расширения «bmshot:<id>» (bg/blobs.js), последние 150 (список —
// «bmshot-index» в chrome.storage.local).
// снимок — крупное превью при наведении (было 320 px — для миниатюры); не влезло в хранилище — старые снимки вон.
const BM_SHOTS = 150;
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type !== 'darhanio:bm-shot' || !sender.tab || sender.frameId !== 0 || !/^[a-z0-9]{4,16}$/.test(msg.id || '')) return;
  (async () => {
    const url = await chrome.tabs.captureVisibleTab(sender.tab.windowId, { format: 'jpeg', quality: 90 });
    const bmp = await createImageBitmap(await (await fetch(url)).blob());
    const k = bmp.width / (msg.vw || bmp.width);
    const r = msg.rect || {};
    const sx = Math.max(0, Math.round((r.x || 0) * k)), sy = Math.max(0, Math.round((r.y || 0) * k));
    const sw = Math.max(1, Math.min(bmp.width - sx, Math.round((r.w || bmp.width / k) * k)));
    const sh = Math.max(1, Math.min(bmp.height - sy, Math.round((r.h || bmp.height / k) * k)));
    const W = Math.min(600, sw), H = Math.max(1, Math.round(sh * W / sw));
    const c = new OffscreenCanvas(W, H);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(bmp, sx, sy, sw, sh, 0, 0, W, H);
    bmp.close();
    const buf = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.72 })).arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    const key = `bmshot:${msg.id}`;
    const { 'bmshot-index': idx0 = [] } = await chrome.storage.local.get('bmshot-index');
    const idx = [...idx0.filter((x) => x !== msg.id), msg.id];
    const drop = idx.splice(0, Math.max(0, idx.length - BM_SHOTS));
    // r17-hranenie: снимок — в IndexedDB расширения (bg/blobs.js), в chrome.storage.local — только список id.
    const val = { d: `data:image/jpeg;base64,${btoa(bin)}`, at: Date.now() };
    try { await blobPut({ [key]: val }, drop.map((x) => `bmshot:${x}`)); } catch (e) {
      if (e?.name !== 'QuotaExceededError') throw e; // r17-prov-hranenie: сбой базы, а не место — старые снимки не трогаем
      const old = idx.splice(0, Math.ceil((idx.length - 1) / 2)); // места нет — старшая половина снимков
      await blobPut({ [key]: val }, [...drop, ...old].map((x) => `bmshot:${x}`));
    }
    await chrome.storage.local.set({ 'bmshot-index': idx });
    reply({ ok: true });
  })().catch((e) => reply({ ok: false, err: String(e?.message || e) }));
  return true;
});
