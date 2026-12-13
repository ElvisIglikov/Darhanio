// feat/bookmarks-4.js — закладки в ленте, часть 4 из 5: превью места при наведении на плитку и строку окна закладок — фрагмент ленты, снимок, имя.
// Распил-2 раздела «62. Закладки в ленте»; плитки — feat/bookmarks-3.js выше.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/39-html.css, css/59-bookmarks.css, css/62-bookmarks.css.
// Опоры: D.signal, D.t, feat/bookmarks-3.js (D.bm.bmLeft, D.bm.bmFragIdx),
//   feat/sync.js (D.sync.SYNC_SCROLLER, D.sync.SYNC_ROW), feat/bookmarks.js (D.bm.bmFind),
//   feat/html-2.js (D.hv.hvpPopCol), feat/html-tiles-view.js (D.hv.HVT_DELAY), feat/uizoom.js (D.uizoom.stripK).
// Зовут: feat/bm-manager.js ×8, feat/bookmarks-5.js ×3, feat/bookmarks.js ×2, feat/bookmarks-3.js ×2,
//   feat/viewer-2.js ×1, feat/bookmarks-2.js ×1.
// Отдаёт D.bm: bmShotMem, bmWhen, bmCapNo, bmFragMem, bmFragOf, bmFragNode, bmPeek, bmTip, bmShotGet, bmFragSave,
//   bmFragGet, bmBlob.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - превью и его хранилища (bmfrag:<id>, bmshot:<id> в IndexedDB расширения через фон, bg/blobs.js) — отдельно: своих слушателей при
//     загрузке нет, а окно закладок (feat/bm-manager.js) берёт отсюда bmPeek, bmFragNode, bmWhen. Ищешь «нет превью
//     при наведении», «в превью задвоились свёртки», «превью не той высоты» — здесь.
//   - место в DOM этого чата — превью строится из ленты сейчас (клон места и строк ниже); нет — сохранённый фрагмент,
//     потом снимок; ничего нет — только имя плашкой.
// Камни:
//   - снимок места: captureVisibleTab Chrome даёт только с activeTab — иначе фрагмент ленты, иначе имя (bmCapNo).
//   - фрагмент — разметка claude.ai с теневым DOM кода: в превью без скриптов, id, обработчиков и javascript:-ссылок
//     (bmFragNode), до 150 штук и 300 тыс. знаков.
// Проверка: tools/test/zones/zakladki/prevyu.js; подробно — docs/resheniya/zakladki.md.
// Образец вызова: D.bm.bmPeek(bm, location.pathname, { l, r, t, h }, плитка) — показать; D.bm.bmPeek(null) — убрать.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/59-bookmarks.css, css/62-bookmarks.css.
// Опоры: D.signal, feat/sync.js (D.sync.SYNC_SCROLLER, D.sync.SYNC_ROW), feat/html-2.js (D.hv.hvpPopCol),
//   feat/html.js (D.hv.HVT_DELAY), feat/uizoom.js (D.uizoom.stripK), feat/bookmarks-3.js (D.bm.bmFragIdx).
// Зовут: feat/bm-manager.js ×7, feat/bookmarks.js ×2, feat/bookmarks-3.js ×2, feat/viewer-2.js ×1,
//   feat/bookmarks-2.js ×1.
// Отдаёт D.bm: bmShotMem, bmWhen, bmCapNo, bmFragMem, bmFragOf, bmFragNode, bmPeek, bmTip, bmShotGet, bmFragSave,
//   bmFragGet.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const { bmFind, bmLeft } = D.bm;

  /* наведение на плитку
     (и на строку окна закладок, раздел 66) — крупное превью места: снимок при постановке (bmShot), у старых закладок — после
     первого перехода к ним (bmGo); снимка нет — живой фрагмент ленты (копия строки, место — на трети сверху), строки в
     ленте нет — имя целиком. Подпись — номер, имя, время. Плашки с обрезанным именем больше нет.

     место в DOM этого чата — превью строится из ленты сейчас (клон места и строк ниже), во всю колонку текста, как превью
     HTML; места в DOM нет — сохранённый фрагмент, потом снимок; ничего нет — только имя плашкой, без пояснений и
     подписи. */
  let bmTipT = 0, bmPrevEl = null, bmPrevRun = null, bmTipEl = null;
  signal.addEventListener('abort', () => { clearTimeout(bmTipT); bmPrevRun?.abort(); });
  function bmTip(b) {
    clearTimeout(bmTipT);
    if (!b) { bmPeek(null); return; }
    bmTipT = setTimeout(() => {
      if (!b.isConnected || !b.matches(':hover') || b.hasAttribute('data-eo-drag')) return;
      bmPeek(b.eoBm, location.pathname, () => bmTileBox(b), b);
    }, D.hv.HVT_DELAY);
  }
  function bmTileBox(b) {
    const r = b.getBoundingClientRect(), col = D.hv.hvpPopCol({ right: -Infinity });
    // Колонка слева — правее плитки: колонка текста, нет места — окно у плитки (до 520 px, как справа).
    if (b.closest('.eo-bmc') && bmLeft()) {
      const cl = col && Math.max(col.left, r.right + 10);
      return col && col.left + col.w - cl >= 320 ? { l: cl, r: col.left + col.w, t: col.top, h: col.h } : { l: r.right + 10, r: Math.min(innerWidth - 8, r.right + 530), t: r.top };
    }
    const cr = col && Math.min(col.left + col.w, r.left - 10);
    return col && cr - col.left >= 320 ? { l: col.left, r: cr, t: col.top, h: col.h } : { l: 8, r: r.left - 10, t: r.top };
  }
  // Превью нет — имя плашкой из-под плитки (как у плиток HTML, .eo-hvt-tip).
  function bmNameTip(b) {
    if (!b) { bmTipEl?.classList.remove('eo-on'); return; }
    if (!bmTipEl) {
      bmTipEl = document.createElement('div');
      bmTipEl.className = 'eo-hvt-tip eo-bm-tip';
      bmTipEl.setAttribute('aria-hidden', 'true');
      bmTipEl.append(document.createElement('b'));
      bmTipEl.firstChild.translate = false; // имя закладки — данные: смена языка его не переводит (kit/text.js)
      document.body.append(bmTipEl);
      signal.addEventListener('abort', () => bmTipEl?.remove());
    }
    bmTipEl.firstChild.textContent = b.eoBm.name;
    const r = b.getBoundingClientRect(), k = D.uizoom.stripK(); // плашка — в полосе: её единицы
    const lft = bmLeft() && !!b.closest('.eo-bmc'); // колонка слева: плашка раздвигается вправо, как у номеров HTML
    bmTipEl.classList.toggle('eo-bm-tip-l', lft);
    Object.assign(bmTipEl.style, lft
      ? { left: `${Math.round(r.left / k)}px`, right: 'auto', top: `${Math.round(r.top / k)}px`, height: `${Math.round(r.height / k)}px` }
      : { left: 'auto', right: `${Math.round((innerWidth - r.right) / k)}px`, top: `${Math.round(r.top / k)}px`, height: `${Math.round(r.height / k)}px` });
    bmTipEl.classList.add('eo-on');
  }
  const bmShotMem = new Map();
  /* r17-hranenie: снимки и фрагменты — в IndexedDB расширения через фон (bg/blobs.js), не в chrome.storage.local:
     10 МБ на всё расширение они забивали, и молча не записывались заметки и настройки. Ответ фона — объект или null. */
  const bmBlob = (msg) => new Promise((ok) => {
    try { chrome.runtime.sendMessage({ type: 'darhanio:blob', ...msg }, (r) => { void chrome.runtime.lastError; ok(r || null); }); } catch { ok(null); }
  });
  function bmShotGet(id) {
    if (bmShotMem.has(id)) return Promise.resolve(bmShotMem.get(id));
    return bmBlob({ get: [`bmshot:${id}`] }).then((r) => { const d = r?.v?.[`bmshot:${id}`]?.d || ''; if (d) bmShotMem.set(id, d); return d; });
  }
  const bmWhen = (t) => {
    const d = new Date(t), now = new Date();
    const hm = d.toLocaleTimeString(D.t('ru-RU', 'en-US'), { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === now.toDateString()) return D.t(`сегодня ${hm}`, `today ${hm}`);
    const y = new Date(now); y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return D.t(`вчера ${hm}`, `yesterday ${hm}`);
    return `${d.toLocaleDateString(D.t('ru-RU', 'en-US'), { day: 'numeric', month: 'short' })} ${hm}`;
  };
  /* Снимок экрана (captureVisibleTab) Chrome даёт только с activeTab (нажатие пункта расширения в меню Chrome, значка
     расширения) или <all_urls>; права на claude.ai мало — со своего меню и значка у сообщения снимков не было, превью
     показывало одно имя. Поэтому место хранится ещё и фрагментом ленты (bmFrag): разметка строки вокруг места (код — с
     теневым DOM), в превью рисуется стилями claude.ai, как в ленте. «bmfrag:<id>» в IndexedDB расширения (bmBlob), до 150. */
  let bmCapNo = false; // снимок экрана не дали (нет activeTab) — до пункта в меню Chrome не просим, окна не прячем
  const BMFRAG_MAX = 150, BMFRAG_SIZE = 300000;
  const bmFragMem = new Map();
  // только в копии, с сохранением
  // обёрток фото. У новых фрагментов — до подсчёта размера, у старых — при показе.
  function bmFromPhoto(root, img) {
    const range = document.createRange();
    range.setStart(root, 0);
    range.setEndBefore(img);
    range.deleteContents();
  }
  // Фрагмент — как снимок экрана: строка места и строки ленты ниже (до высоты превью 16:10),
  // каждая — своей обёрткой с классами строки; место помечено data-eo-bm-at.
  function bmFragOf(row, el) {
    if (!row?.isConnected) return null;
    // Вложенные строки уже входят в копию внешней. Она же содержит продолжение под фото,
    // даже если просмотрщик передал ближайшую к нему внутреннюю строку.
    const s = row.closest(D.sync.SYNC_SCROLLER);
    let outer = row;
    for (let up = row.parentElement?.closest(D.sync.SYNC_ROW); up && s?.contains(up); up = up.parentElement?.closest(D.sync.SYNC_ROW)) outer = up;
    if (el instanceof HTMLImageElement) row = outer;
    const rr = row.getBoundingClientRect();
    if (rr.width < 40) return null;
    const ser = (n) => {
      if (!n.getHTML || n instanceof HTMLTemplateElement) return n.innerHTML;
      try {
        const sr = [...n.querySelectorAll('*')].map((x) => x.shadowRoot).filter(Boolean);
        return n.getHTML({ shadowRoots: sr });
      } catch { return n.innerHTML; }
    };
    const wrap = (n, mark, content = ser(n)) => `<div class="${(typeof n.className === 'string' ? n.className : '').replace(/"/g, '&quot;')}"${mark ? ' data-eo-bm-at=""' : ''}>${content}</div>`;
    const at = el && el !== row && el.isConnected ? el : null;
    let h = '';
    if (at instanceof HTMLImageElement) {
      // В template не загружаются картинки и сохраняются шаблоны теневого DOM кода после фото.
      const copy = document.createElement('template');
      copy.innerHTML = ser(row);
      const i = [...row.querySelectorAll(at.localName)].indexOf(at);
      const img = copy.content.querySelectorAll(at.localName)[i];
      if (!img) return null;
      img.setAttribute('data-eo-bm-at', '');
      bmFromPhoto(copy.content, img);
      h = wrap(row, false, ser(copy));
    } else {
      at?.setAttribute('data-eo-bm-at', '');
      try { h = wrap(row, !at); } finally { at?.removeAttribute('data-eo-bm-at'); }
    }
    if (!h || h.length > BMFRAG_SIZE) return null;
    // Соседи — по месту на экране (лента виртуальная: в DOM — отрисованный кусок, порядок узлов не обязательно тот же).
    const rows = s ? [...s.querySelectorAll(D.sync.SYNC_ROW)].filter((r) => !r.parentElement?.closest(D.sync.SYNC_ROW))
      .map((r) => ({ r, q: r.getBoundingClientRect() })).filter((x) => x.q.height).sort((a, b) => a.q.top - b.q.top) : [];
    const i = rows.findIndex((x) => x.r === outer);
    // Высота — на окно ленты: превью у плитки во всю колонку текста (bmPeek), миниатюра окна берёт свою долю.
    const y0 = (at || row).getBoundingClientRect().top, need = Math.max(rr.width * 0.625, innerHeight);
    let after = '';
    // строк выше места не берём — превью начинается с отмеченного сообщения (как у фото).
    for (let j = i + 1; i >= 0 && j < rows.length && rows[j].q.top - y0 < need; j++) {
      const x = wrap(rows[j].r);
      if (h.length + after.length + x.length > BMFRAG_SIZE) break;
      after += x;
    }
    return { h: h + after, w: Math.round(rr.width), v: 2 };
  }
  function bmFragSave(id, row, el, f = bmFragOf(row, el)) {
    if (!f) return;
    bmFragMem.set(id, f);
    D.bm.bmFragIdx?.add(id);
    try {
      chrome.storage.local.get('bmfrag-index', (r) => {
        void chrome.runtime.lastError;
        const idx = [...(r?.['bmfrag-index'] || []).filter((x) => x !== id), id];
        const drop = idx.splice(0, Math.max(0, idx.length - BMFRAG_MAX));
        for (const x of drop) D.bm.bmFragIdx?.delete(x);
        bmBlob({ put: { [`bmfrag:${id}`]: f }, del: drop.map((x) => `bmfrag:${x}`) });
        chrome.storage.local.set({ 'bmfrag-index': idx }, () => void chrome.runtime.lastError);
      });
    } catch {}
  }
  function bmFragGet(id) {
    if (bmFragMem.has(id)) return Promise.resolve(bmFragMem.get(id));
    return bmBlob({ get: [`bmfrag:${id}`] }).then((r) => { const f = r?.v?.[`bmfrag:${id}`] || null; if (f) bmFragMem.set(id, f); return f; });
  }
  // Узел превью из фрагмента: без скриптов, рамок и обработчиков; inert — мышь и фокус мимо.
  function bmFragNode(f) {
    const box = document.createElement('div');
    box.className = 'eo-bm-prev-live';
    box.style.width = `${f.w}px`;
    const row = document.createElement('div');
    row.setAttribute('inert', '');
    try { row.setHTMLUnsafe(f.h); } catch { row.innerHTML = f.h; }
    const clean = (root) => {
      for (const x of root.querySelectorAll('script, iframe, object, embed, link, meta, base, form')) x.remove();
      for (const x of root.querySelectorAll('*')) {
        for (const a of [...x.attributes]) if (/^on/i.test(a.name) || a.name === 'id' || (/^(href|src|xlink:href|action)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) x.removeAttribute(a.name);
        if (x.shadowRoot) clean(x.shadowRoot);
      }
    };
    clean(row);
    const at = row.querySelector('[data-eo-bm-at]');
    if (at instanceof HTMLImageElement) {
      // Старый сборщик мог приложить вложенную строку ещё раз отдельной обёрткой без метки.
      // Снимаем только точную копию сразу за внешней строкой, до обрезки её начала.
      let outer = at;
      while (outer.parentElement !== row) outer = outer.parentElement;
      at.removeAttribute('data-eo-bm-at');
      for (const nested of outer.querySelectorAll(D.sync.SYNC_ROW)) {
        const next = outer.nextElementSibling;
        if (next && next.className === nested.className && next.childNodes.length === nested.childNodes.length &&
            [...nested.childNodes].every((n, i) => n.isEqualNode(next.childNodes[i]))) next.remove();
      }
      at.setAttribute('data-eo-bm-at', '');
      bmFromPhoto(row, at);
    } else if (at) {
      // Старые фрагменты несут строки выше места — превью начинаем с отмеченного сообщения.
      let outer = at;
      while (outer.parentElement !== row) outer = outer.parentElement;
      while (outer.previousSibling) outer.previousSibling.remove();
    }
    box.append(row);
    return box;
  }
  // area — полоса или функция её замера: { l, r } — края места (окно встаёт к правому), t — верх,
  // h — предел высоты колонки ленты. owner — плитка или строка окна: ушла мышь — превью не показываем.
  function bmPeek(bm, path, area, owner) {
    bmPrevRun?.abort();
    bmPrevEl?.classList.remove('eo-on');
    bmNameTip(null);
    if (!bm || signal.aborted) return;
    const run = bmPrevRun = new AbortController();
    const active = () => !run.signal.aborted && owner.isConnected && owner.matches(':hover, :focus-visible');
    // Место в DOM этого чата — фрагмент из ленты сейчас; сохранённого нет — сохранить.
    const x = path === location.pathname ? bmFind(bm) : null;
    const fx = x && bmFragOf(x.row, x.el);
    if (fx && !D.bm.bmFragIdx?.has(bm.id)) bmFragSave(bm.id, x.row, x.el, fx);
    Promise.all([fx || bmFragGet(bm.id), fx ? '' : bmShotGet(bm.id)]).then(([f, d]) => {
      if (!active()) return;
      // Удаление плитки в другой вкладке может не вызвать pointerleave.
      const watch = (update) => {
        const ro = new ResizeObserver(update);
        ro.observe(owner);
        run.signal.addEventListener('abort', () => ro.disconnect());
        return ro;
      };
      if (!f && !d) {
        // Показать нечего — без плашки с пояснением: у плитки имя, у строки окна ничего (имя в строке).
        if (owner.matches('.eo-bmt')) {
          bmNameTip(owner);
          watch(() => { if (!run.signal.aborted && !active()) bmPeek(null); });
        }
        return;
      }
      if (!bmPrevEl) {
        bmPrevEl = document.createElement('div');
        bmPrevEl.className = 'eo-bm-prev';
        bmPrevEl.setAttribute('aria-hidden', 'true');
        bmPrevEl.innerHTML = '<div class="eo-bm-prev-pic"></div>';
        document.body.append(bmPrevEl);
        signal.addEventListener('abort', () => bmPrevEl?.remove());
      }
      // высоту даёт сама
      // копия с учётом масштаба, окно её только ограничивает. После загрузки фото место меряем заново.
      const pic = bmPrevEl.firstChild;
      pic.replaceChildren();
      let at = null;
      if (f) {
        const live = bmFragNode(f);
        at = live.querySelector('[data-eo-bm-at]');
        pic.append(live);
        pic.setAttribute('data-kind', 'live');
      } else {
        const im = document.createElement('img');
        im.alt = '';
        im.src = d;
        pic.append(im);
        pic.setAttribute('data-kind', 'shot');
      }
      pic.scrollTop = 0;
      let scrolled = false;
      const place = () => {
        if (run.signal.aborted) return;
        if (!active()) { bmPeek(null); return; }
        // при сужении окна заново выбираем свободную сторону, не накрывая строку.
        let box = typeof area === 'function' ? area() : area;
        if (box.r - box.l < 200) {
          const r = owner.getBoundingClientRect(), above = r.top > innerHeight - r.bottom;
          box = { l: 8, r: innerWidth - 8, t: above ? 8 : r.bottom + 8, h: (above ? r.top : innerHeight - r.bottom) - 16 };
        }
        const maxW = Math.round(box.h != null ? box.r - box.l : Math.min(520, box.r - box.l));
        const W = Math.min(maxW, innerWidth - 16);
        const H = Math.min(box.h ?? innerHeight, innerHeight - 16);
        if (W < 200 || H <= 0) { bmPeek(null); return; }
        bmPrevEl.style.width = `${W}px`;
        if (f) pic.firstChild.style.zoom = Math.min(1, (W - 24) / f.w);
        pic.style.maxHeight = `${H}px`;
        if (!scrolled && at && !(at instanceof HTMLImageElement)) {
          const y = at.getBoundingClientRect().top - pic.getBoundingClientRect().top + pic.scrollTop;
          pic.scrollTop = Math.max(0, y - pic.clientHeight * 0.3);
        }
        const t = Math.max(8, Math.min(box.t, innerHeight - bmPrevEl.offsetHeight - 8));
        const l = Math.max(8, Math.min(box.r, innerWidth - 8) - W);
        Object.assign(bmPrevEl.style, { left: `${Math.round(l)}px`, top: `${Math.round(t)}px` });
        bmPrevEl.classList.add('eo-on');
      };
      watch(place).observe(pic.firstChild);
      addEventListener('resize', place, { signal: run.signal });
      // Сама копия мышь не ловит. Листаем над плиткой или строкой, на границе отдаём колесо списку.
      owner.addEventListener('wheel', (e) => {
        if (e.ctrlKey || !e.deltaY || !active()) return;
        const start = pic.scrollTop;
        pic.scrollTop += e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? pic.clientHeight : 1);
        if (pic.scrollTop !== start) { scrolled = true; e.preventDefault(); }
      }, { passive: false, signal: run.signal });
      place();
    });
  }
  Object.defineProperties(D.bm, Object.getOwnPropertyDescriptors({
    bmShotMem, bmWhen, get bmCapNo() { return bmCapNo; }, set bmCapNo(v$) { bmCapNo = v$; }, bmFragMem, bmFragOf,
    bmFragNode, bmPeek, bmTip, bmShotGet, bmFragSave, bmFragGet, bmBlob,
  }));
})();
