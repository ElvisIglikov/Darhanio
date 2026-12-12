// feat/mods.js — модули пользователя: список в chrome.storage.local, их строки в EXT_LIST, загрузка через фон в мир chrome.userScripts и вызовы мира модуля (окно, меню, плашка).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.KEYS, D.signal, D.t, D.unit, feat/ext.js (D.ext.EXT_LIST, D.ext.extRu, D.ext.extFloat +2),
//   kit/toast.js (D.ui.toast, D.ui.undoToast), feat/html.js (D.hv.HV_ICONS), core/store.js (D.store.get),
//   feat/html-win.js (D.hvw.extWins), feat/ext-api.js (D.ext.extOpen).
// Зовут: feat/mods-okno.js ×10, feat/mods-chat.js ×4, feat/ext-api.js ×1.
// Отдаёт D.mods: API, parse, install, setOn, remove, setOff, load, askUs, list, off, us, perm, onChange.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - модуль пользователя — один файл .js с шапкой «/* darhanio-module {…} */», лежит в chrome.storage.local (ключ
//     darhanio.mods), а не в пакете: обновление Darhanio (магазин, zip, git pull) его не трогает (план
//     plans/moduli-polzovatelya.md, r6-moduli). Включённые модули — строками в EXT_LIST с user: true (как календарь и
//     заметки из feat/ext-2.js), поэтому они сами встают в меню «…», «Расширения» левой панели и закрепление — без
//     правок тех файлов. Строки модулей — перед строкой «Мои модули» (feat/mods-okno.js).
//   - код модуля выполняет фон (bg/mods.js) в мире m-<id> через chrome.userScripts; модулю дан DarhanioExt v2
//     (ext/most.js). Здесь — страничная половина моста: darhanio:mods-do (окно — тот же extFloat, меню — extMenu,
//     плашка — D.ui.toast) и вызовы в мир (open, closed, menu, pick, stop — darhanio:mods-call).
//   - несовместимый (api в шапке не 2) и упавший модуль не ломают Darhanio: выключается сам (on: false) с подписью
//     err — её показывает «Мои модули». «Без модулей» (darhanio.mods.off) — все модули разом выключены, список цел.
//   - пишет список только эта часть (страница); фон его лишь читает. Другая вкладка видит правку через storage.onChanged.
// Камни:
//   - в мир расширения DarhanioExt v1 регистрируем заглушку модуля (open): так extLoad/extOpen (feat/ext-api.js) и
//     все входы в расширения работают без своей ветки. Загружен ли модуль в мир — набор loaded этой копии скрипта:
//     после F5 и автообновления он пуст, заглушка грузит модуль заново (ext/most.js гасит прежний мост).
//   - кнопка «⋯» окна модуля: меню приходит из мира модуля позже нажатия — extFloat не успевает связать меню с
//     кнопкой; связываем сами (menuBtn), чтобы повторное нажатие закрывало меню, как у калькулятора.
// Проверка: сценарий стенда plans/shots/r6-moduli/zones/r6m/ (установить u-test, открыть, меню, закрыть, выключить,
//   удалить, «Без модулей», модуль с ошибкой выключается сам с подписью).
// Образец вызова:
//   await D.mods.install(code);            // из файла или чата: шапка, проверка api, запись; тот же id — обновить
//   D.mods.setOn('u-test', false);         // выключить (окно закроется, мир модуля погашен)
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const { EXT_LIST, extRu, extFloat, extMenu } = D.ext; // feat/ext.js
  const KEY = 'darhanio.mods', OFF = 'darhanio.mods.off', API = 2;
  const ID = /^u-[a-z0-9-]{1,21}$/;
  const HEAD = /^\s*\/\*\s*darhanio-module\s+(\{[^\n]*?\})\s*\*\//;
  const T = () => (extRu()
    ? { empty: 'Пустой файл', big: `Файл больше ${D.unit(300, 'КБ')}`, head: 'Нет шапки darhanio-module', bad: 'Шапка не JSON', id: 'id — «u-» и латиница, цифры, дефис',
      neu: 'Нужен Darhanio новее', old: 'Модуль устарел', added: 'Модуль установлен', upd: 'Модуль обновлён', off: 'Выключен',
      nous: 'Включите «Разрешить пользовательские скрипты» у Darhanio', gone: 'Модуль удалён', no: 'Модуль не загрузился' }
    : { empty: 'Empty file', big: `File over ${D.unit(300, 'KB')}`, head: 'No darhanio-module header', bad: 'Header is not JSON', id: 'id: “u-” and latin, digits, dash',
      neu: 'Needs newer Darhanio', old: 'Module is outdated', added: 'Module installed', upd: 'Module updated', off: 'Off',
      nous: 'Turn on “Allow user scripts” for Darhanio', gone: 'Module removed', no: 'Module failed to load' });
  let list = [], off = false, us = null; // us — есть ли chrome.userScripts (ответ фона; null — ещё не спрашивали)
  const loaded = new Set(), subs = new Set();
  const RESTORE_MS = 350, UNDO_S = 5; // подъём после F5 — позже подъёма feat/ext-api.js (300 мс); плашка «Отменить» — 5 с
  D.KEYS.add('rasshireniya', { 'darhanio.mods': { where: 'ext' }, 'darhanio.mods.off': { where: 'ext' }, 'darhanio.mod.': { where: 'ext' } }); // список, «Без модулей», данные модулей (store)
  const notify = () => { for (const fn of subs) try { fn(); } catch (e) { console.warn('Darhanio: «Мои модули»', e); } };
  const name = (m) => (extRu() ? m.ru : m.en) || m.id;
  const send = (msg) => new Promise((done) => {
    try { chrome.runtime.sendMessage(msg, (x) => done(chrome.runtime.lastError ? { error: chrome.runtime.lastError.message } : x || {})); } catch (e) { done({ error: String(e?.message || e) }); }
  });

  // Шапка: /* darhanio-module {"id":"u-…","ru":"…","en":"…","icon":"…","api":2,"version":"1.0"} */ — первой строкой. Код не выполняем.
  function parse(code) {
    const t = T();
    if (typeof code !== 'string' || !code.trim()) return { error: t.empty };
    if (code.length > 300000) return { error: t.big };
    const m = HEAD.exec(code);
    if (!m) return { error: t.head };
    let h;
    try { h = JSON.parse(m[1]); } catch { return { error: t.bad }; }
    if (!ID.test(h?.id || '')) return { error: t.id };
    const s = (v) => (typeof v === 'string' ? v.trim().slice(0, 40) : '');
    const ru = s(h.ru) || s(h.en) || h.id;
    // version — по желанию: «Обновить до v1.2» в окне установки (feat/mods-chat.js); нет — пусто.
    const ver = typeof h.version === 'string' || typeof h.version === 'number' ? String(h.version).trim().replace(/^v/i, '').slice(0, 12) : '';
    return { mod: { id: h.id, ru, en: s(h.en) || ru, icon: typeof h.icon === 'string' && D.hv.HV_ICONS[h.icon] ? h.icon : 'puzzle', api: Number.isInteger(h.api) ? h.api : 0, ver, code } };
  }
  const compat = (m) => (m.api === API ? '' : m.api > API ? T().neu : `${T().old} (api ${m.api || '—'})`);

  async function write(l = list) { list = l; await chrome.storage.local.set({ [KEY]: l }); sync(); }
  async function read() {
    const v = await chrome.storage.local.get([KEY, OFF]);
    if (signal.aborted) return;
    list = Array.isArray(v[KEY]) ? v[KEY].filter((m) => ID.test(m?.id || '') && typeof m.code === 'string') : [];
    off = !!v[OFF];
    sync();
    if (first) { first = false; restore(); }
  }
  // После F5: окна модулей, что были открыты, — их строки в EXT_LIST появились только сейчас (подъём feat/ext-api.js
  // через 300 мс мог их не застать; два входа разом сводит run).
  let first = true;
  function restore() {
    const l = D.store.get(D.ext.EXT_OPEN_KEY, { json: true });
    if (Array.isArray(l)) for (const id of l) if (EXT_LIST.some((e) => e.user && e.id === id)) setTimeout(() => { if (!signal.aborted && !D.hvw.extWins.has(id)) D.ext.extOpen(id, { restore: true }); }, RESTORE_MS);
  }
  // EXT_LIST: включённые модули — перед «Мои модули»; выключенные и «Без модулей» — вон из списка, их окна и миры гасим.
  function sync() {
    for (let i = EXT_LIST.length - 1; i >= 0; i--) if (EXT_LIST[i].user) EXT_LIST.splice(i, 1);
    const add = off ? [] : list.filter((m) => m.on).map((m) => ({ id: m.id, ru: m.ru, en: m.en, icon: m.icon, user: true }));
    const at = EXT_LIST.findIndex((e) => e.id === 'mods');
    EXT_LIST.splice(at < 0 ? EXT_LIST.length : at, 0, ...add);
    for (const id of [...loaded]) if (!add.some((a) => a.id === id)) stop(id);
    notify();
  }
  function stop(id) {
    D.hvw.extWins.get(id)?.close('off');
    if (loaded.delete(id)) send({ type: 'darhanio:mods-call', id, fn: 'stop' });
  }
  async function fail(id, err) {
    const l = list.map((m) => (m.id === id ? { ...m, on: false, err: String(err || T().no).slice(0, 300) } : m));
    const m = l.find((x) => x.id === id);
    await write(l);
    if (m) D.ui.toast(`«${name(m)}» — ${T().off.toLowerCase()}: ${m.err}`, 4000);
  }
  async function askUs() { const r = await send({ type: 'darhanio:mods-perm' }); us = !!r?.us; return us; }

  // Загрузка в мир модуля (фон) и заглушка для DarhanioExt v1: open грузит заново, если мир этой копией не поднят.
  const running = new Map(); // id → загрузка идёт: второй вход (подъём после F5 разом из двух мест) ждёт её же
  function run(id) {
    if (!running.has(id)) running.set(id, run1(id).finally(() => running.delete(id)));
    return running.get(id);
  }
  async function run1(id) {
    const r = await send({ type: 'darhanio:mods-run', id, ru: extRu() });
    if (signal.aborted) return false;
    if (r?.ok) { loaded.add(id); us = true; return true; }
    if (r?.error === 'nous') { us = false; D.ui.toast(T().nous, 4000); notify(); return false; }
    if (r?.mod) await fail(id, r.error);
    else if (r?.error !== 'off') D.ui.toast(`${T().no}: ${r?.error || '?'}`, 3500);
    return false;
  }
  async function call(id, fn, arg) {
    const r = await send({ type: 'darhanio:mods-call', id, fn, arg });
    if (fn !== 'stop' && r?.r?.err && r.r.err !== 'stopped') await fail(id, r.r.err);
    return r?.r;
  }
  const stub = (id) => ({ async open(opts) { if (!loaded.has(id) && !(await run(id))) return; await call(id, 'open', { restore: !!opts?.restore }); } });
  async function load(id) {
    if (!list.some((m) => m.id === id && m.on) || off) return null;
    const p = stub(id);
    globalThis.DarhanioExt?.register(id, p);
    return (await run(id)) ? p : null;
  }

  // Мир модуля → страница (через фон): окно, меню, плашка.
  const menuBtn = new Map(); // id → кнопка «⋯», нажатая только что
  const num = (v, d) => (Number.isFinite(+v) ? Math.round(+v) : d);
  chrome.runtime.onMessage.addListener((msg, _s, reply) => {
    if (msg?.type !== 'darhanio:mods-do' || signal.aborted || !loaded.has(msg.id)) return;
    const id = msg.id, a = msg.arg || {}, w = D.hvw.extWins.get(id);
    if (msg.op === 'float') {
      const r = a.rect && { l: num(a.rect.l, 0), t: num(a.rect.t, 0), w: num(a.rect.w, 300), h: num(a.rect.h, 240) };
      extFloat({ id, title: String(a.title || id).slice(0, 60), titleData: true, rect: r, lim: a.lim && { w: num(a.lim.w, 160), h: num(a.lim.h, 120) }, noMax: !!a.noMax,
        onClose: (why) => { if (why !== 'stop' && why !== 'off') call(id, 'closed', String(why)); },
        onMenu: a.menu ? (e) => call(id, 'menu', { x: e.clientX, y: e.clientY }) : null,
        buttons: a.menu ? [{ id: `${id}-menu`, icon: 'more', label: D.t('Меню', 'Menu'), menu: true, // пара D.t — смена языка переводит (r21-yazyk2)
          fn: (b) => { menuBtn.set(id, b); const q = b.getBoundingClientRect(); call(id, 'menu', { x: q.left, y: q.bottom + 4 }); } }] : [] });
    } else if (msg.op === 'close') w?.close();
    else if (msg.op === 'title') w?.api.setTitle(String(a).slice(0, 60));
    else if (msg.op === 'size' && Array.isArray(a)) w?.api.size(Math.max(120, num(a[0], 300)), Math.max(80, num(a[1], 240)));
    else if (msg.op === 'toast') D.ui.toast(String(a.text || '').slice(0, 200), Math.min(10000, num(a.ms, 2200)));
    else if (msg.op === 'menu') {
      const items = (Array.isArray(a.items) ? a.items : []).slice(0, 40).map((it) => (it.sep ? { sep: true } : it.head ? { head: String(it.head) }
        : { label: String(it.label || ''), icon: D.hv.HV_ICONS[it.icon] ? it.icon : '', ...(typeof it.checked === 'boolean' ? { checked: it.checked } : {}), disabled: !!it.disabled,
          fn: () => call(id, 'pick', it.n) }));
      const m = extMenu(num(a.x, 0), num(a.y, 0), items);
      const b = menuBtn.get(id);
      menuBtn.delete(id);
      if (b?.isConnected) { m.eoToggle = b; b.setAttribute('aria-expanded', 'true'); m.eoOnClose = () => b.setAttribute('aria-expanded', 'false'); }
    } else return reply({ error: 'bad op' });
    reply({ ok: true });
  });

  // ── Для «Мои модули» и установки ──
  async function install(code) {
    const p = parse(code);
    if (p.error) { D.ui.toast(p.error, 3500); return null; }
    const err = compat(p.mod), was = list.find((m) => m.id === p.mod.id);
    const m = { ...p.mod, on: !err, err, at: Date.now() };
    if (was) stop(was.id);
    await write(was ? list.map((x) => (x.id === m.id ? m : x)) : [...list, m]);
    D.ui.toast(err ? `«${name(m)}» — ${err}` : `${was ? T().upd : T().added}: «${name(m)}»`, 3000);
    return m;
  }
  async function setOn(id, on) {
    const m = list.find((x) => x.id === id);
    if (!m) return;
    const err = on ? compat(m) : '';
    await write(list.map((x) => (x.id === id ? { ...x, on: on && !err, err: on ? err : '' } : x)));
    if (on && err) D.ui.toast(`«${name(m)}» — ${err}`, 3500);
  }
  // Удалить — с плашкой «Удалено · Отменить» (5 с, как у закладок); данные модуля (store) — когда отмена уже не придёт.
  async function remove(id) {
    const i = list.findIndex((x) => x.id === id);
    if (i < 0) return;
    const m = list[i];
    await write(list.filter((x) => x.id !== id));
    let back = false;
    D.ui.undoToast(`${T().gone}: «${name(m)}»`, () => { back = true; const l = list.filter((x) => x.id !== id); l.splice(Math.min(i, l.length), 0, m); write(l); });
    setTimeout(async () => {
      if (back || list.some((x) => x.id === id)) return;
      const all = await chrome.storage.local.get(null);
      const keys = Object.keys(all).filter((k) => k.startsWith(`darhanio.mod.${id}.`));
      if (keys.length) chrome.storage.local.remove(keys);
    }, (UNDO_S + 1) * 1000);
  }
  async function setOff(v) { off = !!v; await chrome.storage.local.set({ [OFF]: off }); sync(); }

  if (chrome.storage?.local) {
    chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && !signal.aborted && (KEY in ch || OFF in ch)) read(); });
    read();
  }
  signal.addEventListener('abort', () => { for (let i = EXT_LIST.length - 1; i >= 0; i--) if (EXT_LIST[i].user) EXT_LIST.splice(i, 1); });

  D.mods = { API, parse, install, setOn, remove, setOff, load, askUs, list: () => list, off: () => off, us: () => us,
    perm: () => send({ type: 'darhanio:mods-perm', open: true }), onChange: (fn) => { subs.add(fn); return () => subs.delete(fn); } };
})();
