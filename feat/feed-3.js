// feat/feed-3.js — лента: фейд, полосы прокрутки, пути в ответах, разделители, плавное появление.
// Пила (tools/pila) из content.js: «59. Волнистые разделители — скрыть и ве…», «61. Плавное появление сообщений и карти…». Часть 3 из 3: порядок действий при загрузке (п. 2.3).
//
// Разделы: 61. Плавное появление сообщений и картинок.
// Стили: css/01-feed.css, css/20-feed.css, css/22-feed.css, css/24-tiles.css, css/49-feed.css, css/70-feed.css,
//   folds.css.
// Опоры: D.SEL, D.el, D.html, D.onStart, D.signal, D.t,
//   feat/feed-2.js (D.feed.setWaves, D.feed.wavesOn, D.feed.waveAt +9), feat/bookmarks.js (D.bm.bmAt, D.bm.BM_SVG),
//   kit/menu.js (D.menu.open, D.menu.svg), feat/bookmarks-2.js (D.bm.bmCtxAdd), kit/toast.js (D.ui.undoToast).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - плавное появление сообщений и картинок: только новое,
//     история появляется сразу.
//   - «Скрыть линии» — с отменой: линии возвращаются, та, на которой скрывали, — на том же месте экрана.
// Камни:
//   - новое отличаем от истории порогами: 1,5 с после открытия чата (AN_QUIET_MS), больше 3 строк пачкой (AN_BATCH),
//     «новая» строка живёт 120 с (AN_FRESH_MS) — меньше порог, и при открытии чата мигнёт вся история.
//   - скрытая линия (display: none) мест не занимает — её место у следующего блока ответа; отмена досдвигает ленту.
// Проверка: tools/test/zones/lenta/; подробно — docs/resheniya/lenta.md.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  /*
     Скрыть — плашка «Линии скрыты · Отменить» у самой линии (отмена возвращает линии, та стоит на прежнем месте экрана).
     Скрыты — правая кнопка там, где стояла линия (у первой строки ответа под ней), открывает то же меню с «Показать
     линии»; ещё — «Дополнительно» → «Показать линии» (themes-svoy.js) и «Линия со временем» → «Показывать». */
  // Скрытая линия (display: none) мест не занимает — её место у следующего за ней блока ответа (или у родителя).
  const hiddenWaveAt = (x, y) => [...document.querySelectorAll('[data-eo-wave]')].find((n) => {
    const r = (n.nextElementSibling || n.parentElement)?.getBoundingClientRect();
    return !!r?.width && x >= r.left && x <= r.right && y >= r.top - 24 && y <= Math.min(r.bottom, r.top + 16);
  });
  const feedScroller = (n) => n?.closest?.(D.SEL.scroller);
  // Отмена: линии видны, та, на которой скрывали, — на том же месте экрана (лента досдвигается на разницу).
  function wavesBack(node, top) {
    D.feed.setWaves(true);
    const sc = node?.isConnected && feedScroller(node);
    if (!sc) return;
    const now = node.getBoundingClientRect();
    if (now.height) sc.scrollTop += now.top - top;
  }
  addEventListener('contextmenu', (e) => {
    if (e.shiftKey || e.altKey || e.target.closest?.(`a, button, ${D.SEL.field}`)) return;
    const on = D.feed.wavesOn();
    // Скрытая линия: на выделенном тексте первой строки — меню Chrome («Копировать»), не наше.
    const wv = on ? D.feed.waveAt(e.clientX, e.clientY) : !String(getSelection?.() || '').trim() && hiddenWaveAt(e.clientX, e.clientY);
    if (!wv && !(on && D.feed.waveRawAt(e.target))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    // Меню движком (kit/menu.js, Р4.1). Цвета и ползунки меню не закрывают — свои строки (build) после пунктов;
    // галочка цвета — svg слева, как у пунктов движка; место под неё — и у «Скрыть линии» (checkSpace).
    // «Добавить закладку» — пунктом движка, как в меню картинок (feat/attach-menu.js): вставка bmCtxItem пришла бы без
    // места под галочку, значки встали бы в два столбца; по data-eo-bm-item она второй пункт не ставит.
    const svgOf = (s) => { const t = document.createElement('template'); t.innerHTML = s; return t.content.firstElementChild; };
    const bm = !!D.bm.bmAt(e.clientX, e.clientY, e.target); // то же условие, что у bmCtxOn (feat/bookmarks-2.js)
    const { el: m } = D.menu.open({ id: 'waves', at: { x: e.clientX, y: e.clientY }, head: D.t('Линия со временем', 'Time line'), checkSpace: true, items: [
      bm && { id: 'bm', icon: svgOf(D.bm.BM_SVG(false)), label: D.t('Добавить закладку', 'Add bookmark'), run: D.bm.bmCtxAdd }, bm && { sep: true },
      { id: 'waves', icon: svgOf(D.menu.svg(on ? '<path d="M3 3l14 14 M2 10c1.5-2 3-2 4.5 0s3 2 4.5 0 3-2 4.5 0"/>' : '<path d="M2 10c1.5-2 3-2 4.5 0s3 2 4.5 0 3-2 4.5 0"/>')),
        label: on ? D.t('Скрыть линии', 'Hide lines') : D.t('Показать линии', 'Show lines'), run: () => {
        if (!on) { wavesBack(wv, (wv.nextElementSibling || wv.parentElement).getBoundingClientRect().top); return; }
        const at = wv?.getBoundingClientRect() || new DOMRect(e.clientX, e.clientY, 1, 1);
        D.feed.setWaves(false);
        D.ui.undoToast(D.t('Линии скрыты', 'Lines hidden'), () => wavesBack(wv, at.top), 6, at.width > 400 ? new DOMRect(e.clientX, at.top, 1, at.height) : at);
      } },
      { sep: true },
    ], build: (box) => {
      box.append(D.el('div', { class: 'eo-ctx-sub' }, D.t('Цвет', 'Color')));
      for (const c of D.feed.WAVE_COLORS) {
        // галочка — та же, что у пунктов движка (svg.eo-ctx-mark, путь как MARK в kit/menu.js)
        const ck = D.el('svg', { class: 'eo-ctx-mark', viewBox: '0 0 24 24', width: 16, height: 16, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8',
          'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, D.el('path', { d: 'M5 12l5 5 9-10' }));
        const it = D.feed.waveColorItem('eo-ctx-item', c, ck);
        it.prepend(ck);
        box.append(it);
      }
      box.append(D.el('div', { class: 'eo-ctx-sep' }), D.feed.waveSliders());
    } });
    m?.querySelector('[data-eo-item="bm"]')?.setAttribute('data-eo-bm-item', '');
    D.feed.wavesSync();
    m?.querySelector('[data-eo-item="waves"]')?.focus({ preventScroll: true }); // фокус — на «Скрыть линии», как было, не на выбранный цвет
  }, { capture: true, signal });
  addEventListener('storage', (e) => { if ([D.feed.WAVES_OFF_KEY, D.feed.WAVES_COLOR_KEY, D.feed.WAVES_ALPHA_KEY, D.feed.WAVES_HUE_KEY, null].includes(e.key)) D.feed.wavesSync(); }, { signal });
  signal.addEventListener('abort', () => { html.removeAttribute('data-eo-waves-off'); html.removeAttribute('data-eo-waves-color'); html.style.removeProperty('--eo-wave-a'); html.style.removeProperty('--eo-wave-h'); });
  D.feed.wavesSync();

  /* ───────────── 61. Плавное появление сообщений и картинок ─────────────
     ответы «как с пистолета стреляют» — проявление дольше и без
     всплытия. Новая строка ленты (сообщение человека, ответ, инструмент) проявляется: AN_ROW_MS, только opacity через
     Web Animations — раскладку и прокрутку не трогает, после анимации на элементе ничего не остаётся; правки наших
     модулей внутри строки (свёртки, закладки) её не перезапускают — анимация на самой строке, а заменённую строку
     claude.ai (тот же ключ) не проявляем. Пока ответ пишется, новый абзац, пункт, код, картинка в нём — проявляются
     (AN_PART_MS); картинка новой строки, догрузившись позже, — тоже. Без анимации: история при открытии чата (новая лента или
     другой чат — первые 1,5 с и первая пачка; больше трёх строк разом), строки, которые виртуальная лента снова вставляет
     при прокрутке (ключ уже видели или ниже неё есть виденные), перерисовка куска (в той же пачке в этом родителе что-то
     удалено, узел переставлен, тот же текст новым узлом), «уменьшить движение». */
  const AN_ROW = '[data-testid="transcript-row"]';
  const AN_FEED = '[data-perf-region="transcript"]';
  const AN_PART = 'p, ul, ol, li, pre, .epitaxy-codeblock, h1, h2, h3, h4, h5, h6, table, tr, blockquote, img, details, hr';
  const AN_QUIET_MS = 1500; // после открытия чата — история, не новое
  const AN_FRESH_MS = 120e3; // столько живёт «новая» строка: внутри неё проявляем куски ответа и картинки
  const AN_ROW_MS = 240; // проявление новой строки (150–250 мс, заметно, но не тянется)
  const AN_PART_MS = 200; // проявление нового куска пишущегося ответа и догрузившейся картинки
  const AN_BATCH = 3; // больше новых строк одной пачкой — это история (открыли чат, догрузилось), не новое сообщение
  const anCalm = matchMedia('(prefers-reduced-motion: reduce)');
  const anFeeds = new WeakMap(); // лента → { chat, t0, seen: ключи строк, уже бывших в ней }
  const anFresh = new WeakMap(); // строка → когда появилась новой
  // Ключ строки: data-turn-key; без него — вид строки и номер (номер один на разные строки — вид их различает).
  const anKey = (r) => r.querySelector('[data-turn-key]')?.getAttribute('data-turn-key') || `${r.getAttribute('data-perf-row')}:${r.getAttribute('data-index')}`;
  const anMarker = (r) => r.getAttribute('data-perf-row') === 'marker';
  const anLive = (r) => r.getAttribute('data-perf-row-streaming') === 'true' || (anFresh.get(r) || 0) > Date.now() - AN_FRESH_MS;
  // Новая лента или другой чат в той же ленте — сначала тишина: это история.
  function anState(feed) {
    const chat = location.pathname;
    let st = anFeeds.get(feed);
    if (!st || st.chat !== chat) anFeeds.set(feed, (st = { chat, t0: Date.now(), seen: new Set() }));
    return st;
  }
  function anImg(img) {
    if (img.complete) return;
    img.addEventListener('load', () => { if (!anCalm.matches) img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: AN_PART_MS, easing: 'ease-out' }); }, { once: true });
  }
  function anRows(list) {
    const calm = anCalm.matches;
    // Перерисовка, а не дописали: React удаляет и вставляет разными записями одной пачки — смотрим всю пачку.
    // В родителе что-то удалено, узел просто переставлен или тот же текст вернулся новым узлом — не проявляем.
    const gone = new Set(), goneIn = new Set();
    let goneText;
    for (const m of list) {
      if (!m.removedNodes.length) continue;
      goneIn.add(m.target);
      for (const n of m.removedNodes) gone.add(n);
    }
    const born = new Map(); // лента → новые строки этой пачки (строка → ключ)
    for (const m of list) {
      for (const n of m.addedNodes) {
        if (n.nodeType !== 1 || !n.isConnected) continue;
        const row = n.parentElement?.closest(AN_ROW);
        if (!row) {
          const feed = n.closest(AN_FEED);
          if (!feed) continue;
          const seen = anState(feed).seen;
          for (const r of n.matches(AN_ROW) ? [n] : n.querySelectorAll(AN_ROW)) {
            const k = anKey(r);
            if (seen.has(k)) continue;
            if (!born.has(feed)) born.set(feed, new Map());
            born.get(feed).set(r, k);
          }
          continue;
        }
        if (calm || gone.has(n) || goneIn.has(m.target) || !anLive(row) || !n.matches(AN_PART)) continue;
        const t = n.textContent?.trim();
        // При выгрузке истории или смене чата не собираем текст тысяч снятых узлов ради анимации.
        if (t && gone.size) {
          goneText ||= new Set([...gone].map((el) => el.textContent?.trim()));
          if (goneText.has(t)) continue;
        }
        n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: AN_PART_MS, easing: 'ease-out' });
        if (n.tagName === 'IMG') anImg(n); else n.querySelectorAll('img').forEach(anImg);
      }
    }
    for (const [feed, rows] of born) {
      const st = anState(feed);
      const quiet = calm || Date.now() - st.t0 < AN_QUIET_MS || !st.seen.size || rows.size > AN_BATCH;
      // Пришла, а не подгрузилась прокруткой: ниже неё нет строк, виденных раньше (кроме «печатает…» — data-perf-row="marker",
      // она всегда последняя). Сообщение человека и «печатает…» приходят одной пачкой, ответ встаёт над «печатает…».
      const all = quiet ? [] : [...feed.querySelectorAll(AN_ROW)];
      for (const [r, k] of rows) {
        const i = all.indexOf(r);
        const old = i >= 0 && all.slice(i + 1).some((x) => !anMarker(x) && !rows.has(x) && st.seen.has(anKey(x)));
        if (i >= 0 && !old && !anMarker(r)) {
          anFresh.set(r, Date.now());
          r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: AN_ROW_MS, easing: 'ease-in-out' });
          r.querySelectorAll('img').forEach(anImg);
        }
        if (!anMarker(r)) st.seen.add(k);
      }
    }
  }
  const anMo = new MutationObserver(anRows);
  D.onStart(() => { anMo.observe(document.body, { childList: true, subtree: true }); });
  signal.addEventListener('abort', () => anMo.disconnect());
})();
