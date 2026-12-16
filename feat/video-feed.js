// feat/video-feed.js — ролик плашкой файла в ленте — превью под ней, мини-плеер на месте, меню, скачать с диска (r6-video).
//
// Разделы: 45б. Ролик плашкой файла — превью, мини-плеер, меню; Рамка расширения: файл Мака → Blob (vidfile.html);
//   Кадр-превью: по очереди, только у экрана; Вид: полоска под рядом, элемент ролика; Плеер на месте;
//   Скачать и «Показать в Finder»; Меню: правая кнопка по кадру и плееру, наши пункты в меню плашки; Мышь и клавиши.
// Стили: css/44-viewer.css.
// Опоры: D.SEL, D.el, D.feedN, D.feedRows, D.icon, D.onStart, D.signal, D.step, D.t, D.unit,
//   feat/html.js (D.hv.hvFind, D.hv.hvOnMac, D.hv.hvRel +3),
//   feat/files.js (D.files.fileDlOfFeed, D.files.fileShared, D.files.fileCards +1),
//   feat/attach-menu.js (D.attach.mediaAt, D.attach.mediaFile, D.attach.mediaAllIcon +1),
//   feat/video.js (D.video.VID_NAME, D.video.vid, D.video.vidOpen), core/loop.js (D.loop.schedule),
//   feat/html-panel.js (D.hv.hvRead), feat/pdf.js (D.pdf.pdfRowOf), kit/toast.js (D.ui.toast),
//   kit/download.js (D.download.save), kit/menu-context.js (D.menu.context), kit/menu-inject.js (D.menu.inject).
// Зовут: feat/files.js ×2, feat/video.js ×1, feat/fullview.js ×1.
// Отдаёт D.vfeed: vfCardAt, vfSaveKey, vfEsc.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - ролики в ленте — как картинки:
//     полоска под рядом плашек, как у картинки-файла (feat/imgf.js, .eo-imgf) — кадр ролика, ▶ и длительность;
//     щелчок по кадру или по плашке — плеер на месте (<video controls>), над ним «Меньше», «Больше», «Развернуть»
//     (наш плеер поверх, D.video.vidOpen, с того же места) и «Свернуть». Esc в плеере — свернуть.
//   - правая кнопка по кадру и плееру — наше меню (D.menu.context), по плашке — наши пункты сверху в родном меню
//     claude.ai (D.menu.inject, 'card'). Родной «Download file» у файла Мака прячем: большие claude.ai не отдаёт (скрин 45) —
//     наш «Скачать» берёт файл с диска.
//   - плашка mp4 Claude Code — вид B (plans/inv-download.md): адреса нет, путь — title у CardLink. Файл этого Мака
//     читает скрытая рамка расширения vidfile.html (file:// странице claude.ai не открыть) и отдаёт Blob; плашка
//     с адресом claude.ai (вид A/C, /files/<id>/contents) играет по адресу. Файл облачной сессии (/home/…) — как был.
//   - кадр-превью — на 10 % ролика (не дальше 5 с): первый кадр часто чёрный (затемнение в начале).
// Камни:
//   - плашку, у которой claude.ai сам показал <video> или <img>, не трогаем — это его плеер или превью.
//   - кадры просим только у экрана (IntersectionObserver, как листы PDF): файл Мака рамка читает целиком в память,
//     сто роликов чата разом съели бы её. Одна загрузка за раз; Blob держим два последних (VF_BLOBS), кадры — VF_KEEP.
//   - «не просили» — data-state="idle", а не "wait": снимок стенда ждёт только "wait" (tools/test/lib/snimok.js).
//   - щелчок по плашке ловим до claude.ai и до плеера поверх (feat/video.js не берёт наши плашки — videoSrcOf).
//   - «Показать в Finder» — по номеру загрузки Chrome (darhanio:dl-show): сперва файл копируется в Загрузки. Нет права
//     «Загрузки» — копия через a[download] из Blob, Finder не открыть (плашка говорит об этом).
// Проверка: tools/test/zones/prosmotr/video-lenta.js (макет lenta-300 + плашки mp4 вида A и B).
(() => {
  const D = globalThis.Darhanio;
  const { SEL, signal } = D;

  /* ───────────── 45б. Ролик плашкой файла — превью, мини-плеер, меню (r6-video, –22:31) ───────────── */
  // Шаги размера (Меньше / Больше): рамка ширина × высота, ролик вписан по своей форме; 0 — превью, 1 — плеер.
  const VF_SIZES = [[240, 240], [400, 360], [640, 540], [1200, 800]];
  const VF_WAIT = 60000; // попытка не дольше минуты (файл в сотни МБ рамка читает секунды)
  const VF_FRAME_WAIT = 20000; // рамка vidfile.html поднялась / кадр снят — не дольше
  const VF_KEEP = 40; // кадров-превью в памяти
  const VF_BLOBS = 2; // роликов Мака (Blob) в памяти
  const VF_ERR = {
    get noaccess() { return D.t('Нет доступа к файлам', 'No file access'); },
    get missing() { return D.t('Файла нет на этом Маке', 'File isn’t on this Mac'); },
    get big() { return D.t(`Ролик больше ${D.unit(4, 'ГБ')}`, `Video is over ${D.unit(4, 'GB')}`); },
    get decode() { return D.t('Chrome не играет этот ролик', 'Chrome can’t play this video'); },
    get time() { return D.t('Ролик не открылся', 'Video didn’t open'); },
    get ext() { return D.t('Darhanio обновился — обнови страницу', 'Darhanio updated — reload the page'); },
  };
  const VF_TIP = {
    get noaccess() { return D.t('chrome://extensions → Darhanio → «Разрешить доступ к URL файлов»', 'chrome://extensions → Darhanio → “Allow access to file URLs”'); },
    get missing() { return D.t('Сессия на другом компьютере или файл удалён', 'Session is on another computer or the file was deleted'); },
  };
  D.icon.add('vf-play', ['M8 5.5v13l10.5-6.5z']);
  D.icon.add('vf-pause', ['M8.5 5v14', 'M15.5 5v14']);
  D.icon.add('vf-bigger', ['M3 8V3h5', 'M21 8V3h-5', 'M3 16v5h5', 'M21 16v5h-5', 'M12 9v6', 'M9 12h6']);
  D.icon.add('vf-smaller', ['M3 8V3h5', 'M21 8V3h-5', 'M3 16v5h5', 'M21 16v5h-5', 'M9 12h6']);
  D.icon.add('vf-expand', ['M14 4h6v6', 'M20 4l-7 7', 'M10 20H4v-6', 'M4 20l7-7']);
  D.icon.add('vf-screen', ['M3 5h18v12H3z', 'M8 21h8', 'M12 17v4']);
  D.icon.add('vf-shrink', ['M4 14h6v6', 'M10 14l-6 6', 'M20 10h-6V4', 'M14 10l6-6']);

  const vfCard = new WeakMap(); // плашка → x (ролик) или null (не наш)
  const vfInfo = new Map(); // ключ → x: { key, kind: 'url' | 'file', href, url, name, card, row, n, ask }
  const vfCache = new Map(); // ключ → { st: 'wait' | 'ok' | 'error', err, poster, w, h, dur, t }; порядок — давность
  const vfSize = new Map(); // ключ → шаг VF_SIZES
  const vfDl = new Map(); // ключ → номер загрузки Chrome (для «Показать в Finder»)
  const vfBlob = new Map(); // ключ → адрес blob: ролика Мака; порядок — давность
  const vfOn = new Set(); // наши полоски .eo-vf
  let vfPlay = null; // { key, el, video } — плеер на месте (один на ленту)
  let vfVer = 0, vfLast = { rows: null, n: -1, ver: -1 };
  const bump = () => { vfVer++; D.loop.schedule(); };

  // Ролик плашки ленты или null. Адрес — у плашки с копией на claude.ai; путь Мака — у плашки файла среды сессии.
  function vfOf(card, cards) {
    if (vfCard.has(card)) return vfCard.get(card);
    let x = null;
    const f = !card.closest(SEL.humanTurn) && !card.querySelector(SEL.ownMedia) ? D.files.fileDlOfFeed(card, D.files.fileShared(card, cards)) : null;
    if (f && D.video.VID_NAME.test(f.name || '')) {
      if (f.href && !f.native) x = { key: f.key, kind: 'url', href: f.href, url: '', name: f.name };
      else if (f.native) {
        const found = D.hv.hvFind(card.querySelector(SEL.cardLink) || card, true, true);
        if (found?.url && D.hv.hvOnMac(found.url)) x = { key: f.key, kind: 'file', href: '', url: found.url, name: f.name || found.name };
        else if (D.hv.hvRel(found)) {
          // Путь от папки сессии, а её не знаем: спросим (как «Скачать файл», feat/files.js); пока — «Загружаю…».
          x = { key: f.key, kind: 'file', href: '', url: '', name: f.name || found.name, ask: true };
          D.hv.hvAskFolder(found).then((g) => {
            x.ask = false;
            if (g?.url && D.hv.hvOnMac(g.url)) x.url = g.url; else vfCard.set(card, null);
            vfCache.delete(x.key);
            bump();
          });
        }
      }
    }
    if (x) x.card = card;
    vfCard.set(card, x);
    return x;
  }
  // Плашка ролика под элементом (сама плашка, не родная кнопка «Download» рядом) → x или null.
  function vfCardAt(t) {
    const card = t instanceof Element ? t.closest(SEL.feedCard) : null;
    return card ? vfCard.get(card) || null : null;
  }

  /* ───── Рамка расширения: файл Мака → Blob (vidfile.html) ───── */
  let vfFrame = null, vfReady = null;
  function vfFrameUp() {
    if (vfReady) return vfReady;
    let src = '';
    try { src = chrome.runtime.getURL('vidfile.html'); } catch { src = ''; } // расширение обновили — связи нет
    if (!src || !D.hv.hvExt) return Promise.reject(new Error('ext'));
    vfFrame = document.createElement('iframe');
    vfFrame.className = 'eo-pdf-frame'; // скрыта, как рамка листов PDF
    vfFrame.setAttribute('aria-hidden', 'true');
    vfFrame.tabIndex = -1;
    vfReady = new Promise((ok, no) => {
      vfFrame.eoReady = ok;
      setTimeout(() => no(new Error('ext')), VF_FRAME_WAIT);
    });
    vfReady.catch(() => { vfFrame?.remove(); vfFrame = null; vfReady = null; });
    vfFrame.src = src;
    document.body.append(vfFrame);
    return vfReady;
  }
  addEventListener('message', (e) => {
    const d = e.data;
    if (!e.isTrusted || !vfFrame || !D.hv.hvExt || e.origin !== D.hv.hvExt || e.source !== vfFrame.contentWindow) return;
    if (d?.darhanio === 'vid-file-ready') vfFrame.eoReady?.();
  }, { signal });
  // Адрес blob: ролика Мака (память — VF_BLOBS последних; играющий и открытый поверх не отпускаем).
  async function vfBlobOf(x) {
    const had = vfBlob.get(x.key);
    if (had) { vfBlob.delete(x.key); vfBlob.set(x.key, had); return had; }
    await vfFrameUp();
    const b = await D.hv.hvRead(vfFrame, chrome.runtime.getURL('vidfile.html'), { darhanio: 'vid-file', url: x.url }, VF_WAIT);
    if (!(b instanceof Blob)) throw new Error(b?.error || 'time');
    const u = URL.createObjectURL(b.type.startsWith('video/') ? b : new Blob([b], { type: /\.webm$/i.test(x.name) ? 'video/webm' : 'video/mp4' }));
    vfBlob.set(x.key, u);
    for (const [k, v] of vfBlob) {
      if (vfBlob.size <= VF_BLOBS) break;
      if (k === x.key || v === vfPlay?.video.src || v === D.video.vid?.src) continue;
      URL.revokeObjectURL(v);
      vfBlob.delete(k);
    }
    return u;
  }
  const vfSrc = (x) => (x.kind === 'url' ? Promise.resolve(x.href) : x.url ? vfBlobOf(x) : Promise.reject(new Error('missing')));

  /* ───── Кадр-превью: по очереди, только у экрана ───── */
  const vfQueue = [];
  let vfBusy = false;
  function vfAsk(key) {
    if (vfCache.has(key) || vfQueue.includes(key)) return;
    vfQueue.push(key);
    vfPump();
  }
  async function vfPump() {
    if (vfBusy || !vfQueue.length) return;
    vfBusy = true;
    const key = vfQueue.shift();
    const x = vfInfo.get(key);
    if (x && !x.ask) {
      const c = { st: 'wait', err: '', poster: '', w: 0, h: 0, dur: 0 };
      vfCache.set(key, c);
      bump();
      try { Object.assign(c, await vfShot(x), { st: 'ok' }); } catch (err) {
        c.st = 'error';
        c.err = VF_ERR[err?.message] ? err.message : 'time';
        console.debug('Darhanio: кадр ролика не получился', x.name, err?.message || err);
      }
      if (vfCache.get(key) === c) bump();
      vfTrim();
    }
    vfBusy = false;
    vfPump();
  }
  async function vfShot(x) {
    const src = await vfSrc(x);
    const v = document.createElement('video');
    v.muted = true;
    v.preload = 'auto';
    v.playsInline = true;
    const ac = new AbortController();
    try {
      const once = (type) => new Promise((ok, no) => {
        v.addEventListener(type, ok, { once: true, signal: ac.signal });
        v.addEventListener('error', () => no(new Error('decode')), { once: true, signal: ac.signal });
        setTimeout(() => no(new Error('time')), VF_FRAME_WAIT);
      });
      const meta = once('loadeddata');
      v.src = src;
      await meta;
      const dur = Number.isFinite(v.duration) ? v.duration : 0;
      const at = dur > 1 ? Math.min(dur * 0.1, 5) : 0;
      if (at) { const s = once('seeked'); v.currentTime = at; await s; }
      const w = v.videoWidth, h = v.videoHeight;
      if (!w || !h) throw new Error('decode');
      const cw = Math.min(640, w), ch = Math.round(cw * h / w);
      const cv = document.createElement('canvas');
      cv.width = cw; cv.height = ch;
      cv.getContext('2d').drawImage(v, 0, 0, cw, ch);
      const b = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.82));
      cv.width = cv.height = 0;
      if (!b) throw new Error('decode');
      return { poster: URL.createObjectURL(b), w, h, dur };
    } finally {
      ac.abort();
      v.removeAttribute('src');
      v.load();
    }
  }
  function vfDrop(key) {
    const c = vfCache.get(key);
    if (c?.poster) URL.revokeObjectURL(c.poster);
    vfCache.delete(key);
  }
  function vfTrim() {
    let n = vfCache.size;
    for (const key of vfCache.keys()) {
      if (n <= VF_KEEP) break;
      if (vfInfo.get(key)?.card?.isConnected) continue;
      vfDrop(key);
      n--;
    }
  }
  const vfIo = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) { vfIo.unobserve(e.target); vfAsk(e.target.dataset.key); }
  }, { rootMargin: '600px 0px' });
  signal.addEventListener('abort', () => vfIo.disconnect());

  /* ───── Вид: полоска под рядом, элемент ролика ───── */
  const fmt = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`; };
  function vfBox(el, key) {
    const c = vfCache.get(key);
    const [W, H] = VF_SIZES[vfSize.get(key) ?? (vfPlay?.key === key ? 1 : 0)];
    const r = c?.w && c?.h ? c.w / c.h : 16 / 9;
    el.style.aspectRatio = `${c?.w || 16} / ${c?.h || 9}`;
    el.style.width = `min(100%, ${W}px, ${Math.round(H * r)}px)`;
  }
  function btn(cls, icon, label, tip) {
    const b = D.el('button', { type: 'button', class: cls, 'aria-label': label, title: tip || label }, D.icon(icon));
    return b;
  }
  // Вид элемента по состоянию кадра: idle (не просили) · wait · ok (кадр, ▶, длительность) · error (подпись, «Повторить»).
  function vfFill(el, x) {
    const c = vfCache.get(x.key);
    const st = x.ask ? 'wait' : c?.st || 'idle';
    el.textContent = '';
    el.dataset.state = st;
    el.removeAttribute('aria-busy');
    vfBox(el, x.key);
    if (st === 'ok') {
      const b = D.el('button', { type: 'button', class: 'eo-vf-pic', title: x.name, 'aria-label': D.t(`${x.name} — смотреть`, `${x.name} — watch`) });
      const im = D.el('img', { src: c.poster, alt: x.name, draggable: 'false' });
      b.append(im, D.el('span', { class: 'eo-vf-go', 'aria-hidden': 'true' }, D.icon('vf-play')));
      if (c.dur) b.append(D.el('span', { class: 'eo-vf-dur' }, fmt(c.dur)));
      el.append(b);
    } else if (st === 'error') {
      const note = D.el('span', { class: 'eo-vf-note' }, VF_ERR[c.err] || VF_ERR.time);
      if (VF_TIP[c.err]) note.title = VF_TIP[c.err];
      el.append(note);
      if (c.err !== 'big') el.append(D.el('button', { type: 'button', class: 'eo-imgf-retry eo-vf-retry', title: D.t('Загрузить снова', 'Load again') }, D.t('Повторить', 'Retry')));
    } else {
      if (st === 'wait') el.setAttribute('aria-busy', 'true');
      el.append(D.el('span', { class: 'eo-vf-note' }, st === 'wait' ? D.t('Загружаю…', 'Loading…') : ''));
      if (st === 'idle') vfIo.observe(el);
    }
    el.dataset.sig = vfSig(x);
  }
  const vfSig = (x) => { const c = vfCache.get(x.key); return `${x.ask ? 'ask' : c?.st || 'idle'}:${c?.err || ''}:${vfSize.get(x.key) ?? ''}:${c?.poster || ''}`; };
  // Шаг кадра: у рядов с плашками роликов — полоска .eo-vf; чужие строки и ряды без перемен не трогаем.
  function vfStrips() {
    const rows = D.feedRows();
    if (rows === vfLast.rows && D.feedN === vfLast.n && vfVer === vfLast.ver) return;
    vfLast = { rows, n: D.feedN, ver: vfVer };
    const cards = D.files.fileCards();
    const byRow = new Map();
    vfInfo.clear();
    for (const card of cards) {
      const x = vfOf(card, cards);
      if (!x || card.closest('[data-eo-dup]') || (!x.url && !x.href && !x.ask)) continue;
      const row = D.pdf.pdfRowOf(card);
      if (!row) continue;
      x.row = row;
      x.n = card.getAttribute('data-eo-cn') || '';
      if (vfInfo.has(x.key)) continue; // одна и та же плашка дважды в ряду — одно превью
      vfInfo.set(x.key, x);
      let l = byRow.get(row);
      if (!l) byRow.set(row, (l = []));
      l.push(x);
    }
    const keep = new Set();
    for (const [row, l] of byRow) {
      let s = row.querySelector(':scope > .eo-vf');
      if (!s) { s = D.el('div', { class: 'eo-vf' }); row.append(s); }
      keep.add(s);
      vfOn.add(s);
      const have = new Map([...s.children].map((el) => [el.dataset.key, el]));
      let i = 0;
      for (const x of l) {
        let el = have.get(x.key);
        have.delete(x.key);
        if (!el) { el = D.el('div', { class: 'eo-vf-it', 'data-key': x.key }); vfFill(el, x); }
        else if (vfPlay?.el !== el && el.dataset.sig !== vfSig(x)) vfFill(el, x);
        if (s.children[i] !== el) s.insertBefore(el, s.children[i] || null);
        i++;
      }
      for (const el of have.values()) { if (vfPlay?.el === el) vfStop(); el.remove(); }
    }
    for (const s of vfOn) if (!keep.has(s)) { if (s.contains(vfPlay?.el)) vfStop(); s.remove(); vfOn.delete(s); }
  }
  const vfEl = (key) => [...document.querySelectorAll('.eo-vf-it')].find((el) => el.dataset.key === key) || null;

  /* ───── Плеер на месте ───── */
  async function vfStart(key, { full = false, focus = true } = {}) {
    const x = vfInfo.get(key);
    const el = vfEl(key);
    if (!x || !el) return;
    if (vfPlay?.key === key) { if (full) vfFull(); else vfPlay.video.focus({ preventScroll: true }); return; }
    vfStop();
    const video = D.el('video', { controls: '', playsinline: '', preload: 'auto' });
    const bar = D.el('div', { class: 'eo-vf-bar' },
      btn('eo-vf-b eo-vf-smaller', 'vf-smaller', D.t('Меньше', 'Smaller')), btn('eo-vf-b eo-vf-bigger', 'vf-bigger', D.t('Больше', 'Larger')),
      btn('eo-vf-b eo-vf-expand', 'vf-expand', D.t('Развернуть', 'Expand')), btn('eo-vf-b eo-vf-shrink', 'vf-shrink', D.t('Свернуть', 'Collapse'), D.t('Свернуть (Esc)', 'Collapse (Esc)')));
    const msg = D.el('span', { class: 'eo-vf-note eo-vf-msg' }, D.t('Загружаю…', 'Loading…'));
    el.textContent = '';
    el.dataset.state = 'play';
    el.dataset.sig = '';
    el.append(video, msg, bar);
    vfPlay = { key, el, video };
    vfBar();
    vfBox(el, key);
    el.scrollIntoView({ block: 'nearest' });
    video.addEventListener('loadedmetadata', () => {
      const c = vfCache.get(key);
      if (c && video.videoWidth) { c.w = video.videoWidth; c.h = video.videoHeight; c.dur ||= video.duration; }
      vfBox(el, key);
    });
    video.addEventListener('loadeddata', () => { msg.hidden = true; });
    video.addEventListener('error', () => {
      if (vfPlay?.video !== video) return;
      msg.hidden = false;
      msg.textContent = VF_ERR.decode;
    });
    try {
      video.src = await vfSrc(x);
    } catch (err) {
      if (vfPlay?.video !== video) return;
      msg.textContent = VF_ERR[err?.message] || VF_ERR.time;
      return;
    }
    if (vfPlay?.video !== video) return;
    if (focus) video.focus({ preventScroll: true }); // пробел — пауза, ←→ — перемотка (родные клавиши <video>)
    video.play().catch(() => {});
    if (full) vfFull();
  }
  // Свернуть плеер обратно в кадр; фокус — на кадр (как после Esc у просмотра).
  function vfStop({ focus = false } = {}) {
    const p = vfPlay;
    if (!p) return;
    vfPlay = null;
    p.video.pause();
    p.video.removeAttribute('src');
    p.video.load(); // отпустить Blob и декодер
    if (document.fullscreenElement === p.video) document.exitFullscreen().catch(() => {});
    const x = vfInfo.get(p.key);
    if (x && p.el.isConnected) {
      vfFill(p.el, x);
      if (focus) p.el.querySelector('.eo-vf-pic, .eo-vf-retry')?.focus({ preventScroll: true });
    }
  }
  function vfFull() {
    const v = vfPlay?.video;
    if (!v) return;
    v.requestFullscreen?.().catch(() => D.ui.toast(D.t('Chrome не дал весь экран — кнопка ⛶ в плеере', 'Chrome blocked full screen — use ⛶ in the player'), 2600));
  }
  function vfBar() {
    if (!vfPlay) return;
    const i = vfSize.get(vfPlay.key) ?? 1;
    vfPlay.el.querySelector('.eo-vf-smaller').disabled = i <= 0;
    vfPlay.el.querySelector('.eo-vf-bigger').disabled = i >= VF_SIZES.length - 1;
  }
  function vfResize(key, d) {
    const i = Math.max(0, Math.min(VF_SIZES.length - 1, (vfSize.get(key) ?? (vfPlay?.key === key ? 1 : 0)) + d));
    vfSize.set(key, i);
    const el = vfEl(key);
    if (el) vfBox(el, key);
    vfBar();
    if (vfPlay?.key !== key) bump();
  }
  // Развернуть — наш плеер поверх ленты (feat/video.js), с того же места; плеер на месте сворачивается.
  async function vfExpand(key) {
    const x = vfInfo.get(key);
    if (!x) return;
    const p = vfPlay?.key === key ? vfPlay : null;
    const t = p?.video.currentTime || 0;
    let src = '';
    try { src = await vfSrc(x); } catch (err) { return D.ui.toast(VF_ERR[err?.message] || VF_ERR.time, 2600); }
    if (p) vfStop();
    D.video.vidOpen({ src, name: x.name, n: x.n || null, from: x.card });
    const v = D.video.vid?.video;
    if (v && t) v.addEventListener('loadedmetadata', () => { v.currentTime = t; }, { once: true });
  }

  /* ───── Скачать и «Показать в Finder» ───── */
  async function vfSave(key, { show = false } = {}) {
    const x = vfInfo.get(key);
    if (!x) return false;
    if (show && vfDl.has(key)) { vfShow(vfDl.get(key)); return true; }
    let r = await D.download.save([{ url: x.kind === 'url' ? x.href : x.url, name: x.name }]);
    if (!r.ok && x.kind === 'file') {
      // Нет права «Загрузки» (файл Мака странице не скачать ссылкой) — копия из Blob рамки.
      try { r = await D.download.save(await fetch(await vfBlobOf(x)).then((b) => b.blob()), { name: x.name }); } catch (err) {
        D.ui.toast(VF_ERR[err?.message] || D.t('Не вышло скачать', 'Couldn’t download'), 2600);
        return true;
      }
    }
    if (!r.ok) { D.ui.toast(D.t(`Не вышло скачать «${x.name}»`, `Couldn’t download “${x.name}”`), 2600); return true; }
    if (r.ids?.[0] != null) {
      vfDl.set(key, r.ids[0]);
      if (show) vfShow(r.ids[0]);
    } else if (show) D.ui.toast(D.t('Скачано в Загрузки. Показать в Finder — нужно право «Загрузки»', 'Saved to Downloads. Show in Finder needs the “Downloads” permission'), 3200);
    return true;
  }
  const vfShow = (id) => { try { chrome.runtime.sendMessage({ type: 'darhanio:dl-show', id }).catch(() => {}); } catch { D.ui.toast(VF_ERR.ext, 2600); } };
  // «Скачать» плашки файла среды сессии (feat/files.js fileDlRun, «Скачать все»): ролик Мака — наш, с диска; true — взяли.
  function vfSaveKey(key) {
    const x = vfInfo.get(key);
    if (x?.kind !== 'file' || !x.url) return false;
    vfSave(key);
    return true;
  }

  /* ───── Меню: правая кнопка по кадру и плееру, наши пункты в меню плашки ───── */
  const ic = (name) => D.hv.hvIcon(name, 16);
  function vfItems(key, { all = true } = {}) {
    const x = vfInfo.get(key);
    if (!x) return [];
    const p = vfPlay?.key === key ? vfPlay : null;
    const i = vfSize.get(key) ?? (p ? 1 : 0);
    // «Скачать все» — тот же список, что у плашки (feat/files.js) и картинок (feat/attach-menu.js): все картинки и ролики
    // сообщения, и ненайденный тоже — не скачается, скажет тост; разные числа в двух меню одного ролика сбивали.
    const hit = all ? D.attach.mediaAt(x.card) : null;
    const same = hit ? hit.all.map(D.attach.mediaFile).filter(Boolean) : [];
    return [
      p && !p.video.paused ? { id: 'pause', icon: 'vf-pause', label: D.t('Пауза', 'Pause'), run: () => p.video.pause() }
        : { id: 'play', icon: 'vf-play', label: D.t('Воспроизвести', 'Play'), run: () => (p ? p.video.play().catch(() => {}) : vfStart(key)) },
      { id: 'bigger', icon: 'vf-bigger', label: D.t('Больше', 'Larger'), disabled: i >= VF_SIZES.length - 1, tip: i >= VF_SIZES.length - 1 ? D.t('Уже самый большой', 'Already largest') : undefined, run: () => vfResize(key, 1) },
      { id: 'smaller', icon: 'vf-smaller', label: D.t('Меньше', 'Smaller'), disabled: i <= 0, tip: i <= 0 ? D.t('Уже самый маленький', 'Already smallest') : undefined, run: () => vfResize(key, -1) },
      { id: 'expand', icon: 'vf-expand', label: D.t('Развернуть', 'Expand'), run: () => vfExpand(key) },
      { id: 'full', icon: 'vf-screen', label: D.t('На весь экран', 'Full screen'), run: () => vfStart(key, { full: true }) },
      { sep: true },
      { id: 'finder', icon: ic('folder'), label: D.t('Показать в Finder', 'Show in Finder'), run: () => vfSave(key, { show: true }) },
      { id: 'save', icon: ic('download'), label: D.t('Скачать', 'Download'), run: () => vfSave(key) },
      same.length > 1 && { id: 'save-all', icon: D.attach.mediaAllIcon(), label: D.t(`Скачать все (${same.length})`, `Download all (${same.length})`), run: () => D.attach.mediaSaveAll(same) },
    ];
  }
  D.menu.context.add({
    id: 'video-feed', prio: 4011, // просмотр — зона 1: 4000 + 10 × 1 + 1
    match: (e) => {
      const el = e.target.closest?.('.eo-vf-it');
      return el && vfInfo.has(el.dataset.key) ? { key: el.dataset.key, anchor: el } : null;
    },
    items: (ctx) => vfItems(ctx.key),
    head: (ctx) => { const x = vfInfo.get(ctx.key); return x?.n ? D.t(`Видео ${x.n}`, `Video ${x.n}`) : D.t('Видео', 'Video'); },
  });
  // Родной «Download file» плашки ролика Мака качает через сервер claude.ai — большие не отдаёт (скрин 45): прячем его,
  // наш «Скачать» сверху берёт файл с диска (как «Скачать файл» у ссылки на файл Мака, feat/files.js).
  D.menu.inject.add({
    id: 'video-card', menu: 'card', prio: 0,
    match: (c) => {
      const x = vfCardAt(c.src);
      if (!x || !vfInfo.has(x.key)) return null;
      if (x.kind === 'file') D.files.miHideNativeDl(c.menu); // и полосу над ним, если он последний (живой claude.ai 11.12)
      return { key: x.key };
    },
    // «Скачать все» в этом меню ставит feat/files.js (cardMenuItem); полос в родном меню механизм не ставит.
    items: (ctx) => vfItems(ctx.key, { all: false }).filter((it) => it && !it.sep),
  });

  /* ───── Мышь и клавиши ───── */
  // Плашку ролика ловим раньше claude.ai: и нажатие, и сам щелчок; ⌥/⌘-щелчок — родной.
  for (const type of ['pointerdown', 'mousedown', 'click']) {
    addEventListener(type, (e) => {
      if (!e.isTrusted || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const x = vfCardAt(e.target);
      if (!x || !vfInfo.has(x.key)) return;
      e.preventDefault();
      e.stopPropagation();
      if (type === 'click') vfStart(x.key);
    }, { capture: true, signal });
  }
  // Esc этого нажатия сворачивает плеер на месте: фокус в нём, без ⌘⌥⇧⌃, не во весь экран. По нему же уступает
  // Esc режима поля (feat/fullview.js: свёрнутое поле, «Весь экран») — ревью Astra круга 5.
  const vfEsc = (e) => e.key === 'Escape' && !!vfPlay && e.target instanceof Element && vfPlay.el.contains(e.target) &&
    !document.fullscreenElement && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
  for (const type of ['keydown', 'keyup']) {
    addEventListener(type, (e) => {
      if (!e.isTrusted || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !(e.target instanceof Element)) return;
      if (type === 'keydown' && vfEsc(e)) {
        e.preventDefault();
        e.stopPropagation(); // Esc claude.ai (остановить ответ) — не наш
        vfStop({ focus: true });
        return;
      }
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const t = e.target;
      if (!t.matches(SEL.cardLink) && !(t instanceof HTMLAnchorElement || t instanceof HTMLButtonElement) && t.getAttribute('role') !== 'button') return;
      const x = vfCardAt(e.target);
      if (!x || !vfInfo.has(x.key)) return;
      e.preventDefault();
      e.stopPropagation();
      if (type === 'keydown' && !e.repeat) vfStart(x.key);
    }, { capture: true, signal });
  }
  // Свои кнопки: кадр, «Повторить», полоса плеера. Щелчок по самому <video> — его (пауза, перемотка, звук).
  addEventListener('click', (e) => {
    if (e.button !== 0 || !(e.target instanceof Element)) return;
    const b = e.target.closest('.eo-vf-pic, .eo-vf-retry, .eo-vf-b');
    const el = b?.closest('.eo-vf-it');
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    const key = el.dataset.key;
    if (b.classList.contains('eo-vf-pic')) vfStart(key);
    else if (b.classList.contains('eo-vf-retry')) { vfDrop(key); vfAsk(key); }
    else if (b.classList.contains('eo-vf-smaller')) vfResize(key, -1);
    else if (b.classList.contains('eo-vf-bigger')) vfResize(key, 1);
    else if (b.classList.contains('eo-vf-expand')) vfExpand(key);
    else if (b.classList.contains('eo-vf-shrink')) vfStop({ focus: true });
  }, { capture: true, signal });

  const vfAll = () => {
    vfStop();
    for (const key of [...vfCache.keys()]) vfDrop(key);
    for (const u of vfBlob.values()) URL.revokeObjectURL(u);
    vfBlob.clear();
  };
  addEventListener('pagehide', vfAll, { signal });
  signal.addEventListener('abort', () => {
    document.querySelectorAll('.eo-vf').forEach((x) => x.remove());
    vfFrame?.remove();
    vfAll();
  });
  D.onStart(() => D.step('vfStrips', vfStrips, { after: 'pdfSheets' }));
  D.vfeed = {
    vfCardAt, vfSaveKey, vfEsc,
  };
})();
