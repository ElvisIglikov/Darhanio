// share.js — окно «Поделиться» выбранными файлами чата: меню «Поделиться» Chrome пачками, ZIP и папка в Загрузках.
// Подробно: окно «Поделиться» (content.js раздел 63): файлы сперва качаются (дольше, чем живёт нажатие в чате), потом каждая
// пачка — своим нажатием. Файлы с адресом claude.ai (/files/…/contents) качаем сами (доступ к claude.ai есть
// у расширения), вложения человека без адреса (data:, blob:) — просим у вкладки (?tab=). Меню «Поделиться» Chrome:
// до 10 файлов и одно нажатие на пачку, ZIP не принимает — для ZIP своя кнопка «в Загрузки». Esc — закрыть окно.
// Опоры: — (D.* нет: страница расширения); вкладка чата (?tab=) — chrome.tabs.sendMessage: 'darhanio:sel-snap'
//   (снимок выбора), 'darhanio:sel-data' (вложение без адреса), 'darhanio:sel-logged' (что ушло); chrome.downloads,
//   navigator.share, chrome.permissions (право «Загрузки»).
// Зовут: bg/disk.js — окном share.html по 'darhanio:share-open' от feat/select-3.js (выбор в ленте).
// Отдаёт: — (окно; итог — вкладке сообщением 'darhanio:sel-logged').
// Почему так:
//   - нажатие в чате живёт меньше, чем качаются файлы: окно сперва всё скачивает, потом каждая пачка (до 10 файлов,
//     до ~50 МБ — предел Chrome на Маке) уходит своим нажатием.
//   - меню «Поделиться» Chrome ZIP не принимает — для ZIP своя кнопка «в Загрузки»; с правом «Загрузки» — в папку
//     Загрузки/Darhanio/<группа>/ и Finder с ней.
//   - Telegram и WhatsApp на Маке файлы ссылкой не берут: приложение открываем сразу, пока живо нажатие, следом ZIP и
//     фото без сжатия.
// Камни:
//   - у сторонней картинки нет прав копии из чата: берём только claude.ai, data:image и https без логина в адресе;
//     тип полученного файла проверяем.
//   - Finder — когда первый файл записан (show у недокачанного не срабатывает), ждём до 5 с.
//   - язык — как у вкладки claude.ai (?lang=), русская вёрстка share.html заменяется на английскую здесь.
// Проверка: юниты bezopasnost, k2-pole, kopiya, sklonenija, lokali (читают share.js или share.html).
const qs = new URLSearchParams(location.search);
const tab = Number(qs.get('tab'));
const snapId = qs.get('snap') || '';
// Язык — как у вкладки claude.ai (?lang= от feat/select-3.js), нет его — язык браузера; русская вёрстка share.html — замена ниже.
const ru = /^ru(?:[-_]|$)/i.test(qs.get('lang') || navigator.language);
const t = (r, en) => (ru ? r : en);
if (!ru) {
  document.documentElement.lang = 'en';
  document.title = 'Share — Darhanio';
  for (const [id, en] of [['h', 'Share'], ['st', 'Preparing files…'], ['zip', 'ZIP to Downloads'], ['dir', 'To Darhanio folder']]) document.getElementById(id).textContent = en;
  const b = (x) => Object.assign(document.createElement('b'), { textContent: x });
  document.querySelector('.hint').replaceChildren(b('Share'), ' — the Mac share menu, up to 10 files at a time; to send uncompressed in Telegram, use “Send as file”. ',
    b('Telegram / WhatsApp'), ' — I’ll open the app and put the ZIP and photos in a folder next to it: drag them into the chat.');
}
document.documentElement.dataset.theme = qs.get('theme') === 'light' ? 'light' : 'dark'; // как у чата, не как у системы
const $ = (id) => document.getElementById(id);
const st = $('st');
const files = []; // { file: File, url, name }
let folder = 'Darhanio';
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'application/pdf': 'pdf', 'video/mp4': 'mp4' };
const typeOf = (name, t) => (t && t !== 'application/octet-stream' ? t : ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', pdf: 'application/pdf', mp4: 'video/mp4', txt: 'text/plain', html: 'text/html' })[(name.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase()] || 'application/octet-stream');
const ask = (m) => chrome.tabs.sendMessage(tab, { ...m, snap: snapId }, { frameId: 0 });
const logged = (how, ids, indices) => ask({ type: 'darhanio:sel-logged', how, ids: ids || null, indices }).catch(() => {}); // журнал скачанного во вкладке
// «01-имя» по порядку (как «По одной» в чате); имя уже с номером — как есть.
const num = (i, name) => (/^\d{1,3}[-_. ]/.test(name) ? name : `${String(i + 1).padStart(2, '0')}-${name}`);
const files_ = (n) => { const a = n % 100, b = n % 10; return ru ? `${n} ${a > 10 && a < 20 ? 'файлов' : b === 1 ? 'файл' : b > 1 && b < 5 ? 'файла' : 'файлов'}` : `${n} ${n === 1 ? 'file' : 'files'}`; };
addEventListener('keydown', (e) => { if (e.key === 'Escape') window.close(); });

function tile(name) {
  const t = document.createElement('div');
  t.className = 't';
  const s = document.createElement('span');
  s.textContent = name;
  t.append(s);
  $('grid').append(t);
  return t;
}
async function load() {
  let snap = null;
  try { snap = await ask({ type: 'darhanio:sel-snap' }); } catch {}
  if (!snap?.items?.length) { st.textContent = t('Нет выбранных файлов: выделите их в чате и нажмите «Поделиться» ещё раз.', 'No files selected: select them in the chat and click Share again.'); return; }
  folder = snap.folder || folder;
  $('h').textContent = t(`Поделиться: ${folder}`, `Share: ${folder}`);
  const bad = [];
  let done = 0;
  const tiles = snap.items.map((it) => tile(it.name));
  const one = async (it, i) => {
    try {
      let blob;
      if (it.href) {
        const copy = /^https:\/\/claude\.ai\/api\/organizations\/[\w-]+\/files\/[\w-]+\/(?:contents|preview|thumbnail)(?:[?#]|$)/.test(it.href);
        const u = new URL(it.href);
        if (!copy && !/^data:image\//i.test(it.href) && !(u.protocol === 'https:' && u.origin !== 'https://claude.ai' && !u.username && !u.password)) {
          throw new Error(t('Не понимаю адрес файла', 'Invalid file URL'));
        }
        // У сторонней картинки нет прав копии из чата. Проверяем и тип полученного файла.
        const r = await fetch(it.href, copy ? { credentials: 'include' } : { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        blob = await r.blob();
        if (!copy && !/^image\//i.test(blob.type)) throw new Error(t('Не понимаю адрес файла', 'Invalid file URL'));
      } else {
        const d = await ask({ type: 'darhanio:sel-data', i: it.i });
        if (!d) throw new Error(t('вкладка не отдала файл', 'the tab didn’t provide the file'));
        blob = await (await fetch(d)).blob();
      }
      const file = new File([blob], it.name, { type: typeOf(it.name, blob.type) });
      const url = URL.createObjectURL(file);
      files[i] = { i, file, url, name: it.name, gname: it.gname || '', group: it.group };
      if (/^image\//.test(file.type)) { const im = document.createElement('img'); im.src = url; im.alt = ''; tiles[i].prepend(im); }
      else { const x = document.createElement('div'); x.className = 'ext'; x.textContent = (it.name.match(/\.([a-z0-9]+)$/i)?.[1] || t('файл', 'file')).toUpperCase(); tiles[i].prepend(x); }
    } catch (err) {
      bad.push(`${it.name}: ${err.message || err}`);
      tiles[i].dataset.err = '';
      tiles[i].title = String(err.message || err);
    }
    st.textContent = t(`Готовлю файлы… ${++done}/${snap.items.length}`, `Preparing files… ${done}/${snap.items.length}`);
  };
  const q = snap.items.map((it, i) => [it, i]);
  await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) { const [it, i] = q.shift(); await one(it, i); } }));
  const ok = files.filter(Boolean);
  // Размер — как fmtMB (feat/rec.js): МБ как в Finder (10⁶ байт), десятые через запятую.
  const mb = Math.max(0.1, ok.reduce((s, f) => s + f.file.size, 0) / 1e6);
  const mbN = mb >= 100 ? String(Math.round(mb)) : (Math.round(mb * 10) / 10).toFixed(1);
  const mbTxt = t(`${mbN.replace('.', ',')}\u00a0МБ`, `${mbN}\u00a0MB`); // пробел — как D.unit (kit/text.js): своя страница, D нет
  st.textContent = `${files_(ok.length)}${ok.length ? `, ${mbTxt}` : ''}${bad.length ? t(` · не скачались: ${bad.join('; ')}`, ` · not downloaded: ${bad.join('; ')}`) : ''}`;
  if (!ok.length) return;
  // Пачки по 10 файлов (и до ~50 МБ — предел Chrome на Маке).
  const packs = [];
  let cur = [], size = 0;
  for (const f of ok) {
    if (cur.length && (cur.length >= 10 || size + f.file.size > 50 * 1048576)) { packs.push(cur); cur = []; size = 0; }
    cur.push(f); size += f.file.size;
  }
  if (cur.length) packs.push(cur);
  let from = 1;
  for (const p of packs) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'main';
    b.textContent = packs.length > 1 ? t(`Поделиться ${from}–${from + p.length - 1}`, `Share ${from}–${from + p.length - 1}`) : t(`Поделиться (${p.length})`, `Share (${p.length})`);
    from += p.length;
    b.addEventListener('click', () => share(p, b));
    $('shareRow').append(b);
  }
  for (const id of ['zip', 'dir', 'tg', 'wa']) $(id).disabled = false;
}
async function share(p, b) {
  const data = { files: p.map((f) => f.file) };
  if (!navigator.share || !navigator.canShare?.(data)) { st.textContent = t('Chrome здесь не даёт меню «Поделиться» для этих файлов — сохраните ZIP или в папку.', 'Chrome can’t share these files here — save a ZIP or to a folder.'); return; }
  try {
    await navigator.share(data);
    logged('share', null, p.map((f) => f.i));
    b.textContent = `✓ ${b.textContent.replace(/^✓ /, '')}`;
  } catch (err) {
    if (err?.name !== 'AbortError') st.textContent = t(`Не вышло поделиться: ${err?.message || err}`, `Couldn’t share: ${err?.message || err}`);
  }
}
function save(url, name) { const a = document.createElement('a'); a.href = url; a.download = name; a.click(); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function zipName() { return `${folder}.zip`; }
async function zipBlob() {
  const ok = files.filter(Boolean);
  const multi = new Set(ok.map((f) => f.group)).size > 1;
  const nIn = new Map();
  return DarhanioZip.make(await Promise.all(ok.map(async (f) => {
    const k = nIn.get(f.group) || 0;
    nIn.set(f.group, k + 1);
    return { name: (multi ? `${f.gname || t('Группа', 'Group')}/` : '') + num(k, f.name), data: new Uint8Array(await f.file.arrayBuffer()) };
  })));
}
async function saveZip() {
  const u = URL.createObjectURL(await zipBlob());
  save(u, zipName());
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
// В папку Загрузки/Darhanio/<группа>/ (с правом «Загрузки»): ZIP первым (withZip), за ним файлы «01-…». → номера загрузок.
async function toDir(withZip) {
  const ids = [];
  const dl = async (url, name) => {
    try { ids.push(await chrome.downloads.download({ url, filename: `Darhanio/${folder}/${name}`, conflictAction: 'uniquify' })); } catch (err) { st.textContent = t(`Не сохранился ${name}: ${err.message || err}`, `Didn’t save ${name}: ${err.message || err}`); }
  };
  if (withZip) { const u = URL.createObjectURL(await zipBlob()); await dl(u, zipName()); setTimeout(() => URL.revokeObjectURL(u), 60000); }
  const ok = files.filter(Boolean);
  const names = DarhanioZip.uniq(ok.map((f, i) => num(i, f.name)));
  for (let i = 0; i < ok.length; i++) await dl(ok[i].url, names[i]);
  return ids;
}
// Finder — когда первый файл записан (show у недокачанного не срабатывает), до 5 с.
async function showInFinder(id) {
  for (let i = 0; i < 25; i++) {
    const [d] = await chrome.downloads.search({ id }).catch(() => []);
    if (!d || d.state !== 'in_progress') break;
    await sleep(200);
  }
  chrome.downloads.show(id);
}
function finderBtn(ids) {
  document.getElementById('finder')?.remove();
  const b = document.createElement('button');
  b.type = 'button';
  b.id = 'finder';
  b.textContent = t('Показать в Finder', 'Show in Finder');
  b.addEventListener('click', () => showInFinder(ids[0]));
  $('wa').after(b);
}
// Право «Загрузки» — по этому нажатию (дальше «По одной» в чате и Telegram/WhatsApp кладут туда же).
async function saveDir() {
  let ok = false;
  try { ok = await chrome.permissions.request({ permissions: ['downloads'] }); } catch {}
  if (!ok) { st.textContent = t('Chrome не дал право «Загрузки» — файлы можно сохранить ZIP-архивом.', 'Chrome denied the “Downloads” permission — you can save the files as a ZIP.'); return; }
  const ids = await toDir(false);
  if (!ids.length) return;
  st.textContent = t(`${files_(ids.length)} — в Загрузки/Darhanio/${folder}`, `${files_(ids.length)} — in Downloads/Darhanio/${folder}`);
  finderBtn(ids);
  logged('dir', ids);
}
// Telegram и WhatsApp на Маке не берут файлы ссылкой. Приложение — сразу, пока живо нажатие (без него Chrome tg:// не
// откроет); следом ZIP и фото без сжатия: с правом «Загрузки» — в папку Darhanio/<группа> и Finder с ней (перетащить
// всё одним движением), без права — в Загрузки.
async function toApp(scheme, label, how) {
  const a = document.createElement('a');
  a.href = scheme;
  a.click();
  const ok = files.filter(Boolean);
  let g = false;
  try { g = await chrome.permissions.contains({ permissions: ['downloads'] }); } catch {}
  if (g) {
    const ids = await toDir(true);
    if (!ids.length) return;
    st.textContent = t(`${label} открыт, рядом Finder с папкой Darhanio/${folder}: ZIP и ${files_(ok.length)} — перетащите в чат.`, `${label} is open, with Finder showing Darhanio/${folder}: drag the ZIP and ${files_(ok.length)} into the chat.`);
    finderBtn(ids);
    showInFinder(ids[0]);
    logged(how, ids);
    return;
  }
  await saveZip();
  for (const f of ok) { await sleep(250); save(f.url, f.name); }
  st.textContent = t(`${label} открыт; ZIP и ${files_(ok.length)} — в Загрузках: перетащите в чат. Всё в одну папку и Finder с ней — «В папку Darhanio» (один раз).`, `${label} is open; the ZIP and ${files_(ok.length)} are in Downloads: drag them into the chat. For one folder with Finder open — “To Darhanio folder” (once).`);
  logged(how);
}
$('zip').addEventListener('click', async () => { await saveZip(); st.textContent = t(`«${zipName()}» — в Загрузках: перетащите его в чат Telegram или WhatsApp.`, `“${zipName()}” is in Downloads: drag it into a Telegram or WhatsApp chat.`); logged('zip'); });
$('dir').addEventListener('click', saveDir);
$('tg').addEventListener('click', () => toApp('tg://', 'Telegram', 'tg'));
$('wa').addEventListener('click', () => toApp('whatsapp://', 'WhatsApp', 'wa'));
load();
