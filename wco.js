// wco.js — окно-приложение claude.ai без полосы заголовка: подменённый манифест с window-controls-overlay и отступы.
// Подробно: окно-приложение claude.ai без полосы заголовка.
// • Полосу у окна-приложения Chrome убирает сам — режим Window Controls Overlay: в заголовке появляется кнопка-шеврон
//   «Скрыть строку заголовка», страница поднимается на место полосы, светофор и кнопки Chrome лежат поверх неё.
//   Шеврон есть, только если манифест сайта просит display_override: ["window-controls-overlay"]; claude.ai не просит.
// • Подменяем ссылку <link rel="manifest">: тот же манифест claude.ai (id, имя, иконки — те же, адреса абсолютные), плюс
//   display_override. Chrome сверяет манифест при каждой загрузке страницы и молча обновляет установленное приложение.
//   Подмена — до первого чтения манифеста (document_start): иначе Chrome то снимал бы режим, то ставил при каждой загрузке.
//   Готовый манифест помним в localStorage — со второй загрузки подмена мгновенная; свежий собираем каждый раз.
// • Расширение удалили — Chrome при следующей загрузке видит манифест claude.ai и возвращает обычную полосу.
// • Отступы под светофор и кнопки Chrome в этом режиме — content.css, раздел 63.
// Опоры: — (D.* нет: document_start, раньше core/ns.js); navigator.windowControlsOverlay, <link rel="manifest">
//   claude.ai, localStorage darhanio.wco-manifest (готовый манифест).
// Зовут: Chrome по манифесту — content_scripts на claude.ai, document_start (вместе с zoom.js).
// Отдаёт: на страницу — ссылка манифеста (data:, метка data-eo-wco-src), html[data-eo-wco], data-eo-wco-pad и
//   --eo-wco-l / --eo-wco-r у строки под светофором и кнопками Chrome (рисует CSS, раздел 63).
// Почему так:
//   - полосу убирает сам Chrome (режим Window Controls Overlay), но только если манифест сайта просит
//     display_override: ["window-controls-overlay"] — подменяем ссылку на тот же манифест claude.ai с этим полем.
//   - подмена — до первого чтения манифеста (document_start): иначе Chrome то снимал бы режим, то ставил.
//   - строку под светофором ищем по месту, не по классам: сверху у claude.ai то левое меню, то вкладки панели, то шапка.
// Камни:
//   - id манифеста считается от start_url: адреса делаем абсолютными, без start_url не трогаем — иначе Chrome счёл бы
//     приложение другим.
//   - сборка не вышла — ставим манифест claude.ai как есть; расширение удалили — Chrome вернёт обычную полосу сам.
//   - wco.js не оживляется при автообновлении: его копия единственная (слушает окно до перезагрузки вкладки), resize
//     в белом списке стенда оживления (tools/test/lib/ozhivlenie.js).
//   - блок между метками dev (html[data-eo-wco-test] — полоса как будто скрыта) вырезает сборка магазина.
// Проверка: tools/test/run.js --only ozhivlenie; на стенде — окно-приложение claude.ai, шеврон «Скрыть строку
//   заголовка».
(() => {
  const CACHE = 'darhanio.wco-manifest', SRC = 'data-eo-wco-src';
  const abs = (u, base) => new URL(u, base).href;
  function build(text, base) {
    const m = JSON.parse(text);
    if (!m || typeof m.start_url !== 'string') return null; // без start_url id зависит от страницы — не трогаем
    m.start_url = abs(m.start_url, base);
    if (typeof m.id === 'string') m.id = abs(m.id, m.start_url); // id считается от start_url — тот же, что у claude.ai
    if (typeof m.scope === 'string') m.scope = abs(m.scope, base);
    const fix = (list, k) => { for (const x of Array.isArray(list) ? list : []) if (x && typeof x[k] === 'string') x[k] = abs(x[k], base); };
    fix(m.icons, 'src'); fix(m.screenshots, 'src'); fix(m.shortcuts, 'url'); fix(m.protocol_handlers, 'url'); fix(m.file_handlers, 'action');
    for (const s of Array.isArray(m.shortcuts) ? m.shortcuts : []) fix(s?.icons, 'src');
    if (m.share_target && typeof m.share_target.action === 'string') m.share_target.action = abs(m.share_target.action, base);
    const od = Array.isArray(m.display_override) ? m.display_override.filter((d) => d !== 'window-controls-overlay') : [];
    m.display_override = ['window-controls-overlay', ...od];
    return 'data:application/manifest+json;charset=utf-8,' + encodeURIComponent(JSON.stringify(m));
  }
  const readCache = (src) => { try { const c = JSON.parse(localStorage.getItem(CACHE)); return c?.src === src ? c.url : null; } catch { return null; } };
  const busy = new Set();
  const put = (src, url) => { // ссылок могло стать несколько или claude.ai пересоздал свою — ставим всем с этим источником
    for (const l of document.querySelectorAll(`link[${SRC}]`)) if (l.getAttribute(SRC) === src && l.getAttribute('href') !== url) l.setAttribute('href', url);
  };
  function refresh(link, src) {
    if (busy.has(src)) return;
    busy.add(src);
    fetch(src, { credentials: link.crossOrigin === 'use-credentials' ? 'include' : 'omit' })
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(r.status))))
      .then((text) => {
        const url = build(text, src);
        if (!url) throw new Error('no start_url');
        try { localStorage.setItem(CACHE, JSON.stringify({ src, url })); } catch { /* хранилище закрыто */ }
        put(src, url);
      })
      .catch(() => put(src, src)) // не вышло — манифест claude.ai как есть
      .finally(() => busy.delete(src));
  }
  function take() {
    for (const link of document.querySelectorAll('link[rel~="manifest" i]')) {
      const href = link.getAttribute('href');
      const mine = link.hasAttribute(SRC) && (href === null || href.startsWith('data:') || href === link.getAttribute(SRC));
      if (mine) continue;
      const src = link.href; // claude.ai поставил (или вернул) свою ссылку
      link.setAttribute(SRC, src);
      const cached = readCache(src);
      if (cached) link.setAttribute('href', cached); else link.removeAttribute('href'); // без href манифеста нет, пока не соберём
      refresh(link, src);
    }
  }
  const mo = new MutationObserver(take);
  mo.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['href', 'rel'] });
  take();
  // Ссылка — в <head> разметки: после разбора следим только за head (вся страница меняется слишком часто).
  document.addEventListener('DOMContentLoaded', () => {
    mo.disconnect();
    take();
    if (document.head) mo.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ['href', 'rel'] });
  }, { once: true });

  // Полоса скрыта: светофор (слева) и кнопки Chrome (справа) лежат поверх верхней строки страницы. Ту строку, что под
  // ними, сдвигаем внутрь: data-eo-wco-pad="l" / "r" и отступы --eo-wco-l / --eo-wco-r (content.css, раздел 63). Какая
  // строка — по месту, а не по классам: у claude.ai сверху то левое меню, то вкладки панели, то шапка чата. Свёрнутое
  // левое меню (плавающая кнопка) двигает сам claude.ai по своей переменной — её ставит CSS при html[data-eo-wco].
  const wco = navigator.windowControlsOverlay;
  const html = document.documentElement;
  let geom = () => (wco?.visible ? wco.getTitlebarAreaRect() : null);
  // ── dev:start проверка на стенде без окна: html[data-eo-wco-test="x,y,ш,в"] — как будто полоса скрыта
  const geomReal = geom;
  geom = () => { const t = html.dataset.eoWcoTest?.split(',').map(Number); return t?.length === 4 ? new DOMRect(...t) : geomReal(); };
  // ── dev:end
  const PAD = 'data-eo-wco-pad';
  const scrolled = (e) => { // лента и списки прокручиваются под строку — их не трогаем
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (a.scrollHeight > a.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(a).overflowY)) return true;
    return false;
  };
  const row = (x, y, side) => { // самая глубокая строка у этого угла окна: не кнопка (шире 120) и не вся колонка (ниже 90)
    for (const e of document.elementsFromPoint(x, y)) {
      if (e === html || e === document.body) break;
      const r = e.getBoundingClientRect();
      const edge = side === 'l' ? r.left <= 16 : r.right >= innerWidth - 16;
      if (edge && r.top <= 10 && r.bottom <= 90 && r.width >= 120 && !scrolled(e)) return e;
    }
    return null;
  };
  let raf = 0, pageMo = null;
  function layout() {
    raf = 0;
    const g = geom();
    const want = new Map(); // элемент → «l», «r» или «l r»
    html.toggleAttribute('data-eo-wco', !!(g && g.height));
    if (g && g.height) {
      const l = g.x, r = Math.max(0, innerWidth - g.x - g.width), y = g.y + g.height / 2;
      html.style.setProperty('--eo-wco-l', `${l}px`);
      html.style.setProperty('--eo-wco-r', `${r}px`);
      if (l > 0) { const e = row(l / 2, y, 'l'); if (e) want.set(e, 'l'); }
      if (r > 0) { const e = row(innerWidth - r / 2, y, 'r'); if (e) want.set(e, want.has(e) ? 'l r' : 'r'); }
    } else {
      html.style.removeProperty('--eo-wco-l');
      html.style.removeProperty('--eo-wco-r');
    }
    for (const e of document.querySelectorAll(`[${PAD}]`)) if (!want.has(e)) e.removeAttribute(PAD);
    for (const [e, v] of want) if (e.getAttribute(PAD) !== v) e.setAttribute(PAD, v);
    // страница перестраивается (меню свернули, открыли панель) — смотрим снова, пока полоса скрыта
    if (g && !pageMo && document.body) {
      pageMo = new MutationObserver(() => soon());
      pageMo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'data-collapsed', 'hidden'] });
    } else if (!g && pageMo) { pageMo.disconnect(); pageMo = null; }
  }
  const soon = () => { if (!raf) raf = requestAnimationFrame(layout); };
  wco?.addEventListener('geometrychange', soon);
  addEventListener('resize', soon);
  // ── dev:start
  new MutationObserver(soon).observe(html, { attributes: true, attributeFilter: ['data-eo-wco-test'] });
  // ── dev:end
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', soon, { once: true }); else soon();
})();
