// feat/bookmarks-4.js — закладки в ленте, часть 4 из 5: превью места при наведении на плитку и строку окна закладок — фрагмент ленты, снимок, имя.
// Распил-2 раздела «62. Закладки в ленте»; плитки — feat/bookmarks-3.js выше.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/39-html.css, css/52-fullview.css, css/59-bookmarks.css, css/62-bookmarks.css.
// Опоры: D.signal, D.staticFragment, D.t, feat/bookmarks-3.js (D.bm.bmLeft, D.bm.bmFragIdx),
//   feat/sync.js (D.sync.SYNC_SCROLLER, D.sync.SYNC_ROW), feat/bookmarks.js (D.bm.bmFind),
//   feat/html-2.js (D.hv.hvpPopCol), feat/html-tiles-view.js (D.hv.HVT_DELAY), feat/uizoom.js (D.uizoom.stripK).
// Зовут: feat/bm-manager.js ×7, feat/bookmarks-5.js ×3, feat/bookmarks.js ×2, feat/bookmarks-3.js ×2,
//   feat/viewer-2.js ×1, feat/bookmarks-2.js ×1.
// Отдаёт D.bm: bmShotMem, bmWhen, bmCapNo, bmFragMem, bmFragOf, bmFragNode, bmPeek, bmTip, bmShotGet, bmFragSave,
//   bmFragGet, bmBlob.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - превью и его хранилища (bmfrag:<id>, bmshot:<id> в IndexedDB расширения через фон, bg/blobs.js) — отдельно: своих слушателей при
//     загрузке нет, а окно закладок (feat/bm-manager.js) берёт отсюда bmPeek, bmFragNode, bmWhen. Ищешь «нет превью
//     при наведении», «в превью задвоились свёртки», «превью не той высоты» — здесь.
//   - место в DOM этого чата — превью строится из ленты сейчас (клон места с соседями); нет — сохранённый фрагмент,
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

     место в DOM этого чата — превью строится из ленты сейчас (клон места с соседями), во всю колонку текста, как превью
     HTML; места в DOM нет — сохранённый фрагмент, потом снимок; ничего нет — только имя плашкой, без пояснений и
     подписи. */
  let bmTipT = 0, bmPrevEl = null, bmPrevFor = null, bmTipEl = null;
  function bmTip(b) {
    clearTimeout(bmTipT);
    if (!b) { bmPeek(null); return; }
    bmTipT = setTimeout(() => {
      if (!b.isConnected || !b.matches(':hover') || b.hasAttribute('data-eo-drag')) return;
      const r = b.getBoundingClientRect();
      // Колонка текста ленты (как превью HTML у плитки, hvpPopCol) левее плитки; нет её — окно у плитки.
      const col = D.hv.hvpPopCol({ right: -Infinity }), cr = col && Math.min(col.left + col.w, r.left - 10);
      let box = col && cr - col.left >= 320 ? { l: col.left, r: cr, t: col.top, h: col.h } : { l: 8, r: r.left - 10, t: r.top };
      // Колонка слева — правее плитки: колонка текста, нет места — окно у плитки (до 520 px, как справа).
      if (b.closest('.eo-bmc') && bmLeft()) {
        const cl = col && Math.max(col.left, r.right + 10);
        box = col && col.left + col.w - cl >= 320 ? { l: cl, r: col.left + col.w, t: col.top, h: col.h } : { l: r.right + 10, r: Math.min(innerWidth - 8, r.right + 530), t: r.top };
      }
      bmPeek(b.eoBm, location.pathname, box, b);
    }, D.hv.HVT_DELAY);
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
  // У фона по 150 снимков и фрагментов (bg/sys.js, bmFragSave). Вкладка переживает смену чатов
  // и вытеснение старых записей в других окнах — в памяти тоже держим не больше этого.
  const BM_PREV_MAX = 150, BMFRAG_SIZE = 300000;
  const bmShotMem = new Map(), bmFragMem = new Map();
  signal.addEventListener('abort', () => { clearTimeout(bmTipT); bmPrevFor = null; bmShotMem.clear(); bmFragMem.clear(); });
  /* r17-hranenie: снимки и фрагменты — в IndexedDB расширения через фон (bg/blobs.js), не в chrome.storage.local:
     10 МБ на всё расширение они забивали, и молча не записывались заметки и настройки. Ответ фона — объект или null. */
  const bmBlob = (msg) => new Promise((ok) => {
    try { chrome.runtime.sendMessage({ type: 'darhanio:blob', ...msg }, (r) => { void chrome.runtime.lastError; ok(r || null); }); } catch { ok(null); }
  });
  function bmShotGet(id) {
    if (bmShotMem.has(id)) return Promise.resolve(bmShotMem.get(id));
    return bmBlob({ get: [`bmshot:${id}`] }).then((r) => {
      const d = r?.v?.[`bmshot:${id}`]?.d || '';
      if (d && !signal.aborted) bmShotMem.set(id, d);
      if (bmShotMem.size > BM_PREV_MAX) bmShotMem.delete(bmShotMem.keys().next().value);
      return d;
    });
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
  // Фрагмент — как снимок экрана: строка места и соседние строки ленты (выше — треть, ниже — до высоты превью 16:10),
  // каждая — своей обёрткой с классами строки; место помечено data-eo-bm-at.
  function bmFragOf(row, el) {
    if (!row?.isConnected) return null;
    const rr = row.getBoundingClientRect();
    if (rr.width < 40) return null;
    const ser = (n) => {
      try {
        const sr = [...n.querySelectorAll('*')].map((x) => x.shadowRoot).filter(Boolean);
        return n.getHTML ? n.getHTML({ shadowRoots: sr }) : n.innerHTML;
      } catch { return n.innerHTML; }
    };
    const wrap = (n, mark) => `<div class="${(typeof n.className === 'string' ? n.className : '').replace(/"/g, '&quot;')}"${mark ? ' data-eo-bm-at=""' : ''}>${ser(n)}</div>`;
    const at = el && el !== row && el.isConnected ? el : null;
    at?.setAttribute('data-eo-bm-at', '');
    let h = '';
    try { h = wrap(row, !at); } finally { at?.removeAttribute('data-eo-bm-at'); }
    if (!h || h.length > BMFRAG_SIZE) return null;
    // Соседи — по месту на экране (лента виртуальная: в DOM — отрисованный кусок, порядок узлов не обязательно тот же).
    const s = row.closest(D.sync.SYNC_SCROLLER);
    const rows = s ? [...s.querySelectorAll(D.sync.SYNC_ROW)].map((r) => ({ r, q: r.getBoundingClientRect() })).filter((x) => x.q.height).sort((a, b) => a.q.top - b.q.top) : [];
    const i = rows.findIndex((x) => x.r === row);
    // Высота — на окно ленты: превью у плитки во всю колонку текста (bmPeek), миниатюра окна берёт свою долю.
    const y0 = (at || row).getBoundingClientRect().top, need = Math.max(rr.width * 0.625, innerHeight);
    let before = '', after = '';
    // Выше — строки, видные в верхней трети (по нижнему краю: длинный ответ прямо над местом — тоже сосед).
    for (let j = i - 1; j >= 0 && y0 - rows[j].q.bottom < need * 0.35; j--) {
      const x = wrap(rows[j].r);
      if (h.length + before.length + after.length + x.length > BMFRAG_SIZE) break;
      before = x + before;
    }
    for (let j = i + 1; i >= 0 && j < rows.length && rows[j].q.top - y0 < need; j++) {
      const x = wrap(rows[j].r);
      if (h.length + before.length + after.length + x.length > BMFRAG_SIZE) break;
      after += x;
    }
    return { h: before + h + after, w: Math.round(rr.width), v: 2 };
  }
  function bmFragSave(id, row, el, f = bmFragOf(row, el)) {
    if (!f || signal.aborted) return;
    bmFragMem.delete(id);
    bmFragMem.set(id, f);
    if (bmFragMem.size > BM_PREV_MAX) bmFragMem.delete(bmFragMem.keys().next().value);
    D.bm.bmFragIdx?.add(id);
    try {
      chrome.storage.local.get('bmfrag-index', (r) => {
        void chrome.runtime.lastError;
        const idx = [...(r?.['bmfrag-index'] || []).filter((x) => x !== id), id];
        const drop = idx.splice(0, Math.max(0, idx.length - BM_PREV_MAX));
        for (const x of drop) { D.bm.bmFragIdx?.delete(x); bmFragMem.delete(x); }
        bmBlob({ put: { [`bmfrag:${id}`]: f }, del: drop.map((x) => `bmfrag:${x}`) });
        chrome.storage.local.set({ 'bmfrag-index': idx }, () => void chrome.runtime.lastError);
      });
    } catch {}
  }
  function bmFragGet(id) {
    if (bmFragMem.has(id)) return Promise.resolve(bmFragMem.get(id));
    return bmBlob({ get: [`bmfrag:${id}`] }).then((r) => {
      const f = r?.v?.[`bmfrag:${id}`] || null;
      if (f && !signal.aborted) bmFragMem.set(id, f);
      if (bmFragMem.size > BM_PREV_MAX) bmFragMem.delete(bmFragMem.keys().next().value);
      return f;
    });
  }
  // Узел превью из фрагмента: без скриптов, рамок и обработчиков; inert — мышь и фокус мимо.
  function bmFragNode(f) {
    const box = document.createElement('div');
    box.className = 'eo-bm-prev-live';
    box.style.width = `${f.w}px`;
    const row = document.createElement('div');
    row.setAttribute('inert', '');
    row.append(D.staticFragment(f.h));
    box.append(row);
    return box;
  }
  // Превью закладки bm (чат path) в полосе box: { l, r } — левый и правый край места (окно встаёт к правому), t — верх,
  // h — высота (колонка ленты у плитки; нет — 16:10). owner — плитка или строка окна: ушла мышь — превью не показываем.
  function bmPeek(bm, path, box, owner, frag, shot) {
    if (!bm) { bmPrevFor = null; bmPrevEl?.classList.remove('eo-on'); bmNameTip(null); return; }
    const W = Math.round(box.h ? box.r - box.l : Math.min(520, box.r - box.l));
    if (W < 200) { bmPeek(null); return; }
    bmPrevFor = owner;
    // Место в DOM этого чата — фрагмент из ленты сейчас; сохранённого нет — сохранить.
    const x = path === location.pathname ? bmFind(bm) : null;
    const fx = x && bmFragOf(x.row, x.el);
    if (fx && !D.bm.bmFragIdx?.has(bm.id)) bmFragSave(bm.id, x.row, x.el, fx);
    Promise.all([fx || frag || bmFragGet(bm.id), fx ? '' : shot || bmShotGet(bm.id)]).then(([f, d]) => {
      if (bmPrevFor !== owner || !owner.isConnected || !owner.matches(':hover, :focus-visible')) return;
      if (!f && !d) {
        // Показать нечего — без плашки с пояснением: у плитки имя, у строки окна ничего (имя в строке).
        bmPrevEl?.classList.remove('eo-on');
        if (owner.matches('.eo-bmt')) bmNameTip(owner);
        return;
      }
      bmNameTip(null);
      if (!bmPrevEl) {
        bmPrevEl = document.createElement('div');
        bmPrevEl.className = 'eo-bm-prev';
        bmPrevEl.setAttribute('aria-hidden', 'true');
        bmPrevEl.innerHTML = '<div class="eo-bm-prev-pic"></div>';
        document.body.append(bmPrevEl);
        signal.addEventListener('abort', () => bmPrevEl?.remove());
      }
      const pic = bmPrevEl.firstChild, H = box.h ? Math.round(box.h) : Math.round(W * 0.625);
      bmPrevEl.style.width = `${W}px`;
      pic.style.height = `${H}px`;
      pic.replaceChildren();
      if (f) {
        // Фрагмент ленты в её ширину, уменьшен под превью с полями 12 px; место закладки — на трети сверху
        // (выше нечего показать — место у верха, тоже с полем).
        const P = 12, k = Math.min(1, (W - 2 * P) / f.w);
        const live = bmFragNode(f);
        pic.append(live);
        pic.setAttribute('data-kind', 'live');
        const at = live.querySelector('[data-eo-bm-at]');
        const y = at ? at.getBoundingClientRect().top - live.getBoundingClientRect().top : 0;
        const sh = Math.round(Math.max(0, y - (H / k) * 0.3));
        Object.assign(live.style, { left: `${Math.round((W - f.w * k) / 2)}px`, top: sh ? '0' : `${P}px`, transform: `scale(${k}) translateY(${-sh}px)` });
      } else {
        const im = document.createElement('img');
        im.alt = '';
        im.src = d;
        pic.append(im);
        pic.setAttribute('data-kind', 'shot');
      }
      const place = () => {
        if (bmPrevFor !== owner) return;
        const t = box.h ? box.t : Math.max(8, Math.min(box.t, innerHeight - bmPrevEl.offsetHeight - 8));
        Object.assign(bmPrevEl.style, { left: `${Math.round(box.r - W)}px`, top: `${Math.round(t)}px` });
        bmPrevEl.classList.add('eo-on');
      };
      const im = pic.querySelector('img');
      if (im && !im.complete) im.decode().then(place, place); else place();
    });
  }
  Object.defineProperties(D.bm, Object.getOwnPropertyDescriptors({
    bmShotMem, bmWhen, get bmCapNo() { return bmCapNo; }, set bmCapNo(v$) { bmCapNo = v$; }, bmFragMem, bmFragOf,
    bmFragNode, bmPeek, bmTip, bmShotGet, bmFragSave, bmFragGet, bmBlob,
  }));
})();
