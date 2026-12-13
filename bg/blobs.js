// bg/blobs.js — фон: большие данные (снимки и фрагменты закладок) в IndexedDB расширения и их перенос из chrome.storage.local.
//
// Опоры: — (D.* в фоне нет; только chrome.* и indexedDB; часть грузит background.js через importScripts).
// Зовут: bg/sys.js (blobPut — снимок закладки); со страницы — сообщение darhanio:blob (закладки, колонка «Файлы чата»).
// Отдаёт: — (слушатели при загрузке; blobGet, blobPut, blobMove — имена верхнего уровня для частей фона).
// Почему так:
//   - (хвост, r17-hranenie): chrome.storage.local без права unlimitedStorage — 10 МБ на всё расширение. Снимки
//     (bmshot, до 150 JPEG) и фрагменты ленты (bmfrag, до 150 по 300 тыс. знаков) его переполняли, и после этого
//     молча не записывались заметки, настройки, темы. Право не добавляем (пакет на проверке в магазине) — большое
//     уходит в IndexedDB расширения, в chrome.storage.local остаются только списки id (bmshot-index, bmfrag-index).
//   - IndexedDB расширения, а не claude.ai: снимок пишет фон (страница его базу не видит); база живёт и умирает вместе
//     с расширением, как chrome.storage.local, и не стирается очисткой данных сайта claude.ai; её место — общее место
//     диска профиля, не 10 МБ.
//   - перенос (blobMove): при каждом старте фона ключи bmshot:/bmfrag: из chrome.storage.local → база; удаляем из
//     chrome.storage только после завершённой записи в базу; ключ, который в базе уже есть, не перезаписываем. Ошибка —
//     старое остаётся на месте, следующий старт пробует снова; повторный запуск безвреден (переносить нечего).
//   - чтение (blobGet): база, чего в ней нет — chrome.storage.local (не перенесённое ещё или после ошибки переноса).
// Камни:
//   - имена верхнего уровня общие со всеми частями фона — только blob*.
//   - база закрылась (Chrome при нехватке места) — открываем заново при следующем вызове.
// Проверка: node tools/test/unit/run.js hranenie; node tools/check.js --base main.
// Образец вызова (со страницы):
//   chrome.runtime.sendMessage({ type: 'darhanio:blob', get: ['bmshot:ab12'] }).then((r) => r?.v?.['bmshot:ab12']);
//   chrome.runtime.sendMessage({ type: 'darhanio:blob', put: { 'bmfrag:ab12': f }, del: ['bmfrag:cd34'] });

const BLOB_DB = 'darhanio', BLOB_ST = 'blobs';
// hvimg: — картинки из сообщений человека для колонки «Файлы чата» (r23-fajly; feat/html-tiles.js): в ленте они
// data: внутри сообщения — в localStorage claude.ai не влезут, а открыть их надо и из другого чата.
const BLOB_RE = /^(bmshot|bmfrag|hvimg):/;
let blobDbP = null;
const blobDb = () => blobDbP || (blobDbP = new Promise((ok, no) => {
  const r = indexedDB.open(BLOB_DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(BLOB_ST);
  r.onsuccess = () => { const db = r.result; db.onclose = () => { blobDbP = null; }; db.onversionchange = () => { db.close(); blobDbP = null; }; ok(db); };
  r.onerror = () => { blobDbP = null; no(r.error || new Error('indexedDB open')); };
  r.onblocked = () => { blobDbP = null; no(new Error('indexedDB blocked')); };
}));
// Одна транзакция: f(store) ставит запросы; ответ — после complete (запись точно на диске), ошибка — reject.
const blobTx = async (mode, f) => {
  const db = await blobDb();
  return new Promise((ok, no) => {
    const tx = db.transaction(BLOB_ST, mode);
    const out = f(tx.objectStore(BLOB_ST));
    tx.oncomplete = () => ok(out);
    tx.onerror = tx.onabort = () => no(tx.error || new Error('indexedDB abort'));
  });
};
async function blobGet(keys) {
  const ks = [...new Set([keys].flat().filter((k) => typeof k === 'string' && BLOB_RE.test(k)))];
  const v = {};
  await blobMoved; // иначе между чтением базы и запасным чтением перенос успеет убрать прежнюю копию
  const rq = await blobTx('readonly', (st) => ks.map((k) => [k, st.get(k)])).catch(() => []); // база недоступна — chrome.storage
  for (const [k, q] of rq) if (q.result != null) v[k] = q.result;
  const miss = ks.filter((k) => !(k in v));
  if (miss.length) Object.assign(v, await chrome.storage.local.get(miss).catch(() => ({})));
  return v;
}
// put — { ключ: значение }, del — ключи. Ошибка базы (место кончилось) — reject: решает вызывающий.
async function blobPut(put = {}, del = []) {
  const p = Object.entries(put).filter(([k]) => BLOB_RE.test(k)), d = [del].flat().filter((k) => BLOB_RE.test(k));
  if (!p.length && !d.length) return;
  const move = await blobMoved; // не дать переносу вернуть уже удалённый ключ из старого снимка chrome.storage
  await blobTx('readwrite', (st) => { for (const k of d) st.delete(k); for (const [k, x] of p) st.put(x, k); });
  // Прежние копии этих ключей в chrome.storage.local (до переноса) — вон: место для настроек и заметок.
  await chrome.storage.local.remove([...d, ...p.map(([k]) => k)]).catch((e) => {
    if (move.err && d.length) throw e; // чтение всё ещё может вернуть неперенесённую копию
  });
}
// Перенос старого: { moved, left } — сколько перенесли и сколько осталось в chrome.storage (ошибка — всё осталось).
async function blobMove() {
  const all = await chrome.storage.local.get(null);
  const ks = Object.keys(all).filter((k) => BLOB_RE.test(k));
  if (!ks.length) return { moved: 0, left: 0 };
  try {
    await blobTx('readwrite', (st) => {
      for (const k of ks) { const q = st.getKey(k); q.onsuccess = () => { if (q.result === undefined) st.put(all[k], k); }; }
    });
  } catch (e) {
    console.warn('Darhanio: перенос снимков закладок в IndexedDB не вышел, старое на месте', e);
    return { moved: 0, left: ks.length, err: String(e?.message || e) };
  }
  await chrome.storage.local.remove(ks);
  return { moved: ks.length, left: 0 };
}
const blobMoved = blobMove().catch((e) => ({ moved: 0, err: String(e?.message || e) }));

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  if (msg?.type !== 'darhanio:blob') return;
  (async () => {
    if (msg.move) return reply(await blobMoved);
    if (msg.get) return reply({ v: await blobGet(msg.get) });
    await blobPut(msg.put || {}, msg.del || []);
    reply({ ok: true });
  })().catch((e) => reply({ ok: false, err: String(e?.message || e) }));
  return true;
});
