// feat/ext-wbar.js — расширения: кнопки виджетов в шапке (.eo-wbar) и скрепка «Показывать в шапке» (пункт меню строки слева).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/67-ext.css.
// Опоры: D.SEL, D.html, D.sidePane, D.signal, D.t, feat/ext-dock.js (D.ext.WBAR, D.ext.wdockState, D.ext.wbarClick),
//   feat/ext.js (D.ext.EXT_LIST, D.ext.extRu), feat/ext-api.js (D.ext.extMoreBtn), core/loop.js (D.loop.schedule),
//   feat/html.js (D.hv.hvIcon), feat/nav-own.js (D.navOrder.extPinMenu), feat/html-win.js (D.hvw.extWins).
// Зовут: feat/nav-own.js ×2, feat/header.js ×1, feat/ext-dock.js ×1, feat/ext-2.js ×1.
// Отдаёт D.ext: wbarPinItem, wbarPlace, wbarPins.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - в шапке справа — только закреплённые скрепкой расширения, по умолчанию ни одного: незакреплённые кнопки — шум. Скрепка, список закреплённых и место кнопок в
//     трёх видах шапки (правая панель Code, шапка с «⋯», обычный чат, полный просмотр) — одна подсистема, здесь.
//   - нажатие кнопки — wbarClick (feat/ext-dock.js): окно модуля или панель над полем ввода.
//   - распил-2 (10.12): перенос строк 540–544, 706–789 и 797–863 прежнего feat/ext.js без правок.
// Камни:
//   - .eo-wbar лежит в body (position: fixed) — DOM claude.ai не трогаем; место считается каждый кадр (wbarPlace) от
//     соседней кнопки шапки (её классы — вид, её цвет значка), не влезло — кнопки прячутся.
//   - левее всей группы кнопок у «⋯»: иначе панель перекрывала «Оформление» и закреплённые справа и ела нажатия.
// Проверка: tools/test/zones/rasshireniya/vidzhety.js (закреплённый «Калькулятор» в шапке), r3-calc-okno.js (нажатость,
//   точка «свёрнуто»); подробно — docs/resheniya/rasshireniya.md.
// Образец вызова:
//   D.ext.wbarPlace();                         // шаг цикла и смена окон: место, видимость, нажатость кнопок
//   D.ext.wbarPinItem('calc');                 // пункт «Показывать в шапке» для меню строки ({ label, icon, checked, fn })
(() => {
  const D = globalThis.Darhanio;
  const { html, sidePane, signal } = D;
  const { EXT_LIST, extRu } = D.ext; // feat/ext.js
  const { extMoreBtn } = D.ext; // feat/ext-api.js
  const { WBAR, wdockState, wbarClick } = D.ext; // feat/ext-dock.js
  /* Кнопки виджетов в шапке — часть раздела 68б (панель над полем ввода — feat/ext-dock.js):
     • .eo-wbar — три кнопки (калькулятор, календарь, заметки). Правая панель Code (eo-dock) — на месте кнопки записи
       (её убрали): правее «⋯» сессии, вид и размер — как у «+»; шапка Code без панели — левее «⋯»; обычный
       чат — правее «⋯» у названия. Лежит в body (position: fixed), как кнопка записи: DOM claude.ai не трогаем.
       Калькулятор — плавающее окно (extToggle, раздел 70); календарь и заметки — панель над полем ввода. Свёрнутое
       окно улетает в свою кнопку (extMin), на кнопке точка. Правая кнопка — меню места (закрепить слева/справа).
  */
  /* в шапке —
     только закреплённые кнопки виджетов; скрепка — справа в пунктах «Калькулятор», «Календарь», «Заметки» меню «⋯»
     (extMenuItems), открепить — там же или правой кнопкой по кнопке в шапке. По умолчанию не закреплено ничего.
     13.12 пункты из «⋯» ушли в левую панель — скрепка теперь пунктом «Показывать в шапке» в
     меню правой кнопки строк «Калькулятор», «Календарь», «Заметки» (wbarPinItem).
     localStorage darhanio.wbar.pins — список id; вкладки синхронизирует storage. */
  const WBAR_PINS = 'darhanio.wbar.pins';
  let wbarPinsC = null;
  function wbarPins() {
    if (wbarPinsC) return wbarPinsC;
    let v = null;
    try { v = JSON.parse(localStorage.getItem(WBAR_PINS) || 'null'); } catch {}
    return (wbarPinsC = Array.isArray(v) ? WBAR.map((x) => x.id).filter((id) => v.includes(id)) : []);
  }
  function wbarPinSet(id, on) {
    const l = wbarPins().filter((x) => x !== id).concat(on ? [id] : []);
    wbarPinsC = WBAR.map((x) => x.id).filter((x) => l.includes(x));
    try { if (wbarPinsC.length) localStorage.setItem(WBAR_PINS, JSON.stringify(wbarPinsC)); else localStorage.removeItem(WBAR_PINS); } catch {}
    wbarPlace();
    D.loop.schedule(); // место кнопок в строке правой панели — от числа закреплённых (feat/header.js titleButtons, wbarW)
  }
  addEventListener('storage', (e) => { if (e.key === WBAR_PINS || e.key === null) { wbarPinsC = null; wbarPlace(); } }, { signal });
  // Скрепка — пункт меню правой кнопки по строке «Калькулятор», «Календарь», «Заметки» в левой панели (feat/nav-own.js,
  // navRowItems): галочка — кнопка в шапке есть; выбор — закрепить или открепить. Вид пункта — как «Закрепить в панели
  // слева» (значок, подпись, галочка).
  function wbarPinItem(id) {
    if (!WBAR.some((x) => x.id === id)) return null;
    const on = wbarPins().includes(id);
    return { label: extRu() ? 'Показывать в шапке' : 'Show in title bar', icon: 'pin', checked: on, fn: () => wbarPinSet(id, !on) };
  }

  let wbar = null;
  const wbarBtns = new Map(); // id → кнопка
  function wbarAnchor() {
    if (html.classList.contains('eo-dock')) {
      const plus = sidePane()?.querySelector('button[aria-label="Новая вкладка"], button[aria-label="New tab"]');
      const chev = document.querySelector('[data-eo-tb-chev]:not([data-eo-fold-trig])'); // спрятанная под плашкой «•••» — не граница
      const p = plus?.getBoundingClientRect(), c = chev?.getBoundingClientRect();
      if (p?.width) {
        const g = document.querySelector('[data-eo-tb-end]');
        const ls = g ? [...g.children].map((x) => x.getBoundingClientRect()).filter((x) => x.width).map((x) => x.left) : [];
        // r20-papka2: «⌄» — первой в правой группе (feat/header.js, раздел 11): виджеты — с места «+» (она сдвинута за
        // плашку папки), не дальше «⌄».
        if (c?.width) ls.push(c.left);
        return { tpl: plus, x: p.left, y: p.top, w: p.width, h: p.height, lim: (ls.length ? Math.min(...ls) : innerWidth) - 4, dir: 1 };
      }
    }
    const bar = document.querySelector('.epitaxy-titlebar');
    const more = bar && extMoreBtn(bar);
    // Левее всей группы кнопок шапки, где «⋯»: левее «⋯» стоят «Панель активности», наши «Оформление» и кнопки
    // закреплённых справа расширений — панель виджетов (fixed, в body) их перекрывала и съедала нажатия.
    if (more?.getClientRects().length) {
      const r = more.getBoundingClientRect();
      const ls = [...(more.closest('.epitaxy-titlebar-end')?.querySelectorAll('button, a') || [])].map((b) => b.getBoundingClientRect()).filter((b) => b.width && b.top < r.bottom && b.bottom > r.top).map((b) => b.left);
      return { tpl: more, x: Math.min(r.left, ...ls) - 4, y: r.top, w: r.height, h: r.height, lim: innerWidth, dir: -1 };
    }
    // «⋯» у названия чата — первая кнопка меню шапки (длинное название уводит её правее середины экрана).
    // Правее — до первого соседа шапки (плашка «Free plan · Upgrade», «Files»): его блок целиком, не только кнопка.
    // Не влезли — как в новом чате, левее правых кнопок.
    const ctl = [...document.querySelectorAll('header button, header a')];
    const hm = ctl.find((b) => b.matches('[aria-haspopup="menu"]') && b.getBoundingClientRect().width);
    if (hm) {
      const n = Math.max(1, wbarPins().length), r = hm.getBoundingClientRect(), W = n * r.height + (n - 1) * 2;
      let lim = innerWidth - 8;
      for (const b of ctl) {
        let e = b;
        if (!(e.getBoundingClientRect().left > r.right)) continue;
        while (e.parentElement && !e.parentElement.matches('header') && e.parentElement.getBoundingClientRect().left > r.right) e = e.parentElement;
        lim = Math.min(lim, e.getBoundingClientRect().left - 4);
      }
      if (r.right + 4 + W <= lim) return { tpl: hm, x: r.right + 4, y: r.top, w: r.height, h: r.height, lim, dir: 1 };
    }
    // Новый чат (/new) — названия нет: левее правых кнопок шапки («Инкогнито»; в чате — «Files»).
    const rt = ctl.filter((b) => { const r = b.getBoundingClientRect(); return r.width && r.left > innerWidth * 0.75; })
      .sort((p, q) => p.getBoundingClientRect().left - q.getBoundingClientRect().left)[0];
    if (rt) { const r = rt.getBoundingClientRect(); return { tpl: rt, x: r.left - 4, y: r.top, w: r.height, h: r.height, lim: innerWidth, dir: -1 }; }
    return null;
  }
  // Полный просмотр: кнопки — столбиком на оси
  // кнопок шапки (CSS 67, после группы и перед «•••»), «•••» и папка — ниже на число видимых (--eo-wb-n на html).
  function wbarFullAnchor() {
    const bar = document.querySelector(D.SEL.title);
    const tpl = bar && (extMoreBtn(bar) || [...bar.querySelectorAll(D.SEL.btn)].find((b) => b.getClientRects().length));
    return tpl ? { tpl, full: true, w: 28, h: 28 } : null;
  }
  function wbarN(k) {
    const v = k ? String(k) : '';
    if (html.style.getPropertyValue('--eo-wb-n') !== v) { if (v) html.style.setProperty('--eo-wb-n', v); else html.style.removeProperty('--eo-wb-n'); }
  }
  function wbarPlace() {
    if (signal.aborted) return;
    const pins = wbarPins();
    const a = !pins.length ? null : html.classList.contains('eo-full') ? wbarFullAnchor() : wbarAnchor();
    wbarN(a?.full ? pins.filter((id) => EXT_LIST.some((z) => z.id === id)).length : 0); // только кнопки, что есть (как wbar ниже)
    if (!a) { if (wbar && !wbar.hidden) wbar.hidden = true; return; }
    if (!wbar) {
      const ru = extRu();
      wbar = document.createElement('div');
      wbar.className = 'eo-wbar';
      wbar.setAttribute('role', 'toolbar');
      wbar.setAttribute('aria-label', D.t('Виджеты', 'Widgets'));
      for (const x of WBAR) {
        const e = EXT_LIST.find((z) => z.id === x.id);
        if (!e) continue;
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.eoWb = x.id;
        b.dataset.eoTip = D.t(e.ru, e.en); // подсказка как у родных кнопок шапки (kit/toast.js)
        b.setAttribute('aria-label', b.dataset.eoTip);
        b.setAttribute('aria-pressed', 'false');
        b.append(D.hv.hvIcon(e.icon, 18)); // 18 — как у кнопок расширений справа (feat/nav-own.js), они в той же строке и колонке
        b.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); wbarClick(x.id); });
        b.addEventListener('contextmenu', (ev) => {
          if (ev.shiftKey || ev.altKey) return;
          ev.preventDefault();
          ev.stopPropagation();
          D.navOrder.extPinMenu(x.id, ev.clientX, ev.clientY, b, [{ label: ru ? 'Убрать из шапки' : 'Remove from title bar', icon: 'pin', fn: () => wbarPinSet(x.id, false) }, { sep: true }]);
        });
        wbarBtns.set(x.id, b);
        wbar.append(b);
      }
      document.body.append(wbar);
    }
    // Вид — как у соседней кнопки шапки: её классы (подложка под мышью), размер и цвет значка.
    const cls = `${a.tpl.className} eo-wb`;
    for (const [id, b] of wbarBtns) {
      if (b.dataset.cls !== cls) { b.dataset.cls = cls; b.className = cls; }
      if (b.hidden !== !pins.includes(id)) b.hidden = !pins.includes(id);
    }
    const n = pins.length, W = n * a.w + (n - 1) * 2;
    const x = a.full ? 0 : a.dir > 0 ? a.x : a.x - W;
    if (!a.full && (x < 0 || x + W > a.lim)) { if (!wbar.hidden) wbar.hidden = true; return; }
    const v = { left: a.full ? '' : `${Math.round(x)}px`, top: a.full ? '' : `${Math.round(a.y)}px`, '--eo-wb-w': `${Math.round(a.w)}px`, '--eo-wb-h': `${Math.round(a.h)}px`,
      '--eo-wb-c': getComputedStyle(a.tpl.querySelector('[data-cds="Icon"], svg') || a.tpl).color };
    for (const [k, y] of Object.entries(v)) if (wbar.style.getPropertyValue(k) !== y) wbar.style.setProperty(k, y);
    const st = wdockState();
    for (const [id, b] of wbarBtns) {
      const w = D.hvw.extWins.get(id);
      const on = String(st.id === id || (!!w && !w.min));
      if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on);
      if (!!w?.min !== b.hasAttribute('data-eo-min')) b.toggleAttribute('data-eo-min', !!w?.min);
    }
    if (wbar.hidden) wbar.hidden = false;
  }
  signal.addEventListener('abort', () => { wbar?.remove(); wbar = null; wbarBtns.clear(); html.style.removeProperty('--eo-wb-n'); });

  Object.defineProperties(D.ext, Object.getOwnPropertyDescriptors({
    wbarPinItem, wbarPlace, wbarPins,
  }));
})();
