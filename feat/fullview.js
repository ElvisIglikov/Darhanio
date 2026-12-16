// feat/fullview.js — полный просмотр ответа: полоски и кнопки панели.
// Пила (tools/pila) из content.js: «53. Полный просмотр ответа — полоски 1 …».
//
// Разделы: 53. Полный просмотр ответа — полоски 1 и 7 и кнопки панелей, 06.12.20….
// Стили: css/52-fullview.css, css/56-limits.css.
// Опоры: D.KEYS, D.SEL, D.html, D.on, D.qsAll, D.qsStill, D.sidePane, D.signal, D.t,
//   feat/dock.js (D.dock.enabled, D.dock.KEY, D.dock.SIDE_KEY +5),
//   feat/ext-dock.js (D.ext.widgetsClose, D.ext.widgetIn, D.ext.widgetTop),
//   feat/dock-tablet.js (D.tablet.tabletFocus, D.tablet.tabletOpen, D.tablet.dragUntil),
//   core/loop.js (D.loop.schedule, D.loop.chatSlot), core/store.js (D.store.get, D.store.set),
//   core/store-2.js (D.store.lookPut), feat/context.js (D.context.activityButton), feat/dock-2.js (D.dock.rowNeed),
//   kit/cols.js (D.cols.promptAlign), feat/pole-menu.js (D.pole.fit), kit/overlay.js (D.overlay.shown),
//   feat/html-panel.js (D.hv.hv), feat/video.js (D.video.vid), feat/video-feed.js (D.vfeed.vfEsc),
//   feat/modes.js (D.modes.mh), core/ns.js (D.input.kbFocus).
// Зовут: feat/dock.js ×2, feat/themes-more.js ×2, feat/dock-6.js ×2, feat/dock-tablet.js ×2, feat/ovf.js ×2,
//   feat/dock-2.js ×1, feat/viewer-5.js ×1, core/loop.js ×1, core/loop-2.js ×1, feat/ochered.js ×1.
// Отдаёт D.fullview: fullPage, setFull, sideFull, toggleLayout, fullView, pmin, setPmin, ownOpen, escGuardOn,
//   setEscGuard, turnBusy.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - полный просмотр ответа: полоска над полем прячет шапку и низ, полоска 7 возвращает всё; перенос фишки
//     прежнего приложения.
//   - кнопки панелей: скрыть левую, скрыть правую, перенести правую вниз — контент на весь экран.
//   - режим — свой у окна, не перетягивается с окна в окно.
// Камни:
//   - вид — CSS 53 по классу html.eo-full (ключ darhanio.full), узлы claude.ai не переносим.
//   - подписи «Боковая панель / Side panel» и «Панель активности / Activity panel»: по-русски обе кнопки зовутся
//     «боковыми» — различаем по подписи точно (SIDE_SEL).
//   - ступень «ноль» выходила только полоской 7, а её нет — сохранённая '2' становится '1'.
// Проверка: tools/test/zones/pole/ (strelka*.js); подробно — docs/resheniya/pole.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, sidePane, signal } = D;

  /* ───────────── 53. Полный просмотр ответа — полоски 1 и 7 и кнопки панелей, 06.12.2026 ─────────────
     Поле и шапка — высота 0, не display:none (черновик и фокус живы). Полоска 1 — на верхней кромке рамки
     поля (в высоком поле сбоку это тянулка, раздел 1: щелчок без сдвига — режим), полоска 7 — у нижнего края окна (в режиме
     она одна и возвращает всё). Класс html.eo-full, ключ darhanio.full; вид — CSS 53 по классу, узлы claude.ai не переносим.
     Кнопки шапки в режиме — столбиком справа сверху, как левая колонка (12px от края, верх 8, шаг 34): 2 «Боковая панель»,
     3 «Панель активности» (сбоку — «Темы»), 4 «Поделиться», 5 ⌄, 6 папка. Выход: полоска 7, Esc, кнопка 2. Карточка
     разрешения, текст или файл в поле режим не выключают — поле раскрывается само (раздел 54).
     При поле сбоку кнопка 2 (и ⌘.) — тот же полный
     просмотр: правая панель уходит вместе с полем (родную не закрываем — вкладки файлов целы). Кнопка 3 — поле снизу ↔ сбоку
     (как ⌥⇧E): при поле снизу под кнопкой 2, при поле сбоку — левее неё в строке кнопок. Подсказка левой кнопки — «Левая
     панель» (по-русски обе звались «боковыми»). */
  const FULL_KEY = 'darhanio.full';
  const SIDE_SEL = 'button[aria-label="Боковая панель"], button[aria-label="Side panel"]';
  const fullPage = () => /^\/code\/session_/.test(location.pathname);
  // Состояние вкладки в памяти: localStorage общий, а режим одной вкладки не должен переключать другие.
  // Ступени: '1' — строка (шапки нет, внизу одна строка: поле + модель), '2' — ноль (только полоска 7).
  // режим — во
  // вкладке (sessionStorage): в общем localStorage после обновления расширения (reviveTabs) все окна брали режим того,
  // где его меняли последним. Старый общий ключ убираем.
  try { localStorage.removeItem(FULL_KEY); } catch {}
  const fullSaved = (() => { try { return sessionStorage.getItem(FULL_KEY); } catch { return null; } })();
  let fullStep = /^[12]$/.test(fullSaved) ? fullSaved : null;
  // «ноль» выходил только полоской 7 — её нет. r23-polnyi: '2' — это «Весь экран», выход — его кнопка, ⌘⇧. и Esc;
  // r26-ves-ekran: и в нём поле ввода строкой (eo-row), не в ноль.
  let fullOn = !!fullStep;
  // Кнопка 2 и полоска 7 входят в последнюю ступень (при поле сбоку — в строку, setFull); «Весь экран» последней не бывает.
  let fullLast = '1';
  let fullAnimT = 0;
  let fullBackT = 0;
  let fbar1 = null;
  let fbar7 = null;
  let fvSide = null;
  let lay = null;
  if (fullOn && fullPage()) html.classList.add('eo-full', 'eo-row'); // перезагрузка в режиме — сразу полный вид, без мигания шапки
  function setFull(on, step) {
    on = !!on && fullPage();
    // r29-ves-ekran: выход из «Весь экран» любым путём (кнопка 2 и её копия «Вернуть всё», ⌘., правый край) —
    // как его повторное нажатие: вид до входа (setRead), не обычный. Вида до нет (F5 в режиме) — обычный, как ниже.
    if (!on && readBack && readOn()) return setRead(false);
    // При поле сбоку полоски 1 в обычном виде нет (на её месте тянулка): вход кнопкой 2, ⌘., полоской 7 или тянулкой —
    // всегда в «строку», иначе из «ноля» в «строку» не вернуться. Поле снизу — в последнюю ступень.
    const dockIn = on && !html.classList.contains('eo-full') && html.classList.contains('eo-dock');
    step = on ? step || (dockIn ? '1' : fullLast) : null;
    if (on === html.classList.contains('eo-full') && step === fullStep) return;
    if (on !== html.classList.contains('eo-full')) setPmin(false); // свёрнутое поле — только в своём виде
    if (!on && html.classList.contains('eo-full')) D.ext.widgetsClose(); // r7-esc: окна виджетов уходят вместе с рейкой
    const sc = document.querySelector('.epitaxy-chat-panel [data-epitaxy-behind-title-bar="scroller"]');
    const atEnd = !!sc && sc.scrollHeight - sc.scrollTop - sc.clientHeight < 48;
    if (fullStep === '2' && step !== '2') sbBack(); // вышли из «Весь экран» (кнопкой, Esc, кнопкой 2) — левая панель как была
    fullOn = on;
    fullStep = step;
    if (step === '1') fullLast = step;
    try { if (on) sessionStorage.setItem(FULL_KEY, step); else sessionStorage.removeItem(FULL_KEY); } catch {}
    // Выход при поле сбоку: правая панель возвращается 0,2 с — раздел 1 её не перемеряет, шапка и поле ждут на прежних местах.
    if (!on) {
      html.classList.add('eo-full-back');
      clearTimeout(fullBackT);
      fullBackT = setTimeout(() => { html.classList.remove('eo-full-back'); D.loop.schedule(); }, 320);
    }
    html.classList.add('eo-full-anim');
    clearTimeout(fullAnimT);
    fullAnimT = setTimeout(() => { html.classList.remove('eo-full-anim'); D.loop.schedule(); }, 320); // перемерить полоску 7 и колонки
    html.classList.toggle('eo-full', on);
    html.classList.toggle('eo-row', !!step); // r26-ves-ekran: поле ввода в режиме не прячется — и в «Весь экран» строкой
    if (on) D.tablet.tabletFocus(true); // в режиме фокус в поле — диктовать, не трогая мышь
    // Лента стояла внизу — стоит внизу и во время анимации, и после.
    if (atEnd) {
      const t0 = performance.now();
      const pin = () => { sc.scrollTop = sc.scrollHeight; if (performance.now() - t0 < 380) requestAnimationFrame(pin); };
      pin();
    }
    D.loop.schedule();
  }
  /* r23-simmetriya: лента по центру при
     любой правой панели. CSS 53 (r23-bystro) даёт слоту чата всю ширину, соседям — потолок 0, но важный класс ширины
     claude.ai (важное правило слоя Tailwind сильнее нашего важного без слоя) его перебьёт — проба на стенде: слой
     «width: 48% !important» — панель чата 0..691 из 1440. В режиме панель чата не дотянулась до правого края окна больше
     чем на 2 px — те же значения в стиль узла с приоритетом (его не перебивает никакое правило страницы); выход из режима
     или другой слот — прежние значения. flex плиток не трогаем: его пишет заморозка правой плитки (dock-6.js wpinPut).
     замер и
     слот — видимой колонки (D.loop.chatSlot), не первые в документе (первая колонка бывает скрытой: «дотянулась» не
     замечалось, закреплялся скрытый слот); другой слот или другие соседи (claude.ai пересоздал плитки, слот правой
     панели стал слотом чата и нёс потолок 0 соседа) — прежнее снимаем целиком и закрепляем заново. */
  const slotPin = new Map(); // узел → { свойство: [значение, приоритет] до нашей записи }
  let pinSlot = null, pinSibs = []; // закреплённые слот и его соседи
  const SLOT_PIN = { width: '100%' }, SIB_PIN = { 'min-width': '0px', 'max-width': '0px' };
  function pinPut(e, vals) {
    let old = slotPin.get(e);
    if (!old) slotPin.set(e, (old = {}));
    for (const [k, v] of Object.entries(vals)) {
      if (e.style.getPropertyValue(k) === v && e.style.getPropertyPriority(k) === 'important') continue;
      if (!(k in old) || e.style.getPropertyPriority(k) !== 'important') old[k] = [e.style.getPropertyValue(k), e.style.getPropertyPriority(k)]; // claude.ai переписал — его новое
      e.style.setProperty(k, v, 'important');
    }
  }
  function pinOff() {
    for (const [e, old] of slotPin) for (const [k, [v, p]] of Object.entries(old)) { if (v) e.style.setProperty(k, v, p); else e.style.removeProperty(k); }
    slotPin.clear();
    pinSlot = null; pinSibs = [];
  }
  // full — режим, cs — [слот, колонка] видимой колонки чата (D.loop.chatSlot), chat — её рамка этого кадра. Во время
  // перехода (eo-full-anim) не меряем: панель ещё едет.
  function slotFit(full, cs, chat) {
    if (!full) { if (slotPin.size) pinOff(); return; }
    if (html.classList.contains('eo-full-anim')) return;
    const short = chat?.width > 0 && chat.right < document.documentElement.clientWidth - 2;
    if (!slotPin.size && !short) return; // CSS 53 держит — узлы не ищем
    const slot = cs?.[0] || null, sibs = [];
    for (let s = slot?.nextElementSibling; s; s = s.nextElementSibling) sibs.push(s);
    if (slotPin.size && (slot !== pinSlot || sibs.length !== pinSibs.length || sibs.some((s, i) => s !== pinSibs[i]))) { pinOff(); if (!short) return; }
    if (!slot) return;
    pinSlot = slot; pinSibs = sibs;
    pinPut(slot, SLOT_PIN);
    for (const s of sibs) pinPut(s, SIB_PIN);
  }
  signal.addEventListener('abort', () => {
    pinOff();
    html.classList.remove('eo-full', 'eo-full-anim', 'eo-full-back', 'eo-row', 'eo-open');
    for (const n of ['--eo-fv-c', '--eo-fv-f']) html.style.removeProperty(n);
    document.querySelectorAll('.eo-fbar, .eo-fv-side, .eo-lay, .eo-fs').forEach((x) => x.remove());
  });
  // Кнопка 2 (раздел 5 зовёт до своего «человек скрыл панель»): при поле сбоку и в режиме — вход и выход, родное нажатие гасим.
  function sideFull(e) {
    if (!fullPage() || (!html.classList.contains('eo-full') && !html.classList.contains('eo-dock'))) return false;
    e.preventDefault();
    e.stopImmediatePropagation();
    setFull(!html.classList.contains('eo-full'));
    return true;
  }
  // Кнопка 3 и ⌥⇧E: поле снизу ↔ сбоку. Вниз — пустую правую панель (без вкладок файлов) закрываем: «перенести вниз».
  function toggleLayout() {
    const toSide = !D.dock.enabled();
    setPmin(false); // свёрнутое поле — только в своём виде (внизу — в ноль, в панели — в строку)
    D.store.lookPut(toSide ? { [D.dock.KEY]: '1', [D.dock.SIDE_KEY]: null } : { [D.dock.KEY]: '0' }); // включили перенос — снова держим правую панель открытой; вид окна
    if (!toSide && D.dock.sideOpen() && !D.dock.stripHasTab(sidePane())) D.dock.sideButton()?.click();
    D.loop.schedule();
  }
  /* r23-polnyi, «Весь экран»: одна кнопка в шапке, правее «Оформления», и ⌘⇧. — ступень '2' (шапка и
     правая панель — в ноль, CSS 53; поле — строкой, r26-ves-ekran ниже) и свёрнутая левая панель. Выход — та же кнопка, ⌘⇧., Esc,
     кнопка 2: прежняя ступень и левая панель, если её свернули мы и человек её между тем не трогал (как просмотр HTML,
     html-panel.js hvSbFold). Режим — свой у вкладки (sessionStorage) и переживает перезагрузку; левую панель
     claude.ai помнит сам, метку «свернули мы» держим рядом. */
  D.SEL.add('pole', {
    paneActs: '[data-pane-actions]', // кнопки шапки правой панели (r25-poloska: «Весь экран» — за её кнопкой)
    sbHide: 'button:is([aria-label="Скрыть боковую панель"], [aria-label="Hide sidebar"], [aria-label="Close sidebar"])',
    sbShow: 'button:is([aria-label="Показать боковую панель"], [aria-label="Show sidebar"], [aria-label="Open sidebar"])',
  });
  const SB_KEY = 'darhanio.fullSb';
  D.KEYS.add('pole', { [SB_KEY]: { where: 'session' } });
  let sbOurs = D.store.get(SB_KEY) === '1';
  const sbMark = (on) => { sbOurs = on; D.store.set(SB_KEY, on ? '1' : null); };
  function sbFold() {
    const b = document.querySelector(SEL.sbHide);
    if (!b?.getClientRects().length) return; // свёрнута или шторка узкого окна — не трогаем
    b.click();
    sbMark(true);
  }
  function sbBack() {
    if (!sbOurs) return;
    sbMark(false);
    document.querySelector(SEL.sbShow)?.click();
  }
  addEventListener('click', (e) => { if (sbOurs && e.isTrusted && e.target.closest?.(`${SEL.sbHide}, ${SEL.sbShow}`)) sbMark(false); }, { capture: true, signal });
  const readOn = () => fullOn && fullStep === '2' && html.classList.contains('eo-full');
  /* r26-ves-ekran (снимки 1213-012012-193 — так, 1213-012118-194 — не так: «скрывает панели
     все. И левую, и правую… но поле ввода никогда не скрывается… не хочу, чтобы открывалось как на 194-м, потому что
     слишком широкое поле… из любого места… открывается, как на 193-м… Потом повторно… всё возвращается к тому виду, в
     котором было»): качелька. Вход из любого вида (обычный, ⌘., поле сбоку, свёрнутое) — левая и правая панели прочь,
     поле — строкой по краям текста ленты; черновик или скрины в поле — строка свёрнута (раскрытое поле — снимок 194).
     Вид до входа — в памяти страницы, не в настройках: ступень полного просмотра и свёрнутость поля; левую панель вернёт
     sbBack, место поля (снизу или сбоку) «Весь экран» не меняет. После перезагрузки вида до нет — выход в обычный. */
  let readBack = null;
  function setRead(on) {
    if (on === readOn() || (on && !fullPage())) return;
    if (on) {
      readBack = { step: fullOn ? fullStep : null, pmin };
      sbFold();
      setFull(true, '2');
      const st = pminState();
      if (st.text || st.files) setPmin(true);
    } else {
      const b = readBack || { step: null, pmin: false };
      readBack = null;
      setFull(!!b.step, b.step || undefined);
      setPmin(b.pmin);
    }
  }
  addEventListener('keydown', (e) => {
    if (!e.isTrusted || !e.metaKey || !e.shiftKey || e.ctrlKey || e.altKey || e.code !== 'Period' || !fullPage()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    setRead(!readOn());
  }, { capture: true, signal });
  // Значок: уголки наружу — «весь экран», внутрь — «обычный вид» (16 px, как кружка «Не засыпать»).
  function fsIcon(on) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    const at = { width: 16, height: 16, viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' };
    for (const [k, v] of Object.entries(at)) svg.setAttribute(k, v);
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', on
      ? 'M7.5 3v3A1.5 1.5 0 0 1 6 7.5H3M17 7.5h-3A1.5 1.5 0 0 1 12.5 6V3M12.5 17v-3a1.5 1.5 0 0 1 1.5-1.5h3M3 12.5h3A1.5 1.5 0 0 1 7.5 14v3'
      : 'M3 7.5v-3A1.5 1.5 0 0 1 4.5 3h3M12.5 3h3A1.5 1.5 0 0 1 17 4.5v3M17 12.5v3a1.5 1.5 0 0 1-1.5 1.5h-3M7.5 17h-3A1.5 1.5 0 0 1 3 15.5v-3');
    svg.append(p);
    return svg;
  }
  let fsBtn = null;
  // Кнопка — копия «Оформления» (вид родных кнопок шапки), сразу за «Панелью активности», к которой привязано и оно:
  // при «Не засыпать» кружка встаёт между ними, кнопка не сдвигается; в режиме — в столбике шапки справа сверху.
  // r25-poloska: кнопка —
  // сразу за кнопкой правой панели: в шапке чата, в шапке панели (поле сбоку — она там) или за её копией в столбике
  // режима (.eo-fv-side); кнопки панели нет — за «Панелью активности», как было.
  function fsAnchor(act, end, full) {
    if (full) return end?.querySelector(`${SIDE_SEL}, .eo-fv-side`) || act;
    const sb = D.dock.sideButton();
    return sb && (end?.contains(sb) || sb.closest(SEL.paneActs)) ? sb : act;
  }
  function fsView(page, end, full) {
    const act = page ? D.context.activityButton() : null;
    const src = act?.closest(SEL.title) ? act.parentElement?.querySelector(':scope > .eo-theme') : null;
    if (!src) { if (fsBtn?.isConnected) fsBtn.remove(); return; }
    if (!fsBtn || fsBtn.dataset.cls !== src.className) {
      fsBtn?.remove();
      fsBtn = src.cloneNode(true);
      for (const a of [...fsBtn.attributes]) if (!['type', 'class', 'data-cds', 'data-cds-icon-only', 'data-cds-ghost'].includes(a.name)) fsBtn.removeAttribute(a.name);
      fsBtn.dataset.cls = src.className;
      fsBtn.classList.replace('eo-theme', 'eo-fs');
      fsBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); setRead(!readOn()); });
    }
    const at = fsAnchor(act, end, full);
    if (fsBtn.previousElementSibling !== at) at.after(fsBtn);
    const on = readOn();
    const st = `${on}${D.t('', 'e')}`; // язык сменили без перезагрузки — подписи тоже
    if (fsBtn.dataset.on === st) return;
    fsBtn.dataset.on = st;
    const icon = fsBtn.querySelector(SEL.bmIcon) || fsBtn;
    icon.replaceChildren(fsIcon(on));
    fsBtn.setAttribute('aria-pressed', String(on));
    fsBtn.setAttribute('aria-label', on ? D.t('Обычный вид', 'Exit full screen') : D.t('Весь экран', 'Full screen'));
    fsBtn.dataset.eoTip = on ? D.t('Обычный вид (Esc)', 'Exit full screen (Esc)') : D.t('Весь экран (⌘⇧.)', 'Full screen (⌘⇧.)');
  }
  const LAY_ICON = (toSide) => '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" ' +
    'stroke-linejoin="round" aria-hidden="true"><path d="M5 4h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z' +
    // «вниз» — рамка окна и в ней внизу поле ввода (вытянутая плашка), без линии над ним.
    // Рамка и черта — одним path (r22-ikonki: пересечения не ярче); штрихи «поля» — свой path: концы круглые.
    (toSide ? ' M12.5 4.5v11"/><path d="M14 9h1.5M14 11h1.5" stroke-linecap="round"/>' : ' M6.875 10.75h6.25a1.375 1.375 0 0 1 0 2.75h-6.25a1.375 1.375 0 0 1 0-2.75z"/>') + '</svg>';
  function fullBar(n) {
    const b = document.createElement('div');
    b.className = 'eo-fbar';
    b.dataset.eoBar = n;
    b.addEventListener('pointerdown', (e) => { if (e.button === 0) e.preventDefault(); }); // фокус из поля не уводим
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const full = html.classList.contains('eo-full');
      if (n === 1) setFull(true, full ? '2' : '1');
      else setFull(!full);
    });
    document.body.append(b);
    return b;
  }
  const place = (el, x, y, title) => {
    const st = el.style;
    if (st.left !== `${x}px`) st.left = `${x}px`;
    if (st.top !== `${y}px`) st.top = `${y}px`;
    if (el.dataset.eoTip !== title) el.dataset.eoTip = title; // подсказка как у родных (kit/toast.js)
    if (el.hidden) el.hidden = false;
  };
  /* WF2 09.12 (Г5б, шаги кадра): поле ввода — из памяти D.qsAll (узлы вне ленты; сброс — когда такие приходят или уходят),
     не поиском по документу: поле в DOM после ленты, и querySelector обходил всю ленту на каждый кадр и каждую клавишу
     (на lenta-4000 — десятки тысяч узлов). matches — класс .epitaxy-chat-panel могли снять без прихода узлов; в памяти
     пусто — прежний поиск (как sync.js, header.js). */
  const promptEl = () => D.qsAll(SEL.prompt).find((e) => e.isConnected && e.matches(SEL.prompt)) || document.querySelector(SEL.prompt);
  function fullView() {
    const page = fullPage();
    const want = page && fullOn;
    if (want !== html.classList.contains('eo-full')) html.classList.toggle('eo-full', want); // ушли со страницы сессии и вернулись
    if (want !== html.classList.contains('eo-row')) html.classList.toggle('eo-row');
    const full = want;
    const row = full; // r26-ves-ekran: в режиме поле всегда строкой («ноля» без поля больше нет)
    // Сначала проверяем свёртку, чтобы планшет раскрыл поле с новым снимком в том же кадре.
    const prompt = promptEl();
    const files = page && pmin && prompt ? pminCheck(prompt) : 0;
    D.tablet.tabletOpen(full);
    const bar = document.querySelector(SEL.title);
    const end = bar?.querySelector('.epitaxy-titlebar-end');
    const card = prompt?.querySelector('[data-cds-part="composer-card"]') || prompt?.querySelector(':scope > div > [data-cds-part]');
    const c = card?.getBoundingClientRect();
    const cs = D.loop.chatSlot(); // видимая колонка, не первая в документе
    const chat = (cs?.[1] || document.querySelector('.epitaxy-chat-panel'))?.getBoundingClientRect();
    const dock = html.classList.contains('eo-dock');
    slotFit(full, cs, chat); // лента по центру при любой правой панели (r23-simmetriya)

    // Полоски. 1 — по центру верхней кромки рамки поля (в высоком поле сбоку её место у тянулки); 7 — у нижнего края окна,
    // по оси поля, в режиме — по оси колонки чата.
    // полоски 1 и 7 пока не
    // показываем — режим остаётся за кнопкой 2 (⌘.) при поле сбоку, выход — Esc и кнопка 2. Вернуть — SHOW_FBARS = true.
    const SHOW_FBARS = false;
    const show1 = SHOW_FBARS && page && (!full || row) && !(dock && html.classList.contains('eo-tall')) && c?.width > 100;
    // В «строке» поле у самого низа: полоски не заходят на рамку (щелчок по кромке поля не сворачивает и не выходит) —
    // 1 целиком над рамкой, 7 не выше её нижнего края (низ полоски уходит за окно, линия видна).
    const rowLine = row && !html.classList.contains('eo-open') && c?.width > 100;
    if (show1) place(fbar1 ||= fullBar(1), Math.round(c.left + c.width / 2 - 40), Math.round(c.top - (rowLine ? 10 : 5)),
      row ? D.t('Только чтение (Esc — вернуть)', 'Read only (Esc to exit)') : D.t('Режим чтения', 'Reading mode'));
    else if (fbar1 && !fbar1.hidden) fbar1.hidden = true;
    const ax = full ? (chat?.width ? chat.left + chat.width / 2 : null) : c?.width > 100 ? c.left + c.width / 2 : null;
    if (SHOW_FBARS && page && ax !== null) place(fbar7 ||= fullBar(7), Math.round(ax - 40), rowLine ? Math.max(innerHeight - 10, Math.ceil(c.bottom)) : innerHeight - 10,
      full ? D.t('Вернуть поле (Esc)', 'Show message box (Esc)') : D.t('Режим чтения', 'Reading mode'));
    else if (fbar7 && !fbar7.hidden) fbar7.hidden = true;

    // Кнопка 2 в режиме при поле сбоку живёт в спрятанной правой панели — в колонке её копия (вид — её классы и значок).
    const native = end?.querySelector(SIDE_SEL);
    if (full && end && !native) {
      const src = document.querySelector('[data-testid="side-panel-toggle"]') || document.querySelector(SIDE_SEL);
      if (!fvSide) {
        fvSide = document.createElement('button');
        fvSide.type = 'button';
        fvSide.setAttribute('aria-label', D.t('Вернуть всё', 'Restore all'));
        fvSide.dataset.eoTip = D.t('Вернуть всё (⌘. или Esc)', 'Restore all (⌘. or Esc)');
        fvSide.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); setFull(false); });
      }
      if (src && fvSide.dataset.cls !== src.className) { fvSide.dataset.cls = src.className; fvSide.className = `${src.className} eo-fv-side`; fvSide.innerHTML = src.innerHTML; }
      if (fvSide.parentElement !== end) end.append(fvSide);
    } else if (fvSide?.isConnected) fvSide.remove();
    if (full && end) {
      // Номер места галочки ⌄ и папки в колонке — после видимых кнопок группы (их бывает разное число: нет «Поделиться» и т. п.).
      // Считаем по высоте группы (место — 28 + 6 px, CSS 52), не по детям: кнопки бывают и в обёртке (div с несколькими) —
      // счёт детей давал 1, и «•••» вставало на вторую кнопку столбика.
      const eh = end.getBoundingClientRect().height;
      const n = eh > 0 ? Math.round((eh + 6) / 34)
        : [...end.children].filter((x) => { const s = getComputedStyle(x); return s.display !== 'none' && s.position !== 'absolute'; }).length;
      // r23-bystro: папка — сразу под группой, «•••» — под папкой (папки нет — «•••» на её месте).
      const folder = bar.querySelector('.eo-folder');
      const vf = String(n), vc = String(n + (folder ? 1 : 0));
      if (html.style.getPropertyValue('--eo-fv-c') !== vc) html.style.setProperty('--eo-fv-c', vc);
      if (html.style.getPropertyValue('--eo-fv-f') !== vf) html.style.setProperty('--eo-fv-f', vf);
    }

    // Кнопка 3 — поле снизу ↔ сбоку. Снизу — под кнопкой 2 (зеркально лупе слева), сбоку — в строке кнопок левее кнопки 2.
    // Правая панель открыта (Changes/Files) — кнопки 2 в шапке чата нет, она в шапке панели; под ней — свои кнопки панели
    // (Changes settings), потому кнопка 3 — в строке шапки панели левее её кнопок (как при поле сбоку).
    // кнопку 3 пока
    // не показываем; переключение остаётся по ⌥⇧E. Вернуть — SHOW_LAY = true (значок уже перерисован).
    const SHOW_LAY = false;
    // WF2 09.12: кнопки нет — её опоры не ищем и не меряем (поиск по документу и чтение рамки на каждом кадре впустую).
    const group = SHOW_LAY && dock ? bar?.querySelector('[data-eo-tb-end]') : null;
    const src = SHOW_LAY ? native || document.querySelector('[data-testid="side-panel-toggle"]') : null;
    const s = src && !dock ? src.getBoundingClientRect() : null;
    if (SHOW_LAY && page && !full && src && (group || s?.width)) {
      if (!lay) {
        lay = document.createElement('button');
        lay.type = 'button';
        lay.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); toggleLayout(); });
      }
      if (lay.dataset.cls !== src.className) { lay.dataset.cls = src.className; lay.className = `${src.className} eo-lay`; }
      const toSide = !D.dock.enabled();
      if (lay.dataset.side !== String(toSide)) {
        lay.dataset.side = String(toSide);
        lay.innerHTML = LAY_ICON(toSide);
        lay.setAttribute('aria-label', toSide ? D.t('Поле — вправо', 'Message box right') : D.t('Поле — вниз', 'Message box below'));
      }
      if (group) {
        if (lay.parentElement !== group) group.append(lay);
        for (const k of ['left', 'top']) if (lay.style[k]) lay.style[k] = '';
        if (lay.dataset.eoTip !== D.t('Поле — вниз (⌥⇧E)', 'Message box below (⌥⇧E)')) lay.dataset.eoTip = D.t('Поле — вниз (⌥⇧E)', 'Message box below (⌥⇧E)');
        if (lay.hidden) lay.hidden = false;
      } else {
        if (lay.parentElement !== document.body) document.body.append(lay);
        const head = native ? null : [...src.closest('.grid')?.querySelectorAll('button') || [src]].map((b) => b.getBoundingClientRect()).filter((r) => r.width && Math.abs(r.top - s.top) < 4);
        const x = head ? Math.min(s.left, ...head.map((r) => r.left)) - 32 : s.left;
        place(lay, Math.round(x), Math.round(head ? s.top : s.bottom + 6), toSide ? D.t('Поле — вправо (⌥⇧E)', 'Message box right (⌥⇧E)') : D.t('Поле — вниз (⌥⇧E)', 'Message box below (⌥⇧E)'));
      }
    } else if (lay && !lay.hidden) lay.hidden = true;
    fsView(page, end, full);
    pminView(c, page ? prompt : null, files);
    fullTips();
  }
  // Подсказки claude.ai: левая кнопка — «Левая панель» (по-русски обе звались «боковой панелью»); кнопка 2 при поле
  // сбоку и в режиме — что она теперь делает.
  // WF2 09.12 (Г5б): подсказка — из памяти D.qsAll (claude.ai ставит её в портал вне ленты): поиск [role="tooltip"] по
  // документу шёл на каждый кадр и каждую клавишу, хотя подсказки почти всегда нет (0,62 мс на круг lenta-4000).
  function fullTips() {
    // своя подсказка .eo-imp-tip (improve.js) после первого показа остаётся скрытой в body — её не берём (ревью 10.12)
    const tip = D.qsAll('[role="tooltip"]').find((e) => e.isConnected && !e.matches('.eo-imp-tip, [hidden]'));
    if (!tip) return;
    tipSpot(tip);
    let label = null;
    if (document.querySelector('[data-testid="sidebar-compact-trigger"]:hover')) label = D.t('Левая панель', 'Left panel');
    else if (document.querySelector('[data-testid="side-panel-toggle"]:hover') && (html.classList.contains('eo-dock') || html.classList.contains('eo-full')))
      label = html.classList.contains('eo-full') ? D.t('Вернуть поле', 'Show message box') : D.t('Режим чтения', 'Reading mode');
    if (!label) return;
    const w = document.createTreeWalker(tip, NodeFilter.SHOW_TEXT);
    for (let t; (t = w.nextNode());) {
      if (!t.textContent.trim()) continue;
      if (t.textContent !== label) t.textContent = label;
      break;
    }
  }
  // Подсказки кнопок шапки левой панели (скрыть панель, Claude/Code) claude.ai ставит снизу — на первый пункт «New».
  // Место ищем свободное: снизу как есть → снизу за краем панели (у всех кнопок шапки одно) → справа от кнопки; занято —
  // если под подсказкой другая кнопка, ссылка или заголовок. Двигаем translate самой подсказки (обёртку claude.ai двигает
  // своим transform).
  // Поле сбоку (eo-dock): у кнопок шапки правой панели («⋯» чата, режим чтения) под кнопкой — поле ввода или виджет
  // (r9-shapka2): место — слева от кнопки или над ней, снизу — нет. Кнопки шапки по DOM — частью в колонке чата
  // (сдвинуты к панели), частью в её плитке, поэтому панель — по месту: плитка не чата под кнопкой.
  const TIP_HIT = 'a, button, [role="tab"], [role="radio"], [role="button"], h1, h2, input, [contenteditable="true"]';
  function tipSpot(tip) {
    let side = document.querySelector(SEL.sideHover), right = false;
    let panel = side?.closest(SEL.sidePanel);
    if (!side && html.classList.contains('eo-dock') && (side = document.querySelector(':is(button, a, [role="button"]):hover'))) {
      const q = side.getBoundingClientRect(), cx = q.left + q.width / 2;
      panel = [...document.querySelectorAll(`${SEL.tileSlot}:not([data-eo-chatslot])`)].find((t) => { const r = t.getBoundingClientRect(); return r.width && cx >= r.left && cx <= r.right; });
      right = !!panel;
    }
    const sb = panel?.getBoundingClientRect();
    const a = sb && side.getBoundingClientRect();
    const was = tip.dataset.eoTipXy || '';
    const [ox, oy] = was ? was.split(',').map(Number) : [0, 0];
    if (!a || a.top - sb.top > (right ? 120 : 60)) { if (was) { tip.style.translate = ''; delete tip.dataset.eoTipXy; } return; }
    const r = tip.getBoundingClientRect();
    const w = r.width, h = r.height, x0 = r.left - ox, y0 = r.top - oy;
    // Не помеха: ссылки в тексте ленты за краем панели и надпись «N% week» (единственная ссылка шапки левой панели; подсказка ненадолго ложится на текст);
    // кнопки (лупы, закладки, переключатель), поля и пункты («New») — помеха.
    const out = (e) => { const q = e.getBoundingClientRect(); return right ? q.right <= sb.left : q.left >= sb.right; };
    const els = [...document.querySelectorAll(TIP_HIT)].filter((e) => !e.contains(side) && !side.contains(e) && !tip.contains(e)
      && !(e.tagName === 'A' && (out(e) || e.closest(SEL.sideTop))))
      .map((e) => e.getBoundingClientRect()).filter((q) => q.width && q.height);
    const hitAt = (x, y) => els.find((q) => q.left < x + w && q.right > x && q.top < y + h && q.bottom > y);
    const free = (x, y) => x >= 0 && y >= 0 && x + w <= innerWidth && y + h <= innerHeight && !hitAt(x, y);
    // Места — у самой кнопки: снизу как есть (левая панель), справа и слева на той же высоте, сверху (правая); за краем
    // панели — только для кнопки у края. Сбоку занято соседом (кнопка «Code» между «Claude» и колонкой луп) — сразу за
    // ним в ту же сторону. Из свободных — ближнее к кнопке; свободных нет — как есть.
    const mid = a.top + (a.height - h) / 2;
    const spots = right ? [[a.left - 6 - w, mid], [x0, a.top - 5 - h]] : [[x0, y0], [a.right + 6, mid], [a.left - 6 - w, mid], [sb.right + 8, y0]];
    for (const dir of right ? [-1] : [1, -1]) {
      let sx = dir > 0 ? a.right + 6 : a.left - 6 - w;
      for (let i = 0, q; i < 4 && (q = hitAt(sx, mid)); i++) sx = dir > 0 ? q.right + 6 : q.left - 6 - w;
      spots.push([sx, mid]);
    }
    const gap = ([sx, sy]) => Math.max(0, sx - a.right, a.left - sx - w) + Math.max(0, sy - a.bottom, a.top - sy - h);
    const [x, y] = spots.filter(([sx, sy]) => free(sx, sy)).sort((p, q) => gap(p) - gap(q))[0] || [x0, y0];
    const xy = `${Math.round(x - x0)},${Math.round(y - y0)}`;
    if (xy === was || (!was && xy === '0,0')) return;
    tip.dataset.eoTipXy = xy;
    tip.style.translate = xy === '0,0' ? '' : xy.replace(',', 'px ') + 'px';
  }
  /* Над рамкой поля — полоска «Свернуть»: поле с плашками и строкой модели
     уходит в высоту 0 (CSS 53, html.eo-pmin; не display:none — черновик и фокус живы), шапка остаётся; внизу окна по оси
     колонки чата — полоска «Развернуть», Esc — то же. Поле раскрывается само, когда оно нужно: карточка разрешения, файл
     тащат в окно, новый файл или новый текст в поле (Dictator вставил, человек печатает). Помним во вкладке
     (sessionStorage), только на странице сессии и не в полном просмотре.: вместо полоски — одна строка (ниже). */
  const PMIN_KEY = 'darhanio.pmin';
  /* r21-hvosty2: свёрнутое помним вместе с черновиком на момент сворачивания — { text, files } (было '1'): после F5
     claude.ai возвращает черновик и скрины позже первого кадра, тот же черновик поле не раскрывает; новое — только
     добавленное человеком. '1' (старая запись) — черновик берём с первого кадра, как было. */
  const pminSaved = D.store.get(PMIN_KEY, { json: true });
  let pminWas = typeof pminSaved?.text === 'string' && pminSaved.files >= 0 ? pminSaved : null;
  let pmin = !!pminWas || pminSaved === 1;
  let pminRestoring = !!pminWas;
  let pminAnimT = 0;
  /* r27-svernut: ask — карточка
     разрешения в ленте. Раскрывала свёрнутое, пока она есть: с карточкой «Свернуть» и «⌄» не сворачивали вовсе (щелчок —
     и поле тут же обратно, скрины мелькали). Теперь, как скрины и текст, раскрывает только новая — появившаяся после
     сворачивания. */
  const pminState = (prompt = promptEl()) => {
    return { text: prompt?.querySelector(SEL.pm)?.textContent.trim() || '', files: prompt?.querySelectorAll(SEL.promptTiles).length || 0,
      ask: !!D.qsStill('.epitaxy-chat-panel .epitaxy-approval-card') }; // без обхода ленты на каждую клавишу
  };
  function pminCheck(prompt) {
    const now = pminState(prompt);
    if (performance.now() < D.tablet.dragUntil ||
      (pminWas && (now.ask && !pminWas.ask || now.files > pminWas.files || (now.text && now.text !== pminWas.text)))) setPmin(false);
    else if (pminWas && pminWas.ask && !now.ask) pminWas.ask = false; // r27-svernut: та карточка ушла — следующая раскроет
    else if (pminWas && now.files === pminWas.files && now.text === pminWas.text) pminRestoring = false;
    // После отправки или удаления запоминаем уменьшившийся черновик. Иначе первый следующий
    // снимок скрывался за прежним числом. Пока F5 возвращает плитки по одной, ждём весь набор.
    else if (!pminRestoring) {
      pminWas = now;
      D.store.set(PMIN_KEY, now);
    }
    return pmin ? now.files : 0;
  }
  function setPmin(on) {
    on = !!on;
    if (on === pmin) return;
    const sc = document.querySelector('.epitaxy-chat-panel [data-epitaxy-behind-title-bar="scroller"]');
    const atEnd = !!sc && sc.scrollHeight - sc.scrollTop - sc.clientHeight < 48;
    pmin = on;
    pminRestoring = false;
    pminWas = on ? pminState() : null;
    D.store.set(PMIN_KEY, pminWas);
    html.classList.add('eo-pmin-anim');
    clearTimeout(pminAnimT);
    pminAnimT = setTimeout(() => { html.classList.remove('eo-pmin-anim'); D.loop.schedule(); }, 320);
    if (!on) html.classList.remove('eo-pmin', 'eo-pline', 'eo-pline-row'); // вид включит pminView (schedule) — по месту поля
    // Лента стояла внизу — стоит внизу и во время анимации (как setFull).
    if (atEnd) {
      const t0 = performance.now();
      const pin = () => { sc.scrollTop = sc.scrollHeight; if (performance.now() - t0 < 380) requestAnimationFrame(pin); };
      pin();
    }
    D.loop.schedule();
  }
  /* Заменяет кнопку в углу рамки и плашку внизу окна.
     Раскрытое поле: «Свернуть» — галочка вниз сразу за «+», там же, где «Развернуть» в свёрнутом;
     класс берём у кнопки правой группы claude.ai (↵, микрофон) — цвет, размер и подсветка при наведении родные.
     Свёрнутое — везде одна строка (html.eo-pline, CSS 53): «+», за ним галочка вверх «Развернуть» и значок скринов с
     числом (щелчок — тоже развернуть), текст одной строкой, справа ↵ и микрофон; Esc и щелчок по строке — развернуть. */
  const PMIN_ICON = (up, s) => `<svg width="${s}" height="${s}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" `
    + `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${up ? 'M3.5 10 8 5.5l4.5 4.5' : 'M3.5 6 8 10.5 12.5 6'}"/></svg>`;
  const PMIN_IMG = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" `
    + 'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.8 3h8.4A1.8 1.8 0 0 1 14 4.8v6.4a1.8 1.8 0 0 1-1.8 1.8H3.8A1.8 1.8 0 0 1 2 11.2V4.8A1.8 1.8 0 0 1 3.8 3z'
    + ' M4.7 6.4a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0-2.2 0z M2.6 12l3.6-3.4 2.4 2.2 2-1.7 2.8 2.6"/></svg>';
  const PMIN_TIP = { get min() { return D.t('Свернуть', 'Collapse'); }, get max() { return D.t('Развернуть (Esc)', 'Expand (Esc)'); }, get files() { return D.t('Скрины — развернуть', 'Screenshots: expand'); } };
  let pminLead = null; // за «+»: галочка «Свернуть» / «Развернуть» (одна кнопка, меняет значок) и скрины свёрнутой строки
  // Обёртка текста с этажом (data-eo-floor): её свойства --eo-floor-* — на ней самой (не на html: иначе пересчёт стилей
  // всего документа каждый кадр анимации). Снять — метку и свойства разом, где бы обёртка ни была (ушли со страницы сессии).
  let floorEl = null;
  let mRowKey = '', mRowNeed = 0; // r24-svertka: ширина строки модели без ужатия и для чего мерили (pminView)
  const FLOOR_KEYS = ['--eo-floor-l', '--eo-floor-h', '--eo-floor-r'];
  const floorOff = () => {
    if (!floorEl) return;
    floorEl.removeAttribute('data-eo-floor');
    for (const k of FLOOR_KEYS) floorEl.style.removeProperty(k);
    floorEl = null;
  };
  /* левый
     край поля — видимый штрих «+», не рамка его svg и не кнопка (у значка поля вокруг рисунка пустые поля). По нему —
     текст (этаж, --eo-floor-l) и первая плитка вложений (полка, --eo-shelf-l на ней самой, CSS 7). С линия — по
     «Отступам» поля, и «+» сам встаёт на неё (pole-plus, plusShift ниже). */
  let shelfEl = null;
  const shelfOff = () => { shelfEl?.style.removeProperty('--eo-shelf-l'); shelfEl = null; };
  /* r7-glaza (кадр planshet, узкое поле 834 px): «⌄» встаёт за последней кнопкой ряда «+» (режим «Авто»), а соседа справа
     (чип «Opus 5.5 · Высокий») ничто не отодвигало — «⌄» лежала на нём. Теперь у той кнопки поле справа на ширину «⌄»
     (data-eo-leadgap, CSS --eo-leadgap): ряд claude.ai сам сдвигает соседей, тесно — fitRow ужимает шрифт строки. */
  let gapEl = null;
  const gapOff = () => { if (!gapEl) return; gapEl.removeAttribute('data-eo-leadgap'); gapEl.style.removeProperty('--eo-leadgap'); gapEl = null; };
  /* pole-plus (решение главного чата 14.12: «+» следует за отступом): раскрыто (этажи 2 и 3) видимый штрих «+» — на
     начале текста, как подсказка, текст и первая плитка: рамка + «Отступы» поля + «Отступ» шрифта (D.pole.fit). Раньше «+»
     стоял где положил claude.ai (16 px), а текст и плитки — по «Отступам» (20). Сдвиг — margin-left кнопки (data-eo-plusl,
     CSS 52 --eo-plus-l): соседи ряда за «+» едут вместе с ней. */
  let plusEl = null, plusTr = null, plusMemL = {}, plusMemR = {};
  // Сняла сдвиг — true (свернули: «⌄» и --eo-plead-* перемерить по родному месту «+» тем же кадром, D.loop.schedule).
  const plusOff = () => {
    const was = !!(plusEl || plusTr);
    if (plusEl) { plusEl.removeAttribute('data-eo-plusl'); plusEl.style.removeProperty('--eo-plus-l'); plusEl = null; }
    if (plusTr) { plusTr.removeAttribute('data-eo-plusr'); plusTr.style.removeProperty('--eo-plus-r'); plusTr = null; }
    plusMemL = {}; plusMemR = {};
    return was;
  };
  // Отступ «+» слева, px: нынешний (ml, уже с нашим) + сколько штриху (ink) до линии текста (to); ближе 0,3 px — нынешний.
  // Справа — та же формула с минусом: plusShift(mr, −край, −цель).
  const plusShift = (ml, ink, to) => (Math.abs(to - ink) < 0.3 ? ml : Math.round((ml + to - ink) * 10) / 10);
  /* Без разгона (ревью pole-plus): если margin штрих не двигает (кнопка прижата справа: right:, justify-end, row-reverse,
     чужой !ml-* claude.ai), plusShift растил бы отступ каждый кадр. mem — прошлая запись этого элемента { ml, ink, to, v }:
     записали другое значение, а штрих на месте при той же цели — новое не пишем; и |отступ| не больше cap. */
  const plusStep = (mem, ml, ink, to, cap) => {
    if (mem.v != null && Math.abs(mem.v - mem.ml) >= 0.3 && Math.abs(ink - mem.ink) < 0.3 && Math.abs(to - mem.to) < 0.3) return mem.v;
    const v = Math.max(-cap, Math.min(cap, plusShift(ml, ink, to)));
    Object.assign(mem, { ml, ink, to, v });
    return v;
  };
  const inkL = (b) => {
    const s = b.querySelector(SEL.btnSvg), bb = s?.getBBox(), m = bb?.width && s.getScreenCTM();
    if (!m) return b.getBoundingClientRect().left; // значок не svg или ещё не нарисован — край кнопки
    const sh = s.querySelector(SEL.svgShape);
    return m.a * bb.x + m.e - (sh ? parseFloat(getComputedStyle(sh).strokeWidth) || 0 : 0) * m.a / 2;
  };
  // Родная кнопка правой группы — образец вида (микрофон; иначе любая, кроме нашей).
  const pminRef = (trail) => {
    const bs = [...trail.querySelectorAll('button')].filter((b) => !b.classList.contains('eo-pbtn') && b.offsetWidth);
    return bs.find((b) => b.type !== 'submit' && !/Send|Отправ|Stop|Стоп/i.test(b.getAttribute('aria-label') || '')) || bs[0] || null;
  };
  // Подпись и подсказка по виду; по событию lang — заново (r21-yazyk2): у «Свернуть» есть и пара окна (Minimize), общий
  // перевод (kit/text.js) взял бы последнюю записанную.
  const pminText = (b, kind) => {
    b.setAttribute('aria-label', kind === 'min' ? D.t('Свернуть поле ввода', 'Collapse input') : kind === 'max' ? D.t('Развернуть поле ввода', 'Expand input') : D.t('Скрины в поле — развернуть', 'Screenshots in input: expand'));
    b.dataset.eoTip = PMIN_TIP[kind];
  };
  D.on('lang', () => { for (const b of pminLead?.children || []) pminText(b, b.dataset.eoBar); });
  const pminBtn = (kind) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.eoBar = kind;
    pminText(b, kind);
    b.addEventListener('pointerdown', (e) => { if (e.button === 0) e.preventDefault(); }); // фокус из поля не уводим
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); setPmin(b.dataset.eoBar === 'min'); });
    return b;
  };
  // Вид — как у образца: его класс и размер значка (класс меняется — переносим заново).
  const pminSkin = (b, ref, kind, n) => {
    if (b.dataset.eoBar !== kind) {
      b.dataset.eoBar = kind;
      pminText(b, kind);
    }
    const s = Math.round(ref?.querySelector('svg')?.getBoundingClientRect().width || 16);
    const cls = `${ref ? ref.className : ''} eo-pbtn${ref ? ' eo-pbtn-native' : ''}`.trim();
    if (b.className !== cls) b.className = cls;
    const html1 = kind === 'files' ? `${PMIN_IMG(s)}<span class="eo-pcount">${n}</span>` : PMIN_ICON(kind === 'max', s);
    if (b.dataset.eoHtml !== html1) { b.dataset.eoHtml = html1; b.innerHTML = html1; }
  };
  signal.addEventListener('abort', () => {
    clearTimeout(pminAnimT);
    html.classList.remove('eo-pmin', 'eo-pline', 'eo-pline-row', 'eo-pmin-anim');
    html.style.removeProperty('--eo-prow-ink');
    html.style.removeProperty('--eo-pmin-w');
    html.style.removeProperty('--eo-plead-w');
    html.style.removeProperty('--eo-plead-ph');
    floorOff();
    shelfOff();
    gapOff();
    plusOff();
    pminLead?.remove();
  });
  /* Бока этажей 2 и 3 (r40-pole-otstupy): отступы обёртки текста wrap, px, чтобы край редактора (pr) встал от рамки
     (cr) на pf.left и pf.right; замер — при нынешних отступах обёртки (wcs), сдвиг обёртки двигает редактор ровно на столько
     же. Метка этажа уже стоит: CSS 52 снял родной отступ прокрутки, CSS 61 — наш, и родной padding редактора (pole-plus:
     внутри него — только «Отступ» шрифта, как у подсказки; было — текст на 2 px правее подсказки). Меньше 0 — не бывает (0). */
  function floorSides(cr, pr, wcs, pf) {
    return { l: Math.max(0, Math.round((parseFloat(wcs.paddingLeft) || 0) + cr.left + pf.left - pr.left)),
      r: Math.max(0, Math.round((parseFloat(wcs.paddingRight) || 0) + pr.right - (cr.right - pf.right))) };
  }
  /* noch-usadka (kosyaki п.32, связка «зазор кольца ↔ шрифт строки»): зазор кольца у правого края ряда (--eo-prow-ink,
     CSS 54 — Chin вправо на него, ряд без promptAlign) мерили каждый кадр по чернилам строки модели, а они зависят от
     подобранного шрифта (поле кнопки кольца — 0,4 шрифта, CSS 10) и от вылета строки, пока подбор не догнал ширину: зазор
     двигал Chin → место строки → шрифт → зазор (окно 1284 при 150 %: 5 → 1,3 → 5 px за два кадра). Зазор — от строки на
     шрифте до подбора (--eo-row-base) и не вылезшей; ужата или вылезла — держим прежний. prev — зазор прошлого кадра. */
  const prowGap = (prev, chinR, ink, baza) => (!baza && prev ? prev : ink > 0 && chinR > ink ? `${Math.round((chinR - ink) * 10) / 10}px` : '0px');
  // c — рамка поля (fullView). Свёрнуто — одна строка во всех видах (поле внизу, в правой панели, режим строки).
  function pminView(c, prompt, n) {
    const page = fullPage();
    const full = page && html.classList.contains('eo-full');
    const line = page && pmin;
    if (html.classList.contains('eo-pmin')) html.classList.remove('eo-pmin');
    if (line !== html.classList.contains('eo-pline')) html.classList.toggle('eo-pline', line);
    const card = prompt?.querySelector(SEL.composerCard);
    const trail = card?.querySelector('[data-cds-part="actions-trailing"]');
    const ref = trail && pminRef(trail);
    /* r21-ramka: в «строке» (⌘.) рамку сжимала строка
       модели (max-content) — до 132–163 px, «^ 🖼 1» и подсказка ложились на ↵ 🎙. Поле важнее строки: рамка не уже всего,
       что слева от текста («+», «^ 🖼 N»), 120 px текста и ↵ 🎙 справа; строка модели ужимается шрифтом (dock-3.js fitRow),
       CSS 54 — --eo-pmin-w. Края мерим от краёв рамки: её ширина их не двигает, петли нет. Поле раскрыто (eo-open) — значение
       прежнее: по нему dock-tablet.js решает, не узко ли для строки. */
    /* r24-svertka: свёрнутое поле и вне полного просмотра уезжает в строку модели (html.eo-pline-row — тот же ряд, что «строка»,
       CSS 54), когда рядом с «Opus · Авто · токены» рамке остаётся не меньше --eo-pmin-w; не хватает — над строкой, как было.
       Место — ширина .epitaxy-prompt минус строка модели целиком («Облако» слева и «Haiku · токены · кольцо», dock-2.js
       rowNeed — без ужатия): от вида они не зависят, вид не дрожит; выйти из ряда — на 16 px уже, чем войти (поле в ряду
       ровняется краем по кольцу, kit/cols.js promptAlign, — ширина разнится на пиксели). Строка модели под свёрнутым полем
       спрятана (CSS 53) — на замер показываем её невидимой и вне потока (data-eo-row-meter), один раз на её текст и ширину
       поля: замер — две раскладки, а pminView зовут на каждую перемену страницы. */
    const mRow = !full && line && trail ? prompt.querySelector(SEL.modelRow) : null;
    const rowOn = full && trail && html.classList.contains('eo-row');
    const rowPm = (rowOn && !html.classList.contains('eo-open') || mRow) && card.querySelector(SEL.pm);
    let rowW = rowOn || mRow ? html.style.getPropertyValue('--eo-pmin-w') : '';
    if (rowPm) {
      const cr = card.getBoundingClientRect(), pr = rowPm.getBoundingClientRect();
      rowW = `${Math.ceil(pr.left + (parseFloat(getComputedStyle(rowPm).paddingLeft) || 0) - cr.left + 120 + cr.right - trail.getBoundingClientRect().left + 6)}px`;
    }
    if (html.style.getPropertyValue('--eo-pmin-w') !== rowW) { if (rowW) html.style.setProperty('--eo-pmin-w', rowW); else html.style.removeProperty('--eo-pmin-w'); }
    let lineRow = false;
    if (mRow && rowW) {
      const pw = prompt.getBoundingClientRect().width, key = `${mRow.textContent}|${Math.round(pw)}|${document.fonts.status}`;
      if (key !== mRowKey) {
        // и родным шрифтом: ужатый fitRow (data-eo-fit) у границы давал меньше — поле прыгало в ряд и обратно (стенд, 1016–1044)
        const chin = mRow.closest(SEL.chin), fit = mRow.hasAttribute('data-eo-fit');
        chin?.setAttribute('data-eo-row-meter', '');
        if (fit) mRow.removeAttribute('data-eo-fit');
        mRowNeed = D.dock.rowNeed(mRow);
        if (fit) mRow.setAttribute('data-eo-fit', '');
        chin?.removeAttribute('data-eo-row-meter');
        mRowKey = key;
      }
      lineRow = pw - mRowNeed - (html.classList.contains('eo-pline-row') ? 8 : 24) >= Math.max(160, parseFloat(rowW));
    }
    if (lineRow !== html.classList.contains('eo-pline-row')) {
      html.classList.toggle('eo-pline-row', lineRow);
      D.cols.promptAlign(); // край поля по кольцу — в этом же кадре (шаг promptAlign прошёл до fullView), без кадра «строка за лентой»
    }
    /* Ряд без promptAlign (док): кольцо — у правого края поля, как рамка у левого (CSS 54 — поле Chin вправо на этот зазор);
       было на 6 px левее — внутри коробки кнопки кольца её поле. Сдвиг двигает Chin и кольцо вместе — зазор не меняется. */
    if (lineRow) {
      const chinR = mRow.closest(SEL.chin)?.getBoundingClientRect().right || 0;
      const ink = Math.max(0, ...[...prompt.querySelectorAll(SEL.chinInk)].map((s) => s.getBoundingClientRect().right));
      const fs = parseFloat(mRow.style.getPropertyValue('--eo-row-fs')), base = parseFloat(mRow.style.getPropertyValue('--eo-row-base'));
      const gap = prowGap(html.style.getPropertyValue('--eo-prow-ink'), chinR, ink, !(fs < base) && mRow.scrollWidth <= mRow.clientWidth + 1);
      if (html.style.getPropertyValue('--eo-prow-ink') !== gap) html.style.setProperty('--eo-prow-ink', gap);
    }
    // «Свернуть»: раскрытое поле; в режиме строки — когда поле раскрыто (в одну строку оно и так).
    const can = !!trail && !pmin && c?.width > 100 && (full ? html.classList.contains('eo-open') : true);
    /* (снимки 116 — плохо, 117 — хорошо): галочка в развёрнутом поле стояла в правой группе рамки,
       посередине, и при сворачивании «телепортировалась» за «+». Теперь одна кнопка за «+» в обоих видах: ∨ «Свернуть» и
       ∧ «Развернуть» на одном месте, меняется только значок. Свёрнутая строка: за ней скрины (щелчок — тоже развернуть);
       кнопки поверх рамки, место под них — отступом текста. */
    if ((can || (line && (!full || rowOn))) && card && c?.width > 100) {
      const lead = pminLead ||= (() => {
        const d = document.createElement('div');
        d.className = 'eo-plead';
        d.append(pminBtn('min'), pminBtn('files'));
        document.body.append(d);
        return d;
      })();
      const [up, files] = lead.children;
      pminSkin(up, ref, line ? 'max' : 'min');
      pminSkin(files, ref, 'files', n);
      if (files.hidden !== !n) files.hidden = !n;
      const cr = card.getBoundingClientRect();
      // r21-poloska: ручка над рамкой — то
      // же «свернуть/развернуть», что «⌄»; в доке её ставит dock.js (с тягой высоты), здесь — поле в колонке чата.
      if (!html.classList.contains('eo-dock') && !html.classList.contains('eo-predock') && cr.height > 20) D.dock.gripAt(cr, true, false);
      else if (!html.classList.contains('eo-dock')) D.dock.gripPoleOff();
      // «+» — левая кнопка нижнего ряда рамки (в раскрытом поле выше бывают плашки скринов со своими кнопками).
      const ownB = [...card.querySelectorAll('button')].filter((b) => !b.closest('[data-cds-part="actions-trailing"], [data-cds-composer-attachments-clip], .eo-plead')
        && b.offsetWidth);
      const own = ownB.map((b) => b.getBoundingClientRect());
      const lefts = own.filter((r) => r.left < cr.left + 80);
      const low = Math.max(...lefts.map((r) => r.top + r.height / 2));
      const plus = lefts.filter((r) => r.top + r.height / 2 > low - 12).sort((a, b) => a.left - b.left)[0];
      const plusB = plus && ownB[own.indexOf(plus)];
      // Кнопки вплотную за «+» в том же ряду (режим и т. п., если claude.ai положит их в рамку) — не закрываем: галочка
      // встаёт за последней из них; в обоих видах одинаково, поэтому не прыгает.
      let end = plus;
      if (plus) {
        const cy = plus.top + plus.height / 2;
        // Правая группа ряда (модель, кольцо лимита — chin-trailing) — не цепочка «+»: место «⌄» сдвигает её ближе, и
        // цепочка доходила до кольца (r7-glaza-b, «⌄» уезжала на 737).
        const lane = own.filter((q, i) => !ownB[i].closest(SEL.chinTrail));
        for (const r of lane.filter((q) => Math.abs(q.top + q.height / 2 - cy) < 12 && q.left >= plus.right - 1).sort((a, b) => a.left - b.left)) {
          if (r.left - end.right > 12) break;
          if (r.right > end.right) end = r;
        }
      }
      const endB = end && end !== plus ? ownB[own.indexOf(end)] : null;
      if (gapEl !== endB) { gapOff(); if (endB) { gapEl = endB; endB.setAttribute('data-eo-leadgap', ''); } }
      const gv = endB ? `${lead.offsetWidth + 4}px` : '';
      if (endB && endB.style.getPropertyValue('--eo-leadgap') !== gv) endB.style.setProperty('--eo-leadgap', gv);
      const h = lead.offsetHeight || 28;
      const x = Math.round(end ? end.right + 2 : cr.left + 8);
      const y = Math.round(plus ? plus.top + plus.height / 2 - h / 2 : cr.top + cr.height / 2 - h / 2);
      place(lead, x, y, '');
      /* и 23:37 (снимки 131, 133: «⌄» лежит на «Введите / для вызова команд»): текст и подсказка не
         делят ряд с «+ ⌄». У claude.ai «+» и ↵ 🎙 — absolute bottom-0 по краям, текст между ними отступами обёртки
         (ps/pe), в многострочном поле — ещё отступ снизу под ряд кнопок. Обёртке текста (ветка редактора, где ещё нет «+»)
         — свой этаж: раскрыто (2) — текст сверху от края «+» («В» над «+»), ряд кнопок отдельной строкой снизу;
         свёрнуто (1) — одна строка между кнопками, справа до ↵ 🎙 (градиент — CSS). В макете стенда «+» уже ниже текста
         — не трогаем. */
      const ed = card.querySelector('[data-cds="ChatComposerEditor"]');
      let wrap = ed;
      while (wrap && plusB && wrap.parentElement && wrap.parentElement !== card && !wrap.parentElement.contains(plusB)) wrap = wrap.parentElement;
      const wr = wrap?.getBoundingClientRect();
      // 3 — текст уже над рядом «+» (родной раскрытый вид): только бока, по «+» и последней кнопке справа.
      const floor = !!(wr && plus && wrap !== ed && wr.top < plus.bottom - 2 && wr.bottom > plus.top + 2) ? (line ? '1' : '2')
        : !line && wr && plus && wr.bottom <= plus.top + 2 ? '3' : false;
      if (floorEl !== (floor ? wrap : null)) { floorOff(); if (floor) floorEl = wrap; }
      const ink = plusB && !line ? inkL(plusB) : null;
      if (floor) {
        // Метка — до замера: правила этажа (CSS 52, 61, 22) снимают отступы прокрутки, замер этого кадра — уже без них.
        if (wrap.dataset.eoFloor !== floor) wrap.dataset.eoFloor = floor;
        const tr = trail ? trail.getBoundingClientRect() : plus;
        const box = wrap.parentElement.getBoundingClientRect();
        // Слева: начало текста (край содержимого редактора) — на штрих «+»; свой отступ редактора и обёрток внутри этажа
        // учтены замером (сдвиг этажа двигает текст ровно на столько же).
        // r40-pole-otstupy: раскрыто — бока редактора от рамки по «Отступам» поля (правая кнопка в поле,
        // feat/pole-menu.js D.pole.fit; по умолчанию 20 и 20); «Шрифт → Отступ» — внутри редактора, сверх них. Раньше —
        // начало текста на штрих «+» и справа столько же.
        const pm = ed.querySelector(SEL.pm) || ed;
        const fs = floor === '1' ? { l: 0, r: Math.max(0, Math.round(trail ? wr.right - tr.left + 6 : 0)) }
          : floorSides(cr, pm.getBoundingClientRect(), getComputedStyle(wrap), D.pole.fit(cr.width));
        const fv = { '--eo-floor-l': fs.l, '--eo-floor-h': floor === '2' ? Math.round(box.bottom - Math.min(plus.top, tr.top)) : 0,
          '--eo-floor-r': fs.r };
        for (const [k, v] of Object.entries(fv)) if (wrap.style.getPropertyValue(k) !== `${v}px`) wrap.style.setProperty(k, `${v}px`);
      }
      // «+» — на линию текста (pole-plus): раскрыто, этажи 2 и 3; свёрнуто и без этажа — родное место.
      if (plusB && (floor === '2' || floor === '3')) {
        const pf = D.pole.fit(cr.width);
        // Поля svg вокруг штриха «+» — до сдвига (ink замерен до него же), для правой группы ниже.
        const pi = plusB.querySelector(SEL.btnSvg)?.getBoundingClientRect();
        if (plusEl !== plusB) { if (plusEl) plusOff(); plusEl = plusB; plusB.setAttribute('data-eo-plusl', ''); }
        const v = `${plusStep(plusMemL, parseFloat(getComputedStyle(plusB).marginLeft) || 0, ink, cr.left + pf.left + pf.pad, pf.left + pf.pad + 16)}px`;
        // сдвиг «+» двигает ряд за ним — «⌄» (place выше) встанет по новому месту следующим проходом
        if (plusB.style.getPropertyValue('--eo-plus-l') !== v) { plusB.style.setProperty('--eo-plus-l', v); D.loop.schedule(); }
        /* Справа — зеркально: значок последней кнопки ↵ 🎙 — от правого края рамки по «Отступам» справа, на том же
           расстоянии, что значок «+» слева (поля svg вокруг штриха — как у «+»). Сдвиг — margin-right группы. */
        const last = trail && [...trail.querySelectorAll(SEL.btn)].filter((b) => b.offsetWidth)
          .sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)[0];
        if (last) {
          const li = (last.querySelector(SEL.btnSvg) || last).getBoundingClientRect();
          const to = cr.right - pf.right - pf.pad + (pi ? ink - pi.left : 0);
          if (plusTr !== trail) { plusTr?.removeAttribute('data-eo-plusr'); plusTr?.style.removeProperty('--eo-plus-r'); plusTr = trail; plusMemR = {}; trail.setAttribute('data-eo-plusr', ''); }
          const vr = `${plusStep(plusMemR, parseFloat(getComputedStyle(trail).marginRight) || 0, -li.right, -to, pf.right + pf.pad + 16)}px`;
          if (trail.style.getPropertyValue('--eo-plus-r') !== vr) trail.style.setProperty('--eo-plus-r', vr);
        }
      } else if (plusOff()) D.loop.schedule();
      // Полка вложений: первая плитка — на начало текста («Отступы» поля и «Отступ» шрифта, r40-pole-otstupy; было — штрих
      // «+»: текст и скрины на одной линии; родной отступ полки под «+» сбоку — 32 px). Полку прокрутили — не мерим.
      const shelf = ink != null && card.querySelector(SEL.shelf);
      if (shelfEl && shelfEl !== shelf) shelfOff();
      const tiles = shelf && shelf.querySelectorAll(SEL.attach);
      const tile = tiles?.[0];
      let sc = false;
      for (let e = tile?.parentElement; e && e !== card && !sc; e = e.parentElement) sc = e.scrollLeft !== 0;
      if (tile && !sc) {
        // r-d-input: после ⌘Z и синхронизации порядок задаёт CSS order — в DOM первый снимок может быть последним.
        let left = Infinity;
        for (const t of tiles) {
          const r = t.getBoundingClientRect();
          if (r.width) left = Math.min(left, r.left);
        }
        if (Number.isFinite(left)) {
          const pf = D.pole.fit(cr.width);
          const v = `${Math.max(0, Math.round((parseFloat(getComputedStyle(shelf).paddingLeft) || 0) + cr.left + pf.left + pf.pad - left))}px`;
          if (shelf.style.getPropertyValue('--eo-shelf-l') !== v) shelf.style.setProperty('--eo-shelf-l', v);
          shelfEl = shelf;
        }
      }
      if (!line) {
        if (html.style.getPropertyValue('--eo-plead-w')) html.style.removeProperty('--eo-plead-w');
        if (html.style.getPropertyValue('--eo-plead-ph')) html.style.removeProperty('--eo-plead-ph');
        return;
      }
      // Текст — правее наших кнопок: отступ редактора на ширину того, что заходит на его текст.
      const was = parseFloat(html.style.getPropertyValue('--eo-plead-w')) || 0;
      const base = ed ? ed.getBoundingClientRect().left - was : x;
      const need = Math.max(0, Math.round(x + lead.offsetWidth + 6 - base));
      if (need !== was) html.style.setProperty('--eo-plead-w', `${need}px`);
      // подсказка claude.ai [data-composer-placeholder] лежит не в редакторе — отступ
      // редактора её не двигает. Сдвиг — свой (CSS --eo-plead-ph), мерим без него: где бы она ни лежала, левый край —
      // там же, где текст.
      const ph = prompt.querySelector(SEL.placeholder);
      const phWas = parseFloat(html.style.getPropertyValue('--eo-plead-ph')) || 0;
      const pr = ph?.getBoundingClientRect();
      const phNeed = pr?.width ? Math.max(0, Math.round(x + lead.offsetWidth + 6 - (pr.left - phWas))) : 0;
      if (phNeed !== phWas) { if (phNeed) html.style.setProperty('--eo-plead-ph', `${phNeed}px`); else html.style.removeProperty('--eo-plead-ph'); }
    } else {
      if (pminLead && !pminLead.hidden) pminLead.hidden = true;
      D.dock.gripPoleOff();
      floorOff();
      shelfOff();
      gapOff();
      plusOff();
      if (html.style.getPropertyValue('--eo-plead-w')) html.style.removeProperty('--eo-plead-w');
      if (html.style.getPropertyValue('--eo-plead-ph')) html.style.removeProperty('--eo-plead-ph');
    }
  }
  // Щелчок по свёрнутой строке (не по «+», отправке, микрофону и строке модели) — развернуть; фокус остаётся в поле.
  addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isTrusted || !html.classList.contains('eo-pline')) return;
    const card = e.target.closest?.(SEL.prompt + ' [data-cds-part="composer-card"]');
    if (card && !e.target.closest('button, a, input, [role="button"]')) setPmin(false);
  }, { capture: true, signal });
  // Открыто что-то своё (меню, диалог, список, наше меню) — только видимое: скрытое окошко сторожа (.eo-health-pop,
  // role=dialog, hidden) лежит в DOM всё время, пока горит точка, и иначе держало бы фокус и Esc.
  const OWN_OPEN = '[role="menu"], [role="dialog"], [role="listbox"], [role="alertdialog"], .eo-ctx, .eo-theme-menu';
  // закрытая шторка левого меню в узком окне (#frame-peek-popover, role=dialog) — visibility:hidden и inert, за
  // экраном: без visibilityProperty она считалась открытой и в окне ~620 px Esc ничего не делал.
  const openLayer = () => [...document.querySelectorAll(OWN_OPEN)].findLast(D.overlay.shown);
  const ownOpen = () => !!openLayer();
  // Подсказка поля бывает без role=listbox (как в improveSuggest).
  function escSuggest(ed) {
    if (!ed) return false;
    if (ed.getAttribute('aria-expanded') === 'true' || ed.getAttribute('aria-activedescendant')) return true;
    const ids = `${ed.getAttribute('aria-controls') || ''} ${ed.getAttribute('aria-owns') || ''}`;
    return ids.split(/\s+/).some((id) => id && D.overlay.shown(document.getElementById(id)));
  }
  // Esc — выйти из режима. Открыто что-то со своим Esc (меню, диалог, просмотрщик, подсказка, тяга) — не трогаем.
  addEventListener('keydown', (e) => {
    const min = html.classList.contains('eo-pmin') || html.classList.contains('eo-pline'); // свёрнутое поле — Esc сперва его
    if (e.key !== 'Escape' || !(min || html.classList.contains('eo-full')) || e.defaultPrevented || e.isComposing) return;
    if (D.hv.hv || D.video.vid || D.vfeed?.vfEsc(e) || D.modes.mh || html.classList.contains('eo-viewing') || html.classList.contains('eo-grip-drag') ||
      ownOpen() || escSuggest(e.target.closest?.(SEL.promptEdAny))) return;
    // r7-esc: Esc внутри окна виджета — его собственный (поле заметок, поиск, калькулятор); снаружи (фокус в поле ввода,
    // D.overlay и окна его пропускают) — сперва закрыть верхнее окно виджета, выход из режима — следующим Esc.
    if (D.ext.widgetIn(e.target)) return;
    // r24-revizor2: фокус с клавиатуры на кнопке столбика шапки (Tab дошёл, dock-tablet его не уводит) — Esc возвращает
    // его в поле; выход из режима — следующим Esc уже из поля.
    const a = document.activeElement;
    if (html.classList.contains('eo-full') && a?.closest?.(SEL.title) && D.input.kbFocus(a)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      D.tablet.tabletFocus(true);
      return;
    }
    const wt = D.ext.widgetTop();
    e.preventDefault();
    e.stopImmediatePropagation(); // claude.ai не примет Esc за «прервать ответ»
    // r26-ves-ekran: в «Весь экран» Esc — как его кнопка (вид до входа), свёрнутую им строку не раскрывает
    if (wt) wt.close(); else if (readOn()) setRead(false); else if (min) setPmin(false); else setFull(false);
  }, { capture: true, signal });
  /*
     Проверяем весь редактор, даже если Esc пришёл из пустого последнего абзаца. С черновиком не отдаём странице
     и второй Esc. «Стоп двойным Esc» управляет только нажатием кнопки остановки, когда она есть вместо «Отправить».
     Только stopPropagation: подсказки и жесты на том же window тоже должны получить Esc. */
  D.KEYS.add('pole', { 'darhanio.escGuard': { where: 'local' } }); // '0' — выключено
  const ESC_KEY = 'darhanio.escGuard', ESC_TWICE = 600, ESC_TIP_MS = 1600;
  // Идёт ход (и пока Claude думает, до первого слова): метка data-busy в поле, «Остановить» (пустое поле) или строка
  // работы в ленте. С текстом в поле на месте «Остановить» стоит «Отправить» (в очередь) — по кнопке одной не узнать.
  D.SEL.add('pole', {
    promptBusy: '[data-busy="true"]',
    promptStop: 'button:is([data-testid="code-prompt-stop"], [data-testid="code-prompt-stop-nested"], [data-testid="chat-input-stop"], [aria-label="Остановить ответ"], [aria-label="Stop response"])',
    promptRoot: '.epitaxy-prompt',
    usageDialog: '[role="dialog"]:has([data-usage-bars])',
    chatWorking: '.epitaxy-chat-panel [data-turn-working="true"]',
    promptTiles: '[data-cds-composer-attachments-row] [data-cds-attachment], .eo-ovf-tile', // и снимки в очереди после 20-го (r-d-input)
    promptTrail: '[data-testid="code-prompt-trailing-controls"]', // правые кнопки строки под текстом (запись, отправка)
  });
  const turnBusy = (prompt = document.querySelector(SEL.prompt)) => !!(prompt?.querySelector(`${SEL.promptBusy}, ${SEL.promptStop}`) || document.querySelector(SEL.chatWorking));
  const escGuardOn = () => D.store.get(ESC_KEY) !== '0';
  const setEscGuard = (on) => D.store.set(ESC_KEY, on ? null : '0');
  let escTip = null;
  const escTipOff = () => { escTip?.el.remove(); escTip = null; };
  // Подсказка — вид .eo-tip (kit/toast.js), в строке под текстом слева от кнопок записи и «Остановить» / «Отправить»
  // (там пусто; над полем — кнопки шапки панели); строки нет — над полем справа. Гаснет сама.
  const escHint = (prompt, stop) => {
    escTipOff();
    const t = document.createElement('div');
    escTip = { el: t, stop, at: performance.now() };
    t.className = 'eo-tip';
    t.textContent = D.t('Ещё раз — стоп', 'Again to stop');
    document.body.append(t);
    const w = t.offsetWidth, h = t.offsetHeight;
    const r = prompt.querySelector(SEL.promptTrail)?.getBoundingClientRect();
    const a = (prompt.querySelector(SEL.composerCard) || prompt).getBoundingClientRect();
    const [x, y] = r?.width ? [r.left - 8 - w, r.top + (r.height - h) / 2] : [a.right - w, a.top - 5 - h];
    t.style.left = `${Math.round(Math.max(4, x))}px`;
    t.style.top = `${Math.round(Math.max(4, y))}px`;
    setTimeout(() => { if (escTip?.el === t) escTipOff(); }, ESC_TIP_MS);
  };
  function escDraft(e) {
    if (e.key !== 'Escape' || e.cancelBubble || e.isComposing) return;
    const ed = e.target.closest?.(SEL.promptEdAny);
    if (!ed?.textContent) return;
    const drag = html.classList.contains('eo-grip-drag');
    const layer = openLayer();
    const suggest = escSuggest(ed);
    // Меню закрывается на захвате document, список — в самом редакторе. Путь события уже построен через
    // исходный ed, даже если закрытие заменит его клоном. Останавливаем здесь, до первого родителя поля.
    if (!drag && (suggest || (layer && !layer.matches(SEL.usageDialog)))) {
      const finish = (ev) => { if (ev === e) { ev.preventDefault(); ev.stopPropagation(); } };
      ed.addEventListener('keydown', finish, { signal });
      // Если меню забрало Esc до редактора, слушатель тоже надо снять.
      setTimeout(() => ed.removeEventListener('keydown', finish), 0);
      return;
    }
    const taken = e.defaultPrevented;
    e.preventDefault();
    e.stopPropagation();
    // Отмену тяги получает следующий слушатель window. У «Использования» есть закрытие щелчком мимо:
    // так не приходится передавать Esc поля обработчикам страницы на всплытии у window.
    if (taken || drag) return;
    if (layer) { document.body.click(); return; }
    if (e.repeat) return;
    const prompt = ed.closest(SEL.promptRoot);
    // С одной «Отправить» не имитируем Esc на странице и не нажимаем кнопку отправки.
    const stop = [...prompt.querySelectorAll(SEL.promptStop)].find((b) => b.closest(SEL.promptRoot) === prompt &&
      !b.matches(':disabled') && b.getAttribute('aria-disabled') !== 'true' && !(b.form && b.type === 'submit') && D.overlay.shown(b));
    if (!stop) return;
    if (!escGuardOn() || (escTip?.stop === stop && performance.now() - escTip.at < ESC_TWICE)) {
      escTipOff();
      stop.click();
      return;
    }
    escHint(prompt, stop);
  }
  addEventListener('keydown', escDraft, { capture: true, signal });
  D.fullview = {
    fullPage, setFull, sideFull, toggleLayout, fullView, get pmin() { return pmin; }, setPmin, ownOpen, escGuardOn, setEscGuard, turnBusy,
  };
})();
