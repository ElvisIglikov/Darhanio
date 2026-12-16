// kit/menu.js — один движок наших меню: открыть у точки, под кнопкой, сбоку или вплотную под меню claude.ai; пункты, подменю, стрелки, Esc и закрытие — одинаково у всех меню (Р2.3б).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/25-menu.css.
// Опоры: D.SEL, D.early, D.el, D.icon, D.popIn, D.signal, kit/overlay.js (D.overlay.add).
// Зовут: feat/viewer-8.js ×4, feat/bookmarks-2.js ×4, feat/limits.js ×3, feat/html-menu.js ×3, feat/header-2.js ×3,
//   feat/attach-menu.js ×3, feat/bm-manager.js ×3, feat/ext.js ×3, feat/themes-menu.js ×2, feat/html-win.js ×2,
//   feat/rec.js ×2, feat/feed-3.js ×2, feat/select-3.js ×2, kit/menu-context.js ×1, feat/uizoom.js ×1,
//   feat/viewer.js ×1, feat/themes-cveta.js ×1, feat/themes-first.js ×1, feat/nav.js ×1, feat/html-panel.js ×1,
//   feat/html-tiles-view.js ×1, feat/html-2.js ×1, feat/html-monitor.js ×1, feat/fonts.js ×1, feat/uizoom-2.js ×1,
//   feat/mic.js ×1, feat/pole-menu.js ×1, feat/nav-own.js ×1, feat/nav-edit.js ×1.
// Отдаёт D.menu: open, close, sub, subRow, rect, placeSub, join, shut, svg, SVG.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - 16 ручных сборок меню по зонам, посадка у края скопирована 15 раз (план распила, п. 3.6): у одного меню есть
//     стрелки и подменю, у другого нет.
//     Движок пишет поведение один раз; зоны перешли на него в волне 3 и Р4.1 (прослойки hvMenuAt, hvMenuItem, ctxSub
//     сняты).
//   - разметка — та же, что была у hvMenuItem и ctxSub (.eo-ctx, .eo-ctx-item, .eo-pf-row.eo-sub-row, .eo-pf-sub, значки
//     как hvIcon): перевод меню на движок не меняет снимки, стили — прежние из css/25-menu.css и css/41-themes.css.
//   - Esc — через D.overlay, одна регистрация на меню (id 'menu', число 3000 — полоса «открытые меню»): первое нажатие
//     закрывает открытое подменю, следующее — меню. el передаём (docs/STANDART.md, п. 5.7): без него разбор Esc принял
//     бы наш .eo-ctx за непереведённый слой и уступил бы его старому обработчику.
//   - стрелки — D.early('keydown', …, 3000) только пока меню открыто: раньше старого обработчика стрелок
//     (kit/menu-keys.js, захват на window), иначе он погасил бы нажатие первым. Пока меню нет — ни одного
//     слушателя: на снимках и в журнале шпиона движок без потребителей не виден. Число — из полосы «открытые меню»
//     (docs/STANDART.md, п. 2), не из 1000…1009 ядра: там keydown 1009 у onSent (kit/prompt.js), а числа одного события
//     не повторяются (check.js, п. 6). Раньше старого обработчика — потому что диспетчер D.early для keydown и
//     pointerdown ставит core/ns.js при загрузке; после ранних перехватов ядра (1001–1009) — как и было.
//   - щелчок мимо — D.early('pointerdown', …, 3000); нажатие левой кнопкой на кнопку-якорь закрывает меню и 0,5 с
//     помнит это: следующий click по ней же меню с тем же id не открывает (как hvMenuAt); другое меню у того же
//     якоря (правая кнопка по строке, потом левая — её список) открывается с первого раза. Правая кнопка по якорю — новое
//     меню, а не закрытие: меню правой кнопки открываются на каждое нажатие.
//   - подменю — вплотную к родителю (4 px, как ctxSub), справа; справа не помещается — слева; ниже края — сдвиг вверх. Его
//     пункты собираются один раз на каждое открытие: галочки и значения — свежие. Стрелка ← → на строке сперва
//     узнаёт сторону закрытого подменю (собрать невидимым и поставить) — эта сборка и идёт в открытие того же нажатия.
//   - Esc и выбор пункта возвращают фокус на якорь, если он был в меню: клавиатура не теряет место. У меню у точки без
//     якоря — туда, где фокус был до открытия (плитка, поле), если он жив и ушёл на body (как было у меню вложений до движка);
//     так же у точки с якорем, который фокус не берёт (колонка чата у «Шрифт ленты ›», «Масштаб ›», r21-hvosty2).
//   - build(el) у меню и build(sub) у строки подменю — для построителей зон, наполняющих узел сами:
//     узел наполняется до посадки у края и фокуса, меню не нужно пересаживать и перезапускать появление.
//     Закрытие снаружи с причиной (close(why), D.menu.close(id, why), el.eoClose) — чтобы выбор старым кодом шёл как
//     штатный 'pick' (фокус, onClose).
//   - place: 'in-native' — первой строкой внутри меню claude.ai (как joinPlace с eoTop): родное меню получает
//     отступ сверху на нашу высоту (на закрытии — прежний), наш блок — в этом отступе, строки по краю его пунктов.
//   - одно меню на экране: открытие закрывает прежнее наше и старые .eo-ctx.
// Камни:
//   - старые закрывалки .eo-ctx (feat/viewer-2.js: щелчок мимо, прокрутка, потеря фокуса, Esc E8; D.menu.shut) ещё
//     живы и закрывают и наше меню через el.remove — он подменён на close(причина), уборка проходит. Прокрутку и потерю
//     фокуса окна они ловят раньше наших слушателей (висят с загрузки), поэтому причину берём из текущего события
//     (window.event: 'scroll', 'blur'), родное меню ушло — 'native', иначе 'removed'. Для них же у меню eoAnchor
//     (прокрутка ленты не закрывает меню шапки), eoToggle, eoNative, eoEsc, eoSubs — имена старых меню;
//     eoScrollHold(e) — true: прокрутку до ожидаемого положения двинула своя перестройка (размер плиток, feat/viewer-8.js), не закрывать.
//   - стрелки и щелчок мимо движка срабатывают раньше старых слушателей только потому, что диспетчер D.early для
//     keydown и pointerdown ставит core/ns.js при загрузке: перенесёт его ниже — старые обработчики перехватят первыми.
//   - значок строкой — только имя из D.icon.add (kit/dom.js); нет такого — пункт без значка, ошибка в консоли один раз
//     на имя. Значки hvIcon пока не в реестре: зоны передают узел D.hv.hvIcon(имя, 16).
//   - под меню claude.ai (place: 'under-native') фокус и стрелки остаются у него; Esc при открытом родном меню
//     D.overlay не берёт (правило 12 STANDART) — его ловит старый E8 через eoEsc, родное меню закрывает claude.ai, наше
//     уходит следом: пока меню открыто, кадр (requestAnimationFrame) сверяет родное меню и ставит наше под ним.
//   - селекторы — только свои классы eo-: чужие (button, [role], [aria-checked]) растят храповик check.js, п. 9.
//   - kit/overlay.js грузится ниже по манифесту: D.overlay — только при открытии, не при загрузке.
// Проверка: tools/test/kit/menu/ (края окна на 800 и 1440, клавиши, щелчок мимо, повторное нажатие, под родным
//   меню, сравнение стилей с подменю D.menu.sub на узле меню).
// Образец вызова:
//   const ic = (name) => D.hv.hvIcon(name, 16);
//   btn.onclick = () => D.menu.open({ id: 'hv-cols', anchor: btn, head: 'Колонки', items: [
//     { id: 'two', icon: ic('cols'), label: D.t('Две', 'Two'), check: () => n === 2, run: () => setCols(2) },
//     { sep: true },
//     { id: 'font', icon: ic('fontA'), label: 'Шрифт', value: () => fontName(), tip: 'Шрифт панели', sub: () => fonts.map((f) =>
//       ({ id: f, label: f, check: f === cur, run: () => setFont(f) })) },
//     { id: 'del', icon: ic('trash'), label: D.T.del, danger: true, disabled: !canDel, run: del },
//   ] });   // → { el, close }; нажатие на якорь закрыло открытое меню — { el: null, close() {}, toggled: true }
//   D.menu.open({ id: 'tile', at: { x: e.clientX, y: e.clientY }, anchor: tile, items, onClose: (why) => … });
//   D.menu.open({ id: 'look', anchor: nativeMenuEl, place: 'under-native', items });   // place: 'below' | 'side'
//   D.menu.open({ id: 'look', anchor: nativeMenuEl, place: 'in-native', items: [{ sep: true, edge: true }, { id: 'look',
//     icon: ic('palette'), label: 'Оформление', head: 'Шапка', headTip: 'Подсказка шапки', sub: [], build: (sub) => … }] });
//   D.menu.open({ id: 'cols', anchor: btn, items: [], build: (m) => m.append(…) });   // построитель зоны
//   D.menu.open({ id: 'font', anchor: row, place: 'side', focus: false, items });   // подменю у пункта меню claude.ai:
//     к краю его меню, выезжает сбоку, фокус не берёт (r25-shrift, kit/menu-inject.js more)
//   D.menu.close('tile');                          // без id — любое открытое
//   D.menu.close(null, 'pick');                    // с причиной: фокус и onClose — как у выбора пункта; так же m.close('pick'), el.eoClose('pick')
//   D.menu.open({ id: 'calc', at, items, checkSpace: true });   // место под галочку и у пунктов без check
//   const o = D.menu.sub(m, { id: 'font', icon: 'fontA', label: 'Шрифт', value: () => cur, sub: [...] },
//     { close: () => D.menu.shut(), once: true, onOpen: () => m.eoSub?.close?.() });  // строка подменю на чужом узле
//   D.menu.subRow(m, { id: 'font', icon: ic('fontA'), label: 'Шрифт', value: () => cur, sub: [...] });  // то же у меню
//     зоны, собранного руками: once, выбор — D.menu.shut, хуки m.eoEsc и m.eoPlaceSub
//   D.menu.rect(m);                                 // размер отдельного меню зоны после вставки, с учётом прокрутки
//   D.menu.join(m, nativeMenuEl, { inside: true });  // посадка старого меню под / в меню claude.ai → true | false
// Пункт: { id, icon (узел или имя из D.icon.add), label, value, check, tip, sub: [] | () => [], run(e), sep, danger,
//   disabled }; value и check — значение или функция; null и false в списке пропускаются. У строки подменю ещё head и
//   headTip — шапка подменю (значок 13 px, как ctxSub), build(sub) — свои строки после пунктов (на каждое открытие);
//   у разделителя edge: true — встаёт со стороны меню claude.ai (.eo-look-sep). Ещё в open: label — подпись меню для
//   чтеца, cls — свой класс зоны, build(el) — построитель до посадки, place 'in-native' — внутри меню claude.ai. why в onClose: 'pick', 'esc', 'outside', 'toggle', 'scroll', 'blur',
//   'other' (открыто другое меню), 'native', 'removed', 'api', 'others', 'stop'.
(() => {
  const D = globalThis.Darhanio;
  const { signal, SEL } = D;
  D.SEL.add('menu', { menuItemAny: '[role^="menuitem"]' }); // пункт меню claude.ai — край строк для place: 'in-native'
  const GAP = 4; // меню — от кнопки, подменю — от родителя (как hvMenuAt и ctxSub)
  const EDGE = 8; // от края окна
  const SUB_UP = 5; // подменю: первый пункт — вровень со строкой (отступ меню 5 px)
  const SHUT_MS = 500; // нажатие на якорь закрыло меню — click по нему же в это время меню не открывает
  const KEYS = new Set(['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);
  const MARK = 'M5 12l5 5 9-10'; // галочка и стрелка подменю — те же пути, что у hvIcon('check') и hvIcon('right')
  const GO = 'M9.5 5.5L16 12l-6.5 6.5';
  const svg = (d, size, cls) => D.el('svg', { class: cls, viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
    'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, D.el('path', { d }));
  const val = (x) => (typeof x === 'function' ? x() : x);
  const noIcon = new Set(); // имена без D.icon.add — D.icon уже сказал в консоль, второй раз молчим
  // пустой значок — svg без линий: место под значок, как hvIcon('') у ctxSub
  const blankIcon = (size) => D.el('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
    'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
  // blank — строки D.menu.sub: нет значка ('' , null, неизвестное имя) — место 16 px (13 у шапки), как у hvIcon
  const iconOf = (x, size, blank) => {
    const none = () => (blank ? blankIcon(size || 16) : null);
    if (x == null || x === '') return none();
    let s;
    if (x instanceof Node) s = x.cloneNode(true);
    else if (noIcon.has(x)) return none();
    else if (!(s = D.icon(x))) { noIcon.add(x); return none(); }
    if (size && s instanceof Element) { s.setAttribute('width', size); s.setAttribute('height', size); } // шапка подменю — 13, как у ctxSub
    return s;
  };
  const isField = (a) => !!a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
  const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  // Пункты своего уровня (не вложенных подменю), видимые и не погашенные — по ним ходят стрелки.
  // Кнопки ряда (.eo-ctx-row > .eo-ctx-opt, «S M L» калькулятора) — тоже, каждая своим шагом, как у прежнего X.menu.
  // Строка-группа (role="group": «Размер − 100 % +», «Отступ», «Яркость» поля ввода, размер надписи лимитов) — каждая её
  // кнопка своя остановка ↑↓, как у ряда .eo-ctx-row; раньше ловилась сама строка (div) и фокус на неё не вставал (r20-pole).
  const own = (box) => [...box.children].flatMap((x) => (x.getAttribute('role') === 'group' ? [...x.getElementsByTagName('button')]
    : (x.classList.contains('eo-ctx-row') ? [...x.children] : [x]).filter((y) => y.classList.contains('eo-ctx-item') || y.classList.contains('eo-ctx-opt'))))
    .filter((x) => !x.disabled && x.getAttribute('aria-disabled') !== 'true' && x.checkVisibility());
  // фокус — на саму строку или, у строки-обёртки (div с полем, как «Свой текст» limits), на её поле или кнопку
  // по имени тега, не селектором: чужие селекторы растят храповик check.js, п. 9
  const focusable = (x) => x && (x.tagName === 'BUTTON' || x.hasAttribute('tabindex') ? x
    : [...x.getElementsByTagName('*')].find((y) => y.tagName === 'INPUT' || y.tagName === 'BUTTON') || x);
  const firstOf = (box) => { const l = own(box).filter((x) => !x.classList.contains('eo-ctx-opt')); return focusable(l.find((x) => x.getAttribute('aria-checked') === 'true') || l[0]); };
  const deepest = (box) => { const s = (box.eoSubs || []).find((x) => x.isOpen()); return s ? deepest(s.sub) || s : null; };

  let cur = null; // открытое меню: { id, anchor, el, close }
  let shut = null; // { anchor, id, t } — меню id закрыто нажатием на свой якорь
  let offShut = null; // снять запрет повтора и его слушатель
  /* Запрет повтора — только для левой кнопки: click того же нажатия меню заново не открывает. (ревью): якорь —
     вся колонка чата; щелчок по ней закрыл меню, и правая кнопка в те же 0,5 с не давала ни нашего меню (toggled), ни
     меню Chrome (его уже погасил preventDefault). Правая кнопка — новое меню всегда (п. «Почему так»): пока запрет
     стоит, нажатие не левой кнопкой (и Ctrl+щелчок — правая кнопка macOS) его снимает, до своего contextmenu. */
  function shutSet(anchor, id) {
    offShut?.();
    shut = { anchor, id, t: performance.now() };
    const off = D.early('pointerdown', (e) => { if (e.button !== 0 || e.ctrlKey) drop(); }, 3002);
    const tm = setTimeout(drop, SHUT_MS);
    function drop() { off(); clearTimeout(tm); if (offShut === drop) { offShut = null; shut = null; } }
    offShut = drop;
  }
  // Открытие меню id у якоря anchor: true — его только что закрыло нажатие на этот якорь (не открывать). Запрет — разовый.
  function shutBlocks(anchor, id) {
    const hit = !!anchor && shut?.anchor === anchor && shut.id === id && performance.now() - shut.t < SHUT_MS;
    offShut?.();
    shut = null;
    return hit;
  }

  // Место под галочку — у всех пунктов уровня (и у строк подменю), если на нём есть пункт с check: значки одним
  // столбцом, как у меню macOS и Chrome (glaza-E). Галочек на уровне нет — нет и пустого столбца: отступы
  // слева и справа равны (r24-revizor2, решение 13.12; было 42 против 20 в меню поля). checkSpace у меню — место и без них.
  function fill(box, list, ctx) {
    const l = val(list) || [];
    const space = !!ctx.checkSpace || l.some((it) => it && !it.sep && it.check !== undefined);
    for (const it of l) {
      if (!it) continue;
      if (it.sep) box.append(D.el('div', { class: it.edge ? 'eo-ctx-sep eo-look-sep' : 'eo-ctx-sep' }));
      else if (it.sub || it.build) subRow(box, it, ctx, { space });
      else box.append(item(it, ctx, space));
    }
  }
  function item(it, ctx, space) {
    const ch = it.check !== undefined;
    // space — галочка-невидимка и у пунктов без check: столбец значков ровный, роль — прежняя
    const b = D.el('button', {
      type: 'button', class: it.danger ? 'eo-ctx-item eo-ctx-del' : 'eo-ctx-item', role: ch ? 'menuitemradio' : 'menuitem',
      'aria-checked': ch ? String(!!val(it.check)) : null, 'data-eo-item': it.id ?? null, title: it.tip || null,
      disabled: !!it.disabled, 'aria-disabled': it.disabled ? 'true' : null,
    }, ch || space ? svg(MARK, 16, 'eo-ctx-mark') : null, iconOf(it.icon, null, ctx.blank), it.label ?? '',
    it.value != null ? D.el('span', { class: 'eo-ctx-val' }, val(it.value)) : null);
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (b.disabled) return; ctx.close('pick'); it.run?.(e); });
    return b;
  }
  // Полосу учитываем до замера ширины (css/22-feed.css). В меню со своей прокруткой
  // стрелки должны доводить список до пункта с фокусом.
  function menuRect(m) {
    // Абсолютное подменю тоже попадает в scrollHeight. Проверяем, что сам список достиг предела CSS.
    m.toggleAttribute('data-eo-scroll', m.offsetHeight >= innerHeight - 2 * EDGE && m.scrollHeight > m.clientHeight);
    return m.getBoundingClientRect();
  }
  // При прокрутке родителя подменю следует за своей строкой, пока та видна.
  function scrollSubs({ currentTarget: box }) {
    const br = box.getBoundingClientRect();
    for (const s of [box.eoSub, ...(box.eoSubs || [])]) {
      if (!s?.isOpen()) continue;
      const r = s.row.getBoundingClientRect();
      if (r.bottom <= br.top || r.top >= br.bottom) s.close();
      else if (s.place) s.place();
      else box.eoPlaceSub(); // шрифты
    }
  }
  // Справа, если помещается, иначе слева. Если тесно с обеих сторон, выбираем более просторную и сдвигаем
  // подменю внутрь окна. Список шрифтов (feat/fonts.js) ставим по тем же правилам.
  function placeSub(box, row, sub) {
    if (sub.hidden) return;
    const fixed = box.hasAttribute('data-eo-scroll');
    if (fixed) {
      // Пока идёт D.popIn, transform родителя привязывает fixed к нему и список обрезается.
      for (const a of box.getAnimations()) if (a.effect.getKeyframes().some((f) => f.transform)) a.finish();
      box.addEventListener('scroll', scrollSubs); // один и тот же слушатель на весь уровень
    }
    const br = box.getBoundingClientRect();
    const left = br.left - EDGE, right = innerWidth - EDGE - br.right;
    // Переносим длинные подписи до замера высоты. Минимальную ширину сохраняет CSS.
    const limit = `${Math.max(0, Math.max(left, right) - GAP)}px`;
    if (sub.style.maxWidth !== limit) sub.style.maxWidth = limit;
    const { width: w, height: h } = menuRect(sub);
    const toRight = right >= w + GAP || (left < w + GAP && right > left); // справа, если помещается (как macOS и claude.ai, main)
    const x = toRight ? Math.min(br.right + GAP, innerWidth - EDGE - w) : Math.max(EDGE, br.left - GAP - w);
    sub.classList.toggle('eo-pf-sub-right', toRight);
    // Для absolute начало координат — внутренний край рамки родителя.
    const top = row.getBoundingClientRect().top - SUB_UP;
    let y = Math.max(EDGE, Math.min(top, innerHeight - EDGE - h));
    // Не помещается даже минимальная ширина — используем свободное место над меню или под ним.
    if (Math.max(left, right) < w + GAP) {
      const above = br.top - GAP - h, below = br.bottom + GAP;
      if (above >= EDGE && (below + h > innerHeight - EDGE || top < (br.top + br.bottom) / 2)) y = above;
      else if (below + h <= innerHeight - EDGE) y = below;
    }
    sub.style.left = `${x - (fixed ? 0 : br.left + box.clientLeft)}px`;
    sub.style.top = `${y - (fixed ? 0 : br.top + box.clientTop)}px`;
  }
  // Строка с подменю — как была у ctxSub: «✓ значок Имя  значение ›», подменю — .eo-pf-sub внутри меню.
  // opt (D.menu.sub): once — собрать подменю сразу и один раз, onOpen(o) — перед каждым открытием (зона закрывает
  // свои списки, например m.eoSub шрифтов); space: false — без места под галочку (fill: на уровне нет галочек).
  function subRow(box, it, ctx, opt = {}) {
    const v = it.value != null ? val(it.value) : null;
    const row = D.el('button', {
      type: 'button', class: 'eo-ctx-item eo-pf-row eo-sub-row', 'data-eo-sub': it.id ?? null, role: 'menuitem',
      'aria-haspopup': 'true', 'aria-expanded': 'false', title: it.tip || null, disabled: !!it.disabled, 'aria-disabled': it.disabled ? 'true' : null,
    }, opt.space === false ? null : svg(MARK, 16, 'eo-ctx-mark'), iconOf(it.icon, null, ctx.blank), D.el('span', null, it.label ?? ''), v != null ? D.el('span', { class: 'eo-ctx-val' }, v) : null,
    svg(GO, 14, 'eo-ctx-go'));
    const sub = D.el('div', { class: 'eo-pf-sub', role: 'menu', 'aria-label': typeof it.label === 'string' ? it.label : null, hidden: true });
    box.append(row, sub);
    let built = false; // собрано на это открытие (или на сверку стороны в этом же нажатии)
    const build = () => {
      if (built) return;
      built = true;
      sub.eoSubs = []; sub.replaceChildren();
      if (it.head != null) sub.append(D.el('div', { class: 'eo-ctx-head eo-folder-head', title: it.headTip || null }, iconOf(it.icon, 13, ctx.blank), it.head));
      fill(sub, it.sub, ctx);
      try { it.build?.(sub); } catch (err) { reportError(err); } // свои строки зоны (как build у ctxSub) — после пунктов, до посадки; упал — подменю из пунктов
    };
    const place = () => {
      if (sub.hidden) return;
      placeSub(box, row, sub);
      if (sub.eoPlaceSub) sub.eoPlaceSub(); else for (const x of sub.eoSubs || []) x.place(); // свой посадчик (зоны, список шрифтов) — он и ставит вложенные
    };
    // Сторона подменю, пока оно закрыто: собрать и поставить невидимым — стрелка «внутрь» зависит от неё.
    const side = () => {
      if (sub.hidden) {
        build();
        if (!opt.once) queueMicrotask(() => { if (sub.hidden) built = false; }); // не открыли этим нажатием — следующее соберёт свежее
        sub.style.visibility = 'hidden';
        sub.hidden = false;
        place();
        sub.hidden = true;
        sub.style.visibility = '';
      }
      return sub.classList.contains('eo-pf-sub-right') ? 'right' : 'left';
    };
    const isOpen = () => !sub.hidden;
    const close = () => {
      if (sub.hidden) return;
      for (const x of sub.eoSubs || []) x.close();
      sub.eoSub?.close?.(); // список шрифтов внутри подменю (как ctxSub)
      sub.hidden = true;
      if (!opt.once) built = false;
      row.setAttribute('aria-expanded', 'false');
      row.classList.remove('eo-open');
      if (sub.contains(document.activeElement)) row.focus({ preventScroll: true });
    };
    const open = (focus) => {
      if (row.disabled) return;
      try { opt.onOpen?.(o); } catch (err) { reportError(err); }
      for (const x of box.eoSubs) if (x.sub !== sub) x.close();
      if (sub.hidden) {
        build();
        sub.hidden = false;
        row.setAttribute('aria-expanded', 'true');
        row.classList.add('eo-open');
        place();
        D.popIn(sub, 'sub', side() === 'left' ? 1 : -1);
      }
      if (focus) firstOf(sub)?.focus({ preventScroll: !sub.hasAttribute('data-eo-scroll') });
    };
    row.addEventListener('mouseenter', () => open(false));
    row.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (isOpen() && e.detail) close(); else open(!e.detail); });
    // наведение на другой пункт уровня закрывает его подменю; один слушатель на уровень, а не на строку: уровень
    // .eo-pf-sub пересобирается на каждое открытие, слушатели строк копились бы на нём. Так же фокус с клавиатуры на
    // другой пункт (↓ после наведения на строку с подменю): подменю не висит у строки без подсветки
    if (!box.eoHover) {
      box.eoHover = true;
      const other = (e) => {
        const x = e.target.closest?.('.eo-ctx-item');
        if (x) for (const s of box.eoSubs || []) if (x !== s.row && !s.sub.contains(x)) s.close();
      };
      box.addEventListener('mouseover', other);
      box.addEventListener('focusin', other);
    }
    const o = { open, close, isOpen, place, side, row, sub };
    sub.eoRec = o;
    (box.eoSubs ||= []).push(o);
    if (opt.once) build(); // сразу: вызывающий дописывает свои строки в готовое подменю
    return o;
  }
  // Строка подменю на любом узле (меню зон, бывший ctxSub): пункты — как у D.menu.open; выбор закрывает
  // close(why) или, без него, наше меню вокруг (eoClose, иначе remove). Пустой значок — место 16 px.
  function subMenu(box, it, { close, once, onOpen } = {}) {
    if (!(box instanceof Element) || !it) throw new TypeError('D.menu.sub(box, { id, label, sub | build }, { close, once, onOpen })');
    const ctx = { blank: true, close: (why) => {
      if (close) { close(why); return; }
      const m = box.closest('.eo-ctx');
      if (m?.eoClose) m.eoClose(why); else m?.remove();
    } };
    return subRow(box, it, ctx, { once, onOpen });
  }
  // Строка подменю меню, собранного зоной руками (шапка, надпись лимитов, расширения; до Р4.1 — ctxSub): подменю
  // собрано сразу (once — зона дописывает строки в готовое o.sub), выбор закрывает D.menu.shut (фокус не возвращается),
  // перед открытием — закрыть список шрифтов box.eoSub. Esc E8 (feat/viewer-2.js) и перестановка меню идут через хуки
  // старого меню box.eoEsc и box.eoPlaceSub — вглубь, по подменю; хуки ставятся один раз на узел.
  function subOld(box, it) {
    const o = subMenu(box, it, { once: true, close: () => shutAny(), onOpen: () => box.eoSub?.close?.() });
    if (!box.eoSubsHooked) {
      box.eoSubsHooked = true;
      const esc0 = box.eoEsc;
      box.eoEsc = () => { const s = box.eoSubs.find((x) => x.isOpen()); if (s) { if (!s.sub.eoEsc?.()) s.close(); return true; } return esc0?.() || false; };
      const place0 = box.eoPlaceSub;
      box.eoPlaceSub = () => { place0?.(); for (const x of box.eoSubs) x.place?.(); };
    }
    return o;
  }

  // подменю у края родного: у старого меню (D.menu.join) — его m.eoPlaceSub (ctxSub и список шрифтов), как у joinPlace
  const placeSubs = (m, st) => { if (st.ext && m.eoPlaceSub) m.eoPlaceSub(); else for (const x of m.eoSubs || []) x.place?.(); };
  // поля и края по ширине, если min-width меряет только содержимое (content-box)
  const edges = (el) => {
    const cs = getComputedStyle(el);
    return cs.boxSizing === 'border-box' ? 0 : ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((a, k) => a + (parseFloat(cs[k]) || 0), 0);
  };
  // Посадка m под меню claude.ai (native) или первой строкой внутри (inside); st — прежние стили родного для отката
  // (nativeW, nativePad) и его исходный отступ (pad0). false — родное без ширины (ещё не встало).
  function joinTo(m, native, inside, st) {
    const nr = native.getBoundingClientRect();
    if (!nr.width) return false;
    const w = Math.max(nr.width, m.offsetWidth);
    // min-width — по рамке: у content-box поля и края прибавились бы к ширине, и два меню каждый кадр раздвигали бы
    // друг друга на их сумму (полигон klavishi, п. 12: 240 → 719 px за 0,3 с)
    if (nr.width < w - 0.5) { st.nativeW ??= native.style.minWidth; native.style.minWidth = `${w - edges(native)}px`; }
    // внутри родного ширина — его внутренняя (ниже); min-width по рамке и тут каждый кадр спорил бы с ней
    if (!inside && Math.abs(m.offsetWidth - w) > 0.5) m.style.minWidth = `${w - edges(m)}px`;
    const h = m.offsetHeight;
    const sep = m.querySelector(':scope > .eo-look-sep'); // разделитель edge — со стороны меню claude.ai
    if (inside) {
      // наш блок — в отступе сверху родного меню, строки — по краю его пунктов, ширина — его внутренняя
      const cs = getComputedStyle(native);
      st.nativePad ??= native.style.paddingTop;
      st.pad0 ??= native.eoPad ?? (parseFloat(cs.paddingTop) || 0); // eoPad — исходный отступ, если старое меню header-2 (joinPlace) уже раздвинуло это меню
      const bl = parseFloat(cs.borderLeftWidth) || 0;
      const pad = `${Math.round(st.pad0 + h)}px`;
      if (native.style.paddingTop !== pad) native.style.paddingTop = pad;
      if (sep && m.lastElementChild !== sep) m.append(sep);
      if (native.getAttribute('data-eo-joined') !== 'top') native.setAttribute('data-eo-joined', 'top');
      m.style.left = `${Math.round(nr.left + bl)}px`;
      m.style.top = `${Math.round(nr.top + (parseFloat(cs.borderTopWidth) || 0) + st.pad0)}px`;
      const it = [...native.querySelectorAll(SEL.menuItemAny)].find((x) => x.getClientRects().length);
      const inset = it ? `${Math.max(0, Math.round(it.getBoundingClientRect().left - nr.left - bl))}px` : '';
      if (inset && m.style.paddingLeft !== inset) { m.style.paddingLeft = inset; m.style.paddingRight = inset; }
      const iw = native.clientWidth;
      if (Math.abs(m.offsetWidth - iw) > 0.5) { m.style.minWidth = `${iw}px`; m.style.width = `${iw}px`; }
      placeSubs(m, st);
      return true;
    }
    const below = nr.bottom - 1 + h <= innerHeight - EDGE;
    m.classList.toggle('eo-ctx-joined-up', !below);
    if (sep && (below ? m.firstElementChild !== sep : m.lastElementChild !== sep)) { if (below) m.prepend(sep); else m.append(sep); }
    if (native.getAttribute('data-eo-joined') !== (below ? '' : 'up')) native.setAttribute('data-eo-joined', below ? '' : 'up');
    const left = `${Math.round(nr.left)}px`;
    const top = `${Math.round(below ? nr.bottom - 1 : Math.max(EDGE, nr.top - h + 1))}px`;
    if (m.style.left !== left) m.style.left = left;
    if (m.style.top !== top) m.style.top = top;
    placeSubs(m, st);
    return true;
  }
  function openMenu(o = {}) {
    const { id = 'menu', at, anchor = null, head, items, place = 'below', onClose, label, cls, build, checkSpace, focus = true } = o;
    if (!at && !anchor) throw new TypeError('D.menu.open({ at | anchor, items })');
    // нажатие на якорь закрыло меню — тот же вид ответа, что у открытого (п. 3.1): .el и .close() не падают
    const toggled = { el: null, close() {}, toggled: true };
    if (cur && anchor && cur.id === id && cur.anchor === anchor) { cur.close('toggle'); return toggled; } // Enter или пробел по якорю
    if (shutBlocks(anchor, id)) return toggled;
    // у точки без якоря фокус после Esc и выбора — туда, где был до меню (плитка, поле); до закрытия прежнего меню.
    // r21-hvosty2: и с якорем, который фокус не берёт (колонка чата у «Шрифт ленты ›», «Масштаб ›» из меню сообщения).
    // При замене меню из его пункта сам пункт исчезнет. Сохраняем исходную кнопку.
    const prev = cur?.el.contains(document.activeElement) ? cur.prev : document.activeElement;
    cur?.close('other');
    for (const x of document.querySelectorAll('.eo-ctx')) x.remove(); // старые меню (hvMenuAt, сборки зон)
    const native = !at && (place === 'under-native' || place === 'in-native') ? anchor : null;
    const inside = !!native && place === 'in-native'; // первой строкой внутри родного меню (как joinPlace с eoTop)
    const m = D.el('div', { class: cls ? `eo-ctx ${cls}` : 'eo-ctx', role: 'menu', 'aria-label': label || (typeof head === 'string' ? head : null) });
    const ac = new AbortController();
    let done = false, raf = 0, offOv = null;
    const js = {}; // посадка у меню claude.ai: прежние стили родного (joinTo)
    const rec = { id, anchor, prev, el: m, close: null, checkSpace: !!checkSpace };
    const close = (why = 'api') => {
      if (done) return;
      done = true;
      const had = m.contains(document.activeElement);
      ac.abort();
      cancelAnimationFrame(raf);
      offOv?.();
      if (cur === rec) cur = null;
      if (native) {
        native.removeAttribute('data-eo-joined');
        if (js.nativeW != null) native.style.minWidth = js.nativeW;
        if (js.nativePad != null) native.style.paddingTop = js.nativePad;
      }
      Element.prototype.remove.call(m);
      const back = had && !native && (why === 'esc' || why === 'pick');
      if (back && anchor?.isConnected) anchor.focus({ preventScroll: true });
      const p = m.eoPrev || prev; // зона увела фокус и записала, куда вернуть (feat/ext.js: «Вид: Список» заметок)
      if (back && p && p !== document.body && p.isConnected
        && (!document.activeElement || document.activeElement === document.body)) p.focus({ preventScroll: true });
      try { onClose?.(why); } catch (err) { reportError(err); }
    };
    rec.close = close;
    const closeWhy = (why) => close(typeof why === 'string' ? why : 'api'); // не строка (событие из onclick) — 'api'
    // старые закрывалки (D.menu.shut и др.) убирают .eo-ctx через remove; родное ушло — причина 'native', кто бы ни
    // успел первым: chevLookMenu (feat/header-2.js) или наш кадр; прокрутка и потеря фокуса окна — по текущему событию
    // (старые слушатели feat/viewer-2.js получают их раньше наших)
    m.remove = () => {
      if (native && (!native.isConnected || !native.checkVisibility())) { close('native'); return; }
      const ev = globalThis.event;
      close(ev?.type === 'scroll' ? 'scroll' : ev?.type === 'blur' && ev.target === window ? 'blur' : 'removed');
    };
    // имена старых меню — для закрывалок feat/viewer-2.js и стрелок kit/menu-keys.js
    m.eoAnchor = anchor;
    m.eoToggle = native ? null : anchor;
    m.eoEsc = () => { const s = deepest(m); if (!s) return false; s.close(); s.row.focus({ preventScroll: true }); return true; };
    m.eoClose = closeWhy; // закрыть с причиной из старого кода (hvMenuItem: 'pick' — фокус как у штатного выбора)
    if (native) { m.eoNative = native; m.classList.add('eo-ctx-joined'); }
    if (inside) { m.eoTop = true; m.classList.add('eo-ctx-joined-top'); }
    if (head != null) m.append(D.el('div', { class: 'eo-ctx-head' }, head));
    fill(m, items, rec);
    try { build?.(m); } catch (err) { reportError(err); } // построитель зоны (hvMenuAt) — до вставки, посадки и фокуса; упал — меню из пунктов
    document.body.append(m);

    const join = () => joinTo(m, native, inside, js);
    const mr = native ? m.getBoundingClientRect() : menuRect(m);
    let sideDir = 0;
    if (at) {
      m.style.left = `${Math.round(Math.max(EDGE, Math.min(at.x, innerWidth - mr.width - EDGE)))}px`;
      let y = at.y + mr.height > innerHeight - EDGE ? Math.min(at.y, innerHeight - EDGE) - mr.height : at.y; // у нижнего края — над точкой
      if (anchor && y !== at.y) { // над точкой меню закрыло бы якорь (строку, плитку) — встаёт над якорем, если там место
        const ar = anchor.getBoundingClientRect();
        if (ar.top <= at.y && at.y <= ar.bottom && ar.top - GAP - mr.height >= EDGE) y = ar.top - GAP - mr.height;
      }
      m.style.top = `${Math.round(Math.max(EDGE, y))}px`;
    } else if (native) join();
    else {
      const r = anchor.getBoundingClientRect();
      if (place === 'side') {
        // r25-shrift: якорь — пункт меню (наш «Шрифт ›» в меню claude.ai) — встаём вплотную к краю этого меню, как
        // подменю (subRow), а не к краю строки: поля меню не закрываем
        const b = anchor.closest(SEL.nativeMenu)?.getBoundingClientRect() || r;
        const right = b.right + GAP;
        sideDir = right + mr.width > innerWidth - EDGE ? 1 : -1; // popIn 'sub': 1 — слева от меню, −1 — справа
        m.style.left = `${Math.round(Math.max(EDGE, sideDir > 0 ? b.left - mr.width - GAP : right))}px`;
        m.style.top = `${Math.round(Math.max(EDGE, Math.min(r.top - SUB_UP, innerHeight - mr.height - EDGE)))}px`;
      } else {
        m.style.left = `${Math.round(Math.max(EDGE, Math.min(r.left, innerWidth - mr.width - EDGE)))}px`;
        m.style.top = `${Math.round(r.bottom + GAP + mr.height > innerHeight - EDGE ? Math.max(EDGE, r.top - mr.height - GAP) : r.bottom + GAP)}px`;
      }
    }
    if (sideDir) D.popIn(m, 'sub', sideDir); else D.popIn(m); // сбоку — выезжает от якоря, как подменю (r25-shrift)
    // под меню claude.ai фокус — его; focus: false — тоже его (подменю у пункта меню claude.ai, открытое мышью: фокус
    // из его пункта наружу закрывает его меню, замер r7-chev, kit/menu-inject.js)
    if (!native && focus) firstOf(m)?.focus({ preventScroll: true });

    const so = { signal: ac.signal };
    // (находка терминала): одна подсветка на меню и подменю. Мышь не забирает фокус у стрелок и Enter.
    const menuInput = (kind) => { if (m.dataset.eoMenuInput !== kind) m.dataset.eoMenuInput = kind; };
    const point = (e) => {
      if (e.type === 'mousemove' && !e.movementX && !e.movementY) return;
      const row = e.target.closest?.('.eo-ctx-item');
      menuInput(row && !row.disabled && row.getAttribute('aria-disabled') !== 'true' ? 'mouse' : 'keys');
    };
    menuInput('keys');
    m.addEventListener('mousemove', point);
    m.addEventListener('pointerdown', point);
    m.addEventListener('mouseleave', () => menuInput('keys'));
    // остановка расширения — с открытием, не при загрузке: без меню журнал шпиона без разницы с main
    signal.addEventListener('abort', () => close('stop'), so);
    D.early('pointerdown', (e) => {
      if (!m.isConnected) { close('removed'); return; }
      const t = e.target;
      if (m.contains(t) || native?.contains(t)) return;
      if (native && t.closest?.(SEL.nativeMenu)) return; // подменю claude.ai и «Ещё ›» у родного: закроется вместе с ним
      if (m.eoToggle && m.eoToggle !== anchor && m.eoToggle.contains(t)) return; // кнопка зоны (окно модуля) закроет сама
      if (anchor?.contains(t) && place === 'side') return; // строка подменю сбоку: нажатие по ней меню держит (как «Ещё ›»)
      if (anchor?.contains(t) && !native && e.button === 0 && !e.ctrlKey) { shutSet(anchor, id); close('toggle'); return; }
      close('outside');
    }, 3000, so);
    D.early('keydown', (e) => {
      menuInput('keys');
      if (!KEYS.has(e.key) || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || !m.isConnected) return;
      const a = document.activeElement;
      const inside = m.contains(a);
      if (inside ? isField(a) : native || !(a == null || a === document.body || a === document.documentElement || a === anchor)) return;
      const box = inside ? a.closest('.eo-ctx, .eo-pf-sub') : m;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const s = inside && (box.eoSubs || []).find((x) => x.row === a);
        const inKey = (x) => (x.side() === 'right' ? 'ArrowRight' : 'ArrowLeft');
        if (s && !a.disabled && e.key === inKey(s)) s.open(true);
        else if (box.eoRec && e.key !== inKey(box.eoRec)) box.eoRec.close(); // назад к строке подменю
        else return;
        stop(e);
        return;
      }
      // строка-обёртка (div с полем: «Свой текст» надписи) — её кнопки; само поле стрелки обходят, как было у X.menu
      const list = own(box).flatMap((x) => (x.tagName === 'BUTTON' || x.hasAttribute('tabindex') ? [x] : [...x.getElementsByTagName('button')].filter((y) => !y.disabled)));
      if (!list.length) return;
      let i = list.indexOf(a);
      if (e.key === 'Home') i = 0;
      else if (e.key === 'End') i = list.length - 1;
      else if (e.key === 'ArrowDown') i = (i + 1) % list.length;
      else i = i < 0 ? list.length - 1 : (i - 1 + list.length) % list.length;
      list[i].focus({ preventScroll: !box.hasAttribute('data-eo-scroll') });
      stop(e);
    }, 3000, so);
    // Прокрутка закрывает меню, только если двигает его якорь (лента сама подкручивается при ответе); внутри меню — нет.
    addEventListener('scroll', (e) => {
      if (m.eoScrollHold?.(e)) return; // прокрутка дошла до ожидаемого своей перестройкой зоны, не человек (размер плиток, feat/viewer-8.js)
      const t = e.target, a = m.eoAnchor; // якорь прокрутки — m.eoAnchor: зона может сменить его (null — любая прокрутка, feat/html-2.js)
      if (t !== document && (m.contains(t) || (a && !t.contains?.(a)))) return;
      close('scroll');
    }, { capture: true, passive: true, signal: ac.signal });
    addEventListener('blur', () => close('blur'), so);
    offOv = D.overlay.add({
      id: 'menu', prio: 3000, el: () => m, isOpen: () => m.isConnected,
      close: (why) => { if (why === 'esc' && m.eoEsc()) return; close(why); },
    });
    if (!native) addEventListener('resize', () => { menuRect(m); placeSubs(m, js); }, so);
    else {
      const follow = () => {
        if (done) return;
        if (!native.isConnected || !native.checkVisibility()) { close('native'); return; }
        join();
        raf = requestAnimationFrame(follow);
      };
      raf = requestAnimationFrame(follow);
    }
    cur = rec;
    return { el: m, close: closeWhy };
  }
  // why — причина для onClose и фокуса ('pick' — как выбор пункта); без неё 'api'
  function closeMenu(id, why) { if (cur && (id == null || cur.id === id)) cur.close(typeof why === 'string' ? why : 'api'); }
  // Посадка меню зоны (бывший joinPlace) под меню claude.ai или внутрь (inside, как eoTop): то же, что у place
  // 'under-native' и 'in-native'; без отката стилей родного на закрытии — как было у joinPlace. Исходный отступ родного —
  // native.eoPad (его же читает 'in-native'). Зовут каждый кадр, пока меню открыто; false — родное ещё без ширины.
  function joinMenu(m, native = m?.eoNative, { inside = !!m?.eoTop } = {}) {
    if (!(m instanceof Element) || !native?.isConnected) return false;
    if (m.eoJoinSt?.native !== native) m.eoJoinSt = { ext: true, native }; // другое родное меню — заново
    const st = m.eoJoinSt;
    const ok = joinTo(m, native, inside, st);
    if (st.pad0 != null) native.eoPad ??= st.pad0;
    return ok;
  }
  /* Значки строкой для меню, собранных зонами руками (innerHTML): viewBox 20, штрих 1.5 — набор правой кнопки по
     картинке и файлу. Движку — узлом: D.icon или D.hv.hvIcon. */
  const svg20 = (d) => `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const SVG = {
    open: svg20('<path d="M3 10s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5z M8 10a2 2 0 1 0 4 0a2 2 0 1 0-4 0z"/>'),
    copy: svg20('<path d="M8.5 7h6a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-6A1.5 1.5 0 0 1 7 14.5v-6A1.5 1.5 0 0 1 8.5 7z M13 7V5.5A1.5 1.5 0 0 0 11.5 4h-6A1.5 1.5 0 0 0 4 5.5v6A1.5 1.5 0 0 0 5.5 13H7"/>'),
    share: svg20('<path d="M10 3v9M7 6l3-3 3 3M6 9H5a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1h-1"/>'),
    save: svg20('<path d="M10 3v10M6.5 9.5 10 13l3.5-3.5M4 15.5V16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-.5"/>'),
    del: svg20('<path d="M4 6h12M8 6V4.5h4V6M6 6l.7 10h6.6L14 6"/>'),
    num: svg20('<path d="M8.5 3.5 7 16.5M13 3.5l-1.5 13M4.5 7.5h12M3.5 12.5h12"/>'),
  };
  /* Закрыть открытое наше меню — движка или собранное зоной (.eo-ctx): у меню движка remove подменён на его close
     (уборка, D.overlay, onClose; причина 'removed'). D.menu.close закрывает только меню движка. Камень: закрывает первое .eo-ctx — одно меню на экране держат движок и зоны. */
  function shutAny() { document.querySelector('.eo-ctx')?.remove(); }
  // D.menu.context и D.menu.inject дописывают kit/menu-context.js и kit/menu-inject.js (ниже по манифесту): не целиком.
  Object.assign((D.menu ??= {}), { open: openMenu, close: closeMenu, sub: subMenu, subRow: subOld, rect: menuRect, placeSub, join: joinMenu, shut: shutAny, svg: svg20, SVG });
})();
