// kit/overlay.js — один разбор Esc: закрывает верхний открытый оверлей (меню, просмотр, окно), по одному на нажатие; один открытый просмотрщик.
// Пила (tools/pila) из content.js: «11б. Свой × у вкладки правой панели», «16. Картинки поля ввода: просмотр = ред…».
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL, D.signal, feat/header.js (D.header.tabX, D.header.closeTab), feat/viewer-6.js (D.viewer.isLightbox),
//   feat/annot.js (D.annot.q), feat/video.js (D.video.vidClose).
// Зовут: feat/select.js ×4, feat/themes-first.js ×3, kit/drag.js ×2, feat/improve-2.js ×2, feat/viewer-2.js ×2,
//   feat/viewer-6.js ×2, feat/html-tiles-view.js ×2, feat/html-win.js ×2, feat/video.js ×2, feat/dock-6.js ×2,
//   kit/menu.js ×1, kit/win.js ×1, feat/limits-pop.js ×1, feat/uizoom.js ×1, feat/context-2.js ×1,
//   feat/viewer-5.js ×1, feat/themes-menu.js ×1, feat/html-menu.js ×1, feat/fullview.js ×1, feat/ochered.js ×1.
// Отдаёт D.overlay: ESC_BUSY, NATIVE_MENU, closeOtherViewers, add, closeOthers, top, shown, sheetOpen, sheetUp.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Образец вызова (числа — docs/STANDART.md, «Полосы чисел»: оверлеи 2000 + 10 × номер зоны + k):
//   const off = D.overlay.add({ id: 'bm-manager', group: null, prio: 2020, isOpen: () => !!box?.isConnected, close: () => bmmClose() });
//   // просмотрщик: открылся — закрыть другие той же группы
//   D.overlay.add({ id: 'video', group: 'viewer', prio: 2010, isOpen: () => !!vid, close: () => vidClose() });
//   D.overlay.closeOthers('viewer', 'video');
//   // или регистрация на время открытия: без isOpen оверлей открыт, пока не позвали off()
//   const off = D.overlay.add({ id: 'menu-x', prio: 3001, close: () => { off(); el.remove(); } });
//   D.overlay.top()  // → верхний открытый (объект из add) или null
//   // корень слоя — из ESC_BUSY (.eo-ctx и т. п.): передай el, иначе Esc уступит ему как непереведённому
//   D.overlay.add({ id: 'menu-y', prio: 3002, el: () => menuEl, isOpen: () => !!menuEl?.isConnected, close: () => menuEl.remove() });
//   // слой из нескольких узлов (меню «Оформление» и его панели сбоку — соседи в body): el — массив
//   D.overlay.add({ id: 'menu-z', prio: 3003, el: () => [...document.querySelectorAll('.eo-theme-menu')], close: () => hide() });
//   // Esc из поля ввода — не оверлею; field(t) — правда: Esc из поля t тоже этого слоя (окошко у поля ввода — иначе
//   // claude.ai остановил бы ответ; своё поле внутри слоя — название темы)
//   D.overlay.add({ id: 'pop-x', prio: 2062, el: () => pop, isOpen: () => !!pop, field: () => true, close: () => popClose() });
//   // слой бывает под другим, что не в реестре по CSS (плашка под плеером): under() — пока правда, top() его не выбирает,
//   // открытым он остаётся и номер открытия хранит
//   D.overlay.add({ id: 'ochered', prio: 2080, isOpen: () => !!box, under: () => !!D.video?.vid, close: () => hide(true) });
// close(why, e) получает 'esc' (нажали Esc; e — само нажатие: повтор e.repeat просмотр поля гасит без действия) или
// 'others' (closeOthers).
// Почему так:
//   - Esc закрывает одно — то, что открыто последним:
//     раньше у каждой фичи свой слушатель Esc и ручной список ESC_BUSY, и один Esc закрывал два слоя сразу.
//   - верх — по порядку открытия, а не по числу: меню, открытое поверх просмотра, закрывается первым при любых
//     числах; число prio решает только ничью — открылись между двумя сверками, меньшее число выше (п. 3.2 плана ночи).
//   - Esc в поле ввода не трогаем: там он у claude.ai (остановить ответ) и у самих полей (отмена ввода). Кроме слоя с
//     field(t): окошки лимитов и контекста закрываются Esc и из поля (claude.ai его не получает, ответ не прерван), меню
//     «Оформление» — из своих полей (название темы, ползунок) (шаг 8д: так было у их прежних слушателей).
//   - открытое родное меню claude.ai ([role=menu][data-open]) — Esc его, как в escFree ниже.
//   - открытый диалог claude.ai (видимый [role=dialog] или [role=alertdialog], data-open не нужен; не наш — ни в el
//     открытой регистрации, ни сам с классом eo-*) — Esc его, как молчит E13 (feat/html-win.js): иначе Esc закрывал
//     наше окно под диалогом. Но только
//     диалог, открытый позже нашего верхнего слоя: слой, открытый поверх диалога, — сверху, Esc его и без фокуса в нём
//     (узкое окно: окошко лимитов от надписи и меню «Оформление» от строки в шторке-диалоге; шаг 8д, как на main у их
//     прежних слушателей). Так же и с непереведённым слоем (.eo-ctx). Esc из el верхнего слоя (фокус в нём) — его
//     всегда.
//     Под inert — не открыт: узкое окно (≤ 700 px) держит левую панель диалогом за левым краем (data-side-sheet, inert), и
//     Esc молчал у всех оверлеев.
//   - пока не все слои перешли, открыт наш непереведённый слой из ESC_BUSY (.eo-ctx; .eo-theme-menu, .eo-input-fly,
//     .eo-lim, .eo-vw-dim открытыми лежат в el слоёв temy-menu, limity, field — шаг 8д, 8а), не внутри el открытой
//     регистрации и открыт позже верхнего слоя, — Esc его старому
//     обработчику, D.overlay молчит (docs/STANDART.md, п. 5.7): старые обработчики не знают про D.overlay и закрыли бы
//     слой вторым тем же Esc.
//   - ESC_BUSY и closeOtherViewers — прослойки (п. 2.5 плана распила). Р4.1 прошёл, а они живы: closeOtherViewers
//     зовут feat/viewer-2.js, feat/viewer-6.js, feat/video.js, ESC_BUSY читают kit/drag.js, feat/select.js,
//     feat/themes-first.js; снять — вместе со старыми .eo-ctx у зон (шаг 8).
//     Просмотрщик, зарегистрированный в группе 'viewer' с id 'lightbox' | 'video' | 'field', closeOtherViewers
//     закрывает через closeOthers, а не своей строкой.
// Камни:
//   - порядок открытия видим только при сверке: add, top, closeOthers, Esc и в начале нажатий (pointerdown, click,
//     contextmenu, keydown — захват на window, до того как нажатие откроет новое). Открыли из таймера и тут же
//     второе — оба «свежие», решает prio.
//   - чужие слои (диалог claude.ai, непереведённый наш) получают номер открытия при сверке, пока открыт хоть один наш
//     слой; ничего нашего не открыто — не смотрим (сверка на каждой клавише). Чужой, замеченный вместе с нашим свежим, —
//     под ним: шторка узкого окна открыта до наведения на надпись — окошко лимитов сверху, хотя сверки между не было.
//   - слушатель Esc — window, захват, при загрузке kit/. Раньше него по манифесту — E1–E3 docs/STANDART.md, п. 3.1:
//     core/ns.js (selKey — снятие выделения, гасит), feat/limits.js (окно лимитов, не гасит — тот же Esc закроет и
//     верхний оверлей), feat/context-2.js (всплывашка контекста, гасит); ещё feat/dock-2.js слушает keydown (⌘.).
//     Пока ничего не открыто, он ничего не делает — старые обработчики Esc работают как были.
//   - синтетический Esc (dispatchEvent — так фичи закрывают меню claude.ai) пропускаем: isTrusted.
//   - для проверок, не мёртвое: D.overlay.closeOthers — снаружи его зовёт только полигон
//     tools/test/kit/overlay/esc.js; модули не читают — не убирать.
// Проверка: tools/test/kit/overlay/ (три вложенных, поле ввода, группа «просмотрщик»); таблица мест — docs/STANDART.md.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  // Esc — после всех своих и чужих обработчиков (всплытие): кто-то уже обработал (просмотр, меню) — не трогаем.
  // Открытое меню или окно смотрим до них (погружение): к всплытию меню «Новая вкладка» уже закрыто своим Esc, и
  // тот же Esc закрывал ещё и вкладку.
  // Слой на экране — одна проверка «открыт» для всех (меню, окна, кнопки слоя): виден (checkVisibility, и visibility) и не
  // под [inert] / [hidden]. Закрытая левая шторка узкого окна — [role=dialog] под inert: не открыта.
  const shown = (n) => !!n?.checkVisibility?.({ visibilityProperty: true }) && !n.closest('[inert], [hidden]');
  const ESC_BUSY = '[role="menu"], [role="listbox"], [role="dialog"], .eo-ctx, .eo-theme-menu, .eo-input-fly, .eo-vw-dim, .eo-lim';
  let escFree = false;
  const FIELD = D.SEL.field;
  // Шторка меню узкого окна (без роли, SEL.sideSheet) открыта — Esc её закроет claude.ai, × вкладки тем же Esc не жмём
  // (один Esc — один слой; стенд: шторка и вкладка закрывались разом, круг 6).
  // Открыта — видна (shown) и во всю ширину окна: метку data-phone-sheet-opened claude.ai после закрытия не снимает
  // (css/52-fullview.css), а окно могли расширить — тело панели с меткой уже не шторка (ревью после 0.8.533).
  const sheetOpen = (n) => shown(n) && n.getBoundingClientRect().width >= innerWidth - 2;
  const sheetUp = () => [...document.querySelectorAll(D.SEL.sideSheet)].some(sheetOpen);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') escFree = e.target.isConnected !== false && !e.target.closest?.(ESC_BUSY) && ![...document.querySelectorAll(ESC_BUSY.replace(/\[role="(menu|listbox)"\]/g, '[role="$1"][data-open]'))].some(shown)
      && !sheetUp();
  }, { capture: true, signal });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !escFree || !e.isTrusted || e.defaultPrevented || e.isComposing || !D.header.tabX || D.header.tabX.hidden) return;
    if (e.target.closest?.(FIELD)) return;
    if (D.header.closeTab(true)) e.preventDefault();
  }, { signal });
  /* один большой просмотр за раз. Открывается просмотр kind — 'field' (картинка поля ввода, раздел 16) или
     'video' (плеер, раздел 45), — остальные закрываются: родной просмотрщик ленты — его «Закрыть», плеер — vidClose,
     просмотр поля — closeViewer (рисунок сохраняется, как при щелчке мимо). Панель HTML и плавающие окна — не просмотр
     поверх всего: они остаются под затемнением (проверено на стенде 07.12). Плеер ('video') и просмотр поля ('field',
     feat/viewer-5.js; шаг 8а) — слои D.overlay группы 'viewer': их закрывает closeOthers. */
  function closeOtherViewers(kind) {
    const own = (id) => reg.get(id)?.o.group === 'viewer'; // перешёл на D.overlay — его закроет closeOthers
    if (kind !== 'lightbox' && !own('lightbox')) for (const d of document.querySelectorAll('[role="dialog"]')) if (D.viewer.isLightbox(d)) D.annot.q(d, ['Закрыть', 'Close'])?.click();
    if (kind !== 'video' && !own('video')) D.video.vidClose();
    closeOthers('viewer', kind);
  }
  /* Р2.3а: оверлеи. reg — id → { o (объект из add), open (открыт при последней сверке), at (номер открытия) }. */
  const reg = new Map();
  let seq = 0;
  const NATIVE_MENU = '[role="menu"][data-open], [role="listbox"][data-open]';
  const OLD_LAYER = ESC_BUSY.split(', ').filter((s) => s.startsWith('.eo-')).join(', ');
  // Узлы el регистрации (el — узел или массив узлов) и всех открытых (зовать после refresh).
  const elsOf = (o) => { const el = typeof o.el === 'function' ? o.el() : o.el; return (Array.isArray(el) ? el : [el]).filter(Boolean); };
  const ownEls = () => [...reg.values()].filter((r) => r.open && r.o.el).flatMap((r) => elsOf(r.o));
  D.SEL.add('overlay', {
    nativeDialog: '[role="dialog"]', nativeAlert: '[role="alertdialog"]', nativePopup: NATIVE_MENU, escField: FIELD,
  });
  // Чужие открытые слои (зовать после сверки наших): наш слой из ESC_BUSY, которого нет в el открытых регистраций, и
  // диалог claude.ai — видимый [role=dialog] или [role=alertdialog] не из наших (свои — с классом eo-* или внутри el
  // открытой регистрации). alertdialog — подтверждение claude.ai: прежний Esc просмотра поля (E7) ему уступал (шаг 8а).
  function foreign() {
    const own = ownEls(), mine = (n) => own.some((el) => el.contains(n));
    const out = [...document.querySelectorAll(OLD_LAYER)].filter((n) => !mine(n));
    for (const d of document.querySelectorAll(`${D.SEL.nativeDialog}, ${D.SEL.nativeAlert}`)) {
      if (shown(d) && ![...d.classList].some((c) => c.startsWith('eo-')) && !mine(d)) out.push(d);
    }
    return out;
  }
  // Чужой открытый слой → номер открытия (тот же счёт seq, что у наших).
  const alien = new Map();
  // Сверка: кто открылся с прошлой — получает номер открытия; открылись вместе — меньший prio получает больший номер;
  // чужой, замеченный вместе с нашим свежим, — ниже его.
  function refresh() {
    const fresh = [];
    let any = false;
    for (const r of reg.values()) {
      const open = r.o.isOpen ? !!r.o.isOpen() : true;
      if (open && !r.open) fresh.push(r);
      r.open = open;
      any ||= open;
    }
    if (!any) alien.clear();
    else {
      const now = new Set(foreign());
      for (const n of alien.keys()) if (!now.has(n)) alien.delete(n);
      for (const n of now) if (!alien.has(n)) alien.set(n, ++seq);
    }
    fresh.sort((a, b) => b.o.prio - a.o.prio).forEach((r) => { r.at = ++seq; });
  }
  function add(o) {
    if (typeof o?.id !== 'string' || !Number.isFinite(o.prio) || typeof o.close !== 'function') throw new TypeError('D.overlay.add({ id, prio, close })');
    const r = { o, open: false, at: 0 };
    reg.set(o.id, r); // тот же id — заменяет прежнюю регистрацию
    refresh();
    return () => { if (reg.get(o.id) === r) reg.delete(o.id); };
  }
  function topReg() {
    refresh();
    let best = null;
    for (const r of reg.values()) if (r.open && !r.o.under?.() && (!best || r.at > best.at)) best = r;
    return best;
  }
  const top = () => topReg()?.o ?? null;
  function closeOthers(group, exceptId) {
    refresh();
    for (const r of [...reg.values()]) if (r.open && r.o.group === group && r.o.id !== exceptId) {
      r.open = false;
      try { r.o.close('others'); } catch (err) { console.error('Darhanio: D.overlay.closeOthers', r.o.id, err); }
    }
  }
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !reg.size || !e.isTrusted || e.isComposing || e.defaultPrevented) return;
    if (document.querySelector(NATIVE_MENU)) return;
    const inField = e.target.isContentEditable || !!e.target.closest?.(FIELD);
    const r = topReg(), o = r?.o;
    // Над верхним слоем — чужой, открытый позже (диалог claude.ai, непереведённый слой): Esc его. Открытый раньше — под
    // нашим слоем, Esc наш и без фокуса в нём: узкое окно — окошко лимитов от надписи и меню «Оформление» от строки в
    // шторке-диалоге (шаг 8д; так было у прежних слушателей лимитов и меню). Esc из el верхнего слоя (фокус в
    // нём) — его всегда.
    const inTop = !!o?.el && elsOf(o).some((n) => n.contains(e.target));
    if (!o || (inField && !o.field?.(e.target)) || (!inTop && [...alien.values()].some((at) => at > r.at))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    o.close('esc', e);
  }, { capture: true, signal });
  for (const type of ['pointerdown', 'click', 'contextmenu', 'keydown']) addEventListener(type, () => { if (reg.size) refresh(); }, { capture: true, signal });
  D.overlay = {
    ESC_BUSY, NATIVE_MENU, closeOtherViewers, add, closeOthers, top, shown, sheetOpen, sheetUp,
  };
})();
