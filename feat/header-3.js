// feat/header-3.js — кнопки шапки, свой × вкладки, папка проекта и заголовок чата.
// Пила (tools/pila) из content.js: «43. Папка проекта у названия чата». Часть 3 из 4: порядок действий при загрузке (п. 2.3).
//
// Разделы: 11в. «Новое окно».
// Стили: css/11-header.css, css/15-header.css, css/19-header.css, css/28-header.css, css/40-header.css,
//   css/60-header.css.
// Опоры: D.SEL, D.html, D.onStart, D.signal, D.step, D.t,
//   feat/header.js (D.header.titleOff, D.header.folderNow, D.header.tabX +1),
//   feat/header-2.js (D.header.dockBarHit, D.header.folderMenu), kit/toast.js (D.ui.toast),
//   core/loop.js (D.loop.schedule).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - правая кнопка по названию чата — меню шапки D.header.folderMenu; в правой панели и при скрытом названии
//     — по всей шапке, иначе вернуть название было бы негде; с Shift или Option — обычное меню Chrome; в рейке
//     полного просмотра значок папки своего меню не открывает.
//   - «Новое окно» (раздел 11в): кнопка — копия палитры «Оформления» со своим значком, рядом с ней везде, где
//     палитра; нажатие — тот же чат в новом окне Chrome (window.open с popup и noopener: свой процесс, размер этого окна,
//     сдвиг 32 px). Шаг цикла newWinButton — после themeButton.
// Камни:
//   - кнопка встаёт перед всей цепочкой палитры (× вкладки, «Тема назад»), иначе соседи переставлялись бы каждый кадр;
//     в строке правой панели уступает закреплённым виджетам (D.header.nwTight).
//   - двойной щелчок — одно окно (NW_GAP, 800 мс).
// Проверка: tools/test/zones/shapka/ (novoe-okno, shapka).
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal } = D;
  addEventListener('contextmenu', (e) => {
    if (e.shiftKey || e.altKey) return; // с Shift/Option — обычное меню Chrome
    // Рейка полного просмотра: значок папки там — как соседние кнопки, без своего меню; папка и заголовок — в «•••» → «Оформление чата».
    if (html.classList.contains('eo-full') && e.target.closest?.('.eo-folder')) return;
    let h2 = e.target.closest?.(`${SEL.title} h2`);
    // в правой панели — по всей шапке (шрифт и размер панели), кроме кнопок, ссылок и полей.
    // название скрыто — и без панели по всей шапке (иначе вернуть его было бы негде).
    if (!h2 && (html.classList.contains('eo-dock') || D.header.titleOff()) && !e.target.closest?.('button, a')) h2 = e.target.closest?.(SEL.title)?.querySelector('h2');
    if (!h2 && html.classList.contains('eo-dock') && D.header.dockBarHit(e)) h2 = document.querySelector(`${SEL.title} h2`);
    if (!h2 || e.target.closest(D.SEL.field)) return;
    const f = D.header.folderNow();
    e.preventDefault();
    e.stopImmediatePropagation();
    D.header.folderMenu(f, e.clientX, e.clientY);
  }, { capture: true, signal });

  /* ───────────── 11в. «Новое окно» ─────────────

     Кнопка в шапке — копия палитры «Оформления» (вид родных кнопок шапки, как «Весь экран», feat/fullview.js fsView) со
     своим значком: окно с плюсом. Нажатие (щелчок, Enter, пробел) — этот же чат в новом окне Chrome: window.open с popup
     (окно без вкладок, как окно-приложение), размер — как у этого окна, сдвиг 32 px вправо и вниз (видно, что окно новое);
     noopener — свой процесс: тяжёлый чат в двух окнах не делит один поток. Живой стенд 15.12: отдельное окно типа popup
     с одной вкладкой, размер как у этого (не вкладка; window.toolbar.visible у него всё равно true — сценарий судит по
     chrome.windows). Двойной щелчок — одно окно (NW_GAP).
     Есть везде, где палитра: шапка чата, строка кнопок правой панели (поле сбоку), столбик полного просмотра. Место —
     левее палитры и её спутников (× вкладки, стрелка «Тема назад»): у них свой порядок (tabCloseButton, themeBackBtn,
     палитра — перед «Панелью активности»), кнопка встаёт перед всей цепочкой — иначе соседи переставлялись бы каждый кадр.
     Правой кнопкой — меню Chrome, как у «Весь экран» (своего меню нет). */
  const NW_GAP = 800; // мс: второй щелчок раньше — то же нажатие
  let nw = null, nwAt = -Infinity;
  function nwIcon() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    // 16 px в рамке 20 — как «Весь экран» и кружка «Не засыпать»
    const at = { width: 16, height: 16, viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' };
    for (const [k, v] of Object.entries(at)) svg.setAttribute(k, v);
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', 'M4.5 3.5h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2zM2.5 7h15M10 9.5v5M7.5 12h5');
    svg.append(p);
    return svg;
  }
  function newWindow() {
    const now = performance.now();
    if (now - nwAt < NW_GAP) return;
    nwAt = now;
    const f = `popup,noopener,width=${Math.round(outerWidth)},height=${Math.round(outerHeight)},left=${Math.round(screenX + 32)},top=${Math.round(screenY + 32)}`;
    try { open(location.href, '_blank', f); } catch { D.ui.toast(D.t('Новое окно не открылось', 'New window didn’t open')); }
  }
  function newWinButton() {
    const b = document.querySelector('.eo-theme');
    if (!b?.parentElement) { if (nw?.isConnected) nw.remove(); return; }
    for (const x of document.querySelectorAll('.eo-newwin')) if (x !== nw) x.remove();
    if (!nw || nw.dataset.cls !== b.className) {
      nw?.remove();
      nw = b.cloneNode(true);
      for (const a of [...nw.attributes]) if (!['type', 'class', 'data-cds', 'data-cds-icon-only', 'data-cds-ghost'].includes(a.name)) nw.removeAttribute(a.name);
      nw.dataset.cls = b.className;
      nw.classList.replace('eo-theme', 'eo-newwin');
      nw.type = 'button';
      (nw.querySelector(D.SEL.bmIcon) || nw).replaceChildren(nwIcon()); // значок — опора закладок (feat/bookmarks.js), как «Весь экран»
      nw.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); newWindow(); });
    }
    let at = b;
    for (let p = at.previousElementSibling; p && (p === D.header.tabX || p.classList.contains('eo-theme-back')); p = at.previousElementSibling) at = p;
    if (nw.nextElementSibling !== at) { at.before(nw); D.loop.schedule(); }
    // в строке панели уступает закреплённым виджетам (feat/header.js, nwTight); в шапке чата и столбике — всегда
    const tight = !!D.header.nwTight && !!nw.closest('[data-eo-tb-end]');
    if ((nw.style.display === 'none') !== tight) { nw.style.display = tight ? 'none' : ''; D.loop.schedule(); }
    const tip = D.t('Новое окно', 'New window'); // язык сменили без перезагрузки — подпись тоже
    if (nw.dataset.eoTip !== tip) { nw.dataset.eoTip = tip; nw.setAttribute('aria-label', tip); }
  }
  signal.addEventListener('abort', () => { nw?.remove(); nw = null; });
  D.onStart(() => D.step('newWinButton', newWinButton, { after: 'themeButton' }));
})();
