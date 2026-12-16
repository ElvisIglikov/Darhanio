// feat/imgf.js — картинка плашкой файла в ленте — превью под ней, повтор, «Не загрузилась».
// Пила (tools/pila) из content.js: «56б. Картинка плашкой файла — превью по…».
//
// Разделы: 56б. Картинка плашкой файла — превью под ней.
// Стили: css/54-files.css.
// Опоры: D.SEL, D.signal, D.t, feat/pdf.js (D.pdf.pdfIdOf, D.pdf.pdfRowOf, D.pdf.pdfQueue +2),
//   core/loop.js (D.loop.schedule), kit/toast.js (D.ui.toast), feat/viewer-6.js (D.viewer.startChatSession).
// Зовут: feat/pdf.js ×3, feat/attach-menu.js ×1.
// Отдаёт D.imgf: IMGF_NAME, imgfSeen, imgfRows, imgfAt.
// Пишет в чужое: D.pdf.pdfQueue.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - картинку, которую claude.ai показал плашкой файла «PNG · имя · размер», показываем превью под плашкой:
//     иначе её не видно и не открыть; щелчок — общий просмотр чата, ⌥/⌘-щелчок по плашке — родной.
// Камни:
//   - копия не пришла — ещё раз через 2, 5 и 15 с, потом «Не загрузилась» с повтором; попытка не дольше 20 с — вечной
//     загрузки нет.
//   - ключ — id файла, не имя: два файла одного имени — два превью. Плашку спрятал повтор (data-eo-dup, раздел 63) —
//     превью нет.
// Проверка: tools/test/zones/fajly/; подробно — docs/resheniya/fajly.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, signal } = D;

  /* ───────────── 56б. Картинка плашкой файла — превью под ней ─────────────
     присланную картинку (SendUserFile, PNG 1,3 МБ) claude.ai
     показал не превью (CardMedia > img), а плашкой файла «PNG · имя · размер» — a[download] на копию
     (/files/<id>/contents), и её открытие висит. Любой картинке ленты — превью: под плашкой (как листы PDF, раздел 56)
     своя картинка по копии файла; щелчок по ней или по плашке — общий просмотр чата (startChatSession), ⌥/⌘-щелчок по
     плашке — родной. Копия не пришла или не картинка — ещё раз через 2, 5 и 15 с, потом «Не загрузилась» с «Повторить»;
     попытка — не дольше 20 с: вечной загрузки нет. Ключ — id файла, не имя: два файла одного имени — два превью.
     Плашку спрятал повтор (data-eo-dup, раздел 63) — и превью нет. */
  const IMGF_NAME = /\.(?:png|jpe?g|gif|webp|avif|bmp|svg|heic)$/i;
  const IMGF_TRY = [2000, 5000, 15000];
  const IMGF_WAIT = 20000;
  const IMGF_KEEP = 30;
  const imgfCache = new Map(); // id → { st: 'wait' | 'ok' | 'error', n — попытка, src (blob:), w, h, t, ac }; порядок — давность
  const imgfOn = new Set(); // наши полоски .eo-imgf
  const imgfType = (name) => { const x = (name.match(/\.(\w+)$/)?.[1] || 'png').toLowerCase(); return `image/${x === 'jpg' ? 'jpeg' : x === 'svg' ? 'svg+xml' : x}`; };
  function imgfLoad(id, href, name) {
    const old = imgfCache.get(id);
    const c = { st: 'wait', n: (old?.n || 0) + 1, src: '', w: 0, h: 0, t: 0, ac: new AbortController() };
    imgfCache.set(id, c);
    const kill = setTimeout(() => c.ac.abort(), IMGF_WAIT);
    let src = '';
    (async () => {
      const r = await fetch(href, { credentials: 'include', signal: c.ac.signal });
      if (!r.ok) throw new Error(String(r.status));
      const b = await r.blob();
      src = URL.createObjectURL(b.type.startsWith('image/') ? b : new Blob([b], { type: imgfType(name) }));
      const im = new Image();
      im.src = src;
      await im.decode();
      if (!im.naturalWidth) throw new Error('empty');
      return im;
    })().then((im) => {
      clearTimeout(kill);
      if (imgfCache.get(id) !== c) { URL.revokeObjectURL(src); return; }
      Object.assign(c, { st: 'ok', src, w: im.naturalWidth, h: im.naturalHeight });
      D.loop.schedule();
    }, (err) => {
      clearTimeout(kill);
      if (src) URL.revokeObjectURL(src);
      if (imgfCache.get(id) !== c) return;
      console.debug('Darhanio: превью картинки-файла не загрузилось', name, c.n, err?.message || err);
      if (c.n <= IMGF_TRY.length) c.t = setTimeout(() => { if (imgfCache.get(id) === c) imgfLoad(id, href, name); }, IMGF_TRY[c.n - 1]);
      else { c.st = 'error'; D.loop.schedule(); }
    });
  }
  function imgfDrop(id) {
    const c = imgfCache.get(id);
    if (!c) return;
    clearTimeout(c.t);
    c.ac.abort();
    if (c.src) URL.revokeObjectURL(c.src);
    imgfCache.delete(id);
  }
  // Ссылка-загрузка картинки в ленте (сама плашка или её родная иконка): у плашки нет своей картинки — в список ряда.
  function imgfSeen(a, name, imgs) {
    const id = D.pdf.pdfIdOf(a);
    const card = a.closest(SEL.card) || a.parentElement?.querySelector(SEL.cardIn);
    // Своя картинка уже есть (CardMedia, иконка-загрузка рядом с ней) — превью не нужно.
    if (!id || a.closest(SEL.humanTurn) || a.closest('[data-eo-dup]') || (card || a.parentElement)?.querySelector(SEL.ownMedia) || card?.closest('[data-eo-dup]')) return;
    const row = D.pdf.pdfRowOf(a);
    if (!row) return;
    let l = imgs.get(row);
    if (!l) imgs.set(row, (l = []));
    if (l.some((x) => x.id === id)) return;
    l.push({ id, name, href: a.href });
    const c = imgfCache.get(id);
    if (!c) imgfLoad(id, a.href, name);
    else { imgfCache.delete(id); imgfCache.set(id, c); } // свежий — в конец
  }
  function imgfPic(id, name) {
    const c = imgfCache.get(id);
    const ok = c?.st === 'ok';
    const p = document.createElement(ok ? 'button' : 'div');
    // Вид — как у листа PDF (раздел 56): рамка, наведение, фокус, светлая тема; ждём — его заготовка.
    p.className = `eo-imgf-pic${ok ? ' eo-pdf-page' : c?.st === 'error' ? '' : ' eo-pdf-wait'}`;
    p.dataset.eoImgf = id;
    p.dataset.state = c?.st || 'wait';
    if (ok) {
      p.type = 'button';
      p.title = name;
      p.setAttribute('aria-label', D.t(`${name} — открыть`, `${name} — open`));
      p.style.aspectRatio = `${c.w} / ${c.h}`;
      p.style.width = `min(100%, 560px, ${Math.round(360 * c.w / c.h)}px, ${c.w}px)`; // не выше 360 px
      const img = document.createElement('img');
      img.src = c.src;
      img.alt = name;
      img.draggable = false;
      p.append(img);
      return p;
    }
    const t = document.createElement('span');
    t.className = 'eo-imgf-note';
    if (c?.st === 'error') {
      t.textContent = D.t('Картинка не загрузилась', 'Image didn’t load');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eo-imgf-retry';
      b.textContent = D.t('Повторить', 'Retry');
      b.title = D.t('Загрузить снова', 'Load again'); // подсказка 1–3 слова (имя файла — у карточки)
      p.append(t, b);
    } else {
      p.setAttribute('aria-busy', 'true');
      t.textContent = c?.n > 1 ? D.t(`Загружаю… (попытка ${c.n})`, `Loading… (attempt ${c.n})`) : D.t('Загружаю…', 'Loading…');
      p.append(t);
    }
    return p;
  }
  function imgfRows(imgs) {
    const keep = new Set();
    for (const [row, l] of imgs) {
      const old = row.querySelector(':scope > .eo-imgf');
      const sig = l.map((x) => `${x.id}:${imgfCache.get(x.id)?.st}:${imgfCache.get(x.id)?.n}`).join('|');
      if (old?.dataset.sig === sig) { keep.add(old); continue; }
      const s = document.createElement('div');
      s.className = 'eo-imgf';
      s.dataset.sig = sig;
      for (const x of l) s.append(imgfPic(x.id, x.name));
      if (old) old.replaceWith(s); else row.append(s);
      imgfOn.delete(old);
      imgfOn.add(s);
      keep.add(s);
    }
    for (const s of imgfOn) if (!keep.has(s)) { s.remove(); imgfOn.delete(s); }
    // Память: готовых, которых нет на странице, — не больше IMGF_KEEP (старые первыми).
    const on = new Set([...imgs.values()].flat().map((x) => x.id));
    let n = [...imgfCache.values()].filter((c) => c.st === 'ok').length;
    for (const [id, c] of imgfCache) {
      if (n <= IMGF_KEEP) break;
      if (c.st !== 'ok' || on.has(id)) continue;
      imgfDrop(id);
      n -= 1;
    }
  }
  // Плашка картинки-файла под элементом (сама плашка или наше превью) → { id, card }.
  function imgfAt(t) {
    const p = t.closest('.eo-imgf-pic[data-eo-imgf]');
    const id = p?.dataset.eoImgf;
    if (id) {
      const a = [...p.closest('.eo-imgf')?.parentElement?.querySelectorAll(SEL.dlA) || []].find((x) => D.pdf.pdfIdOf(x) === id);
      return { id, card: a?.closest(SEL.card) || a?.parentElement?.querySelector(SEL.cardIn) || null, pic: p };
    }
    const card = t.closest(SEL.feedCard);
    if (!card || card.querySelector(SEL.ownMedia) || !t.closest(SEL.cardLink)) return null;
    const a = card.querySelector(SEL.dlA) || card.parentElement?.querySelector(SEL.dlAIn);
    const aid = a && IMGF_NAME.test(a.getAttribute('download') || '') ? D.pdf.pdfIdOf(a) : '';
    return aid ? { id: aid, card, pic: null } : null;
  }
  function imgfOpen(id, card) {
    const c = imgfCache.get(id);
    if (c?.st !== 'ok') {
      if (c?.st === 'error') imgfRetry(id);
      return D.ui.toast(c?.st === 'error' ? D.t('Картинка не загрузилась — пробую ещё раз', 'Image didn’t load — retrying') : D.t('Картинка ещё загружается', 'Image still loading'), 2200);
    }
    const im = [...document.querySelectorAll('.eo-imgf-pic[data-eo-imgf]')].find((x) => x.dataset.eoImgf === id)?.firstElementChild || null;
    D.viewer.startChatSession({ srcs: [c.src], feeds: [im], nums: [card?.querySelector('[data-eo-cn]')?.getAttribute('data-eo-cn') || ''], idx: 0 });
  }
  function imgfRetry(id) {
    const a = [...document.querySelectorAll(SEL.feedDlA)].find((x) => D.pdf.pdfIdOf(x) === id);
    imgfDrop(id);
    if (a) imgfLoad(id, a.href, a.getAttribute('download') || '');
    D.loop.schedule();
  }
  addEventListener('click', (e) => {
    if (e.button !== 0 || !(e.target instanceof Element)) return;
    const r = e.target.closest('.eo-imgf-retry');
    if (r) {
      e.preventDefault();
      e.stopPropagation();
      const id = r.closest('.eo-imgf-pic')?.dataset.eoImgf;
      if (id) imgfRetry(id);
      return;
    }
    if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const hit = imgfAt(e.target);
    if (!hit) return;
    e.preventDefault();
    e.stopPropagation();
    imgfOpen(hit.id, hit.card);
  }, { capture: true, signal });
  const imgfAll = () => { for (const id of [...imgfCache.keys()]) imgfDrop(id); };
  addEventListener('pagehide', imgfAll, { signal });
  signal.addEventListener('abort', () => { document.querySelectorAll('.eo-imgf').forEach((x) => x.remove()); imgfAll(); });
  // Вкладку закрыли или ушли со страницы: картинки листов, рамку и таймеры отпускаем (вернулись из bfcache — листы
  // нарисуются заново: кэш пуст, полоски встанут в «жду»).
  const pdfDrop = () => { D.pdf.pdfQueue.length = 0; D.pdf.pdfClose(); D.pdf.pdfTrim(null); };
  addEventListener('pagehide', pdfDrop, { signal });
  signal.addEventListener('abort', () => {
    document.querySelectorAll('.eo-pdf, .eo-pdf-frame').forEach((x) => x.remove());
    pdfDrop();
  });
  D.imgf = {
    IMGF_NAME, imgfSeen, imgfRows, imgfAt,
  };
})();
