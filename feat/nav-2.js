// feat/nav-2.js — левая навигация, полоса свёрнутой панели, жёлтые метки.
// Пила (tools/pila) из content.js: «52. Левая навигация: «Создать», «Поиск»…». Часть 2 из 2: порядок действий при загрузке (п. 2.3).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/05-nav.css, css/08-nav.css, css/21-nav.css, css/37-nav.css, css/42-nav.css, css/45-nav.css,
//   css/50-nav.css, css/66-nav.css.
// Опоры: D.SEL, D.html, D.signal, feat/nav.js (D.nav.navMoreRow, D.nav.navMoreMenu, D.nav.navBox +6),
//   feat/nav-order.js (D.navOrder.navKeyOf, D.navOrder.navKids, D.navOrder.navOrderKeys +2),
//   feat/nav-own.js (D.navOrder.navRowItems, D.navOrder.navMenuBack),
//   feat/nav-edit.js (D.navOrder.navEd, D.navOrder.navEdKeys), kit/menu-context.js (D.menu.context).
// Зовут: feat/nav.js ×1.
// Отдаёт D.nav: navDragStart.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - правая кнопка по строке панели — D.menu.context 'nav-row' (4030, Р3.3), пункты — D.navOrder.navRowItems, меню —
//     движок D.menu. Перетаскивание строк — пока своё (HTML5 drag): перенос на «Ещё» и из «Ещё» D.drag.reorder не умеет.
// Камни:
//   - «Создать» и «Поиск» в самом блоке (ключ top:) — match не берёт: у них родное меню claude.ai.
// Проверка: tools/test/zones/levaya/levaya.js, tools/test/zones/levaya/r3-menu.js.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  // Правая кнопка по строке в панели — наше меню (раздел 70, navRowItems): сверху «Настроить панель…», под чертой —
  // «Убрать в «Ещё»», у закреплённого расширения — где закрепить. Маршрутизатор D.menu.context (Р3.3): Shift или Alt —
  // меню Chrome, меню — движок D.menu (Esc, стрелки, щелчок мимо).: и по нашим строкам («Закладки», «Оформление»,
  // «Расширения», «Ещё»), и по родному «Ещё». Число — зона 3 levaya: 4000 + 10 × 3 + 0.
  signal.addEventListener('abort', D.menu.context.add({
    id: 'nav-row', prio: 4030, cls: 'eo-cols-ctx eo-xw-ctx', // классы прежнего меню; передаёт маршрутизатор после r-menu-vladelec
    match: (e) => {
      let w = e.target.closest('[data-eo-navbox] > *');
      let key = w && D.navOrder.navKeyOf(w);
      if (!w) { w = e.target.closest(D.SEL.navTopRow); key = w && 'top:'; } // «Создать» и «Поиск» над блоком — то же меню
      if (!key) return null;
      return { w, key, anchor: w, back: document.activeElement };
    },
    items: (ctx) => D.navOrder.navRowItems(ctx.w, ctx.key),
    onClose: (why, ctx) => D.navOrder.navMenuBack(ctx.back)(), // фокус — на строку, как до меню (строка не гаснет)
  }));
  // «Ещё» claude.ai открывается и наведением (base-ui useHover: mouseenter — открыть через ~0,1 с, mouseleave — снять
  // таймер, открытое наведением — закрыть). Правая кнопка по нему — наше меню: наведение гасим, как уход мыши со строки
  // влево, прочь от родного меню (оно справа) — иначе родное встаёт поверх нашего (нажали раньше, чем прошла задержка)
  // или остаётся под ним. Так оно закрывается без возврата фокуса на «Ещё» (Esc вернул бы, увёл бы из нашего меню).
  // Shift или Alt — меню Chrome, наведение не трогаем.
  addEventListener('pointerdown', (e) => {
    if (e.button !== 2 || e.shiftKey || e.altKey) return;
    const more = D.nav.navMoreRow();
    if (!more || more.hasAttribute('data-eo-navmore') || !more.contains(e.target)) return;
    // Открыто не наведением (клавиатурой, левой кнопкой) — mouseleave его не закрывает: нажатие мимо.
    const m = D.nav.navMoreMenu();
    const kb = m && !m.matches(D.SEL.menuClosed) && m.matches(D.SEL.menuByClick);
    more.dispatchEvent(new MouseEvent('mouseleave', { clientX: more.getBoundingClientRect().left - 1, clientY: e.clientY, relatedTarget: document.body }));
    if (kb) {
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse', isPrimary: true }));
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
    }
  }, { capture: true, signal });
  // Перетаскивание: пункт «Ещё» → в панель (бросить над левой панелью), строка панели → на кнопку «Ещё».
  let navDrag = null;
  function navDragStart(e, key, fromPanel) {
    navDrag = { key, fromPanel };
    e.dataTransfer.clearData();
    e.dataTransfer.setData('application/x-darhanio-nav', key);
    e.dataTransfer.effectAllowed = 'move';
    html.classList.add(fromPanel ? 'eo-navx-drag-out' : 'eo-navx-drag-in');
    if (fromPanel) { const box = D.nav.navBox(); navDrag.w = box && D.navOrder.navKids(box).find((w) => D.navOrder.navKeyOf(w) === key); navDrag.w?.setAttribute('data-eo-navdrag', ''); }
  }
  /* строку панели — на другую строку того же
     блока: встаёт до неё (верхняя половина) или после (нижняя), порядок — в darhanio.nav.layout (раздел 70), как в
     «Настроить панель». Вид — как у списка закладок (раздел 62): тянутая строка бледнее, место вставки — полоска цвета
     акцента; Esc (отмена перетаскивания Chrome) и бросок мимо — порядок прежний. На «Ещё» — по-прежнему убрать в «Ещё». */
  let navIns = null;
  function navReorderAt(e) {
    if (!navDrag?.fromPanel || D.navOrder.navEd) return null;
    const box = D.nav.navBox();
    if (!box) return null;
    const hit = D.navOrder.navEdKeys(box).find((x) => e.clientX >= x.r.left && e.clientX <= x.r.right && e.clientY >= x.r.top && e.clientY < x.r.bottom);
    if (!hit || hit.key === 'more' || hit.key === navDrag.key) return null;
    return { key: hit.key, after: e.clientY >= hit.r.top + hit.r.height / 2, r: hit.r };
  }
  function navInsShow(at) {
    if (!at) { navIns?.remove(); navIns = null; return; }
    if (!navIns) {
      navIns = document.createElement('div');
      navIns.className = 'eo-nav-ins';
      navIns.setAttribute('aria-hidden', 'true');
      document.body.append(navIns);
    }
    const y = Math.round(at.after ? at.r.bottom : at.r.top) - 1;
    const css = `left:${Math.round(at.r.left + 6)}px;top:${y}px;width:${Math.round(at.r.width - 12)}px`;
    if (navIns.eoCss !== css) { navIns.eoCss = css; navIns.style.cssText = css; }
  }
  function navReorder(key, to, after) {
    const box = D.nav.navBox();
    if (!box) return;
    const all = D.navOrder.navKids(box).map(D.navOrder.navKeyOf).filter(Boolean);
    const def = D.navOrder.navOrderKeys(all, []);
    const cur = D.navOrder.navOrderKeys(all, D.navOrder.navLayout().order);
    const keys = cur.filter((k) => k !== key);
    const i = keys.indexOf(to);
    if (i < 0 || !cur.includes(key)) return;
    keys.splice(after ? i + 1 : i, 0, key);
    if (keys.join() === cur.join()) return;
    D.navOrder.navLayoutSave({ ...D.navOrder.navLayout(), order: keys.join() === def.join() ? [] : keys });
  }
  function navDragEnd() {
    navDrag?.w?.removeAttribute('data-eo-navdrag');
    navDrag = null;
    navInsShow(null);
    html.classList.remove('eo-navx-drag-out', 'eo-navx-drag-in', 'eo-navx-over');
  }
  function navDropOk(e) {
    if (!navDrag) return false;
    const at = (el) => { const r = el?.getBoundingClientRect(); return r && r.width && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top - 4 && e.clientY <= r.bottom + 4; };
    if (navDrag.fromPanel) return at(D.nav.navMoreRow());
    return at(document.querySelector('[data-testid="sidebar"]')) && !at(D.nav.navMoreMenu());
  }
  addEventListener('dragstart', (e) => {
    // наши строки («Закладки», «Оформление», «Расширения») тоже уносятся на «Ещё» — как родные.
    const own = e.target.closest?.('[data-eo-navbox] > :is([data-eo-bmnav], [data-eo-notesnav], [data-eo-looknav], [data-eo-tunenav], [data-eo-extnav], [data-eo-ownnav])');
    if (own) { navDragStart(e, D.navOrder.navKeyOf(own), true); return; }
    const el = e.target.closest?.('[data-eo-navbox] [data-nav-item]');
    const row = el && D.nav.navRows().find((r) => r.el === el);
    if (row) navDragStart(e, row.key, true);
  }, { capture: true, signal });
  addEventListener('dragover', (e) => {
    if (!navDrag) return;
    const ro = navReorderAt(e);
    navInsShow(ro);
    if (ro) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; html.classList.remove('eo-navx-over'); return; }
    const ok = navDropOk(e);
    if (ok) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }
    html.classList.toggle('eo-navx-over', ok);
  }, { capture: true, signal });
  addEventListener('drop', (e) => {
    if (!navDrag) return;
    const d = navDrag, ro = navReorderAt(e), ok = !ro && navDropOk(e);
    if (!ro && !ok) return;
    e.preventDefault();
    e.stopPropagation();
    navDragEnd();
    if (ro) { navReorder(d.key, ro.key, ro.after); return; }
    if (!d.fromPanel) D.nav.navCloseMenu(D.nav.navMoreMenu());
    D.nav.setNavShown(d.key, !d.fromPanel);
  }, { capture: true, signal });
  addEventListener('dragend', navDragEnd, { capture: true, signal });
  addEventListener('storage', (e) => { if (e.key === D.nav.NAVX_KEY || e.key === null) { D.nav.navExtras(); D.nav.navMoreItems(true); } }, { signal });
  signal.addEventListener('abort', () => {
    document.querySelectorAll('[data-eo-navx]').forEach((x) => x.removeAttribute('data-eo-navx'));
    document.querySelectorAll('[data-eo-navx-item], .eo-navx-sep').forEach((x) => x.remove());
    document.querySelectorAll('.eo-nav-ins').forEach((x) => x.remove());
    document.querySelectorAll('[data-eo-navdrag]').forEach((x) => x.removeAttribute('data-eo-navdrag'));
    document.querySelectorAll('[data-eo-fav]').forEach((x) => x.removeAttribute('data-eo-fav'));
  });
  Object.defineProperties(D.nav, Object.getOwnPropertyDescriptors({
    navDragStart,
  }));
})();
