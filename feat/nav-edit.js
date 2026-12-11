// feat/nav-edit.js — левая панель, режим «Настроить панель»: слой над строками — тянуть, «глаз», клавиши, «Сбросить».
// Пила (tools/pila) из content.js: «70. Левая панель: «Оформление», «Расшир…». Распил-2: часть 3 из 3 —
//   режим настройки и уборка копии; порядок и хранилище — feat/nav-order.js, строки и меню — feat/nav-own.js.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/50-nav.css, css/66-nav.css.
// Опоры: D.menu, D.signal, D.t, feat/nav-order.js (D.navOrder.navLayout, D.navOrder.navKids, D.navOrder.navKeyOf +7),
//   feat/nav.js (D.nav.navBox, D.nav.navShown, D.nav.NAVX_RU +4), kit/toast.js (D.ui.toast, D.ui.undoToast),
//   feat/glass.js (D.glass.closeThemeMenu), feat/html.js (D.hv.hvIcon), feat/bm-manager.js (D.bmMan.navBookmarks),
//   feat/nav-own.js (D.navOrder.railBtns), feat/improve.js (D.improve.impStart).
// Зовут: feat/nav-2.js ×2, feat/nav.js ×1, feat/nav-order.js ×1, feat/nav-own.js ×1.
// Отдаёт D.navOrder: navEd, navEdKeys, navEditOpen.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно: режим — своя жизнь (слой, кадр, свой AbortController), с остальным связан только данными порядка
//     (navLayout, navLayoutSave, navLayoutApply) и состоянием navEd, которое читают nav-order.js и nav-own.js.
//   - поверх строк — наш слой, строки claude.ai не трогаем; порядок пишется по отпусканию мыши (navEditCommit).
//   - уборка копии (signal) — здесь, последней: сперва закрыть режим, потом снять кнопки справа и порядок блока;
//     D.improve.impStart() — в конце, как в прежнем файле (порядок загрузки, п. 2.3).
// Камни:
//   - пока тянут — полосы в DOM не переставлять: перенос узла снимает захват мыши; перенос сбивает фокус — вернуть.
//   - «Сбросить» трогает два ключа (darhanio.nav.layout и darhanio.navShown) и сбрасывает кэш раскладки
//     (D.navOrder.navLay = null); отмена 5 с возвращает оба.
//   - щелчок мимо закрывает режим, кроме своего слоя, меню (.eo-ctx) и плашки «Отменить» (.eo-toast).
// Проверка: tools/test/zones/levaya/levaya.js («Настроить панель», Esc); подробно — docs/resheniya/levaya.md.
// Образец вызова:
//   D.navOrder.navEditOpen(row);                            // открыть режим (из меню строки); повторно — закрыть
//   if (D.navOrder.navEd) …                                 // режим открыт: строки бледные на месте, не в «Ещё»
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;

  /* ── Режим «Настроить панель»: поверх строк блока — наш слой (строки claude.ai не трогаем). Полоса над строкой:
     тянуть — порядок (строки двигаются сразу, style.order), «глаз» — скрыть/показать; клавиши: ↑↓ — по строкам, ⌥↑/⌥↓
     (или ⌘) — сдвинуть, Пробел или Enter — «глаз», Esc — выйти. Внизу — «Сбросить» (порядок, скрытые, родные строки — как
     по умолчанию: darhanio.nav.layout и darhanio.navShown долой) и «Готово». Порядок пишется по отпусканию мыши. ── */
  let navEd = null; // { box, layer, bar, strips: Map(key → полоса), order, raf, ac, back }
  const navEdBox = () => D.nav.navBox();
  function navEdOff(key, shown = D.nav.navShown()) { // спрятана ли строка (в режиме — бледная); shown — navShown(), читать раз за кадр
    if (key === 'more' || key.startsWith('ext:') || key.startsWith('top:')) return false;
    if (key.startsWith('eo:')) return D.navOrder.navLayout().hidden.includes(key);
    return !shown.includes(key);
  }
  function navEdKeys(box) { // ключи видимых строк — сверху вниз, как на экране
    return D.navOrder.navKids(box).map((w) => ({ w, key: D.navOrder.navKeyOf(w), r: w.getBoundingClientRect() }))
      .filter((x) => x.key && x.r.height > 0).sort((a, b) => a.r.top - b.r.top);
  }
  // from — строка, с которой открыли (правая кнопка): по выходу из режима фокус возвращается на неё.
  function navEditOpen(from) {
    const box = navEdBox();
    if (!box) return;
    if (navEd) { navEditClose(); return; }
    // Блок мог стать display: contents (свой порядок с «Создать» и «Поиском») — видимость по строкам, не по блоку.
    if (!D.navOrder.navKids(box).some((w) => w.getBoundingClientRect().width >= 80)) { D.ui.toast(D.nav.NAVX_RU() ? D.t('Откройте левую панель', 'Open the sidebar') : 'Open the sidebar first'); return; }
    D.menu.shut();
    D.glass.closeThemeMenu();
    const ru = D.nav.NAVX_RU();
    const ac = new AbortController();
    const layer = document.createElement('div');
    layer.className = 'eo-navedit';
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-label', ru ? 'Настройка панели' : 'Edit sidebar');
    const bar = document.createElement('div');
    bar.className = 'eo-navedit-bar';
    const mkBtn = (cls, icon, label, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `eo-navedit-btn ${cls}`;
      b.append(D.hv.hvIcon(icon, 14), label);
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); }, { signal: ac.signal });
      return b;
    };
    bar.append(
      mkBtn('eo-navedit-reset', 'reset', ru ? 'Сбросить' : 'Reset', navEditReset),
      mkBtn('eo-navedit-done', 'check', ru ? 'Готово' : 'Done', navEditClose),
    );
    layer.append(bar); // полосы встают перед ней (bar.before): порядок Tab — сверху вниз, как на экране, «Сбросить» и «Готово» — последними
    document.body.append(layer);
    const back = from?.isConnected ? from.querySelector?.('a, button') || from : null;
    navEd = { box, layer, bar, strips: new Map(), order: null, raf: 0, ac, back };
    box.setAttribute('data-eo-navedit', '');
    D.nav.navExtras();
    D.bmMan.navBookmarks();
    navEd.order = D.navOrder.navOrderKeys(D.navOrder.navKids(box).map(D.navOrder.navKeyOf).filter(Boolean), D.navOrder.navLayout().order);
    D.navOrder.navLayoutApply(box);
    const tick = () => { if (!navEd || navEd.ac !== ac) return; navEdPlace(); navEd.raf = requestAnimationFrame(tick); };
    tick();
    layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'ease-out' });
    navEd.strips.values().next().value?.focus({ preventScroll: true });
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); navEditClose(); }
    }, { capture: true, signal: AbortSignal.any([signal, ac.signal]) });
    addEventListener('pointerdown', (e) => { // щелчок мимо слоя и мимо строк блока — выйти (как у меню); плашка «Отменить» — не мимо
      if (e.target.closest?.('.eo-navedit, .eo-ctx, .eo-toast')) return;
      navEditClose();
    }, { capture: true, signal: AbortSignal.any([signal, ac.signal]) });
  }
  function navEditClose() {
    if (!navEd) return;
    const { box, layer, ac, raf, back } = navEd;
    cancelAnimationFrame(raf);
    ac.abort();
    navEd = null;
    box.removeAttribute('data-eo-navedit');
    // Копия скрипта выключена (signal): только убрать слой — перерисовка создала бы строки, которые снять уже некому.
    if (signal.aborted) { layer.remove(); return; }
    const refocus = layer.contains(document.activeElement); // фокус был на полосе (Esc, «Готово» с клавиатуры) — вернуть на строку
    layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 100 }).finished.then(() => layer.remove(), () => layer.remove());
    layer.inert = true; // тает 100 мс — уже не ловит ни мышь, ни фокус
    D.nav.navExtras();
    D.bmMan.navBookmarks();
    D.nav.navMoreItems(true);
    if (refocus && back?.isConnected && back.getClientRects().length) back.focus({ preventScroll: true });
  }
  // «Сбросить» — с отменой 5 с (плашка как у удаления закладок): возвращает и порядок, и возвращённые в панель родные строки.
  function navEditReset() {
    let was = null;
    try { was = [localStorage.getItem(D.navOrder.NAV_LAYOUT), localStorage.getItem(D.nav.NAVX_KEY)]; } catch {}
    const put = (lay, shown) => {
      try {
        if (lay == null) localStorage.removeItem(D.navOrder.NAV_LAYOUT); else localStorage.setItem(D.navOrder.NAV_LAYOUT, lay);
        if (shown == null) localStorage.removeItem(D.nav.NAVX_KEY); else localStorage.setItem(D.nav.NAVX_KEY, shown);
      } catch {}
      D.navOrder.navLay = null;
      if (navEd) navEd.order = D.navOrder.navOrderKeys(D.navOrder.navKids(navEd.box).map(D.navOrder.navKeyOf).filter(Boolean), D.navOrder.navLayout().order);
      D.nav.navExtras();
      D.bmMan.navBookmarks();
      D.nav.navMoreItems(true);
    };
    put(null, null);
    if (was && (was[0] != null || was[1] != null)) D.ui.undoToast(D.nav.NAVX_RU() ? D.t('Панель — как по умолчанию', 'Sidebar reset to default') : 'Sidebar reset', () => put(was[0], was[1]));
    else D.ui.toast(D.nav.NAVX_RU() ? D.t('Панель и так как по умолчанию', 'Sidebar is already default') : 'Sidebar is already default', 1600);
  }
  // Порядок из режима — в хранилище: совпал с порядком по умолчанию — ключ order пустой (блок остаётся как у claude.ai).
  function navEditCommit() {
    if (!navEd) return;
    const def = D.navOrder.navOrderKeys(D.navOrder.navKids(navEd.box).map(D.navOrder.navKeyOf).filter(Boolean), []);
    const L = D.navOrder.navLayout();
    D.navOrder.navLayoutSave({ ...L, order: navEd.order.join() === def.join() ? [] : navEd.order });
  }
  function navEdToggle(key) {
    if (key === 'more' || key.startsWith('ext:') || key.startsWith('top:')) return;
    D.nav.setNavShown(key, navEdOff(key)); // спрятана — вернуть, видна — спрятать
  }
  function navEdMove(key, i) { // поставить строку key на место i (среди строк на экране)
    const keys = navEd.order.filter((k) => k !== key);
    keys.splice(Math.max(0, Math.min(keys.length, i)), 0, key);
    if (keys.join() === navEd.order.join()) return false;
    navEd.order = keys;
    D.navOrder.navLayoutApply(navEd.box);
    return true;
  }
  function navEdPlace() {
    const { box, layer, bar, strips } = navEd;
    if (!box.isConnected) { navEditClose(); return; }
    const ru = D.nav.NAVX_RU();
    const rows = navEdKeys(box);
    const shown = D.nav.navShown(); // раз за кадр, не на каждую строку
    const seen = new Set();
    const pos = (x, css) => { if (x.eoCss !== css) { x.eoCss = css; x.style.cssText = css; } }; // стиль — только когда сдвинулось
    for (const { key, w, r } of rows) {
      seen.add(key);
      let s = strips.get(key);
      if (!s) { s = navEdStrip(key, w); strips.set(key, s); bar.before(s); }
      pos(s, `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`);
      const off = navEdOff(key, shown);
      if (off !== s.hasAttribute('data-off')) {
        s.toggleAttribute('data-off', off);
        s.setAttribute('aria-checked', String(!off));
        const eye = s.querySelector('.eo-navedit-eye');
        eye.replaceChildren(D.hv.hvIcon(off ? 'off' : 'open', 16));
        eye.title = off ? (ru ? 'Показать' : 'Show') : (ru ? 'Скрыть' : 'Hide');
        eye.setAttribute('aria-label', `${eye.title}: ${D.navOrder.navRowLabel(w)}`);
      }
    }
    for (const [k, s] of strips) if (!seen.has(k)) { s.remove(); strips.delete(k); }
    // Порядок полос в DOM — как строк на экране (порядок Tab). Пока тянут — не трогаем: перенос узла снял бы захват мыши.
    if (!layer.classList.contains('eo-navedit-drag')) {
      const want = rows.map((x) => strips.get(x.key)).filter(Boolean);
      const have = [...layer.children].filter((x) => x !== bar);
      if (want.some((x, i) => have[i] !== x)) {
        const a = document.activeElement;
        bar.before(...want);
        if (a && a !== document.activeElement && a.isConnected) a.focus({ preventScroll: true }); // перенос узла снимает фокус
      }
    }
    // Под нижней строкой — на месте, что держит за блоком ::after (CSS 69): Избранное и Недавние ниже, не под кнопками.
    const L = Math.min(...rows.map((x) => x.r.left)), R = Math.max(...rows.map((x) => x.r.right)), B = Math.max(...rows.map((x) => x.r.bottom));
    if (rows.length) pos(bar, `left:${L}px;top:${Math.min(B + 10, innerHeight - 40)}px;width:${R - L}px`);
  }
  function navEdStrip(key, w) {
    const ru = D.nav.NAVX_RU();
    const s = document.createElement('div');
    s.className = 'eo-navedit-row';
    s.tabIndex = 0;
    s.dataset.key = key;
    // Для экранного чтеца полоса — флажок «строка видна в панели»: Пробел переключает, ⌥↑/⌥↓ — переставить.
    s.setAttribute('role', 'checkbox');
    s.setAttribute('aria-checked', 'true');
    s.setAttribute('aria-label', D.navOrder.navRowLabel(w));
    s.setAttribute('aria-description', ru ? 'Пробел — скрыть или показать, ⌥↑ ⌥↓ — переставить' : 'Space to hide or show, ⌥↑ ⌥↓ to move');
    s.title = ru ? 'Тяните — порядок' : 'Drag to reorder';
    const eye = document.createElement('button');
    eye.type = 'button';
    eye.className = 'eo-navedit-eye';
    eye.tabIndex = -1;
    const fixed = key === 'more' || key.startsWith('ext:') || key.startsWith('top:');
    eye.disabled = fixed; // «Ещё», «Создать», «Поиск» и закреплённые расширения не прячутся (расширение — «Открепить»)
    if (fixed) s.setAttribute('aria-readonly', 'true');
    eye.append(D.hv.hvIcon('open', 16));
    eye.title = ru ? 'Скрыть' : 'Hide';
    const grip = document.createElement('span');
    grip.className = 'eo-navedit-grip';
    grip.append(D.hv.hvIcon('grip', 16));
    s.append(eye, grip);
    const sig = navEd.ac.signal;
    eye.addEventListener('pointerdown', (e) => e.stopPropagation(), { signal: sig });
    eye.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); navEdToggle(key); s.focus({ preventScroll: true }); }, { signal: sig });
    s.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      s.focus({ preventScroll: true });
      const y0 = e.clientY;
      let moved = false;
      s.setPointerCapture(e.pointerId);
      const mv = (ev) => {
        if (!moved && Math.abs(ev.clientY - y0) < 4) return;
        moved = true;
        navEd?.layer.classList.add('eo-navedit-drag');
        s.setAttribute('data-drag', '');
        // Место — по серединам строк на экране (без самой тянущейся): после последней, чья середина выше указателя.
        const others = navEdKeys(navEd.box).filter((x) => x.key !== key);
        const above = others.filter((x) => x.r.top + x.r.height / 2 < ev.clientY);
        const rest = navEd.order.filter((k) => k !== key);
        navEdMove(key, above.length ? rest.indexOf(above.at(-1).key) + 1 : others.length ? rest.indexOf(others[0].key) : 0);
      };
      const up = () => {
        s.removeEventListener('pointermove', mv);
        s.removeEventListener('pointerup', up);
        s.removeEventListener('pointercancel', up);
        s.removeAttribute('data-drag');
        navEd?.layer.classList.remove('eo-navedit-drag');
        if (moved) navEditCommit();
      };
      s.addEventListener('pointermove', mv, { signal: sig });
      s.addEventListener('pointerup', up, { signal: sig });
      s.addEventListener('pointercancel', up, { signal: sig });
    }, { signal: sig });
    s.addEventListener('contextmenu', (e) => { if (e.shiftKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); }, { signal: sig }); // с Shift/Option — меню Chrome (правило 13)
    s.addEventListener('keydown', (e) => {
      const all = navEdKeys(navEd.box).map((x) => x.key);
      const i = all.indexOf(key);
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        const d = e.key === 'ArrowDown' ? 1 : -1;
        if (e.altKey || e.metaKey) {
          const j = i + d;
          if (j < 0 || j >= all.length) return;
          if (navEdMove(key, navEd.order.filter((k) => k !== key).indexOf(all[j]) + (d > 0 ? 1 : 0))) navEditCommit();
          return;
        }
        navEd.strips.get(all[(i + d + all.length) % all.length])?.focus({ preventScroll: true });
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        navEdToggle(key);
      }
    }, { signal: sig });
    return s;
  }

  signal.addEventListener('abort', () => {
    navEditClose();
    for (const b of D.navOrder.railBtns.values()) b.remove();
    D.navOrder.railBtns.clear();
    const box = navEdBox();
    box?.removeAttribute('data-eo-navord');
    if (box) for (const k of box.children) D.navOrder.navOrd(k, null);
    box?.parentElement?.removeAttribute('data-eo-navflat');
    document.querySelectorAll('[data-eo-navtop]').forEach((x) => { x.style.removeProperty('order'); x.removeAttribute('data-eo-navtop'); });
    document.querySelectorAll('[data-eo-navtopw]').forEach((x) => x.removeAttribute('data-eo-navtopw'));
    document.querySelectorAll('[data-eo-navbox]').forEach((x) => x.removeAttribute('data-eo-navbox'));
    document.querySelectorAll('[data-eo-navhid], [data-eo-navdim]').forEach((x) => { x.removeAttribute('data-eo-navhid'); x.removeAttribute('data-eo-navdim'); });
  });

  D.improve.impStart();
  // navEditOpen — для feat/nav-own.js (меню строки, «Настроить панель…»).
  Object.defineProperties(D.navOrder, Object.getOwnPropertyDescriptors({
    get navEd() { return navEd; }, navEdKeys, navEditOpen,
  }));
})();
