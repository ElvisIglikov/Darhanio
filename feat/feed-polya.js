// feat/feed-polya.js — пустые поля ленты слева и справа от текста: правая кнопка — наше меню («Отступы ›», «Вниз по щелчку»), щелчок — лента к последнему ответу.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/70-feed.css.
// Опоры: D.KEYS, D.SEL, D.early, D.el, D.html, D.menu, D.signal, D.t,
//   feat/uizoom-2.js (D.uizoom.uzMidL, D.uizoom.uzMidR, D.uizoom.padsVal +2),
//   feat/feed-2.js (D.feed.wavesOn, D.feed.waveAt, D.feed.waveRawAt), core/store.js (D.store.get, D.store.set),
//   feat/html.js (D.hv.HV_ICONS, D.hv.hvIcon), feat/bookmarks.js (D.bm.bmFeed, D.bm.bmBox), kit/toast.js (D.ui.toast),
//   feat/bookmarks-5.js (D.bm.bmBottom), feat/uizoom.js (D.uizoom.zoomBuild).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - r26-polya
//   - поле — от края ленты до текста (D.uizoom.uzMidL / uzMidR, их же меряет колонка луп), по высоте — видимая лента
//     (D.bm.bmBox: без шапки и поля ввода); правее полосы прокрутки — не поле. Пусто — только там, где под мышью обёртка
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
//   - r29-polya («красными областями… подсветить»): пока открыто меню поля — подложка на обеих полосах сразу (куда
//     щелчок ведёт вниз), без задержки наведения и каждый кадр (вылетка «Отступы ›» двигает поля); Esc, выбор, щелчок
//     мимо — гаснут обе. «Вниз по щелчку» выключен — подсветки нет.
// Камни:
//   - D.uizoom.uzMidL / uzMidR меряются по строкам ленты при смене раскладки (feat/uizoom-2.js uzMid) — до первого замера
//     null: поля нет.
//   - линия со временем (feat/feed-3.js) идёт поперёк ленты и в поле: на ней правая кнопка — её меню, не наше.
// Проверка: стенд, полигон «Счёт от 1 до 200» — правая кнопка слева и справа от текста (меню, вылетка двигает поля),
//   щелчок (scrollTop внизу), выключенный — ничего; протяжка из поля выделяет текст; лупы и плитки — своё; меню поля —
//   обе подложки .eo-polya.eo-on (границы = поля), Esc гасит обе.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  const TAP_KEY = 'darhanio.feed.tap';
  D.KEYS.add('lenta', { [TAP_KEY]: { where: 'local' } }); // нет — включено, '0' — выключено
  const tapOn = () => D.store.get(TAP_KEY) !== '0';
  // Не пусто: ссылки, кнопки, поля, медиа, колонка сообщения (ряд картинок шире текста), меню и окна claude.ai.
  D.SEL.add('lenta', { polyaBusy: 'a, button, input, textarea, select, label, img, video, canvas, iframe, [role="button"], [role="link"], [role="menu"], [role="dialog"], [contenteditable]:not([contenteditable="false"]), [class~="group/message-row"]', polyaMenu: '[role="menu"]', polyaNotes: '.eo-xw[data-eo-ext="notes"], .eo-wdock[data-eo-wdock="notes"]' });
  Object.assign(D.hv.HV_ICONS, { feedEnd: ['m7 6 5 5 5-5', 'm7 13 5 5 5-5'] }); // «Вниз по щелчку» — две галки вниз
  const GAP = 6; // от края текста, px: ближе — уже текст (протяжка выделения с края строки)

  // Поле под точкой: { s — лента, side, l, r, t, b — рамка поля } или null.
  function fieldAt(x, y, t) {
    const L = D.uizoom.uzMidL, R = D.uizoom.uzMidR;
    if (L == null || R == null || !(t instanceof Element)) return null;
    const s = D.bm.bmFeed(x, y, t);
    if (!s) return null;
    const sr = s.getBoundingClientRect(), inR = sr.left + s.clientLeft + s.clientWidth; // правее — полоса прокрутки
    const side = x >= sr.left && x < L - GAP ? 'left' : x > R + GAP && x < inR ? 'right' : null;
    if (!side || t.closest(D.SEL.polyaBusy)) return null;
    // Пусто — под обёрткой, что заходит за край текста; узел целиком в поле — чужой значок.
    const tr = t.getBoundingClientRect();
    if (side === 'left' ? tr.right <= L : tr.left >= R) return null;
    return fieldBox(s, side);
  }
  // Рамка подложки поля стороны side у ленты s: справа — от текста до полосы прокрутки, слева — от текста до края ленты
  // без той же ширины (r29-polya: полосы равны, щелчок у самого края слева всё равно ведёт вниз); по высоте — видимая лента.
  function fieldBox(s, side) {
    const L = D.uizoom.uzMidL, R = D.uizoom.uzMidR;
    const sr = s.getBoundingClientRect(), inR = sr.left + s.clientLeft + s.clientWidth, box = D.bm.bmBox(s);
    return side === 'left' ? { s, side, l: sr.left + Math.max(0, sr.right - inR), r: L - GAP, t: box.t, b: box.b } : { s, side, l: R + GAP, r: inR, t: box.t, b: box.b };
  }

  // Наведение: указатель — классом на <html> (css/70-feed.css), подложка поля — своим слоем на сторону.
  // Меню поля открыто — подложка на обеих сторонах сразу: показывает, куда щелчок ведёт вниз (r29-polya).
  const hl = {}; // side → слой подложки
  let hov = null; // поле под мышью при включённом «Вниз по щелчку»
  let menuS = null; // лента, у которой открыто меню поля при включённом «Вниз по щелчку»
  function layer(side) {
    if (hl[side]?.isConnected) return hl[side];
    const el = hl[side] = D.el('div', { class: 'eo-polya', 'aria-hidden': 'true', 'data-eo-side': side });
    document.body.append(el);
    return el;
  }
  signal.addEventListener('abort', () => { menuS = null; for (const el of Object.values(hl)) el.remove(); html.classList.remove('eo-polya-tap', 'eo-polya-menu'); });
  function paint() {
    const menu = !signal.aborted && menuS?.isConnected && D.uizoom.uzMidL != null && D.uizoom.uzMidR != null;
    html.classList.toggle('eo-polya-menu', !!menu); // меню — подложка сразу, без задержки наведения (css/70-feed.css)
    for (const side of ['left', 'right']) {
      const f = menu ? fieldBox(menuS, side) : hov?.side === side ? hov : null;
      if (!f) { hl[side]?.classList.remove('eo-on'); continue; }
      const st = { left: `${Math.round(f.l)}px`, top: `${Math.round(f.t)}px`, width: `${Math.max(0, Math.round(f.r - f.l))}px`, height: `${Math.max(0, Math.round(f.b - f.t))}px` };
      const e2 = layer(side);
      for (const [k, v] of Object.entries(st)) if (e2.style[k] !== v) e2.style[k] = v;
      if (!e2.classList.contains('eo-on')) e2.classList.add('eo-on');
    }
  }
  function hovSet(f) {
    if (!f && !hov) return;
    if (!!f !== !!hov) html.classList.toggle('eo-polya-tap', !!f);
    hov = f;
    paint();
  }
  // Пока меню открыто — подложки за полями каждый кадр: «Отступы ›» в нём же двигают текст, а с ним поля.
  let follow = 0;
  function menuFollow() {
    follow = 0;
    if (!menuS) return;
    paint();
    follow = requestAnimationFrame(menuFollow);
  }
  let mv = null, raf = 0;
  function look() {
    raf = 0;
    const e = mv;
    mv = null;
    // Тянут (выделение, плитку), касание, выключено — подложки нет.
    hovSet(e && e.pointerType !== 'touch' && !e.buttons && tapOn() ? fieldAt(e.clientX, e.clientY, e.target) : null);
  }
  addEventListener('pointermove', (e) => { mv = e; raf ||= requestAnimationFrame(look); }, { capture: true, passive: true, signal });
  addEventListener('mouseout', (e) => { if (!e.relatedTarget) { mv = null; hovSet(null); } }, { capture: true, passive: true, signal });
  addEventListener('blur', () => hovSet(null), { signal });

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
      return { s: f.s, anchor: f.s.closest(D.SEL.chatPanelSel) || f.s }; // якорь — колонка чата: подкрутка ленты меню не закрывает
    },
    items: () => [
      // та же вылетка, что в «Оформлении» и меню поля ввода (feat/pole-menu.js); значение у строки — свежее после нажатия
      { id: 'pads', icon: ic('margins'), label: D.t('Отступы', 'Margins'), value: () => D.uizoom.padsVal(),
        build: (sub) => sub.append(...D.uizoom.padRows(ic, () => {
          const v = sub.parentElement?.querySelector(':scope > [data-eo-sub="pads"] > .eo-ctx-val');
          if (v) v.textContent = D.uizoom.padsVal();
        })) },
      { id: 'zoom', icon: 'uz-in', label: D.t('Масштаб', 'Zoom'), sub: () => D.uizoom.zoomMenuItems(), build: D.uizoom.zoomBuild }, // строка «Масштаб − 100 % +» (r25-shrift)
      { sep: true },
      { id: 'tap', icon: D.hv.hvIcon('feedEnd', 16), label: D.t('Вниз по щелчку', 'Click to bottom'),
        tip: D.t('К последнему ответу', 'To latest reply'), // подсказка 1–3 слова (docs/STANDART.md, п. 1)
        check: () => tapOn(), run: () => { D.store.set(TAP_KEY, tapOn() ? '0' : null); hovSet(null); } },
    ],
    // меню открылось (прежнее уже закрыто) — обе полосы; закрылось (Esc, выбор, мимо) — гаснут обе, подложка наведения —
    // снова по движению мыши
    build: (m, ctx) => { if (tapOn() && !signal.aborted) { menuS = ctx.s; follow ||= requestAnimationFrame(menuFollow); paint(); } },
    onClose: () => { menuS = null; hovSet(null); paint(); },
  }));
})();
