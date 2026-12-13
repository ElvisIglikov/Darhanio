// feat/feed-polya.js — пустые поля ленты слева и справа от текста: правая кнопка — наше меню («Отступы ›», «Вниз по щелчку»), щелчок — лента к последнему ответу.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/70-feed.css.
// Опоры: D.KEYS, D.SEL, D.early, D.el, D.html, D.menu, D.onStart, D.signal, D.step, D.t,
//   feat/uizoom-2.js (D.uizoom.uzMidL, D.uizoom.uzMidR, D.uizoom.padsVal +2),
//   feat/feed-2.js (D.feed.wavesOn, D.feed.waveAt, D.feed.waveRawAt), core/store.js (D.store.get, D.store.set),
//   feat/html.js (D.hv.HV_ICONS, D.hv.hvIcon), feat/bookmarks.js (D.bm.bmFeed, D.bm.bmBox), kit/toast.js (D.ui.toast),
//   feat/bookmarks-5.js (D.bm.bmBottom).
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
    const box = D.bm.bmBox(s);
    /* правая подложка — до края ленты, поверх дорожки прокрутки (была на 8 px короче — щель до правой панели,
       41 px против 48 слева). Попадание мыши — по-прежнему до дорожки (inR выше). */
    return side === 'left' ? { s, side, l: sr.left, r: L - GAP, t: box.t, b: box.b } : { s, side, l: R + GAP, r: sr.right, t: box.t, b: box.b };
  }

  // Наведение: указатель — классом на <html> (css/70-feed.css), подложка поля — своим слоем на сторону.
  const hl = {}; // side → слой подложки
  let hov = null; // поле под мышью при включённом «Вниз по щелчку»
  function layer(side) {
    if (hl[side]?.isConnected) return hl[side];
    const el = hl[side] = D.el('div', { class: 'eo-polya', 'aria-hidden': 'true', 'data-eo-side': side });
    document.body.append(el);
    return el;
  }
  signal.addEventListener('abort', () => { for (const el of Object.values(hl)) el.remove(); html.classList.remove('eo-polya-tap', 'eo-polya-col'); });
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
  function hovSet(f, col = false) {
    if (html.classList.contains('eo-polya-col') !== col) html.classList.toggle('eo-polya-col', col);
    if (!f && !hov) return;
    if (!!f !== !!hov) html.classList.toggle('eo-polya-tap', !!f);
    for (const side of ['left', 'right']) {
      const el = hl[side];
      if (f?.side !== side) { el?.classList.remove('eo-on'); continue; }
      const st = { left: `${Math.round(f.l)}px`, top: `${Math.round(f.t)}px`, width: `${Math.max(0, Math.round(f.r - f.l))}px`, height: `${Math.max(0, Math.round(f.b - f.t))}px` };
      const e2 = layer(side);
      for (const [k, v] of Object.entries(st)) if (e2.style[k] !== v) e2.style[k] = v;
      if (!e2.classList.contains('eo-on')) e2.classList.add('eo-on');
    }
    hov = f;
  }
  let mv = null, raf = 0;
  function look() {
    raf = 0;
    const e = mv;
    mv = null;
    // Тянут (выделение, плитку), касание, выключено — подложки нет.
    const ok = e && e.pointerType !== 'touch' && !e.buttons && tapOn();
    const f = ok ? fieldAt(e.clientX, e.clientY, e.target) : null;
    hovSet(f, !!ok && !f && overBmCol(e.clientX, e.clientY, e.target));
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
  signal.addEventListener('abort', reset);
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
      { id: 'zoom', icon: 'uz-in', label: D.t('Масштаб', 'Zoom'), sub: () => D.uizoom.zoomMenuItems() },
      { sep: true },
      { id: 'tap', icon: D.hv.hvIcon('feedEnd', 16), label: D.t('Вниз по щелчку', 'Click to bottom'),
        tip: D.t('К последнему ответу', 'To latest reply'), // подсказка 1–3 слова (docs/STANDART.md, п. 1)
        check: () => tapOn(), run: () => { D.store.set(TAP_KEY, tapOn() ? '0' : null); hovSet(null); } },
    ],
  }));
})();
