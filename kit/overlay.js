// kit/overlay.js — один разбор Esc: закрывает верхний открытый оверлей (меню, просмотр, окно), по одному на нажатие; один открытый просмотрщик.
// Пила (tools/pila) из content.js: «11б. Свой × у вкладки правой панели», «16. Картинки поля ввода: просмотр = ред…».
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL, D.signal, feat/header.js (D.header.tabX, D.header.closeTab), feat/viewer-6.js (D.viewer.isLightbox),
//   feat/annot.js (D.annot.q), feat/video.js (D.video.vidClose), feat/viewer-5.js (D.viewer.closeViewer).
// Зовут: kit/drag.js ×2, feat/themes-first.js ×2, kit/menu.js ×1, kit/win.js ×1, feat/viewer-2.js ×1,
//   feat/viewer-6.js ×1, feat/html-win.js ×1, feat/video.js ×1, feat/select.js ×1.
// Отдаёт D.overlay: ESC_BUSY, closeOtherViewers, add, closeOthers, top.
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
// close(why) получает 'esc' (нажали Esc) или 'others' (closeOthers).
// Почему так:
//   - Esc закрывает одно — то, что открыто последним:
//     раньше у каждой фичи свой слушатель Esc и ручной список ESC_BUSY, и один Esc закрывал два слоя сразу.
//   - верх — по порядку открытия, а не по числу: меню, открытое поверх просмотра, закрывается первым при любых
//     числах; число prio решает только ничью — открылись между двумя сверками, меньшее число выше (п. 3.2 плана ночи).
//   - Esc в поле ввода не трогаем: там он у claude.ai (остановить ответ) и у самих полей (отмена ввода).
//   - открытое родное меню claude.ai ([role=menu][data-open]) — Esc его, как в escFree ниже.
//   - открытый диалог claude.ai (видимый [role=dialog], data-open не нужен; не наш — ни в el открытой регистрации, ни сам с
//     классом eo-*) — Esc его, как молчит E13 (feat/html-win.js): иначе Esc закрывал наше окно под диалогом.
//   - пока идут переходы (волна 3), открыт наш непереведённый слой из ESC_BUSY (.eo-ctx, .eo-theme-menu, .eo-input-fly,
//     .eo-vw-dim, .eo-lim), не внутри el открытой регистрации, — Esc его старому обработчику, D.overlay молчит
//     (docs/STANDART.md, п. 5.7): старые обработчики не знают про D.overlay и закрыли бы слой вторым тем же Esc.
//   - ESC_BUSY и closeOtherViewers — прослойки до Р4.1: зоны переходят на D.overlay в волне 3 (п. 2.5 плана распила).
//     Просмотрщик, зарегистрированный в группе 'viewer' с id 'lightbox' | 'video' | 'field', closeOtherViewers
//     закрывает через closeOthers, а не своей строкой.
// Камни:
//   - порядок открытия видим только при сверке: add, top, closeOthers, Esc и в начале нажатий (pointerdown, click,
//     contextmenu, keydown — захват на window, до того как нажатие откроет новое). Открыли из таймера и тут же
//     второе — оба «свежие», решает prio.
//   - слушатель Esc — window, захват, при загрузке kit/. Раньше него по манифесту — E1–E3 docs/STANDART.md, п. 3.1:
//     core/ns.js (selKey — снятие выделения, гасит), feat/limits.js (окно лимитов, не гасит — тот же Esc закроет и
//     верхний оверлей), feat/context-2.js (всплывашка контекста, гасит); ещё feat/dock-2.js слушает keydown (⌘.).
//     Пока ничего не открыто, он ничего не делает — старые обработчики Esc работают как были.
//   - синтетический Esc (dispatchEvent — так фичи закрывают меню claude.ai) пропускаем: isTrusted.
// Проверка: tools/test/kit/overlay/ (три вложенных, поле ввода, группа «просмотрщик»); таблица мест — docs/STANDART.md.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  // Esc — после всех своих и чужих обработчиков (всплытие): кто-то уже обработал (просмотр, меню) — не трогаем.
  // Открытое меню или окно смотрим до них (погружение): к всплытию меню «Новая вкладка» уже закрыто своим Esc, и
  // тот же Esc закрывал ещё и вкладку.
  const ESC_BUSY = '[role="menu"], [role="listbox"], [role="dialog"], .eo-ctx, .eo-theme-menu, .eo-input-fly, .eo-vw-dim, .eo-lim';
  let escFree = false;
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') escFree = e.target.isConnected !== false && !e.target.closest?.(ESC_BUSY) && !document.querySelector(ESC_BUSY.replace(/\[role="(menu|listbox)"\]/g, '[role="$1"][data-open]'));
  }, { capture: true, signal });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !escFree || !e.isTrusted || e.defaultPrevented || e.isComposing || !D.header.tabX || D.header.tabX.hidden) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    if (D.header.closeTab()) e.preventDefault();
  }, { signal });
  /* один большой просмотр за раз. Открывается просмотр kind — 'field' (картинка поля ввода, раздел 16) или
     'video' (плеер, раздел 45), — остальные закрываются: родной просмотрщик ленты — его «Закрыть», плеер — vidClose,
     просмотр поля — closeViewer (рисунок сохраняется, как при щелчке мимо). Панель HTML и плавающие окна — не просмотр
     поверх всего: они остаются под затемнением (проверено на стенде 07.12). */
  function closeOtherViewers(kind) {
    const own = (id) => reg.get(id)?.o.group === 'viewer'; // перешёл на D.overlay — его закроет closeOthers
    if (kind !== 'lightbox' && !own('lightbox')) for (const d of document.querySelectorAll('[role="dialog"]')) if (D.viewer.isLightbox(d)) D.annot.q(d, ['Закрыть', 'Close'])?.click();
    if (kind !== 'video' && !own('video')) D.video.vidClose();
    if (kind !== 'field' && !own('field')) D.viewer.closeViewer();
    closeOthers('viewer', kind);
  }
  /* Р2.3а: оверлеи. reg — id → { o (объект из add), open (открыт при последней сверке), at (номер открытия) }. */
  const reg = new Map();
  let seq = 0;
  const FIELD = 'input, textarea, select, [contenteditable="true"], [contenteditable=""]';
  const NATIVE_MENU = '[role="menu"][data-open], [role="listbox"][data-open]';
  const OLD_LAYER = ESC_BUSY.split(', ').filter((s) => s.startsWith('.eo-')).join(', ');
  // Открыт наш слой из ESC_BUSY, которого нет в el открытых регистраций (зовать после refresh).
  function oldLayerOpen() {
    const own = [];
    for (const r of reg.values()) if (r.open && r.o.el) { const el = typeof r.o.el === 'function' ? r.o.el() : r.o.el; if (el) own.push(el); }
    for (const n of document.querySelectorAll(OLD_LAYER)) if (!own.some((el) => el.contains(n))) return true;
    return false;
  }
  // Открыт диалог claude.ai: видимый [role=dialog] не из наших (свои — с классом eo-* или внутри el открытой регистрации).
  D.SEL.add('overlay', {
    nativeDialog: '[role="dialog"]', nativePopup: NATIVE_MENU, escField: FIELD,
    escMenu: NATIVE_MENU + ', .eo-ctx, .eo-theme-menu, .eo-rare-sub',
  });
  function nativeDialogOpen() {
    let own = null;
    for (const d of document.querySelectorAll(D.SEL.nativeDialog)) {
      if (!d.getClientRects().length || [...d.classList].some((c) => c.startsWith('eo-'))) continue;
      own ??= [...reg.values()].filter((r) => r.open && r.o.el).map((r) => (typeof r.o.el === 'function' ? r.o.el() : r.o.el)).filter(Boolean);
      if (!own.some((el) => el.contains(d))) return true;
    }
    return false;
  }
  // Сверка: кто открылся с прошлой — получает номер открытия; открылись вместе — меньший prio получает больший номер.
  function refresh() {
    const fresh = [];
    for (const r of reg.values()) {
      const open = r.o.isOpen ? !!r.o.isOpen() : true;
      if (open && !r.open) fresh.push(r);
      r.open = open;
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
  function top() {
    refresh();
    let best = null;
    for (const r of reg.values()) if (r.open && (!best || r.at > best.at)) best = r;
    return best ? best.o : null;
  }
  function closeOthers(group, exceptId) {
    refresh();
    for (const r of [...reg.values()]) if (r.open && r.o.group === group && r.o.id !== exceptId) {
      r.open = false;
      try { r.o.close('others'); } catch (err) { console.error('Darhanio: D.overlay.closeOthers', r.o.id, err); }
    }
  }
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !reg.size || !e.isTrusted || e.isComposing || e.defaultPrevented) return;
    if (e.target.isContentEditable || e.target.closest?.(FIELD) || document.querySelector(NATIVE_MENU)) return;
    const o = top();
    if (!o || oldLayerOpen() || nativeDialogOpen()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    o.close('esc');
  }, { capture: true, signal });
  for (const type of ['pointerdown', 'click', 'contextmenu', 'keydown']) addEventListener(type, () => { if (reg.size) refresh(); }, { capture: true, signal });
  D.overlay = {
    ESC_BUSY, closeOtherViewers, add, closeOthers, top,
  };
})();
