// kit/win.js — одно плавающее окно для всех: место и слой, свернуть, развернуть, края тянут размер, нижний предел размера, память места во вкладке, «…» в шапке.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/69-win.css.
// Опоры: D.KEYS, D.T, D.el, D.html, D.icon, D.motion, D.on, D.popIn, D.signal, D.t,
//   core/store.js (D.store.set, D.store.get), kit/overlay.js (D.overlay.add), kit/toast.js (D.ui.toast).
// Зовут: feat/html-win.js ×2, feat/html-tiles-view.js ×1.
// Отдаёт D.win: open, layer.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Образец вызова (числа — docs/STANDART.md, «Полосы чисел»: Esc окна — оверлей 2005, жест окна — 2006):
//   const w = D.win.open({
//     id: 'calc', title: D.t('Калькулятор', 'Calculator'), body: D.el('div', { class: 'my-body' }),
//     titleData: false,                                // true — заголовок не наша подпись, а данные (имя файла, модуля):
//                                                      // translate="no", смена языка его не переводит (r21-yazyk2)
//     rect: { l: 40, t: 80, w: 320, h: 420 },          // первое место; дальше — запомненное во вкладке
//     min: { w: 280, h: 200 },                         // нижний предел размера (по умолчанию 280 × 200)
//     buttons: [{ id: 'copy', label: D.T.copy, icon: D.icon('copy'), fn: (btn, e) => copy() }],
//     onMenu: ({ x, y, anchor, why, event }) => D.menu.open({ id: 'calc', at: { x, y }, anchor, items }), // «…» и правая кнопка
//     onClose: (why) => {},                            // 'user' | 'esc' | 'api' | 'stop'
//     dock: () => myRailButton,                        // куда улетает свёрнутое; нет — плашка hint
//     hint: D.t('Свёрнуто. Вернуть — «Расширения»', 'Minimized. Restore: Extensions'),
//     noMax: false, remember: true,                  // remember: 'darhanio.ext.calc.rect' — своё прежнее место (ключ из D.KEYS)
//     noMaxMem: false,                                 // true — развёрнутое не запоминать (как прежнее окно расширения)
//     noMenuBtn: false,                                // true — без своей «…»: кнопку меню ставит хозяин (buttons, menu: true)
//     maximized: true, collapsed: true,                // открыть развёрнутым / свёрнутым молча (после F5); нет — как запомнено
//     hint: false,                                     // свернуть без dock — без плашки, окно просто тает (как окна HTML)
//     onRaise: (api) => {},                            // окно стало верхним (не при open: хозяин ещё не знает окно)
//     onChange: (why, api) => {},                      // 'gesture' | 'max' | 'min' | 'size' — после перемены (не при open и place;
//                                                      // maximize у свёрнутого — 'min', затем 'max')
//     onGesture: (kind, g) => {},                      // 'start' | 'move' | 'end' жеста шапкой и краем, g — { dir, dx, dy, r0, event, back }:
//                                                      // start → false — жеста нет; move → false — шаг пропущен, { l, t, w, h } — новое начало
//   });
//   w.el; w.body; w.raise(); w.collapse(); w.restore(); w.setTitle('…'); w.rect(); w.close();
//   w.size(320, 420, { w: 280, h: 200 });              // размер у открытого: правый верхний угол на месте, min — новый предел
//   w.place({ l, t, w, h });                           // место и размер разом (колонки, отрыв за мышью); развёрнутость снимает
//   w.maximize(true | false); w.collapse(false, { quiet: true }); // развернуть, свернуть и вернуть снаружи; quiet — без анимации и плашки
//   w.drag(e, { dx, dy, esc: 'close' | 'back' });     // окно едет за мышью из чужого pointerdown/pointermove (отрыв):
//                                                      // мышь в точке dx, dy окна; Esc — закрыть ('esc'), back — на место
//   D.win.layer(box);                                  // общий счётчик слоёв: поднять любое окно .eo-hvw поверх всех, → z
//   // тот же id уже открыт — окно поднимается и возвращается его же объект
//   // кнопка с меню: { id, label, icon, menu: true, fn: (btn, e) => D.menu.open({ … }) } — повторное нажатие закрывает
// Почему так:
//   - одно окно вместо двух копий (hvw* в feat/html-win.js и extFloat в feat/ext.js, план распила Р2.4): написано рядом
//     по их образцу; окна HTML на нём с Р3.4 (feat/html-win.js), окна расширений переводит Р3.10. Вид общий: классы
//     .eo-hvw* (css/39-html.css), как уже у окон расширений; css/69-win.css — только отличия, своих цветов нет.
//     Окна HTML свои ищут в картах hvWins и extWins, не по классу: наше окно им не попадается.
//   - «свернуть» одинаковая у всех: окно улетает в свою кнопку (dock), на ней атрибут data-eo-win-min; кнопки нет — плашка, где вернуть.
//     Свёрнутое молча не прячем: иначе окно для человека пропало.
//   - нижний предел ширины и высоты — свойство окна, а не каждого потребителя («минимальная высота у всех виджетов»,
//     план распила п. 7): его держат и место (place), и жест, и «развернуть».
//   - место помним в sessionStorage (darhanio.win.<id>): после F5 окно там же, другая вкладка — со своими окнами
//     Развёрнутое пишем прежним местом и флагом max.
//     Память одна на все окна (mem): запись после жеста, «развернуть» и size, чтение при открытии. remember строкой —
//     прежний ключ окна (окно расширения: darhanio.ext.<id>.rect, localStorage — где, знает D.KEYS): переход на D.win
//     не теряет запомненное место. Только ключи local и session: ключ 'ext' D.store читает Promise — место не
//     запомнится, ошибка в консоль. Прежнее окно расширения (extFloat) развёрнутое не писало — калькулятору при
//     переходе ставить и noMaxMem: true (после F5 — прежний размер, не на весь экран).
//   - size у развёрнутого — от места до развёртывания (иначе окно уехало бы в угол и прежнее место потерялось бы),
//     у свёрнутого — меняет место, окно вернётся уже новым размером.
//   - «…» шапки — кнопка меню, как у кнопок шапки (WF1 Г5): повторное нажатие закрывает, aria-expanded —
//     открыто ли. Меню рисует потребитель (D.menu или старое .eo-ctx): окно знает только его элемент.
//   - Esc закрывает верхнее окно через D.overlay (docs/STANDART.md, правило 10): каждое окно — своя регистрация с el,
//     поднятие окна регистрирует его заново, и порядок Esc совпадает с тем, что видно сверху. Жест (тянут шапку или край)
//     — своя регистрация на время жеста: Esc возвращает прежнее место, окно не закрывается. Фокус в поле (на claude.ai он
//     обычно в поле ввода) D.overlay Esc пропускает — жест гасит его сам своим keydown на захвате, как hvwGesture
//     (feat/html-win.js), иначе Esc ушёл бы claude.ai и остановил ответ.
//   - поля шапки слева и справа равны (Darhanio/CLAUDE.md, отступы): 10 px до первого кружка и до последней кнопки
//     (у окон HTML 12 и 6: класс .eo-win с них снят, вид прежний — feat/html-win.js). Признак нашего окна — класс .eo-win и data-eo-win="<id>".
// Камни:
//   - id регистрации Esc окна — `win:${id}`, не литерал (п. 3.1 плана распила): у каждого окна своя регистрация, иначе
//     второе окно заменило бы первое в D.overlay. Исключение записано в docs/STANDART.md, п. 5.8; check.js такой id
//     пока не читает (tools/check/registracii.js, lit()).
//   - слой 61…130, общий с окнами HTML и расширений (выше шапки, тянулки поля и плашки выбора .eo-sel-ui 60, вровень с
//     .eo-selbar и .eo-bmm-veil 61; ниже картинки во весь экран 139). Счётчик один — D.win.layer: слой выше всех
//     видимых .eo-hvw, у потолка все .eo-hvw заново от 61 в прежнем порядке. Окна HTML и
//     расширений поднимаются через него же (hvwRaise в feat/html-win.js).
//   - события хозяину (onRaise, onChange, onGesture, onCollapse) — в try: ошибка хозяина не ломает окно. onChange — только
//     на настоящую перемену и не из open и place (их зовёт сам хозяин): хозяин, который в onChange раскладывает окна через
//     place или maximize(false), не зацикливается. Во время open (хозяин ещё не знает своё окно) onRaise, onCollapse и
//     onChange не зовутся. maximize у свёрнутого — onChange 'min' и затем 'max'.
//   - закрытое окно (после close) ничего не делает: place, size, maximize, raise, collapse молчат — иначе писалось бы
//     место, а maximize заново ставил бы win:<id> в D.overlay.
//   - Esc окон HTML — их E13 (feat/html-win.js): их регистрацию win:<id> хозяин подменяет закрытой (hvwEscMute), и
//     D.overlay (раньше по манифесту) их не закрывает. Под открытым диалогом claude.ai D.overlay Esc не берёт.
//   - меню, закрытое «щелчком мимо» на нажатии самой кнопки «…», не открываем снова: закрытие видно по наблюдателю
//     раньше, чем click кнопки (pressHad) — иначе повторное нажатие закрывало бы и тут же открывало меню.
//   - D.overlay, D.store и плашка (D.ui.toast; на D.toast — когда он будет в main) ниже по манифесту: зовутся только из D.win.open и обработчиков.
//   - две копии после автообновления: всё со своим AbortController, по D.signal окна закрываются ('stop').
//   - отрыв в отдельное окно Chrome и мониторы: нет (есть только у окон HTML — hvTear, hvwMonitor в feat/html-win.js; отрыв идёт жестом D.win, api.drag).
// Проверка: tools/test/kit/okno/ (r-okno-2.js — place, maximize, maximized и collapsed в open, тихое свернуть, hint: false,
//   onRaise, onChange, onGesture, D.win.layer; r-vladelcy-okno.js — size, noMenuBtn, noMaxMem, память места ключом; okno.js —
//   мин. размер, свернуть, вернуть, развернуть, «…», Esc, жест с Esc и с фокусом в поле,
//   у края экрана, перезагрузка вкладки).
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const KEY = 'darhanio.win.'; // + id — место окна во вкладке
  D.KEYS.add('win', { 'darhanio.win.': { where: 'session' } });
  const MIN = { w: 280, h: 200 };
  const Z0 = 61, Z1 = 130; // общий с окнами HTML и расширений (D.win.layer)
  const EDGE = 40, HEAD = 36; // у края браузера видно не меньше 40 px окна и всю шапку
  const wins = new Map(); // id → w
  const menuEl = (m) => (m instanceof Element ? m : m?.el instanceof Element ? m.el : null);
  const alive = (m) => !!menuEl(m)?.isConnected;
  const shut = (m) => { if (typeof m?.close === 'function') m.close(); else menuEl(m)?.remove(); };
  const area = () => ({ l: 0, t: 0, w: innerWidth, h: innerHeight });

  function place(w, r) {
    const ww = Math.round(Math.min(innerWidth, Math.max(w.lim.w, r.w)));
    const hh = Math.round(Math.min(innerHeight, Math.max(w.lim.h, r.h)));
    const l = Math.round(Math.min(innerWidth - EDGE, Math.max(EDGE - ww, r.l)));
    const t = Math.round(Math.min(innerHeight - HEAD, Math.max(0, r.t)));
    w.rect = { l, t, w: ww, h: hh };
    Object.assign(w.box.style, { left: `${l}px`, top: `${t}px`, width: `${ww}px`, height: `${hh}px` });
  }
  // Память места — одна на все окна: put — записать текущее, без него — прочитать запомненное (null — нет).
  function mem(w, put) {
    if (!w.remember) return null;
    const k = typeof w.remember === 'string' ? w.remember : KEY + w.id;
    if (put) { if (!(w.max && w.noMaxMem)) D.store.set(k, { ...(w.max || w.rect), max: !!w.max }); return null; }
    const r = D.store.get(k, { json: true });
    if (r instanceof Promise) { console.error('Darhanio: D.win remember — ключ', k, 'не local и не session: место не запомнится'); return null; }
    return r?.w ? r : null;
  }
  const save = (w) => mem(w, true);
  // Размер у открытого окна (кнопка размера у хозяина): правый верхний угол на месте, окно — в экране; lim — новый предел.
  const dead = (w) => wins.get(w.id) !== w; // закрыто — ничего не делаем
  function size(w, ww, hh, lim) {
    if (dead(w)) return;
    if (lim) w.lim = { w: Math.max(1, lim.w || w.lim.w), h: Math.max(1, lim.h || w.lim.h) };
    const r = w.max || w.rect; // развёрнутое — от места до развёртывания
    if (w.max) { w.max = null; maxSync(w); }
    // по пределу и по экрану — до счёта левого края, чтобы правый остался на месте
    const nw = Math.min(innerWidth, Math.max(w.lim.w, ww ?? r.w)), nh = Math.min(innerHeight, Math.max(w.lim.h, hh ?? r.h));
    place(w, { l: r.l + r.w - nw, t: Math.max(0, Math.min(r.t, innerHeight - nh - 8)), w: nw, h: nh });
    save(w);
    changed(w, 'size');
  }
  // Место и размер разом снаружи (колонки, отрыв за мышью, место превью): развёрнутость снимает, onChange не зовёт.
  function placeOut(w, r) {
    if (dead(w)) return;
    if (w.max) { w.max = null; maxSync(w); }
    place(w, { ...w.rect, ...r });
    save(w);
  }
  function fire(w, name, ...args) {
    if (w.opening && name !== 'onGesture') return undefined; // хозяин ещё не знает своё окно
    try { return w.o[name]?.(...args); } catch (err) { console.error(`Darhanio: D.win ${name}`, w.id, err); }
    return undefined;
  }
  const changed = (w, why) => fire(w, 'onChange', why, w.api);
  function escOn(w) {
    w.offEsc?.();
    w.offEsc = D.overlay.add({ id: `win:${w.id}`, prio: 2005, el: w.box, isOpen: () => w.box.isConnected && !w.min, close: () => w.close('esc') });
  }
  // Общий счётчик слоёв всех окон .eo-hvw (наши, HTML, расширений): box — выше видимых; уже сверху — null.
  function layer(box) {
    const zOf = (b) => +b.style.zIndex || 0;
    const others = () => [...document.querySelectorAll('.eo-hvw')].filter((b) => b !== box);
    let z = Math.max(Z0 - 1, ...others().filter((b) => !b.hidden).map(zOf)) + 1;
    if (zOf(box) >= z) return null; // уже сверху — и для Esc тоже
    if (z > Z1) { // потолок — все окна заново от Z0 в прежнем порядке
      let n = Z0;
      others().sort((a, b) => zOf(a) - zOf(b)).forEach((b) => { b.style.zIndex = String(Math.min(Z1, n++)); });
      z = Math.min(Z1, n);
    }
    box.style.zIndex = String(z);
    return z;
  }
  function raise(w) {
    if (w.min || dead(w)) return;
    if (layer(w.box) === null) return;
    escOn(w); // поднятое — верхнее и для Esc
    fire(w, 'onRaise', w.api);
  }
  /* Кружки шапки (r21-yazyk2): у «Свернуть» две английские пары — окно Minimize, поле ввода Collapse (feat/dock.js) —
     и общий перевод подписей (kit/text.js) взял бы последнюю записанную; «Развернуть» — то же (Maximize, Expand). Свои
     подписи окно ставит заново само по событию lang (оно идёт после общего перевода). */
  const LIGHT = { close: () => D.t('Закрыть (Esc)', 'Close (Esc)'), min: () => D.T.minimize };
  function lightsLang() {
    for (const w of wins.values()) {
      for (const b of w.lights.children) {
        const t = LIGHT[b.dataset.eoHvw]?.();
        if (t) { b.dataset.eoTip = t; b.setAttribute('aria-label', t); }
      }
      maxSync(w);
    }
  }
  function maxSync(w) {
    w.box.toggleAttribute('data-max', !!w.max);
    if (w.noMax) return;
    const t = w.max ? D.t('Вернуть прежний размер', 'Restore size') : D.t('Развернуть', 'Maximize'); // пара к Minimize, не «Zoom» (= «Масштаб»)
    w.maxBtn.dataset.eoTip = t; // подсказка как у родных (kit/toast.js)
    w.maxBtn.setAttribute('aria-label', t);
  }
  function maximize(w, on) {
    if (dead(w) || w.noMax || (on !== undefined && !!on === !!w.max)) return;
    if (w.max) { const r = w.max; w.max = null; place(w, r); } else { w.max = { ...w.rect }; place(w, area()); }
    maxSync(w);
    if (w.min) collapse(w, false); else raise(w);
    save(w);
    changed(w, 'max');
  }
  // Свернуть: улетает в свою кнопку и возвращается из неё; кнопки нет — плашка, где вернуть.
  // quiet — без анимации и плашки (свёрнутые после F5); hint: false — без dock окно тает без плашки.
  function collapse(w, on, { quiet = false } = {}) {
    if (dead(w) || w.min === on) return;
    w.min = on;
    const vis = (b) => b?.isConnected && !b.hidden && b.getBoundingClientRect().width > 0;
    let t = null;
    try { t = w.dock?.() || null; } catch (err) { console.error('Darhanio: D.win dock', w.id, err); }
    if (!vis(t)) t = null;
    const fly = () => {
      const r = w.box.getBoundingClientRect(), b = t.getBoundingClientRect();
      const k = Math.max(0.04, Math.min(b.width / r.width, b.height / r.height));
      return { opacity: 0.15, transform: `translate(${Math.round(b.left + b.width / 2 - (r.left + r.width / 2))}px, ${Math.round(b.top + b.height / 2 - (r.top + r.height / 2))}px) scale(${k})` };
    };
    const near = { opacity: 1, transform: 'none' };
    if (on) {
      if (w.box.contains(document.activeElement)) document.activeElement.blur();
      if (alive(w.menu)) shut(w.menu);
      const hide = () => { if (w.min) w.box.hidden = true; };
      if (quiet) hide();
      else w.box.animate(t ? [near, fly()] : [near, { opacity: 0, transform: 'scale(0.94)' }], { duration: D.motion(t ? 'fly' : 'win').duration, easing: 'cubic-bezier(0.4, 0, 1, 1)' }).finished.then(hide, hide);
      if (t) t.setAttribute('data-eo-win-min', '');
      else if (!quiet && w.hint !== false) D.ui.toast(w.hint || D.t(`Свёрнуто: ${w.title}`, `Minimized: ${w.title}`), 3500);
      w.dockEl = t;
    } else {
      w.box.hidden = false;
      raise(w);
      w.dockEl?.removeAttribute('data-eo-win-min');
      w.dockEl = null;
      if (!quiet) { if (t) w.box.animate([fly(), near], { duration: D.motion('fly').duration, easing: 'cubic-bezier(0, 0, 0.2, 1)' }); else D.popIn(w.box, 'win'); }
    }
    fire(w, 'onCollapse', on);
    changed(w, 'min');
  }
  // Двигать (dir '') и тянуть размер (n, s, e, w и углы). Esc во время жеста — прежнее место (оверлей на время жеста).
  // onGesture хозяина: start → false — жеста нет; move → false — шаг пропущен, { l, t, w, h } — новое начало жеста
  // (колонку раскладки потянули — она вышла из раскладки прежнего размера); end — после записи места, с последними dx, dy.
  // from — { dx, dy, esc } у w.drag: жест из чужого нажатия (отрыв, hvTear), мышь в точке dx, dy окна; слушаем window
  // своей мышью (pointerId), захват не берём — он у чужого элемента; Esc — закрыть окно ('esc') или esc: 'back' — на место.
  function gesture(w, e, dir, from = null) {
    if (dead(w) || (!from && e.button !== 0)) return;
    const g = { dir, dx: 0, dy: 0, r0: { ...w.rect }, event: e, back: false };
    if (fire(w, 'onGesture', 'start', g) === false) return;
    e.preventDefault();
    raise(w);
    const el = from ? window : e.currentTarget;
    if (!from) try { el.setPointerCapture(e.pointerId); } catch (err) { console.error('Darhanio: D.win — захват мыши', err); }
    const max0 = w.max, was = JSON.stringify([w.rect, w.max]);
    let r0 = { ...w.rect };
    if (from) { r0 = { ...r0, l: e.clientX - (+from.dx || 0), t: e.clientY - (+from.dy || 0) }; if (w.max) { w.max = null; maxSync(w); } place(w, r0); r0 = { ...w.rect }; }
    const [x0, y0] = [e.clientX, e.clientY];
    D.html.classList.add('eo-hvw-drag'); // рамки не ловят мышь, текст не выделяется (css/39-html.css)
    const ac = new AbortController();
    let off = null;
    const end = () => {
      if (ac.signal.aborted) return;
      ac.abort();
      off?.();
      D.html.classList.remove('eo-hvw-drag');
      const gone = from && g.back && from.esc !== 'back'; // Esc у отрыва — окна нет
      if (!dead(w) && !gone) save(w);
      fire(w, 'onGesture', 'end', { ...g, r0: { ...r0 } });
      if (gone) { w.close('esc'); return; }
      if (!dead(w) && JSON.stringify([w.rect, w.max]) !== was) changed(w, 'gesture');
    };
    const back = () => {
      g.back = true;
      if (!from || from.esc === 'back') { w.max = from ? null : max0; place(w, w.max ? area() : r0); maxSync(w); }
      end();
    };
    off = D.overlay.add({ id: 'win-drag', prio: 2006, close: back });
    // Фокус в поле — D.overlay Esc пропускает: гасим сами (без поля сюда не доходит — D.overlay раньше и уже снял жест).
    addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape') return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      back();
    }, { capture: true, signal: ac.signal });
    w.ac.signal.addEventListener('abort', end, { signal: ac.signal }); // окно закрыли посреди жеста
    const mine = (ev) => !from || ev.pointerId === e.pointerId;
    el.addEventListener('pointermove', (ev) => {
      if (!mine(ev)) return;
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      g.dx = dx; g.dy = dy;
      const said = fire(w, 'onGesture', 'move', { ...g, r0: { ...r0 }, event: ev });
      if (said === false) return;
      if (said && ['l', 't', 'w', 'h'].every((k) => Number.isFinite(said[k]))) r0 = { l: said.l, t: said.t, w: said.w, h: said.h };
      if (w.max && (dx || dy)) { w.max = null; maxSync(w); } // сдвинул развёрнутое — оно снова обычное
      const r = { ...r0 };
      if (!dir) { r.l += dx; r.t += dy; }
      // Тянутый край — не дальше края браузера и не ближе предела к противоположному; противоположный стоит на месте.
      const [R0, B0] = [r0.l + r0.w, r0.t + r0.h];
      if (dir.includes('e')) r.w = Math.min(Math.max(innerWidth, R0), Math.max(r0.l + w.lim.w, R0 + dx)) - r0.l;
      if (dir.includes('s')) r.h = Math.min(Math.max(innerHeight, B0), Math.max(r0.t + w.lim.h, B0 + dy)) - r0.t;
      if (dir.includes('w')) { r.l = Math.max(Math.min(0, r0.l), Math.min(R0 - w.lim.w, r0.l + dx)); r.w = R0 - r.l; }
      if (dir.includes('n')) { r.t = Math.max(Math.min(0, r0.t), Math.min(B0 - w.lim.h, r0.t + dy)); r.h = B0 - r.t; }
      place(w, r);
    }, { capture: !!from, signal: ac.signal });
    for (const t of from ? ['pointerup', 'pointercancel'] : ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, (ev) => { if (mine(ev)) end(); }, { capture: !!from, signal: ac.signal });
  }
  // Кнопка меню: повторное нажатие закрывает, aria-expanded — открыто ли. openMenu(btn, e) → { el, close } | Element.
  function menuButton(w, b, openMenu) {
    b.setAttribute('aria-haspopup', 'menu');
    b.setAttribute('aria-expanded', 'false');
    b.addEventListener('pointerdown', () => { w.pressHad = alive(w.menu) || performance.now() - w.menuGone < 80; }, { signal: w.ac.signal });
    b.addEventListener('click', (e) => {
      const had = e.detail === 0 ? alive(w.menu) : w.pressHad; // Enter и пробел — без pointerdown
      w.pressHad = false;
      if (had) { if (alive(w.menu)) shut(w.menu); return; }
      if (alive(w.menu)) shut(w.menu);
      track(w, openMenu(b, e), b);
    }, { signal: w.ac.signal });
  }
  function track(w, m, b) {
    const el = menuEl(m);
    if (!el?.isConnected) return;
    w.menu = m;
    if (b) { el.eoToggle = b; b.setAttribute('aria-expanded', 'true'); } // eoToggle: старый «щелчок мимо» кнопку не трогает
    const done = new AbortController();
    const mo = new MutationObserver(() => {
      if (el.isConnected) return;
      mo.disconnect();
      done.abort();
      if (w.menu === m) { w.menu = null; w.menuGone = performance.now(); }
      b?.setAttribute('aria-expanded', 'false');
    });
    mo.observe(el.parentNode, { childList: true }); // меню — ребёнок body: смотрим только его, не всю страницу
    w.ac.signal.addEventListener('abort', () => mo.disconnect(), { signal: done.signal });
  }
  function winOpen(o) {
    if (typeof o?.id !== 'string' || !o.id) throw new TypeError('D.win.open({ id, title })');
    const old = wins.get(o.id);
    if (old) { if (old.min) collapse(old, false); else raise(old); return old.api; }
    hook();
    const ac = new AbortController();
    const sig = { signal: ac.signal };
    const title = String(o.title ?? '');
    const name = D.el('span', { class: 'eo-hvw-name', id: `eo-win-name-${++nameSeq}`, text: title });
    // Имя файла, модуля — данные: смена языка их не переводит (kit/text.js); имя окна — из подписи (aria-labelledby),
    // у нашей подписи — aria-label: его переводит общий перевод.
    if (o.titleData) name.translate = false;
    const lights = D.el('div', { class: 'eo-hvw-lights' });
    const head = D.el('div', { class: 'eo-hvw-head' }, lights, name);
    const body = D.el('div', { class: 'eo-hvw-body' }, [].concat(o.body ?? []));
    const box = D.el('div', { class: 'eo-hvw eo-win', role: 'region', 'aria-label': o.titleData ? null : title, 'aria-labelledby': o.titleData ? name.id : null, dataset: { eoWin: o.id } }, head, body);
    const w = {
      id: o.id, title, box, body, ac, rect: { l: 0, t: 0, w: 300, h: 420 }, max: null, min: false, menu: null, menuGone: 0, pressHad: false,
      lim: { w: Math.max(1, o.min?.w || MIN.w), h: Math.max(1, o.min?.h || MIN.h) }, noMax: !!o.noMax, noMaxMem: !!o.noMaxMem,
      remember: typeof o.remember === 'string' ? o.remember : o.remember !== false,
      dock: o.dock, hint: o.hint, o, opening: true, lights,
    };
    const light = (bid, label, fn) => {
      const b = D.el('button', { type: 'button', class: 'eo-hvw-light', 'aria-label': label, dataset: { eoHvw: bid, eoTip: label } });
      b.addEventListener('pointerdown', (e) => e.preventDefault(), sig); // фокус остаётся в окне
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); }, sig);
      lights.append(b);
      return b;
    };
    light('close', LIGHT.close(), () => w.close('user'));
    light('min', LIGHT.min(), () => collapse(w, true));
    w.maxBtn = light('max', '', () => maximize(w));
    // Без «развернуть» (калькулятор): зелёный серый и не нажимается, как в macOS.
    if (w.noMax) { w.maxBtn.disabled = true; w.maxBtn.dataset.off = ''; w.maxBtn.setAttribute('aria-hidden', 'true'); }
    const btn = (b0) => {
      const ic = typeof b0.icon === 'string' ? D.icon(b0.icon) : b0.icon;
      const b = D.el('button', { type: 'button', class: 'eo-hv-btn eo-win-btn', 'aria-label': b0.label, dataset: { eoWinBtn: b0.id, eoTip: b0.label } }, ic || b0.text || '');
      b.addEventListener('pointerdown', (e) => e.preventDefault(), sig);
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); }, sig);
      if (b0.menu) menuButton(w, b, b0.fn); else b.addEventListener('click', (e) => b0.fn?.(b, e), sig);
      head.append(b);
      return b;
    };
    for (const b0 of o.buttons || []) btn(b0);
    if (o.onMenu) {
      const r = (b) => b.getBoundingClientRect();
      if (!o.noMenuBtn) btn({ id: 'menu', label: D.T.more, icon: dots(), menu: true, fn: (b, e) => o.onMenu({ x: r(b).left, y: r(b).bottom, anchor: b, why: 'button', event: e }) });
      // Правая кнопка по окну — то же меню; Shift или Option — меню Chrome (docs/STANDART.md, правило 13).
      box.addEventListener('contextmenu', (e) => {
        if (e.shiftKey || e.altKey) return;
        e.preventDefault();
        e.stopPropagation();
        if (alive(w.menu)) shut(w.menu);
        track(w, o.onMenu({ x: e.clientX, y: e.clientY, anchor: null, why: 'context', event: e }), null);
      }, sig);
    }
    w.setTitle = (t) => { w.title = String(t ?? ''); name.textContent = w.title; if (!o.titleData) box.setAttribute('aria-label', w.title); };
    head.addEventListener('dblclick', (e) => { if (!e.target.closest('.eo-hvw-light, .eo-win-btn')) maximize(w); }, sig);
    head.addEventListener('pointerdown', (e) => { if (!e.target.closest('.eo-hvw-light, .eo-win-btn')) gesture(w, e, ''); }, sig);
    for (const dir of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
      const g = D.el('div', { class: 'eo-hvw-rz', dataset: { dir } });
      g.addEventListener('pointerdown', (e) => gesture(w, e, dir), sig);
      box.append(g);
    }
    box.addEventListener('pointerdown', () => raise(w), { capture: true, ...sig });
    box.addEventListener('focusin', () => raise(w), sig);
    w.close = (why = 'api') => {
      if (wins.get(w.id) !== w) return;
      wins.delete(w.id);
      if (alive(w.menu)) shut(w.menu);
      w.dockEl?.removeAttribute('data-eo-win-min');
      ac.abort();
      w.offEsc?.();
      const gone = () => box.remove();
      if (why === 'stop') gone(); else box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D.motion().duration }).finished.then(gone, gone);
      try { o.onClose?.(why); } catch (err) { console.error('Darhanio: D.win onClose', w.id, err); }
    };
    w.api = {
      el: box, body, head,
      close: () => w.close('api'),
      collapse: (on = true, opt) => collapse(w, on !== false, opt),
      restore: () => { if (w.min) collapse(w, false); else raise(w); },
      raise: () => raise(w),
      setTitle: w.setTitle,
      rect: () => ({ ...w.rect }),
      size: (ww, hh, lim) => size(w, ww, hh, lim),
      place: (r) => placeOut(w, r),
      drag: (e, o2 = {}) => gesture(w, e, '', { dx: o2.dx, dy: o2.dy, esc: o2.esc }),
      maximize: (on) => maximize(w, on),
      isMin: () => w.min,
      isMax: () => !!w.max,
    };
    const saved = mem(w);
    const r0 = saved || o.rect || { l: innerWidth - 324, t: Math.max(60, innerHeight - 520), w: 300, h: 420 };
    wins.set(w.id, w);
    place(w, r0);
    if ((o.maximized ?? (saved?.max && !w.noMaxMem)) && !w.noMax) { w.max = { ...w.rect }; place(w, area()); }
    maxSync(w);
    document.body.append(box);
    raise(w);
    if (o.collapsed) collapse(w, true, { quiet: true }); // не o.min: min — нижний предел размера
    else D.popIn(box, 'win');
    w.opening = false;
    return w.api;
  }
  // «…» — три точки, как кнопка «Ещё» панели HTML (feat/html.js, HV_ICONS.more).
  const dots = () => D.el('svg', { viewBox: '0 0 24 24', width: 16, height: 16, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'aria-hidden': 'true' },
    D.el('path', { d: D.icon.pathD(['M3.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0', 'M10.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0', 'M17.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0']) }));
  // Слушатели — с первым окном, не при загрузке: пока окон нет, журнал шпиона без разницы (механизм без потребителей).
  let hooked = false;
  let nameSeq = 0; // id подписи окна с данными: aria-labelledby — имя окна из неё (translate="no" действует и на него)
  function hook() {
    if (hooked) return;
    hooked = true;
    signal.addEventListener('abort', D.on('lang', lightsLang));
    addEventListener('resize', () => { for (const w of wins.values()) place(w, w.max ? area() : w.rect); }, { signal });
    signal.addEventListener('abort', () => { for (const w of [...wins.values()]) w.close('stop'); });
  }
  D.win = { open: winOpen, layer };
})();
