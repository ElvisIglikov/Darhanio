// feat/nav.js — левая навигация, полоса свёрнутой панели, жёлтые метки.
// Пила (tools/pila) из content.js: «6. «Панель активности»», «Общий цикл», «52. Левая навигация: «Создать», «Поиск»…». Часть 1 из 2: порядок действий при загрузке (п. 2.3).
//
// Разделы: 52. Левая навигация: «Создать», «Поиск», «Ещё» — остальное в «Ещё».
// Стили: css/05-nav.css, css/08-nav.css, css/21-nav.css, css/37-nav.css, css/42-nav.css, css/45-nav.css,
//   css/50-nav.css, css/66-nav.css.
// Опоры: D.SEL, D.html, D.qsAll, D.ru, feat/dock-2.js (D.dock.railOpen, D.dock.railShown, D.dock.lastOpen),
//   core/loop.js (D.loop.schedule, D.loop.warm), feat/uizoom.js (D.uizoom.asideW),
//   feat/context.js (D.context.activityButton), feat/context-2.js (D.context.peeking),
//   feat/nav-edit.js (D.navOrder.navEd), feat/nav-order.js (D.navOrder.navOwnHide), kit/menu.js (D.menu.shut),
//   feat/nav-own.js (D.navOrder.navOwnHidden), feat/nav-2.js (D.nav.navDragStart).
// Зовут: feat/nav-2.js ×9, feat/nav-edit.js ×7, core/loop-2.js ×4, feat/bm-manager.js ×3, feat/nav-own.js ×3,
//   feat/nav-order.js ×2, feat/context.js ×1, feat/context-2.js ×1.
// Отдаёт D.nav: sidebarRail, syncRail, toggleRail, attnIcons, attnT, NAVX_KEY, NAVX_RU, navShown, navBox, navRows,
//   navMoreRow, navLabel, navExtras, setNavShown, navMoreMenu, navCloseMenu, navMoreItems.
// Пишет в чужое: D.dock.lastOpen.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - полоса свёрнутой панели: aside уже 80 px — data-eo-rail (sidebarRail); «Панель активности» открывается кнопкой
//     claude.ai (syncRail, toggleRail), не чаще раза в 3 с.
//   - жёлтые метки (attnIcons): значок строки чата, у которого claude.ai рисует тёплый цвет, — data-eo-attn; у открытого
//     чата справа всегда значок среды, «…» — никогда.
//   - раздел 52: строки навигации, кроме «Создать», «Поиск» и «Ещё», спрятаны в «Ещё»; вернуть — кнопкой,
//     правой кнопкой или перетаскиванием, выбор — localStorage (NAVX_KEY). «Закреплённые» → «Избранное» — стилем
//     (data-eo-fav), текст React не трогаем.
// Камни:
//   - всё отмечено в родном «Edit sidebar…» — claude.ai убирает «Ещё»: прячем, только пока «Ещё» на месте.
//   - блок строк (navBox) ищем как общего родителя родных [data-nav-item], не по классу и не по одному testid: в новой
//     панели claude.ai nav-pin-rows — пустой чужой список.
//   - пока идёт ответ, claude.ai кладёт «Выполняется» вместо значка среды и рисует «…»: значок помним (envSeen) и кладём
//     копию; не видели — вид среды по подписи строки.
//   - D.nav.attnT пишет главный наблюдатель (core/loop-2.js), снимает по abort.
// Проверка: tools/test/zones/levaya/ (levaya — «Настроить панель», «Ещё»; svernuta — свёрнутая панель).
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, qsAll } = D;

  function sidebarRail() {
    const a = document.querySelector('aside.dframe-sidebar');
    if (!a) return;
    const w = D.uizoom.asideW(a);
    if (w && (w < 80) !== a.hasAttribute('data-eo-rail')) a.toggleAttribute('data-eo-rail', w < 80);
  }
  function syncRail() {
    const b = D.context.activityButton();
    if (!b || document.hidden || D.context.peeking) return;
    if (!D.dock.railOpen() && D.dock.railShown()) html.classList.remove('eo-rail-show'); // закрыли кликом мимо
    if (D.dock.railOpen() && !D.dock.railShown() && Date.now() - D.dock.lastOpen >= 3000) { D.dock.lastOpen = Date.now(); b.click(); }
  }

  function toggleRail() {
    html.classList.toggle('eo-rail-show');
    if (D.dock.railShown() && !D.dock.railOpen()) D.context.activityButton()?.click();
    D.loop.schedule();
  }
  function attnIcons() {
    for (const el of document.querySelectorAll('aside.dframe-sidebar [data-row-key^="code:"] :is(svg, [data-cds="Icon"])')) {
      const on = [el, ...el.querySelectorAll('*')].some((n) => {
        const s = getComputedStyle(n);
        return (n.matches('[data-cds="Icon"]') && D.loop.warm(s.color)) || (n.closest('svg') && (D.loop.warm(s.fill) || D.loop.warm(s.stroke))) ||
          D.loop.warm(s.backgroundColor);
      });
      if (on !== el.hasAttribute('data-eo-attn')) el.toggleAttribute('data-eo-attn', on);
    }
    envGlyphs();
  }
  /* у открытого чата в «Недавних» справа всегда значок среды (облако, компьютер), «…» — никогда.
     Значок вместо «…» при наведении и у открытой строки ставит CSS 21 (раздел 26). Но пока идёт ответ, claude.ai кладёт в
     [data-row-decoration] «Выполняется» вместо значка среды и у открытой строки (data-menu-at-rest) рисует «…» — живой
     DOM 12.12, полигон «Ничего не делай». Значок среды строки помним, пока он есть (envSeen: ключ строки → узел), и у
     открытой строки без него кладём копию в кнопку «…» ([data-eo-envglyph], точки гасит CSS 21). Нажатие и правая
     кнопка — родное меню строки. Не видели значка у этой строки (страницу открыли, когда ответ уже шёл, — так у главного
     чата человека, снимок 79) — вид среды по подписи строки (первой в ней идёт «Выполняется», поэтому смотрим все):
     «Облако»/«Cloud» — облако, «имя · Подключено» (Remote Control) — bridge, значок — с другой строки того же вида или
     запомненный (envKind: вид → узел; значок — знак шрифта значков, сами его не нарисуем). Иначе ничего. */
  D.SEL.add('levaya', {
    navCodeLi: 'aside.dframe-sidebar [data-row-key^="code:"] li', // строка чата в «Недавних»
    navRowKey: '[data-row-key]', // обёртка строки с её ключом
    navEnvGlyph: '[data-row-decoration] [data-env-glyph]', // значок среды строки (облако, монитор)
    navRowDots: '[data-row-controls] button[aria-haspopup="menu"]', // кнопка «…» строки
    navRowAttn: '[data-attention], [data-row-decoration] [data-eo-attn]', // метка «ждёт ответа», «непрочитанный»
    navRowSub: '[data-find-omitted]', // подписи строки для поиска: «Выполняется», «Облако», «имя · Подключено»
    navRowFocus: 'a, button', // фокусируемый узел строки навигации (feat/nav-own.js: aria-pressed у «Заметок»)
  });
  const envSeen = new Map(), envKind = new Map();
  function envGlyphs() {
    for (const li of document.querySelectorAll(SEL.navCodeLi)) {
      const key = li.closest(SEL.navRowKey).getAttribute('data-row-key');
      const g = li.querySelector(SEL.navEnvGlyph);
      if (g) { envSeen.set(key, g); envKind.set(g.getAttribute('data-env-glyph'), g); }
      const btn = li.querySelector(SEL.navRowDots);
      if (!btn) continue;
      let src = null;
      // метка «ждёт ответа», «непрочитанный» — сама на месте «…» (CSS 21): значок среды под неё не кладём
      if (!g && li.hasAttribute('data-menu-at-rest') && !li.querySelector(SEL.navRowAttn)) {
        src = envSeen.get(key) || null;
        if (!src) {
          const sub = [...li.querySelectorAll(SEL.navRowSub)].map((x) => x.textContent.trim());
          const kind = sub.some((t) => /^(Облако|Cloud)$/.test(t)) ? 'cloud' : sub.some((t) => t.includes(' · ')) ? 'bridge' : '';
          if (kind) src = [...document.querySelectorAll(SEL.navCodeLi)].map((x) => x.querySelector(SEL.navEnvGlyph)).find((x) => x?.getAttribute('data-env-glyph') === kind) || envKind.get(kind) || null;
        }
      }
      const mine = btn.querySelector(':scope > [data-eo-envglyph]'), kind = src?.getAttribute('data-env-glyph') || '';
      if ((mine?.getAttribute('data-eo-envglyph') || '') === kind) continue;
      mine?.remove();
      if (!src) continue;
      const c = src.cloneNode(true);
      c.setAttribute('data-eo-envglyph', kind);
      btn.append(c);
    }
  }
  let attnT = setTimeout(() => { attnT = 0; attnIcons(); }, 300);

  /* ───────────── 52. Левая навигация: «Создать», «Поиск», «Ещё» — остальное в «Ещё» ─────────────
     Строки навигации claude.ai (обёртки в блоке navBox(), у каждой [data-nav-item]),
     кроме «Ещё», по умолчанию прячем (data-eo-navx) и показываем пунктами сверху меню «Ещё» — щелчок жмёт спрятанную
     родную строку (переход тот же). Вернуть в панель: кнопка у пункта, правая кнопка по пункту или перетащить пункт в
     панель. Убрать в «Ещё»: правая кнопка по строке или перетащить строку на «Ещё». Возвращённые — localStorage.
     Родное «Edit sidebar…» не трогаем: то, что оно уводит в «Ещё», claude.ai показывает там само.
     всё отмечено —
     claude.ai убирает «Ещё», и спрятанным строкам некуда уйти. Прячем, только пока «Ещё» на месте; нет его — строки
     видны все, «Убрать в «Ещё»» не предлагаем.
     прячем всегда; «Ещё» у claude.ai нет — своя строка «Ещё»
     (data-eo-navmore, раздел 66) с нашим меню тех же пунктов. */
  const NAVX_KEY = 'darhanio.navShown';
  const NAVX_RU = () => D.ru();
  function navShown() { try { const v = JSON.parse(localStorage.getItem(NAVX_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
  /* Блок строк навигации (08.12.2026). У claude.ai/code (снимок Claude Desktop 3.1623) строки — в
     [data-testid=nav-pin-rows]; в новой левой панели claude.ai (чат, /new, 08.12) строки [data-nav-item] — прямо в
     nav.dframe-nav-scroll вместе с «New» и «Search», а nav-pin-rows там — встроенный чужой список (пустой): наши строки
     вставали туда обломком, родные не прятались. Блок — общий родитель родных строк [data-nav-item] (в nav-pin-rows —
     он сам); строк больше там, где их больше, поровну — nav-pin-rows; строк нет — nav-pin-rows. Не к классу и не к
     одному testid. Метка data-eo-navbox — для CSS и обработчиков. */
  let navBoxOn = null; // где стоит data-eo-navbox
  function navBox() {
    const groups = new Map(), free = [];
    for (const el of qsAll(SEL.navItem)) { // список до прихода или ухода строк (qsAll), не обход страницы на вызов
      if (el.closest('[role="menu"], [role="dialog"], .eo-ctx, .eo-navedit')) continue; // пункты открытых меню — не строки панели
      const pin = el.closest('[data-testid="nav-pin-rows"]');
      if (pin) groups.set(pin, (groups.get(pin) || 0) + 1); else free.push(el);
    }
    if (free.length) {
      let p = free[0].parentElement;
      while (p && !free.every((x) => p.contains(x))) p = p.parentElement;
      if (p) groups.set(p, (groups.get(p) || 0) + free.length);
    }
    let box = null, n = 0;
    for (const [b, c] of groups) if (c > n || (c === n && b.matches('[data-testid="nav-pin-rows"]'))) { box = b; n = c; }
    box ||= qsAll(SEL.navPin)[0] || null;
    if (navBoxOn && navBoxOn !== box) navBoxOn.removeAttribute('data-eo-navbox');
    navBoxOn = box;
    if (box && !box.hasAttribute('data-eo-navbox')) box.setAttribute('data-eo-navbox', '');
    return box;
  }
  function navRows() {
    const out = [];
    for (const w of navBox()?.children || []) {
      const el = w.matches('[data-nav-item]') ? w : w.querySelector('[data-nav-item]');
      const key = el?.getAttribute('data-nav-item');
      if (key && key !== 'more') out.push({ w, el, key });
    }
    return out;
  }
  function navMoreRow() { const b = navBox(); return b?.querySelector('[data-nav-item="more"]') || b?.querySelector(':scope > [data-eo-navmore]') || null; }
  // Подпись строки панели. Значок — шрифтовой (span[data-cds="Icon"], символ Anthropicons): его буква попадала в подпись
  // («▤Проекты»); у Code рядом бейдж «Upgrade» («CodeUpgrade»). Берём первый текст строки вне значков, клавиш, кнопок при
  // наведении и бейджей — и только прямой текст его элемента (вложенный бейдж не цепляем).
  const NAV_NOTXT = 'svg, [data-cds="Icon"], kbd, .sr-only, [data-row-controls], [data-cds="Badge"], [data-trailing-slot]';
  function navLabel(el) {
    const t = el.querySelector('[data-cds="OverflowTooltip"]');
    if (t?.textContent.trim()) return t.textContent.trim();
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (!n.textContent.trim() || n.parentElement?.closest(NAV_NOTXT)) continue;
      const own = [...n.parentElement.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('').trim();
      if (own) return own;
    }
    const c = el.cloneNode(true);
    c.querySelectorAll(NAV_NOTXT).forEach((k) => k.remove());
    return (c.textContent || '').trim();
  }
  function navExtras() {
    const shown = navShown();
    for (const { w, el, key } of navRows()) {
      const off = !shown.includes(key); // всегда — нет «Ещё» у claude.ai, есть своё (раздел 66)
      // в режиме «Настроить панель» (раздел 70) спрятанные видны бледными (data-eo-navdim) — их можно вернуть «глазом».
      const hide = off && !D.navOrder.navEd;
      if (hide !== w.hasAttribute('data-eo-navx')) w.toggleAttribute('data-eo-navx', hide);
      if ((off && !hide) !== w.hasAttribute('data-eo-navdim')) w.toggleAttribute('data-eo-navdim', off && !hide);
      if (!hide && el.getAttribute('draggable') !== 'true') el.setAttribute('draggable', 'true');
    }
    // «Закреплённые» → «Избранное»: подпись меняем стилем (data-eo-fav, CSS 52), текст React не трогаем.
    // WF2 09.12 (Г5б, шаги кадра): список закреплённых — из памяти D.qsAll (левая панель, вне ленты), подпись — поиском
    // внутри него: поиск по всему документу шёл каждый кадр (0,35 мс на круг lenta-4000).
    for (const t of qsAll('[data-pinned-list]').flatMap((l) => (l.isConnected ? [...l.querySelectorAll(':scope [data-sidebar-group-label] [data-group-name] [data-cds="OverflowTooltip"]')] : []))) {
      const fav = /[а-яё]/i.test(t.textContent) ? 'Избранное' : 'Favorites';
      if (t.getAttribute('data-eo-fav') !== fav) t.setAttribute('data-eo-fav', fav);
    }
  }
  function setNavShown(key, on) {
    if (key.startsWith('eo:')) { D.navOrder.navOwnHide(key, !on); return; } // наши строки («Оформление», «Расширения», «Закладки») — раздел 70
    const s = navShown().filter((k) => k !== key);
    if (on) s.push(key);
    try { localStorage.setItem(NAVX_KEY, JSON.stringify(s)); } catch {}
    navExtras();
    navMoreItems(true);
  }
  const NAVX_PIN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 19H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h10 M21 12H9 M13 8l-4 4 4 4"/></svg>';
  function navMoreMenu() {
    const more = navMoreRow();
    if (more?.hasAttribute('data-eo-navmore')) return document.querySelector('.eo-ctx.eo-navmore-menu');
    return more?.id ? document.querySelector(`[role="menu"][aria-labelledby="${CSS.escape(more.id)}"]`) : null;
  }
  function navCloseMenu(menu) {
    if (menu?.eoClose) { D.menu.shut(); return; } // своё «Ещё» — меню движка D.menu
    menu?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
  }
  function navMoreItems(rebuild, menu = navMoreMenu()) { // menu — своё «Ещё» из построителя D.menu (ещё не в документе)
    const box = menu?.querySelector('[data-cds-sheet-scroll]') || menu;
    if (!box) return;
    // Спрятанные родные строки и наши спрятанные строки раздела 70: { key, el?, label, icon, run }.
    const hidden = [
      ...navRows().filter((r) => r.w.hasAttribute('data-eo-navx')).map((r) => ({ key: r.key, el: r.el, label: navLabel(r.el), run: () => r.el.click() })),
      ...D.navOrder.navOwnHidden(),
    ];
    const have = [...box.querySelectorAll(':scope > [data-eo-navx-item]')].map((x) => x.getAttribute('data-eo-navx-item'));
    if (!rebuild && have.join() === hidden.map((r) => r.key).join()) return;
    box.querySelectorAll(':scope > [data-eo-navx-item], :scope > .eo-navx-sep').forEach((x) => x.remove());
    if (!hidden.length) return;
    const proto = box.querySelector(':scope > [role="menuitem"]');
    const ru = NAVX_RU();
    const frag = document.createDocumentFragment();
    for (const { el, key, label, icon: ownIcon, run } of hidden) {
      const item = document.createElement('div');
      item.setAttribute('role', 'menuitem');
      item.tabIndex = -1;
      item.className = `${proto?.className || 'eo-ctx-item'} eo-navx-item`;
      item.setAttribute('data-eo-navx-item', key);
      item.draggable = true;
      const ic = document.createElement('span');
      ic.className = proto?.firstElementChild?.className || '';
      const icon = ownIcon ? ownIcon() : el?.querySelector('.df-leading-slot [data-cds="Icon"], [data-leading-slot] [data-cds="Icon"], [data-cds="Icon"]');
      if (icon) ic.append(ownIcon ? icon : icon.cloneNode(true));
      const tx = document.createElement('span');
      tx.className = 'eo-navx-text';
      tx.textContent = label;
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'eo-navx-pin';
      pin.innerHTML = NAVX_PIN;
      pin.title = ru ? 'Вернуть в панель' : 'Back to sidebar';
      pin.setAttribute('aria-label', pin.title);
      pin.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); setNavShown(key, true); });
      item.append(ic, tx, pin);
      item.title = ru ? 'Правая кнопка — вернуть' : 'Right-click to restore'; // 1–3 слова, как «Правая кнопка — закрепить» (nav-own.js)
      item.addEventListener('pointerenter', () => item.setAttribute('data-highlighted', ''));
      item.addEventListener('pointerleave', () => item.removeAttribute('data-highlighted'));
      for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) item.addEventListener(t, (e) => e.stopPropagation());
      item.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        navCloseMenu(menu);
        run();
      });
      // строка — div: Enter и пробел — как щелчок (в своём «Ещё» движок D.menu ставит на неё фокус и водит стрелками)
      item.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === item) { e.preventDefault(); e.stopPropagation(); item.click(); } });
      item.addEventListener('contextmenu', (e) => { if (e.shiftKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); setNavShown(key, true); }); // с Shift/Option — меню Chrome (правило 13 docs/STANDART.md)
      item.addEventListener('dragstart', (e) => D.nav.navDragStart(e, key, false));
      frag.append(item);
    }
    if (proto) { const sep = document.createElement('div'); sep.className = 'eo-navx-sep'; sep.setAttribute('role', 'separator'); frag.append(sep); }
    box.prepend(frag);
  }
  D.nav = {
    sidebarRail, syncRail, toggleRail, attnIcons, get attnT() { return attnT; }, set attnT(v$) { attnT = v$; },
    NAVX_KEY, NAVX_RU, navShown, navBox, navRows, navMoreRow, navLabel, navExtras, setNavShown, navMoreMenu,
    navCloseMenu, navMoreItems,
  };
})();
