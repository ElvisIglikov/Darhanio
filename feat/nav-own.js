// feat/nav-own.js — левая панель, наши строки и меню: «Оформление», «Расширения», закреплённые расширения, правая кнопка.
//   Строки после «Создать» и «Поиска», меню «Расширения» с булавкой, меню места, меню строки, кнопки расширений справа.
// Пила (tools/pila) из content.js: «70. Левая панель: «Оформление», «Расшир…». Распил-2: часть 2 из 3 —
//   строки и меню; порядок и хранилище — feat/nav-order.js, режим «Настроить панель» — feat/nav-edit.js.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/66-nav.css.
// Опоры: D.signal, D.t, feat/nav-order.js (D.navOrder.extPins, D.navOrder.navTopIn, D.navOrder.navLayout +2),
//   feat/nav-vidzhet.js (D.navVid.pick, D.navVid.notes, D.navVid.apply +1),
//   feat/bm-manager.js (D.bmMan.navBookmarks, D.bmMan.navRowMake, D.bmMan.navOwnEls),
//   feat/nav-notes.js (D.navNotes.apply, D.navNotes.on, D.navNotes.navItems),
//   feat/nav.js (D.nav.NAVX_RU, D.nav.navMoreRow, D.nav.setNavShown),
//   feat/ext-api.js (D.ext.extAddOwn, D.ext.extOpen), feat/ext-wbar.js (D.ext.wbarPlace, D.ext.wbarPinItem),
//   feat/themes-menu.js (D.svoy.toggleThemeMenu, D.svoy.mainThemeMenu), feat/ext.js (D.ext.EXT_LIST, D.ext.extRu),
//   feat/html-win.js (D.hvw.extWins), feat/html.js (D.hv.hvIcon), kit/menu.js (D.menu.open),
//   feat/nav-edit.js (D.navOrder.navEditOpen), feat/context.js (D.context.activityButton),
//   kit/menu-context.js (D.menu.context).
// Зовут: feat/ext.js ×3, feat/nav-2.js ×2, feat/bm-manager.js ×2, feat/nav-order.js ×2, feat/nav.js ×1,
//   core/loop-2.js ×1, feat/ext-api.js ×1, feat/ext-dock.js ×1, feat/ext-wbar.js ×1, feat/nav-edit.js ×1.
// Отдаёт D.navOrder: navOwnHas, pinRows, extToggle, extWinsChanged, navOwnRows, navOwnHidden, extPinMenu, navRowItems,
//   navMenuBack, railBtns, extRailButtons.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от порядка: «меню Расширения», «булавка», «кнопка расширения справа», «пункты правой кнопки по строке»
//     ищут здесь; где строка стоит — feat/nav-order.js. Места расширений хранит nav-order.js (extPins, extPinSet).
//   - расширение закрепляют булавкой в его строке, как «Закрепить» в меню расширений Chrome; по умолчанию
//     не закреплено ничего: незакреплённые кнопки — шум, интерфейс лёгкий.
//   - меню строки, места расширения и «Расширения» — движок D.menu (kit/menu.js, Р3.3): стрелки, Esc, щелчок мимо,
//     посадка у края — как у всех наших меню. Пункты — navRowItems и extPinItems; extPinMenu — прежнее
//     открытое имя (его зовёт feat/ext.js для кнопок шапки окна); navRowMenu снят — строку открывает 'nav-row'.
//   - правая кнопка по кнопке расширения справа — D.menu.context 'nav-extrail' (4031); по строке панели — 'nav-row'
//     (4030, feat/nav-2.js). Shift или Alt — меню Chrome.
//   - место под галочку (svg.eo-ctx-mark) — от движка, только у меню с галочками (меню места); классы — как у
//     прежнего D.ext.extMenu: eo-cols-ctx eo-xw-ctx. У меню по правой кнопке (D.menu.context) классы — полем cls в
//     add(): маршрутизатор передаёт его с пачки r-menu-vladelec, до неё меню правой кнопки — просто .eo-ctx (в CSS
//     этих классов нет; feat/ext.js ищет .eo-xw-ctx только у меню своих кнопок шапки окна).
//   - фокус после закрытия меню строки и места — туда, где был до меню (navMenuBack), как у прежнего D.ext.extMenu:
//     якорь строки — обёртка без фокуса, без этого строка гаснет (:focus-within), а правка «Настроить панель…»
//     теряет рамку фокуса первой строки (:focus-visible идёт от прежнего фокуса).
// Камни:
//   - пункт меню — значок и подпись с булавкой и меткой места: D.menu кладёт их в кнопку
//     как есть; булавка гасит pointerdown и click — меню не закрывается, пункт не срабатывает.
//   - подсветка «Расширения» — только от .eo-extlist-menu: у меню строки (правая кнопка) тот же якорь.
//   - правая кнопка по пункту открытого меню «Расширения» — свой слушатель на пункте: маршрутизатор .eo-ctx пропускает.
// Проверка: tools/test/zones/levaya/r3-menu.js, tools/test/zones/rasshireniya/glaza-calc-knopki.js; подробно —
//   docs/resheniya/rasshireniya.md.
// Образец вызова:
//   D.navOrder.navOwnRows(box, proto);                      // из D.bmMan.navBookmarks: строки после «Создать» и «Поиска»
//   D.navOrder.extPinMenu('calc', e.clientX, e.clientY, btn); // меню места расширения у точки
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;

  // ── Наши строки после «Создать» и «Поиска»: «Оформление», «Расширения», закреплённые слева расширения (зовёт navBookmarks). ──
  let notesNav = null, lookNav = null, extNav = null;
  /* –00:42 (снимки 1213-161, 1213-162): пункты «⋯» справа — в левую панель; порядок над виджетом —
     Поиск, Оформление, Заметки, Калькулятор. «Калькулятор» и «Календарь» — в карточке на месте заметок
     (feat/nav-vidzhet.js); «Мои модули» — окно, как закреплённая строка; «Моё расширение» — просьба в поле ввода.
     Календарь и оба модульных — по умолчанию в «Ещё» (nav-order.js, NAV_NEW). Ключ строки — eo:<data-eo-ownnav>. */
  const OWN = [
    ['calc', 'Калькулятор', 'Calculator', 'calc', () => D.navVid.pick('calc'), true],
    ['calendar', 'Календарь', 'Calendar', 'calendar', () => D.navVid.pick('calendar'), true],
    ['mods', 'Мои модули', 'My modules', 'blocks', () => extToggle('mods'), true],
    ['myext', 'Моё расширение', 'My extension', 'puzzle', () => D.ext.extAddOwn(), false],
  ];
  const ownRows = new Map(); // id → строка
  // Своя строка слева есть всегда (спрятать — «Убрать в «Ещё»»): у такого модуля пункта «Закрепить в панели слева» нет
  // (решение оркестратора 13.12 по слову человека: строка и так на месте).
  const navOwnHas = (id) => id === 'notes' || OWN.some(([x]) => x === id);
  const pinRows = new Map(); // id → строка
  const navOn = (r, on) => {
    if (!r || on === r.hasAttribute('data-eo-on')) return;
    r.toggleAttribute('data-eo-on', on);
    if (on) r.setAttribute('data-menu-open', 'true'); else r.removeAttribute('data-menu-open'); // подсветка родного класса строки
    // Экранному чтецу — то же состояние на фокусируемом узле строки: меню открыто (aria-expanded) или окно открыто (aria-pressed).
    const el = r.querySelector('a, button') || r;
    if (el.hasAttribute('aria-haspopup')) el.setAttribute('aria-expanded', String(on));
    else if (el.hasAttribute('aria-pressed')) el.setAttribute('aria-pressed', String(on));
  };
  /* Закреплённое расширение — переключатель, как «Закладки» и родная «Панель активности»: окна нет — открыть; свёрнуто —
     развернуть; открыто — закрыть (настройки и записи модули хранят сами). «Открыто» для подсветки — видимое окно. */
  const extShown = (id) => { const w = D.hvw.extWins.get(id); return !!w && !w.min; };
  function extToggle(id) {
    const w = D.hvw.extWins.get(id);
    if (!w) D.ext.extOpen(id);
    else if (w.min) w.api.raise();
    else w.close();
  }
  // Окно расширения открылось, свернулось, развернулось или закрылось (раздел 68) — подсветка строк и кнопок рейла.
  function extWinsChanged() {
    if (signal.aborted) return;
    try { D.bmMan.navBookmarks(); extRailButtons(); D.ext.wbarPlace(); } catch {} // wbarPlace: точка «свёрнуто» и нажатость кнопок шапки — сразу
  }
  function navOwnRows(box, proto) {
    // строка зовётся «Оформление» (была «Darhanio»); строки «Закладки» и просьбы к Claude убраны: просьба —
    // «Настроить под себя» в меню оформления, список закладок — его «Ещё ›» и правая кнопка по закладке.
    // «Заметки» — на месте прежних «Закладок»; нажата — заметки на месте списка «Недавние» (feat/nav-notes.js).
    notesNav ||= D.bmMan.navRowMake(proto, D.t('Заметки', 'Notes'), D.hv.hvIcon('note', 20), 'data-eo-notesnav', () => D.navVid.notes(), { pressed: true, drag: true });
    lookNav ||= D.bmMan.navRowMake(proto, D.t('Оформление', 'Appearance'), D.hv.hvIcon('palette', 20), 'data-eo-looknav', (row) => D.svoy.toggleThemeMenu(row, { from: 'left' }), { menu: true, drag: true });
    extNav ||= D.bmMan.navRowMake(proto, D.t('Расширения', 'Extensions'), D.hv.hvIcon('puzzle', 20), 'data-eo-extnav', navExtMenu, { menu: true, drag: true });
    for (const [id, ru, en, icon, run, pressed] of OWN) {
      if (ownRows.has(id)) continue;
      const r = D.bmMan.navRowMake(proto, D.t(ru, en), D.hv.hvIcon(icon, 20), 'data-eo-ownnav', run, { pressed, drag: true });
      r.setAttribute('data-eo-ownnav', id);
      ownRows.set(id, r);
    }
    const own = OWN.map(([id]) => ownRows.get(id));
    const pins = D.navOrder.extPins();
    const want = D.ext.EXT_LIST.filter((x) => pins[x.id] === 'left');
    for (const [id, r] of pinRows) if (!want.some((x) => x.id === id)) { r.remove(); D.bmMan.navOwnEls.delete(r); pinRows.delete(id); }
    for (const x of want) {
      if (pinRows.has(x.id)) continue;
      const r = D.bmMan.navRowMake(proto, D.t(x.ru, x.en), D.hv.hvIcon(x.icon, 20), 'data-eo-extpin', () => extToggle(x.id), { pressed: true });
      r.setAttribute('data-eo-extpin', x.id);
      pinRows.set(x.id, r);
    }
    // Место в DOM (порядок по умолчанию): сразу после родных «Создать» и «Поиск» (их нет — первыми). Оформление, ниже
    // Заметки, закреплённые (калькулятор) —
    // (ТЗ заметок Т7).
    let prev = D.navOrder.navTopIn(box).at(-1) || null;
    for (const r of [lookNav, notesNav, ...own, extNav, ...want.map((x) => pinRows.get(x.id))]) {
      if (prev ? prev.nextElementSibling !== r : box.firstElementChild !== r) { if (prev) prev.after(r); else box.prepend(r); }
      prev = r;
    }
    // Спрятанные наши строки; в режиме настройки — бледные, на месте.
    const hid = D.navOrder.navLayout().hidden, { navEd } = D.navOrder; // navEd — режим «Настроить панель», feat/nav-edit.js
    for (const [r, key] of [[notesNav, 'eo:notes'], [lookNav, 'eo:look'], [extNav, 'eo:ext'], ...OWN.map(([id]) => [ownRows.get(id), `eo:${id}`])]) {
      if (!r) continue;
      const off = hid.includes(key);
      if ((off && !navEd) !== r.hasAttribute('data-eo-navhid')) r.toggleAttribute('data-eo-navhid', off && !navEd);
      if ((off && !!navEd) !== r.hasAttribute('data-eo-navdim')) r.toggleAttribute('data-eo-navdim', off && !!navEd);
    }
    const tm = D.svoy.mainThemeMenu();
    navOn(lookNav, !!tm && tm.eoBtn === lookNav);
    // «Заметки» видны — строка подсвечена, как «Оформление» с открытым меню. navOn пишет только смену:
    // запись того же значения — тоже мутация, наблюдатель левой панели позвал бы нас снова, и так по кругу.
    D.navNotes.apply(); // панель заметок под «Недавними»: claude.ai перерисовал список (или свернул его) — встать заново
    D.navVid.apply(); // калькулятор или календарь на месте заметок — следом за ними
    // Строки виджета — тем же правилом, что «Заметки»: что видно в карточке, та строка и подсвечена.
    const vid = D.navVid.shown();
    navOn(notesNav, D.navNotes.on() && !vid);
    navOn(ownRows.get('calc'), vid === 'calc');
    navOn(ownRows.get('calendar'), vid === 'calendar');
    navOn(ownRows.get('mods'), extShown('mods')); // окно «Мои модули» открыто — подсветка, как у закреплённого расширения
    navOn(extNav, document.querySelector('.eo-extlist-menu')?.eoToggle === extNav); // только своё меню: у меню строки (правая кнопка) якорь тот же
    for (const [id, r] of pinRows) navOn(r, extShown(id));
  }
  // Наши спрятанные строки — для меню «Ещё» (navMoreItems): { key, label, icon: () => узел, run }.
  function navOwnHidden() {
    const hid = D.navOrder.navLayout().hidden;
    if (!hid.length) return [];
    const ru = D.nav.NAVX_RU();
    const at = () => D.nav.navMoreRow(); // меню открываем у «Ещё»: сама строка спрятана
    return [
      ['eo:notes', ru ? 'Заметки' : 'Notes', () => D.hv.hvIcon('note', 16), () => D.navVid.notes()],
      ['eo:look', ru ? 'Оформление' : 'Appearance', () => D.hv.hvIcon('palette', 16), () => D.svoy.toggleThemeMenu(at() || lookNav, { from: 'left' })],
      ['eo:ext', ru ? 'Расширения' : 'Extensions', () => D.hv.hvIcon('puzzle', 16), () => extListMenu(at() || extNav)],
      ...OWN.map(([id, r, en, icon, run]) => [`eo:${id}`, ru ? r : en, () => D.hv.hvIcon(icon, 16), run]),
    ].filter(([k]) => hid.includes(k)).map(([key, label, icon, run]) => ({ key, label, icon, run }));
  }

  // ── Меню «Расширения»: под строкой (места нет — над ней), как своё «Ещё» (раздел 66). ──
  // Меню — движок D.menu (kit/menu.js, Р3.3): стрелки, Esc, щелчок мимо и посадка у края — как у всех наших меню;
  // повторное нажатие на строку закрывает (якорь). Классы и разметка пунктов — прежние, как у D.ext.extMenu.
  const XW = 'eo-cols-ctx eo-xw-ctx';
  // Пункт старого вида ({ label, icon: имя hvIcon, fn, checked, sep }) — в пункт D.menu. Место под галочку ставит движок
  // (kit/menu.js, fill): есть в меню пункт с галочкой — у всех, нет — ни у кого, как у родных меню без галочек.
  function menuItem(it) {
    if (it.sep) return { sep: true };
    const icon = D.hv.hvIcon(it.icon || '', 16);
    if (typeof it.checked === 'boolean') return { icon, label: it.label, check: it.checked, run: it.fn };
    return { icon, label: it.label, tip: it.tip, run: it.fn };
  }
  function navExtMenu(row) {
    extListMenu(row);
  }
  function extListMenu(anchor) {
    const ru = D.ext.extRu();
    // булавка справа в
    // строке, как «Закрепить» в меню расширений Chrome; нажатие — в левую панель и обратно, меню не закрывается.
    // Метка места и булавка — в подписи пункта: меню меряется и садится у края уже с ними.
    const looks = [];
    const items = D.ext.EXT_LIST.map((e) => {
      const n = document.createElement('span');
      n.className = 'eo-ctx-note';
      const pin = document.createElement('span');
      pin.className = 'eo-extpin-btn';
      pin.setAttribute('role', 'button');
      pin.append(D.hv.hvIcon('pin', 15));
      const pinLook = () => {
        const on = D.navOrder.extPins()[e.id] === 'left';
        pin.setAttribute('aria-pressed', String(on));
        pin.dataset.eoTip = on ? (ru ? 'Открепить' : 'Unpin') : (ru ? 'Закрепить слева' : 'Pin to sidebar');
        pin.setAttribute('aria-label', pin.title);
        const w = D.navOrder.extPins()[e.id];
        n.textContent = w === 'left' ? (ru ? 'слева' : 'left') : w === 'right' ? (ru ? 'справа' : 'right') : '';
      };
      pinLook();
      looks.push(pinLook);
      pin.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); });
      pin.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); D.navOrder.extPinSet(e.id, D.navOrder.extPins()[e.id] === 'left' ? '' : 'left'); pinLook(); });
      const label = document.createDocumentFragment();
      label.append(ru ? e.ru : e.en, n, ...(navOwnHas(e.id) ? [] : [pin])); // своя строка слева — булавки «слева» нет
      return menuItem({ label, icon: e.icon, tip: ru ? 'Правая кнопка — закрепить' : 'Right-click to pin', fn: () => D.ext.extOpen(e.id) });
    });
    const back = navMenuBack();
    const { el: m } = D.menu.open({
      id: 'nav-extlist', anchor, cls: `${XW} eo-extlist-menu`, onClose: () => { D.bmMan.navBookmarks(); back(); },
      items: [
        ...items,
        { sep: true },
        menuItem({ label: ru ? 'Моё расширение' : 'My extension', icon: 'puzzle', fn: D.ext.extAddOwn }), // WF1 09.12 (п. 5 человека): было «Создать своё»
      ],
    });
    if (!m) return null; // нажатие на строку закрыло открытое меню (onClose уже обновил подсветку)
    const btns = [...m.querySelectorAll(':scope > .eo-ctx-item')];
    D.ext.EXT_LIST.forEach((e, i) => {
      const b = btns[i];
      if (!b) return;
      b.dataset.eoExtId = e.id;
      // Правая кнопка по пункту открытого меню (маршрутизатор D.menu.context .eo-ctx пропускает) — меню места.
      b.addEventListener('contextmenu', (ev) => {
        if (ev.shiftKey || ev.altKey) return;
        ev.preventDefault();
        ev.stopPropagation();
        extPinMenu(e.id, ev.clientX, ev.clientY, anchor);
      });
    });
    D.bmMan.navBookmarks();
    return m;
  }
  // Меню места расширения (правая кнопка по пункту, по строке слева, по кнопке справа). head — пункты сверху.
  function extPinItems(id, head = []) {
    const e = D.ext.EXT_LIST.find((z) => z.id === id);
    if (!e) return null;
    const ru = D.ext.extRu(), p = D.navOrder.extPins()[id] || '';
    return [
      ...head,
      { label: ru ? `Открыть «${e.ru}»` : `Open ${e.en}`, icon: e.icon, fn: () => D.ext.extOpen(id) },
      { sep: true },
      ...(navOwnHas(id) ? [] : [{ label: ru ? 'Закрепить в панели слева' : 'Pin to left sidebar', icon: 'panelL', checked: p === 'left', fn: () => D.navOrder.extPinSet(id, p === 'left' ? '' : 'left') }]),
      { label: ru ? 'Закрепить в панели справа' : 'Pin to right bar', icon: 'panelR', checked: p === 'right', fn: () => D.navOrder.extPinSet(id, p === 'right' ? '' : 'right') },
      ...(p ? [{ label: ru ? 'Открепить' : 'Unpin', icon: 'close', fn: () => D.navOrder.extPinSet(id, '') }] : []),
    ].map(menuItem);
  }
  // Меню закрылось (выбор, Esc, щелчок мимо) — фокус туда, где был до меню, если он никуда не ушёл (как у прежнего
  // D.ext.extMenu): выбор, сам поставивший фокус («Настроить панель…»), не трогаем.
  function navMenuBack(back = document.activeElement) {
    return () => setTimeout(() => {
      const a = document.activeElement;
      if (back?.isConnected && back !== document.body && (!a || a === document.body || a === document.documentElement)) back.focus({ preventScroll: true });
    }, 0);
  }
  function extPinMenu(id, x, y, anchor, head = []) {
    const items = extPinItems(id, head);
    return items ? D.menu.open({ id: 'nav-extpin', at: { x, y }, anchor, cls: XW, items, onClose: navMenuBack() }).el : null;
  }
  // Пункты меню строки блока (правая кнопка — D.menu.context 'nav-row', feat/nav-2.js): сверху «Настроить панель…», под
  // чертой — «Убрать в «Ещё»», у закреплённого расширения — где закрепить. У строк виджетов («Калькулятор», «Календарь»,
  // «Заметки») над ними, за чертой, — скрепка «Показывать в шапке» (была в пунктах «⋯» справа; ext-wbar.js).
  function navRowItems(w, key) {
    const ru = D.nav.NAVX_RU();
    const top = { label: ru ? 'Настроить панель…' : 'Edit sidebar…', icon: 'sliders', fn: () => D.navOrder.navEditOpen(w) }; // имя — как у родного пункта в «More»
    if (key.startsWith('ext:')) return extPinItems(key.slice(4), [top, { sep: true }]) || [];
    const label = D.navOrder.navRowLabel(w);
    const wb = key.startsWith('eo:') && D.ext.wbarPinItem(key.slice(3));
    // «Заметки» — свои пункты под «Настроить панель…»: показать, «Показывать автоматически», «Версия ›».
    // Они уже в виде движка D.menu (подменю «Версия ›») — menuItem их не переводит.
    const own = key === 'eo:notes' ? [{ sep: true }, ...D.navNotes.navItems()] : [];
    return [
      ...[...(wb ? [wb, { sep: true }] : []), top].map(menuItem),
      ...own,
      ...(key === 'more' || key.startsWith('top:') ? [] : [{ sep: true }, { label: ru ? `Убрать «${label}» в «Ещё»` : `Move “${label}” to More`, icon: 'toMore', fn: () => D.nav.setNavShown(key, false) }].map(menuItem)),
    ];
  }

  // ── Кнопки расширений, закреплённых справа: в шапке перед «Оформлением» (и перед ✕ вкладки, если она там). ──
  const railBtns = new Map(); // id → кнопка
  function extRailButtons() {
    if (signal.aborted) return;
    const theme = document.querySelector('.eo-theme');
    const pins = D.navOrder.extPins();
    const want = theme ? D.ext.EXT_LIST.filter((x) => pins[x.id] === 'right') : [];
    for (const [id, b] of railBtns) if (!want.some((x) => x.id === id)) { b.remove(); railBtns.delete(id); }
    if (!want.length) return;
    const proto = D.context.activityButton() || theme;
    const seq = want.map((x) => {
      let b = railBtns.get(x.id);
      if (b) return b;
      b = proto.cloneNode(true);
      for (const a of [...b.attributes]) if (!['type', 'class', 'data-cds', 'data-cds-icon-only', 'data-cds-ghost'].includes(a.name)) b.removeAttribute(a.name);
      b.classList.remove('eo-theme');
      b.classList.add('eo-extrail');
      b.setAttribute('data-eo-extrail', x.id);
      b.setAttribute('aria-label', D.t(x.ru, x.en));
      b.dataset.eoTip = D.t(x.ru, x.en);
      const icon = b.querySelector('[data-cds="Icon"]');
      if (icon) icon.replaceChildren(D.hv.hvIcon(x.icon, 18)); else b.replaceChildren(D.hv.hvIcon(x.icon, 18));
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); extToggle(x.id); });
      railBtns.set(x.id, b);
      return b;
    });
    const g = theme.parentElement;
    const tabX = g.querySelector(':scope > .eo-tabx');
    const anchor = tabX && tabX.nextElementSibling === theme ? tabX : theme;
    if (seq.some((b, i) => b.nextElementSibling !== (seq[i + 1] || anchor))) anchor.before(...seq);
    for (const b of seq) {
      const on = extShown(b.getAttribute('data-eo-extrail'));
      if (String(on) !== b.getAttribute('aria-pressed')) b.setAttribute('aria-pressed', String(on));
    }
  }

  // Правая кнопка по кнопке расширения справа — меню места (D.menu.context, зона 3 levaya: 4000 + 10 × 3 + 1).
  signal.addEventListener('abort', D.menu.context.add({
    id: 'nav-extrail', prio: 4031, cls: XW,
    match: (e) => { const b = e.target.closest('[data-eo-extrail]'); return b && { b, anchor: b, back: document.activeElement }; },
    items: (ctx) => extPinItems(ctx.b.getAttribute('data-eo-extrail')) || [],
    onClose: (why, ctx) => navMenuBack(ctx.back)(),
  }));

  Object.defineProperties(D.navOrder, Object.getOwnPropertyDescriptors({
    navOwnHas, pinRows, extToggle, extWinsChanged, navOwnRows, navOwnHidden, extPinMenu, navRowItems, navMenuBack, railBtns,
    extRailButtons,
  }));
})();
