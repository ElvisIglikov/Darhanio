// ext/notes-files.js — снимки и файлы в пунктах заметки.
// Опоры: DarhanioExt, D.early и D.viewer из feat/nav-notes.js, bg/notes-files.js.
// Зовут: ext/notes.js, модуль загружается перед ним (feat/ext-api.js).
// Отдаёт: DarhanioNoteFiles — normalize, align, bind.
// Почему так: плитка поля .eo-ovf-tile (css/65-files.css), контракт MessageAttachmentsImage и штатное
//   меню вложения (feat/viewer-8.js). Снимок не помещаем в .epitaxy-attachment-row — туда смотрят
//   отправка чата и синхронизация черновиков. Общая галерея с рисованием — startChatSession.
// Камни: paste/drop обрабатываем до очереди поля. В заметку идут метаданные только после записи всех
//   частей в базу, во время смены заметки и изменения текста не теряем адрес пункта.
// Проверка: node tools/test/unit/run.js zametki, tools/test/zones/rasshireniya/zametki.js.
// Образец вызова: DarhanioNoteFiles.bind({ root, main, ta, lv, signal, ... })
(() => {
  const X = globalThis.DarhanioExt;
  const CHUNK = 768 * 1024, DRAG = 'application/x-darhanio-note-file';
  const image = (f) => /^image\/(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.type);
  const kind = (f) => f.type || ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
    gif: 'image/gif', avif: 'image/avif', bmp: 'image/bmp' }[f.name?.split('.').pop().toLowerCase()] || 'application/octet-stream');
  function normalize(files) {
    const ids = new Set(), clean = [];
    for (const f of files) {
      if (!f || typeof f.id !== 'string' || !/^[a-f0-9-]{36}$/.test(f.id) || ids.has(f.id)
        || !Number.isSafeInteger(f.size) || f.size < 0 || typeof f.name !== 'string' || typeof f.type !== 'string') continue;
      ids.add(f.id);
      clean.push({ id: f.id, name: f.name, type: f.type, size: f.size, item: typeof f.item === 'string' ? f.item : '' });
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
  const encoded = (blob) => new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1));
    r.onerror = r.onabort = () => no(r.error);
    r.readAsDataURL(blob);
  });
  async function part(op, id, part, data) {
    const r = await chrome.runtime.sendMessage({ type: 'darhanio:notes-file-part', op, id, part, data });
    if (!r?.ok) throw new Error('note attachment');
    return r.data;
  }
  async function store(file, item) {
    const id = crypto.randomUUID();
    let i = 0;
    try {
      for (; i === 0 || i * CHUNK < file.size; i++) {
        const data = await encoded(file.slice(i * CHUNK, (i + 1) * CHUNK));
        await part('put', id, i, data);
      }
    } catch (error) {
      // При нехватке места освободить уже записанные части, не ждать следующего запуска.
      if (i) await part('discard', id, 0).catch(() => {});
      throw error;
    }
    return { id, item, type: kind(file), size: file.size, name: file.name || X.t('Снимок', 'Screenshot') };
  }
  async function load(f) {
    const parts = [];
    for (let i = 0; i === 0 || i * CHUNK < f.size; i++) {
      const bytes = Uint8Array.from(atob(await part('get', f.id, i)), (c) => c.charCodeAt(0));
      if (bytes.length !== Math.min(f.size - i * CHUNK, CHUNK)) throw new Error('incomplete note attachment');
      parts.push(bytes);
    }
    return new File(parts, f.name, { type: f.type });
  }

  const writeError = () => X.toast(X.t('Не удалось сохранить вложение. Проверьте свободное место.', 'Could not save the attachment. Check available space.'), 3500);
  const missing = () => X.t('Вложение недоступно', 'Attachment unavailable');
  const button = (cls, text, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.setAttribute('aria-label', text);
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
    return b;
  };
  // r29: «Открыть» у файла — во вкладке, если Chrome покажет его сам и без скриптов страницы: PDF, звук, видео,
  // картинка; текст и код (в том числе HTML и SVG) — как text/plain. Остальное Chrome не показывает — скачать.
  const KEEP_MS = 60000; // адрес blob: живёт минуту (как kit/download.js)
  const TEXT = /\.(txt|md|markdown|csv|tsv|log|json|jsonl|xml|ya?ml|toml|ini|conf|js|mjs|cjs|ts|tsx|jsx|css|scss|py|rb|go|rs|java|kt|swift|c|h|cpp|hpp|cs|php|sh|zsh|sql|html?|svg)$/i;
  const viewType = (f) => (TEXT.test(f.name) ? 'text/plain;charset=utf-8'
    : /^(application\/pdf|audio\/|video\/|image\/)/.test(kind(f)) && !/svg/i.test(kind(f)) ? kind(f) : '');
  async function openFile(f) {
    const type = viewType(f);
    if (!type) return download(f);
    // Вкладку открываем сразу, в нажатии: после чтения из базы Chrome счёл бы её всплывающим окном.
    const w = window.open('', '_blank');
    try {
      const url = URL.createObjectURL(new Blob([await load(f)], { type }));
      if (w) { w.opener = null; w.location.href = url; } else download(f);
      setTimeout(() => URL.revokeObjectURL(url), KEEP_MS);
    } catch { w?.close(); X.toast(missing(), 2400); }
  }
  async function download(f) {
    try {
      const link = document.createElement('a');
      link.download = f.name;
      link.href = URL.createObjectURL(await load(f));
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), KEEP_MS);
    } catch { X.toast(missing(), 2400); }
  }
  function bind({ root, main, ta, lv, signal, viewer, early, editor, current, inEditor, reserve, change }) {
    const deck = document.createElement('div');
    deck.className = 'eo-notes-deck';
    deck.hidden = true;
    main.after(deck);
    const tiles = new Map();
    let drag = null, over = null, fileMenu = null;
    const on = (el, event, fn) => el.addEventListener(event, fn, { signal });
    const list = () => [...root.querySelectorAll('.eo-notes-strip, .eo-notes-deck')];
    const rowAt = (e) => e.target.closest?.('.eo-notes-ci');
    const fileAt = (e) => e.target.closest?.(editor?.sel?.noteFileTile || '.eo-ovf-tile')?.dataset.noteFile;
    const strip = (r) => {
      if (!r) return deck;
      let s = r.querySelector('.eo-notes-strip');
      if (!s) {
        s = document.createElement('div');
        s.className = 'eo-notes-strip';
        // Каретка и сериализация списка используют lastChild — это всегда текст.
        r.insertBefore(s, r.lastChild);
      }
      return s;
    };
    const remove = async (f) => {
      const note = current();
      const ok = await change(note, (all) => all.filter((v) => v.id !== f.id));
      if (!ok) writeError();
    };
    function open(f) {
      const t = tiles.get(f.id);
      if (!t) return;
      if (!image(f)) { openFile(f); return; }
      if (!t.url || !viewer?.startChatSession) { X.toast(missing(), 2200); return; }
      // Порядок из DOM: при переносе между пунктами меняется и лента общего просмотрщика.
      const feeds = (lv.on ? lv.visible() : [deck]).flatMap((s) => [...s.querySelectorAll('.eo-notes-shot')]);
      const idx = feeds.indexOf(t.img);
      if (idx < 0) return;
      const note = current();
      const originals = new Map([...tiles].map(([id, entry]) => [id, entry.f]));
      viewer.startChatSession({ srcs: feeds.map((img) => img.src), feeds, nums: feeds.map(() => ''), idx, from: t.img });
      globalThis.DarhanioNoteDraw({ viewer, early, editor, signal, save: (id, blob) => replaceImage(note, originals.get(id), blob) });
    }
    async function replaceImage(note, old, blob) {
      if (!old || !blob?.size) throw new Error('missing image');
      const file = new File([blob], old.name.replace(/\.[^.]+$/, '') + '.png', { type: 'image/png' });
      // Сначала байты под новым id, потом ссылка. Исходный файл освобождает фон после последней ссылки.
      const f = await store(file, old.item);
      ready.set(f.id, file);
      try {
        const ok = await change(note, (all) => {
          const i = all.findIndex((x) => x.id === old.id);
          if (i < 0) return null;
          all[i] = { ...f, item: all[i].item };
          return all;
        });
        if (!ok) throw new Error('image was not saved');
      } catch (error) {
        await part('discard', f.id, 0).catch(() => {});
        throw error;
      } finally { ready.delete(f.id); }
    }
    function label(t, unavailable) {
      const el = document.createElement('span');
      el.className = 'eo-ovf-name';
      el.textContent = unavailable ? missing() : (fExt(t.f) || X.t('Файл', 'File')).toUpperCase();
      const name = document.createElement('span');
      name.textContent = t.f.name;
      el.append(name);
      t.link.replaceChildren(el);
    }
    const fExt = (f) => /\.([a-z0-9]{1,8})$/i.exec(f.name)?.[1];
    async function preview(t, file) {
      const { f, tile, link } = t;
      try {
        const bytes = file || await load(f);
        if (tiles.get(f.id) !== t || signal.aborted) return;
        const img = t.img = document.createElement('img');
        img.className = 'eo-notes-shot';
        img.alt = f.name;
        img.draggable = false;
        img.addEventListener('load', () => {
          if (!img.naturalHeight) return;
          tile.style.setProperty('--eo-ar', String(img.naturalWidth / img.naturalHeight));
        }, { once: true });
        img.addEventListener('error', () => {
          img.remove();
          tile.removeAttribute('data-cds-attachment');
          tile.removeAttribute('data-cds');
          label(t, true);
          if (t.url) URL.revokeObjectURL(t.url);
          t.url = '';
        }, { once: true });
        img.src = t.url = URL.createObjectURL(bytes);
        tile.dataset.cds = 'MessageAttachmentsImage';
        tile.dataset.cdsAttachment = '';
        // Как у вложения поля: viewer-8 читает src у img и открывает CardLink, если плитка вне поля.
        link.dataset.cds = 'CardLink';
        tile.prepend(img);
      } catch { if (tiles.get(f.id) === t) label(t, true); }
    }
    function make(f, file) {
      const tile = document.createElement('div');
      tile.className = 'eo-ovf-tile';
      tile.dataset.noteFile = f.id;
      tile.draggable = true;
      tile.title = f.name;
      const link = button('eo-notes-file-link', f.name, () => open(f));
      const del = button('eo-ovf-x', X.t('Удалить ', 'Remove ') + f.name, () => remove(f));
      del.dataset.cdsAttachmentRemove = '';
      del.textContent = '✕';
      tile.append(link, del);
      const t = { tile, link, f, url: '' };
      tiles.set(f.id, t);
      if (image(f)) preview(t, file); else label(t, false);
      return t;
    }
    const release = (id, t) => {
      tiles.delete(id);
      if (t.url) URL.revokeObjectURL(t.url);
      t.tile.remove();
    };
    function draw(files) {
      for (const [id, t] of tiles) if (!files.some((f) => f.id === id)) release(id, t);
      const rows = lv.on ? lv.rows() : [];
      const next = new Map();
      for (const f of files) {
        const s = strip(rows.find((r) => r.dataset.item === f.item) || rows[0]);
        const { tile } = tiles.get(f.id) || make(f, ready.get(f.id));
        const prev = next.get(s);
        if (prev ? tile.previousElementSibling !== prev : s.firstElementChild !== tile) {
          if (prev) prev.after(tile); else s.prepend(tile);
        }
        next.set(s, tile);
      }
      for (const s of list()) if (s !== deck && !s.childElementCount) s.remove();
      deck.hidden = !deck.childElementCount;
    }

    const ready = new Map();
    /* r29 (как поле, feat/shot-dubl.js): тот же снимок в заметку второй раз не кладём — по содержимому (SHA-256
       байтов), не по имени: у снимков из буфера имя одно. Сверяем со снимками этой заметки и с пачкой; дубль — плашка
       «уже в заметке» над оригиналом, он на миг обведён. Хеш считаем только при совпадении размера. */
    const sha = async (blob) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))]
      .map((x) => x.toString(16).padStart(2, '0')).join('');
    const tileHash = (t) => (t.hash ??= (t.url ? fetch(t.url).then((r) => r.blob()) : load(t.f)).then(sha).catch(() => ''));
    async function unique(files) {
      const out = [], mine = [];
      let first = null;
      for (const file of files) {
        if (!image(file)) { out.push(file); continue; }
        const same = [...tiles.values()].filter((t) => image(t.f) && t.f.size === file.size);
        const twins = mine.filter((m) => m.file.size === file.size);
        if (!same.length && !twins.length) { out.push(file); mine.push({ file, hash: null }); continue; }
        const h = await sha(file).catch(() => '');
        let hit = null;
        for (const t of same) if (h && await tileHash(t) === h) { hit = t; break; }
        for (const m of twins) m.hash ??= await sha(m.file).catch(() => '');
        if (hit || (h && twins.some((m) => m.hash === h))) { first ||= hit || true; continue; }
        out.push(file);
        mine.push({ file, hash: h });
      }
      if (first) say(first === true ? null : first);
      return out;
    }
    function say(t) {
      const near = t?.tile || main;
      const n = X.toast(X.t('Этот снимок уже в заметке', 'Already in this note'), 2000);
      if (!n?.classList || !near.isConnected) return;
      t?.tile.scrollIntoView({ block: 'nearest' });
      const r = near.getBoundingClientRect(), box = root.getBoundingClientRect(), M = 8;
      n.classList.add('eo-toast-near');
      n.getAnimations().forEach((a) => a.cancel()); // появление toast() — снизу по центру, здесь своё
      const w = n.offsetWidth, h = n.offsetHeight;
      const x = Math.max(Math.max(M, box.left), Math.min(r.left + r.width / 2 - w / 2, Math.min(innerWidth - M, box.right) - w));
      const y = r.top - M - h >= M ? r.top - M - h : Math.min(r.bottom + M, innerHeight - M - h);
      n.style.left = `${Math.round(x)}px`;
      n.style.top = `${Math.round(y)}px`;
      n.animate([{ opacity: 0, translate: '0 4px' }, { opacity: 1, translate: '0 0' }], { duration: 160, easing: 'ease-out' });
      const ring = { outline: '2px solid var(--eo-media-ink)', outlineOffset: '-2px' };
      (t?.img || t?.tile)?.animate([ring, { ...ring, offset: 0.7 }, { outline: '2px solid transparent', outlineOffset: '-2px' }], { duration: 1600, easing: 'ease-out' });
    }
    async function attach(files, row) {
      if (!files.length || signal.aborted || !inEditor()) return;
      // Место в заметке — сразу, до сверки: уход с карточки сразу после вставки не теряет снимок.
      const task = reserve(row);
      try {
        for (const file of await unique(files)) {
          const f = await store(file, task.item);
          ready.set(f.id, file);
          try {
            const ok = await change(task.id, (all, n) => {
              if (n.itemIds?.length && !n.itemIds.includes(f.item)) f.item = n.itemIds[0];
              return [...all, f];
            });
            if (!ok) { writeError(); break; }
          } finally { ready.delete(f.id); }
        }
      } catch { writeError(); }
      finally { task.finish(); }
    }
    function addItem(row) {
      return { label: X.t('Прикрепить файл…', 'Attach file…'), icon: 'folder', fn: () => {
        const note = current();
        const input = document.createElement('input');
        input.type = 'file';
        input.multiple = true;
        input.onchange = () => { if (note === current()) attach([...input.files], row); };
        input.click();
      } };
    }
    function context(e) {
      const id = fileAt(e);
      const t = tiles.get(id);
      if (!t) return false;
      // У загруженного снимка событие уже забрал обработчик att-tile в viewer-8.
      e.preventDefault();
      e.stopPropagation();
      const f = t.f;
      // Как меню вложения поля (feat/viewer-8.js): шапка — имя, Открыть, Скачать, черта, Удалить.
      fileMenu = X.menu(e.clientX, e.clientY, [
        { head: f.name },
        { label: X.t('Открыть', 'Open'), icon: 'open', fn: () => openFile(f) },
        { label: X.t('Скачать', 'Download'), icon: 'download', fn: () => download(f) },
        { sep: true },
        { label: X.t('Удалить', 'Delete'), icon: 'trash', fn: () => remove(f) },
      ], t.tile);
      return true;
    }

    // Файлы важнее text/plain: буфер Finder может содержать и файл, и путь к нему.
    function filesOf(dt) {
      const files = [...(dt?.files || [])];
      return files.length ? files : [...(dt?.items || [])].filter((i) => i.kind === 'file').map((i) => i.getAsFile()).filter(Boolean);
    }
    const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
    const target = (e) => inEditor() && main.contains(e.target);
    function highlight(row) {
      if (over === row) return;
      over?.removeAttribute('data-notes-drop');
      over = row;
      over?.setAttribute('data-notes-drop', '');
    }
    function dragging(e) {
      if (!target(e) || !(drag || [...(e.dataTransfer?.types || [])].includes('Files'))) return;
      stop(e);
      const row = rowAt(e) || (lv.on ? lv.visible().at(-1) || main : ta);
      highlight(row);
      e.dataTransfer.dropEffect = drag ? 'move' : 'copy';
    }
    function drop(e) {
      highlight(null);
      if (!target(e)) return;
      const row = rowAt(e) || (lv.on ? lv.visible().at(-1) : null);
      if (drag && e.dataTransfer?.getData(DRAG) === drag.id) {
        stop(e);
        const { id, note } = drag;
        drag = null;
        if (current() !== note || !row) return;
        const item = row.dataset.item;
        change(note, (all) => all.map((f) => f.id === id ? { ...f, item } : f)).then((ok) => { if (!ok) writeError(); });
        return;
      }
      const files = filesOf(e.dataTransfer);
      if (!files.length) return;
      stop(e);
      attach(files, row);
    }
    // Приоритет перед ovfTake (1003) нужен даже для большого файла и при полном поле чата.
    if (early) early('drop', drop, 1002, { signal });
    else root.addEventListener('drop', drop, { signal, capture: true });
    on(root, 'dragstart', (e) => {
      const id = fileAt(e);
      if (!id || !e.dataTransfer) return;
      drag = { note: current(), id };
      e.dataTransfer.setData(DRAG, id);
      e.dataTransfer.effectAllowed = 'move';
      e.stopPropagation();
    });
    on(root, 'dragover', dragging);
    on(root, 'dragenter', dragging);
    on(root, 'dragleave', (e) => { if (!over?.contains(e.relatedTarget)) highlight(null); });
    on(root, 'dragend', () => { drag = null; highlight(null); });
    signal.addEventListener('abort', () => {
      fileMenu?.remove();
      for (const [id, t] of tiles) release(id, t);
    }, { once: true });
    return { draw, context, addItem, attach, filesOf };
  }
  globalThis.DarhanioNoteFiles = { normalize, align, bind };
})();
