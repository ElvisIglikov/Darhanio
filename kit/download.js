// kit/download.js — одно скачивание для всех: файл, ссылка или список — в Загрузки; список — по одному или одним ZIP-архивом.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.t.
// Зовут: feat/viewer-8.js ×1, feat/html-panel.js ×1, feat/rec.js ×1, feat/files.js ×1, feat/video-feed.js ×1,
//   feat/select-3.js ×1, feat/mods-okno.js ×1.
// Отдаёт D.download: save.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Образец вызова:
//   await D.download.save(blob, { name: 'скрин-3.png' });                       // Blob или File
//   await D.download.save('https://claude.ai/…/files/<id>/contents', { name: 'отчёт.pdf' });
//   await D.download.save('file://~/…/a.png');                             // файл этого Мака — копией через фон
//   const r = await D.download.save([{ url, name: '01-a.png' }, { blob, name: '02-b.png' }],
//     { folder: 'Картинки чата', signal: ac.signal, onProgress: (done, total) => {} });   // по одному
//   const z = await D.download.save(list, { zip: true, name: 'Картинки чата' });   // одним архивом «Картинки чата.zip»
//   // имена по скачанному (selZip): names(ok) — внутри, name(ok) — архива; ok — [{ i, blob }], i — место в list
//   await D.download.save(list, { zip: true, names: (ok) => ok.map(({ i, blob }) => …), name: (ok) => '…' });
//   // → { ok, how: 'a' | 'bg' | 'zip', got: [имена], bad: [{ name, err }], ids: [номера загрузок Chrome], name, aborted }
//   // ok — всё скачалось; how 'bg' — через фон (chrome.downloads); err 'perm' — нет права «Загрузки» (file:///)
// Почему так:
//   - один путь вместо трёх (план распила Р2.7, п. 3.6): a[download] в feat/files.js, feat/html.js, feat/video.js,
//     feat/rec.js, feat/viewer-2.js; пакет по одному и ZIP в feat/select.js (selOne, selZip); копия с диска через фон —
//     fileDlLocal. Написан рядом по их образцу. Перешли feat/video-feed.js, feat/mods-okno.js, fileDlLocal в
//     feat/files.js, feat/viewer-8.js, заметки (ext/notes-*/notes-files.js), запасной путь сохранения HTML без окна
//     сохранения Chrome (hvSave, feat/html-panel.js), ролик записи без поля ввода (feat/rec.js) и ZIP выделения (selZip,
//     feat/select-3.js; имена внутри — o.names по скачанному, шаг 6б). selOne там же — ещё сам: у списка здесь
//     нет отмены, пока готовятся data: для фона (selOne до фона не доходит). fileDlGo (feat/files.js) — ссылкой:
//     копию claude.ai с именем здесь качаем через fetch в память, там байты идут мимо страницы. «Скачать» в ошибке ролика
//     (feat/video.js) — не перевод: видимая ссылка в разметке, её щёлкает человек.
//   - список по одному: есть право «Загрузки» — фоном (darhanio:dl-files) в Загрузки/<folder>/ без вопросов Chrome
//     нет — a[download] с шагом 200 мс: чаще Chrome теряет файлы и раз спрашивает «Скачать несколько файлов?».
//   - файл claude.ai с заданным именем качаем через fetch и blob: иначе заголовок Content-Disposition сервера перебивает
//     имя «01-…» у a[download] (как selOne).
//   - ZIP — без сжатия (lib/zipstore.js, DarhanioZip): картинки и так сжаты; загрузка по 4 разом, сбой одного файла не
//     роняет остальные — он в bad, архив собирается из скачанных (как selZip).
//   - плашку механизм не показывает: потребитель пишет своё («ZIP … — в Загрузках», «2 из 3 …») по результату.
// Камни:
//   - a[download] чужого сайта не качает, а уводит со страницы: адрес не с claude.ai (и не blob:, data:) берём fetch,
//     CORS не пустил — файл в bad, со страницы не уходим.
//   - blob: вкладки фону не виден: для фона переводим в data: (FileReader), как selDataUrl.
//   - адрес blob: живёт минуту (KEEP_MS): Chrome успевает начать загрузку; раньше отзывать нельзя — файл пропадёт.
//   - file:/// и фон: после автообновления старая копия теряет chrome.runtime — sendMessage бросает, это bad 'noext'.
//   - имена: «\ : * ? " < > |» → «_» (chrome.downloads отказывает), повторы — «имя (2)» (DarhanioZip.uniq). «/» —
//     папка (selOne `Darhanio/<группа>/<имя>`, selZip `<группа>/<имя>`): каждая часть пути чистится отдельно, «..» и
//     пустые части выкидываются — из Загрузок не выйти.
//   - фон (background.js, DL_URL) берёт только https://claude.ai/, data:, file:///: свой адрес — абсолютным, чужой —
//     data: (fetch без куки), не вышло — bad 'fetch'.
// Проверка: tools/test/kit/skachat/ (одно — Blob, ссылка, имя; несколько — по одному с шагом, фон с правом и без;
//   архивом — имена внутри, сбой одного; отмена).
(() => {
  const D = globalThis.Darhanio;
  const STEP_MS = 200; // шаг a[download] подряд (selOne)
  const KEEP_MS = 60000; // адрес blob: живёт минуту
  const PAR = 4; // загрузок разом для архива (selFetch)
  const SAME = /^(blob:|data:)/;
  const LOCAL = /^file:\/\/\//;
  const sleep = (ms, sig) => new Promise((ok) => {
    const t = setTimeout(ok, ms);
    sig?.addEventListener('abort', () => { clearTimeout(t); ok(); }, { once: true });
  });
  const BG_OK = /^(https:\/\/claude\.ai\/|data:|file:\/\/\/)/; // что берёт фон (background.js, DL_URL)
  function clean(s) {
    const name = String(s || '').replace(/[\\/:*?"<>|]+/g, '_').replace(/^[\s.]+|\s+$/g, '');
    if (name.length <= 180) return name;
    // Оставляем расширение, как при нумерации ZIP. На границе не режем пару UTF-16 пополам.
    const ext = name.match(/\.[^./]{1,8}$/)?.[0] || '';
    return name.slice(0, 180 - ext.length).replace(/[\uD800-\uDBFF]$/, '').trimEnd() + ext;
  }
  // Путь «папка/имя»: каждая часть — clean, «..» и пустые выкидываются.
  const cleanPath = (s) => String(s || '').split('/').map(clean).filter(Boolean).join('/');
  // Имя по адресу: последний кусок пути (/files/<id>/contents — без имени: пусто, решит браузер).
  function nameOf(u) {
    if (SAME.test(u)) return '';
    try {
      const p = new URL(u, location.href).pathname.split('/').filter(Boolean).pop() || '';
      return p === 'contents' ? '' : clean(decodeURIComponent(p));
    } catch (err) { return ''; }
  }
  const extOf = (type) => (((type || '').split('/')[1] || 'bin').split(/[;+]/)[0].replace('jpeg', 'jpg').replace('quicktime', 'mov'));
  // Что угодно → { url, blob, name — заданное (или имя File), auto — из адреса, для архива и фона }.
  function norm(x) {
    if (x instanceof Blob) return { url: '', blob: x, name: cleanPath(x.name), auto: '' };
    if (typeof x === 'string') return { url: x, blob: null, name: '', auto: nameOf(x) };
    if (x && typeof x === 'object') {
      const blob = x.blob instanceof Blob ? x.blob : null;
      const url = blob ? '' : String(x.url || x.href || x.data || '');
      return { url, blob, name: cleanPath(x.name) || (blob ? cleanPath(blob.name) : ''), auto: blob ? '' : nameOf(url) };
    }
    return { url: '', blob: null, name: '', auto: '' };
  }
  const sameOrigin = (u) => {
    try { return new URL(u, location.href).origin === location.origin; } catch (err) { return false; }
  };
  function click(href, name) {
    const a = document.createElement('a');
    a.href = href;
    a.download = name || '';
    a.click();
  }
  function clickBlob(blob, name) {
    const u = URL.createObjectURL(blob);
    click(u, name);
    setTimeout(() => URL.revokeObjectURL(u), KEEP_MS);
  }
  async function blobOf(it, sig) {
    if (it.blob) return it.blob;
    const r = await fetch(it.url, { credentials: sameOrigin(it.url) ? 'include' : 'omit', signal: sig }); // чужому куки не шлём
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.blob();
  }
  const errOf = (err) => (err?.name === 'AbortError' ? 'abort' : String(err?.message || err || 'error'));
  function dataUrl(it) {
    if (it.url.startsWith('data:')) return Promise.resolve(it.url);
    const b = it.blob ? Promise.resolve(it.blob) : blobOf(it);
    return b.then((x) => new Promise((ok) => {
      const fr = new FileReader();
      fr.onload = () => ok(fr.result);
      fr.onerror = () => ok(null);
      fr.readAsDataURL(x);
    })).catch(() => null);
  }
  // Фон: { granted, ids } или null — фона нет (старая копия после автообновления).
  async function bg(type, data) {
    try { return await chrome.runtime.sendMessage({ type, ...data }); } catch (err) { return null; }
  }
  // Один файл в Загрузки страницей (a[download]). Бросает — не вышло.
  async function one(it, sig) {
    if (it.blob) return clickBlob(it.blob, it.name || `file.${extOf(it.blob.type)}`);
    if (!it.url) throw new Error(D.t('нет адреса', 'no address'));
    // Свой адрес без заданного имени — сразу ссылкой: большой файл не держим в памяти, имя даст сервер.
    if (SAME.test(it.url) || (sameOrigin(it.url) && !it.name)) return click(it.url, it.name);
    const b = await blobOf(it, sig); // чужой сайт или своё имя — через fetch
    clickBlob(b, it.name || it.auto || `file.${extOf(b.type)}`);
  }
  async function local(it) {
    const r = await bg('darhanio:dl-files', { files: [{ url: it.url, filename: it.name || it.auto }] });
    if (!r) return { err: 'noext' };
    if (!r.granted) return { err: 'perm' };
    return r.ids?.[0] != null ? { id: r.ids[0] } : { err: 'chrome' };
  }
  async function zip(items, o, res) {
    const sig = o.signal;
    const got = new Array(items.length);
    let next = 0, done = 0;
    const work = async () => {
      while (next < items.length && !sig?.aborted) {
        const i = next++, it = items[i];
        try {
          if (!it.blob && !it.url) throw new Error(D.t('нет адреса', 'no address')); // fetch('') взял бы саму страницу
          got[i] = { it, i, blob: await blobOf(it, sig) };
        } catch (err) { got[i] = { it, err: errOf(err) }; }
        o.onProgress?.(++done, items.length);
      }
    };
    await Promise.all(Array.from({ length: Math.min(PAR, items.length) }, work));
    if (sig?.aborted) { res.aborted = true; return res; }
    const ok = got.filter((g) => g?.blob);
    for (const g of got) if (g?.err) res.bad.push({ name: g.it.name || g.it.auto, err: g.err });
    if (!ok.length) return res;
    // Имя в архиве: заданное, из адреса или «NN.png» по типу; o.names — своё по скачанному (selZip: тип файла, номер в
    // группе); повторы — «имя (2)».
    const fin = ok.map((g) => ({ i: g.i, blob: g.blob }));
    const names = globalThis.DarhanioZip.uniq(o.names ? o.names(fin).map(cleanPath) : ok.map((g, k) => g.it.name || g.it.auto || `${String(k + 1).padStart(2, '0')}.${extOf(g.blob.type)}`));
    const files = await Promise.all(ok.map(async (g, k) => ({ name: names[k], data: new Uint8Array(await g.blob.arrayBuffer()) })));
    if (sig?.aborted) { res.aborted = true; return res; } // Esc, пока читались байты, — архива нет (как selZip)
    res.name = `${clean(typeof o.name === 'function' ? o.name(fin) : o.name).replace(/\.zip$/i, '') || 'Darhanio'}.zip`;
    clickBlob(globalThis.DarhanioZip.make(files), res.name);
    res.got = names;
    return res;
  }
  async function list(items, o, res) {
    const sig = o.signal;
    // Повторы — «имя (2)»; без имени: Blob — «NN.png» по типу, ссылка — пусто (имя даст сервер).
    const raw = items.map((it, i) => it.name || (it.blob ? `${String(i + 1).padStart(2, '0')}.${extOf(it.blob.type)}` : ''));
    const uq = globalThis.DarhanioZip.uniq(raw.filter(Boolean));
    const names = raw.map((n) => (n ? uq.shift() : ''));
    const shown = (i) => names[i] || items[i].auto; // для фона, журнала и bad
    const folder = cleanPath(o.folder);
    // Право «Загрузки» есть — всё разом фоном, в свою папку.
    const perm = await bg('darhanio:dl-perm', {});
    if (perm?.granted && !sig?.aborted) {
      const files = [], miss = new Set();
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        // blob: фону не виден, чужой адрес фон не берёт — data:; свой — абсолютным (относительный фон не поймёт).
        let url = '';
        try { url = it.url && !it.blob ? new URL(it.url, location.href).href : ''; } catch (err) { url = ''; }
        if (!BG_OK.test(url)) url = (await dataUrl(url ? { ...it, url } : it)) || '';
        if (!url) miss.add(i);
        files.push({ url, filename: shown(i) && folder ? `${folder}/${shown(i)}` : shown(i) });
      }
      const r = await bg('darhanio:dl-files', { files });
      if (r?.granted) {
        res.how = 'bg';
        items.forEach((it, i) => {
          if (r.ids?.[i] != null) { res.got.push(shown(i)); res.ids.push(r.ids[i]); } else res.bad.push({ name: shown(i), err: miss.has(i) ? 'fetch' : 'chrome' });
        });
        o.onProgress?.(items.length, items.length);
        return res;
      }
    }
    for (let i = 0; i < items.length && !sig?.aborted; i++) {
      try { await one({ ...items[i], name: names[i] }, sig); res.got.push(shown(i)); } catch (err) {
        if (err?.name !== 'AbortError') res.bad.push({ name: shown(i), err: errOf(err) });
      }
      o.onProgress?.(i + 1, items.length);
      if (i < items.length - 1) await sleep(STEP_MS, sig);
    }
    if (sig?.aborted) res.aborted = true;
    return res;
  }
  async function save(what, o = {}) {
    const arr = Array.isArray(what);
    const items = (arr ? what : [what]).map(norm);
    if (!arr && o.name) items[0].name = cleanPath(o.name);
    const res = { ok: false, how: o.zip ? 'zip' : 'a', got: [], bad: [], ids: [], name: '', aborted: false };
    if (!items.length) return res;
    try {
      if (o.zip) await zip(items, o, res);
      else if (arr) await list(items, o, res);
      else if (LOCAL.test(items[0].url)) {
        res.how = 'bg';
        const r = await local(items[0]);
        const nm = items[0].name || items[0].auto;
        if (r.err) res.bad.push({ name: nm, err: r.err }); else { res.got.push(nm); res.ids.push(r.id); }
      } else {
        await one(items[0], o.signal);
        res.got.push(items[0].name || items[0].auto);
      }
    } catch (err) {
      if (err?.name === 'AbortError') res.aborted = true;
      else res.bad.push({ name: items[0]?.name || items[0]?.auto || '', err: errOf(err) });
    }
    res.ok = !res.aborted && !res.bad.length && res.got.length > 0;
    return res;
  }
  D.download = { save };
})();
