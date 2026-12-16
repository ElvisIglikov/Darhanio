// feat/ext-dock.js — расширения: панель над полем ввода (календарь, заметки) — место, высота ручкой, Esc, правая панель; нажатие кнопки виджета.
//
// Разделы: 68б. Кнопки виджетов в шапке и панель над полем ввода.
// Стили: css/67-ext.css.
// Опоры: D.SEL, D.html, D.signal, D.t, feat/dock.js (D.dock.wdMax, D.dock.setVar), feat/ext.js (D.ext.EXT_LIST),
//   feat/ext-api.js (D.ext.extLoad), feat/html.js (D.hv.HV_ICONS), feat/ext-wbar.js (D.ext.wbarPlace),
//   core/loop.js (D.loop.schedule), core/store-2.js (D.store.lookSet), feat/html-win.js (D.hvw.extWins),
//   feat/nav-own.js (D.navOrder.extToggle).
// Зовут: feat/fullview.js ×3, feat/ext-wbar.js ×3, feat/ext-api.js ×2, feat/ext-2.js ×2, feat/nav-vidzhet.js ×2,
//   feat/dock.js ×1.
// Отдаёт D.ext: WBAR, wdockState, wdockSet, wdockSync, wdockRoom, wbarClick, widgetTop, widgetIn, widgetsClose.
// Пишет в чужое: D.hv.HV_ICONS.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - своя подсистема 68б: узел .eo-wdock в потоке страницы перед полем ввода (в правой панели — fixed над полем), его
//     высота и место под ним в раскладке правой панели (wdockRoom — его зовёт feat/dock.js). Содержимое рисует модуль
//     (mod.dock). Заметки выведены из этой панели, их место — слева (feat/nav-notes.js).
//   - сюда же wbarClick — нажатие кнопки виджета (feat/ext-wbar.js): решает «окно или панель» и ставит фокус в
//     открытую панель (читает wdk этого файла).
//   - значки pin, burger, scaling (D.hv.HV_ICONS) — здесь, на прежнем месте порядка загрузки; берут их скрепка
//     (feat/ext-wbar.js), пункт «Закрепить» (feat/ext-api.js) и модули.
//   - распил-2 (10.12): перенос строк 535–704 и 790–796 прежнего feat/ext.js; wbarPlace (часть ниже по
//     манифесту) — через D.ext в момент вызова.
// Камни:
//   - раскладка правой панели зовёт wdockRoom раньше, чем объявлен wdk (мёртвая зона let) — тогда 0 (try).
//   - ручка в правой панели тянет верх заметок, верх поля стоит: высота берётся из отступа поля (D.dock.drop, wdTop).
// Проверка: tools/test/zones/rasshireniya/zametki.js, zametki-ruchka.js, vidzhety.js (панель календаря, высота);
//   подробно — docs/resheniya/rasshireniya.md.
// Образец вызова:
//   D.ext.wdockSync();             // шаг цикла: панель на месте и нужной высоты
//   const room = D.ext.wdockRoom(); // feat/dock.js: место под панелью в правой панели, px
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal } = D;
  const { EXT_LIST } = D.ext; // feat/ext.js
  const { extLoad } = D.ext; // feat/ext-api.js
  /* ───────────── 68б. Кнопки виджетов в шапке и панель над полем ввода ─────────────

     • .eo-wdock — панель над полем ввода: в потоке страницы прямо перед полем (лента подвинулась; закрыли — место
       вернулось само), ширина и край — как у поля. Сверху ручка: тянуть вверх — выше, вниз — ниже, двойной щелчок —
       как было. Открыта ли и высота — localStorage darhanio.wdock { id, h }: одна на все чаты и вкладки (
       «заметки должны во всех чатах храниться»), вкладки синхронизирует storage. Содержимое рисует модуль:
       mod.dock(host, { signal, close }) → { close }; его же плавающее окно модуль при этом закрывает (заметки — в одном
       месте). Esc в панели — закрыть, фокус — в поле ввода. */
  Object.assign(D.hv.HV_ICONS, {
    noteBell: ['M18 9a6 6 0 0 0-12 0c0 5-2 6-2 8h16c0-2-2-3-2-8', 'M10 20a2.5 2.5 0 0 0 4 0'],
    pin: ['M12 17v5', 'M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z'],
    burger: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
    scaling: ['M21 3 9 15', 'M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7', 'M16 3h5v5', 'M14 15H9v-5'],
  });
  const WDOCK_KEY = 'darhanio.wdock';
  const WDOCK_H = 170, WDOCK_MIN = 96;
  const WBAR = [{ id: 'calc', dock: false }, { id: 'calendar', dock: true }];
  let wdockC = null;
  function wdockState() {
    if (wdockC) return wdockC;
    let v = null;
    try { v = JSON.parse(localStorage.getItem(WDOCK_KEY) || 'null'); } catch {}
    // Модуль выключен в «Лаборатории» (feat/ext-2.js при загрузке убирает его из EXT_LIST, а darhanio.wdock помнит прежнюю
    // панель) — панели нет: иначе wdockMake не находил строку реестра и шаг wdockSync падал каждый кадр (окошко ошибки),
    // а Esc уходил на закрытие невидимой панели (widgetTop).
    const id = WBAR.some((x) => x.dock && x.id === v?.id) && EXT_LIST.some((x) => x.id === v.id) ? v.id : '';
    return (wdockC = { id, h: Number.isFinite(+v?.h) && +v.h >= WDOCK_MIN ? Math.round(+v.h) : WDOCK_H });
  }
  // id: '' — закрыть, undefined — не менять; h — высота.
  function wdockSet(id, h) {
    const st = { ...wdockState(), ...(id !== undefined ? { id } : {}), ...(h !== undefined ? { h } : {}) };
    wdockC = st;
    try { localStorage.setItem(WDOCK_KEY, JSON.stringify(st)); } catch {}
    wdockSync();
    D.ext.wbarPlace();
  }
  addEventListener('storage', (e) => { if (e.key === WDOCK_KEY || e.key === null) { wdockC = null; wdockSync(); D.ext.wbarPlace(); } }, { signal });
  // Поле ввода: Code — .epitaxy-prompt, обычный чат — форма с полем (fieldset с contenteditable).
  function wdockAnchor() {
    const p = document.querySelector(SEL.prompt);
    if (p?.getClientRects().length) return p;
    return document.querySelector('form fieldset [contenteditable="true"]')?.closest('form') || null;
  }
  const wdockPromptFocus = () => (document.querySelector(`${SEL.prompt} [contenteditable="true"]`) || document.querySelector('form fieldset [contenteditable="true"]'))?.focus({ preventScroll: true });
  let wdk = null; // { id, box, body, ac, inst, tx }
  function wdockDrop() {
    if (!wdk) return;
    const w = wdk;
    wdk = null;
    try { w.inst?.close?.(); } catch {}
    w.ac.abort();
    w.box.remove();
  }
  function wdockMake(id) {
    const ac = new AbortController();
    const e = EXT_LIST.find((x) => x.id === id);
    const box = document.createElement('div');
    box.className = 'eo-wdock';
    box.dataset.eoWdock = id;
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', D.t(e.ru, e.en));
    const grip = document.createElement('div');
    grip.className = 'eo-wdock-grip';
    grip.title = D.t('Высота', 'Height');
    const body = document.createElement('div');
    body.className = 'eo-wdock-body';
    box.append(grip, body);
    // Файл, брошенный в поле панели (пункт заметки), — не чату: claude.ai ловит бросок на всё окно чата и вложил бы его
    // (ревью Astra, R-cl-zametki-dubl2). Своего приёма файлов у полей панели нет — бросок файла в поле гасим.
    for (const type of ['dragenter', 'dragover', 'drop']) box.addEventListener(type, (ev) => {
      if (!ev.target.closest?.(D.SEL.field) || ![...(ev.dataTransfer?.types || [])].includes('Files')) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (type !== 'drop') ev.dataTransfer.dropEffect = 'none';
    }, { signal: AbortSignal.any([signal, ac.signal]) });
    const me = (wdk = { id, box, body, ac, inst: null, tx: 0 });
    grip.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0) return;
      ev.preventDefault();
      grip.setPointerCapture(ev.pointerId);
      const y0 = ev.clientY, b0 = box.getBoundingClientRect(), h0 = b0.height;
      /* 10.12: в правой панели верх поля стоит,
         за рукой идёт верх заметок. Высокое поле отдаёт заметкам свой отступ сверху (drop) до верха панели (wdTop),
         низкое — до потолка над файлом (wdTop); вне правой панели — как было. */
      const dk = D.dock, fx = box.hasAttribute('data-eo-fixed') && dk.wdTop != null;
      const tall = fx && html.classList.contains('eo-tall'), d0 = tall ? dk.dropNow : 0;
      const hMax = !fx ? innerHeight * 0.6 : tall ? h0 + d0 : h0 + Math.max(0, b0.top - dk.wdTop);
      let h = h0;
      // Кадр цикла на каждый сдвиг, как у тянулки поля: wdockSync в нём переносит новую высоту в место под панелью
      // (--eo-wd-h) — иначе раскладка правой панели отставала до отпускания или случайного кадра (поле под панелью).
      const mv = (m) => { h = Math.round(Math.max(WDOCK_MIN, Math.min(hMax, h0 - (m.clientY - y0)))); box.style.height = `${h}px`; if (tall) dk.drop = Math.max(0, d0 - (h - h0)); D.loop.schedule(); };
      const up = () => {
        grip.removeEventListener('pointermove', mv);
        grip.removeEventListener('pointerup', up);
        grip.removeEventListener('pointercancel', up);
        box.removeAttribute('data-drag');
        if (tall) D.store.lookSet(dk.DROP_KEY, String(Math.round(dk.drop)));
        wdockSet(undefined, h);
      };
      box.setAttribute('data-drag', '');
      grip.addEventListener('pointermove', mv);
      grip.addEventListener('pointerup', up);
      grip.addEventListener('pointercancel', up);
    }, { signal: ac.signal });
    // Двойной щелчок — высота по умолчанию, верх высокого поля на месте (разница — в drop).
    grip.addEventListener('dblclick', () => {
      const dk = D.dock;
      if (box.hasAttribute('data-eo-fixed') && dk.wdTop != null && html.classList.contains('eo-tall')) {
        dk.drop = Math.max(0, Math.round(dk.dropNow + box.getBoundingClientRect().height - WDOCK_H));
        D.store.lookSet(dk.DROP_KEY, String(dk.drop));
      }
      wdockSet(undefined, WDOCK_H);
    }, { signal: ac.signal });
    // Клавиши панели — только ей (claude.ai не перехватывает набор); Esc — закрыть панель, фокус — в поле ввода.
    box.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && !ev.isComposing && !ev.defaultPrevented) { ev.preventDefault(); ev.stopPropagation(); wdockSet(''); wdockPromptFocus(); return; }
      ev.stopPropagation();
    }, { signal: ac.signal });
    extLoad(id).then((m) => {
      if (wdk !== me || !m?.dock) return;
      me.inst = m.dock(body, { signal: AbortSignal.any([signal, ac.signal]), close: () => wdockSet('') }) || null;
    });
  }
  function wdockSync() {
    if (signal.aborted) return;
    const st = wdockState();
    const a = st.id && !html.classList.contains('eo-full') ? wdockAnchor() : null;
    if (!a) { wdockDrop(); wdockRoomSet(0); return; }
    if (wdk && wdk.id !== st.id) wdockDrop();
    if (!wdk) wdockMake(st.id);
    if (wdk.box.nextElementSibling !== a) a.before(wdk.box);
    const ar = a.getBoundingClientRect();
    const ww = `${Math.round(ar.width)}px`;
    if (wdk.box.style.width !== ww) wdk.box.style.width = ww;
    /* при открытой
       правой панели (html.eo-dock, раздел 1) поле ввода — position: fixed внизу правой панели, а панель виджетов стояла в
       потоке колонки чата: на кадр — внизу ленты, затем сдвиг translate к краю поля уводил её под правую панель. Теперь
       она тоже fixed — прямо над полем (низ — на 8 px выше верха поля), а раскладка правой панели оставляет ей место
       (wdockRoom: высокое поле начинается ниже, низкому — потолок ниже). */
    const fixed = html.classList.contains('eo-dock');
    if (fixed !== wdk.box.hasAttribute('data-eo-fixed')) {
      wdk.box.toggleAttribute('data-eo-fixed', fixed);
      wdk.tx = 0;
      for (const k of ['translate', 'left', 'bottom']) wdk.box.style.removeProperty(k);
    }
    // Потолок: в правой панели — предел раскладки (wdMax: поле не уже MIN_FIELD, файл не под заметками), иначе 60 % окна.
    const cap = fixed && D.dock.wdMax != null ? D.dock.wdMax : innerHeight * 0.6;
    const hh = `${Math.round(Math.max(WDOCK_MIN, Math.min(wdk.box.hasAttribute('data-drag') ? Infinity : st.h, cap)))}px`;
    if (!wdk.box.hasAttribute('data-drag') && wdk.box.style.height !== hh) wdk.box.style.height = hh;
    if (fixed) {
      /* r20-dock (12.12): fixed здесь считается не от окна — у предков claude.ai .dframe-pane contain: layout/strict, рамка
         начинается у правого края левой панели (x 288), и панель уезжала вправо на её ширину, наполовину за край окна.
         Как поле и шапка (раздел 1): ставим, меряем, где встала, и поправляем left/bottom на разницу с полем. */
      const s = wdk.box.style;
      if (!s.left) { s.left = `${Math.round(ar.left)}px`; s.bottom = `${Math.round(innerHeight - ar.top + 8)}px`; }
      const br = wdk.box.getBoundingClientRect();
      // Не нарисована (нет рамки) — мерить не от чего, иначе сдвиг копился бы каждый кадр.
      const dx = br.width ? Math.round(ar.left - br.left) : 0, dy = br.width ? Math.round(br.bottom - (ar.top - 8)) : 0;
      if (dx) s.left = `${parseFloat(s.left) + dx}px`;
      if (dy) s.bottom = `${parseFloat(s.bottom) + dy}px`;
    } else {
      // Край — как у поля, при любой раскладке родителя (по центру, по краю): сдвиг translate, на поток не влияет.
      const dx = Math.round(ar.left - wdk.box.getBoundingClientRect().left);
      if (dx) { wdk.tx += dx; wdk.box.style.translate = wdk.tx ? `${wdk.tx}px 0` : ''; }
    }
    wdockRoomSet(wdockRoom());
  }
  // Место под панелью виджетов в правой панели (раздел 1, layout): её высота и зазор 8 px; нет — 0. Раскладка зовёт
  // раньше, чем дошли до объявления wdk (временная мёртвая зона let) — тогда 0.
  let wdockRoomWas = 0;
  function wdockRoomSet(room) {
    if (room === wdockRoomWas) return;
    wdockRoomWas = room;
    if (room) D.dock.setVar('--eo-wd-h', room); else html.style.removeProperty('--eo-wd-h');
    D.loop.schedule();
  }
  function wdockRoom() {
    try { return wdk?.box.isConnected && wdk.box.hasAttribute('data-eo-fixed') ? Math.round(wdk.box.getBoundingClientRect().height) + 8 : 0; } catch { return 0; }
  }
  signal.addEventListener('abort', () => { wdockDrop(); html.style.removeProperty('--eo-wd-h'); });

  function wbarClick(id) {
    const w = D.hvw.extWins.get(id);
    if (w?.min) { w.api.raise(); return; }
    if (!WBAR.find((x) => x.id === id)?.dock) { D.navOrder.extToggle(id); return; }
    wdockSet(wdockState().id === id ? '' : id);
    if (wdockState().id) setTimeout(() => wdk?.box.querySelector('textarea, [tabindex="0"]')?.focus({ preventScroll: true }), 120);
  }
  /* r7-esc (11.12, паспорт «Стандартное поведение»: Esc закрывает самое верхнее): окна виджетов — плавающие окна
     расширений (D.hvw.extWins) и панель над полем. widgetTop() — верхнее открытое: плавающее (по z-index) выше панели,
     null — ничего. Живой claude.ai (r7-bloknot): в режиме панель скрыта, кнопка нажата — Esc выходил из режима, и панель
     всплывала над полем уже после выхода. Полный просмотр (feat/fullview.js) отдаёт Esc сперва ему, выходит только следующим; выход из полного
     просмотра — widgetsClose(): виджеты рейки (WBAR) закрываются вместе с ней, а не висят без своих кнопок. */
  const winZ = (x) => +x.box.style.zIndex || 0;
  function widgetTop() {
    let w = null;
    for (const x of D.hvw.extWins.values()) if (!x.box.hidden && !x.min && (!w || winZ(x) > winZ(w))) w = x;
    if (w) return { el: w.box, close: () => w.close() };
    // панель в полном просмотре не видна (wdockSync), но открыта — кнопка в рейке нажата: Esc закрывает и её, а не режим
    if (wdockState().id) return { el: wdk?.box || null, close: () => { wdockSet(''); wdockPromptFocus(); } };
    return null;
  }
  const widgetIn = (n) => n instanceof Node && (!!wdk?.box.contains(n) || [...D.hvw.extWins.values()].some((x) => x.box.contains(n)));
  function widgetsClose() {
    for (const x of [...D.hvw.extWins.values()]) if (WBAR.some((b) => b.id === x.id)) x.close();
    if (wdockState().id) wdockSet('');
  }

  Object.defineProperties(D.ext, Object.getOwnPropertyDescriptors({
    WBAR, wdockState, wdockSet, wdockSync, wdockRoom, wbarClick, widgetTop, widgetIn, widgetsClose,
  }));
})();
