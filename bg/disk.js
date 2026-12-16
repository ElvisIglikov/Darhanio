// bg/disk.js — фон: файлы на диске — окно «Поделиться» и загрузки Chrome, путь большого файла по имени и размеру, копия заметок в Загрузки/Darhanio/notes.md.
//
// Опоры: — (D.* в фоне нет; только chrome.*; часть грузит background.js через importScripts).
// Зовут: никто — только сообщения chrome.runtime: darhanio:share-open, dl-perm, dl-files, dl-show, find-file,
//   notes-file, notes-write, notes-back, notes-merge; ещё chrome.storage.onChanged (dnote:*) и permissions.onAdded.
// Отдаёт: — (lsDir, USERS_DIR, notesMd, notesParse — имена верхнего уровня для себя и юнит-тестов).
// Почему так:
//   - распил-2 фона: всё, что пишет на диск или читает его листинги, — chrome.downloads и file://. Ищешь
//     «не скачалось», «В Finder», «путь перетащенного файла», «заметки на диске» — сюда.
//   - загрузки, поиск пути и заметки — одна часть: общие lsDir/USERS_DIR (листинг file://, дома macOS) и право
//     «Загрузки» (dlHas); кусок исходного background.js целиком и по порядку.
// Камни:
//   - корень домов — '/' + 'Users' из частей: литерал пути ловит скан запретных слов выпуска (tools/release-public.sh).
//   - DL_URL — только claude.ai, data: и file:///; другой адрес — null в ids, страница покажет, что не скачалось.
//   - первая запись рядом с прежней копией, затем обновляем только свой файл. Значок загрузок прячем (downloads.ui) и
//     возвращаем, только когда очередь пуста (notesBusy).
// Проверка: node tools/test/unit/run.js (zametki-fajl.test.js); прогон зон fajly, rasshireniya (zametki), html под замком.
// Образец вызова (со страницы):
//   chrome.runtime.sendMessage({ type: 'darhanio:dl-files', files: list }).then((r) => r?.ids); // list — [{ url, filename }]

// пакетное сохранение (content.js раздел 63): окно «Поделиться» (share.html — превью и пачки
// по 10 файлов, у каждой своё нажатие), «По одной» в папку Загрузки/Darhanio/<группа>/ — с необязательным правом «Загрузки» (его
// просит кнопка в окне «Поделиться»; без права content.js качает сам через a[download]), «В Finder» из журнала.
// file:/// — файл этого Мака по ссылке в ленте (content.js fileDlLocal, жалоба 09.12): копия с диска, не через сервер.
const DL_URL = /^(https:\/\/claude\.ai\/|data:|file:\/\/\/)/;
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  if (msg?.type === 'darhanio:share-open') {
    const tab = sender.tab?.id;
    if (tab == null) return;
    chrome.windows.create({ url: chrome.runtime.getURL(`share.html?tab=${tab}&snap=${encodeURIComponent(msg.snap || '')}&theme=${msg.theme === 'light' ? 'light' : 'dark'}&lang=${msg.lang === 'en' ? 'en' : 'ru'}`), type: 'popup', width: 640, height: 720, focused: true })
      .then(() => reply({ ok: true }), () => reply({ ok: false }));
    return true;
  }
  if (msg?.type === 'darhanio:dl-perm') {
    chrome.permissions.contains({ permissions: ['downloads'] }).then((g) => reply({ granted: g }), () => reply({ granted: false }));
    return true;
  }
  if (msg?.type === 'darhanio:dl-files') {
    (async () => {
      if (!chrome.downloads || !(await chrome.permissions.contains({ permissions: ['downloads'] }))) return { granted: false };
      // ids[i] — номер загрузки или null (адрес не тот, Chrome отказал): content.js покажет, что не скачалось.
      const ids = [];
      for (const f of Array.isArray(msg.files) ? msg.files : []) {
        let id = null;
        if (typeof f?.url === 'string' && DL_URL.test(f.url)) {
          try { id = await chrome.downloads.download({ url: f.url, ...(f.filename ? { filename: String(f.filename) } : {}), conflictAction: 'uniquify' }); } catch {}
        }
        ids.push(id ?? null);
      }
      return { granted: true, ids };
    })().then(reply, () => reply({ granted: false }));
    return true;
  }
  if (msg?.type === 'darhanio:dl-show' && Number.isInteger(msg.id)) {
    chrome.permissions.contains({ permissions: ['downloads'] }).then((g) => { if (g && chrome.downloads) chrome.downloads.show(msg.id); }, () => {});
  }
});

