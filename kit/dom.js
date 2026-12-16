// kit/dom.js — мелкие помощники для своих элементов (D.el, D.q, D.wait, D.esc) и реестр значков D.icon (Р2.2).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.signal.
// Зовут: kit/win.js ×4, kit/menu.js ×3, feat/themes-first.js ×3, kit/menu-inject.js ×2, feat/nav-newtab.js ×2,
//   feat/html-2.js ×2, feat/pole-menu.js ×2, feat/video-feed.js ×2, feat/ext.js ×2, feat/uizoom.js ×1,
//   feat/annot-panel.js ×1, kit/toast.js ×1, feat/viewer-6.js ×1, feat/viewer-8.js ×1, feat/theme-menu.js ×1,
//   feat/themes-menu.js ×1, feat/html.js ×1, feat/html-panel.js ×1, feat/html-tiles-view.js ×1, feat/html-menu.js ×1,
//   feat/html-win.js ×1, feat/html-monitor.js ×1, feat/fonts.js ×1, feat/video.js ×1, feat/uizoom-2.js ×1,
//   feat/modes.js ×1, feat/mic.js ×1, feat/ochered.js ×1, feat/shot-dubl.js ×1, feat/feed-3.js ×1,
//   feat/feed-polya.js ×1, feat/bookmarks-2.js ×1, feat/bookmarks-4.js ×1, feat/bm-manager.js ×1, feat/chatday.js ×1,
//   feat/select-2.js ×1, feat/select-3.js ×1.
// Отдаёт D: el, q, wait, esc, staticFragment, icon, motion, popIn.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - одна сборка элемента вместо десятка своих `mk`/`el` по файлам (план распила, п. 3.3); своих `mk` у зон не
//     осталось, D.el и соседей зовут 39 модулей (поимённо — «Зовут» выше).
//   - слушатели из D.el (`onclick: fn`) — с D.signal: после автообновления старая копия молчит (правило модуля 6).
//   - D.wait по истечении срока или при отмене копии отвечает null, а не ошибкой: ждущему не нужен catch.
//   - значок — всегда новый узел: один узел в двух местах DOM переехал бы из первого во второе.
// Камни:
//   - D.icon.add: занятое имя — ошибка в консоль, значок не меняется (две зоны с одним именем).
//   - D.icon.add списком — один <path> (D.icon.pathD, r22-ikonki): части отдельными путями при полупрозрачном цвете
//     ярче на пересечениях; svg строкой — тоже одним path, если части одного вида (обводка без заливки).
//   - svg строкой разбирает DOMParser (без innerHTML); строка — только своя, не текст страницы.
//   - D.wait держит свой MutationObserver до ответа: ждать долго — шагом цикла D.step (r2-cikl), не D.wait.
// Проверка: tools/test/kit/yadro/.
// Образец вызова:
//   const b = D.el('button', { class: 'eo-x', 'aria-label': D.T.close, onclick: close }, D.icon('close'));
//   D.icon.add('close', ['M6 6l12 12', 'M18 6L6 18']);          // пути d в рамке 24×24, обводка currentColor
//   const row = await D.wait('[data-testid="transcript-row"]', { timeout: 3000 });  // null — не дождались
//   list.innerHTML = `<b>${D.esc(name)}</b>`;
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SVG_TAGS = new Set(['svg', 'path', 'g', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon', 'defs', 'use', 'title']);
  const el = (tag, props, ...kids) => {
    const e = SVG_TAGS.has(tag) ? document.createElementNS(SVG_NS, tag) : document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class' || k === 'className') e.setAttribute('class', v);
      else if (k === 'text') e.textContent = v;
      else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) e.style.setProperty(p.startsWith('--') ? p : p.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()), x);
      else if (k === 'dataset') Object.assign(e.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v, { signal });
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const x of kids.flat(Infinity)) if (x != null && x !== false) e.append(x instanceof Node ? x : String(x));
    return e;
  };
  const q = (sel, root = document) => root.querySelector(sel);
  const WAIT_MS = 5000;
  const wait = (what, { timeout = WAIT_MS, root = document.documentElement } = {}) => new Promise((done) => {
    const test = typeof what === 'function' ? what : () => root.querySelector(what); // строка — ищем внутри root
    const now = () => { try { return test() || null; } catch { return null; } };
    const first = now();
    if (first || signal.aborted) { done(first); return; }
    let mo = null, timer = 0;
    const end = (x) => { mo?.disconnect(); clearTimeout(timer); signal.removeEventListener('abort', onAbort); done(x); };
    const onAbort = () => end(null);
    mo = new MutationObserver(() => { const x = now(); if (x) end(x); });
    mo.observe(root, { childList: true, subtree: true, attributes: true });
    timer = setTimeout(() => end(now()), timeout);
    signal.addEventListener('abort', onAbort);
  });
  const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  // Копии ленты и панелей из хранилища. В template скрипты, рамки и картинки ещё не активны.
  // Теневое дерево кода восстанавливаем только после той же очистки, что прошла сама строка.
  function staticFragment(markup) {
    const tpl = document.createElement('template');
    tpl.innerHTML = markup;
    const clean = (root) => {
      for (const x of root.querySelectorAll('*')) {
        if (/^(?:script|iframe|object|embed|link|meta|base|form|foreignObject|animate\w*|set)$/i.test(x.localName)) { x.remove(); continue; }
        if (x.localName === 'template') {
          const host = x.parentElement;
          if (x.content && host && !host.shadowRoot && x.getAttribute('shadowrootmode') === 'open') {
            clean(x.content);
            try { host.attachShadow({ mode: 'open' }).append(x.content); } catch { x.replaceWith(x.content.textContent); continue; }
          }
          x.remove();
          continue;
        }
        if (x.localName === 'style' && root === tpl.content) { x.remove(); continue; }
        for (const a of [...x.attributes]) {
          if (/^on|^(id|name|is|href|xlink:href|srcset|srcdoc|action|formaction|form|autofocus|poster|background|ping)$/i.test(a.name)) x.removeAttributeNode(a);
          if (a.name === 'src' && !(x.localName === 'img' && /^(?:\/(?![\/\\])|(?:blob:)?https:\/\/claude\.ai\/|data:image\/)/i.test(a.value.replace(/[\t\n\r]/g, '')))) x.removeAttributeNode(a);
        }
      }
    };
    clean(tpl.content);
    return tpl.content;
  }
  const icons = new Map(); // имя → образец <svg>
  const icon = (name) => {
    const s = icons.get(name);
    if (!s) { console.error(`Darhanio: D.icon('${name}') — нет такого значка (D.icon.add)`); return null; }
    return s.cloneNode(true);
  };
  // Части значка — одним путём (r22-bloknot): цвет строк claude.ai полупрозрачный, а отдельные <path> ложатся друг
  // на друга — пересечения ярче. Часть с «m» — после «M0 0»: m в середине пути считается от конца прошлой части.
  icon.pathD = (ds) => ds.map((d) => (/^\s*m/.test(d) ? 'M0 0' + d : d)).join(' ');
  icon.add = (name, svg) => {
    if (icons.has(name)) { console.error(`Darhanio: D.icon.add — имя «${name}» уже занято`); return; }
    let s = null;
    if (Array.isArray(svg)) {
      s = el('svg', { viewBox: '0 0 24 24', width: 16, height: 16, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
        el('path', { d: icon.pathD(svg) }));
    } else if (svg instanceof Element) s = svg.cloneNode(true);
    else if (typeof svg === 'string') {
      /* строка без xmlns (набор D.menu.SVG) в разборе XML — <svg> вне пространства SVG: значок 0×0, «Удалить» в
         меню своей темы выходил без корзины. xmlns дописываем; не SVG после разбора — ошибка, как у битой строки. */
      const doc = new DOMParser().parseFromString(/^\s*<svg\b[^>]*\sxmlns=/.test(svg) ? svg : svg.replace(/^\s*<svg\b/, `<svg xmlns="${SVG_NS}"`), 'image/svg+xml');
      if (doc.documentElement?.localName === 'svg' && doc.documentElement.namespaceURI === SVG_NS && !doc.getElementsByTagName('parsererror').length) s = document.importNode(doc.documentElement, true);
    }
    if (!s) { console.error(`Darhanio: D.icon.add('${name}') — нужен <svg>: строкой, узлом или списком путей`); return; }
    icons.set(name, s);
  };
  /* Появление всплывающего (r17-anim) — один вид на класс, время и кривая — токены css/00-tokens.css (там же
     «уменьшить движение»: время 0 — видно сразу). motion(kind): { duration, easing } — 'pop' меню, подменю, подсказки;
     'win' окна; 'fly' перелёт окна в док; число — своё время элемента в мс (плашки, окна HTML…), при «уменьшить
     движение» 0 (r18-rm). popIn(el, kind, dir): 'menu' — проявление и увеличение (как @keyframes eo-pop-in), 'sub' — сдвиг к родителю (dir 1 — подменю слева, −1 — справа), 'win' — окно. */
  const motion = (kind = 'pop') => {
    const cs = getComputedStyle(document.documentElement);
    const v = cs.getPropertyValue(`--eo-${typeof kind === 'number' ? 'pop' : kind}-dur`).trim(), ms = (parseFloat(v) || 0) * (v.endsWith('ms') ? 1 : 1000);
    return { duration: typeof kind === 'number' ? ms && kind : ms, easing: cs.getPropertyValue('--eo-pop-ease').trim() || 'ease-out' };
  };
  const popIn = (el, kind = 'menu', dir = 1) => {
    const cs = getComputedStyle(document.documentElement);
    const from = kind === 'sub' ? `translateX(${dir * (parseFloat(cs.getPropertyValue('--eo-pop-dx')) || 0)}px)`
      : `scale(${parseFloat(cs.getPropertyValue(kind === 'win' ? '--eo-win-scale' : '--eo-pop-scale')) || 1})`;
    return el.animate([{ opacity: 0, transform: from }, { opacity: 1, transform: 'none' }], motion(kind === 'win' ? 'win' : 'pop'));
  };
  Object.assign(D, { el, q, wait, esc, staticFragment, icon, motion, popIn });
})();
