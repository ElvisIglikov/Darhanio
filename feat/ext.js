// feat/ext.js — расширения Darhanio: реестр EXT_LIST и значки, окно модуля (X.float) и меню модуля (X.menu).
//
// Разделы: 68. Расширения Darhanio: «Калькулятор» и «Добавить своё расширение».
// Стили: css/64-ext.css, css/67-ext.css.
// Опоры: D.T, D.html, D.motion, D.on, D.popIn, D.ru, D.signal, D.t,
//   feat/html-win.js (D.hvw.hvwRaise, D.hvw.hvwPlace, D.hvw.hvwArea +4),
//   feat/nav-own.js (D.navOrder.railBtns, D.navOrder.pinRows, D.navOrder.extWinsChanged),
//   kit/menu.js (D.menu.shut, D.menu.open, D.menu.subRow), feat/html.js (D.hv.HV_ICONS, D.hv.hvIcon),
//   kit/toast.js (D.ui.toast).
// Зовут: feat/ext-api.js ×5, feat/mods.js ×5, feat/mods-okno.js ×4, feat/ext-wbar.js ×2, feat/mods-chat.js ×2,
//   feat/nav-order.js ×2, feat/nav-own.js ×2, feat/improve.js ×1, feat/ext-dock.js ×1, feat/ext-2.js ×1.
// Отдаёт D.ext: EXT_LIST, EXT_OPEN_KEY, extRu, extFloat, extMenu.
// Пишет в чужое: D.hv.HV_ICONS.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - вход в подсистему расширений (своих модулей ext/<id>.js). Части ниже по манифесту, подряд: feat/ext-api.js —
//     что видит модуль (globalThis.DarhanioExt), загрузка ext/<id>.js через фон, пункты в меню «…»; feat/ext-dock.js —
//     панель над полем ввода (календарь, заметки); feat/ext-wbar.js — кнопки виджетов в шапке и скрепка; ниже, после
//     чужих файлов, feat/ext-2.js — календарь и заметки в реестр.
//   - здесь то, на чём стоит любой модуль: строка реестра, значок, окно и меню. Имя файла прежнее: «реестр EXT_LIST —
//     feat/ext.js» называют подсказка «Моё расширение» (feat/ext-api.js), шапка ext/calc.js, docs и тесты.
//   - распил-2 (10.12): перенос строк 27–323 прежнего feat/ext.js без правок. Связь частей — D.ext: каждая
//     часть в конце дописывает своё «Object.defineProperties(D.ext, …)» (место — «D.ext ??= {}» здесь), у ранних
//     частей берёт «const {…} = D.ext»; имена поздних частей зовёт «D.ext.<имя>» в момент вызова. Открытые имена
//     D.ext для чужих файлов — прежние.
// Камни:
//   - подменю extMenu — D.menu.subRow (kit/menu.js: D.menu.sub с once и хуками m.eoEsc/m.eoPlaceSub): Esc E8
//     (feat/viewer-2.js) закрывает сперва открытое подменю, потом меню.
//   - окно расширения — запись в D.hvw.extWins (feat/html-win.js): по ней рейл, закреплённые строки (feat/nav-order.js) и
//     кнопки шапки (feat/ext-wbar.js) знают, открыто ли и свёрнуто ли окно; extMin зовёт D.navOrder.extWinsChanged.
// Проверка: tools/test/zones/rasshireniya/ (r3-calc-okno — окно, свернуть в кнопку; r3-calc-sloi — слой); подробно —
//   docs/resheniya/rasshireniya.md.
// Образец вызова (из модуля ext/<id>.js, X = globalThis.DarhanioExt — feat/ext-api.js):
//   const win = X.float({ id: ID, title: T.title, rect: { l, t, w: 256, h: 262 }, onClose: () => { win = null; },
//     onMenu: (e) => X.menu(e.clientX, e.clientY, [{ label: T.copy, icon: 'copy', fn: copy }, { sep: true }, X.pinItem(ID)]) });
//   win.body.append(root); win.size(300, 420);
(() => {
  const D = globalThis.Darhanio;
  D.ext ??= {}; // место частей расширений (feat/ext-api.js, feat/ext-dock.js, feat/ext-wbar.js) — в одной копии скрипта
  const { html, signal } = D;
  /* ───────────── 68. Расширения Darhanio: «Калькулятор» и «Добавить своё расширение» ─────────────

     Устройство (образец для своих расширений — ext/calc.js, в нём всё расписано):
     • EXT_LIST — реестр: новое расширение — одна строка здесь и файл ext/<id>.js (стили — ext/<id>.css, его — в
       web_accessible_resources манифеста). Файл грузит фон по требованию (background.js, darhanio:ext) в мир этого
       скрипта (ISOLATED): странице claude.ai globalThis.DarhanioExt не виден.
     • вход человека — левая панель (feat/nav-own.js): «Калькулятор», «Календарь» — в карточке на месте заметок
       (feat/nav-vidzhet.js), «Мои модули», «Моё расширение», «Расширения» (весь реестр). Пунктов в меню «…» правой полосы
       больше нет.
     • DarhanioExt — что модулю дано: register, float (плавающее окно той же механикой, что окна HTML: шапка с кружками,
       перетаскивание, края, слой, Esc, место помнится), menu (наше меню правой кнопкой с подменю), ask (самая быстрая
       модель через claude.ai: временный служебный чат, живой чат не трогаем), fonts, toast, signal (новая копия
       скрипта — всё снять).
     • Открытые окна — sessionStorage darhanio.ext.open: после F5 и автообновления встают на место. */
  const EXT_LIST = [
    // files — большое расширение частями, по порядку выполнения (bg/tabs.js); нет поля — один файл ext/<id>.js.
    { id: 'calc', ru: 'Калькулятор', en: 'Calculator', icon: 'calc', files: ['ext/calc-schet.js', 'ext/calc.js'] },
  ];
  const EXT_OPEN_KEY = 'darhanio.ext.open';
  const extRu = () => D.ru();
  Object.assign(D.hv.HV_ICONS, {
    calc: ['M7 2h10a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3z', 'M8 6h8v3.5H8z', 'M8.5 13.5h.01', 'M12 13.5h.01', 'M15.5 13.5h.01', 'M8.5 17.5h.01', 'M12 17.5h.01', 'M15.5 17.5h.01'],
    // Пазл — значок «своего расширения» (рисунок lucide «puzzle», лицензия ISC).
    puzzle: ['M19.44 7.85c-.05.32.06.65.29.88l1.57 1.57c.47.47.7 1.09.7 1.7s-.23 1.24-.7 1.71l-1.61 1.61a.98.98 0 0 1-.84.28c-.47-.07-.8-.48-.97-.93a2.5 2.5 0 1 0-3.21 3.22c.44.16.85.5.92.96a.98.98 0 0 1-.27.84l-1.61 1.61a2.4 2.4 0 0 1-1.7.7 2.4 2.4 0 0 1-1.71-.7l-1.57-1.57a1.03 1.03 0 0 0-.87-.29c-.5.07-.84.5-1.02.97a2.5 2.5 0 1 1-3.24-3.24c.47-.18.9-.53.97-1.02a1.03 1.03 0 0 0-.29-.87L2.7 13.7A2.4 2.4 0 0 1 2 12c0-.62.24-1.23.7-1.7l1.53-1.53c.24-.24.58-.35.92-.3.51.08.87.53 1.07 1.01a2.5 2.5 0 1 0 3.26-3.26c-.48-.2-.93-.56-1.01-1.07-.05-.34.06-.68.3-.92L10.3 2.7A2.4 2.4 0 0 1 12 2c.62 0 1.23.24 1.7.7l1.57 1.57c.23.23.56.34.88.29.49-.07.84-.5 1.02-.97a2.5 2.5 0 1 1 3.24 3.24c-.47.18-.9.53-.97 1.02z'],
    mic: ['M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z', 'M19 10v2a7 7 0 0 1-14 0v-2', 'M12 19v3'],
    backspace: ['M10 5a2 2 0 0 0-1.34.52l-6.33 5.74a1 1 0 0 0 0 1.48l6.33 5.74A2 2 0 0 0 10 19h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z', 'M12 9l6 6', 'M18 9l-6 6'],
    decimals: ['M5 18h.01', 'M12 6a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V9a3 3 0 0 1 3-3z', 'M19.5 6v12'],
    space: ['M3 13v4h18v-4'],
    trash: ['M3 6h18', 'M8 6V4h8v2', 'M6 6l1 14h10l1-14'],
  });

  // ── Окно расширения: та же оболочка, что у окон HTML (раздел 42б, П.4) ──
  const extRectKey = (id) => `darhanio.ext.${id}.rect`;
  function extOpenList(id, on) {
    let l = [];
    try { l = JSON.parse(sessionStorage.getItem(EXT_OPEN_KEY) || '[]'); } catch {}
    if (!Array.isArray(l)) l = [];
    l = l.filter((x) => x !== id && EXT_LIST.some((e) => e.id === x));
    if (on) l.push(id);
    try { if (l.length) sessionStorage.setItem(EXT_OPEN_KEY, JSON.stringify(l)); else sessionStorage.removeItem(EXT_OPEN_KEY); } catch {}
  }
  /* Свернуть (жёлтый кружок):
     как в Dock macOS — окно улетает в свою кнопку (наверху у «⋯» — раздел 68б, иначе закреплённая справа или слева), на
     кнопке точка «свёрнуто»; нажатие по ней — окно обратно. Кнопки на экране нет — свёрнутое не прячем молча: подсказка,
     где вернуть. */
  function extMinTarget(id) {
    const vis = (b) => b?.isConnected && !b.hidden && b.getClientRects().length && b.getBoundingClientRect().width > 0;
    return [document.querySelector(`.eo-wbar [data-eo-wb="${CSS.escape(id)}"]`), D.navOrder.railBtns.get(id), D.navOrder.pinRows.get(id)].find(vis) || null;
  }
  function extMinFly(w, t, on) {
    const r = w.box.getBoundingClientRect(), b = t.getBoundingClientRect();
    const k = Math.max(0.04, Math.min(b.width / r.width, b.height / r.height));
    const far = { opacity: 0.15, transform: `translate(${Math.round(b.left + b.width / 2 - (r.left + r.width / 2))}px, ${Math.round(b.top + b.height / 2 - (r.top + r.height / 2))}px) scale(${k})` };
    const near = { opacity: 1, transform: 'none' };
    return w.box.animate(on ? [near, far] : [far, near], { duration: D.motion('fly').duration, easing: on ? 'cubic-bezier(0.4, 0, 1, 1)' : 'cubic-bezier(0, 0, 0.2, 1)' });
  }
  function extMin(w, on) {
    if (w.min === on) return;
    w.min = on;
    D.navOrder.extWinsChanged(); // подсветка закреплённой строки и кнопки рейла — «открыто» только у видимого окна
    const t = extMinTarget(w.id);
    if (on) {
      if (w.box.contains(document.activeElement)) document.activeElement.blur();
      const a = t ? extMinFly(w, t, true) : w.box.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.94)' }], { duration: D.motion('win').duration, easing: 'ease-in' });
      a.finished.then(() => { if (w.min) w.box.hidden = true; }, () => { if (w.min) w.box.hidden = true; });
      if (!t) { const e = EXT_LIST.find((x) => x.id === w.id), ru = extRu(); D.ui.toast(ru ? `Свёрнуто. Вернуть — «Расширения» → «${e?.ru}»` : `Minimized. Restore: Extensions → ${e?.en}`, 3500); }
    } else {
      w.box.hidden = false;
      D.hvw.hvwRaise(w);
      if (t) extMinFly(w, t, false); else D.popIn(w.box, 'win');
    }
  }
  function extMax(w) {
    if (w.max) { const r = w.max; w.max = null; D.hvw.hvwPlace(w, r); } else { w.max = { ...w.rect }; D.hvw.hvwPlace(w, D.hvw.hvwArea()); }
    D.hvw.hvwMaxSync(w);
    D.hvw.hvwRaise(w);
    w.save();
  }
  /* Кружки шапки (r21-yazyk2): подписи — свои пары окна (Minimize, Maximize), ставятся заново по событию lang — у
     «Свернуть» и «Развернуть» есть и другие английские пары (поле ввода: Collapse, Expand), общий перевод (kit/text.js)
     взял бы последнюю записанную. Как у D.win (kit/win.js). */
  const XW_LIGHT = { close: () => D.t('Закрыть (Esc)', 'Close (Esc)'), min: () => D.T.minimize };
  let nameSeq = 0;
  D.on('lang', () => {
    for (const w of D.hvw.extWins.values()) {
      for (const b of w.lights.children) { const t = !b.disabled && XW_LIGHT[b.dataset.eoHvw]?.(); if (t) { b.dataset.eoTip = t; b.setAttribute('aria-label', t); } }
      if (!w.maxBtn.disabled) D.hvw.hvwMaxSync(w);
    }
  });
  // titleData — заголовок не наша подпись, а данные (имя своего модуля): translate="no", смена языка его не переводит.
  function extFloat({ id, title, titleData = false, rect, lim, onClose, onMenu, buttons = [], noMax = false, noMin = false }) {
    const old = D.hvw.extWins.get(id);
    if (old) { D.hvw.hvwRaise(old); return old.api; }
    const box = document.createElement('div');
    box.className = 'eo-hvw eo-xw';
    box.dataset.eoExt = id;
    box.setAttribute('role', 'region');
    const head = document.createElement('div');
    head.className = 'eo-hvw-head';
    const lights = document.createElement('div');
    lights.className = 'eo-hvw-lights';
    const name = document.createElement('span');
    name.className = 'eo-hvw-name';
    name.textContent = title;
    // Данные: имя окна — из подписи (translate="no" действует и на него); наша подпись — aria-label (переводит kit/text.js;
    // подпись в шапке хозяин может занять своим — у календаря там «Нед Мес Год»).
    if (titleData) { name.id = `eo-xw-name-${++nameSeq}`; name.translate = false; box.setAttribute('aria-labelledby', name.id); } else box.setAttribute('aria-label', title);
    const body = document.createElement('div');
    body.className = 'eo-hvw-body eo-xw-body';
    head.append(lights, name);
    box.append(head, body);
    const ac2 = new AbortController();
    const w = { id, ext: true, box, lights, rect: { l: 0, t: 0, w: 300, h: 420 }, max: null, min: false, lim: lim || D.hvw.HVW_MIN };
    w.save = () => { if (w.max) return; try { localStorage.setItem(extRectKey(id), JSON.stringify(w.rect)); } catch {} }; // развёрнутое не пишем — после F5 прежний размер
    /* Кружки как у окон HTML: красный — закрыть, жёлтый — свернуть (окно прячется со всем набранным; вернуть — тем же
       пунктом меню «…»), зелёный и двойной щелчок по шапке — на всё окно браузера и обратно. */
    const light = (bid, label, sym, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eo-hvw-light';
      b.dataset.eoHvw = bid;
      b.textContent = sym;
      b.dataset.eoTip = label; // подсказка как у родных (kit/toast.js)
      b.setAttribute('aria-label', label);
      b.addEventListener('pointerdown', (e) => e.preventDefault(), { signal: ac2.signal }); // фокус остаётся в строке окна
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); }, { signal: ac2.signal });
      lights.append(b);
      return b;
    };
    light('close', XW_LIGHT.close(), '×', () => w.close());
    const minBtn = light('min', XW_LIGHT.min(), '−', () => extMin(w, true));
    w.maxBtn = light('max', '', '+', () => extMax(w));
    /* noMax — окно не разворачивается (калькулятор): зелёный кружок серый и не нажимается — как у окон macOS без «развернуть»; двойной щелчок по шапке — тоже. */
    // noMin — у вопроса перед первым разбором нет пункта в «Расширениях», чтобы вернуть его после сворачивания.
    for (const b of [noMin && minBtn, noMax && w.maxBtn]) if (b) {
      b.disabled = true; b.dataset.off = ''; delete b.dataset.eoTip; b.setAttribute('aria-hidden', 'true');
    }
    if (!noMax) D.hvw.hvwMaxSync(w);
    for (const bt of buttons) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eo-hv-btn';
      b.dataset.eoHv = bt.id;
      b.dataset.eoTip = bt.label;
      b.setAttribute('aria-label', bt.label);
      b.append(D.hv.hvIcon(bt.icon, 16));
      // Кнопка меню — как кнопки меню шапки: повторное нажатие закрывает меню (m.eoToggle — общий «щелчок
      // мимо» его не трогает), aria-expanded — открыто ли.
      if (bt.menu) { b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false'); }
      b.addEventListener('pointerdown', (e) => e.preventDefault(), { signal: ac2.signal }); // фокус остаётся в окне
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (bt.menu && document.querySelector('.eo-xw-ctx')?.eoToggle === b) { D.menu.shut(); return; }
        bt.fn(b, e);
        const m = bt.menu && document.querySelector('.eo-xw-ctx');
        if (m) { m.eoToggle = b; b.setAttribute('aria-expanded', 'true'); m.eoOnClose = () => b.setAttribute('aria-expanded', 'false'); }
      }, { signal: ac2.signal });
      head.append(b);
    }
    head.addEventListener('dblclick', (e) => { if (!noMax && !e.target.closest('button')) extMax(w); }, { signal: ac2.signal });
    head.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) D.hvw.hvwGesture(w, e, ''); }, { signal: ac2.signal });
    for (const dir of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
      const g = document.createElement('div');
      g.className = 'eo-hvw-rz';
      g.dataset.dir = dir;
      g.addEventListener('pointerdown', (e) => D.hvw.hvwGesture(w, e, dir), { signal: ac2.signal });
      box.append(g);
    }
    box.addEventListener('pointerdown', () => D.hvw.hvwRaise(w), { capture: true, signal: ac2.signal });
    box.addEventListener('focusin', () => D.hvw.hvwRaise(w), { signal: ac2.signal });
    // Правая кнопка по окну — меню модуля (Shift или Option — меню Chrome, как везде у нас).
    box.addEventListener('contextmenu', (e) => {
      if (!onMenu || e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      onMenu(e);
    }, { signal: ac2.signal });
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(extRectKey(id)) || 'null'); } catch {}
    const r0 = saved?.w ? saved : rect || { l: innerWidth - 324, t: Math.max(60, innerHeight - 520), w: 300, h: 420 };
    w.close = (why) => {
      if (D.hvw.extWins.get(id) !== w) return;
      D.hvw.extWins.delete(id);
      ac2.abort();
      if (why !== 'stop') extOpenList(id, false);
      const gone = () => box.remove();
      if (why === 'stop') gone(); else box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D.motion().duration }).finished.then(gone, gone);
      try { onClose?.(why || 'user'); } catch {}
      if (why !== 'stop') D.navOrder.extWinsChanged();
    };
    w.api = { box, body, head, close: () => w.close(), raise: () => (w.min ? extMin(w, false) : D.hvw.hvwRaise(w)), hidden: () => w.min, setTitle: (t) => { name.textContent = t; if (!titleData) box.setAttribute('aria-label', t); },
      // Размер по кнопке модуля (три размера калькулятора): правый верхний угол на месте, окно — в экране.
      // lim — новый нижний предел (калькулятор без клавиш ниже, чем с ними).
      size: (ww, hh, nlim) => {
        if (nlim) w.lim = nlim;
        if (w.max) { w.max = null; D.hvw.hvwMaxSync(w); }
        const r = w.rect;
        D.hvw.hvwPlace(w, { l: r.l + r.w - ww, t: Math.max(0, Math.min(r.t, innerHeight - hh - 8)), w: ww, h: hh });
        w.save();
      },
      rect: () => ({ ...w.rect }),
      nameEl: name };
    D.hvw.extWins.set(id, w);
    D.hvw.hvwPlace(w, r0);
    D.hvw.hvwRaise(w);
    document.body.append(box);
    D.popIn(box, 'win');
    extOpenList(id, true);
    D.navOrder.extWinsChanged();
    return w.api;
  }
  addEventListener('resize', () => { for (const w of D.hvw.extWins.values()) D.hvw.hvwPlace(w, w.max ? D.hvw.hvwArea() : w.rect); }, { signal });
  signal.addEventListener('abort', () => { for (const w of [...D.hvw.extWins.values()]) w.close('stop'); });

  // ── Меню правой кнопкой для модуля: наше .eo-ctx (вид, стрелки, Esc, щелчок мимо — как у меню шапки) ──
  // items: { label, icon, fn } — пункт; { label, icon, checked, fn } — с галочкой; { sep: true }; { head: 'текст' };
  // { id, label, icon, value: () => 'сейчас', items: [{ label, on: () => bool, pick, font }] } — подменю «Имя  значение ›».
  // { label, row: [[v, 'S', 'подсказка'], …], on: (v) => bool, pick: (v) } — ряд кнопок, как «Размер» в меню номера и
  // миниатюр: меняет сразу, меню не закрывается.
  const ic = (name) => D.hv.hvIcon(name, 16); // значки — узлами hvIcon: в реестре D.icon их нет; '' — пустое место 16 px
  /* Шаг 8в: оболочка — движок D.menu.open (посадка у точки, фокус, стрелки, Esc, щелчок мимо), строки — те же.
     Якорь прокрутки — m.eoAnchor (модуль: корень заметок, плитка файла), кнопка-переключатель — m.eoToggle (ставят
     кнопка окна и feat/mods.js после открытия): движок их читает, как старые закрывалки. */
  function extMenu(x, y, items, anchor) {
    // Пустой пункт (X.pinItem у модуля со своей строкой — null) — пропуск; черта в начале, в конце и вторая подряд — тоже.
    items = items.filter(Boolean).filter((it, i, a) => !it.sep || (i > 0 && i < a.length - 1 && !a[i - 1].sep));
    /* Меню закрылось (выбор, Esc, щелчок мимо) — фокус туда, где был (строка окна), иначе набор уйдёт в поле чата. */
    let back = document.activeElement;
    const { el: m } = D.menu.open({ id: 'ext', at: { x, y }, cls: 'eo-cols-ctx eo-xw-ctx eo-ctx-vetka', items: [], build, onClose });
    function onClose() {
      try { m.eoOnClose?.(); } catch {}
      setTimeout(() => {
        const a = document.activeElement;
        if (back?.isConnected && back !== document.body && (!a || a === document.body || a === document.documentElement)) back.focus({ preventScroll: true });
      }, 0);
    }
    return m;
    function build(m) {
      for (const it of items) {
        if (it.sep) { const d = document.createElement('div'); d.className = 'eo-ctx-sep'; m.append(d); continue; }
        if (it.head) { const h = document.createElement('div'); h.className = 'eo-ctx-head'; h.textContent = it.head; m.append(h); continue; }
        if (it.row) {
          const r = document.createElement('div');
          r.className = 'eo-ctx-row';
          const lab = document.createElement('span');
          lab.textContent = it.label;
          r.append(lab);
          const bs = it.row.map(([v, txt, tip]) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'eo-ctx-opt';
            b.setAttribute('role', 'menuitemradio');
            b.setAttribute('aria-label', tip);
            b.dataset.eoTip = tip;
            b.textContent = txt;
            b.setAttribute('aria-checked', String(!!it.on(v)));
            b.addEventListener('click', (e) => {
              e.preventDefault(); e.stopPropagation();
              it.pick(v);
              bs.forEach((o, i) => o.setAttribute('aria-checked', String(!!it.on(it.row[i][0]))));
              // Меню открыто, а модуль увёл фокус в своё поле (заметки: «Вид: Список» — в пункт). Esc в поле меню не
              // берёт (feat/viewer-8.js) — меню висело над заметкой. Фокус — на кнопку, поле — возврат после закрытия.
              const a = document.activeElement;
              if (m.isConnected && a && a !== document.body && !m.contains(a)) { m.eoPrev = back = a; b.focus({ preventScroll: true }); }
            });
            return b;
          });
          r.append(...bs);
          m.append(r);
          continue;
        }
        if (it.items) {
          D.menu.subRow(m, { id: it.id, icon: ic(it.icon || ''), label: it.label, value: it.value || (() => ''),
            sub: it.items.map((s) => {
              let label = s.label;
              if (s.font) { label = document.createElement('span'); label.className = 'eo-pf-name'; label.textContent = s.label; label.style.fontFamily = s.font; }
              return { icon: ic(s.icon || ''), label, check: s.on, run: () => s.pick() };
            }) });
          continue;
        }
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'eo-ctx-item';
        const check = typeof it.checked === 'boolean';
        b.setAttribute('role', check ? 'menuitemcheckbox' : 'menuitem');
        const mark = D.hv.hvIcon('check', 16);
        mark.classList.add('eo-ctx-mark');
        if (check) b.setAttribute('aria-checked', String(it.checked));
        b.append(mark, D.hv.hvIcon(it.icon || '', 16), it.label);
        if (it.disabled) b.disabled = true;
        b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); D.menu.shut(); it.fn(); });
        m.append(b);
      }
      m.eoAnchor = anchor || null;
    }
  }

  Object.defineProperties(D.ext, Object.getOwnPropertyDescriptors({
    EXT_LIST, EXT_OPEN_KEY, extRu, extFloat, extMenu,
  }));
})();