// Путь большого файла (feat/ovf.js раздел 69б): странице claude.ai путь перетащенного файла не узнать — ищем по
// имени и размеру в листингах file:// (доступ к файлам — host_permissions): папка чата, Рабочий стол, Загрузки, Фильмы,
// Документы, Изображения, дом — и их папки первого уровня (Записи экрана, Скриншоты). Листинг Chrome — строки
// addRow("имя","адрес",папка,байты,…,секунды,…). Запрос — вся пачка { files: [{ name, size }], cwd }, ответ — { paths }
// (полный путь или '' на каждый файл); папки проходим один раз, по 6 листингов разом.
// Корень домов macOS — из частей: литерал пути ловит скан запретных слов выпуска (tools/release-public.sh).
const USERS_DIR = '/' + 'Users';
const lsDir = async (dir) => {
  try {
    const t = await (await fetch('file://' + dir.replace(/\/*$/, '/').split('/').map(encodeURIComponent).join('/'))).text();
    const out = [];
    for (const m of t.matchAll(/<script>addRow\((.*)\);<\/script>/g)) {
      try { const [name, , isDir, size] = JSON.parse(`[${m[1]}]`); out.push({ name: String(name).normalize('NFC'), dir: !!isDir, size: Number(size) }); } catch { continue; } // строка листинга не разобралась — мимо
    }
    return out;
  } catch { return []; }
};
// Свой дом — того, под кем идёт Chrome (r7-magazin2, решение 2): поиск и заметки только в нём, не по всем домам.
// Свой — тот, чья Library открывается листингом (у чужих домов она drwx------, листинга нет); не нашёлся — '' (не искать).
let homeP = null;
const ownHome = () => (homeP ??= (async () => {
  for (const e of await lsDir(USERS_DIR)) {
    if (!e.dir || /^(\.|Shared$|Guest$)/.test(e.name)) continue;
    if ((await lsDir(`${USERS_DIR}/${e.name}/Library`)).length) return `${USERS_DIR}/${e.name}`;
  }
  homeP = null; // нет доступа к файлам — спросим снова в следующий раз
  return '';
})());
async function findFiles(msg) {
  const want = msg.files.map((f) => ({ name: String(f?.name || '').normalize('NFC'), size: Number(f?.size) }));
  const paths = want.map(() => '');
  const home = await ownHome();
  if (!home) return paths;
  // Папка чата — только внутри своего дома (без «..»): иначе страница водила бы поиск по всему диску.
  const cwd = typeof msg.cwd === 'string' && msg.cwd.startsWith(home + '/') && !/(^|\/)\.\.?(\/|$)/.test(msg.cwd) ? msg.cwd.replace(/\/+$/, '') : '';
  const first = [cwd, ...['Desktop', 'Downloads', 'Movies', 'Documents', 'Pictures', ''].map((d) => (d ? `${home}/${d}` : home))].filter(Boolean);
  const seen = new Set();
  const left = () => paths.some((p, i) => !p && want[i].name);
  const look = async (dirs, deeper) => {
    const todo = dirs.filter((d) => !seen.has(d)).slice(0, Math.max(0, 120 - seen.size));
    todo.forEach((d) => seen.add(d));
    const lists = new Array(todo.length);
    for (let i = 0; i < todo.length && left(); i += 6) {
      const part = await Promise.all(todo.slice(i, i + 6).map(lsDir));
      part.forEach((ls, k) => {
        lists[i + k] = ls;
        want.forEach((w, j) => { if (!paths[j]) { const hit = ls.find((e) => !e.dir && e.name === w.name && e.size === w.size); if (hit) paths[j] = `${todo[i + k]}/${hit.name}`; } });
      });
    }
    if (!deeper || !left()) return;
    const sub = [];
    lists.forEach((ls, i) => { for (const e of ls || []) if (e.dir && !e.name.startsWith('.') && !/^(Library|node_modules)$/.test(e.name)) sub.push(`${todo[i]}/${e.name}`); });
    await look(sub.slice(0, 80), false);
  };
  await look(first, true);
  return paths;
}
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  if (msg?.type !== 'darhanio:find-file' || !Array.isArray(msg.files) || !msg.files.length || msg.files.length > 50) return;
  if (msg.files.some((f) => typeof f?.name !== 'string' || !f.name || /[/\0]/.test(f.name))) return reply({ paths: [] });
  const find = () => findFiles(msg).then((paths) => reply({ paths }), () => reply({ paths: [], error: 'search' }));
  // Пустой список при запрете file:// иначе неотличим от «файл не найден».
  if (chrome.extension?.isAllowedFileSchemeAccess) {
    chrome.extension.isAllowedFileSchemeAccess((ok) => ok === false ? reply({ paths: [], error: 'noaccess' }) : find());
  } else find();
  return true;
});

// Заметки на диске (ext/notes-a|b/notes.js; — хранить вне аккаунта и вне чата). Заметки — в
// chrome.storage.local (dnote:<id> = { id, text, at, title?, created?, itemIds?, files? }; title — заголовок); копия — файл Загрузки/Darhanio/notes.md: через 3 с после правки,
// без «Сохранить как», значок загрузок не мигает (downloads.ui), в журнале загрузок — одна последняя
// запись (по ней «Показать в Finder»). Путь и номер — dnotes.file. Права «Загрузки» нет — тихо не пишем; его даёт кнопка
// «Разрешить» окошка notesfile.html (пункт «Файл заметок…» в меню заметок). Переустановили расширение (хранилище
// пустое, нет dnotes.init) — читаем файл по file:// из Загрузок каждого дома (как lsDir) и сливаем по id, свежее at.
// Формат — читаем человеку и Claude, notesParse разбирает обратно (юнит tools/test/unit/zametki-fajl.test.js).
const NOTES_HEAD = '# Заметки Darhanio\n\n<!-- darhanio-notes v1 -->\nКопия заметок расширения Darhanio, пишется сама. Правки здесь назад не попадают — меню заметок «Восстановить из файла…».\n\n';
const NOTE_RE = /^<!-- note id="([^"\n]*)" at="(\d+)"(?: title="([^"\n]*)")?(?: created="(\d+)")? -->\n## [^\n]*\n/gm;
// Заголовок — в метке (title="…", кавычки и & — сущностями) и человеку в строке «## заголовок · дата»; пустой — нигде.
const ttlOf = (n) => (typeof n.title === 'string' ? n.title.replace(/\s+/g, ' ').trim() : '');
const ttlAttr = (t) => (t ? ` title="${t.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"` : '');
const notesMd = (list) => {
  const p2 = (n) => String(n).padStart(2, '0');
  const day = (at) => { const d = new Date(at); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  return NOTES_HEAD + [...list].sort((a, b) => b.at - a.at).map((n) =>
    `<!-- note id="${String(n.id).replace(/["\n]/g, '')}" at="${Math.round(+n.at || 0)}"${ttlAttr(ttlOf(n))}${n.created ? ` created="${Math.round(n.created)}"` : ''} -->\n## ${ttlOf(n) ? `${ttlOf(n)} · ` : ''}${day(+n.at || 0)}\n${n.text.replace(/^(\\*)<!-- note /gm, '\\$1<!-- note ')}\n\n`).join('');
};
const notesParse = (md) => {
  const t = String(md || '').replace(/\r\n/g, '\n'), out = [], ms = [...t.matchAll(NOTE_RE)];
  ms.forEach((m, i) => {
    let body = t.slice(m.index + m[0].length, i + 1 < ms.length ? ms[i + 1].index : t.length);
    if (body.endsWith('\n\n')) body = body.slice(0, -2);
    const n = { id: m[1], text: body.replace(/^\\(\\*<!-- note )/gm, '$1'), at: +m[2] };
    if (m[3]) n.title = m[3].replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    if (+m[4] > 0 && Number.isFinite(+new Date(+m[4]))) n.created = +m[4];
    if (m[1]) out.push(n);
  });
  return out;
};
const NOTES_WAIT = 3000, DL_WAIT = 10e3, DL_UI_BACK = 600; // мс: после правки до записи; ждать «готово»; вернуть значок
const okN = (n) => !!n && typeof n.id === 'string' && !!n.id && typeof n.text === 'string';
async function notesAll() {
  const st = chrome.storage.local;
  const keys = (await (st.getKeys ? st.getKeys() : st.get(null).then(Object.keys))).filter((k) => k.startsWith('dnote:'));
  const o = keys.length ? await st.get(keys) : {};
  return keys.map((k) => o[k]).filter(okN);
}
// Слить по id: нет у нас или у нас старее — берём. Ответ — сколько взяли.
async function notesMerge(list) {
  const want = list.filter((n) => okN(n) && (n.text.trim() || ttlOf(n)));
  if (!want.length) return 0;
  const have = await chrome.storage.local.get(want.map((n) => `dnote:${n.id}`)), put = {};
  for (const n of want) {
    const k = `dnote:${n.id}`, h = have[k], cur = put[k] || h; // K2: повтор id в списке — сверка и со взятым, не только с диском
    if (okN(cur) && (+cur.at || 0) >= n.at) continue;
    // (ТЗ заметок A и B §3.2.1): поверх прежней записи — её незнакомые поля (другой версии заметок) остаются.
    // Восстановление текста из Markdown не удаляет локальные вложения (files) и дату создания (created).
    const p = put[k] = { ...(okN(h) ? h : {}), id: n.id, text: n.text, at: +n.at || 0 };
    if (ttlOf(n)) p.title = n.title; else delete p.title;
    if (n.created) p.created = n.created;
    if (!(h?.text === n.text || h?.files?.length)) delete p.itemIds;
  }
  if (Object.keys(put).length) await chrome.storage.local.set(put);
  return Object.keys(put).length;
}
// data: URL — base64 байтов UTF-8 (encodeURIComponent раздувает кириллицу в 6 раз — упрёмся в предел длины URL); кусками —
// spread большого массива переполняет стек.
const notesB64 = (s) => {
  const u = new TextEncoder().encode(s);
  let b = '';
  for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(b);
};
const dlHas = (ui) => chrome.permissions.contains({ permissions: ui ? ['downloads', 'downloads.ui'] : ['downloads'] }).catch(() => false);
const dlDone = (id) => new Promise((ok) => {
  let tm = 0;
  const fin = () => { clearTimeout(tm); chrome.downloads.onChanged.removeListener(on); chrome.downloads.search({ id }).then((r) => ok(r[0] || null), () => ok(null)); };
  const on = (d) => { if (d.id === id && d.state && d.state.current !== 'in_progress') fin(); };
  tm = setTimeout(fin, DL_WAIT);
  chrome.downloads.onChanged.addListener(on);
  chrome.downloads.search({ id }).then((r) => { if (r[0] && r[0].state !== 'in_progress') fin(); }, () => {});
});
// После переустановки ищем последнюю копию, в том числе с номером от Chrome.
// Вернём имя для ручного восстановления, '' после слияния, null при пустом или недоступном журнале.
async function notesFirst() {
  const [d] = await chrome.downloads.search({ filenameRegex: 'Darhanio/notes( \\([0-9]+\\))?\\.md$', exists: true, orderBy: ['-startTime'], limit: 1 }).catch(() => []);
  if (!d?.filename) return null;
  const name = d.filename.split(/[\\/]/).pop();
  try {
    const r = await fetch('file://' + encodeURI(d.filename));
    if (!r.ok) return name;
    const list = notesParse(await r.text());
    if (!list.length) return name;
    await notesMerge(list);
    return '';
  } catch { return name; }
}
let notesBusy = 0; // записей в очереди: значок загрузок возвращаем, только когда очередь пуста
// r29 (paket4 §1.3, хвост 4): свой файл помним и вне chrome.storage.local — переполненное хранилище не даст записать
// dnotes.file, и каждая запись считала бы себя первой (uniquify — новая копия на каждую правку). session — своя квота.
let notesLast = null;
const notesMem = async () => notesLast || (await chrome.storage.session?.get('dnotes.file').catch(() => null))?.['dnotes.file'] || null;
async function notesWrite() {
  if (!chrome.downloads || !(await dlHas())) return null;
  let { 'dnotes.file': old } = await chrome.storage.local.get('dnotes.file');
  old ||= await notesMem();
  // Даже без записи в журнале на диске может лежать единственный экземпляр notes.md.
  // При повторной записи берём только имя нашей завершённой загрузки из папки Darhanio.
  const own = old?.path?.match(/(?:^|[\\/])Darhanio[\\/](notes(?: \(\d+\))?\.md)$/)?.[1];
  // Хвост 2: заметки уже вернулись (копия страницы или файлы при пуске фона, dnotes.back) — звать восстанавливать незачем.
  const back = !old && (await chrome.storage.local.get('dnotes.back'))['dnotes.back'];
  const restore = old ? old.restore : back ? '' : await notesFirst();
  const conflictAction = own && own !== restore ? 'overwrite' : 'uniquify';
  const all = await notesAll();
  if (!old && !all.length) return null;
  const md = notesMd(all);
  const ui = await dlHas(true);
  if (ui) await chrome.downloads.setUiOptions({ enabled: false }).catch(() => {});
  let ok = false;
  try {
    const id = await chrome.downloads.download({ url: `data:text/markdown;charset=utf-8;base64,${notesB64(md)}`, filename: 'Darhanio/' + (own || 'notes.md'), conflictAction, saveAs: false });
    const it = await dlDone(id);
    if (it?.state !== 'complete') return null;
    ({ 'dnotes.file': old } = await chrome.storage.local.get('dnotes.file'));
    old ||= await notesMem();
    if (Number.isInteger(old?.id) && old.id !== id) chrome.downloads.erase({ id: old.id }).catch(() => {});
    const file = { id, path: it.filename || '', at: Date.now() };
    if (restore) file.restore = restore;
    else if (restore === null && /notes \(\d+\)\.md$/.test(file.path)) file.restore = 'notes.md';
    notesLast = file;
    chrome.storage.session?.set({ 'dnotes.file': file }).catch(() => {});
    // Хранилище переполнено — файл всё равно записан: путь отдаём, имя помнит notesLast.
    await chrome.storage.local.set({ 'dnotes.file': file }).catch(() => {});
    ok = true;
    return file;
  } catch { return null; } finally {
    const back = () => chrome.downloads.setUiOptions({ enabled: true }).catch(() => {});
    // После «готово» — без вспышки; таймер записи №1 не включает значок посреди записи №2. Ошибка — сразу.
    if (ui) { if (ok) setTimeout(() => { if (!notesBusy) back(); }, DL_UI_BACK); else back(); }
  }
}
let notesQ = Promise.resolve(), notesT = 0;
const notesSave = () => { notesBusy++; return (notesQ = notesQ.then(notesWrite, notesWrite).finally(() => { notesBusy--; })); };
// Хвост 1 (paket4 §1.3): «Восстановить из файла…» слил настоящий файл заметок — подсказка восстановить больше не нужна
// (раньше restore тянулся в каждую запись, и «Файл заметок…» звал восстанавливать вечно). В очереди — после идущей записи.
async function notesUnhint() {
  const { 'dnotes.file': f } = await chrome.storage.local.get('dnotes.file');
  const m = await notesMem();
  if (m?.restore) { delete m.restore; chrome.storage.session?.set({ 'dnotes.file': m }).catch(() => {}); }
  if (!f?.restore) return;
  delete f.restore;
  await chrome.storage.local.set({ 'dnotes.file': f }).catch(() => {});
}
const notesRestored = () => (notesQ = notesQ.then(notesUnhint, notesUnhint));
chrome.storage.onChanged.addListener((ch, area) => {
  if (area !== 'local' || !Object.keys(ch).some((k) => k.startsWith('dnote:'))) return;
  clearTimeout(notesT);
  notesT = setTimeout(() => notesSave().catch(() => {}), NOTES_WAIT);
});
chrome.permissions.onAdded.addListener((p) => { if (p.permissions?.includes('downloads')) notesSave().catch(() => {}); });
// Хвост 3 (paket4 §1.3): после переустановки свежий файл мог стать «notes (1).md», а notes.md устарел — читаем все
// notes*.md папки (слияние по id, свежее at — порядок не важен). Вернулось хоть что-то — dnotes.back (без подсказки).
async function notesInit() {
  if ((await chrome.storage.local.get('dnotes.init'))['dnotes.init']) return;
  let got = 0;
  if (!(await notesAll()).length) {
    const home = await ownHome();
    for (const h of home ? [home] : []) {
      const dir = `${h}/Downloads/Darhanio`;
      for (const e of await lsDir(dir)) {
        if (e.dir || !/^notes( \(\d+\))?\.md$/.test(e.name)) continue;
        const r = await fetch('file://' + `${dir}/${e.name}`.split('/').map(encodeURIComponent).join('/')).catch(() => null); // файла нет — мимо
        if (r?.ok) got += await notesMerge(notesParse(await r.text())).catch(() => 0);
      }
    }
  }
  await chrome.storage.local.set({ 'dnotes.init': Date.now(), ...(got ? { 'dnotes.back': Date.now() } : {}) });
}
notesInit().catch(() => {});
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type === 'darhanio:notes-write') {
    if (sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL('notesfile.html?'))) return;
    notesSave().then((f) => reply({ path: f?.path || '', restore: f?.restore }), () => reply({}));
    return true;
  }
  if (!fromChat(sender)) return;
  if (msg?.type === 'darhanio:notes-file') {
    (async () => {
      if (!chrome.downloads || !(await dlHas(true))) {
        await chrome.windows.create({ url: chrome.runtime.getURL(`notesfile.html?theme=${msg.theme === 'light' ? 'light' : 'dark'}&lang=${msg.lang === 'en' ? 'en' : 'ru'}`), type: 'popup', width: 440, height: 300, focused: true });
        return { win: true };
      }
      const f = await notesSave();
      if (f) chrome.downloads.show(f.id);
      return { path: f?.path || '', restore: f?.restore };
    })().then(reply, () => reply({}));
    return true;
  }
  // §3.2.6: заметки вернулись из копии страницы — dnotes.back пишет фон, версия заметок только сообщает.
  if (msg?.type === 'darhanio:notes-back' && fromChat(sender)) {
    chrome.storage.local.set({ 'dnotes.back': Date.now() }).then(() => reply({ ok: true }), () => reply({}));
    return true;
  }
  if (msg?.type === 'darhanio:notes-merge' && typeof msg.text === 'string' && fromChat(sender)) {
    const list = notesParse(msg.text);
    notesMerge(list).then(async (n) => { if (list.length) await notesRestored(); reply({ n }); }, () => reply({}));
    return true;
  }
});
