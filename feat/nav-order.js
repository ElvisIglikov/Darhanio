// feat/nav-order.js — левая панель, порядок строк: хранилище раскладки и мест расширений, ключ строки, применение порядка.
// Пила (tools/pila) из content.js: «70. Левая панель: «Оформление», «Расшир…». Распил-2: часть 1 из 3 —
//   порядок; наши строки и их меню — feat/nav-own.js, режим «Настроить панель» — feat/nav-edit.js.
//
// Разделы: 70. Левая панель: «Оформление», «Расширения», порядок строк, закрепле….
// Стили: css/66-nav.css.
// Опоры: D.signal, feat/nav.js (D.nav.navMoreItems, D.nav.navLabel),
//   feat/nav-own.js (D.navOrder.navOwnHas, D.navOrder.extRailButtons), feat/ext.js (D.ext.EXT_LIST, D.ext.extRu),
//   feat/nav-edit.js (D.navOrder.navEd), feat/html.js (D.hv.HV_ICONS), feat/bm-manager.js (D.bmMan.navBookmarks),
//   kit/toast.js (D.ui.toast).
// Зовут: feat/nav-edit.js ×10, feat/nav-2.js ×5, feat/nav-own.js ×5, feat/bm-manager.js ×2, feat/ext-api.js ×2,
//   feat/nav.js ×1.
// Отдаёт D.navOrder: navLayout, navLayoutSave, navOwnHide, extPins, extPinSet, navKeyOf, navTopIn, navKids,
//   navOrderKeys, navLayoutApply, NAV_LAYOUT, navRowLabel, navOrd, navLay.
// Пишет в чужое: D.hv.HV_ICONS.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от строк и меню: здесь только данные порядка (darhanio.nav.layout, darhanio.ext.pins) и то, как они
//     ложатся на блок (style.order, data-eo-navord, data-eo-navflat). «Куда встала строка», «почему ключ такой» — сюда;
//     как строка выглядит и что в её меню — feat/nav-own.js.
//   - зона одна, D.navOrder: внешние зовущие (nav.js, nav-2.js, bm-manager.js, ext.js) не знают, в какой части имя.
//     Режим настройки (navEd) живёт в feat/nav-edit.js — navLayoutApply читает его через D.navOrder.navEd.
// Камни:
//   - ключи строк (eo:bookmarks, eo:look, eo:tune, eo:ext, ext:<id>, top:new, top:search, more, data-nav-item) — данные
//     пользователя в localStorage: не переименовывать (tools/test/unit/nav-klyuchi.test.js).
//   - наши строки — копии родной: в новой панели строка — сама a; navTopIn пропускает NAV_OWN, иначе navBookmarks
//     двигал бы узлы на каждом проходе и вкладка висла (navfriz).
//   - узел display: contents места не держит — navOrd ставит порядок и его детям.
// Проверка: node tools/test/unit/run.js nav-klyuchi; tools/test/zones/levaya/levaya.js; подробно —
//   docs/resheniya/levaya.md.
// Образец вызова:
//   const L = D.navOrder.navLayout();                       // { order: [ключ…], hidden: [ключ…] }
//   D.navOrder.navLayoutSave({ ...L, hidden: [...L.hidden, 'eo:look'] });
//   D.navOrder.navLayoutApply(D.nav.navBox());              // зовёт D.bmMan.navBookmarks на каждом проходе
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;

  /* ───────────── 70. Левая панель: «Оформление», «Расширения», порядок строк, закрепление расширений ─────────────

     Что здесь (строки — копии родной строки через navRowMake, раздел 66: вид, высота, подсветка, свёрнутый вид):
     • «Оформление» [data-eo-looknav] — то же меню, что кнопка-палитра в шапке (toggleThemeMenu, раздел 18, from: 'left' —
       справа от строки, панели сбоку цепочкой вправо). Пока меню открыто — строка подсвечена (data-eo-on).
     • «Расширения» [data-eo-extnav] — наше меню .eo-ctx под строкой: расширения из EXT_LIST (раздел 68), черта,
       «Моё расширение» (бывш. «Создать своё»; extAddOwn — просьба в поле ввода, отправляет человек). Правая кнопка по расширению — где закрепить.
     • Закрепление: localStorage darhanio.ext.pins = { <id>: 'left' | 'right' }. Слева — строка [data-eo-extpin=<id>]
       (по умолчанию сразу после «Расширений»), справа — кнопка в шапке [data-eo-extrail=<id>] перед «Оформлением»
       (копия соседней кнопки, как themeButton). Правая кнопка по строке, по кнопке и по пункту меню — «Закрепить в панели
       слева / справа» (галочка у текущего места), «Открепить».
     • Порядок и видимость строк блока (navBox, раздел 52): localStorage darhanio.nav.layout = { order: [ключ…],
       hidden: [ключ…] }. Ключи: родные — data-nav-item; наши — eo:bookmarks, eo:notes, eo:look, eo:tune, eo:ext, ext:<id>; «Ещё» — more.
       Видимость родных строк — по-прежнему darhanio.navShown (раздел 52), hidden здесь — только наши строки. Спрятанное
       уходит в «Ещё» (navMoreItems, раздел 52). Родные узлы React не переносим: есть свой порядок — блок становится
       flex-колонкой (data-eo-navord, CSS 69), у строк style.order; порядка нет — DOM как у claude.ai, наши строки — после
       «Закладок».
     • «Настроить панель…» (правая кнопка по любой строке блока) — режим настройки: поверх строк — наш слой: строку
       тянуть мышью (или ⌥↑/⌥↓), «глаз» — скрыть/показать (Пробел), внизу «Сбросить» и «Готово»; Esc — выход.
       «Создать» и «Поиск» (ключи top:new, top:search) лежат над блоком, в своей обёртке claude.ai, — их тоже можно двигать
       (решение 08.12): пока они сверху, как у claude.ai, обёртку не трогаем; встали среди строк блока — обёртка и блок
       становятся display: contents (data-eo-navflat на родителе — flex-колонке), строки — общим порядком style.order
       (отрицательным: Избранное и Недавние ниже, с order 0). Скрыть их нельзя (глаз выключен), как «Ещё».
     Вкладки синхронизирует событие storage. Новая копия скрипта (signal) снимает всё своё. */
  const NAV_LAYOUT = 'darhanio.nav.layout';
  const EXT_PINS = 'darhanio.ext.pins';
  // Значки (рисунки lucide, лицензия ISC; grip, toMore — свои). toMore — NAVX_PIN раздела 52, отражённый: «убрать в «Ещё»».
  Object.assign(D.hv.HV_ICONS, {
    calendar: ['M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M16 2v4', 'M8 2v4', 'M3 10h18'],
    today: ['M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M16 2v4', 'M8 2v4', 'M3 10h18', 'M12 15.5h.01'],
    hash: ['M4 9h16', 'M4 15h16', 'M10 3L8 21', 'M16 3l-2 18'],
    // Заметки — лист с тремя строками (r22-bloknot, — вариант 2; был lucide «notebook-pen»
    // с кольцами; лист с загнутым углом путался с «Files» —).
    note: ['M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M8 8h8', 'M8 12h8', 'M8 16h5'],
    sliders: ['M21 4h-7', 'M10 4H3', 'M21 12h-9', 'M8 12H3', 'M21 20h-5', 'M12 20H3', 'M14 2v4', 'M8 10v4', 'M16 18v4'],
    panelL: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M9 3v18'],
    panelR: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M15 3v18'],
    toMore: ['M9 19h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H9', 'M3 12h12', 'M11 8l4 4-4 4'],
    grip: ['M9 6h.01', 'M9 12h.01', 'M9 18h.01', 'M15 6h.01', 'M15 12h.01', 'M15 18h.01'],
    reset: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', 'M3 3v5h5'],
    search: ['M4 11a7 7 0 1 0 14 0a7 7 0 1 0-14 0', 'M21 21l-4.3-4.3'],
    left: ['M14.5 5.5L8 12l6.5 6.5'],
    plus: ['M12 5v14', 'M5 12h14'],
  });

  // ── Хранилище: порядок и скрытые строки, места расширений. Кэш — до события storage или своей записи. ──
  // «Расширения» по умолчанию в «Ещё». Ключ стираем, только когда раскладка — умолчание;
  // показанная руками строка (hidden без eo:ext) сохраняется.
  // –00:42: над виджетом — Поиск, Оформление, Заметки, Калькулятор; «Календарь», «Мои модули», «Моё
  // расширение» (были в «⋯» справа) — строками, по умолчанию в «Ещё». Сохранённой раньше раскладке (без метки v: 2) они
  // тоже спрятаны: показать — «Настроить панель» (глаз), сохранение ставит метку.
  const NAV_NEW = ['eo:calendar', 'eo:mods', 'eo:myext'];
  const NAV_DEF_HIDDEN = ['eo:ext', ...NAV_NEW];
  let navLay = null, extPinsC = null;
  const strArr = (a) => (Array.isArray(a) ? [...new Set(a.filter((k) => typeof k === 'string'))] : []);
  function navLayout() {
    if (navLay) return navLay;
    let v = null;
    try { v = JSON.parse(localStorage.getItem(NAV_LAYOUT) || 'null'); } catch {}
    return (navLay = { order: strArr(v?.order), hidden: v ? strArr([...strArr(v.hidden), ...(v.v === 2 ? [] : NAV_NEW)]) : [...NAV_DEF_HIDDEN] });
  }
  function navLayoutSave(L) {
    navLay = { order: strArr(L.order), hidden: strArr(L.hidden), v: 2 };
    try {
      if (!navLay.order.length && navLay.hidden.length === NAV_DEF_HIDDEN.length && NAV_DEF_HIDDEN.every((k) => navLay.hidden.includes(k))) localStorage.removeItem(NAV_LAYOUT);
      else localStorage.setItem(NAV_LAYOUT, JSON.stringify(navLay));
    } catch {}
    D.bmMan.navBookmarks();
    D.nav.navMoreItems(true);
  }
  // Спрятать / вернуть нашу строку (eo:*): в «Ещё» её поставит navMoreItems (раздел 52) через navOwnHidden.
  function navOwnHide(key, hide) {
    const L = navLayout();
    navLayoutSave({ ...L, hidden: [...L.hidden.filter((k) => k !== key), ...(hide ? [key] : [])] });
  }
  function extPins() {
    if (extPinsC) return extPinsC;
    let v = null;
    try { v = JSON.parse(localStorage.getItem(EXT_PINS) || 'null'); } catch {}
    const out = {};
    for (const [id, w] of Object.entries(v && typeof v === 'object' ? v : {})) if ((w === 'right' || (w === 'left' && !D.navOrder.navOwnHas(id))) && D.ext.EXT_LIST.some((e) => e.id === id)) out[id] = w; // «слева» у модуля со своей строкой (Калькулятор) — не второй строкой
    return (extPinsC = out);
  }
  function extPinSet(id, where) {
    const p = { ...extPins() };
    if (where) p[id] = where; else delete p[id];
    extPinsC = p;
    try { if (Object.keys(p).length) localStorage.setItem(EXT_PINS, JSON.stringify(p)); else localStorage.removeItem(EXT_PINS); } catch {}
    D.bmMan.navBookmarks();
    D.navOrder.extRailButtons();
    const e = D.ext.EXT_LIST.find((x) => x.id === id);
    const ru = D.ext.extRu(), name = ru ? e?.ru : e?.en;
    D.ui.toast(where ? (ru ? `«${name}» — в панели ${where === 'left' ? 'слева' : 'справа'}` : `${name} pinned ${where === 'left' ? 'left' : 'right'}`) : (ru ? `«${name}» откреплено` : `${name} unpinned`), 1800);
  }
  addEventListener('storage', (e) => {
    if (e.key === NAV_LAYOUT || e.key === null) { navLay = null; D.bmMan.navBookmarks(); D.nav.navMoreItems(true); }
    if (e.key === EXT_PINS || e.key === null) { extPinsC = null; D.bmMan.navBookmarks(); D.navOrder.extRailButtons(); }
  }, { signal });

  // ── Ключ строки блока: наши — по своему атрибуту, родные — data-nav-item; «Ещё» (родное и своё) — more. ──
  function navKeyOf(w) {
    if (w.hasAttribute('data-eo-navtop')) return `top:${w.getAttribute('data-eo-navtop')}`;
    if (w.hasAttribute('data-eo-bmnav')) return 'eo:bookmarks';
    if (w.hasAttribute('data-eo-notesnav')) return 'eo:notes';
    if (w.hasAttribute('data-eo-looknav')) return 'eo:look';
    if (w.hasAttribute('data-eo-tunenav')) return 'eo:tune';
    if (w.hasAttribute('data-eo-extnav')) return 'eo:ext';
    if (w.hasAttribute('data-eo-ownnav')) return `eo:${w.getAttribute('data-eo-ownnav')}`; // «Калькулятор», «Календарь», «Мои модули», «Моё расширение»
    if (w.hasAttribute('data-eo-extpin')) return `ext:${w.getAttribute('data-eo-extpin')}`;
    if (w.hasAttribute('data-eo-navmore')) return 'more';
    const el = w.matches('[data-nav-item]') ? w : w.querySelector('[data-nav-item]');
    return el?.getAttribute('data-nav-item') || '';
  }
  function navRowLabel(w) {
    const t = w.querySelector('[data-cds="OverflowTooltip"]');
    if (t?.textContent.trim()) return t.textContent.trim();
    const a = w.matches('[aria-label]') ? w : w.querySelector('[aria-label]:not([data-row-controls] *)');
    if (a?.getAttribute('aria-label')) return a.getAttribute('aria-label').trim();
    return D.nav.navLabel(w); // «Создать ⌘N» — без клавиш, значков, бейджей и кнопок строки при наведении
  }
  /* «Создать» и «Поиск»: обёртка над блоком (сосед сверху) — строки-кнопки прямо в ней или в её display: contents.
     Ключ — по клавише строки (⌘N или ⇧⌘O, первая — new; ⌘K — search), иначе по месту. Двигать можно, только если родитель — flex-колонка
     (иначе общий порядок не сложить) — тогда строк нет, и они стоят, как у claude.ai. */
  function navTopKeys(btns) {
    btns.forEach((b, i) => {
      // Ключ: data-action claude.ai (new, search — новая панель), иначе клавиша; ⇧⌘O у «New» — и в --keys / aria-keyshortcuts.
      const act = b.getAttribute('data-action');
      const ch = [...b.querySelectorAll('kbd')].map((k) => k.textContent).join('').trim().slice(-1).toUpperCase() ||
        (b.getAttribute('aria-keyshortcuts') || '').trim().slice(-1).toUpperCase();
      const k = act === 'new' || act === 'search' ? act : ch === 'K' ? 'search' : ch === 'N' || ch === 'O' || i === 0 ? 'new' : `r${i}`; // Code — ⌘N, чат — ⇧⌘O
      if (b.getAttribute('data-eo-navtop') !== k) b.setAttribute('data-eo-navtop', k);
    });
    return btns;
  }
  // Новая панель (/new, 08.12): «New» и «Search» — сами узлы блока до первой родной строки. Им — только ключи: порядок
  // общий с блоком без обёрток и display: contents.
  // navfriz: наши строки — копии родной; в новой панели строка — сама a без обёртки, и копия («Закладки»,
  // «Оформление»…) тоже a со значком. Считать её «Создать»/«Поиском» нельзя: navBookmarks ставил «Закладки» после
  // последней такой строки — то есть после самих наших строк, двигал узлы на каждом проходе, наблюдатель общего цикла
  // будил его снова — вкладка висла. Наши строки пропускаем.
  const NAV_OWN = '[data-eo-bmnav], [data-eo-navmore], [data-eo-notesnav], [data-eo-looknav], [data-eo-tunenav], [data-eo-extnav], [data-eo-ownnav], [data-eo-extpin]';
  function navTopIn(box) {
    const out = [];
    for (let k = box?.firstElementChild; k; k = k.nextElementSibling) {
      if (k.matches(NAV_OWN)) continue;
      if (k.matches('[data-nav-item]') || k.querySelector('[data-nav-item]')) break;
      if (k.matches('a, button') && k.querySelector('[data-cds="Icon"], svg')) out.push(k);
    }
    return navTopKeys(out);
  }
  function navTopRows(box) {
    if (!box || navTopIn(box).length) return []; // в самом блоке — уже среди box.children
    if (!box.matches('[data-testid="nav-pin-rows"]')) return []; // сосед сверху — только у блока Code, не у любого родителя
    const top = box.previousElementSibling, sc = box.parentElement;
    if (!top || !sc || top.matches('[data-testid]')) return [];
    const cs = getComputedStyle(sc);
    if (!/flex/.test(cs.display) || !/^column/.test(cs.flexDirection)) return [];
    if (!top.hasAttribute('data-eo-navtopw')) top.setAttribute('data-eo-navtopw', '');
    return navTopKeys([...top.querySelectorAll(':scope > button, :scope > * > button')].filter((b) => b.querySelector('[data-cds="Icon"], svg')));
  }
  const navKids = (box) => [...navTopRows(box), ...box.children]; // все строки, что можно двигать, — в порядке claude.ai
  // Свой порядок поверх порядка по умолчанию (DOM): сохранённые ключи — как сохранены; новые (появилась строка у
  // claude.ai, закрепили расширение) — сразу после своего соседа сверху по умолчанию.
  function navOrderKeys(def, saved) {
    const res = saved.filter((k) => def.includes(k));
    def.forEach((k, i) => {
      if (res.includes(k)) return;
      let j = -1;
      for (let p = i - 1; p >= 0 && j < 0; p--) j = res.indexOf(def[p]);
      res.splice(j + 1, 0, k);
    });
    return res;
  }
  /* Место узла в общем порядке. Узел display: contents (в новой панели — встроенный список claude.ai в span) сам места
     не держит — его дети встали бы с order 0 среди строк: порядок ставим и им. */
  function navOrd(w, o) {
    if (o == null ? w.style.order : w.style.order !== o) { if (o == null) w.style.removeProperty('order'); else w.style.order = o; }
    if (!navKeyOf(w) && !w.matches('a, button') && getComputedStyle(w).display === 'contents') for (const k of w.children) navOrd(k, o);
  }
  function navLayoutApply(box) {
    const { navEd } = D.navOrder; // режим «Настроить панель» — feat/nav-edit.js
    const on = navLayout().order.length > 0 || !!navEd;
    if (on !== box.hasAttribute('data-eo-navord')) box.toggleAttribute('data-eo-navord', on);
    const tops = navTopRows(box);
    const kids = [...tops, ...box.children];
    const sc = box.parentElement;
    const unflat = () => { if (sc?.hasAttribute('data-eo-navflat')) sc.removeAttribute('data-eo-navflat'); for (const t of tops) if (t.style.order) t.style.removeProperty('order'); };
    if (!on) { unflat(); for (const k of kids) navOrd(k, null); return; }
    const items = kids.map((w) => ({ w, key: navKeyOf(w) }));
    const keys = navOrderKeys(items.filter((x) => x.key).map((x) => x.key), navEd?.order || navLayout().order);
    // «Создать» и «Поиск» сверху, как у claude.ai, — обёртку не трогаем; иначе — общий порядок в родителе (раздел 70, шапка).
    const tk = tops.map(navKeyOf);
    const flat = tk.length > 0 && keys.slice(0, tk.length).join() !== tk.join();
    if (!flat) unflat();
    else if (!sc.hasAttribute('data-eo-navflat')) sc.setAttribute('data-eo-navflat', '');
    const base = flat ? -1000 : 0;
    items.forEach(({ w, key }, i) => {
      if (!flat && tops.includes(w)) return;
      // служебные узлы claude.ai (отступ снизу) — после строк, как были; в общем порядке — всё ещё выше Избранного (order 0)
      navOrd(w, String(key ? base + keys.indexOf(key) : (flat ? -500 : 1000) + i));
    });
  }

  // Зона D.navOrder — на три файла (nav-order, nav-own, nav-edit): каждый дописывает свои имена, целиком её не задаёт
  // никто (check.js, п. 1). NAV_LAYOUT, navRowLabel, navOrd, navLay — для nav-own.js и nav-edit.js (navLay — сброс
  // кэша в «Сбросить»).
  D.navOrder ??= {};
  Object.defineProperties(D.navOrder, Object.getOwnPropertyDescriptors({
    navLayout, navLayoutSave, navOwnHide, extPins, extPinSet, navKeyOf, navTopIn, navKids, navOrderKeys,
    navLayoutApply, NAV_LAYOUT, navRowLabel, navOrd,
    get navLay() { return navLay; }, set navLay(v) { navLay = v; },
  }));
})();
