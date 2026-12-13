// feat/select-3.js — выделение файлов: сохранение выбранного (ZIP, по одной, копировать, «Поделиться») и журнал скачанного.
// Пила (tools/pila) из content.js: «63. Выделение файлов и пакетное сохране…». Часть 3 из 3 (распил-2, 10.12): выбор —
// feat/select.js, вид — feat/select-2.js выше по манифесту.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/65-files.css.
// Опоры: D.el, D.html, D.menu, D.ru, D.signal, D.t,
//   feat/select.js (D.select.sel, D.select.selClean, D.select.selNum +3),
//   feat/select-2.js (D.select.selPlace, D.select.selLayer), core/store.js (D.store.set, D.store.get),
//   kit/toast.js (D.ui.toast), feat/files.js (D.files.fileDlGo), feat/uizoom.js (D.uizoom.uz).
// Зовут: feat/select-2.js ×4, feat/viewer-7.js ×2, feat/viewer-2.js ×1, feat/viewer-8.js ×1, feat/html-menu.js ×1,
//   feat/select.js ×1.
// Отдаёт D.select: selZip, selOne, selShare, selCopy, selLogBtn.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от выбора и вида (распил-2): «ZIP не тот», «не скачалось», «Поделиться не открылось», «журнал
//     пустой», «не та папка» ищутся тут. Имена и папку берёт у feat/select.js (D.select.selFileName, selFolder, selNum,
//     selClean, selFiles), ход загрузки рисует feat/select-2.js (D.select.selPlace). selZip и selOne зовёт и
//     просмотрщик закладок (feat/viewer-2.js).
//   - журнал (~100 строк) — с сохранением: пишут его только эти действия, а «Повторить» в нём зовёт их же.
//   - «Поделиться» — окно расширения share.html: меню Chrome берёт до 10 файлов и просит нажатие на каждую пачку, а
//     нажатие на странице живёт 5 с. У каждого окна свой снимок (selSnaps), в журнал — когда окно правда поделилось.
//   - по одной: есть право «Загрузки» — в Загрузки/Darhanio/<группа>/ через фон; нет — a[download] с шагом 200 мс.
//   - имя -3: дописывать зону D.select может только часть <файл>-N.js (tools/check/imena.js, п. 1).
//   - файл — сразу за feat/select-2.js; общая уборка по abort — последней, как до распила.
// Камни:
//   - blob: вкладки фону и окну share.html не виден — отдаём data: (selDataUrl).
//   - файл claude.ai качаем fetch, а не a[download]: Content-Disposition перебил бы имя «01-…».
//   - стили меню журнала (.eo-dl-log, .eo-dl-row) — css/65-files.css, раздел 63 (генератор пишет их только у
//     feat/select.js).
// Проверка: tools/test/zones/fajly/ (gruppy.js — «Скачать все»); подробно — docs/resheniya/fajly.md.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.html, D.menu, D.signal, feat/select.js (D.select.sel, D.select.selClean, D.select.selNum +3),
//   feat/select-2.js (D.select.selPlace, D.select.selLayer), kit/toast.js (D.ui.toast),
//   feat/files.js (D.files.fileDlGo), feat/uizoom.js (D.uizoom.uz).
// Зовут: feat/select-2.js ×3, feat/viewer-2.js ×1.
// Отдаёт D.select: selZip, selOne, selShare, selCopy, selLogBtn.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  const sel = D.select.sel; // общее состояние выбора — feat/select.js

  const SEL_LOG_KEY = 'darhanio.dl'; // журнал скачанного — chrome.storage.local
  const selSnaps = new Map(); // номер окна «Поделиться» → { items, folder }
  let selLog = [], selLogLoad = null, selLogRetry = false;
  // Загрузка: по 4 разом; сбой одного файла не роняет остальные; × и Esc — отмена.
  async function selFetch(list, ac, g) {
    const res = new Array(list.length);
    let next = 0;
    sel.busy = { ac, done: 0, total: list.length, g: g || null };
    D.select.selPlace();
    const work = async () => {
      while (next < list.length && !ac.signal.aborted) {
        const i = next++, it = list[i];
        try {
          const r = await fetch(it.href || it.data, { credentials: 'same-origin', signal: ac.signal });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          res[i] = { it, blob: await r.blob() };
        } catch (err) { res[i] = { it, err: err?.name === 'AbortError' ? 'abort' : String(err?.message || err) }; }
        if (sel.busy?.ac === ac) { sel.busy.done++; D.select.selPlace(); }
      }
    };
    await Promise.all([work(), work(), work(), work()]);
    return res;
  }
  async function selZip(list, g) {
    if (sel.busy || !list.length) return;
    const ac = new AbortController();
    try {
      const res = await selFetch(list, ac, g);
      if (ac.signal.aborted) { if (!signal.aborted) D.ui.toast(D.t('Скачивание отменено', 'Download canceled')); return; }
      const ok = res.filter((r) => r?.blob);
      const bad = res.filter((r) => r?.err);
      if (!ok.length) { D.ui.toast(D.t(`Не вышло скачать: ${bad[0]?.err || 'нет файлов'}`, `Couldn’t download: ${bad[0]?.err || 'no files'}`), 4000); return; }
      const multi = new Set(ok.map((r) => r.it.group)).size > 1;
      const nIn = new Map(); // номер внутри группы (папки архива)
      const files = await Promise.all(ok.map(async (r) => {
        const k = nIn.get(r.it.group) || 0;
        nIn.set(r.it.group, k + 1);
        return {
          name: (multi ? D.t(`${D.select.selClean(r.it.gname, 40) || 'Группа'}/`, `${D.select.selClean(r.it.gname, 40) || 'Group'}/`) : '') + D.select.selNum(k, D.select.selFileName(r.it, r.blob.type)),
          data: new Uint8Array(await r.blob.arrayBuffer()),
        };
      }));
      // Esc мог прийти и после fetch, пока читаются байты для архива.
      if (ac.signal.aborted) { if (!signal.aborted) D.ui.toast(D.t('Скачивание отменено', 'Download canceled')); return; }
      const zip = globalThis.DarhanioZip.make(files);
      const name = `${D.select.selFolder(ok.map((r) => r.it))}.zip`;
      const u = URL.createObjectURL(zip);
      D.files.fileDlGo(u, name);
      setTimeout(() => URL.revokeObjectURL(u), 60000);
      selLogAdd('zip', ok.map((r) => r.it), name);
      D.ui.toast(bad.length ? D.t(`ZIP «${name}»: ${ok.length} из ${list.length}. Не скачались: ${bad.map((r) => r.it.name).join(', ')}`, `ZIP “${name}”: ${ok.length} of ${list.length}. Not downloaded: ${bad.map((r) => r.it.name).join(', ')}`) : D.t(`ZIP «${name}» — ${D.select.selFiles(ok.length, true)}, в Загрузках`, `ZIP “${name}” — ${D.select.selFiles(ok.length, false)}, in Downloads`), bad.length ? 7000 : 3000);
    } finally { if (sel.busy?.ac === ac) sel.busy = null; D.select.selPlace(); }
  }
  // По одной: есть право «Загрузки» — в папку Загрузки/Darhanio/<группа>/ без вопросов Chrome; нет — a[download] с шагом
  // 200 мс (Chrome раз спросит «Скачать несколько файлов?»; чаще — теряет файлы).
  async function selOne(list) {
    if (sel.busy || !list.length) return;
    const ac = new AbortController();
    sel.busy = { ac, done: 0, total: list.length, g: null }; // сразу: второе нажатие, пока спрашиваем право, — не второй проход
    D.select.selPlace();
    const folder = D.select.selFolder(list);
    const names = globalThis.DarhanioZip.uniq(list.map((it, i) => D.select.selNum(i, D.select.selFileName(it))));
    const got = [], bad = [];
    try {
      let perm = null;
      try { perm = await chrome.runtime.sendMessage({ type: 'darhanio:dl-perm' }); } catch {}
      if (perm?.granted && !ac.signal.aborted) {
        // blob: вкладки фону не виден — отдаём data:.
        const files = [];
        for (let i = 0; i < list.length; i++) {
          let url = list[i].href || list[i].data || '';
          if (url.startsWith('blob:')) url = (await selDataUrl(url, ac.signal)) || '';
          if (ac.signal.aborted) { if (!signal.aborted) D.ui.toast(D.t('Скачивание отменено', 'Download canceled')); return; }
          files.push({ url, filename: `Darhanio/${folder}/${names[i]}` });
        }
        let r = null;
        try { r = await chrome.runtime.sendMessage({ type: 'darhanio:dl-files', files }); } catch {}
        if (r?.granted) {
          const ids = [];
          list.forEach((it, i) => { if (r.ids?.[i] != null) { got.push(it); ids.push(r.ids[i]); } else bad.push(it.name); });
          if (got.length) selLogAdd('one', got, folder, ids);
          D.ui.toast(bad.length ? D.t(`${got.length} из ${list.length} — в Загрузки/Darhanio/${folder}. Не скачались: ${bad.join(', ')}`, `${got.length} of ${list.length} — in Downloads/Darhanio/${folder}. Not downloaded: ${bad.join(', ')}`)
            : D.t(`${D.select.selFiles(got.length, true)} — в Загрузки/Darhanio/${folder}`, `${D.select.selFiles(got.length, false)} — in Downloads/Darhanio/${folder}`), bad.length ? 7000 : 3000);
          return;
        }
      }
      for (let i = 0; i < list.length && !ac.signal.aborted; i++) {
        // Файл claude.ai — через fetch: его заголовок Content-Disposition перебил бы имя «01-…» у a[download].
        const it = list[i];
        try {
          let u = it.data;
          if (it.href) {
            const r = await fetch(it.href, { credentials: 'same-origin', signal: ac.signal });
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            u = URL.createObjectURL(await r.blob());
            setTimeout(() => URL.revokeObjectURL(u), 60000);
          }
          D.files.fileDlGo(u, names[i]);
          got.push(it);
        } catch (err) { if (err?.name !== 'AbortError') bad.push(it.name); }
        sel.busy.done = i + 1;
        D.select.selPlace();
        await new Promise((r) => setTimeout(r, 200));
      }
      if (got.length) selLogAdd('one', got, folder);
      D.ui.toast(ac.signal.aborted ? D.t(`Остановлено: ${got.length} из ${list.length}`, `Stopped: ${got.length} of ${list.length}`)
        : bad.length ? D.t(`${got.length} из ${list.length} — в Загрузках. Не скачались: ${bad.join(', ')}`, `${got.length} of ${list.length} — in Downloads. Not downloaded: ${bad.join(', ')}`)
        : D.t(`${D.select.selFiles(got.length, true)} — в Загрузках. В свою папку и без вопросов Chrome: «Поделиться» → «В папку Darhanio»`, `${D.select.selFiles(got.length, false)} — in Downloads. To save to a folder without Chrome prompts: Share → “To Darhanio folder”`), bad.length ? 7000 : 4500);
    } finally { if (sel.busy?.ac === ac) sel.busy = null; D.select.selPlace(); }
  }
  // blob:/data: вкладки → data: (окну «Поделиться» и фону свои blob: вкладки не видны).
  function selDataUrl(u, sig) {
    if (typeof u === 'string' && u.startsWith('data:')) return Promise.resolve(u);
    // Из просмотрщика уже пришёл Blob. Адрес blob: для него удерживал бы файл и после вытеснения снимка.
    const blob = typeof u === 'string' ? fetch(u, { signal: sig }).then((r) => r.blob()) : Promise.resolve(u);
    return blob.then((b) => new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => ok(null); fr.readAsDataURL(b); })).catch(() => null);
  }
  // Копировать (один файл): в буфер — PNG; другой формат картинки перекладываем в PNG.
  function selCopy(it) {
    if (!it) return;
    const png = (async () => {
      const r = await fetch(it.href || it.data, { credentials: 'same-origin' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const b = await r.blob();
      if (b.type === 'image/png') return b;
      if (!/^image\//.test(b.type)) throw new Error(D.t('не картинка', 'not an image'));
      const bm = await createImageBitmap(b);
      const c = new OffscreenCanvas(bm.width, bm.height);
      c.getContext('2d').drawImage(bm, 0, 0);
      return c.convertToBlob({ type: 'image/png' });
    })();
    navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]).then(
      () => { D.ui.toast(D.t(`Скопировано: «${it.name || 'картинка'}»`, `Copied: “${it.name || 'image'}”`)); selLogAdd('copy', [it], it.name || ''); },
      (err) => D.ui.toast(D.t(`Не вышло скопировать: ${err?.message || err}`, `Couldn’t copy: ${err?.message || err}`), 3500),
    );
  }
  // Поделиться: окно расширения (share.html) само качает файлы с адресом и просит у этой вкладки вложения без адреса.
  // У каждого окна — свой снимок (по номеру): второе «Поделиться» не подменяет файлы первого окна. В журнал — когда окно
  // правда поделилось или сохранило (darhanio:sel-logged), не при открытии.
  async function selShare(list) {
    if (!list.length || signal.aborted) return;
    const id = crypto.randomUUID();
    selSnaps.set(id, { url: location.pathname, items: list.map((it) => ({ href: it.href || '', data: it.data || '', name: D.select.selFileName(it), group: it.group, gname: it.gname || '' })), folder: D.select.selFolder(list) });
    while (selSnaps.size > 5) selSnaps.delete(selSnaps.keys().next().value);
    const light = html.getAttribute('data-eo-theme') === 'light' || (!html.hasAttribute('data-eo-theme') && html.getAttribute('data-mode') === 'light');
    let r = null;
    try { r = await chrome.runtime.sendMessage({ type: 'darhanio:share-open', snap: id, theme: light ? 'light' : 'dark', lang: (D.ru() ? 'ru' : 'en') }); } catch {}
    if (!r?.ok) {
      selSnaps.delete(id);
      if (!signal.aborted) D.ui.toast(D.t('Не открылось окно «Поделиться» — обновите страницу', 'Share sheet didn’t open — reload the page'), 3500);
    }
  }
  try {
    const onSnap = (m, sender, reply) => {
      if (signal.aborted || sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL('share.html?'))) return;
      const snap = selSnaps.get(m?.snap);
      if (m?.type === 'darhanio:sel-snap') {
        reply(snap ? { folder: snap.folder, items: snap.items.map(({ data, ...x }, i) => ({ ...x, i, local: !x.href && !!data })) } : null);
        return;
      }
      if (m?.type === 'darhanio:sel-data') {
        const d = snap?.items[m.i]?.data;
        if (!d) { reply(null); return; }
        selDataUrl(d).then(reply);
        return true;
      }
      if (m?.type === 'darhanio:sel-logged' && snap && SEL_HOW[m.how]) {
        const items = m.how === 'share' && Array.isArray(m.indices)
          ? m.indices.filter(Number.isInteger).map((i) => snap.items[i]).filter(Boolean) : snap.items;
        if (items.length) selLogAdd(m.how, items, snap.folder, Array.isArray(m.ids) ? m.ids.filter(Number.isInteger) : null, snap.url);
      }
    };
    chrome.runtime.onMessage.addListener(onSnap);
    signal.addEventListener('abort', () => {
      selSnaps.clear();
      if (chrome.runtime?.id) chrome.runtime.onMessage.removeListener(onSnap);
    });
  } catch {}

  // Журнал скачанного (менеджер): 100 последних — ZIP, по одной, поделиться, копировать.
  async function selLogAdd(how, list, title, ids, url = location.pathname) {
    const e = {
      t: Date.now(), how, title: title || '', group: list[0]?.gname || '', url,
      names: list.slice(0, 200).map((it) => D.select.selFileName(it)), hrefs: list.slice(0, 200).map((it) => it.href || ''), ids: ids?.length ? ids : null,
    };
    if (selLogLoad) await selLogLoad; // иначе первое скачивание может затереть ещё не прочитанный журнал
    if (selLogRetry && !signal.aborted) {
      if (!selLogLoad) selLogRead();
      await selLogLoad;
    }
    if (signal.aborted) return;
    selLog = [e, ...selLog].slice(0, 100);
    selLogSave();
  }
  function selLogSave() {
    if (!selLogRetry && chrome.runtime?.id && chrome.storage?.local) D.store.set(SEL_LOG_KEY, selLog);
    selLogBtn();
  }
  function selLogAccept(v) {
    selLogLoad = null;
    const list = Array.isArray(v) ? v : [];
    selLog = selLogRetry ? [...selLog, ...list].slice(0, 100) : list; // пока чтение не удавалось, скачивания шли в память
    selLogRetry = false;
    selLogBtn();
  }
  function selLogRead() {
    selLogLoad = D.store.get(SEL_LOG_KEY, { strict: true }).then((v) => {
      if (!signal.aborted && selLogLoad) selLogAccept(v); // onChanged мог уже принести более новый журнал
    }, () => { if (selLogLoad) { selLogLoad = null; selLogRetry = true; } });
  }
  try {
    if (chrome.storage?.local) selLogRead();
    const onLog = (ch, area) => {
      if (signal.aborted || area !== 'local' || !ch[SEL_LOG_KEY]) return;
      selLogAccept(ch[SEL_LOG_KEY].newValue);
    };
    chrome.storage.onChanged.addListener(onLog);
    signal.addEventListener('abort', () => { if (chrome.runtime?.id) chrome.storage.onChanged.removeListener(onLog); });
  } catch {}
  const SEL_LOG_ICON = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3.5v8.5M6.5 8.8 10 12.2l3.5-3.4 M3.5 12.5v2.6c0 .5.4.9.9.9h11.2c.5 0 .9-.4.9-.9v-2.6"/></svg>';
  // Кнопка — в столбике луп слева (раздел 46), под закладками; есть, пока журнал не пуст.
  let selLb = null;
  function selLogBtn() {
    const want = selLog.length > 0 && D.uizoom.uz && !D.uizoom.uz.box.hidden;
    if (!want) { if (selLb?.isConnected) selLb.remove(); return; }
    if (!selLb) {
      selLb = document.createElement('button');
      selLb.type = 'button';
      selLb.innerHTML = SEL_LOG_ICON;
      selLb.addEventListener('pointermove', () => { selLb.eoOpen = !!document.querySelector('.eo-dl-log'); });
      selLb.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        const was = selLb.eoOpen || !!document.querySelector('.eo-dl-log');
        selLb.eoOpen = false;
        if (was) { D.menu.shut(); return; }
        selLogMenu(selLb);
      });
      signal.addEventListener('abort', () => selLb?.remove());
    }
    // Последней в столбике: плитки закладок (раздел 62) встают после «−» по порядку — кнопка за ними не мешает им.
    if (selLb.parentElement !== D.uizoom.uz.box || selLb.nextElementSibling) D.uizoom.uz.box.append(selLb);
    if (selLb.className !== D.uizoom.uz.in.className) selLb.className = D.uizoom.uz.in.className;
    const tip = D.t(`Скачанное: ${selLog.length}`, `Downloads: ${selLog.length}`);
    if (selLb.dataset.eoTip !== tip) { selLb.dataset.eoTip = tip; selLb.setAttribute('aria-label', tip); }
  }
  const SEL_HOW = { zip: 'ZIP', get one() { return D.t('По одной', 'One by one'); }, get share() { return D.t('Поделиться', 'Share'); }, get copy() { return D.t('Копия', 'Copy'); }, get dir() { return D.t('В папку', 'To folder'); }, tg: 'Telegram', wa: 'WhatsApp' };
  // Меню — движок D.menu (Esc, щелчок мимо, закрытие при прокрутке и уходе со вкладки); вид особый — строки с превью и
  // кнопками ставит построитель (после «×» перерисовывает их сам), ↑↓ по кнопкам — kit/menu-keys.js, как было. Посадка —
  // справа от кнопки, вровень с её верхом, у нижнего края — выше.
  function selLogMenu(anchor) {
    const fill = (m, head) => {
      head.textContent = selLog.length ? D.t(`Скачанное · ${selLog.length}`, `Downloads · ${selLog.length}`) : D.t('Пока ничего не скачивали', 'No downloads yet');
      m.querySelectorAll('.eo-dl-row').forEach((r) => r.remove());
      selLog.slice(0, 30).forEach((e) => {
        const row = document.createElement('div');
        row.className = 'eo-dl-row';
        const th = document.createElement('div');
        th.className = 'eo-dl-th';
        for (const h of e.hrefs.filter(Boolean).slice(0, 4)) {
          const im = document.createElement('img');
          im.loading = 'lazy';
          im.alt = '';
          im.src = h.replace(/\/contents(?=[?#]|$)/, '/thumbnail');
          im.onerror = () => { im.remove(); if (!th.childElementCount) th.remove(); }; // превью нет — место не держим
          th.append(im);
        }
        const txt = document.createElement('div');
        txt.className = 'eo-dl-txt';
        const d = new Date(e.t), p = (x) => String(x).padStart(2, '0');
        const b = document.createElement('b');
        b.textContent = e.title || e.group || e.names[0] || D.t('Файлы', 'Files');
        const sm = document.createElement('small');
        sm.textContent = `${SEL_HOW[e.how] || e.how} · ${D.select.selFiles(e.names.length)} · ${p(d.getDate())}.${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
        txt.title = e.names.join('\n');
        txt.append(b, sm);
        const acts = document.createElement('div');
        acts.className = 'eo-dl-acts';
        const act = (label, tip, run) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'eo-ctx-opt'; x.textContent = label; x.title = tip; x.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); run(); }); acts.append(x); };
        const items = e.hrefs.map((href, i) => ({ href, name: e.names[i], gname: e.group, group: e.group })).filter((x) => x.href);
        if (items.length) act(D.t('Повторить', 'Retry'), items.length < e.names.length ? D.t(`Ещё раз (${D.select.selFiles(items.length, true)} с адресом; вложения без адреса — нет)`, `Again (${D.select.selFiles(items.length, false)} with a link; attachments without one are skipped)`) : D.t('Ещё раз', 'Again'), () => {
          D.menu.shut();
          if (e.how === 'one') selOne(items); else if (e.how === 'copy') selCopy(items[0]); else if (e.how === 'zip') selZip(items); else selShare(items);
        });
        if (e.url && e.url !== location.pathname) act(D.t('К чату', 'Go to chat'), D.t('Открыть чат, откуда скачано', 'Open the source chat'), () => {
          D.menu.shut();
          const a = document.querySelector(`a[href="${CSS.escape(e.url)}"]`);
          if (a) a.click(); else location.assign(e.url);
        });
        if (e.ids?.length) act(D.t('В Finder', 'In Finder'), D.t('Показать в Finder', 'Show in Finder'), () => { try { chrome.runtime.sendMessage({ type: 'darhanio:dl-show', id: e.ids[0] }).catch(() => {}); } catch {} });
        act('×', D.t('Удалить из журнала (файлы не трогает)', 'Remove from list (keeps files)'), () => { selLog = selLog.filter((x) => x !== e); selLogSave(); fill(m, head); });
        row.append(...(th.childElementCount ? [th] : []), txt, acts);
        m.append(row);
      });
      if (m.isConnected) m.toggleAttribute('data-eo-scroll', m.scrollHeight > m.clientHeight); // список крутится — отступ за полосой (css/22-feed.css, r21-hvosty3)
    };
    const a = anchor.getBoundingClientRect();
    const { el: m } = D.menu.open({
      id: 'sel-log', at: { x: a.right + 8, y: a.top }, anchor, cls: 'eo-dl-log', items: [],
      build: (el) => { const head = D.el('div', { class: 'eo-ctx-head' }); el.append(head); fill(el, head); },
    });
    if (!m) return;
    m.toggleAttribute('data-eo-scroll', m.scrollHeight > m.clientHeight); // список крутится — отступ за полосой (css/22-feed.css, r21-hvosty3)
    m.style.top = `${Math.round(Math.max(8, Math.min(a.top, innerHeight - m.offsetHeight - 8)))}px`; // размер без масштаба появления
  }
  // Уборка всей фичи при стопе копии (слой вида, метки, режим, нажатие, загрузка) — последней, как до распила.
  signal.addEventListener('abort', () => {
    selSnaps.clear();
    D.select.selLayer?.remove();
    document.querySelectorAll('[data-eo-sel]').forEach((x) => x.removeAttribute('data-eo-sel'));
    html.removeAttribute('data-eo-selmode');
    clearTimeout(sel.press?.t);
    sel.busy?.ac.abort();
  });
  Object.defineProperties(D.select, Object.getOwnPropertyDescriptors({
    selZip, selOne, selShare, selCopy, selLogBtn,
  }));
})();
