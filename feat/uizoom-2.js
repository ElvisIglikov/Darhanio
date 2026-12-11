// feat/uizoom-2.js — масштаб вкладки и полосы: ⌘+ / ⌘−.
// Пила (tools/pila) из content.js: «46. ⌘+ / ⌘− под значком левой панели, к…». Часть 2 из 2: порядок действий при загрузке (п. 2.3).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.html, D.signal, feat/uizoom.js (D.uizoom.uzSbDx), feat/html.js (D.hv.HV_SCOPE).
// Зовут: feat/bookmarks-3.js ×9, feat/uizoom.js ×3, feat/html-2.js ×2, feat/bm-manager.js ×2, feat/bookmarks-5.js ×1.
// Отдаёт D.uizoom: uzMidR, uzMidL, uzMidPad, bmPadBase, bmPadKey, bmPadV, uzMidLay, uzMid, uzLay, uzGeo, uiZoomPad,
//   uiZoomPadPx.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - колонка луп и номеров HTML — у левого края ленты, отступ как справа: было 70/24 px, стало 24/24.
// Камни:
//   - формула uzMid общая с колонкой закладок (feat/bookmarks.js) — менять обе.
//   - поле справа под закладки (bmPadFit) сдвигает текст влево: середину справа берём по краю без него.
//   - сдвиг названия сессии правее лупы при открытом меню — переменная --eo-uz-pad.
// Проверка: tools/test/zones/levaya/ (lupy-*.js); подробно — docs/resheniya/levaya.md.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  signal.addEventListener('abort', () => D.uizoom.uzSbDx(0));
  /* Середина поля левее ленты: левый край колонки шириной w, при котором от края чата до колонки и от колонки
     до текста одинаково. Текст — левый край контейнера сообщения в строке ([class~="group/message-row"], самый частый
     среди отрисованных: текст ответа начинается с него; лента [data-perf-region="transcript"] — на 32 px левее, её
     внутреннее поле). Отступ текста под номера HTML (eo-hvt-pad, раздел 42) считается от прежнего места колонки
     (uzShift) — текст стоит, двигается только колонка, замер без петли. Меряем только при смене окна, панели, ленты или
     страницы: по видимым блокам край гулял бы при прокрутке (списки, код, пузыри) и колонка дрожала бы. */
  let uzMidKey = '', uzMidV = null, uzMidR = null; // uzMidR — правый край текста ленты (ось закладок, раздел 62)
  let uzMidL = null, uzMidPad = 0, uzMidR0 = null; // левый край текста; отступ справа под закладки (bmPadV), с которым мерили; правый край текста без него
  let uzMidGeo = ''; // геометрия последнего замера (uzGeo и ширина колонки): ленты нет — держим середину при той же
  let bmPadV = 0, bmPadBase = [0, 0], bmPadKey = '', uzMidLay = ''; // поле справа под закладки (раздел 62, bmPadFit), свои поля ленты и колонки поля claude.ai, раскладка
  /* Раскладка для поля под закладки (bmPadFit): окно, место панели чата, страница и отступ ленты под просмотр HTML рядом
     (панель чата при нём той же ширины, а лента уже — поле от прежней раскладки держалось до обновления). */
  // uzGeo — та же раскладка без адреса чата (r7-dergane3: на смене чата поле держим, пока геометрия та же, bmPadFit), и
  // с отступом под номера HTML слева (--eo-hvt-pad): он сужает ленту — без него в ключе поле, замеренное до отступа, так и
  // оставалось (2 px вместо 34 после загрузки страницы; прежде его поправляла только смена чата).
  const uzGeo = (pr) => [innerWidth, Math.round(pr.left), Math.round(pr.width), html.style.getPropertyValue('--eo-hv-pad'), html.style.getPropertyValue('--eo-hvt-pad')].join();
  const uzLay = (pr) => `${uzGeo(pr)},${location.pathname}`;
  function uzMid(w) {
    const p = document.querySelector(D.hv.HV_SCOPE);
    const pr = p?.getBoundingClientRect();
    const reg = p?.querySelector('[data-perf-region="transcript"]');
    const rr = reg?.getBoundingClientRect();
    // Ленты ещё нет — мерим в следующий раз. r7-dergane3: на смене чата (лента грузится 0,2–2 с) при той же
    // геометрии держим прежнюю середину — колонка луп уезжала к краю на 7 px и возвращалась, когда лента приходила.
    if (!pr?.width || !rr?.width) return pr?.width && uzMidV != null && uzMidGeo === `${uzGeo(pr)},${Math.round(w)}` && /^\/code\/session_/.test(location.pathname) ? uzMidV : null;
    const key = [innerWidth, Math.round(pr.left), Math.round(pr.width), Math.round(rr.left), Math.round(rr.width), Math.round(w), location.pathname, bmPadV].join();
    if (key === uzMidKey) return uzMidV;
    const n = new Map(), nr = new Map();
    /* WF1 09.12 (Г3, 3.5): первые 24 строки — живым списком по классу с выходом. Было — querySelectorAll всех строк ленты
       ради первых 24 (0,21 мс на кадр, lenta-1000): живой getElementsByClassName обходит документ только до 24-й.
       [class~="group/message-row"] — то же, что класс group/message-row. Ловушка: rows.length в условии посчитал бы весь
       список — идём по rows[i] до пустого. */
    const rows = reg.getElementsByClassName('group/message-row');
    for (let i = 0, m; i < 24 && (m = rows[i]); i++) {
      const r = m.getBoundingClientRect();
      if (r.width > 40) { const x = Math.round(r.left), xr = Math.round(r.right); n.set(x, (n.get(x) || 0) + 1); nr.set(xr, (nr.get(xr) || 0) + 1); }
    }
    let x = rr.left, best = 0;
    for (const [k, c] of n) if (c > best) { best = c; x = k; }
    uzMidR = rr.right; best = 0;
    for (const [k, c] of nr) if (c > best) { best = c; uzMidR = k; }
    uzMidKey = n.size ? key : ''; // строк ещё нет — край ленты временно, замерим снова
    /* ось закладок справа
       (bmAxis) — посередине между правым краем текста и краем чата; слева середина поля шире, колонка стояла дальше от
       края. От края чата до оси колонки — не больше, чем справа: справа ось — зеркало этой, отступы равны. */
    const lay = uzLay(pr);
    // Поле справа под закладки (bmPadFit) сдвигает текст влево — середину справа берём по краю без него, иначе колонка
    // луп уезжала бы вправо за отступившим текстом, зеркало оси — влево, на текст. Другой чат при той же геометрии с
    // полем (r7-dergane3, поле держит bmPadFit) — край без поля прежний; геометрия другая — bmPadFit поле снимет и замер
    // без него придёт.
    if (!bmPadV || !uzMidLay.startsWith(`${uzGeo(pr)},`)) uzMidR0 = uzMidR;
    uzMidL = x;
    uzMidPad = bmPadV;
    uzMidLay = lay;
    uzMidGeo = `${uzGeo(pr)},${Math.round(w)}`;
    const dl = (x - pr.left) / 2, dr = (pr.right - uzMidR0) / 2;
    uzMidV = Math.round(pr.left + (dr > 0 && dr < dl ? dr : dl) - w / 2);
    return uzMidV;
  }
  /* Сдвиг названия сессии правее лупы при открытом меню. WF2 09.12 (лупы, п. 2): переменная --eo-uz-pad и
     признак data-eo-uz-pad — на шапке чата bar (её h2 — единственный потребитель, CSS 46 45-nav.css), не на <html>:
     запись в стиль <html> пересчитывала стили всего документа, а uiZoomButtons тут же читал стиль (8 пересчётов за
     загрузку lenta-4000, 354 мс). Признак — свой атрибут, а не html[style*=…]: селектор по атрибуту style объявлял
     негодными стили на каждую чужую запись в style. px 0 или нет шапки — снять с той, где стоял. */
  let padEl = null; // шапка, на которой стоит отступ
  function uiZoomPad(px, bar) {
    const p = px && bar ? `${px}px` : '';
    // Шапку убрали из документа — снять ссылку и так: отцепленная шапка держала бы в памяти прежнюю панель чата с лентой.
    if (padEl && (!p || padEl !== bar || !padEl.isConnected)) { padEl.style.removeProperty('--eo-uz-pad'); padEl.removeAttribute('data-eo-uz-pad'); padEl = null; }
    if (!p) return;
    if (bar.style.getPropertyValue('--eo-uz-pad') !== p) bar.style.setProperty('--eo-uz-pad', p);
    if (!bar.hasAttribute('data-eo-uz-pad')) bar.setAttribute('data-eo-uz-pad', '');
    padEl = bar;
  }
  // Нынешний отступ на шапке bar, px (замер места названия — без него); на другой шапке — 0.
  const uiZoomPadPx = (bar) => (padEl && padEl === bar ? parseFloat(padEl.style.getPropertyValue('--eo-uz-pad')) || 0 : 0);
  Object.defineProperties(D.uizoom, Object.getOwnPropertyDescriptors({
    get uzMidR() { return uzMidR; }, get uzMidL() { return uzMidL; }, get uzMidPad() { return uzMidPad; },
    get bmPadBase() { return bmPadBase; }, set bmPadBase(v$) { bmPadBase = v$; },
    get bmPadKey() { return bmPadKey; }, set bmPadKey(v$) { bmPadKey = v$; },
    get bmPadV() { return bmPadV; }, set bmPadV(v$) { bmPadV = v$; }, get uzMidLay() { return uzMidLay; }, uzMid, uzLay, uzGeo,
    uiZoomPad, uiZoomPadPx,
  }));
})();
