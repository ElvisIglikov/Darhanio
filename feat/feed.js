// feat/feed.js — лента: фейд, полосы прокрутки, пути в ответах, разделители, плавное появление.
// Пила (tools/pila) из content.js: «Фейд ленты сверху и снизу», «14. Полосы прокрутки загораются при про…», «51. Полные пути в ответах — кликабельные». Часть 1 из 3: порядок действий при загрузке (п. 2.3).
//
// Разделы: Фейд ленты сверху и снизу; 14. Полосы прокрутки загораются при прокрутке и гаснут;
//   51. Полные пути в ответах — кликабельные.
// Стили: css/01-feed.css, css/20-feed.css, css/22-feed.css, css/49-feed.css, css/70-feed.css.
// Опоры: D.SEL, D.shown, D.signal, feat/html.js (D.hv.HV_SCOPE).
// Зовут: feat/feed-2.js ×1.
// Отдаёт D.feed: lentaFade, pathCode.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - фейд ленты снизу — в цвет поля, сверху тоже; потом в 2+
//     раза мягче — не увеличивать.
//   - полосы прокрутки видны, только пока крутишь, потом плавно гаснут — как в macOS; угасание 0,6 с, как у
//     остальных.
//   - полные пути в ответах кликабельны; открытие — по правилам HTML-просмотра.
// Камни:
//   - фейд наш (CSS 25), родного нет; у элементов с фейдом краёв claude.ai (CSS 27) угасание — здесь.
// Проверка: tools/test/zones/lenta/; подробно — docs/resheniya/lenta.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, shown, signal } = D;

  /* ───────────── Фейд ленты сверху и снизу ─────────────
     claude.ai тянет ленту
     под поле ввода и под шапку, поэтому фейд по краю ленты прятался под ними (а в режимах без поля сбоку его не было
     вовсе). Меряем, на сколько поле и шапка заходят на ленту, — маска CSS 25 кончается ровно у верха поля и у низа шапки.
     Поле сбоку (в правой панели) или шапки нет — 0, фейд у самого края ленты. */
  let fadeSig = '';
  function lentaFade() {
    const sc = document.querySelector('.epitaxy-chat-panel [data-epitaxy-behind-title-bar="scroller"]');
    if (!sc) return;
    const s = sc.getBoundingClientRect();
    const over = (e) => {
      const r = e && shown(e) ? e.getBoundingClientRect() : null;
      return r && r.width > 1 && r.height > 1 && r.left < s.right - 1 && r.right > s.left + 1 && r.top < s.bottom && r.bottom > s.top ? r : null;
    };
    const pr = over([...document.querySelectorAll(SEL.prompt)].find(shown));
    const tb = over(document.querySelector(SEL.title));
    const half = s.height / 2;
    const b = pr ? Math.round(Math.max(0, Math.min(half, s.bottom - pr.top))) : 0;
    const t = tb ? Math.round(Math.max(0, Math.min(half, tb.bottom - s.top))) : 0;
    const sig = `${t}/${b}`;
    if (sig === fadeSig && sc.style.getPropertyValue('--eo-fade-b')) return;
    fadeSig = sig;
    sc.style.setProperty('--eo-fade-t', `${t}px`);
    sc.style.setProperty('--eo-fade-b', `${b}px`);
  }

  /* ───────────── 14. Полосы прокрутки загораются при прокрутке и гаснут ─────────────
     как обычные полосы macOS — видны только пока крутишь, потом плавно гаснут.
     Свои тонкие полосы (CSS, раздел 27) macOS сам не прячет, поэтому метим прокручиваемый элемент атрибутом:
     data-eo-scrolling — крутим сейчас, data-eo-scrolled — крутили (для плавного угасания). Только атрибуты. */
  const scrollTimers = new WeakMap();
  addEventListener('scroll', (e) => {
    const el = e.target === document ? document.scrollingElement : e.target;
    if (!(el instanceof Element)) return;
    if (!el.hasAttribute('data-eo-scrolling')) el.setAttribute('data-eo-scrolling', '');
    if (!el.hasAttribute('data-eo-scrolled')) el.setAttribute('data-eo-scrolled', '');
    clearTimeout(scrollTimers.get(el));
    scrollTimers.set(el, setTimeout(() => {
      el.removeAttribute('data-eo-scrolling');
      // У элементов с фейдом краёв claude.ai (CSS 27) угасание — здесь: 0,6 с, как у остальных.
      if (/scroll-fade-[xy]/.test(el.getAttribute('class') || '')) el.animate([{ '--eo-sb': 1 }, { '--eo-sb': 0 }], { duration: 600, delay: 100, easing: 'ease-out', fill: 'backwards' });
    }, 700));
  }, { capture: true, passive: true, signal });

  /* ───────────── 51. Полные пути в ответах — кликабельные ─────────────
     Путь ~/… (/private/…, /tmp/…, /Volumes/…) в строчном `code` ленты: подчёркнут при
     наведении, клик — вкладка Chrome рядом (файл — сам файл, папка — её список, .md — страница просмотра), как «Новая
     вкладка» у HTML. Finder расширению Chrome не открыть — папку показывает Chrome. Хвост «:строка» отбрасываем. */
  const PATH_RE = /^(\/(?:Users|private|tmp|Volumes|Applications|opt)\/[^\s`'"<>]*?)(?::\d+(?::\d+)?)?$/;
  const pathCode = (t) => {
    const c = t instanceof Element && t.closest(`${D.hv.HV_SCOPE} code`);
    if (!c || c.closest('pre, a, [contenteditable="true"]') || c.closest(SEL.prompt)) return null;
    const m = PATH_RE.exec(c.textContent.trim());
    return m ? { c, path: m[1].replace(/\/$/, '') || '/' } : null;
  };
  D.feed = {
    lentaFade, pathCode,
  };
})();
