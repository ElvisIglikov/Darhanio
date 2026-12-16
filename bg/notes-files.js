// bg/notes-files.js — вложения заметок в IndexedDB расширения.
// Опоры: blobTx из bg/blobs.js, chrome.storage.local (только ссылки в dnote:).
// Зовут: ext/notes-a|b/notes-files.js через darhanio:notes-file-part.
// Отдаёт: чтение и запись части файла, подтверждение после завершения транзакции.
// Почему так: лимит chrome.storage.local общий для расширения. В сообщении не более 768 КиБ до base64,
//   в базе исходные байты. Одна запись dfmeta: на файл, части dfpart: хранятся в том же хранилище.
// Камни: один файл встречается в двух копиях после конфликтной правки. Перед удалением проверяем все
//   ссылки, ждём дольше плашки «Отменить». Оборванные загрузки собираем при следующем запуске.
// Проверка: node tools/test/unit/run.js zametki
// Образец вызова: chrome.runtime.sendMessage({ type: 'darhanio:notes-file-part', op: 'get', id, part: 0 })
(() => {
  const PART = 'dfpart:', META = 'dfmeta:', MAX = 768 * 1024;
  const valid = (id) => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id);
  const range = (prefix) => IDBKeyRange.bound(prefix, prefix + '\uffff');
  const dataKey = (id) => PART + id + ':';
  async function transfer({ op, id, part, data }) {
    if (!valid(id) || !Number.isSafeInteger(part) || part < 0) return { ok: false };
    if (op === 'discard') {
      await collect(new Set([id]));
      return { ok: true };
    }
    const key = dataKey(id) + part;
    if (op === 'put') {
      if (typeof data !== 'string' || data.length > MAX * 4 / 3) return { ok: false };
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      // add не перезапишет существующую часть даже при повторной передаче.
      await blobTx('readwrite', (st) => {
        st.add(bytes, key);
        st.put({ id, at: Date.now() }, META + id);
      });
      return { ok: true };
    }
    if (op !== 'get') return { ok: false };
    const bytes = (await blobTx('readonly', (st) => st.get(key))).result;
    if (!bytes) return { ok: false };
    let str = '';
    for (let i = 0; i < bytes.length; i += 32768) str += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { ok: true, data: btoa(str) };
  }
  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    // Тот же id у hvframe.js на чужих сайтах — сверяем страницу чата (background.js fromChat), не только id.
    if (msg?.type !== 'darhanio:notes-file-part' || !fromChat(sender)) return;
    transfer(msg).then(reply, () => reply({ ok: false }));
    return true;
  });

  async function collect(candidates) {
    if (!candidates) {
      const all = (await blobTx('readonly', (st) => st.getAll(range(META)))).result;
      candidates = new Set(all.filter((v) => v.at < Date.now() - 86400000).map((v) => v.id));
    }
    if (!candidates.size) return;
    const local = chrome.storage.local;
    const keys = (await (local.getKeys ? local.getKeys() : local.get(null).then(Object.keys))).filter((k) => k.startsWith('dnote:'));
    const notes = await local.get(keys);
    for (const n of Object.values(notes)) for (const f of n.files || []) candidates.delete(f.id);
    if (candidates.size) await blobTx('readwrite', (st) => {
      for (const id of candidates) if (valid(id)) { st.delete(META + id); st.delete(range(dataKey(id))); }
    });
  }
  // Если воркер уснул до таймера, при следующем старте Chrome пройдём также по старым сиротам.
  chrome.runtime.onStartup.addListener(() => collect().catch(() => undefined));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const gone = new Set();
    for (const [k, { oldValue: old, newValue: now }] of Object.entries(changes)) {
      if (!k.startsWith('dnote:') || !old?.files) continue;
      for (const f of old.files) if (!now?.files?.some((v) => v.id === f.id)) gone.add(f.id);
    }
    if (gone.size) setTimeout(() => collect(gone).catch(() => undefined), 15000);
  });
})();
