// kit/menu-inject.js — наши пункты в меню claude.ai: зона регистрирует меню и пункты, механизм ставит их сверху, со значком, под ними разделитель (Р2.3в).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/25-menu.css.
// Опоры: D.SEL, D.early, D.el, D.icon, D.menu, D.signal.
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - наши пункты в системных меню — всегда сверху, с иконкой, отделены разделителем. Раньше семь функций вставляли каждая по-своему
//     (miTop, ownTop, rowMenuItem, chevMenuItems, extMenuItems …); здесь — одна вставка, зоны переходят в волне 3.
//   - пункт — копия родного пункта этого меню (вид, отступы, наведение — как у claude.ai), значок — в .eo-mi-icon на
//     месте родного, подпись — на месте текста; так делали miClone (feat/files.js) и bmCtxItem.
//   - метки блока — прежние data-eo-mi-top и data-eo-mi-topsep (плюс свои data-eo-inject): старый miTop ставит свои
//     пункты в тот же блок над той же полосой, пока зоны не перешли. Уже есть полоса старого блока — наши встают над
//     ней, вторую не ставим.
//   - порядок наших пунктов в одном меню — prio (полоса 0, docs/STANDART.md, п. 2), при равных — порядок регистрации.
//   - какое это меню — по имени (menu): кнопка, открывшая меню (aria-labelledby), а у меню правой кнопки — цель
//     последнего нажатия правой кнопкой (не старше 1,5 с). Имена: 'chat-more' — «⋯» и правая кнопка строки чата слева;
//     'chat-chevron' — «⌄» у названия чата; 'mode' — меню режима (группа «Режим» / «Mode»); 'card' — карточка файла в
//     ленте; 'any' — любое родное меню верхнего уровня (решает match). Подменю родного меню не трогаем.
//   - выбор нашего пункта: родное меню закрываем (Esc на меню, как miClone), потом run — то, что run откроет, этот Esc
//     уже не закроет.
//   - ↑ ↓ Home End в меню с нашими пунктами ведём сами по видимым пунктам (как feat/nav-newtab.js): родное меню наших
//     пунктов не знает и прошло бы мимо них. Enter и пробел на нашем пункте — выбор. D.early('keydown', …, 3001) — только
//     пока такое меню открыто (полоса «открытые меню», 3000 — у kit/menu.js). Так же — меню с пунктами старых зон (MINE:
//     «In new tab» у «⋯» строки чата, «Скачать» карточки, закладка…): ↓ с открытия пропускал наш пункт (r7-melochi2);
//     и меню с «Ещё ›» (data-eo-rare-more, его подменю — feat/nav-newtab.js): по видимым строкам, мимо спрятанных; и родное
//     подменю «Еще ›» с копиями редких строк (data-eo-rare-copy, feat/nav-newtab.js rareInto).
//   - наше меню, присоединённое к родному (.eo-ctx-joined: «Оформление чата ›» у «⌄», feat/header-2.js), — с родным один
//     список (r7-chev): ↑↓ через стык в обе стороны, Home End — по всему, Enter — кнопка строки. Его строке с клавиатуры —
//     метка claude.ai data-cds-list-focus="fill": синяя, как у родных.
//   - пока нет регистраций — ни наблюдателя, ни слушателей: без потребителей журнал шпиона и снимки те же, что у main.
// Камни:
//   - опоры claude.ai — D.SEL.add('menu', …) ниже: [role="menu"] с aria-labelledby кнопки (base-ui), строки чата
//     [data-row-key^="code:session_"], «⌄» [data-title-caret], подпись группы [data-cds-part="menu-group-label"].
//     Подписи «Режим» и «Mode» — точное совпадение, claude.ai меняет их без предупреждения.
//   - наблюдатель (MutationObserver на body: узлы и атрибуты data-open, data-closed, hidden) — свой, пока r2-cikl не дал общий: ловит и меню, чьи пункты пришли
//     после самого меню, и перерисовку, которая выбросила наши пункты, — тогда блок ставится заново.
//   - меню, которое claude.ai держит в DOM закрытым ([data-closed]), не трогаем; base-ui закрытое меню убирает,
//     открытие — новое меню, свежий match. Открытие сменой атрибута ловим тоже — вживую на «⋯», «⌄» и режиме не видели.
//   - пункты старых зон (data-eo-newtab, -chev-item, -ext-item, -dl-item, -mi-top) образцом не берём; их блок сверху —
//     наши над ним без своей полосы. Образец — не отмеченный пункт; ✓ (data-checked, индикатор) с копии снимаем.
//   - синтетический Esc проходит window-захват: старые обработчики без isTrusted (docs/STANDART.md, п. 5.2) примут его
//     за нажатие — тот же путь, что у прежних miClone и bmCtxItem.
//   - подсветка родного пункта, с которого ушли стрелкой на наш, — у claude.ai: снимает её он сам при наведении.
//   - ошибка в match или items одной регистрации — в консоль, остальные пункты встают.
// Проверка: tools/test/kit/menu-pravaya/ (пункты сверху со значком и полосой, порядок prio, имена меню, стрелки, выбор,
//   перерисовка, снятие регистрации), зоны shapka и rezhimy — разница со снимками main 0.
// Образец вызова:
//   const off = D.menu.inject.add({
//     id: 'newtab', menu: 'chat-more', prio: 0,                       // prio — порядок наших пунктов в этом меню
//     match: (c) => { const row = c.src?.closest(D.SEL.navSessionRow); return row && { row }; },  // по желанию
//     items: (ctx) => [
//       { id: 'open', icon: D.hv.hvIcon('newtab', 16), label: D.t('В новой вкладке', 'Open in new tab'), run: () => open(ctx.row) },
//     ],
//   });
//   off();
// c в match: { menu, trig, src } — меню, его кнопка, кнопка или цель правой кнопки. match → ctx | true | null (без
//   match — ctx = c). Пункт — простой пункт D.menu: { id, icon (узел или имя из D.icon.add), label, tip, disabled, run(e, ctx) };
//   sep, check, value, sub в родном меню не ставятся; more: true — пункт открывает своё меню сбоку, как подменю
//   (r25-shrift; до него — на месте родного): стрелка «›» справа, наведение, щелчок, → и Enter; run(e, ctx, { anchor,
//   kb, onClose }) → D.menu.open({ anchor, place: 'side', focus: kb, onClose, … }) («Шрифт ›», «Масштаб ›» ленты).
// Полоса для своей вставки в родное меню (старые зоны): D.menu.inject.sep(menu) — копия видимой родной полосы или запасная.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, signal } = D;
  D.SEL.add('menu', {
    nativeMenu: '[role="menu"]', // и наш .eo-ctx: его отсекаем по классу
    menuItemPlain: '[role="menuitem"]:not([aria-haspopup])',
    menuGroupLabel: '[data-cds-part="menu-group-label"]',
    menuGroup: '[role="group"]',
    menuIcon: 'svg, [data-cds="Icon"]',
    menuPartId: '[id]', // id внутри образца пункта оставляем только у оригинала
    menuClosed: '[data-closed]',
    menuRow: '[role^="menuitem"], [role="separator"]', // пункт или полоса — что сверху меню
    menuChecked: '[aria-checked="true"], [data-checked]', // отмеченный радио-пункт или флажок
    menuCheckMark: '[data-checked], [data-unchecked]', // индикатор ✓ внутри пункта (base-ui)
    menuHighlighted: '[data-highlighted]', // подсвеченный пункт (base-ui)
    navSessionRow: '[data-row-key^="code:session_"]',
    titleCaret: '[data-title-caret], [data-eo-tb-chev]',
  });
  // Пункты и полосы старых зон в родных меню (переходят в волне 3): образцом не берём, их блок сверху — наш над ним.
  const LEGACY = '[data-eo-newtab], [data-eo-newtab-sep], [data-eo-chev-item], [data-eo-ext-item], [data-eo-dl-item], [data-eo-mi-top]';
  // Наш пункт в родном меню — свой (D.menu.inject) или старой зоны: стрелки и Enter ведём сами, родное меню о нём не знает.
  const MINE = '[data-eo-inject], [data-eo-newtab], [data-eo-chev-item], [data-eo-ext-item], [data-eo-dl-item], [data-eo-mi-top], [data-eo-bm-item], [data-eo-rare-copy]';
  // Меню, где стрелки ведём мы: с нашими пунктами и с «Ещё ›» (feat/nav-newtab.js прячет редкие строки — ход claude.ai попал бы на них).
  const KEYED = `${MINE}, [data-eo-rare-more]`;
  // Строка нашего меню, присоединённого к родному (.eo-ctx-joined, feat/header-2.js: «Оформление чата ›» у «⌄»), — с родным один список.
  const JROW = '.eo-ctx-joined > [role^="menuitem"]';
  const RC_MS = 1500; // меню правой кнопки встаёт после отпускания — цель нажатия помним столько
  const MODE = /^(Mode|Режим)$/;
  /* Кнопка меню чата в шапке («⌄»/«•••» у названия) — одна проверка для всех зон (r7-fvmenu 11.12): своя кнопка claude.ai
     [data-title-caret] или наша метка data-eo-tb-chev (её header.js ставит только во второй строке панели и снимает в
     полном просмотре — по одной метке меню в полном просмотре оставалось без наших пунктов). trig — кнопка меню
     (aria-labelledby) или узел внутри неё. */
  const isChev = (trig) => !!trig && (trig.matches(SEL.titleCaret) || !!trig.querySelector(SEL.titleCaret));
  const MENUS = {
    'chat-more': (c) => !!c.src?.closest(SEL.navSessionRow),
    'chat-chevron': (c) => isChev(c.trig),
    mode: (c) => [...c.menu.querySelectorAll(SEL.menuGroupLabel)].some((x) => MODE.test(x.textContent.trim())),
    card: (c) => !!c.src?.closest(SEL.fileCard) && !!c.src.closest(SEL.feed),
    any: () => true,
  };
  const regs = []; // { id, menu, prio, match, items } по возрастанию prio
  const shown = new Map(); // родное меню → наши узлы (пункты и, если наша, полоса)
  const legacy = new Set(); // родные меню с пунктами старых зон (MINE): им — те же стрелки (r7-melochi2, «In new tab» у «⋯»)
  const noIcon = new Set(); // id без значка — ошибка в консоль один раз
  let mo = null, offRc = null, offKey = null;
  let want = null, guardOn = false; // { menu, next, all, until } — куда ведёт последнее нажатие стрелки с нашим пунктом
  let rc = null; // { el, t } — цель последней правой кнопки

  // Наши меню тоже role="menu" — вставкой не трогаем: .eo-ctx и .eo-pf-sub (kit/menu.js), панели «Оформления» .eo-theme-menu
  // (feat/themes-menu.js), «Ещё ›» редких строк .eo-rare-sub (feat/nav-newtab.js). r29-teni: без .eo-theme-menu правая кнопка
  // по стрелке темы (src в колонке чата) ставила «Шрифт ›» и «Масштаб ›» во все панели «Оформления».
  const ours = (menu) => menu.closest('.eo-ctx, .eo-pf-sub, .eo-theme-menu, .eo-rare-sub');
  const items = (menu) => [...menu.querySelectorAll(SEL.menuItem)].filter((x) => x.closest(SEL.nativeMenu) === menu);
  function iconOf(it, key) {
    const x = it.icon;
    if (x instanceof Node) return x.cloneNode(true);
    if (x != null && x !== '') return D.icon(x);
    if (!noIcon.has(key)) { noIcon.add(key); console.error(`Darhanio: D.menu.inject '${key}' — пункт без значка (наши пункты — со значком)`); }
    return null;
  }
  // Пункт — копия родного: вид, отступы, наведение — как у claude.ai.
  function make(menu, tpl, { r, it, ctx }) {
    const item = tpl.cloneNode(true);
    item.style.removeProperty('display'); // образец мог спрятать сосед (родной «Скачать» плашки) — копия видна
    for (const a of ['id', 'aria-label', 'aria-labelledby', 'data-highlighted', 'aria-disabled', 'data-disabled', 'aria-describedby', 'aria-haspopup', 'aria-expanded', 'aria-controls', 'aria-checked', 'data-checked', 'data-unchecked', 'data-state']) item.removeAttribute(a);
    item.querySelectorAll(SEL.menuPartId).forEach((x) => x.removeAttribute('id')); // aria-labelledby родной команды должен указывать на её подпись
    item.querySelectorAll(SEL.menuCheckMark).forEach((x) => x.remove()); // индикатор ✓ радио-пункта
    item.setAttribute('role', 'menuitem');
    item.setAttribute('data-eo-mi-top', '');
    item.setAttribute('data-eo-inject', `${r.id}:${it.id ?? ''}`);
    item.tabIndex = -1;
    if (it.tip) item.title = it.tip; else item.removeAttribute('title');
    if (it.disabled) { item.setAttribute('aria-disabled', 'true'); item.setAttribute('data-disabled', ''); }
    const old = item.querySelector(SEL.menuIcon);
    const ic = D.el('span', { class: 'eo-mi-icon', 'aria-hidden': 'true' }, iconOf(it, `${r.id}:${it.id ?? ''}`));
    if (old?.style.fontSize) ic.style.fontSize = old.style.fontSize;
    if (old) old.replaceWith(ic); else item.prepend(ic);
    if (it.more) { item.setAttribute('aria-haspopup', 'menu'); item.eoMore = true; }
    const texts = [];
    const walk = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) if (walk.currentNode.nodeValue.trim() && !ic.contains(walk.currentNode)) texts.push(walk.currentNode);
    const label = it.label ?? '';
    if (texts.length && typeof label === 'string') { texts[0].nodeValue = label; texts.slice(1).forEach((t) => (t.nodeValue = '')); } else { texts.forEach((t) => (t.nodeValue = '')); item.append(label); }
    if (it.more) item.append(D.el('svg', { class: 'eo-ctx-go', viewBox: '0 0 24 24', width: 14, height: 14, fill: 'none', stroke: 'currentColor',
      'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, D.el('path', { d: 'M9.5 5.5L16 12l-6.5 6.5' })));
    const hi = (on) => (on ? item.setAttribute('data-highlighted', '') : item.removeAttribute('data-highlighted'));
    item.addEventListener('pointerenter', () => { hi(true); item.focus({ preventScroll: true }); });
    const open = () => sub?.item === item; // «›» с открытым подменю — подсвечен, пока подменю открыто (как у claude.ai)
    item.addEventListener('pointerleave', () => { if (!open()) hi(false); });
    item.addEventListener('focus', () => hi(true));
    item.addEventListener('blur', () => { if (!open()) hi(false); });
    if (it.more) item.addEventListener('pointerenter', () => { if (!it.disabled) moreOpen(menu, item, it, ctx, false); });
    item.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (it.disabled) return;
      if (it.more) { moreOpen(menu, item, it, ctx, !e.detail); return; } // «›» — подменю сбоку, родное меню остаётся
      menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
      try { it.run?.(e, ctx); } catch (err) { reportError(err); }
    });
    // нажатие по нашему пункту — не «мимо» и не выбор родного пункта
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) item.addEventListener(t, (e) => e.stopPropagation());
    return item;
  }
  /* r25-shrift: пункт «›» (more) открывает своё меню сбоку от строки, вплотную к краю родного меню,
     выезжая от него (D.menu.open place 'side', kit/menu.js) — как подменю claude.ai, наши (subRow) и «Ещё ›»
     (feat/nav-newtab.js). Родное меню остаётся. Мышью (наведение, щелчок) фокус остаётся в родном меню (focus: false):
     фокус из его пункта наружу закрывает его меню (замер r7-chev); нажатие в нашем подменю до claude.ai не доходит
     (иначе «мимо» — родное закрылось бы), mousedown без фокуса. С клавиатуры (→, Enter) фокус — в подменю: родное
     закрывается само (уход фокуса), наше остаётся на месте подменю и ведётся стрелками. Наведение на другую строку
     родного меню закрывает подменю; родное ушло (выбор, Esc, щелчок мимо) — и подменю, если фокус не в нём; выбор в
     подменю закрывает и родное. run(e, ctx, { anchor, kb, onClose }) возвращает { el, close } от D.menu.open. */
  let sub = null; // { menu, item, el, close }
  function moreClose() { const s = sub; sub = null; s?.close?.(); }
  function moreOpen(menu, item, it, ctx, kb) {
    if (sub?.item === item && sub.el?.isConnected) { if (kb) moreClose(); else return; } // уже открыто мышью
    moreClose();
    const s = { menu, item, el: null, close: null };
    sub = s;
    let o = null;
    const onClose = (why) => {
      if (sub === s) sub = null;
      if (why === 'pick' && menu.isConnected && !menu.matches(SEL.menuClosed)) menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
      // Esc в подменю, открытом с клавиатуры, — фокус назад на его строку в родном меню (стандарт: Esc закрывает уровень
      // и возвращает фокус; было — на body, родное оставалось без фокуса и стрелок)
      else if (item.isConnected && menu.isConnected && !menu.matches(SEL.menuClosed)
        && (!document.activeElement || document.activeElement === document.body)) item.focus({ preventScroll: true });
    };
    try { o = it.run?.(null, ctx, { anchor: item, kb, onClose }); } catch (err) { reportError(err); }
    if (sub !== s) return;
    if (!o?.el) { sub = null; return; }
    s.el = o.el; s.close = o.close;
    item.setAttribute('aria-expanded', 'true');
    const off = new AbortController(), so = { capture: true, signal: off.signal };
    const end = () => {
      off.abort(); item.removeAttribute('aria-expanded'); if (sub === s) sub = null;
      if (document.activeElement !== item && !item.matches(':hover')) item.removeAttribute('data-highlighted');
    };
    // нажатие в подменю — не «мимо» родного меню (оно слушает документ); фокус не уходит из него
    for (const t of ['pointerdown', 'mousedown', 'touchstart']) addEventListener(t, (e) => {
      if (!s.el.contains(e.target)) return;
      e.stopPropagation();
      if (t === 'mousedown' && menu.contains(document.activeElement) && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) e.preventDefault();
    }, so);
    // стрелкой ушли на другую строку родного меню — тоже закрыть
    addEventListener('focusin', (e) => { const r = e.target.closest?.(SEL.menuRow); if (r && r !== item && r.closest(SEL.nativeMenu) === menu) moreClose(); }, so);
    // наведение на другую строку родного меню — подменю закрыть (как у claude.ai)
    addEventListener('pointerover', (e) => {
      const r = e.target.closest?.(SEL.menuRow);
      if (r && r !== item && !item.contains(r) && r.closest(SEL.nativeMenu) === menu) moreClose();
    }, so);
    const watch = () => {
      if (off.signal.aborted) return;
      if (!s.el.isConnected) { end(); return; }
      if ((!menu.isConnected || menu.matches(SEL.menuClosed)) && !s.el.contains(document.activeElement)) { moreClose(); end(); return; }
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  }
  function clear(menu) {
    const nodes = shown.get(menu);
    shown.delete(menu);
    if (!nodes) return;
    for (const n of nodes) {
      if (n.hasAttribute('data-eo-inject-sep') && menu.querySelector('[data-eo-mi-top]:not([data-eo-inject])')) { n.removeAttribute('data-eo-inject-sep'); continue; } // под полосой — старые пункты
      n.remove();
    }
  }
  function fill(menu) {
    clear(menu);
    if (!menu.isConnected || ours(menu) || menu.matches(SEL.menuClosed)) return;
    // образец — родной пункт без меток наших зон (data-eo-*), лучше простой и не отмеченный
    const own = items(menu).filter((x) => ![...x.attributes].some((a) => a.name.startsWith('data-eo-')));
    const free = own.filter((x) => !x.matches(SEL.menuChecked));
    const tpl = free.find((x) => x.matches(SEL.menuItemPlain)) || free[0] || own[0];
    if (!tpl) return; // пунктов ещё нет — придут следующей переменой
    const by = menu.getAttribute('aria-labelledby');
    const trig = (by && document.getElementById(by)) || null;
    if (trig?.matches(SEL.menuItem)) return; // подменю родного меню
    const src = trig || (rc && performance.now() - rc.t < RC_MS && rc.el.isConnected ? rc.el : null);
    const c = { menu, trig, src };
    const list = [];
    for (const r of regs) {
      try {
        if (!MENUS[r.menu](c)) continue;
        let ctx = r.match ? r.match(c) : c;
        if (!ctx) continue;
        if (typeof ctx !== 'object') ctx = c;
        for (const it of r.items(ctx) || []) if (it && !it.sep) list.push({ r, it, ctx });
      } catch (err) { reportError(err); }
    }
    if (!list.length) return;
    const nodes = list.map((x) => make(menu, tpl, x));
    const sep = menu.querySelector('[data-eo-mi-topsep]'); // старый блок miTop — встаём над его полосой
    // сверху: перед первым пунктом или полосой меню, а если он в группе — перед группой (и её подписью)
    const top = [...menu.querySelectorAll(SEL.menuRow)].find((x) => x.closest(SEL.nativeMenu) === menu);
    const old = !!top?.matches(LEGACY); // сверху старый блок со своей полосой — встаём над ним, вторую полосу не ставим
    let at = old ? top : own[0];
    while (at.parentElement && at.parentElement !== menu && at.parentElement.matches(SEL.menuGroup)) at = at.parentElement;
    if (at.previousElementSibling?.matches(SEL.menuGroupLabel)) at = at.previousElementSibling;
    if (sep) sep.before(...nodes);
    else if (old) at.before(...nodes);
    else {
      const d = sepOf(menu);
      d.setAttribute('data-eo-mi-topsep', '');
      d.setAttribute('data-eo-inject-sep', '');
      at.before(...nodes, d);
      nodes.push(d);
    }
    shown.set(menu, nodes);
    keysOn();
  }
  const keysOn = () => { offKey ||= D.early('keydown', keys, 3001); };
  // Свои стрелки в меню с нашими пунктами: по видимым пунктам, наши — первыми.
  function keys(e) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const a = document.activeElement;
    const v = vrow?.row.isConnected && a === vrow.menu ? vrow.row : null; // строка присоединённого меню под клавиатурой
    const jr = v || a?.closest?.(JROW);
    const menu = jr ? jr.parentElement.eoNative : a?.closest?.(SEL.nativeMenu);
    if (!menu?.isConnected || ours(menu) || !(shown.has(menu) || legacy.has(menu))) return;
    if (document.querySelector('.eo-rare-sub')) return; // открыто подменю «Ещё ›» — его стрелки ведёт feat/nav-newtab.js
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    const j = jr?.parentElement || [...document.querySelectorAll('.eo-ctx-joined')].find((x) => x.eoNative === menu);
    if (v) {
      // Строка без фокуса — её Enter, пробел и «в подменю» (→, у подменю слева — ←) жмём сами, как у кнопки с фокусом.
      const sub = (j.eoSubs || []).find((x) => x.row === v);
      const k = e.key;
      if (k === 'Enter' || k === ' ' || (sub && k === (sub.side() === 'right' ? 'ArrowRight' : 'ArrowLeft'))) {
        stop(); vclear();
        if (sub) sub.open(true); else v.click();
        return;
      }
    }
    const mine = jr || a.closest(MINE);
    if (e.key === 'Enter' || e.key === ' ') { if (mine && !jr) { stop(); mine.click(); } return; } // у строки-кнопки .eo-ctx — сама
    if (e.key === 'ArrowRight' && !jr && mine?.eoMore) { stop(); mine.click(); return; } // «›» (more)
    if (!/^(ArrowDown|ArrowUp|Home|End)$/.test(e.key)) return;
    if (j?.querySelector(':scope > .eo-pf-sub:not([hidden])')) return; // открыто его подменю — стрелки у kit/menu-keys.js
    const vis = (x) => x.getClientRects().length && x.getAttribute('aria-disabled') !== 'true' && !x.disabled;
    const nat = items(menu);
    const own = j ? [...j.querySelectorAll(':scope > [role^="menuitem"]')].filter(vis) : [];
    // Один список, как видно глазами: присоединённое сверху (-top — первой строкой в родном, -up — над ним) — первым.
    const all = own.length && j.matches('.eo-ctx-joined-top, .eo-ctx-joined-up') ? [...own, ...nat.filter(vis)] : [...nat.filter(vis), ...own];
    if (!all.length) return;
    const cur = jr || a.closest(SEL.menuItem);
    // Подсветка, спрятанная при открытии (data-eo-nohl, feat/nav-newtab.js), — ещё не выбор: ↓ ведёт на первый пункт, наш.
    // Фокус на родном пункте без подсветки — тоже: ↓ — на первый, ↑ — на последний, как у родных.
    const i = menu.hasAttribute('data-eo-nohl') || (!jr && !cur?.hasAttribute('data-highlighted')) ? -1 : all.indexOf(cur);
    const L = all.length;
    const k = e.key;
    const next = all[k === 'Home' ? 0 : k === 'End' ? L - 1 : k === 'ArrowDown' ? (i + 1) % L : (i < 0 ? L - 1 : (i + L - 1) % L)];
    if (next.matches(JROW)) { stop(); want = null; vset(menu, next); return; }
    vclear();
    if (jr && !v) {
      /* Фокус на нашей строке (щёлкнули мышью или вернулись из её подменю) — на родной сразу: kit/menu-keys.js (идёт
         позже) видит фокус вне нашего меню и клавишу не берёт. Кадром позже — сверка, как ниже. */
      e.preventDefault();
      aim({ menu, next, all });
    } else if (!v && !mine && !next.matches(MINE) && nat.every(vis)) { want = null; return; } // между родными — ведёт claude.ai как было
    // В меню со спрятанными строками («Ещё ›», родной «Download file») ведём и между родными: claude.ai пошёл бы на спрятанную.
    /* С нашим пунктом — клавишу не глушим: claude.ai узнаёт о клавиатуре только из своего keydown и тогда красит подсветку
       синим (data-cds-list-focus="fill"; заглушённая — серая, как от мыши). Его ход — по своим пунктам, без наших; фокус
       ставим на нужный кадром позже, до отрисовки. Свой фокус claude.ai иногда ставит ещё через кадр (↑ с первого родного —
       на последний): его перехватываем в focusin, без мигания. */
    hold({ menu, next, all });
  }
  function hold({ menu, next, all }) {
    const w = want = { menu, next, all, until: performance.now() + 200 };
    const fix = (n) => requestAnimationFrame(() => {
      if (want !== w || !next.isConnected || !menu.isConnected) return; // уже новое нажатие или меню закрыто
      aim(w);
      if (n < 2) fix(n + 1);
    });
    fix(0);
    if (!guardOn) { guardOn = true; addEventListener('focusin', focusGuard, { capture: true, signal }); }
  }
  function aim({ menu, next, all }) {
    // Подсветку claude.ai сам не снимает, когда фокус ушёл на наш; нашим старых зон её ставим и снимаем сами.
    for (const x of menu.querySelectorAll(SEL.menuHighlighted)) if (x !== next) x.removeAttribute('data-highlighted');
    const own = next.matches(MINE);
    // Родному её ставит claude.ai, но не после хода на спрятанную строку или со строки присоединённого меню — ставим всем.
    next.setAttribute('data-highlighted', '');
    // tabindex как у родных: 0 — только у текущего (на родной его ставит claude.ai, на наш — мы, снимая со всех прочих);
    // строки присоединённого меню — кнопки, их Tab не трогаем
    for (const x of all) if (!x.matches(JROW) && (x === next ? own : own || x.matches(MINE))) x.tabIndex = x === next ? 0 : -1;
    if (document.activeElement !== next) next.focus({ preventScroll: true });
  }
  /* Строка присоединённого меню под клавиатурой — без фокуса: фокус из пункта claude.ai за пределы его меню закрывает
     меню (замер r7-chev: и через само меню, и с меткой data-base-ui-focus-guard), поэтому фокус — на самом меню claude.ai
     (Esc его, ход дальше — его keydown), а строке — его метка data-cds-list-focus="fill": его CSS по атрибуту даёт ту же
     синюю подсветку, что у родных. Снимаем при любом ходе, при фокусе вне меню и когда мышь пошла по пунктам. */
  let vrow = null, vOn = false; // { menu, row }
  function vset(menu, row) {
    vclear();
    for (const x of menu.querySelectorAll(SEL.menuHighlighted)) x.removeAttribute('data-highlighted');
    vrow = { menu, row };
    row.setAttribute('data-cds-list-focus', 'fill');
    if (document.activeElement !== menu) menu.focus({ preventScroll: true });
    if (vOn) return;
    vOn = true;
    addEventListener('focusin', (e) => { if (vrow && e.target !== vrow.menu) vclear(); }, { capture: true, signal });
    addEventListener('pointermove', (e) => { if (vrow && e.target instanceof Element && e.target.closest(SEL.menuItem)) vclear(); }, { capture: true, signal });
  }
  function vclear() {
    vrow?.row.removeAttribute('data-cds-list-focus');
    vrow = null;
  }
  function focusGuard(e) {
    const w = want;
    if (!w || performance.now() > w.until || !w.next.isConnected) return;
    const it = e.target instanceof Element && e.target.closest(SEL.menuItem);
    if (it && it !== w.next && w.menu.contains(it)) aim(w);
  }
  function sweep() {
    for (const m of [...shown.keys()]) if (!m.isConnected) shown.delete(m);
    for (const m of [...legacy]) if (!m.isConnected || m.matches(SEL.menuClosed)) legacy.delete(m);
    if (!shown.size && !legacy.size && offKey) { offKey(); offKey = null; }
  }
  function watch(list) {
    const seen = new Set();
    for (const m of list) {
      const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      const host = t?.closest(SEL.nativeMenu);
      if (host) seen.add(host); // пункты пришли или ушли внутри меню
      if (m.type === 'attributes') { for (const x of t.querySelectorAll(SEL.nativeMenu)) seen.add(x); continue; } // меню открыли атрибутом
      for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.matches(SEL.nativeMenu)) seen.add(n);
        else if (n.firstElementChild) for (const x of n.querySelectorAll(SEL.nativeMenu)) seen.add(x);
      }
    }
    for (const menu of seen) {
      if (ours(menu)) {
        const n = menu.eoNative; // присоединённое к родному (.eo-ctx-joined) — родному наши стрелки, один список
        if (n?.isConnected && !legacy.has(n) && !n.matches(SEL.menuClosed)) { legacy.add(n); keysOn(); }
        continue;
      }
      if (!legacy.has(menu) && menu.isConnected && menu.querySelector(KEYED)) { legacy.add(menu); keysOn(); }
      const nodes = shown.get(menu);
      if (nodes && nodes.every((x) => menu.contains(x))) continue; // блок цел (наши же вставки)
      fill(menu);
    }
    sweep();
  }
  function start() {
    mo = new MutationObserver(watch);
    mo.observe(document.body || document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-open', 'data-closed', 'hidden'] });
    signal.addEventListener('abort', stopAll); // только пока есть регистрации: без них модуль ничего не вешает
    offRc = D.early('contextmenu', (e) => { rc = e.target instanceof Element ? { el: e.target, t: performance.now() } : null; }, 1002);
    refill();
  }
  // Все открытые родные меню — заново: регистрация пришла или ушла, пока меню открыто.
  function refill() {
    for (const m of document.querySelectorAll(SEL.nativeMenu)) if (!ours(m)) fill(m);
    sweep();
  }
  function stopAll() {
    signal.removeEventListener('abort', stopAll);
    mo?.disconnect(); mo = null;
    offRc?.(); offRc = null;
    for (const m of [...shown.keys()]) clear(m);
    legacy.clear();
    sweep();
    rc = null;
  }
  function add(o) {
    if (typeof o?.id !== 'string' || !Number.isFinite(o.prio) || typeof o.items !== 'function' || (o.match != null && typeof o.match !== 'function')) {
      throw new TypeError('D.menu.inject.add({ id, menu, prio, items, match? })');
    }
    if (!MENUS[o.menu]) { console.error(`Darhanio: D.menu.inject.add('${o.id}') — неизвестное меню «${o.menu}» (${Object.keys(MENUS).join(', ')})`); return () => {}; }
    if (signal.aborted) return () => {};
    const old = regs.findIndex((x) => x.id === o.id);
    if (old >= 0) regs.splice(old, 1); // тот же id — заменяет прежнюю регистрацию
    const r = { id: o.id, menu: o.menu, prio: o.prio, match: o.match, items: o.items };
    let i = regs.length;
    while (i > 0 && regs[i - 1].prio > r.prio) i--;
    regs.splice(i, 0, r);
    if (!mo) start(); else refill();
    return () => {
      const j = regs.indexOf(r);
      if (j < 0) return;
      regs.splice(j, 1);
      if (!regs.length) stopAll(); else refill();
    };
  }
  // Полоса в родное меню claude.ai: копия родной полосы native (без id), нет её — запасная .eo-mi-sep. role="separator" —
  // как у родных полос (читалка делит группы, наш код ищет полосы по role); цвет — css/42-nav.css (токен --eo-sep-line,
  // без прозрачности: стиль страницы «[role=menu] [role=separator]» давал ей цвет линии, а с нашей 0.12 её не было видно, r6-razdel).
  // Образец — первая видимая родная полоса меню: не наша (без data-eo-*) и не спрятанная — копия спрятанной (hidden,
  // display: none из miHideNativeDl) была невидимой, а наша полоса копировала и метки чужих полос (r7-perevod).
  const nativeSep = (menu) => [...menu.querySelectorAll(SEL.menuSep)].find((x) => x.closest(SEL.nativeMenu) === (menu.closest(SEL.nativeMenu) || menu)
    && !x.hidden && x.style.display !== 'none' && ![...x.attributes].some((a) => a.name.startsWith('data-eo-')));
  // sepOf(menu) — образец ищет сама; sepOf(native) — образец дан (прежний вызов).
  function sepOf(src) {
    const native = src && !src.matches('[role="separator"]') ? nativeSep(src) : src;
    const d = native ? native.cloneNode(false) : D.el('div', { class: 'eo-mi-sep', role: 'separator' });
    d.removeAttribute('id');
    d.removeAttribute('hidden');
    d.style.removeProperty('display'); // образец мог быть спрятанной полосой над родным «Download file» (feat/files.js miHideNativeDl)
    return d;
  }
  /* aim(menu, item) — меню старой зоны открыто с клавиатуры: фокус и подсветка — на наш верхний пункт (как ход стрелкой:
     свой фокус claude.ai ставит позже — на первый родной, его перехватывает та же сверка). r7-newtab: «⋯» строки чата. */
  function aimOpen(menu, next) {
    const w = { menu, next, all: items(menu) };
    aim(w);
    hold(w);
  }
  D.menu.inject = { add, sep: sepOf, aim: aimOpen, isChev };
})();
