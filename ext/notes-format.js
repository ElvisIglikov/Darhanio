// ext/notes-format.js — общий слой заметок версий A и B: разбор и склейка записи, формат вложений, выравнивание по пунктам, localStorage страницы.
// Опоры: localStorage claude.ai.
// Зовут: ext/notes-a/*, ext/notes-b/* — файл грузится первым в списке своей версии (feat/ext-api.js, moduleOf).
// Отдаёт: DarhanioNoteFormat — okNote, norm, normalize, align, ls.
// Почему так:. Обе версии пишут одну запись dnote:<id> (ТЗ plans/zametki-sravnenie/tz.md §3.1),
//   поэтому разбор files и перенос вложений удалённого пункта (§3.2.5) — один на обе, не в папке версии.
//   Правка — только через оркестратора, сразу в обе ветки (§3.3).
// Камни: грузится дважды (по разу на версию) — объект просто пересоздаётся, состояния нет.
// Проверка: node tools/test/unit/run.js zametki.
// Образец вызова: const { okNote, norm, normalize, align, ls } = globalThis.DarhanioNoteFormat;
(() => {
  function normalize(files) {
    const ids = new Set(), clean = [];
    for (const f of files) {
      if (!f || typeof f.id !== 'string' || !/^[a-f0-9-]{36}$/.test(f.id) || ids.has(f.id)
        || !Number.isSafeInteger(f.size) || f.size < 0 || typeof f.name !== 'string' || typeof f.type !== 'string') continue;
      ids.add(f.id);
      clean.push({ ...f, item: typeof f.item === 'string' ? f.item : '' }); // §3.2.1: незнакомые поля вложения — как есть
    }
    return clean;
  }
  // Склейка строк не должна удалять файл. Удалённый пункт отдаёт его ближайшему оставшемуся.
  // В текстовом виде все вложения видны внизу, связи сохраняются для возврата к списку.
  function align(n, ids, list, merged) {
    if (!n?.files?.length || !list) return n?.files;
    const kept = new Set(ids);
    return n.files.map((f) => {
      if (kept.has(f.item)) return f;
      let item = f.item;
      for (let k = 0; k < merged.size && merged.has(item); k++) item = merged.get(item);
      if (kept.has(item)) return { ...f, item };
      const i = n.itemIds?.indexOf(f.item) ?? -1;
      // Backspace в начале или Delete в конце склеивают текст с предыдущей строкой.
      for (let j = i - 1; j >= 0; j--) if (kept.has(n.itemIds[j])) return { ...f, item: n.itemIds[j] };
      return { ...f, item: ids[0] || '' };
    });
  }
  // Хранилище страницы: отказало (запрет сайта, переполнено) — d.
  const ls = (f, d) => { try { return f(localStorage); } catch { return d; } };
  // Запись заметки dnote:<id> (ТЗ §3.1). Склейка — {...прежняя, ...изменённое} и norm: незнакомые поля (другой версии,
  // будущей) остаются как есть (§3.2.1), известные проверены — кривое и пустое title убираем, как раньше.
  const okNote = (n) => !!n && typeof n.id === 'string' && !!n.id && typeof n.text === 'string';
  function norm(n) {
    const o = { ...n, id: n.id, text: n.text, at: +n.at || 0 };
    if (!(typeof o.title === 'string' && o.title.trim())) delete o.title;
    if (!(Number.isFinite(o.created) && o.created > 0)) delete o.created;
    if (Array.isArray(o.itemIds) && o.itemIds.every((x) => typeof x === 'string')) o.itemIds = o.itemIds.slice(); else delete o.itemIds;
    if (Array.isArray(o.files) && o.files.length) o.files = normalize(o.files); else delete o.files;
    return o;
  }
  globalThis.DarhanioNoteFormat = Object.freeze({ okNote, norm, normalize, align, ls });
})();
