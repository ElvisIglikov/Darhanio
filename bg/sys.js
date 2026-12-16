// bg/sys.js — фон: заголовок HTML-файла для плитки, превью ссылки для ленты, процессор и память Мака для окошка лимитов, пункт «Добавить закладку» в меню Chrome и снимок места закладки.
//
// Опоры: — (D.* в фоне нет; только chrome.*; часть грузит background.js через importScripts).
// Зовут: никто — только сообщения chrome.runtime: darhanio:title, link-meta, sys, kt-limits, bm-menu, bm-shot; сама шлёт во
//   вкладку darhanio:bm-add.
// Отдаёт: — (слушатели при загрузке; linkMeta, ktSystem, bmMenuMake — имена верхнего уровня только для себя).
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
  if (!fromChat(sender)) return;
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

// Превью ссылки в ленте (feat/feed-links.js): заголовок, описание, картинка (og:image), имя сайта и значок
// страницы — что показывают мессенджеры. Без куков, ответ — до LM_WAIT, читаем не больше LM_MAX; помним, пока жив фон
// (LM_SEEN адресов). Только http(s) не из локальной сети (её раньше отсекает страница, lkLocal); переадресация в
// локальную сеть — ответ не отдаём. Нет права на сайт (магазинная сборка: рамка сайтов только для файлов,
// tools/build-store.sh) — { error: 'perm' }: у страницы карточка с доменом. Ответ: { ok: true, status, url, title,
// desc, image, site, icon } | { ok: false, status } (сайт ответил ошибкой) | { error: 'perm' | 'net' | 'bad' }.
const LM_WAIT = 8000;
const LM_MAX = 512 * 1024;
const LM_SEEN = 300;
const lmSeen = new Map(); // адрес → обещание ответа
// Сам Мак и локальная сеть (та же проверка — feat/feed-links.js lkLocal): имя без точки, localhost, .local и
// подобные, частные IPv4 и IPv6.
const lmLocal = (host) => {
  const h = host.replace(/^\[|\]$|\.+$/g, '').toLowerCase();
  return (!h.includes('.') && !h.includes(':')) || /(^|\.)(localhost|local|lan|home|internal|intranet)$/.test(h)
    || /^(0|10|127)\.|^169\.254\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(h)
    || /^(::1?$|::ffff:|f[cd][0-9a-f]{0,2}:|fe[89ab][0-9a-f]?:)/.test(h);
};
const lmChar = (n) => { try { return String.fromCodePoint(n); } catch { return ''; } };
const LM_ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const lmText = (s, max) => String(s || '').replace(/<[^>]*>/g, '').replace(/&#x([0-9a-f]+);/gi, (_, x) => lmChar(parseInt(x, 16)))
  .replace(/&#(\d+);/g, (_, x) => lmChar(Number(x))).replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, x) => LM_ENT[x])
  .replace(/\s+/g, ' ').trim().slice(0, max);
const lmAttrs = (tag) => {
  const a = {};
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) a[m[1].toLowerCase()] ??= m[2] ?? m[3] ?? m[4] ?? '';
  return a;
};
async function linkMeta(url) {
  let u;
  try { u = new URL(url); } catch { return { error: 'bad' }; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || lmLocal(u.hostname)) return { error: 'bad' };
  if (!(await chrome.permissions.contains({ origins: [`${u.origin}/*`] }))) return { error: 'perm' };
  const r = await fetch(u.href, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(LM_WAIT),
    headers: { Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5' } });
  const end = new URL(r.url || u.href);
  if (end.username || end.password || lmLocal(end.hostname)) { r.body?.cancel().catch(() => null); return { error: 'bad' }; }
  if (!r.ok) { r.body?.cancel().catch(() => null); return { ok: false, status: r.status }; }
  const https = (s) => { if (!s) return ''; try { const x = new URL(lmText(s, 2000), end); return x.protocol === 'https:' && !lmLocal(x.hostname) ? x.href : ''; } catch { return ''; } };
  const out = { ok: true, status: r.status, url: end.href, title: '', desc: '', image: '', site: '', icon: end.protocol === 'https:' ? `${end.origin}/favicon.ico` : '' };
  const type = r.headers.get('content-type') || '';
  // Не страница: картинка — она же и картинка карточки, прочее (архив, PDF) — только домен.
  if (!/html|xml/i.test(type)) { r.body?.cancel().catch(() => null); if (/^image\//i.test(type)) out.image = https(end.href); return out; }
  const rd = r.body.getReader();
  const parts = [];
  for (let n = 0; n < LM_MAX;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; }
  rd.cancel().catch(() => null);
  const bytes = new Uint8Array(await new Blob(parts).arrayBuffer()).subarray(0, LM_MAX);
  // Кодировка — из заголовка, нет — из <meta charset> (страницы в windows-1251 ещё встречаются).
  let cs = (type.match(/charset=["']?([\w-]+)/i) || [])[1] || '';
  let t = new TextDecoder('utf-8').decode(bytes);
  if (!cs) cs = (t.slice(0, 4096).match(/<meta[^>]+charset=["']?([\w-]+)/i) || [])[1] || '';
  if (cs && !/^utf-?8$/i.test(cs)) { try { t = new TextDecoder(cs).decode(bytes); } catch { cs = ''; } }
  const cut = t.search(/<\/head>|<body[\s>]/i);
  const head = (cut > 0 ? t.slice(0, cut) : t).replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/gi, '');
  const meta = {};
  for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
    const a = lmAttrs(m[0]);
    const k = (a.property || a.name || a.itemprop || '').toLowerCase();
    if (k && a.content != null) meta[k] ??= a.content;
  }
  for (const m of head.matchAll(/<link\b[^>]*>/gi)) {
    const a = lmAttrs(m[0]);
    if (a.href && /(^|\s)(icon|shortcut icon)(\s|$)/i.test(a.rel || '') && https(a.href)) { out.icon = https(a.href); break; }
  }
  out.title = lmText(meta['og:title'] || meta['twitter:title'] || (head.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1], 200);
  out.desc = lmText(meta['og:description'] || meta['twitter:description'] || meta.description, 300);
  out.site = lmText(meta['og:site_name'] || meta['application-name'], 80);
  out.image = https(meta['og:image:secure_url'] || meta['og:image'] || meta['og:image:url'] || meta['twitter:image'] || meta['twitter:image:src'] || '');
  return out;
}
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  if (msg?.type !== 'darhanio:link-meta' || typeof msg.url !== 'string') return;
  let p = lmSeen.get(msg.url);
  if (!p) {
    p = linkMeta(msg.url).catch(() => ({ error: 'net' }));
    lmSeen.set(msg.url, p);
    if (lmSeen.size > LM_SEEN) lmSeen.delete(lmSeen.keys().next().value);
  }
  p.then(reply);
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
  if (!fromChat(sender)) return;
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
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!fromChat(sender)) return;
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
  if (!fromChat(sender)) return;
  if (msg?.type !== 'darhanio:bm-menu') return;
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
let bmShotQ = Promise.resolve(); // снимки разных окон делят один список id
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  if (msg?.type !== 'darhanio:bm-shot' || !/^[a-z0-9]{4,16}$/.test(msg.id || '')) return;
  (async () => {
    // captureVisibleTab снимает активную вкладку окна. Отбрасываем и быстрый переход туда и обратно.
    if (!sender.tab.active || !sender.url) return reply({ ok: false });
    const { id, windowId } = sender.tab;
    let changed = false, url;
    const activated = (info) => { if (info.windowId === windowId && info.tabId !== id) changed = true; };
    const checkTab = async () => {
      const t = await chrome.tabs.get(id);
      if (changed || !t.active || t.windowId !== windowId || t.url !== sender.url || t.pendingUrl) throw new Error('bookmark-tab-changed');
    };
    chrome.tabs.onActivated.addListener(activated);
    try {
      await checkTab();
      url = await chrome.tabs.captureVisibleTab(windowId, { format: 'jpeg', quality: 90 });
      await checkTab();
    } finally { chrome.tabs.onActivated.removeListener(activated); }
    const bmp = await createImageBitmap(await (await fetch(url)).blob());
    let c;
    try {
      const k = bmp.width / (msg.vw || bmp.width);
      const r = msg.rect || {};
      const sx = Math.max(0, Math.round((r.x || 0) * k)), sy = Math.max(0, Math.round((r.y || 0) * k));
      const sw = Math.max(1, Math.min(bmp.width - sx, Math.round((r.w || bmp.width / k) * k)));
      const sh = Math.max(1, Math.min(bmp.height - sy, Math.round((r.h || bmp.height / k) * k)));
      const W = Math.min(600, sw), H = Math.max(1, Math.round(sh * W / sw));
      c = new OffscreenCanvas(W, H);
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(bmp, sx, sy, sw, sh, 0, 0, W, H);
    } finally { bmp.close(); }
    const buf = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.72 })).arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    const save = bmShotQ.then(async () => {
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
    });
    bmShotQ = save.catch(() => false); // сбой одной записи не мешает следующей
    await save;
    reply({ ok: true });
  })().catch((e) => reply({ ok: false, err: String(e?.message || e) }));
  return true;
});
