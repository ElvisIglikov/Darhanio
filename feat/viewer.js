// feat/viewer.js — просмотр картинок = редактор, галерея, масштаб, настройки просмотра.
// Пила (tools/pila) из content.js: «16. Картинки поля ввода: просмотр = ред…». Часть 1 из 2: порядок действий при загрузке (п. 2.3).
//
// Разделы: 16. Картинки поля ввода: просмотр = редактор.
// Стили: css/25-menu.css, css/30-viewer.css, css/38-toast.css, css/44-viewer.css.
// Опоры: D.html, D.sidePane, D.signal, D.t, core/store-2.js (D.store.lookGet, D.store.lookSet),
//   feat/viewer-3.js (D.viewer.relayout, D.viewer.layoutViewer), feat/viewer-8.js (D.viewer.numVw, D.viewer.numMenu),
//   feat/context-2.js (D.context.wait), feat/dock.js (D.dock.paneBox), feat/viewer-2.js (D.viewer.sess),
//   feat/themes-2.js (D.themes.hasChromeStore), feat/viewer-4.js (D.viewer.zoomReset), kit/menu.js (D.menu.open),
//   feat/viewer-5.js (D.viewer.goViewer).
// Зовут: feat/viewer-3.js ×16, feat/viewer-5.js ×6, feat/viewer-7.js ×6, feat/video.js ×6, feat/viewer-2.js ×5,
//   feat/viewer-6.js ×5, feat/viewer-8.js ×4, feat/themes-2.js ×2, feat/viewer-4.js ×1, core/store.js ×1,
//   feat/watchdog.js ×1, feat/html-2.js ×1.
// Отдаёт D.viewer: TILE, ANNOTATE, until, CHEVRON, CROSS, DISK, SHARE, SLIDERS, SLIDE_MS, MODE_KEY, ICON_LEFT,
//   ICON_FULL, wantLeft, rightPanelWidth, applyViewMode, VW_KEY, vwLayout, vwLayoutOff, VW_FREE, vwInsets, vwFit,
//   vwPad, vwLayoutAt, vwMenu, STAR_KEY, starMove, galToggle, galBuild, galMark, galFit, cmpImg, cmpOff.
// Пишет в чужое: D.viewer.sess.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - один просмотрщик для чата и поля ввода: все места
//     открытия — одним путём; «общий только вид» двух просмотрщиков отвергнут как половина решения.
//   - плитка в поле открывает сразу родной редактор claude.ai, наша лента — поверх; режим «слева» оставляет правую
//     панель с полем живой: смотришь, рисуешь и тут же печатаешь отзыв.
//   - раскладка панелей — правой кнопкой (места 1–4), по умолчанию справа: там поле ввода. Копия в chrome.storage
//     (как вид просмотра) вернёт раскладку и звёзды, если claude.ai почистит своё хранилище.
// Камни:
//   - картинки вложений — TILE (ряд или полка вложений поля): сменит claude.ai
//     разметку — наш просмотр по ним не откроется.
//   - без eo-dock (панель внизу) узлов правой панели может не быть: раньше падало на getBoundingClientRect, и
//     просмотрщик не достраивался.
//   - для проверок, не мёртвое: D.viewer.VW_FREE — его читает только юнит; модули не читают — не убирать.
// Проверка: tools/test/zones/prosmotr/; подробно — docs/resheniya/prosmotr.md.
(() => {
  const D = globalThis.Darhanio;
  const { html, sidePane, signal } = D;

  /* ───────────── 16. Картинки поля ввода: просмотр = редактор ─────────────
     Нажал плитку в поле ввода — сразу родной редактор claude.ai, поверх него наша лента:
     внизу ‹ «1 из 3» ›, видна только текущая картинка на чёрном (соседние — за краем, въезжают при листании); листают
     ← →, ‹ ›, жест по тачпаду влево-вправо; жест вниз — закрыть (0.6.64; ↓ убрана в 0.6.77).
     По центру — настоящая картинка редактора (на ней сразу рисуешь) или наша копия, если перелистнул:
     тогда первое нажатие на инструмент незаметно переоткрывает редактор с этой картинкой (сверху копии ленты и панели)
     и нажимает тот же инструмент. Затемнение — один наш слой под окнами на всё время просмотра (CSS 33), у окон claude.ai
     своего нет, поэтому при смене окон ничего не мигает. Перед листанием сохраняем рисунок. */
  const TILE = ':is(.epitaxy-attachment-row, .epitaxy-prompt [data-cds-composer-attachments-row]) [data-cds="MessageAttachmentsImage"]';
  const ANNOTATE = ['Аннотировать изображение', 'Annotate image'];
  const until = async (ok, ms = 1500) => { for (let t = 0; t < ms && !ok(); t += 25) await D.context.wait(25); return ok(); };
  const CHEVRON = '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5"/></svg>';
  const CROSS = '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15"/></svg>';
  const DISK = '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M4 5a1 1 0 0 1 1-1h8.6L16 6.4V15a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z M7 4v3.5h5.5V4M6.5 16v-4.5h7V16"/></svg>';
  const SHARE = '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3v10M6.5 6.5 10 3l3.5 3.5M6 9H5a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1h-1"/></svg>';
  const SLIDERS = '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M3 6h7M14 6h3M3 14h3M10 14h7 M10 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0z M6 14a2 2 0 1 0 4 0a2 2 0 1 0-4 0z"/></svg>';
  const SLIDE_MS = 240;
  /* Режим «слева»: просмотр занимает всё левее
     правой панели, а правая панель с полем ввода не затемнена и работает (claude.ai пускает в поле при открытом
     редакторе, проверено). Кнопка рядом с ✕, режим запоминаем. Правая панель закрыта — как обычно, на весь экран. */
  const MODE_KEY = 'darhanio.viewMode';
  const ICON_LEFT = '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M12.5 4v12"/></svg>';
  const ICON_FULL = '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8V4h4M16 8V4h-4M4 12v4h4M16 12v4h-4"/></svg>';
  // поле внизу — значок окна с полосой снизу, не сбоку.
  const ICON_UP = '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M6 2.5h8a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2z M4 13.5h12"/></svg>';
  const wantLeft = () => D.store.lookGet(MODE_KEY) !== 'full';
  // Ширина правой панели от её левой линии до края окна; 0 — панели нет (тогда только «на весь экран»).
  function rightPanelWidth() {
    // Без eo-dock (панель внизу) было false?.getBoundingClientRect() — ошибка, и просмотрщик не достраивался.
    const p = html.classList.contains('eo-dock') ? sidePane() : null;
    const r = p ? D.dock.paneBox(p) : null;
    return r && r.width > 120 && r.left > 200 ? Math.round(innerWidth - r.left) : 0;
  }
  /* поле внизу (правой панели нет) — второй режим
     «над полем»: просмотр до верха поля ввода, поле светлое и работает. Высота от верха поля до низа окна; 0 — поля нет. */
  function fieldGap() {
    const r = document.querySelector(D.SEL.prompt)?.getBoundingClientRect();
    return r && r.height > 20 && r.top > 200 && r.top < innerHeight ? Math.round(innerHeight - r.top + 8) : 0;
  }
  /* — затемнение и снизу, а в нём дыра по
     карточке поля (самый крупный узел поля с фоном), углы — её скругление. */
  /* Панель рисования — одна линия. Панель сверху —
     кнопки «Поделиться ⛶ ✕» по её середине; внизу или нет — как в CSS. */
  function alignCtrl() {
    const s = D.viewer.sess, ctrl = s?.overlay?.querySelector(':scope > .eo-vw-ctrl');
    if (!ctrl) return;
    ctrl.style.removeProperty('top');
    // у поля — панель редактора, у просмотра чата — её копия s.bar (D.viewer.vwBarEl; 0.8.651 брал только редактор — мимо)
    const tb = D.viewer.vwBarEl?.(s)?.getBoundingClientRect(), c = ctrl.getBoundingClientRect();
    // Только панель-полоса сверху: боковая (справа, слева) высокая, её середина — середина экрана; ряд уезжал вниз, ✕
    // под её значки, картинка садилась мельче (проверка вида 19.12: y 16 → 436, картинка 57 % → 36 %).
    if (!tb?.height || !c.height || tb.width <= tb.height || tb.top > innerHeight / 2 || c.top > innerHeight / 2) return;
    const top = parseFloat(getComputedStyle(ctrl).top) + tb.top + tb.height / 2 - (c.top + c.height / 2);
    if (top >= 0) ctrl.style.top = `${Math.round(top)}px`;
  }
  function fieldHole() {
    const p = document.querySelector(D.SEL.prompt);
    if (!p) return '';
    let best = null, area = 0;
    for (const e of [p, ...p.querySelectorAll('div, form, fieldset')]) {
      const r = e.getBoundingClientRect(), a = r.width * r.height;
      if (a <= area || r.height < 30) continue;
      const bg = getComputedStyle(e).backgroundColor;
      if (!bg || bg === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(bg)) continue;
      best = { r, k: parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0 }; area = a;
    }
    if (!best) return '';
    const { r: { left: x, top: y, width: w, height: h }, k } = best, c = Math.min(k, w / 2, h / 2);
    return `path(evenodd, "M0 0H${innerWidth}V${innerHeight}H0Z M${x + c} ${y}H${x + w - c}A${c} ${c} 0 0 1 ${x + w} ${y + c}V${y + h - c}A${c} ${c} 0 0 1 ${x + w - c} ${y + h}H${x + c}A${c} ${c} 0 0 1 ${x} ${y + h - c}V${y + c}A${c} ${c} 0 0 1 ${x + c} ${y}Z")`;
  }
  function applyViewMode() {
    const w = D.viewer.sess ? rightPanelWidth() : 0;
    const left = !!D.viewer.sess && wantLeft() && w > 0;
    const g = D.viewer.sess && !w ? fieldGap() : 0;
    const up = !!D.viewer.sess && wantLeft() && g > 0;
    if (left) html.style.setProperty('--eo-vw-right', `${w}px`);
    if (up) html.style.setProperty('--eo-vw-bottom', `${g}px`);
    const hole = up ? fieldHole() : '';
    if (hole) html.style.setProperty('--eo-vw-hole', hole); else html.style.removeProperty('--eo-vw-hole');
    html.classList.toggle('eo-vw-left', left);
    html.classList.toggle('eo-vw-up', up);
    if (D.viewer.sess?.mode) {
      D.viewer.sess.mode.hidden = !w && !g;
      D.viewer.sess.mode.innerHTML = left || up ? ICON_FULL : g ? ICON_UP : ICON_LEFT;
      D.viewer.sess.mode.title = left || up ? D.t('На весь экран', 'Full screen') : g ? D.t('Над полем ввода', 'Above the input') : D.t('Сдвинуть влево', 'Dock left');
      D.viewer.sess.mode.setAttribute('aria-label', D.viewer.sess.mode.title);
    }
    applyVwLayout();
    requestAnimationFrame(() => requestAnimationFrame(alignCtrl));
    for (const ms of [250, 700]) setTimeout(alignCtrl, ms); // панель встаёт с опозданием (появление, копия чата)
    return left;
  }
  signal.addEventListener('abort', () => { html.classList.remove('eo-vw-left', 'eo-vw-up', 'eo-vw-tight'); html.style.removeProperty('--eo-vw-right'); html.style.removeProperty('--eo-vw-bottom'); html.style.removeProperty('--eo-vw-hole'); vwLayoutOff(); });
  /* Раскладка просмотра. Правая кнопка по панели рисования, ✕-кнопкам, масштабу или ‹ N из M › — меню мест
     (vwMenu); занятое место — обмен. Хранится одна на все чаты (LOOK_SHARED). На html — data-eo-vw-* (CSS 33); сбоку
     панель вертикальная. Углы картинку теснят по высоте: она не заходит под них (vwInsets). */
  const VW_KEY = 'darhanio.vwLayout';
  /* своя
     раскладка у широкого окна (h) и у высокого (v) — в том же ключе { h, v }; по умолчанию у широкого панель рисования
     справа, у высокого — внизу, в ряду масштаба (мельче, если не влезает). Старая плоская запись — не берём. */
  const VW_DEFS = { h: { draw: 'right', ctrl: 'tr', zoom: 'bl', nav: 'br' }, v: { draw: 'bottom', ctrl: 'tr', zoom: 'bl', nav: 'br' } };
  const VW_DEF = VW_DEFS.h; // набор ключей
  const vwOri = () => (innerHeight > innerWidth ? 'v' : 'h');
  const vwAll = () => { let v = null; try { v = JSON.parse(D.store.lookGet(VW_KEY) || 'null'); } catch {} return v && (v.h || v.v) && !v.draw ? v : {}; };
  const VW_CORN = ['tl', 'tr', 'bl', 'br'];
  const VW_PLACES = { draw: ['top', 'left', 'right', 'bottom'], ctrl: VW_CORN, zoom: VW_CORN, nav: ['top', 'bottom', ...VW_CORN] };
  const VW_NAMES = { get top() { return D.t('Сверху', 'Top'); }, get left() { return D.t('Слева', 'Left'); }, get right() { return D.t('Справа', 'Right'); }, get bottom() { return D.t('Снизу', 'Bottom'); }, get tl() { return D.t('Слева сверху', 'Top left'); }, get tr() { return D.t('Справа сверху', 'Top right'); }, get bl() { return D.t('Слева снизу', 'Bottom left'); }, get br() { return D.t('Справа снизу', 'Bottom right'); } };
  function vwLayout() {
    const ori = vwOri(), v = vwAll()[ori], def = VW_DEFS[ori];
    const L = { ...def };
    for (const k in L) if (VW_PLACES[k].includes(v?.[k])) L[k] = v[k];
    return Object.keys(L).some((k) => Object.keys(L).some((o) => o !== k && L[o] === L[k])) ? { ...def } : L; // испорчена — по умолчанию
  }
  // Место занято другим — тот встаёт на прежнее место этого (не может — на первое свободное своё).
  function vwPut(k, p) {
    const L = vwLayout(), old = L[k], other = Object.keys(L).find((o) => o !== k && L[o] === p);
    L[k] = p;
    if (other) L[other] = VW_PLACES[other].includes(old) ? old : VW_PLACES[other].find((q) => !Object.values(L).includes(q));
    vwSave(L);
  }
  // Копия в chrome.storage (как вид просмотра): вернёт раскладку и звёзды, если claude.ai почистит своё хранилище.
  function vwSave(L) {
    const all = vwAll();
    if (L) all[vwOri()] = L; else delete all[vwOri()];
    const x = Object.keys(all).length ? JSON.stringify(all) : null;
    D.store.lookSet(VW_KEY, x);
    try { if (D.themes.hasChromeStore()) (x ? chrome.storage.local.set({ [VW_KEY]: x }) : chrome.storage.local.remove(VW_KEY)).catch(() => {}); } catch {}
  }
  // Выбранная сторона и галочка в меню должны совпадать при любой высоте.
  function applyVwLayout() {
    if (!D.viewer.sess) return;
    const L = vwLayout();
    for (const k in L) if (html.getAttribute(`data-eo-vw-${k}`) !== L[k]) html.setAttribute(`data-eo-vw-${k}`, L[k]);
  }
  // Раскладку сменили (меню, другая вкладка): с редактором — relayout, после отправки (редактора нет) — сразу.
  function vwRelayout() {
    const s = D.viewer.sess;
    if (!s?.overlay) return;
    D.viewer.zoomReset(s);
    if (s.ed) D.viewer.relayout(); else { applyViewMode(); if (s.kept) D.viewer.layoutViewer(false); }
  }
  addEventListener('storage', (e) => { if (e.key === VW_KEY || e.key === null) vwRelayout(); }, { signal }); // выбор в другой вкладке
  function vwLayoutOff() {
    html.classList.remove('eo-vw-cmp'); // сравнение (галерея превью ниже)
    for (const k in VW_DEF) html.removeAttribute(`data-eo-vw-${k}`);
    for (const k of ['t', 'r', 'b', 'l']) html.style.removeProperty(`--eo-vw-p${k}`);
    for (const v of ['--eo-vw-bz', '--eo-vw-tz', '--eo-vw-bx']) html.style.removeProperty(v); // мельче и сдвиг панели (layoutViewer)
  }
  /* Поля картинки {t, r, b, l}: 16 у края и столько же от панели — сверху и снизу отступ одинаковый: панель рисования
     сверху и снизу — её отступ (12, узко во втором ряду — 56), высота и 16; сбоку — 16 у края, её ширина и 16 до
     картинки (было 12 — ближе, чем к краю); углы и ‹ N из M › по центру (номер, ✕-кнопки, масштаб, счётчик —
     по видимому прямоугольнику) — их ряд и 16.
     Те же числа — padding окна редактора (CSS 33, --eo-vw-p*) и предел сдвига (zoomLim). W × H — область просмотра. */
  const VW_FREE = 24; // px: свободная зона не меньше — иначе поля ужимаются (окно ниже ~200 px), CSS и сдвиг не в минус
  function vwInsets(tight, bar, W, H) {
    const d = html.getAttribute('data-eo-vw-draw') || 'top';
    const p = { t: 16, r: 16, b: 16, l: 16 };
    const row = bar?.width ? (tight ? 56 : 12) + Math.round(Math.min(bar.width, bar.height) || 36) + 16 : 0;
    if (!bar?.width) { /* после отправки редактора нет — и полосы панели нет */ } else if (d === 'top') p.t = row;
    else if (d === 'bottom') p.b = row;
    else p[d[0]] = Math.round(bar.width + 32);
    // (снимки 256 → 258): крупно, но целиком в свободной зоне — не под кнопками в углах. Ряд угла сверху
    // отнимает высоту до своего низа + 16, снизу — от своего верха + 16 (как отступ от края). Скрытые (hidden,
    // display: none — номер выключен, счётчик у одного снимка) места не берут; opacity и visibility у них — только
    // проявление и подмена редактора (css/14-annot.css), кнопка на месте — место за ней.
    const s = D.viewer.sess, ol = s?.overlay?.getBoundingClientRect();
    if (ol?.height) {
      D.viewer.numVw(); // номер слева вверху — на своём месте до замера
      for (const el of [s.numEl, ...s.overlay.querySelectorAll(':scope > :is(.eo-vw-ctrl, .eo-vw-zgrp, .eo-vw-nav)')]) {
        const r = el && !el.hidden ? el.getBoundingClientRect() : null;
        if (!r?.width) continue;
        if (r.top + r.height / 2 < ol.top + ol.height / 2) p.t = Math.max(p.t, Math.round(r.bottom - ol.top + 16));
        else p.b = Math.max(p.b, Math.round(ol.bottom - r.top + 16));
      }
    }
    // Низкое или узкое окно: снимок вписывается в то, что осталось между кнопками, даже мельче прежних 160 × 200 (как
    // картинка окна редактора — CSS 33 без нижнего предела); меньше VW_FREE — поля ужимаются поровну по доле.
    for (const [a, b, size] of [['t', 'b', H], ['l', 'r', W]]) {
      if (!(size > 0) || p[a] + p[b] <= size - VW_FREE) continue;
      const k = Math.max(0, size - VW_FREE) / (p[a] + p[b]);
      p[a] = Math.floor(p[a] * k); p[b] = Math.floor(p[b] * k);
    }
    return p;
  }
  // Размер и центр снимка «вписать» (layoutViewer): целиком в зоне без полей, не крупнее своего размера (100 %).
  function vwFit(nw, nh, pad, W, H) {
    const k = Math.min(Math.max(1, W - pad.l - pad.r) / nw, Math.max(1, H - pad.t - pad.b) / nh, 1);
    return { w: nw * k, h: nh * k, cx: (pad.l + W - pad.r) / 2, cy: (pad.t + H - pad.b) / 2 };
  }
  const vwPad = () => Object.fromEntries(['t', 'r', 'b', 'l'].map((k) => [k, parseFloat(html.style.getPropertyValue(`--eo-vw-p${k}`)) || ({ t: 54, b: 56 }[k] || 16)]));
  // Правая кнопка в просмотре: по чему — что двигаем (панель рисования, ✕-кнопки, масштаб, ‹ N из M ›).
  function vwLayoutAt(e) {
    const t = e.target instanceof Element ? e.target : null;
    if (!D.viewer.sess?.overlay || !t) return null;
    if ((D.viewer.sess.ed?.contains(t) && t.closest('[data-cds="EditorToolbar"]')) || t.closest('.eo-viewer .eo-vw-bar')) return 'draw';
    if (t.closest('.eo-viewer .eo-vw-ctrl')) return 'ctrl';
    if (t.closest('.eo-viewer .eo-vw-zgrp')) return 'zoom';
    if (t.closest('.eo-viewer .eo-vw-nav')) return 'nav';
    return null;
  }
  // Меню мест — движком (kit/menu.js, Р4.1): галочка у выбранного места слева (check), выбор закрывает меню.
  function vwMenu(k, x, y) {
    const L = vwLayout();
    const put = (f) => () => { f(); vwRelayout(); };
    D.menu.open({ id: 'vw-layout', at: { x, y }, head: { draw: D.t('Панель рисования', 'Drawing toolbar'), ctrl: D.t('Кнопки ✕', '✕ buttons'), zoom: D.t('Масштаб', 'Zoom'), nav: D.t('‹ N из M ›', '‹ N of M ›') }[k], items: [
      ...VW_PLACES[k].map((p) => ({ id: p, label: k === 'nav' && (p === 'top' || p === 'bottom') ? D.t(`${VW_NAMES[p]} по центру`, `${VW_NAMES[p]} center`) : VW_NAMES[p], check: L[k] === p, run: put(() => vwPut(k, p)) })),
      { sep: true },
      // Правая кнопка по «N из M» раньше открывала меню номера (вернуть скрытый кругляш) — оно здесь пунктом.
      k === 'nav' && { id: 'num', label: D.t('Номер скрина…', 'Screenshot number…'), run: () => D.viewer.numMenu({ n: D.viewer.sess?.els?.[D.viewer.sess.cur]?.getAttribute('data-eo-n') || '', where: 'view' }, x, y) },
      { id: 'reset', label: D.t('Сбросить раскладку', 'Reset layout'), run: put(() => vwSave(null)) },
    ] });
  }
  /* ── Галерея превью. Галерея живёт в ленте (s.overlay), а её
     состояние — в sess.gal: attachOverlay пересоздаёт ленту при каждом переоткрытии редактора и собирает её снова.
     Ширина — darhanio.vwGal (вид вкладки, LOOK_PANELS). Звёзды — darhanio.vwStars, одни на все чаты (у черновика нового
     чата нет id), ключ — хеш копии 16×16 (адрес blob: живёт до перезагрузки), не больше 500. */
  const GAL_KEY = 'darhanio.vwGal', STAR_KEY = 'darhanio.vwStars', GAL_COL = 132, STAR_MAX = 500;
  /* Ключ звезды — SHA-256 самого файла (fetch по адресу картинки, по 3 разом, не в основном потоке): у скринов одного
     окна одного размера свой ключ (копия 16×16 совпадала бы), а сохранённый рисунок — новый файл, звезда переезжает на
     него (syncLane, starMove). Чужая картинка без доступа — ключ по адресу. */
  const galHash = new Map(); // адрес картинки → Promise ключа звезды
  let starRun = 0;
  const starWait = [];
  function starKey(src) {
    if (!src) return Promise.resolve(null);
    let p = galHash.get(src);
    if (p) return p;
    p = new Promise((res) => {
      const go = () => {
        starRun++;
        fetch(src).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
          .then((buf) => crypto.subtle.digest('SHA-256', buf))
          .then((h) => res(`h:${[...new Uint8Array(h).subarray(0, 12)].map((x) => x.toString(16).padStart(2, '0')).join('')}`), () => res(src))
          .finally(() => { starRun--; starWait.shift()?.(); });
      };
      if (starRun < 3) go(); else starWait.push(go);
    });
    galHash.set(src, p);
    return p;
  }
  const starsGet = () => { try { const v = JSON.parse(localStorage.getItem(STAR_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
  function starsSet(v) {
    const x = JSON.stringify(v.slice(-STAR_MAX));
    try { localStorage.setItem(STAR_KEY, x); } catch {}
    try { if (D.themes.hasChromeStore()) chrome.storage.local.set({ [STAR_KEY]: x }).catch(() => {}); } catch {}
  }
  function starToggle(k) {
    const v = starsGet(), i = v.indexOf(k);
    if (i >= 0) v.splice(i, 1); else v.push(k);
    starsSet(v);
    return i < 0;
  }
  // Плитку заменили тем же местом (рисунок сохранён): звезда старого файла — и новому. Ключ старого — только из памяти
  // (его blob: уже отозван).
  function starMove(from, to) {
    const p = galHash.get(from);
    if (!p || !to) return;
    Promise.all([p, starKey(to)]).then(([a, b]) => {
      const v = starsGet();
      if (!a || !b || a === b || !v.includes(a) || v.includes(b)) return;
      v.push(b);
      starsSet(v);
      const t = D.viewer.sess?.overlay?.querySelector(`:scope > .eo-vw-gal .eo-vw-thumb[data-i="${D.viewer.sess.srcs.indexOf(to)}"]`);
      if (t) { t.setAttribute('data-star', ''); galGrid(D.viewer.sess); }
    });
  }
  const galW = () => { try { return Math.max(GAL_COL, +JSON.parse(D.store.lookGet(GAL_KEY) || '{}').w || 0); } catch { return GAL_COL; } };
  // Клик по «N из M»: открыть или закрыть галерею (в сравнении — сперва выйти из него, attachOverlay).
  function galToggle(on = !D.viewer.sess?.gal?.open) {
    const s = D.viewer.sess;
    if (!s?.overlay || (on && s.imgs.length < 2)) return;
    s.gal = { w: galW(), sel: [], only: false, top: 0, ...s.gal, open: on };
    if (!on) { cmpOff(s, true); s.gal.sel = []; s.gal.only = false; } // фильтр ★ — до закрытия: открыл снова — все
    else s.gal.fresh = true; // открылась — картинку не сдвигает (galFit): шире, чем есть место, — только ручкой
    D.viewer.zoomReset(s);
    galBuild(s);
    if (on) s.overlay.querySelector(':scope > .eo-vw-gal')?.classList.add('eo-vw-gal-in'); // появление — только по нажатию
    D.viewer.layoutViewer(false);
  }
  function galBuild(s) {
    s.overlay?.querySelector(':scope > .eo-vw-gal')?.remove();
    s.count?.setAttribute('aria-expanded', String(!!s.gal?.open));
    if (!s.overlay || !s.gal?.open || s.imgs.length < 2) return;
    const g = document.createElement('div');
    g.className = 'eo-vw-gal';
    g.setAttribute('aria-label', D.t('Все картинки', 'All images'));
    g.toggleAttribute('data-only', s.gal.only);
    const btn = (cls, text, title) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      b.textContent = text;
      if (title) b.title = title;
      return b;
    };
    const head = document.createElement('div');
    head.className = 'eo-vw-gal-head';
    head.title = D.t('⌘ или Shift + щелчок по превью — выбрать две для сравнения', '⌘ or Shift + click thumbnails to pick two to compare');
    const only = btn('eo-vw-gal-btn', '★', D.t('Только со звёздочкой', 'Starred only'));
    only.setAttribute('aria-pressed', String(s.gal.only));
    only.addEventListener('click', () => { s.gal.only = !s.gal.only; only.setAttribute('aria-pressed', String(s.gal.only)); g.toggleAttribute('data-only', s.gal.only); galGrid(s); });
    const cmp = btn('eo-vw-gal-btn eo-vw-gal-cmp', D.t('Сравнить', 'Compare'), D.t('⌘ или Shift + щелчок — выбрать две', '⌘ or Shift + click to pick two'));
    cmp.addEventListener('click', () => cmpOn(s));
    head.append(only, cmp);
    const grid = document.createElement('div');
    grid.className = 'eo-vw-gal-grid';
    const stars = new Set(starsGet());
    s.imgs.forEach((im, i) => {
      const t = document.createElement('div');
      t.className = 'eo-vw-thumb';
      t.dataset.i = String(i);
      const n = s.els[i]?.closest('[data-eo-n]')?.getAttribute('data-eo-n');
      if (n) t.setAttribute('data-eo-n', n);
      const p = document.createElement('img');
      p.loading = 'lazy';
      p.decoding = 'async';
      p.draggable = false;
      p.alt = '';
      p.src = s.srcs[i];
      const lab = document.createElement('span');
      lab.className = 'eo-vw-thumb-n';
      lab.textContent = n || String(i + 1);
      const st = btn('eo-vw-star', '', D.t('Звёздочка', 'Star'));
      t.append(p, lab, st);
      // В чате без звёзд нечего искать (0.8.465: ключ — fetch и хеш картинки). В поле ключ ещё нужен для переноса звезды после правки (starMove).
      if (stars.size || !s.chat) starKey(s.srcs[i]).then((k) => { if (k && stars.has(k) && t.isConnected) { t.setAttribute('data-star', ''); if (s.gal.only) galGrid(s); } });
      grid.append(t);
    });
    grid.addEventListener('click', (e) => {
      const t = e.target.closest('.eo-vw-thumb');
      if (!t || D.viewer.sess !== s) return;
      const i = +t.dataset.i;
      if (e.target.closest('.eo-vw-star')) { starKey(s.srcs[i]).then((k) => { if (k) { t.toggleAttribute('data-star', starToggle(k)); galGrid(s); } }); return; }
      if (e.metaKey || e.shiftKey || e.ctrlKey) {
        const sel = s.gal.sel.filter((x) => x !== i);
        if (sel.length === s.gal.sel.length) sel.push(i);
        s.gal.sel = sel.slice(-2);
        galSel(s);
        return;
      }
      D.viewer.goViewer(i);
    });
    grid.addEventListener('scroll', () => { s.gal.top = grid.scrollTop; }, { passive: true });
    // Ручка у левого края: тянешь — шире (колонка → сетка → сдвигает картинку, layoutViewer → galFit).
    const grip = document.createElement('div');
    grip.className = 'eo-vw-gal-grip';
    grip.title = D.t('Потяни — шире или уже', 'Drag to resize');
    grip.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      D.viewer.zoomReset(s);
      const x0 = e.clientX, w0 = g.getBoundingClientRect().width;
      let raf = 0;
      const move = (ev) => {
        s.gal.w = Math.max(GAL_COL, Math.min(s.galMax || Infinity, w0 + x0 - ev.clientX));
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (D.viewer.sess === s) D.viewer.layoutViewer(false); });
      };
      const up = () => {
        grip.removeEventListener('pointermove', move);
        grip.removeEventListener('pointerup', up);
        grip.removeEventListener('pointercancel', up);
        D.store.lookSet(GAL_KEY, JSON.stringify({ w: Math.round(s.gal.w) }));
      };
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up);
      grip.addEventListener('pointercancel', up);
    });
    g.append(grip, head, grid);
    s.overlay.append(g);
    galSel(s);
    requestAnimationFrame(() => { grid.scrollTop = s.gal.top; galMark(s, true); });
  }
  function galSel(s) {
    const g = s.overlay?.querySelector(':scope > .eo-vw-gal');
    if (!g) return;
    for (const t of g.querySelectorAll('.eo-vw-thumb')) t.toggleAttribute('data-sel', s.gal.sel.includes(+t.dataset.i));
    const b = g.querySelector('.eo-vw-gal-cmp');
    b.hidden = !s.gal.sel.length; // кнопка — когда выбрана хоть одна (в узкой колонке места мало)
    b.disabled = s.gal.sel.length < 2;
  }
  // Текущая — подсвечена и в видимой части сетки (прокрутка своя, без scrollIntoView: он двигал бы и ленту).
  function galMark(s, force) {
    const g = s.overlay?.querySelector(':scope > .eo-vw-gal .eo-vw-gal-grid');
    if (!g) return;
    for (const t of g.querySelectorAll('.eo-vw-thumb')) {
      const on = +t.dataset.i === s.cur;
      if (t.hasAttribute('aria-current') === on && !(on && force)) continue;
      t.toggleAttribute('aria-current', on);
      if (!on) continue;
      const a = t.offsetTop - g.offsetTop, h = t.offsetHeight;
      if (a < g.scrollTop) g.scrollTop = a - 8;
      else if (a + h > g.scrollTop + g.clientHeight) g.scrollTop = a + h - g.clientHeight + 8;
    }
  }
  /* Место галереи и картинки (layoutViewer, до padding окна редактора): галерея у правого края, левее боковой панели,
     между углами. Пока она не дошла до картинки (или узкая колонка лежит на широкой) — поверх поля, картинка на месте;
     шире — правый край картинки идёт за галереей, картинка ужимается не меньше max(320, 40 % ширины). Сравнение — первая
     в левой половине (в редакторе, рисовать можно), вторая — копией в правой. */
  function galFit(s, pad, W, H) {
    const r0 = pad.r;
    const c2 = s.cmp != null && s.overlay?.querySelector(':scope > .eo-vw-cmp2');
    if (c2) {
      pad.r = Math.max(r0, Math.round(W / 2));
      const L = W / 2 + 8, R = W - r0, nw = c2.naturalWidth || 800, nh = c2.naturalHeight || 600;
      const k = Math.min(Math.max(1, R - L) / nw, Math.max(1, H - pad.t - pad.b) / nh, 1), w = nw * k, h = nh * k;
      Object.assign(c2.style, { width: `${w}px`, height: `${h}px`, transform: `translate(${(L + R - w) / 2}px, ${(pad.t + H - pad.b - h) / 2}px)` });
      return;
    }
    const g = s.gal?.open && s.overlay?.querySelector(':scope > .eo-vw-gal');
    if (!g) return;
    const im = s.imgs[s.cur], nw = im?.naturalWidth || 800, nh = im?.naturalHeight || 600;
    const fit = (aw) => Math.min(aw / nw, (H - pad.t - pad.b) / nh, 1) * nw;
    const edge = W - r0, right = (pad.l + edge) / 2 + fit(edge - pad.l) / 2; // правый край картинки без галереи
    const GAP = 12, over = Math.max(0, Math.min(GAL_COL + GAP, right - (edge - GAL_COL - GAP))); // столько колонка лежит на картинке
    const max = Math.max(GAL_COL, edge - pad.l - Math.max(320, W * 0.4) - GAP + over);
    if (s.gal.fresh) { s.gal.fresh = false; s.gal.w = Math.max(GAL_COL, Math.min(s.gal.w, edge - GAP + over - right)); }
    const w = Math.min(s.gal.w, max);
    s.galMax = max;
    const top = Math.max(pad.t, 64), bottom = Math.max(pad.b, 64);
    Object.assign(g.style, { right: `${r0}px`, width: `${w}px`, top: `${top}px`, bottom: `${bottom}px` });
    galGrid(s, w, H - top - bottom);
    const R = edge - w - GAP + over; // правее картинке нельзя
    if (R >= right - 0.5) return;
    const c = Math.min((pad.l + edge) / 2, R - fit(R - pad.l) / 2);
    pad.r = Math.round(W - R);
    pad.l = Math.max(pad.l, Math.floor(2 * c - R));
  }
  /* Превью «заполняют как галерея»: ячейки по пропорции картинок (средняя из всех) и самые крупные, при которых
     все видимые влезают без прокрутки; не влезают и крупнее 104 px — сетка с прокруткой. */
  function galGrid(s, w, h) {
    const g = s?.overlay?.querySelector(':scope > .eo-vw-gal'), grid = g?.querySelector('.eo-vw-gal-grid');
    if (!grid) return;
    if (w == null) { w = parseFloat(g.style.width) || g.offsetWidth; h = g.offsetHeight; }
    const rs = s.imgs.map((im) => (im.naturalWidth && im.naturalHeight ? im.naturalWidth / im.naturalHeight : 0)).filter(Boolean).sort((a, b) => a - b);
    const ar = Math.max(0.45, Math.min(2.2, rs[rs.length >> 1] || 4 / 3));
    const n = Math.max(1, grid.querySelectorAll(g.hasAttribute('data-only') ? '.eo-vw-thumb[data-star]' : '.eo-vw-thumb').length);
    const iw = w - 16, ih = h - 16 - (g.querySelector('.eo-vw-gal-head')?.offsetHeight || 26) - 6, GAP = 8;
    let best = 0, cols = 1;
    for (let c = 1; c <= n; c++) {
      const rows = Math.ceil(n / c), cw = Math.min((iw - GAP * (c - 1)) / c, ((ih - GAP * (rows - 1)) / rows) * ar);
      if (cw > best) { best = cw; cols = c; }
    }
    grid.style.setProperty('--eo-gal-ar', String(ar));
    grid.style.gridTemplateColumns = best >= 104 ? `repeat(${cols}, ${Math.floor(best)}px)` : '';
  }
  function cmpOn(s) {
    const [a, b] = s.gal?.sel || [];
    if (b == null || D.viewer.sess !== s || !s.overlay) return;
    s.cmp = b;
    html.classList.add('eo-vw-cmp');
    cmpImg(s);
    D.viewer.zoomReset(s);
    if (s.cur !== a) D.viewer.goViewer(a);
    else D.viewer.layoutViewer(false);
  }
  function cmpImg(s) {
    s.overlay.querySelector(':scope > .eo-vw-cmp2')?.remove();
    if (s.cmp == null || !s.srcs[s.cmp]) return;
    const c = document.createElement('img');
    c.className = 'eo-vw-cmp2';
    c.src = s.srcs[s.cmp];
    c.alt = '';
    c.draggable = false;
    c.addEventListener('load', () => D.viewer.sess === s && D.viewer.layoutViewer(false));
    s.overlay.prepend(c); // под «‹ N из M ›» и кнопками — они в ленте позже
  }
  function cmpOff(s, quiet) {
    if (s?.cmp == null) return false;
    s.cmp = null;
    html.classList.remove('eo-vw-cmp');
    s.overlay?.querySelector(':scope > .eo-vw-cmp2')?.remove();
    if (!quiet) { D.viewer.zoomReset(s); D.viewer.layoutViewer(false); }
    return true;
  }
  D.viewer = {
    TILE, ANNOTATE, until, CHEVRON, CROSS, DISK, SHARE, SLIDERS, SLIDE_MS, MODE_KEY, ICON_LEFT, ICON_FULL, wantLeft,
    rightPanelWidth, applyViewMode, VW_KEY, vwLayout, vwLayoutOff, VW_FREE, vwInsets, vwFit, vwPad, vwLayoutAt, vwMenu,
    STAR_KEY, starMove, galToggle, galBuild, galMark, galFit, cmpImg, cmpOff,
  };
})();
