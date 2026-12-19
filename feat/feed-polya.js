// feat/feed-polya.js — пустые поля ленты слева и справа от текста: правая кнопка — наше меню («Отступы ›», «Вниз по щелчку»), щелчок — лента к последнему ответу.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/70-feed.css.
// Опоры: D.KEYS, D.SEL, D.early, D.el, D.html, D.on, D.onStart, D.signal, D.step, D.t,
//   feat/uizoom-2.js (D.uizoom.uzMidL, D.uizoom.uzMidR, D.uizoom.fieldGap +4),
//   feat/feed-2.js (D.feed.wavesOn, D.feed.waveAt, D.feed.waveRawAt), core/store.js (D.store.get, D.store.set),
//   feat/html.js (D.hv.HV_ICONS, D.hv.hvIcon), feat/bookmarks-3.js (D.bm.bmBusy, D.bm.bmLayerEl),
//   feat/bookmarks.js (D.bm.bmFeed, D.bm.bmStrip), kit/toast.js (D.ui.toast), feat/bookmarks-5.js (D.bm.bmBottom),
//   kit/menu-context.js (D.menu.context).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// Пишет в чужое: D.hv.HV_ICONS.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - r26-polya
//   - поле — от края ленты до текста (D.uizoom.uzMidL / uzMidR, их же меряет колонка луп), по высоте — вся колонка ленты
//     (D.bm.bmStrip): от верха колонки (шапка claude.ai не режет — в её полях наша колонка луп) до низа, рядом с полем
//     ввода тоже; сплошную карточку внизу поперёк полосы (рамка поля шире текста, «не в сети», разрешение, наша панель над
//     полем) полоса обходит вырезом (cutSet) — над карточкой не обрывается и поверх неё не рисуется; карточка — не поле.
//     Было — видимая лента (D.bm.bmBox без шапки и поля ввода, 15.12): полосы обрывались над полем и под шапкой —
//     Щелчки поля ввода и его кнопок
//     полоса не берёт: поле (.epitaxy-prompt) отсекает D.bm.bmFeed, кнопки — polyaBusy, у края текста — зазор fieldGap.
//     Правее полосы прокрутки — не поле. Пусто — только там, где под мышью обёртка
//     во всю колонку (лента, строка, её колонка с полями): узел целиком в поле (чужой значок), ссылка, кнопка, картинка,
//     колонка сообщения (ряд картинок шире текста заходит в поле справа) — не пусто. Наши колонки (лупы, «Файлы чата»,
//     закладки), окна и меню отсекает D.bm.bmFeed — то же условие, что у закладки правой кнопкой.
//   - меню — свои пункты, меню Chrome тут нет (место берёт маршрутизатор правой кнопки, kit/menu-context.js); «Отступы ›» —
//     та же вылетка, что в «Оформлении» (D.uizoom.padRows, feat/uizoom-2.js), «Масштаб ›» — как в меню ленты
//     (feat/bookmarks-2.js), «Добавить закладку» сверху ставит сама зона закладок (bmCtxItem), если рядом строка.
//   - «Вниз по щелчку» по умолчанию включён; прежнее «вниз» нажатием в полосу закладок
//     (BM_TAP_DOWN, feat/bookmarks-5.js) выключено словом 12.12 00:37 («телепортация… пока отключи») — оно било без
//     спроса; здесь — переключатель в меню поля, выключенный молчит (ни указателя, ни подсветки).
//   - щелчок — по отпусканию на месте (сдвиг до 5 px): протяжка выделения, начатая в поле, ленту не уводит. Нажатие,
//     закрывающее открытое меню (наше или claude.ai) или снимающее выделение текста, — тоже не уводит: меню смотрим в
//     D.early раньше движка меню (3000), он закрывает его нажатием мимо.
//   - над полем — указатель сразу, подложка поля — после задержки наведения (--eo-hover-delay) и плавно, как у полосы
//     закладок (.eo-bmz): «появление — с задержкой» (docs/STANDART.md, п. 9). Подложка мышь не ловит.
// Камни:
//   - D.uizoom.uzMidL / uzMidR меряются по строкам ленты при смене раскладки (feat/uizoom-2.js uzMid) — до первого замера
//     null: поля нет.
//   - линия со временем (feat/feed-3.js) идёт поперёк ленты и в поле: на ней правая кнопка — её меню, не наше.
// Проверка: стенд, полигон «Счёт от 1 до 200» — правая кнопка слева и справа от текста (меню, вылетка двигает поля),
//   щелчок (scrollTop внизу), выключенный — ничего; протяжка из поля выделяет текст; лупы и плитки — своё.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  const TAP_KEY = 'darhanio.feed.tap';
  D.KEYS.add('lenta', { [TAP_KEY]: { where: 'local' } }); // нет — включено, '0' — выключено
  const tapOn = () => D.store.get(TAP_KEY) !== '0';
  // Не пусто: ссылки, кнопки, поля, медиа, колонка сообщения (ряд картинок шире текста), меню и окна claude.ai.
  D.SEL.add('lenta', { polyaBusy: 'a, button, input, textarea, select, label, img, video, canvas, iframe, [role="button"], [role="link"], [role="menu"], [role="dialog"], [contenteditable]:not([contenteditable="false"]), [class~="group/message-row"]', polyaMenu: '[role="menu"]', polyaNotes: '.eo-xw[data-eo-ext="notes"], .eo-wdock[data-eo-wdock="notes"]' });
  Object.assign(D.hv.HV_ICONS, { feedEnd: ['m7 6 5 5 5-5', 'm7 13 5 5 5-5'] }); // «Вниз по щелчку» — две галки вниз

  /* Конвейер: серые стрелки в подложке поля едут вниз. Вид и ход — с листа docs/konveyer/«Конвейер — выбор
     анимации» (варианты 2, 1, 4, 3 его порядком): шаг узора, период, пауза до хода (после задержки наведения), яркость,
     затухание сверху и снизу, фигура (вьюбокс −19 −16 38 32; точки — нулевые штрихи с круглым концом, r 1.55). */
  const KONV_KEY = 'darhanio.feed.konv';
  D.KEYS.add('lenta', { [KONV_KEY]: { where: 'local' } }); // нет — первая (без стрелок)
  const KONV = [
    { id: 'none', ru: 'Без стрелок', en: 'No arrows', sw: 1.5, d: 'M-8 0H8' },
    { id: 'thin', ru: 'Тонкие стрелки', en: 'Thin arrows', step: 72, period: 2, wait: 0.25, lit: 0.43, top: 0, bottom: 24, sw: 1.5, d: 'M0 -12V11M-7 4 0 11 7 4' },
    { id: 'chev', ru: 'Шевроны', en: 'Chevrons', step: 48, period: 2, wait: 0.4, lit: 0.38, top: 16, bottom: 16, sw: 1.7, d: 'M-10 -4 0 4 10 -4' },
    { id: 'double', ru: 'Двойной шеврон', en: 'Double chevron', step: 64, period: 1.33333, wait: 0.2, lit: 0.34, top: 0, bottom: 0, sw: 1.65, d: 'M-9 -8 0 -1 9 -8M-9 1 0 8 9 1' },
    { id: 'dots', ru: 'Из точек', en: 'Dots', step: 40, period: 2.5, wait: 0.65, lit: 0.46, top: 28, bottom: 0, sw: 3.1, d: 'M-12 -5h0M-8 -2h0M-4 1h0M0 4h0M4 1h0M8 -2h0M12 -5h0' },
  ];
  // ключ — одно чтение (ревью Astra: find читал localStorage на каждый вариант); в наведении вид берём раз при входе (kv)
  const konv = () => { const v = D.store.get(KONV_KEY); return KONV.find((k) => k.id === v) || KONV[0]; };
  let kv = KONV[0];
  const calm = matchMedia('(prefers-reduced-motion: reduce)'); // «уменьшить движение»: стрелки стоят, яркость не ходит за мышью
  const konvPath = (k, w = 1) => D.el('path', { d: k.d, fill: 'none', stroke: 'currentColor', 'stroke-width': k.sw * w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  // значок пункта меню — та же фигура, толщина ×1.3 — как у соседних значков (1.8 на 24)
  const konvIcon = (k) => D.el('svg', { viewBox: '-13 -13 26 26', width: 16, height: 16, 'aria-hidden': 'true' }, konvPath(k, 1.3));
  // Окно (маска затухания) и полоса с узором выше поля на 3 шага: за период — ровно шаг вниз (лист: .window, .belt).
  function konvPut(el, side, k) {
    if (el.dataset.eoKonv === k.id) return;
    el.dataset.eoKonv = k.id;
    if (k.id === 'none') { el.replaceChildren(); return; }
    for (const [n, v] of Object.entries({ step: `${k.step}px`, period: `${k.period}s`, wait: `${k.wait}s`, lit: k.lit, top: `${k.top}%`, bottom: `${k.bottom}%` })) el.style.setProperty(`--eo-konv-${n}`, v);
    const pat = document.createElementNS('http://www.w3.org/2000/svg', 'pattern'); // pattern нет в D.el
    for (const [n, v] of Object.entries({ id: `eo-konv-${side}`, width: 48, height: k.step, patternUnits: 'userSpaceOnUse' })) pat.setAttribute(n, v);
    pat.append(D.el('g', { transform: `translate(24 ${k.step / 2})` }, konvPath(k)));
    // ход — transform у полосы высотой в шаг (проценты без var() — анимация на композиторе), сдвиг остановки — translate
    const b = D.el('span', { class: 'eo-konv-belt', 'data-step': k.step }, D.el('svg', { class: 'eo-konv-pat' },
      D.el('defs', {}, pat), D.el('rect', { width: '100%', height: '100%', fill: `url(#eo-konv-${side})` })));
    // разгон кончился — бесконечный ход своим правилом без задержки (css/70-feed.css: так он на композиторе)
    b.addEventListener('animationend', (e) => { if (e.animationName === 'eo-konv-start' && el.classList.contains('eo-on')) b.classList.add('eo-run'); }, { signal });
    el.replaceChildren(D.el('span', { class: 'eo-konv' }, b));
  }
  const beltY = (b) => { const cs = getComputedStyle(b); return (new DOMMatrixReadOnly(cs.transform).m42 + (parseFloat(cs.translate.split(' ')[1]) || 0)) % +b.dataset.step; };
  /* Наши колонки в поле (ревью Astra и Claude к: стрелки шли сквозь лупы и «Копировать» слева — у колонки прозрачный
     фон): окно стрелок начинается под колонкой. Рамки — лупы .eo-uz (feat/uizoom.js) и занятое закладками D.bm.bmBusy()
     (плитки с любой стороны, столбик кнопок полного просмотра; feat/bookmarks-3.js) — замер раз при входе на оба поля
     (ревью Astra v2: «Закладки слева» и кнопки справа), отступ стороны — по пересекающим её рамкам; подложка и щелчок — всё поле. */
  const busyRects = () => [...[...document.querySelectorAll('.eo-uz')].map((c) => c.getBoundingClientRect()), ...(D.bm.bmBusy?.() || [])];
  function konvSkip(el, f, rs) {
    let skip = 0;
    for (const r of rs) if (r.width && r.height && r.left < f.r && r.right > f.l && r.top < f.b) skip = Math.max(skip, Math.min(f.b, r.bottom) - f.t);
    const v = `${Math.max(0, Math.round(skip))}px`;
    if (el.style.getPropertyValue('--eo-konv-skip') !== v) el.style.setProperty('--eo-konv-skip', v);
  }
  /* (ревью Astra): ось закладок справа — середина полосы поля, стрелки идут по ней же и шли сквозь значки у сообщений
     (у .eo-bm прозрачный фон): под значками на строках, «Добавить закладку» (.eo-bmh) и приглашениями (.eo-bmz-add) — все в
     слое .eo-bm-ui (D.bm.bmLayerEl) — окна в маске стрелок (--eo-konv-holes, css/70-feed.css), с запасом 3 px. Только справа
     (значки всегда там). Круг 3 (ревью Astra 1, 2, 4, 5; Claude 3): считаем раз — при входе в поле и по наблюдателю слоя
     значков (сдвиг на прокрутке в bmPlace, показ и скрытие .eo-bmh и приглашений под неподвижной мышью), не на каждый кадр
     мыши. Наблюдатель срабатывает микрозадачей сразу после расстановки в том же кадре — без отставания на кадр, как было
     у своего слушателя прокрутки (стоял раньше слушателя bookmarks-3 и читал прежние места). Рамка поля — числа (holesG),
     не узел ленты: ушла мышь или сменился чат — обнуляем. Заодно — отступ окна под плитками (--eo-konv-skip): значок мог
     уйти в верхнюю плитку. */
  let holesG = null, holesL = null; // { l, r, t, b } — правое поле со стрелками и левое, px окна
  /* Круг 4 (ревью Astra 2): при «Закладках слева» значок у строки ушёл за верх — плитка встаёт слева под лупами; отступ
     окна под плитками — обеим сторонам по одному замеру, окна под значками — только справа. Ревью Astra 3: приглашение
     после скрытия ещё 0,5 с гаснет (css/59-bookmarks.css, display allow-discrete) — окно держим, пока у него есть рамка,
     и пересчитываем по концу или отмене перехода. */
  function holesUpd() {
    if (!holesG || !hl.right?.classList.contains('eo-on')) return;
    const rs = busyRects();
    if (holesL && hl.left?.classList.contains('eo-on')) konvSkip(hl.left, holesL, rs);
    konvSkip(hl.right, holesG, rs);
    konvHoles(hl.right, holesG);
  }
  const holesMo = new MutationObserver(holesUpd);
  function holesOn(g) {
    if (!holesG) {
      const ly = D.bm.bmLayerEl(), o = { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'hidden'] };
      holesMo.observe(ly, o);
      const col = document.querySelector('.eo-bmc'); // колонка плиток (feat/bookmarks-3.js bmTiles) — если уже есть
      if (col) holesMo.observe(col, o);
      for (const ev of ['transitionend', 'transitioncancel']) ly.addEventListener(ev, holesUpd, { signal }); // один и тот же — не копится
    }
    holesG = { l: g.l, r: g.r, t: g.t, b: g.b };
  }
  function holesOff() { if (!holesG) return; holesG = holesL = null; holesMo.disconnect(); }
  function konvHoles(el, g) {
    const top = g.t + (parseFloat(el.style.getPropertyValue('--eo-konv-skip')) || 0);
    const rs = [...D.bm.bmLayerEl().children].filter((b) => (!b.hidden || b.matches('.eo-bmz-add')) && b.matches('.eo-bm, .eo-bmh, .eo-bmz-add')).map((b) => b.getBoundingClientRect()) // гаснущее приглашение — рамка до конца перехода, потом display: none
      .filter((r) => r.height && r.left < g.r && r.right > g.l && r.bottom > top && r.top < g.b)
      .map((r) => [Math.round(r.top - top - 3), Math.round(r.bottom - top + 3)]).sort((a, b) => a[0] - b[0]);
    const v = rs.length ? `linear-gradient(to bottom, ${rs.map(([a, b]) => `black ${a}px, transparent ${a}px, transparent ${b}px, black ${b}px`).join(', ')})` : '';
    if (el.style.getPropertyValue('--eo-konv-holes') === v) return;
    if (v) el.style.setProperty('--eo-konv-holes', v); else el.style.removeProperty('--eo-konv-holes');
  }
  // Уход: стрелки тормозят с того же места — кривая, зеркальная разгону (скорость p от рабочей гасится за p × период/4, путь
  // p² × шаг/8), и гаснут вместе с подложкой (css/70-feed.css); торможение кончилось — анимаций нет, покой ничего не крутит.
  function konvStop(el) {
    const b = el.querySelector('.eo-konv-belt');
    if (!b) return;
    // скорость p от рабочей: идёт ход — 1, разгон — его доля
    const an = b.getAnimations(), down = an.find((a) => a.animationName === 'eo-konv-down'), ramp = an.find((a) => a.animationName === 'eo-konv-start');
    const dt = down?.effect.getTiming(), rt = ramp?.effect.getTiming(), T = dt ? dt.duration / 4 : rt ? rt.duration : 0, o = beltY(b);
    const p = dt && down.currentTime >= dt.delay ? 1 : rt ? Math.min(1, Math.max(0, (ramp.currentTime - rt.delay) / rt.duration)) : 0;
    // Снова навели во время торможения и ушли до разгона — торможение идёт дальше (без скачка скорости). Навели и остались —
    // оно тоже доходит до конца (его finished переносит конец в --eo-konv-o), разгон после паузы — с того места.
    if (!p && b.getAnimations().some((a) => !(a instanceof CSSAnimation))) return;
    for (const a of b.getAnimations()) if (!(a instanceof CSSAnimation)) a.cancel();
    b.style.setProperty('--eo-konv-o', `${o}px`);
    b.classList.remove('eo-run');
    if (!p) return; // ещё не поехали или «уменьшить движение» (анимации нет)
    // Торможение не короче угасания (ревью Claude к v2: стрелки стояли видимыми): длительность ≥ --eo-dur-konv-out, путь — p × скорость × длительность / 2
    // (та же начальная скорость; при длительности p × T это p² × шаг/8).
    const dur = Math.max(p * T, parseFloat(getComputedStyle(el).getPropertyValue('--eo-dur-konv-out')) * 1000 || 0);
    const to = o + (p * b.dataset.step * dur) / (8 * T);
    const a = b.animate([{ transform: 'none' }, { transform: `translateY(${to - o}px)` }], { duration: dur, easing: 'cubic-bezier(.33333, .66667, .66667, 1)', fill: 'forwards' });
    a.finished.then(() => { b.style.setProperty('--eo-konv-o', `${to % b.dataset.step}px`); a.cancel(); }, () => {});
  }

  // Поле под точкой: { s — лента, side, x, y — точка, l, r, t, b — рамка поля, cut — вырезы карточек, o — второе поле (l, r, t, b, cut) } или null.
  function fieldAt(x, y, t) {
    const L = D.uizoom.uzMidL, R = D.uizoom.uzMidR;
    if (L == null || R == null || !(t instanceof Element)) return null;
    const s = D.bm.bmFeed(x, y, t, true); // высоту видимой ленты не сверяем — полосу по высоте меряет bmStrip ниже
    if (!s) return null;
    // открыта панель claude.ai справа (--eo-pane-cut, feat/bookmarks-3.js) — правое поле до её края, не под ней.
    const cut = parseFloat(html.style.getPropertyValue('--eo-pane-cut')) || 0;
    const sr = s.getBoundingClientRect(), inR = sr.left + s.clientLeft + s.clientWidth - cut; // правее — полоса прокрутки
    // От края текста, px: ближе — уже текст (протяжка выделения с края строки); один с лупами и закладками, с масштабом луп.
    const GAP = D.uizoom.fieldGap();
    const side = x >= sr.left && x < L - GAP ? 'left' : x > R + GAP && x < inR ? 'right' : null;
    if (!side || t.closest(D.SEL.polyaBusy)) return null;
    // Пусто — под обёрткой, что заходит за край текста; узел целиком в поле — чужой значок.
    const tr = t.getBoundingClientRect();
    if (side === 'left' ? tr.right <= L : tr.left >= R) return null;
    /* правая подложка — до края ленты, поверх дорожки прокрутки (была на 8 px короче — щель до правой панели,
       41 px против 48 слева). Попадание мыши — по-прежнему до дорожки (inR выше). */
    // o — рамка второго поля: стрелки идут на обоих
    const lf = { l: sr.left, r: L - GAP }, rt = { l: R + GAP, r: sr.right - cut };
    const [own, oth] = side === 'left' ? [lf, rt] : [rt, lf];
    // По высоте — полоса колонки (D.bm.bmStrip): у каждого поля свои верх и низ.
    const h = D.bm.bmStrip(s, own.l, own.r);
    // карточка поперёк полосы (вырез cut: «не в сети», рамка поля шире текста) — не поле: щелчок по ней — её, ленту не уводим
    if (y < h.t || y > h.b || h.cut.some((c) => x >= c.l && x <= c.r && y >= c.t && y <= c.b)) return null;
    return { s, side, x, y, ...own, t: h.t, b: h.b, cut: h.cut, o: { ...oth, ...D.bm.bmStrip(s, oth.l, oth.r) } };
  }

  // Наведение: указатель — классом на <html> (css/70-feed.css), подложка поля — своим слоем на сторону.
  const hl = {}; // side → слой подложки
  let hov = null, offPlace = null; // поле под мышью при включённом «Вниз по щелчку»
  function layer(side) {
    if (hl[side]?.isConnected) return hl[side];
    const el = hl[side] = D.el('div', { class: 'eo-polya', 'aria-hidden': 'true', 'data-eo-side': side });
    document.body.append(el);
    return el;
  }
  /* Дыры пути — объединение вырезов непересекающимися прямоугольниками: вырезы могут заходить друг на друга (кнопка на
     краю карточки), а при evenodd общая часть двух дыр закрасилась бы снова. Полосы по y между краями вырезов, в каждой —
     слитые отрезки по x; тот же отрезок в соседней полосе ниже — тот же прямоугольник. */
  function cutHoles(rs) {
    const ys = [...new Set(rs.flatMap((c) => [c[1], c[3]]))].sort((a, b) => a - b), out = [];
    let up = [];
    for (let i = 0; i + 1 < ys.length; i++) {
      const xs = [];
      for (const [l, , r] of rs.filter((c) => c[1] <= ys[i] && c[3] >= ys[i + 1]).sort((a, b) => a[0] - b[0])) {
        if (xs.length && l <= xs.at(-1)[1]) xs.at(-1)[1] = Math.max(xs.at(-1)[1], r);
        else xs.push([l, r]);
      }
      up = xs.map(([l, r]) => {
        const o = up.find((q) => q[0] === l && q[2] === r);
        if (o) { o[3] = ys[i + 1]; return o; }
        const n = [l, ys[i], r, ys[i + 1]];
        out.push(n);
        return n;
      });
    }
    return out;
  }
  /* Вырез полосы (D.bm.bmStrip, cut): сплошная карточка внизу поперёк полосы («не в сети», рамка поля шире текста) — дыра
     в подложке и стрелках (clip-path, правило evenodd), полоса обходит карточку и идёт до низа колонки, поверх карточки не
     рисуется (живой стенд 16.12: обрыв над карточкой «не в сети» оставлял пустой угол —). Кнопки и управление колонки чата на полосе (шапка: «Весь экран», кнопки claude.ai) — тоже вырез: полоса
     идёт через шапку, кнопки не подкрашивает (гейт вида wf/niz-kraya 16.12). data-eo-cut — вырезы в px окна «l,t,r,b;…» —
     их сверяет сторож косяков (проверка 15). */
  function cutSet(el, g) {
    // bmStrip уже добавил 1 px с каждой стороны. Округление дробной рамки съело бы часть запаса.
    const rs = g.cut.map((c) => [c.l, c.t, c.r, c.b]);
    const L = Math.round(g.l), T = Math.round(g.t), w = Math.max(0, Math.round(g.r - g.l)), h = Math.max(0, Math.round(g.b - g.t));
    // При сдвиге колонки путь относительно полосы тот же, а координаты вырезов в окне уже другие.
    const cut = rs.map((x) => x.join(',')).join(';');
    const key = cut && `${L},${T},${w},${h}:${cut}`;
    if (el.eoClip === key) return;
    el.eoClip = key;
    el.style.clipPath = cut ? `path(evenodd, "M0 0H${w}V${h}H0Z${cutHoles(rs).map(([l, t, r, b]) => `M${l - L} ${t - T}H${r - L}V${b - T}H${l - L}Z`).join('')}")` : '';
    if (cut) el.dataset.eoCut = cut;
    else delete el.dataset.eoCut;
  }
  signal.addEventListener('abort', () => { reset(); holesOff(); for (const el of Object.values(hl)) el.remove(); html.classList.remove('eo-polya-tap', 'eo-polya-col'); });
  /* колонка закладок лежит
     в правом поле, у неё своя подложка (.eo-bmz, feat/bookmarks-5.js) — горели обе. Одна подсветка на зону: поле горит —
     подложка колонки прозрачна (css/70-feed.css); над плиткой, значком или приглашением колонки поле гаснет, как над лупами
     слева (наши колонки — не поле), но и подложка колонки не загорается вместо него (класс eo-polya-col). */
  const BM_COL = '.eo-bmc, .eo-bm-ui';
  function overBmCol(x, y, t) {
    if (!(t instanceof Element) || !t.closest(BM_COL)) return false;
    const u = document.elementsFromPoint(x, y).find((el) => !el.closest(BM_COL));
    return !!u && !!fieldAt(x, y, u);
  }
  /* Слой поля: eo-on — стрелки (при включённом виде — на обоих полях), eo-bg — подложка (только поле под мышью). Вид — раз при
     входе в поля (kv). Высота мыши — --eo-konv-y на .eo-konv от верха слоя шагом 8 px, одна на оба поля (кадр look, без
     раскладки): маска ярче у неё (css/70-feed.css); «Без стрелок» — только подложка, «уменьшить движение» — высоты нет. */
  function hovSet(f, col = false) {
    if (html.classList.contains('eo-polya-col') !== col) html.classList.toggle('eo-polya-col', col);
    if (!f && !hov) return;
    if (!!f !== !!hov) {
      html.classList.toggle('eo-polya-tap', !!f);
      offPlace?.();
      offPlace = f ? D.on('bm:place', refresh) : null;
    }
    if (f && !hov) kv = konv();
    const both = !!f && kv.id !== 'none', ky = both && !calm.matches ? `${Math.round((f.y - f.t) / 8) * 8}px` : '';
    let rs = null;
    for (const side of ['left', 'right']) {
      const el = hl[side], g = f?.side === side ? f : both ? { side, ...f.o } : null; // второе поле — со своими t, b (bmStrip)
      if (!g) { if (side === 'right') holesOff(); if (el?.classList.contains('eo-on')) konvStop(el); el?.classList.remove('eo-on', 'eo-bg'); continue; }
      const st = { left: `${Math.round(g.l)}px`, top: `${Math.round(g.t)}px`, width: `${Math.max(0, Math.round(g.r - g.l))}px`, height: `${Math.max(0, Math.round(g.b - g.t))}px` };
      const e2 = layer(side);
      for (const [k, v] of Object.entries(st)) if (e2.style[k] !== v) e2.style[k] = v;
      cutSet(e2, g);
      if (!e2.classList.contains('eo-on')) { konvPut(e2, side, kv); if (both) konvSkip(e2, g, rs ||= busyRects()); e2.classList.add('eo-on'); }
      if (side === 'left') holesL = both ? { l: g.l, r: g.r, t: g.t, b: g.b } : null;
      if (side === 'right') {
        if (!both) holesOff();
        else if (holesG?.l !== g.l || holesG.r !== g.r || holesG.t !== g.t || holesG.b !== g.b) { holesOn(g); konvHoles(e2, holesG); } // вход или другая рамка
      }
      if (e2.classList.contains('eo-bg') !== (g === f)) e2.classList.toggle('eo-bg', g === f);
      const k = both && e2.firstChild;
      if (k && k.style.getPropertyValue('--eo-konv-y') !== ky) k.style.setProperty('--eo-konv-y', ky);
    }
    hov = f;
  }
  let mv = null, raf = 0;
  // Прокрутка, смена ширины и перенос закладки проходят через bmPlace. После расстановки плиток
  // заново берём узел под неподвижной мышью и вырезы обеих полос. Подписка только пока горит поле, в том числе без стрелок.
  function refresh() {
    if (!hov || raf) return; // новое движение уже ждёт своего кадра
    const { x, y } = hov;
    lookAt(x, y, document.elementFromPoint(x, y));
  }
  function lookAt(x, y, target) {
    const f = fieldAt(x, y, target);
    hovSet(f, !f && overBmCol(x, y, target));
  }
  function look() {
    raf = 0;
    const e = mv;
    mv = null;
    // Тянут (выделение, плитку), касание, выключено — подложки нет.
    if (e && e.pointerType !== 'touch' && !e.buttons && tapOn()) lookAt(e.clientX, e.clientY, e.target);
    else hovSet(null);
  }
  const plan = (e) => { mv = e; raf ||= requestAnimationFrame(look); };
  addEventListener('pointermove', plan, { capture: true, passive: true, signal });
  // (ревью Astra п. 4): значок у строки (.eo-bmh) появляется по таймеру под неподвижной мышью — Chrome шлёт pointerover
  // без движения: пересчитываем по нему, иначе поле горело бы под значком вместе с его подсветкой.
  addEventListener('pointerover', plan, { capture: true, passive: true, signal });
  // Сброс (мышь ушла из окна, окно без фокуса, выгрузка, смена чата): и отложенный кадр — он вернул бы класс или слой.
  function reset() {
    mv = null;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    hovSet(null);
  }
  addEventListener('mouseout', (e) => { if (!e.relatedTarget) reset(); }, { capture: true, passive: true, signal });
  addEventListener('blur', reset, { signal });
  // Смена чата клавиатурой без движения мыши (ревью Astra п. 2): классы на общем <html> не переносим в новый чат.
  let path = location.pathname;
  D.onStart(() => D.step('polyaPath', () => { if (location.pathname !== path) { path = location.pathname; reset(); } }, { after: 'navWatch' }));

  // Заметки поверх поля: щелчок по пустому месту окна или панели заметок (не текст, не кнопка), под
  // которым поле, — ленту не уводим, а говорим плашкой, почему.
  function underNotes(x, y, t) {
    const n = t instanceof Element ? t.closest(D.SEL.polyaNotes) : null;
    if (!n || t.closest(D.SEL.polyaBusy)) return false;
    const below = document.elementsFromPoint(x, y).find((el) => !n.contains(el));
    return !!below && !!fieldAt(x, y, below);
  }

  // Щелчок: нажатие запоминаем раньше движка меню (D.early 3000 закрывает меню нажатием мимо), вниз — по отпусканию на месте.
  let down = null; // { x, y, notes } — нажатие левой кнопкой в поле (notes — поле закрыто заметками)
  D.early('pointerdown', (e) => {
    down = null;
    if (e.button !== 0 || !e.isTrusted || e.pointerType === 'touch' || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || !tapOn()) return;
    const inField = !!fieldAt(e.clientX, e.clientY, e.target), notes = !inField && underNotes(e.clientX, e.clientY, e.target);
    if (!inField && !notes) return;
    // Открыто меню (наше или claude.ai) — это нажатие его закрывает; выделен текст — снимает выделение: ленту не уводим.
    if (document.querySelector('.eo-ctx') || document.querySelector(D.SEL.polyaMenu) || String(getSelection() || '').trim()) return;
    down = { x: e.clientX, y: e.clientY, notes };
  }, 1110, { signal });
  addEventListener('click', (e) => {
    const d = down;
    down = null;
    if (!d || e.button !== 0 || !e.isTrusted || Math.abs(e.clientX - d.x) > 5 || Math.abs(e.clientY - d.y) > 5) return;
    if (d.notes) { if (underNotes(e.clientX, e.clientY, e.target)) D.ui.toast(D.t('Тут заметки — закройте их', 'Notes here — close them')); return; }
    if (!fieldAt(e.clientX, e.clientY, e.target)) return;
    D.bm.bmBottom();
  }, { capture: true, signal });

  // Правая кнопка по полю — наше меню. Лента — зона 11: 4000 + 10 × 11 + 0.
  const ic = (name) => D.hv.hvIcon(name, 16);
  signal.addEventListener('abort', D.menu.context.add({
    id: 'feed-polya', prio: 4110,
    match: (e) => {
      const f = fieldAt(e.clientX, e.clientY, e.target);
      // линия со временем заходит в поле — на ней её меню (feat/feed-3.js)
      if (!f || (D.feed.wavesOn() && (D.feed.waveAt(e.clientX, e.clientY) || D.feed.waveRawAt(e.target)))) return null;
      return { anchor: f.s.closest(D.SEL.chatPanelSel) || f.s }; // якорь — колонка чата: подкрутка ленты меню не закрывает
    },
    items: () => [
      // та же вылетка, что в «Оформлении» и меню поля ввода (feat/pole-menu.js); значение у строки — свежее после нажатия
      { id: 'pads', icon: ic('margins'), label: D.t('Отступы', 'Margins'), value: () => D.uizoom.padsVal(),
        build: (sub) => sub.append(...D.uizoom.padRows(ic, () => {
          const v = sub.parentElement?.querySelector(':scope > [data-eo-sub="pads"] > .eo-ctx-val');
          if (v) v.textContent = D.uizoom.padsVal();
        })) },
      { id: 'zoom', icon: 'uz-in', label: D.t('Масштаб', 'Zoom'), sub: () => D.uizoom.zoomMenuItems(), build: D.uizoom.zoomBuild },
      { sep: true },
      { id: 'tap', icon: D.hv.hvIcon('feedEnd', 16), label: D.t('Вниз по щелчку', 'Click to bottom'),
        tip: D.t('К последнему ответу', 'To latest reply'), // подсказка 1–3 слова (docs/STANDART.md, п. 1)
        check: () => tapOn(), run: () => { D.store.set(TAP_KEY, tapOn() ? '0' : null); hovSet(null); } },
      // вид стрелок конвейера — порядком человека, первая по умолчанию; значок — сама фигура
      { id: 'konv', icon: konvIcon(konv()), label: D.t('Стрелки', 'Arrows'), value: () => D.t(konv().ru, konv().en), disabled: !tapOn(),
        sub: () => KONV.map((k) => ({ id: `konv-${k.id}`, icon: konvIcon(k), label: D.t(k.ru, k.en), check: () => konv() === k,
          run: () => D.store.set(KONV_KEY, k === KONV[0] ? null : k.id) })) },
    ],
  }));
})();
