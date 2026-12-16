// feat/html-win.js — плавающие окна HTML (hvw*): окно с файлом, колонки окон, номера окон слева, память во вкладке, Esc.
// Пила (tools/pila) из content.js: «42. HTML-файлы — просмотр рядом с чатом». Распил-2: не делили (ниже).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/39-html.css.
// Опоры: D.SEL, D.html, D.motion, D.shown, D.signal, D.t,
//   feat/html-2.js (D.hv.hvColsToggle, D.hv.hvSend, D.hv.hvIsHtml +8),
//   feat/html.js (D.hv.HV_TEXT, D.hv.hvBase, D.hv.hvIcon +3),
//   feat/html-panel.js (D.hv.hvOpen, D.hv.hv, D.hv.hvClose +1),
//   feat/uizoom.js (D.uizoom.hvZoomNext, D.uizoom.hvZoom, D.uizoom.uz), kit/win.js (D.win.open, D.win.layer),
//   kit/overlay.js (D.overlay.add, D.overlay.shown), kit/menu.js (D.menu.open, D.menu.shut),
//   kit/toast.js (D.ui.toast), feat/html-tiles-view.js (D.hv.hvt), feat/html-menu.js (D.hv.hvNewTab),
//   feat/html-monitor.js (D.hvMon.winBtn), feat/html-tiles.js (D.hv.hvTileAdd), feat/select.js (D.select.selCool),
//   core/loop.js (D.loop.chatSlot), feat/bookmarks-5.js (D.bm.bmBottom).
// Зовут: feat/html-tiles-view.js ×8, feat/ext.js ×7, feat/html-menu.js ×4, feat/uizoom.js ×3, feat/html-panel.js ×2,
//   feat/html-2.js ×2, feat/select.js ×2, feat/improve.js ×1, feat/ext-dock.js ×1, feat/ext-wbar.js ×1,
//   feat/ext-2.js ×1, feat/mods.js ×1, feat/mods-okno.js ×1, feat/mods-chat.js ×1, feat/nav-own.js ×1.
// Отдаёт D.hvw: hvWins, hvwLast, HVW_MIN, extWins, hvwPlace, hvwRaise, hvwClose, hvwTop, hvwMin, hvwArea, hvwMaxSync,
//   hvwZoom, hvwGesture, hvTear, hvToFloat, hvOpenWin, hvwByUrl, hvwMarks, hvwLayItems.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Зачем отдельно: окно HTML — своя подсистема поверх D.win (kit/win.js). feat/html.js — панель «Рядом с чатом», превью
//   в ленте, плитки и меню файла; здесь — всё, что живёт в плавающем окне. Сюда смотри за «окно HTML», «колонки окон»
//   («Разместить слева»), «номер окна слева», «Свернуть окна HTML», «Отобразить на мониторе», «окна после F5», «Esc у
//   окна», «окна расширений: жест и слой».
//   Распил-2 не делил: файл в норме (до 700 строк). Самая отдельная часть — раскладка колонками — около 110 строк
//   (мельче 150), а её состояние let hvwLay читают 7 функций вне неё и две пишут (hvwGone, hvwRestore): вынос — это
//   get/set через D.hvw вместо присваиваний, смена кода, а не перенос. Монитор, отрыв и номера — ещё мельче.
// Карта (сверху вниз):
//   - окно файла — hvFloat (D.win.open, кнопки шапки, правая кнопка по шапке — меню колонок окон), hvwEscMute; учёт
//     D.win — hvwSync, hvwHush, hvwChanged, hvwLayGesture, hvwGone; вид загрузки и ошибки — hvwState; место, слой,
//     закрыть, верхнее, свернуть, развернуть, масштаб — hvwPlace, hvwRaise, hvwClose, hvwTop, hvwMin, hvwArea,
//     hvwMaxSync, hvwZoom;
//   - окна расширений (feat/ext.js, своя запись extWins) — hvwGesture: двигать, тянуть края, Esc — прежнее место;
//   - открыть окно — hvTear (оторвать мышью плитку или превью), hvToFloat (панель просмотра → окно), hvOpenWin (щелчок
//     по ссылке, карточке, превью, плитке; уже открыт — наверх);
//   - память во вкладке — hvwSave, hvwRestore (после разбора файла, setTimeout); слушатели resize, blur, Esc (E13);
//   - «Отобразить на мониторе» — hvDisplays, hvwMonitor, hvwNoBack (background.js: darhanio:displays,
//     darhanio:open-on-display);
//   - номера окон в колонке слева — hvwTileOf, hvwByUrl, hvwMarks; кнопка «Свернуть / Развернуть окна HTML» под ними —
//     hvwAllSync, hvwAllToggle;
//   - колонки окон — hvwLayArea, hvwLayMax, hvwArrange, hvwLayOut, hvwOther, hvwLayDo, hvwLayItems (и для меню файла
//     в feat/html.js), hvwLayMenu;
//   - сообщения рамок (hvframe.js) у превью и окон — слушатель message в конце (у панели просмотра — свой в feat/html.js).
// Почему так:
//   - окно — общее D.win (kit/win.js, Р3.4 плана распила): место, жест, края, нижний предел 280 × 200, «свернуть» в свой
//     номер колонки слева, «развернуть», слой. Имена hvw* остались обёртками: их зовут feat/html.js, feat/uizoom.js,
//     feat/ext.js (окна расширений extFloat — своей записью extWins через hvwPlace, hvwGesture, hvwRaise); ext/calc.js
//     кладёт свою запись в extWins.
//   - память окон своя, во вкладке (sessionStorage; другая вкладка claude.ai — свои окна): darhanio.hv.wins — окна (файл,
//     место, слой z, масштаб, колонки текста, свёрнуто, развёрнуто, место до раскладки free), darhanio.hv.lay — колонки
//     окон адресами файлов, darhanio.hv.allmin — что свернула кнопка «Свернуть окна HTML». У D.win remember: false:
//     иначе у окна было бы две памяти места и после F5 они спорили бы.
//   - слой — общий счётчик D.win.layer: окно HTML, окно расширения и калькулятор поднимаются друг над другом щелчком.
//   - вид прежний: класс .eo-win с окна снят — поля шапки 12 и 6 и фон рамки от .eo-hvw (css/39-html.css), не от
//     css/69-win.css (10 и 10, прозрачный фон).
// Камни:
//   - Esc — свой E13 (docs/STANDART.md, п. 3.1): верхнее по слою из окон HTML и расширений, молчит при панели HTML, меню,
//     диалоге claude.ai, в поле. D.overlay (раньше по манифесту) этих условий и окон extFloat не знает — его win:<id> окна
//     HTML заменяем закрытой регистрацией (hvwEscMute) при открытии и в onRaise: D.win ставит её заново только в raise.
//   - свои вызовы D.win (раскладка, подъём после F5) — через hvwHush: onChange и onRaise их не учитывают дважды.
//   - запись окна (hvWins) — прежней формы: rect — геттер от D.win, min и max сверяет hvwSync (max — место до развёртывания,
//     для F5); после закрытия с причиной 'stop' (новая копия расширения) память не трогаем — окна поднимет новая копия.
//   - hvwLay и HVW_LAY_KEY объявлены ниже hvFloat и hvwSave (let и const): до конца разбора файла окно не открывать —
//     обращение к ним упадёт (TDZ). Поэтому окна после F5 поднимает setTimeout, а не код при загрузке.
//   - номера окон слева — кнопки колонки плиток D.hv.hvt (feat/html.js); окно знает свой номер по адресу файла (eoT.url),
//     не по id: номер переживает закрытие окна.
// Проверка: tools/test/zones/html/r3-okno.js (нижний предел, свернуть, вернуть, перенос за шапку, F5, поля шапки 12 и 6),
//   tools/test/zones/html/r-priyomka-okno.js, tools/test/zones/rasshireniya/r3-calc-sloi.js (слой с калькулятором);
//   прогон зон okna, html.
// Образец вызова:
//   D.hvw.hvOpenWin(found); // found — { url, name, path, kind: 'file' }; уже открыт — то же окно наверх
//   D.hvw.hvOpenWin(found, { r: prev.getBoundingClientRect(), k: 0.8 }); // окно на месте превью, масштаб превью
//   for (const it of D.hvw.hvwLayItems(() => D.hvw.hvwByUrl(url))) row(it.icon, it.label, it.run); // «Разместить слева…»
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, shown, signal } = D;
  const HVW_MAX = 8;
  const HVW_KEY = 'darhanio.hv.wins'; // sessionStorage: окна — своей вкладке, не всем вкладкам claude.ai

  /* П.4 — плавающие окна: «мышкой зажал, отодвинул… отдельно плавает… слева, справа, растянуть… вторую взял
     рядом». Отдельный лёгкий класс рядом с просмотром (hv не трогаем): шапка — имя (за неё тащат), «−» «+», колонки,
     «Рядом с чатом», «Новая вкладка», «✕»; края и углы тянут размер. Esc — закрыть окно, в котором фокус (общий Esc их не
     закрывает: он же останавливает ответ, а окна разложены надолго). Помним в sessionStorage — после F5 на местах. */
  const hvWins = new Map(); // id → { id, box, frame, msg, found, zoom, cols, rect, state }
  const hvwWas = new Map(); // адрес закрытого окна → { r, zoom } — его место, до 40 последних (hvwGone, hvOpenWin)
  let hvwSeq = 0;
  let hvwLast = '';
  const HVW_MIN = { w: 280, h: 200 };
  /* Окна расширений Darhanio (раздел 68): та же механика — hvwPlace, hvwGesture, hvwRaise; у окна свой
     нижний предел размера (w.lim) и своя запись места (w.save), в hvWins его не кладём (там только окна файлов). */
  const extWins = new Map(); // id → { id, ext: true, box, rect, max: null, lim, save, close }
  const hvwLim = (w) => w.lim || HVW_MIN;
  const hvwSaveOf = (w) => (w.save ? w.save() : hvwSave());
  /* Р3.4: окно — общее D.win (kit/win.js): место, слой, жест, края, нижний предел, «свернуть», «развернуть».
     Здесь — только своё окна HTML: рамка с файлом, кнопки шапки, раскладка колонками, память окон во вкладке
     (darhanio.hv.wins — своя, поэтому remember: false), свой Esc (E13). Запись w — прежней формы: box, rect, min, max. */
  function hvFloat(found, rect, st = {}) {
    if (!found?.url) { D.ui.toast(D.hv.HV_TEXT.nopath(found?.raw || found?.name || '')); return null; }
    if (hvWins.size >= HVW_MAX) { D.ui.toast(D.t('Сначала закрой одно из окон', 'Close one of the windows first')); return null; }
    const id = `w${++hvwSeq}`;
    const nm = found.name || D.hv.hvBase(found.path || found.url);
    const frame = document.createElement('iframe');
    frame.className = 'eo-hvw-frame';
    frame.title = nm;
    const msg = document.createElement('div');
    msg.className = 'eo-hv-msg';
    msg.setAttribute('role', 'status');
    const w = { id, frame, msg, found, zoom: Number(st.zoom) || 1, cols: Number(st.cols) || 1, state: 'loading', min: false, max: null, last: null, quiet: 0 };
    Object.defineProperty(w, 'rect', { get: () => w.win.rect(), enumerable: true });
    const q = (bid) => w.win.head.querySelector(`[data-eo-win-btn="${bid}"]`);
    const btn = (bid, label, fn, text) => ({ id: bid, label, icon: text == null ? D.hv.hvIcon(bid, 16) : null, text, fn: () => fn() });
    /* три кружка слева в шапке — у D.win; жёлтый — в свой номер колонки слева (dock), номера не видно — тает
       без плашки (hint: false).: меню раскладки — кнопкой в шапке и правой кнопкой по шапке. */
    w.win = D.win.open({
      id: `html:${id}`, title: nm, titleData: true, body: [frame, msg], rect: st.max?.w ? st.max : rect, maximized: !!st.max?.w,
      min: HVW_MIN, remember: false, hint: false, dock: () => { if (w.win?.isMin()) hvwMinFirst(D.hv.hvt); return hvwTileOf(w); }, // свёрнутое — номер наверх до полёта
      buttons: [
        btn('zout', D.hv.HV_TEXT.zout, () => hvwZoom(w, -1), '−'),
        btn('zin', D.hv.HV_TEXT.zin, () => hvwZoom(w, 1), '+'),
        btn('cols', D.hv.HV_TEXT.cols, () => D.hv.hvColsToggle(q('cols'), w.cols, (n) => { w.cols = n; D.hv.hvSend(frame, id, { cmd: 'cols', n }); hvwSave(); }, w.fit)),
        btn('lay', D.t('Окна колонками', 'Windows as columns'), () => hvwLayMenu(w, q('lay'))), // подпись — не путать с «Текст колонками»
        btn('side', D.hv.HV_TEXT.side, () => { hvwClose(w); D.hv.hvOpen(found, 'side'); }),
        btn('tab', D.hv.HV_TEXT.tab, () => D.hv.hvNewTab(found)),
        D.hvMon.winBtn(btn, found, () => hvwClose(w)), // «Второй экран» (feat/html-monitor.js)
        // только при двух мониторах и больше; значок — два экрана: просто экран — у «Второго экрана» рядом.
        { ...btn('monitor', D.t('Отобразить на мониторе', 'Show on display'), () => hvwMonitor(w, q('monitor'))), icon: D.hv.hvIcon('displays', 16) },
      ],
      onRaise: () => { hvwLast = id; hvwEscMute(w); if (!w.quiet) { hvwSave(); hvwMarks(); } },
      onChange: (why) => hvwChanged(w, why),
      onGesture: (kind, g) => hvwLayGesture(w, kind, g),
      onClose: (why) => hvwGone(w, why),
    });
    const box = w.win.el;
    w.box = box;
    hvwEscMute(w);
    // Вид прежний: поля шапки 12 и 6 и фон рамки — .eo-hvw (css/39-html.css), без отличий .eo-win (css/69-win.css).
    box.classList.remove('eo-win');
    box.setAttribute('aria-label', D.t(`Окно HTML: ${nm}`, `HTML window: ${nm}`));
    w.win.head.querySelector('.eo-hvw-name').title = found.path || found.url;
    for (const [bid, label, sym] of [['close', D.t('Закрыть окно', 'Close window'), '×'], ['min', D.t('Свернуть влево', 'Minimize to left'), '−'], ['max', '', '+']]) {
      const b = w.win.head.querySelector(`.eo-hvw-light[data-eo-hvw="${bid}"]`);
      b.textContent = sym; // знаки × − + видны при наведении, как в macOS
      if (label) { b.title = label; b.setAttribute('aria-label', label); }
    }
    for (const b of w.win.head.querySelectorAll('[data-eo-win-btn]')) b.dataset.eoHv = b.dataset.eoWinBtn;
    w.maxBtn = w.win.head.querySelector('.eo-hvw-light[data-eo-hvw="max"]');
    w.max = w.win.isMax() ? { ...st.max } : null;
    w.last = w.max ? { ...st.max } : w.win.rect();
    const cb = q('cols');
    if (!D.hv.hvIsHtml(found)) { cb.disabled = true; cb.title = D.hv.HV_TEXT.colsOnly; }
    w.win.head.addEventListener('contextmenu', (e) => {
      if (e.shiftKey || e.altKey || e.target.closest('button')) return;
      e.preventDefault();
      e.stopPropagation();
      hvwLayMenu(w, q('lay'));
    }, { signal });
    const mon = q('monitor');
    mon.hidden = true;
    hvDisplays().then((l) => { mon.hidden = hvMonHide(l); });
    // Монитор подключили или сняли при открытом окне — кнопка узнаёт при наведении на шапку (список помним 10 с).
    w.win.head.addEventListener('pointerenter', () => hvDisplays().then((l) => { mon.hidden = hvMonHide(l); }), { signal });
    // Нажатие в окне — его делает последним (масштаб клавишами, D.uizoom), даже если окно уже сверху и D.win не поднимает.
    box.addEventListener('pointerdown', () => { hvwLast = id; }, { capture: true, signal });
    hvWins.set(id, w);
    hvwLast = id;
    if (found.url && found.kind === 'file') D.hv.hvTileAdd(found, true); // открытый файл — и в колонку плиток, как у hvOpen
    hvwState(w, 'loading');
    hvwMarks();
    const src = D.hv.hvViewerSrc(found, id);
    if (src) D.hv.hvLoadCount(found.url, 'okno');
    if (src) frame.src = src; else hvwState(w, 'error', D.hv.HV_TEXT.noext);
    hvwSave();
    return w;
  }
  /* Esc окна HTML — свой E13 ниже (верхнее по слою из окон HTML и расширений; при открытой панели HTML, меню, диалоге
     claude.ai молчит), как до перехода. D.win ставит окну оверлей win:<id> (D.overlay раньше E13 по манифесту и про
     панель, диалоги и окна расширений extFloat не знает) — заменяем его закрытым при открытии и каждом подъёме. */
  function hvwEscMute(w) {
    w.escOff?.();
    w.escOff = D.overlay.add({ id: `win:html:${w.id}`, prio: 2040, isOpen: () => false, close: () => {} });
  }
  // Поля записи из D.win: свёрнуто, развёрнуто (max — место до развёртывания: его пишет hvwSave для F5).
  function hvwSync(w) {
    const mx = w.win.isMax();
    if (!mx) w.max = null; else if (!w.max) w.max = { ...(w.last || w.win.rect()) };
    if (!mx) w.last = w.win.rect();
    w.min = w.win.isMin();
  }
  // Свои вызовы D.win (раскладка, подъём после F5) — без учёта в onChange и onRaise: его ведёт вызвавший.
  function hvwHush(w, fn) {
    w.quiet++;
    try { fn(); } finally { w.quiet--; }
    hvwSync(w);
  }
  // Перемена от D.win (кружки, двойной щелчок, жест): учёт, как у прежних hvwMin и hvwMax.
  function hvwChanged(w, why) {
    hvwSync(w);
    if (w.quiet || !hvWins.has(w.id)) return;
    if (why === 'min') {
      if (!w.min) hvwLast = w.id;
      else if (hvwLast === w.id) hvwLast = hvwTop()?.id || '';
      if (hvwLay.includes(w.id)) hvwArrange();
      hvwMarks();
    } else if (why === 'max' && !w.max && hvwLay.includes(w.id)) hvwArrange(); // вернули колонку — на её место
    hvwSave();
  }
  /* Колонку потащили за шапку — она выходит из раскладки (остальные растягиваются) и берёт прежний размер, мышь — на
     той же доле шапки, как в macOS; потянули за край — выходит с тем же размером. До 3 px — колонка стоит. */
  function hvwLayGesture(w, kind, g) {
    if (kind === 'start') { w.gLay = hvwLay.includes(w.id) ? g.event.clientX : null; return undefined; }
    if (kind === 'end') { hvwSync(w); hvwSave(); return undefined; }
    if (w.gLay == null) return undefined;
    if (Math.abs(g.dx) <= 3 && Math.abs(g.dy) <= 3) return false;
    const x0 = w.gLay, f = w.free, r0 = g.r0;
    w.gLay = null;
    hvwLayOut(w);
    return !g.dir && f ? { l: x0 - Math.round(f.w * ((x0 - r0.l) / Math.max(1, r0.w))), t: r0.t, w: f.w, h: f.h } : undefined;
  }
  // Окно закрыто (кружок, Esc, hvwClose): из списка, раскладки и памяти. 'stop' — копия выгружается: память — новой копии.
  function hvwGone(w, why) {
    if (hvWins.get(w.id) !== w) return;
    hvWins.delete(w.id);
    w.escOff?.();
    if (why === 'stop') return;
    // место закрытого окна — открыть тот же файл снова на нём (hvOpenWin), пока жива вкладка.
    // Развёрнутое и разложенное колонками — его свободное место до этого (max, free).
    const r = w.free || w.max || w.last;
    if (r?.w) { hvwWas.delete(w.found.url); hvwWas.set(w.found.url, { r: { ...r }, zoom: w.zoom }); if (hvwWas.size > 40) hvwWas.delete(hvwWas.keys().next().value); }
    if (hvwLast === w.id) hvwLast = hvwTop()?.id || '';
    if (hvwLay.includes(w.id)) { hvwLay = hvwLay.filter((x) => x !== w.id); hvwArrange(); }
    hvwSave();
    hvwMarks();
  }
  function hvwState(w, state, text) {
    w.state = state;
    w.box.dataset.state = state;
    w.msg.replaceChildren();
    if (state === 'ok') return;
    const p = document.createElement('div');
    p.className = 'eo-hv-text';
    p.textContent = text || D.hv.HV_TEXT.loading;
    w.msg.append(p);
  }
  // Место и размер: не меньше 280×200, шапка в окне браузера (видно ≥ 40 px). Окно HTML — место D.win (развёрнутость
  // снимает), окно расширения (feat/ext.js, своя запись) — здесь.
  function hvwPlace(w, r) {
    if (w.win) { w.win.place(r); hvwSync(w); return; }
    const ww = Math.round(Math.min(innerWidth, Math.max(hvwLim(w).w, r.w)));
    const hh = Math.round(Math.min(innerHeight, Math.max(hvwLim(w).h, r.h)));
    const l = Math.round(Math.min(innerWidth - 40, Math.max(40 - ww, r.l)));
    const t = Math.round(Math.min(innerHeight - 36, Math.max(0, r.t)));
    w.rect = { l, t, w: ww, h: hh };
    Object.assign(w.box.style, { left: `${l}px`, top: `${t}px`, width: `${ww}px`, height: `${hh}px` });
  }
  /* Слой — общий счётчик D.win.layer (61…130, у потолка все .eo-hvw заново по порядку): окна HTML, расширений и D.win
     (калькулятор) встают друг над другом щелчком. Окно HTML поднимает D.win (учёт — в onRaise), окно расширения — здесь.
     Зовут: feat/ext.js (окна расширений — extMin при развороте, extFloat при открытии, щелчке и фокусе, api.raise),
     feat/html-tiles-view.js (плитка открытого окна). Калькулятор (ext/calc.js) кладёт свою запись в extWins, но
     поднимается своим D.win (api.raise → w.restore), hvwRaise не зовёт. */
  function hvwRaise(w) {
    if (!w.ext) hvwLast = w.id;
    if (w.win) { w.win.raise(); return; }
    if (D.win.layer(w.box) === null) return;
    hvwSaveOf(w); // слои помним — после перезагрузки сверху то же окно
  }
  function hvwClose(w) {
    if (hvWins.get(w.id) === w) w.win.close(); // учёт — hvwGone (onClose)
  }
  // Верхнее из видимых (не свёрнутых) окон — его закрывает Esc, его ярлык в панели отмечен.
  function hvwTop() {
    let top = null;
    for (const x of hvWins.values()) if (!x.min && (!top || (+x.box.style.zIndex || 0) > (+top.box.style.zIndex || 0))) top = x;
    return top;
  }
  /* Жёлтый кружок и ярлык в панели: свернуть (окно прячется, рамка с файлом жива — без перезагрузки) / показать наверху.
     «Свернуть» — общая D.win: окно улетает в свой номер в колонке слева (dock, как в Dock macOS); номера не видно —
     тает без плашки (hint: false). Учёт — hvwChanged. */
  function hvwMin(w, on) {
    if (!hvWins.has(w.id) || w.min === on) return;
    w.win.collapse(on);
  }
  // Зелёный кружок, двойной щелчок по шапке — D.win: на всё окно браузера и обратно на прежнее место.
  const hvwArea = () => ({ l: 0, t: 0, w: innerWidth, h: innerHeight });
  // Окно расширения (feat/ext.js); у окна HTML кнопку и data-max ведёт D.win.
  function hvwMaxSync(w) {
    if (w.win) return;
    w.box.toggleAttribute('data-max', !!w.max);
    const t = w.max ? D.t('Вернуть прежний размер', 'Restore size') : D.t('Развернуть', 'Maximize');
    w.maxBtn.dataset.eoTip = t; // подсказка как у родных (kit/toast.js) и как у D.win; title дал бы вторую, системную
    w.maxBtn.setAttribute('aria-label', t);
  }
  function hvwZoom(w, step, fine) {
    const next = D.uizoom.hvZoomNext(w.zoom, step, fine);
    if (next !== w.zoom) { w.zoom = next; D.hv.hvSend(w.frame, w.id, { cmd: 'zoom', z: next }); hvwSave(); }
    if (step) D.ui.toast(D.t(`Масштаб окна: ${Math.round(next * 100)}\u00a0%`, `Window zoom: ${Math.round(next * 100)}%`), 1200);
  }
  // Окна расширений (feat/ext.js; у окна HTML — жест D.win и hvwLayGesture): двигать (dir '') и тянуть размер (n, s, e, w
  // и углы); Esc во время жеста — вернуть прежнее место.
  function hvwGesture(w, e, dir) {
    if (e.button !== 0) return;
    e.preventDefault();
    hvwRaise(w);
    const el = e.currentTarget;
    try { el.setPointerCapture(e.pointerId); } catch {}
    let r0 = { ...w.rect };
    const [x0, y0] = [e.clientX, e.clientY];
    let inLay = hvwLay.includes(w.id);
    html.classList.add('eo-hvw-drag');
    const ac2 = new AbortController();
    const end = () => { ac2.abort(); html.classList.remove('eo-hvw-drag'); hvwSaveOf(w); };
    el.addEventListener('pointermove', (ev) => {
      const dx = ev.clientX - x0;
      const dy = ev.clientY - y0;
      if (w.max && (dx || dy)) { w.max = null; hvwMaxSync(w); } // сдвинул развёрнутое — оно снова обычное
      /* Колонку потащили за шапку — она выходит из раскладки (остальные растягиваются) и берёт прежний размер, мышь —
         на той же доле шапки, как в macOS; потянули за край — выходит с тем же размером. */
      if (inLay && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
        inLay = false;
        const f = w.free;
        hvwLayOut(w);
        if (!dir && f) r0 = { l: x0 - Math.round(f.w * ((x0 - r0.l) / Math.max(1, r0.w))), t: r0.t, w: f.w, h: f.h };
      }
      if (inLay) return;
      const r = { ...r0 };
      if (!dir) { r.l += dx; r.t += dy; }
      /* Край, который тянут, встаёт у края браузера и не ближе HVW_MIN к противоположному; противоположный край стоит
         на месте — размер считаем от него (без этого левый край уводил окно за экран, а правый уезжал). */
      const [R0, B0] = [r0.l + r0.w, r0.t + r0.h];
      const lim = hvwLim(w);
      if (dir.includes('e')) r.w = Math.min(Math.max(innerWidth, R0), Math.max(r0.l + lim.w, R0 + dx)) - r0.l;
      if (dir.includes('s')) r.h = Math.min(Math.max(innerHeight, B0), Math.max(r0.t + lim.h, B0 + dy)) - r0.t;
      if (dir.includes('w')) { r.l = Math.max(Math.min(0, r0.l), Math.min(R0 - lim.w, r0.l + dx)); r.w = R0 - r.l; }
      if (dir.includes('n')) { r.t = Math.max(Math.min(0, r0.t), Math.min(B0 - lim.h, r0.t + dy)); r.h = B0 - r.t; }
      hvwPlace(w, r);
    }, { signal: ac2.signal });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, end, { signal: ac2.signal });
    addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape') return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      hvwPlace(w, r0);
      end();
    }, { capture: true, signal: ac2.signal });
  }
  /* Оторвать окно: нажал (e — pointerdown) и повёл дальше 6 px — окно под мышью едет за ней до отпускания (жест D.win,
     api.drag; Esc — окно закрыть). size() — { w, h, dx, dy }: размер окна и где в нём мышь; torn(w) — окно создано. */
  // now — сдвиг, по которому вызывающий уже решил «отрываю» (номера «Файлы чата», hvtSide): окно сразу, без своего
  // порога — следующий сдвиг мог уйти в рамку просмотра рядом с номерами, и до страницы он не дойдёт.
  function hvTear(e, found, size, torn, st, now) {
    e.preventDefault(); // без выделения текста и фокуса при протяжке
    const [x0, y0] = [e.clientX, e.clientY];
    const ac2 = new AbortController();
    const go = (ev) => {
      ac2.abort();
      const s = size();
      const w = hvFloat(found, { l: ev.clientX - s.dx, t: ev.clientY - s.dy, w: s.w, h: s.h }, st);
      if (!w) return;
      torn?.(w);
      w.win.drag(ev, { dx: s.dx, dy: s.dy, esc: 'close' }); // конец жеста — запись места (hvwLayGesture 'end')
    };
    if (now) return go(now);
    addEventListener('pointermove', (ev) => {
      if (ev.pointerId !== e.pointerId || Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
      go(ev);
    }, { capture: true, signal: ac2.signal });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (ev) => { if (ev.pointerId === e.pointerId) ac2.abort(); }, { capture: true, signal: ac2.signal });
  }
  // «Плавающим окном» на панели просмотра: файл уходит в окно на месте панели, панель закрывается.
  function hvToFloat() {
    if (!D.hv.hv?.found || D.hv.hv.dirty) return;
    const r = D.hv.hv.box.getBoundingClientRect();
    if (hvFloat(D.hv.hv.found, { l: r.left + 24, t: r.top + 24, w: Math.min(r.width, innerWidth * 0.7), h: Math.min(r.height, innerHeight * 0.8) }, { zoom: D.uizoom.hvZoom() })) D.hv.hvClose();
  }
  function hvwSave() {
    // порядок — как у вкладок (порядок открытия), слой — отдельно (z): после перезагрузки вкладки не меняются местами.
    const list = [...hvWins.values()]
      .map((w) => ({ url: w.found.url, name: w.found.name, path: w.found.path || '', kind: w.found.kind, rect: w.rect, zoom: w.zoom, cols: w.cols, min: w.min, max: w.max, z: +w.box.style.zIndex || 0, free: w.free || null }));
    try { if (list.length) sessionStorage.setItem(HVW_KEY, JSON.stringify(list)); else sessionStorage.removeItem(HVW_KEY); } catch {}
    // Раскладка — адресами файлов (null — пустая половина), своей вкладке (sessionStorage), как и окна.
    const lay = hvwLay.map((id) => (id ? hvWins.get(id)?.found.url || null : null));
    try { if (lay.some(Boolean)) sessionStorage.setItem(HVW_LAY_KEY, JSON.stringify(lay)); else sessionStorage.removeItem(HVW_LAY_KEY); } catch {}
  }
  function hvwRestore() {
    let list = [];
    try { list = JSON.parse(sessionStorage.getItem(HVW_KEY) || '[]'); } catch {}
    if (!Array.isArray(list)) return;
    // Раскладку читаем до подъёма окон: каждое hvFloat сохраняет список, а с ним и пока пустую раскладку.
    let lay = [];
    try { lay = JSON.parse(sessionStorage.getItem(HVW_LAY_KEY) || '[]'); } catch {}
    const made = [];
    for (const x of list.slice(0, HVW_MAX)) {
      if (!x?.url || !x.rect) continue;
      const w = hvFloat({ url: x.url, name: x.name, path: x.path, kind: x.kind || 'file', raw: x.path || x.name }, x.rect, x);
      if (!w) continue;
      made.push([w, +x.z || 0, !!x.min]);
      if (x.free?.w) w.free = x.free;
    }
    // Слои — как были (старая запись без z — по порядку списка, она и шла по слоям); свёрнутые сворачиваем после:
    // D.win поднимает только видимое. Тихо: учёт — ниже, одним разом.
    if (made.some(([, z]) => z)) for (const [w] of made.slice().sort((a, b) => a[1] - b[1])) hvwHush(w, () => w.win.raise());
    for (const [w, , min] of made) if (min) hvwHush(w, () => w.win.collapse(true, { quiet: true }));
    if (Array.isArray(lay)) hvwLay = lay.map((u) => (u ? made.find(([w]) => w.found.url === u)?.[0].id || '' : null)).filter((id) => id !== '');
    hvwArrange();
    if (hvwLast && hvWins.get(hvwLast)?.min) hvwLast = hvwTop()?.id || '';
    hvwSave();
    hvwMarks();
  }
  // HV_ZOOMS (раздел ниже) объявлен позже — окна поднимаем после разбора скрипта.
  setTimeout(() => { if (!signal.aborted) hvwRestore(); });
  addEventListener('resize', () => hvwArrange(), { signal }); // место окон в экране держит D.win, здесь — колонки
  // Нажали внутрь окна — фокус ушёл в его рамку: поднять окно наверх.
  addEventListener('blur', () => setTimeout(() => {
    const a = document.activeElement;
    for (const w of hvWins.values()) if (w.frame === a && !w.min) hvwRaise(w);
  }), { signal });
  /* Esc закрывает верхнее окно (фокус в окне — его закрывает hvframe.js, состояние «esc»). Не трогаем Esc в поле
     ввода (claude.ai: остановить ответ), при открытом меню или окне claude.ai и при просмотре рядом (его Esc — выше). */
  addEventListener('keydown', (e) => {
    // cancelBubble — Esc уже взял обработчик раньше (меню тем закрывается своим stopPropagation и к нам приходит закрытым).
    if (e.key !== 'Escape' || e.defaultPrevented || e.cancelBubble || D.hv.hv || !(hvWins.size || extWins.size) || document.querySelector('.eo-ctx')) return;
    if ([...document.querySelectorAll('[role="menu"], [role="dialog"], [role="alertdialog"]')].some(D.overlay.shown)) return;
    if (e.target.closest?.(D.SEL.field)) return;
    // Окна расширений (раздел 68) — наравне с окнами файлов: закрывается верхнее из всех.
    let w = hvwTop();
    for (const x of extWins.values()) if (!x.box.hidden && !x.min && (!w || (+x.box.style.zIndex || 0) > (+w.box.style.zIndex || 0))) w = x;
    if (!w) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (w.ext) w.close(); else hvwClose(w);
  }, { capture: true, signal });
  /* «Отобразить на мониторе»: меню мониторов под кнопкой; выбрал —
     файл отдельным окном Chrome на этом мониторе, развёрнутым (background.js), плавающее окно закрывается. Список
     мониторов — у фона (system.display), помним 10 с. */
  /* Право system.display — необязательное (r7-magazin2, решение 5): нет его — списка нет (hvDispPerm = false), кнопку
     показываем по screen.isExtended (второй экран есть — без права), нажатие — ask: фон открывает окошко «Разрешить»
     (dispperm.html), дали — нажать ещё раз. */
  let hvDispAt = 0;
  let hvDispAsk = null;
  let hvDispPerm = true;
  function hvDisplays(fresh, ask) {
    if (!fresh && hvDispAsk && performance.now() - hvDispAt < 10000) return hvDispAsk;
    hvDispAt = performance.now();
    const msg = { type: 'darhanio:displays', ask: !!ask, lang: D.t('ru', 'en'), theme: html.dataset.eoTheme === 'light' ? 'light' : 'dark' };
    hvDispAsk = new Promise((res) => {
      try {
        chrome.runtime.sendMessage(msg, (r) => {
          if (!chrome.runtime.lastError && r?.ok) hvDispPerm = r.perm !== false;
          res(!chrome.runtime.lastError && r?.ok && Array.isArray(r.list) ? r.list : []);
        });
      } catch { res([]); }
    });
    return hvDispAsk;
  }
  const hvMonHide = (list) => (hvDispPerm ? list.length < 2 : screen.isExtended !== true);
  async function hvwMonitor(w, btn) {
    const list = await hvDisplays(true, true);
    if (!hvDispPerm) return; // окошко «Разрешить» открыл фон
    if (list.length < 2) { btn.hidden = true; D.ui.toast(D.t('Монитор один — показывать негде', 'Only one display')); return; }
    const { el: m } = D.menu.open({
      id: 'hvw-mon', anchor: btn, label: D.t('Отобразить на мониторе', 'Show on display'), cls: 'eo-cols-ctx', onClose: hvwNoBack(btn), items: list.map((d, i) => ({
        id: `mon${i + 1}`, icon: D.hv.hvIcon('monitor', 16),
        label: D.t(`Монитор ${i + 1}${d.name ? ` · ${d.name}` : ''} — ${d.w}×${d.h}${d.here ? ' (этот)' : d.primary ? ' (основной)' : ''}`, `Display ${i + 1}${d.name ? ` · ${d.name}` : ''} — ${d.w}×${d.h}${d.here ? ' (this one)' : d.primary ? ' (main)' : ''}`),
        run: () => {
          try {
            chrome.runtime.sendMessage({ type: 'darhanio:open-on-display', url: w.found.url, display: d.id, viewer: D.hv.HV_MD.test(w.found.path || w.found.url) }, (r) => {
              if (chrome.runtime.lastError || !r?.ok) { D.ui.toast(D.t('Не вышло открыть на мониторе', 'Couldn’t open on display')); return; }
              hvwClose(w);
            });
          } catch { D.ui.toast(D.hv.HV_TEXT.noext); }
        },
      })),
    });
    if (m) m.eoAnchor = null; // прокрутка где угодно закрывает меню (feat/viewer-2.js: без якоря — любая)
  }
  // Меню кнопок окна (монитор, колонки окон): выбор пункта фокус на кнопку не возвращает — как до движка D.menu
  // (меню убирала общая закрывалка, фокус уходил в body); Esc возвращает, как у всех меню движка.
  const hvwNoBack = (btn) => (why) => { if (why === 'pick' && document.activeElement === btn) btn.blur(); };
  /* Открыть HTML плавающим окном: клик по ссылке, карточке, превью в ленте и плитке. Уже открыт — то же
     окно наверх (свёрнутое — разворачивается); новое — по центру над чатом, каждое следующее сдвинуто лесенкой. */
  function hvOpenWin(found, at) {
    D.menu.shut();
    D.select.selCool(); // плашка группы не висит поверх открытого файла
    const old = [...hvWins.values()].find((x) => x.found.url === found.url);
    if (old) {
      if (old.min) hvwMin(old, false); else { hvwRaise(old); old.box.animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: D.motion(200).duration }); }
      return old;
    }
    /* щелчок по номеру, чьё превью только что было видно, — окно на месте
       превью (как щелчок по самому превью); закрытый раньше файл — на своём прежнем месте («открываются на том же месте»). */
    at ||= D.hv.hvpLastAt?.(found.url) || null;
    const was = !at?.r && hvwWas.get(found.url);
    if (was) return hvFloat(found, was.r, { zoom: was.zoom || D.uizoom.hvZoom() });
    /* открыли из превью — окно ровно на месте превью, шапка сверху над ним, масштаб превью
       (страница той же ширины, что в превью). */
    if (at?.r) {
      const { r } = at;
      const w = hvFloat(found, { l: r.left, t: r.top - 37, w: r.width, h: r.height + 37 }, { zoom: Math.round(at.k * 100) / 100 || D.uizoom.hvZoom() });
      const hh = w?.box.querySelector('.eo-hvw-head')?.offsetHeight;
      if (hh) { hvwPlace(w, { l: r.left, t: r.top - hh, w: r.width, h: r.height + hh }); hvwSave(); }
      return w;
    }
    const n = [...hvWins.values()].filter((x) => !x.min).length % 6;
    const ww = Math.round(Math.min(980, Math.max(HVW_MIN.w, innerWidth * 0.56)));
    const hh = Math.round(Math.min(innerHeight - 140, Math.max(HVW_MIN.h, innerHeight * 0.76)));
    /* r17: окно по центру ложилось на колонку «Файлы чата» и её кнопку — список было не открыть. Левый край —
       правее колонки номеров и кнопки (как hvwLayArea); не влезает справа — уже, но не уже HVW_MIN.w; целиком в окне. */
    let l = Math.round((innerWidth - ww) / 2) + n * 28;
    for (const e of [D.hv.hvt, D.uizoom.uz?.box]) {
      const x = e && !e.hidden ? e.getBoundingClientRect() : null;
      if (x?.width > 0 && x.right < innerWidth / 2 && x.right + 12 > l) l = Math.round(x.right + 12) + n * 28;
    }
    const w0 = Math.max(HVW_MIN.w, Math.min(ww, innerWidth - l - 12));
    l = Math.max(0, Math.min(l, innerWidth - w0 - 12));
    return hvFloat(found, { l, t: 60 + n * 28, w: w0, h: hh }, { zoom: D.uizoom.hvZoom() });
  }
  /* Вкладки окон — номера в колонке слева. У номера
     открытого окна — data-win: top — верхнее, open — открыто, min — свёрнуто (жёлтая точка). Щелчок по номеру — открыть
     или поднять, повторный (окно сверху) — свернуть; ✕ на номере — убрать номер и закрыть окно. Обновляется в общем
     цикле (STEPS) и сразу после действий с окнами. */
  const hvwTileOf = (w) => [...(D.hv.hvt?.children || [])].find((b) => b.eoT?.url === w.found.url) || null;
  const hvwByUrl = (url) => [...hvWins.values()].find((x) => x.found.url === url) || null;
  let hvwLayAt = '';
  function hvwMarks() {
    html.classList.toggle('eo-hvw-on', hvWins.size > 0);
    // Место под колонки поменялось (страница догрузилась после перезагрузки, открыли или свернули меню слева, сменили
    // вид шапки) — колонки встают заново.
    if (hvwLay.length) { const a = JSON.stringify(hvwLayArea()); if (a !== hvwLayAt) { hvwLayAt = a; hvwArrange(); } }
    if (!D.hv.hvt) return;
    const top = hvwTop();
    for (const b of D.hv.hvt.children) {
      const w = b.eoT && hvwByUrl(b.eoT.url);
      const st = !w ? '' : w.min ? 'min' : w === top ? 'top' : 'open';
      if ((b.dataset.win || '') === st) continue;
      if (st) b.dataset.win = st; else delete b.dataset.win;
      const t = b.eoT;
      b.setAttribute('aria-label', D.t(`${t.title || t.name}${st === 'min' ? ' — окно свёрнуто' : st ? ' — окно открыто' : ''}`, `${t.title || t.name}${st === 'min' ? ' — window minimized' : st ? ' — window open' : ''}`));
    }
    hvwMinFirst(D.hv.hvt);
    hvwAllSync();
  }
  /* номера свёрнутых окон — первыми в списке «Файлы чата», под ними тонкая
     черта (.eo-hvt-sep), ниже — остальные прежним порядком. Порядок самих номеров — порядок hvTiles (feat/html-tiles-view.js
     пересобирает список и ставит его заново); здесь только переставляем, и только когда порядок не тот: перестановка
     снимает фокус, его возвращаем. Свёрнутость — у D.win (isMin): в dock при сворачивании запись hvWins ещё не сверена. */
  function hvwMinFirst(box) {
    if (!box) return;
    const tiles = [...box.children].filter((b) => b.classList.contains('eo-hvt-tile'));
    if (tiles.length && tiles.every((b) => b.eoAt == null)) tiles.forEach((b, i) => { b.eoAt = i; }); // свежий список — его порядок
    tiles.sort((a, b) => (a.eoAt ?? 0) - (b.eoAt ?? 0));
    const isMin = (b) => !!(b.eoT && hvwByUrl(b.eoT.url)?.win.isMin());
    const mins = tiles.filter(isMin), rest = tiles.filter((b) => !isMin(b));
    let sep = box.querySelector(':scope > .eo-hvt-sep');
    if (mins.length && rest.length && !sep) {
      sep = document.createElement('div');
      sep.className = 'eo-hvt-sep';
      sep.setAttribute('role', 'separator');
    }
    const want = [...mins, ...(mins.length && rest.length ? [sep] : []), ...rest];
    if (sep && !want.includes(sep)) sep.remove();
    const now = [...box.children].filter((b) => b.classList.contains('eo-hvt-tile') || b === sep);
    if (want.length === now.length && want.every((b, i) => b === now[i])) return;
    const fe = box.contains(document.activeElement) ? document.activeElement : null;
    const end = [...box.children].find((b) => !want.includes(b)) || null; // кнопка «Свернуть окна HTML» — ниже номеров
    for (const b of want) box.insertBefore(b, end);
    if (fe && document.activeElement !== fe) fe.focus({ preventScroll: true });
  }
  /* под колонкой номеров — тихая кнопка вида лупы: свернуть все окна HTML в их номера;
     все свёрнуты — развернуть те, что свернула она (нет таких — все), прежним порядком слоёв. Окон нет — кнопки нет.
     Свёрнутость окон и список свёрнутых кнопкой — в sessionStorage, как сами окна: после F5 то же состояние. */
  const HVW_ALL_KEY = 'darhanio.hv.allmin';
  const HVW_ALL_ICON = (up) => '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"'
    + ` stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${up ? 'M6 10.5 10 6.5l4 4M6 14.5l4-4 4 4' : 'M6 5.5l4 4 4-4M6 9.5l4 4 4-4'}"/></svg>`;
  let hvwAllB = null;
  function hvwAllSync() {
    if (!D.hv.hvt) return;
    const wins = [...hvWins.values()];
    if (!wins.length) { if (hvwAllB?.isConnected) hvwAllB.remove(); return; }
    if (!hvwAllB) {
      hvwAllB = document.createElement('button');
      hvwAllB.type = 'button';
      hvwAllB.className = 'eo-hvt-all';
      hvwAllB.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); hvwAllToggle(); });
    }
    if (D.hv.hvt.lastElementChild !== hvwAllB) D.hv.hvt.append(hvwAllB);
    const c = D.uizoom.uz?.box.style.getPropertyValue('--eo-uz-c') || ''; // цвет значка — как у лупы (от кнопки панели claude.ai)
    if (hvwAllB.style.getPropertyValue('--eo-uz-c') !== c) { if (c) hvwAllB.style.setProperty('--eo-uz-c', c); else hvwAllB.style.removeProperty('--eo-uz-c'); }
    const up = wins.some((w) => !w.min);
    const st = up ? 'up' : 'down';
    if (hvwAllB.dataset.st === st) return;
    hvwAllB.dataset.st = st;
    hvwAllB.innerHTML = HVW_ALL_ICON(up);
    const tip = up ? D.t('Свернуть окна HTML', 'Minimize HTML windows') : D.t('Развернуть окна HTML', 'Restore HTML windows');
    hvwAllB.title = tip;
    hvwAllB.setAttribute('aria-label', tip);
  }
  function hvwAllToggle() {
    const wins = [...hvWins.values()];
    const open = wins.filter((w) => !w.min);
    if (open.length) {
      try { sessionStorage.setItem(HVW_ALL_KEY, JSON.stringify(open.map((w) => w.found.url))); } catch {}
      for (const w of open) hvwMin(w, true);
      return;
    }
    let urls = [];
    try { urls = JSON.parse(sessionStorage.getItem(HVW_ALL_KEY) || '[]'); } catch {}
    try { sessionStorage.removeItem(HVW_ALL_KEY); } catch {}
    const back = wins.filter((w) => Array.isArray(urls) && urls.includes(w.found.url));
    // Нижние слои первыми — верхним встаёт то, что было верхним до сворачивания.
    for (const w of (back.length ? back : wins).sort((a, b) => (+a.box.style.zIndex || 0) - (+b.box.style.zIndex || 0))) hvwMin(w, false);
  }
  /* Раскладка колонками. hvwLay — окна слева
     направо (null — пустая половина). Колонки ровные, на всю высоту ленты: от колонки номеров до правого края колонки чата,
     от шапки чата до низа (поле ввода под колонкой чата — над ним). «Разместить слева/справа» — окно на половину, на
     другой — соседняя колонка или верхнее другое окно; «Добавить слева/справа» — ещё одна колонка с этого края
     (на 1440 px — до 3, на 2560–3440 px — до 4–6; уже 360 px колонка не бывает). Закрыл или свернул колонку — остальные
     растягиваются; потащил колонку за шапку — она снова плавает прежнего размера. Раскладка — своей вкладке
     (sessionStorage, вместе с окнами). */
  const HVW_LAY_KEY = 'darhanio.hv.lay';
  const HVW_COL_MIN = 360;
  let hvwLay = [];
  function hvwLayArea() {
    const col = D.loop.chatSlot()?.[1] || document.querySelector('.epitaxy-chat-panel'); // видимая колонка, не первая
    const cr = col && shown(col) ? col.getBoundingClientRect() : null;
    const ok = cr && cr.width > 240;
    let l = ok ? cr.left : 0;
    const r = ok ? cr.right : innerWidth;
    let t = ok ? cr.top : 0;
    let b = ok ? cr.bottom : innerHeight;
    const over = (x) => x && x.height > 0 && x.right > l + 1 && x.left < r - 1;
    const ti = document.querySelector(SEL.title)?.getBoundingClientRect();
    if (over(ti) && ti.bottom < t + 120) t = Math.max(t, ti.bottom);
    // Колонка номеров (вкладки окон) и лупа — левее колонок, не под ними.
    for (const e of document.querySelectorAll('.eo-hvt:not([hidden]), .eo-uz:not([hidden])')) {
      const x = e.getBoundingClientRect();
      if (x.width > 0 && x.left < l + 90 && x.right > l - 90) l = Math.max(l, x.right + 6);
    }
    const p = document.querySelector(SEL.prompt)?.getBoundingClientRect();
    if (over(p) && p.top > t + 240) b = Math.min(b, p.top - 8);
    return { l: Math.round(l), t: Math.round(t + 6), w: Math.round(r - l - 6), h: Math.round(b - t - 12) };
  }
  const hvwLayMax = (a = hvwLayArea()) => Math.max(2, Math.floor(a.w / HVW_COL_MIN));
  function hvwArrange() {
    // Окна, которых нет, — из раскладки; пустая половина остаётся, только пока окно одно.
    hvwLay = hvwLay.filter((id) => id === null || hvWins.has(id));
    const real = hvwLay.filter(Boolean);
    if (!real.length) hvwLay = [];
    else if (real.length > 1 && hvwLay.length > real.length) hvwLay = real;
    for (const w of hvWins.values()) w.box.toggleAttribute('data-lay', hvwLay.includes(w.id) && !w.max);
    // Свёрнутые колонки места не занимают; развёрнутое из колонки стоит на всё окно, его место — пустое.
    const slots = hvwLay.filter((id) => id === null || !hvWins.get(id).min);
    if (slots.some(Boolean)) {
      const a = hvwLayArea();
      const n = slots.length;
      slots.forEach((id, i) => {
        const w = id && hvWins.get(id);
        if (!w || w.max) return;
        const x0 = a.l + Math.round((i * a.w) / n);
        const x1 = a.l + Math.round(((i + 1) * a.w) / n);
        hvwPlace(w, { l: x0 + (i ? 3 : 0), t: a.t, w: x1 - x0 - (i ? 3 : 0) - (i < n - 1 ? 3 : 0), h: a.h });
      });
    }
    hvwSave();
  }
  // Окно — из раскладки: снова плавает (keep — на месте, иначе прежнего размера и места).
  function hvwLayOut(w, keep = true) {
    if (!hvwLay.includes(w.id)) return;
    hvwLay = hvwLay.filter((x) => x !== w.id);
    if (!keep && w.free) hvwPlace(w, w.free);
    w.free = null;
    hvwArrange();
  }
  // Верхнее другое видимое окно — сосед для «Разместить», когда раскладки ещё нет.
  const hvwOther = (w) => [...hvWins.values()].filter((x) => x !== w && !x.min).sort((a, b) => (+b.box.style.zIndex || 0) - (+a.box.style.zIndex || 0))[0] || null;
  function hvwLayDo(w, how) {
    if (!hvWins.has(w.id)) return;
    // Свёрнутое — показать, развёрнутое — обычным, через D.win тихо (место раздаст hvwArrange).
    const plain = (x) => { if (x.min) hvwHush(x, () => x.win.collapse(false, { quiet: true })); if (x.max) hvwHush(x, () => x.win.maximize(false)); };
    plain(w);
    const into = (x) => { if (!hvwLay.includes(x.id) && !x.max) x.free = { ...x.rect }; plain(x); };
    const was = hvwLay.filter((id) => id && id !== w.id);
    if (how === 'left' || how === 'right') {
      // Половина: сосед — первая другая колонка раскладки или верхнее другое окно; остальные колонки снова плавают.
      const mate = (was.length && hvWins.get(how === 'left' ? was[0] : was[was.length - 1])) || hvwOther(w);
      for (const id of was) { const x = hvWins.get(id); if (x && x !== mate) { hvwLay = hvwLay.filter((y) => y !== id); if (x.free) hvwPlace(x, x.free); x.free = null; } }
      into(w);
      if (mate) into(mate);
      hvwLay = how === 'left' ? [w.id, mate?.id || null] : [mate?.id || null, w.id];
    } else {
      // Ещё колонка с края; раскладки нет — она начинается с верхнего другого окна.
      let lay = hvwLay.filter((id) => id !== w.id);
      if (!lay.some(Boolean)) { const o = hvwOther(w); lay = o ? [o.id] : []; if (o) into(o); }
      const max = hvwLayMax();
      const real = lay.filter(Boolean).length;
      if (real + 1 > max) { D.ui.toast(D.t(`Больше ${max} колонок здесь не влезает — закрой или сверни одну`, `No room for more than ${max} columns — close or minimize one`)); return; }
      into(w);
      if (how === 'addLeft') { if (lay[0] === null) lay[0] = w.id; else lay.unshift(w.id); }
      else if (lay[lay.length - 1] === null) lay[lay.length - 1] = w.id; else lay.push(w.id);
      hvwLay = lay;
    }
    hvwArrange();
    for (const id of hvwLay) { const x = id && hvWins.get(id); if (x) hvwRaise(x); }
    hvwRaise(w);
    hvwMarks();
  }
  const HVW_LAY_ITEMS = () => [['left', D.t('Разместить слева', 'Place left'), 'layL'], ['right', D.t('Разместить справа', 'Place right'), 'layR'], ['addLeft', D.t('Добавить слева', 'Add left'), 'addL'], ['addRight', D.t('Добавить справа', 'Add right'), 'addR']];
  // пункты раскладки — для меню окна (ниже) и меню файла (hvMenu, feat/html.js): { id, icon, label, run }
  function hvwLayItems(getW) {
    return HVW_LAY_ITEMS().map(([how, label, icon]) => ({ id: how, icon: D.hv.hvIcon(icon, 16), label, run: () => { const w = getW(); if (w) hvwLayDo(w, how); } }));
  }
  function hvwLayMenu(w, btn) {
    const { el: m } = D.menu.open({ id: 'hvw-lay', anchor: btn, label: D.t('Колонки окон', 'Window columns'), cls: 'eo-cols-ctx', onClose: hvwNoBack(btn), items: [
      ...hvwLayItems(() => w),
      hvwLay.includes(w.id) && { id: 'out', icon: D.hv.hvIcon('float', 16), label: D.t('Вернуть плавающим', 'Make floating'), run: () => hvwLayOut(w, false) },
    ] });
    if (m) m.eoAnchor = null; // прокрутка где угодно закрывает меню (feat/viewer-2.js: без якоря — любая)
  }
  // Сообщения рамок превью (id p…) и окон (w…); у панели просмотра — свой обработчик выше.
  addEventListener('message', (e) => {
    const d = e.data;
    if (!e.isTrusted || !D.hv.hvExt || e.origin !== D.hv.hvExt || d?.darhanio !== 'hv' || typeof d.id !== 'string') return;
    const live = D.hv.hvpLives.get(d.id);
    const o = D.hv.hv?.id === d.id ? D.hv.hv : hvWins.get(d.id);
    // У уже закрытого превью остаётся только запоздалая ошибка (hvpIdUrl ниже).
    if ((o || live) && (!e.source || e.source !== (o || live).frame.contentWindow)) return;
    // Колонки: сколько влезает и сколько показано — у панели и у окна.
    if (d.state === 'fit') {
      if (o) D.hv.hvColsFit(o, Number(d.fit) || 1, Number(d.cols) || 1, o === D.hv.hv ? D.hv.hvColsN() : o.cols);
      return;
    }
    if (d.state === 'error' && D.hv.hv?.id === d.id && D.hv.hv.found?.kind === 'file') { D.hv.hvpMarkBad(D.hv.hv.found.url, d.code); return; }
    if (!live && d.state === 'error' && D.hv.hvpIdUrl.has(d.id)) { D.hv.hvpMarkBad(D.hv.hvpIdUrl.get(d.id), d.code); D.hv.hvpIdUrl.delete(d.id); return; }
    if (live) {
      if (d.state !== 'ok' && d.state !== 'error') return;
      D.hv.hvpIdUrl.delete(d.id); // ответ пришёл, пока превью живо: запоздалой ошибки по этому ид не будет — карта не растёт
      live.box.dataset.state = d.state;
      live.opt.onState?.(d.state, d.code);
      return;
    }
    const w = hvWins.get(d.id);
    if (!w) return;
    if (d.state === 'bg') return D.hv.hvBgSet(w.box, d.code); // подложка рамки — фон файла (css/39-html.css)
    if (d.state === 'esc') return hvwClose(w);
    if (d.state === 'down') return D.bm?.bmBottom(); // Shift+↓ с фокусом в файле — лента на дно
    if (d.state === 'ok') {
      hvwState(w, 'ok');
      if (w.zoom !== 1) D.hv.hvSend(w.frame, w.id, { cmd: 'zoom', z: w.zoom });
      if (D.hv.hvIsHtml(w.found)) D.hv.hvSend(w.frame, w.id, { cmd: 'cols', n: w.cols });
      return;
    }
    if (d.state === 'blocked') return hvwState(w, 'error', D.t('Сайт не даёт показать себя в окне — открой его новой вкладкой.', 'This site can’t be shown in a window — open it in a new tab.'));
    if (d.state === 'error') {
      hvwState(w, 'error', d.code === 'missing' ? D.hv.HV_ERR.missing(w.found.path || '') : d.code === 'http' ? D.hv.HV_ERR.http(Number(d.text) || 0) : D.hv.HV_ERR[d.code] || D.hv.HV_ERR.bad); // http — r23-ssylki
      // Пустой или сломанный файл (broken, empty) — не «нет файла»: его превью и следующее открытие пробуем снова.
      if (w.found.kind === 'file' && d.code !== 'broken' && d.code !== 'empty') D.hv.hvpMarkBad(w.found.url, d.code);
    }
  }, { signal });
  D.hvw = {
    hvWins, get hvwLast() { return hvwLast; }, HVW_MIN, extWins, hvwPlace, hvwRaise, hvwClose, hvwTop, hvwMin,
    hvwArea, hvwMaxSync, hvwZoom, hvwGesture, hvTear, hvToFloat, hvOpenWin, hvwByUrl, hvwMarks, hvwLayItems,
  };
})();
