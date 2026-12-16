// feat/dock.js — поле и раскладка: шапка и поле в правой панели, правая панель, «Панель активности», строка под полем, ⌘⏎.
// Пила (tools/pila) из content.js: «вход», «1. Шапка и поле ввода в правой панели», «5. Правая панель всегда открыта». Часть 1 из 6: порядок действий при загрузке (п. 2.3).
//
// Разделы: 1. Шапка и поле ввода в правой панели; 5. Правая панель всегда открыта.
// Стили: css/02-dock.css, css/04-dock.css, css/10-dock.css, css/12-dock.css, css/14-annot.css, css/16-dock.css,
//   css/28-header.css, css/29-dock.css, css/32-dock.css, css/34-dock.css, css/48-dock.css, css/53-dock.css,
//   css/68-dock.css.
// Опоры: D.SEL, D.html, D.on, D.onStart, D.qsAll, D.shown, D.sidePane, D.signal, D.t,
//   core/loop.js (D.loop.chatSlot, D.loop.schedule), core/store-2.js (D.store.lookGet, D.store.lookSet),
//   feat/fullview.js (D.fullview.pmin, D.fullview.setPmin), kit/api.js (D.api.sessionId),
//   feat/dock-6.js (D.dock.sheetSync), feat/ext-dock.js (D.ext.wdockRoom).
// Зовут: feat/dock-6.js ×9, feat/fullview.js ×8, feat/themes.js ×5, feat/watchdog.js ×5, feat/header.js ×4,
//   core/store.js ×4, feat/html-panel.js ×4, feat/dock-2.js ×3, feat/dock-4.js ×3, core/loop-2.js ×2,
//   feat/html-2.js ×2, feat/ext-dock.js ×2, feat/limits-days.js ×1, feat/uizoom.js ×1, feat/context-2.js ×1,
//   feat/dock-3.js ×1, feat/viewer.js ×1, feat/html-tiles-view.js ×1, kit/cols.js ×1, feat/header-2.js ×1,
//   feat/modes.js ×1, feat/bookmarks.js ×1, feat/bookmarks-3.js ×1, feat/bookmarks-send.js ×1, feat/select.js ×1.
// Отдаёт D.dock: KEY, chatHidden, stripHasTab, enabled, onCode, setVar, titleTextEl, ctx2d, predock, DROP_KEY, gripAt,
//   gripPoleOff, drop, LOW_KEY, wdTop, wdMax, dropNow, lowH, layout, paneSlot, paneBox, SIDE_KEY, sideButton,
//   sideOpen, sideUp, sideCol, lastSide, keepSideOpen, userToggledSide, sideAuto.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - обычное поле ввода со «Свернуть»:
//     боковое поле было сделано и отвергнуто — не возвращать.
//   - тянулка высоты поля, по умолчанию — максимум; у высокого и низкого поля раздельные ключи.
//   - новый чат без растянутого поля и мигания правой панели: в момент отправки html.eo-predock
//     держит раскладку по прошлой (darhanio.dock) — неверный промежуточный кадр заметен.
//   - равные отступы мерим по чернилам букв и значков (inkBox, measureText), а не по коробкам: у шрифтов свои пустые
//     поля сверху и снизу.
// Камни:
//   - правая панель — только видимый `[data-perf-region="side_pane"]` (sidePane, 834006e): claude.ai держит закрытую
//     вкладку файла невидимой со своим side_pane — поле уезжало влево узкой полосой.
//   - название сессии ищем несколькими способами и метим data-eo-title-text (titleTextEl): 03.12 claude.ai убрал
//     класс text-body у .truncate, и шапка развалилась.
//   - eo-predock снимаем в кадре прихода настоящей панели, иначе через 10 с — без срока поле залипнет; верх поля — от
//     низа названия, не от прошлого поля (у нового чата название другой длины).
//   - inkBox берёт только строки выше низа элемента: Range отдаёт и строки, скрытые line-clamp.
// Проверка: tools/test/zones/pole/; подробно — docs/resheniya/pole.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, shown, sidePane, signal } = D;

  const KEY = 'darhanio.layout';
  /* (зеркало 0.6.80): «Expand» у файла во вкладке панели — claude.ai делает невидимой колонку чата, файл на всю
     ширину. Шапки и поля на экране нет — переноса быть не должно (иначе у файла пустые полосы сверху и снизу). */
  // колонка — видимая (D.loop.chatSlot), не первая в документе: claude.ai держит скрытые колонки, первая скрытая
  // давала «чат скрыт» при видимом чате. Видимых нет — chatSlot отдаёт первую, она и скрыта.
  const chatHidden = () => { const c = D.loop.chatSlot()?.[1] || document.querySelector('.epitaxy-chat-panel'); return !!c && !shown(c); };
  /* r-oflajn (живой стенд 15.12, сессии Remote Control не в сети): claude.ai рисует поле такой сессии на 0,1–0,5 с и ставит
     на его место карточку «Ваш компьютер больше не подключен к этой сессии» (SEL.promptOffline). Перенос успевал включиться:
     шапка и высокое поле на 3–5 кадров уезжали в правую панель и назад (eo-dock на миг после перехода — мигание). Что сессия
     не в сети, видно раньше карточки — по подписи её ряда в левом списке (« Remote Control · Не в сети», SEL.rowNote): поле
     такой сессии не переносим. Подпись устарела (компьютер вернулся, список ещё нет) — поле живёт дольше OFFLINE_HOLD и
     переносится как обычно. */
  const OFFLINE_HOLD = 3000;
  let offPrompt = null, offSince = 0;
  function offlineHold(prompt) {
    const sid = D.api?.sessionId?.();
    const note = sid && D.qsAll(SEL.rowNote).find((n) => n.closest(SEL.rowLink)?.getAttribute('href')?.endsWith(`/${sid}`));
    if (!note || !/не в сети|offline/i.test(note.textContent)) { offPrompt = null; return false; }
    if (offPrompt !== prompt) { offPrompt = prompt; offSince = performance.now(); setTimeout(D.loop.schedule, OFFLINE_HOLD + 50); }
    return performance.now() - offSince < OFFLINE_HOLD;
  }
  // В строке вкладок панели есть открытая вкладка («📁 Файлы», файл…), а не только «+»: видимый текст вне «+».
  const stripHasTab = (pane) => {
    const strip = pane?.querySelector('[data-side-panel-strip]');
    if (!strip) return false;
    const w = document.createTreeWalker(strip, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) {
      if (!n.textContent.trim() || n.parentElement.closest('button[aria-label="Новая вкладка"], button[aria-label="New tab"]')) continue;
      if (n.parentElement.getBoundingClientRect().width > 4) return true; // sr-only (1px) не считаем
    }
    return false;
  };
  const GAP = 12;

  /* ───────────── 1. Шапка и поле ввода в правой панели ───────────── */

  // Текущие сдвиги. Их не вычисляем заранее: ставим, меряем, где элемент оказался, и поправляем.
  // pt — отступ содержимого панели сверху (под шапкой), null — ещё не ставили (берём высоту шапки).
  const v = { tx: 0, ty: 0, px: 0, pb: 0, py: 0, pt: null, tty: 0 };
  const VARS = ['--eo-t-x', '--eo-t-y', '--eo-p-x', '--eo-p-b', '--eo-p-y', '--eo-pt', '--eo-tt-y', '--eo-w', '--eo-pw', '--eo-th', '--eo-ph', '--eo-tb-y', '--eo-tb-r', '--eo-chev-x', '--eo-chev-y', '--eo-strip-end', '--eo-grip-x', '--eo-grip-y', '--eo-grip-w', '--eo-low-h'];
  /* WF2 09.12 (Г2а): переменные, что меняются на ходу (вставка снимка, новая строка в поле), — не на
     <html>, а на своём потребителе: перемена инлайн-стиля <html> — пересчёт стилей всего документа (lenta-4000 — 80 тыс.
     узлов, 127–178 мс на вставку), на потребителе — только его поддерево. --eo-ph — на каждой side_pane (её padding-bottom,
     css/02-dock.css), --eo-grip-* — на ручке .eo-grip (css/04-dock.css). С <html> их тоже снимаем (VARS выше): там они
     остаются от прежней копии скрипта. */
  const GRIP_VARS = ['--eo-grip-x', '--eo-grip-y', '--eo-grip-w'];

  const enabled = () => D.store.lookGet(KEY) !== '0';
  const onCode = () => location.pathname.startsWith('/code');
  // el — узел-носитель (WF2 Г2а: потребитель переменной); без него — <html>, как у всех прежних вызовов.
  const setVar = (name, px, el = html) => el.style.setProperty(name, `${Math.round(px * 100) / 100}px`);

  /* Текст названия сессии в шапке. claude.ai меняет служебные классы (03.12.2026 убрал «text-body» у «.truncate» — шапка
     развалилась), поэтому ищем несколькими способами и помечаем найденное своим data-eo-title-text: CSS опирается
     только на нашу метку. Идёт переименование (вместо текста поле) — null. */
  /* WF2 09.12 (Г2а, шаги кадра): метку снимаем с прошлого помеченного узла, а не поиском [data-eo-title-text] по всему
     документу — его зовут на каждом кадре (раскладка, шапка, сторож), и на lenta-4000 поиск стоил 0,4 мс на круг.
     undefined — ещё не искали: первый вызов один раз снимает метки, оставленные прежней копией скрипта. */
  let titleMarked;
  function titleTextEl(bar) {
    const h = bar?.querySelector('h2');
    let el = h?.querySelector('.truncate');
    if (h && !el) {
      const btn = h.querySelector('button');
      el = btn && [...btn.querySelectorAll('span, div')].find((e) => e.textContent.trim() && !e.querySelector('svg, input, textarea') &&
        ![...e.children].some((c) => c.textContent.trim()));
    }
    if (el?.closest(D.SEL.field)) el = null;
    if (titleMarked === undefined) { for (const o of document.querySelectorAll('[data-eo-title-text]')) if (o !== el) o.removeAttribute('data-eo-title-text'); }
    else if (titleMarked && titleMarked !== el) titleMarked.removeAttribute('data-eo-title-text');
    if (el && !el.hasAttribute('data-eo-title-text')) { el.setAttribute('data-eo-title-text', ''); el.translate = false; } // имя чата — данные: метка делает узел нашим, смена языка его не переводит (kit/text.js)
    titleMarked = el || null;
    return el || null;
  }

  function off() {
    if (!html.classList.contains('eo-dock')) return;
    html.classList.remove('eo-dock', 'eo-tall', 'eo-lowh', 'eo-tnone', 'eo-tabline');
    for (const n of VARS) html.style.removeProperty(n);
    // WF2 Г2а: снятие — с тех же узлов, куда ставил layout (все side_pane, включая невидимые, и ручка).
    for (const sp of D.qsAll(SEL.panel)) sp.style.removeProperty('--eo-ph');
    if (grip) for (const n of GRIP_VARS) grip.style.removeProperty(n);
    Object.assign(v, { tx: 0, ty: 0, px: 0, pb: 0, py: 0, pt: null, tty: 0 });
  }

  function apply() {
    setVar('--eo-t-x', v.tx); setVar('--eo-t-y', v.ty);
    setVar('--eo-p-x', v.px); setVar('--eo-p-b', v.pb); setVar('--eo-p-y', v.py);
    if (v.pt !== null) setVar('--eo-pt', v.pt);
    setVar('--eo-tt-y', v.tty);
  }

  /* Равные отступы в правой панели: верх панели → название → строка «+» →
     поле ввода → строка «Opus 5.5» → низ панели. Все пять равны отступу от поля до строки «Opus 5.5»
     (его задаёт claude.ai, человеку он нравится). Меряем по чернилам букв и значков, а не по коробкам элементов:
     у шрифтов свои пустые поля сверху и снизу. Чернила букв — через measureText на холсте тем же шрифтом. */
  const ctx2d = document.createElement('canvas').getContext('2d');
  function inkBox(el) {
    if (!el) return null;
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => {
        if (!n.textContent.trim()) return NodeFilter.FILTER_SKIP;
        const b = n.parentElement.getBoundingClientRect();
        return b.width > 2 && b.height > 2 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP; // не sr-only
      },
    });
    const n = walk.nextNode();
    if (!n) return null;
    const range = document.createRange();
    range.selectNodeContents(n);
    const b = range.getBoundingClientRect();
    if (!b.height) return null;
    const cs = getComputedStyle(n.parentElement);
    ctx2d.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const m = ctx2d.measureText(n.textContent.trim());
    const base = b.top + m.fontBoundingBoxAscent; // базовая линия: верх строки + высота шрифта над ней
    // Текст в несколько строк (название сессии в две строки, 0.6.21): низ — по последней строке.
    // Строки, скрытые -webkit-line-clamp (название длиннее трёх строк), Range тоже возвращает — их не считаем: берём
    // только строки, что начинаются выше низа самого элемента (иначе под названием пустота до 126 px).
    const clipBottom = n.parentElement.getBoundingClientRect().bottom;
    const rects = [...range.getClientRects()].filter((r) => r.height && r.top < clipBottom - 1);
    const lastBase = (rects.length ? rects[rects.length - 1].top : b.top) + m.fontBoundingBoxAscent;
    return { top: base - m.actualBoundingBoxAscent, bottom: lastBase + m.actualBoundingBoxDescent };
  }

  /* Отправка с «Новой сессии»: адрес ещё ~1,5 с /code («Запуск сессии»), правой панели нет —
     поле сжималось по центру, потом появлялась пустая панель «Изменения / Файлы», и только тогда поле уезжало вправо.
     Теперь в момент отправки ставим html.eo-predock: раскладка берёт «панель» по прошлым размерам (darhanio.dock),
     колонку чата сразу сужаем на её ширину (метка data-eo-chat-slot) — поле и шапка сразу на своих местах.
     Настоящая панель появилась — eo-predock снимаем в том же кадре. Нет за 10 с — тоже снимаем. */
  const DOCK_KEY = 'darhanio.dock';
  let predockUntil = 0;
  // predock() при уже включённом переносе — «заморозка»: раскладка стоит как была, пока не появится панель.
  let frozen = false;
  // Замер раскладки — свой у окна (окна разного размера), без перекличек: сперва вкладка, нет — общий.
  const savedDock = () => { try { return JSON.parse(sessionStorage.getItem(DOCK_KEY) || localStorage.getItem(DOCK_KEY) || 'null'); } catch { return null; } };
  function predock() {
    const sd = savedDock();
    if (!enabled() || !sd || D.store.lookGet('darhanio.sideHidden') === '1') return;
    predockUntil = performance.now() + 10000;
    frozen = html.classList.contains('eo-dock');
    setTimeout(D.loop.schedule, 10100); // сессия так и не открылась — снять (layout сам по таймеру не идёт)
    html.classList.add('eo-predock');
    setVar('--eo-pre-gap', sd.w + sd.gap);
    const slot = D.loop.chatSlot()?.[0] || document.querySelector('.tiles-slot:has(.epitaxy-chat-panel)'); // слот видимой колонки
    if (slot) slot.setAttribute('data-eo-chat-slot', '');
    layout();
  }
  function endPredock() {
    if (!html.classList.contains('eo-predock')) return;
    html.classList.remove('eo-predock');
    frozen = false;
    html.style.removeProperty('--eo-pre-gap');
    for (const e of document.querySelectorAll('[data-eo-chat-slot]')) e.removeAttribute('data-eo-chat-slot');
  }
  signal.addEventListener('abort', endPredock);

  /* Тянулка: ручка на верхней кромке высокого поля ввода (eo-tall) — тянешь вниз, поле ниже,
     вверх — выше. drop — на сколько px верх поля ниже самого высокого положения; 0 — максимум (по умолчанию).
     Хранится в localStorage; поле не ниже MIN_FIELD. Двойной щелчок — снова максимум, Esc во время тяги — как было. */
  const DROP_KEY = 'darhanio.promptDrop';
  const MIN_FIELD = 120;
  let drop = 0; // читается из вида вкладки после его объявления (раздел 18): lookGet здесь ещё недоступен
  let dropMax = 0; // сколько можно опустить при нынешней высоте панели (считает layout)
  // Для ручки заметок (раздел 68б, 10.12): самый высокий верх заметок, предел их высоты, действующий drop; null — нет.
  let wdTop = null, wdMax = null, dropEff = 0;
  /* открыт файл — поле
     низкое, и та же ручка задаёт ему высоту. lowH — высота редактора поля, 0 — по тексту, как у claude.ai (по
     умолчанию); своя величина, не drop: у высокого поля по умолчанию максимум. Над полем остаётся не меньше
     MIN_FIELD px файла (lowMax считает layout). Двойной щелчок — снова по тексту. */
  const LOW_KEY = 'darhanio.promptLowH';
  let lowH = 0; // как drop — из вида вкладки (lookDrop)
  let lowMax = 0;
  const lowEditor = () => document.querySelector('.epitaxy-prompt [data-cds="ChatComposerEditor"]');
  //
  // щелчок по тянулке полный просмотр больше не включает — она только тянет высоту.
  /* r21-poloska: ручка — та же кнопка, что «⌄» за «+»
     (одно состояние D.fullview.pmin): подсказка и подпись как у неё, фокус Tab, Enter и пробел. Есть и вне дока — над
     полем в колонке чата (ставит fullview.js pminView, атрибут data-eo-pole): там и в свёрнутом поле только щелчок. */
  const GRIP_TALL = () => D.t('Свернуть', 'Collapse');
  const GRIP_LOW = GRIP_TALL;
  const GRIP_MIN = () => D.t('Развернуть (Esc)', 'Expand (Esc)');
  const gripTap = () => !html.classList.contains('eo-dock') || D.fullview.pmin; // тянуть нечего — только нажатие
  let grip = null;
  function gripEl() {
    if (grip?.isConnected) return grip;
    grip = document.createElement('div');
    grip.className = 'eo-grip';
    grip.setAttribute('role', 'button');
    grip.tabIndex = 0;
    let start = null;
    const end = (keep) => {
      if (!start) return;
      if (start.tap) keep = false; // тяги не было — памяти высоты не трогаем
      if (!keep) { if (start.low) lowH = start.lowH; else drop = start.drop; }
      else D.store.lookSet(start.low ? LOW_KEY : DROP_KEY, String(Math.round(start.low ? lowH : drop)));
      start = null;
      html.classList.remove('eo-grip-drag');
      removeEventListener('keydown', onKey, true);
      D.loop.schedule();
    };
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(false); } };
    grip.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const low = !html.classList.contains('eo-tall');
      // Низкое поле тянем от видимой высоты редактора (текст уже выше сохранённой — без мёртвого хода).
      start = { y: e.clientY, low, drop: Math.min(drop, dropMax), lowH, h: low ? Math.min(lowMax, lowEditor()?.getBoundingClientRect().height || 0) : 0, tap: gripTap() };
      grip.setPointerCapture(e.pointerId);
      // r21-hvosty2: тянуть нечего (только нажатие) — курсор «рука» и на время нажатия, класс тяги (ns-resize) не ставим
      if (!start.tap) html.classList.add('eo-grip-drag');
      // WF1 09.12 (Г2 2.6): signal — тяга шла при смене копии, отпускания нет: Esc звал бы end() старой копии.
      addEventListener('keydown', onKey, { capture: true, signal });
    }, { signal });
    grip.addEventListener('pointermove', (e) => {
      if (!start || start.tap) return;
      if (start.low) {
        lowH = Math.max(0, Math.min(lowMax, start.h - (e.clientY - start.y)));
        if (lowH < 40) lowH = 0; // меньше строки — по тексту
      } else drop = Math.max(0, Math.min(dropMax, start.drop + e.clientY - start.y));
      D.loop.schedule();
    }, { signal });
    // над полем
    // сбоку было две полоски — тянулка по центру и «Свернуть» у правого края (раздел 53, pminView). Осталась тянулка:
    // щелчок без сдвига — свернуть поле в одну строку и развернуть обратно (свёрнутое не тянем); двойной — как был.
    let clickT = 0;
    grip.addEventListener('pointerup', (e) => {
      const click = !!start && Math.abs(e.clientY - start.y) <= 4;
      end(!click);
      if (!click) return;
      clearTimeout(clickT);
      if (D.fullview.pmin) D.fullview.setPmin(false);
      else if (gripTap()) D.fullview.setPmin(true); // вне дока двойной щелчок ничего не значит — не ждём
      else clickT = setTimeout(() => D.fullview.setPmin(true), 280); // ждём второго щелчка: двойной не сворачивает
    }, { signal });
    grip.addEventListener('keydown', (e) => {
      if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat || e.isComposing) return;
      e.preventDefault();
      e.stopPropagation();
      clearTimeout(clickT);
      D.fullview.setPmin(!D.fullview.pmin);
    }, { signal });
    grip.addEventListener('pointercancel', () => end(false), { signal });
    grip.addEventListener('dblclick', () => {
      clearTimeout(clickT);
      if (gripTap()) return;
      const low = !html.classList.contains('eo-tall');
      if (low) lowH = 0; else drop = 0;
      D.store.lookSet(low ? LOW_KEY : DROP_KEY, '0');
      D.loop.schedule();
    }, { signal });
    document.body.append(grip);
    /* WF1 09.12 (доводка Г2 2.6): тяга шла при смене копии — снимаем и eo-grip-drag. Раньше его снимал Esc через end()
       старой копии; теперь её keydown снят по signal, а класс на <html> переживает копию: правило css/04-dock.css
       (курсор «тянуть», запрет выделения на всей странице) держалось до перезагрузки вкладки. Только при живой тяге
       (start): новая копия своей тяги в этот миг ещё начать не могла, но чужой класс без нужды не трогаем. */
    signal.addEventListener('abort', () => { grip?.remove(); if (start) html.classList.remove('eo-grip-drag'); });
    return grip;
  }

  /* Плитка правой панели в строке плиток с колонкой чата (вкладки внутри панели — свои плитки, их не берём); null — нет. */
  function paneSlot(pane = sidePane()) {
    const chat = D.loop.chatSlot()?.[0] || document.getElementsByClassName(SEL.chatPanel)[0]?.closest(SEL.tileSlot); // видимой колонки
    if (!chat || !pane) return null;
    for (let s = pane.closest(SEL.tileSlot); s; s = s.parentElement?.closest(SEL.tileSlot)) if (s.parentElement === chat.parentElement) return s === chat ? null : s;
    return null;
  }
  /* Видимая правая панель — её коробка, обрезанная по своей плитке и краю окна. Левую панель скрыли — claude.ai ~1,1 с держит плитки долями, а оболочке панели сразу
     даёт ширину по новой доле: панель шире своей плитки и вылезает влево (на видео 1146 → 1039 из 1600), под колонку
     чата — та выше панели (CSS 1). Шапка, поле и туннель шли за коробкой панели, а колонка чата — за плиткой: поле и
     шапка уезжали влево на чат, между краем туннеля и плиткой — полоса фона чата и линия плитки поверх поля. Видна
     панель только в своей плитке — от неё и меряем. */
  function paneBox(pane = sidePane()) {
    const r = pane?.getBoundingClientRect();
    if (!r) return null;
    let left = r.left;
    const s = paneSlot(pane);
    const sr = s?.getBoundingClientRect();
    if (sr && sr.left > left) left = Math.min(r.right, sr.left + (parseFloat(getComputedStyle(s).borderLeftWidth) || 0));
    const right = Math.min(r.right, html.clientWidth);
    return { left, top: r.top, right, bottom: r.bottom, width: Math.max(0, right - left), height: r.height };
  }

  /* WF2 Г2а (ревью): ранние выходы layout (поле заморожено на predock, возврат из полного просмотра) — новой side_pane
     высоту поля дать сразу, прошлой (ставила layout): с <html> она больше не наследуется, а eo-dock уже стоит. */
  let phLast = null;
  function phKeep() {
    if (phLast === null) return;
    for (const sp of D.qsAll(SEL.panel)) if (!sp.style.getPropertyValue('--eo-ph')) setVar('--eo-ph', phLast, sp);
  }

  /* 10.12: claude.ai вынес строку «Changes» меню пустой панели вне
     [data-cds-short-rows] — прятали только их, и поле начиналось под строкой. Корень меню — от short-rows (запасной —
     текст пункта вне строки вкладок) вверх, пока родитель не содержит строку вкладок и «+»; метка data-eo-launch
     (CSS 4 прячет), верх высокого поля — от корня. */
  const LAUNCH_RE = /^(Changes|Изменения|Files|Файлы|Side chat|Background tasks)(\s|$)/;
  const STRIP_PLUS = '[data-side-panel-strip], button[aria-label="Новая вкладка"], button[aria-label="New tab"]';
  // Подъём — и до верха «+» (plus — его прямоугольник): переименует claude.ai атрибут строки вкладок — не спрячем её.
  // Без short-rows пункт ищем обходом текста — найденный держим, пока он в панели и с тем же текстом (не обходим каждый кадр).
  let launchSeed = null;
  function launchRoot(pane, plus) {
    let el = pane.querySelector('[data-cds-short-rows]');
    if (!el) {
      if (launchSeed?.isConnected && pane.contains(launchSeed) && LAUNCH_RE.test(launchSeed.textContent.trim())) el = launchSeed;
      else {
        const w = document.createTreeWalker(pane, NodeFilter.SHOW_TEXT);
        for (let n; !el && (n = w.nextNode());) if (LAUNCH_RE.test(n.textContent.trim()) && !n.parentElement.closest(STRIP_PLUS)) el = n.parentElement;
        launchSeed = el;
      }
    }
    if (!el || el.closest(STRIP_PLUS)) return null;
    const up = (p) => p && p !== pane && !p.querySelector(STRIP_PLUS) && !(plus?.height && p.getBoundingClientRect().top < plus.bottom);
    while (up(el.parentElement)) el = el.parentElement;
    return el;
  }
  let launchEl = null; // метка — только при перемене (лишняя запись DOM ловят чужие наблюдатели)
  function launchMark(el) {
    if (el === launchEl) return;
    launchEl?.removeAttribute('data-eo-launch');
    el?.setAttribute('data-eo-launch', '');
    launchEl = el;
  }

  function layout(pass = 0) {
    D.dock.sheetSync?.(); // выдвижение панели — до замера (feat/dock-6.js, 71в): шире 600 px класс снят в этом же кадре
    // Полный просмотр (раздел 53) спрятал правую панель — поле и шапка в колонке чата (поле видно, в фокусе, Dictator
    // вставит); она возвращается — раскладку не трогаем: шапка и поле ждут на местах.
    // r29-ves-ekran: заготовку панели (predock) в режиме снимаем сразу — раскладки нет, снять её больше некому:
    // ⌥⇧E в режиме (keepSideOpen → predock) оставлял eo-predock — колонка чата уже на --eo-pre-gap, ручки «Свернуть» нет.
    if (html.classList.contains('eo-full')) { endPredock(); return off(); }
    if (html.classList.contains('eo-dock') && html.classList.contains('eo-full-back')) return phKeep();
    const panel = sidePane();
    const title = document.querySelector(SEL.title);
    const prompt = document.querySelector(SEL.prompt);
    let pr = paneBox(panel);
    let virtual = null;
    // Перемерить после снятия: с eo-predock настоящая панель сжата отступом --eo-pre-gap.
    // r7-dergane: панель пришла — узнаём по её
    // собственной ширине (sideUp), не по видимой: наш же отступ --eo-pre-gap выталкивал её за край окна (280 px, видно
    // 231), видимая была < 240, и заморозка стояла до срока 10 с — колонка чата сжата, потом прыжок всей раскладки.
    if (panel && sideUp() && html.classList.contains('eo-predock')) { endPredock(); pr = paneBox(panel); }
    else if (html.classList.contains('eo-predock')) {
      const sd = savedDock();
      // Снятие по сроку — тоже перемерить: старый замер (сжатая панель) гасил перенос на кадр — поле прыгало вниз и обратно.
      if (performance.now() > predockUntil || !sd) { endPredock(); pr = paneBox(panel); }
      else if (frozen && title && prompt) return phKeep();
      else {
        virtual = sd;
        pr = { left: innerWidth - sd.w, top: sd.top, right: innerWidth, bottom: innerHeight - sd.bot, width: sd.w };
      }
    }
    // Правая панель закрыта (человек скрыл её сам) — всё как в обычном claude.ai.
    /* r40-pole: окно уже ~600 px —
       claude.ai ставит панель под колонку чата, за низ окна (top 693 при высоте 692). Ширина ≥ 240 — раскладка шла: низ
       поля не догонял строку «Opus 5.5» (верх поля прибит, высота 0), --eo-p-b рос на каждом кадре (за 30 с — сотни тысяч
       px) и после расширения окна стекал десятки секунд. Панель за низом окна — как закрытая. */
    /* r40-uzko: панель под колонкой чата (не сбоку) — её верх на долю пикселя выше низа окна, проверка выше не ловила, поле
       тянулось на всю панель, --eo-p-b рос без конца. Панель не правее колонки чата — дока нет, поле родное, по содержимому. */
    if (prompt && offlineHold(prompt)) return off(); // r-oflajn: поле сессии не в сети — на миг, до карточки claude.ai
    const chatSlot = virtual ? null : prompt?.closest(SEL.tileSlot)?.getBoundingClientRect();
    if (chatSlot && pr && pr.left < chatSlot.right - 2) return off();
    if (!enabled() || !pr || pr.width < 240 || pr.top >= html.clientHeight || !title || !prompt || chatHidden()) return off();
    // Панель бывает шире видимой области на пару пикселей: берём то, что реально видно.
    const p = { left: pr.left, top: pr.top, right: Math.min(pr.right, html.clientWidth), bottom: Math.min(pr.bottom, html.clientHeight) };
    p.width = p.right - p.left;

    setVar('--eo-w', p.width);
    setVar('--eo-pw', p.width - GAP * 2);
    if (!html.classList.contains('eo-dock')) { apply(); html.classList.add('eo-dock'); }

    const t = title.getBoundingClientRect();
    const r = prompt.getBoundingClientRect();

    // В панели только меню «Изменения / Файлы» (оно дублирует «+») → поле ввода во всю высоту под строкой с «+».
    // открыл «Файлы» — в строке вкладок появилась вкладка, а высокое поле
    // оставалось поверх панели, файлов не видно. Высокое поле — только пока в строке вкладок один «+».
    const plusBtn = virtual ? null : panel.querySelector('button[aria-label="Новая вкладка"], button[aria-label="New tab"]');
    const body = !virtual && panel.closest('[data-tile-host="launcher"]') && !stripHasTab(panel) ? launchRoot(panel, plusBtn?.getBoundingClientRect()) : null;
    launchMark(body);
    // поле свёрнуто в строку (html.eo-pline, раздел 53) — не высокое.
    const tallTop = html.classList.contains('eo-pline') ? null : body ? body.getBoundingClientRect().top + 4 : virtual?.fbTop != null ? p.top + virtual.fbTop : null;
    // WF1 09.12 (Г2 2.6): class пишем только при перемене, как eo-tnone, eo-lowh, eo-tabline ниже: запись на каждом
    // кадре — лишняя перемена DOM, её ловят чужие наблюдатели (в замере-эхе — первые записи).
    if (html.classList.contains('eo-tall') !== (tallTop !== null)) html.classList.toggle('eo-tall', tallTop !== null);

    // Эталонный отступ G — от рамки поля до букв «Opus 5.5». Не измерили — раскладка как раньше (GAP от краёв).
    const fb = prompt.querySelector(':scope > div > [data-cds-part]')?.getBoundingClientRect();
    const rowInk = inkBox(prompt.querySelector('[data-size][data-touch-size]'));
    const G0 = fb && rowInk ? rowInk.top - fb.bottom : NaN;
    const G = G0 > 4 && G0 < 40 ? G0 : null;
    const titleText = titleTextEl(title);
    let titleInk = G !== null ? inkBox(titleText) : null;
    // Плашка папки над или под названием (раздел 43) — отступы считаем от неё тоже.
    // r20-papka: плашка «Сверху» стоит в строке кнопок (data-eo-fold-row) — не в шапке, шапку не держит.
    // (Astra по)
    // Без строки модели отдельная папка всё равно держит шапку. Старый сдвиг по G вынес бы её за край шапки на вкладку.
    const chipR = title.querySelector('.eo-folder:not([data-eo-fold-row])')?.getBoundingClientRect();
    if (chipR?.height && titleInk) titleInk = { top: Math.min(titleInk.top, chipR.top), bottom: Math.max(titleInk.bottom, chipR.bottom) };
    /* название скрыто (раздел 43) — шапка в ноль
       (html.eo-tnone, CSS 1), строка «+» с кнопками шапки встаёт на отступ G от верха панели, верх высокого поля и
       предел тянулки — за ней (поле тянется вверх на освободившееся место; вытянутое — DROP_KEY, как всегда). Плашка
       папки в шапке — она и есть «название». */
    const tNone = html.hasAttribute('data-eo-title-off');
    if (G === null && chipR?.height && v.tty) {
      v.tty = 0;
      setVar('--eo-tt-y', v.tty);
    }
    if (tNone && !titleInk && G !== null) titleInk = chipR?.height ? chipR : { top: p.top, bottom: p.top };
    const tZero = tNone && !chipR?.height;
    if (html.classList.contains('eo-tnone') !== tZero) { html.classList.toggle('eo-tnone', tZero); D.loop.schedule(); }
    let plus = G !== null ? (plusBtn?.querySelector('[data-cds="Icon"], svg') || plusBtn)?.getBoundingClientRect() : null;
    /* r7-dergane3 (вход по ссылке): строку вкладок панели claude.ai ставит сразу, а «+» в ней дорисовывает через
       0,1–0,3 с. Без «+» отступ сверху брали по высоте шапки — строка вкладок и высокое поле стояли на 6–8 px ниже и, когда
       «+» приходил, прыгали вверх (layout-shift 0,13). Держим место: «+» — по строке вкладок и запомненному сдвигу значка
       в ней (darhanio.dock: piY, piH). */
    if (G !== null && !plus?.height && !virtual) {
      const st = panel.querySelector(SEL.paneStrip)?.getBoundingClientRect(), sd = savedDock();
      if (st?.height && sd?.piH > 0) plus = { top: st.top + sd.piY, bottom: st.top + sd.piY + sd.piH, height: sd.piH };
    }
    const renaming = G !== null && !titleText; // вместо названия поле переименования — шапку не двигаем

    if (v.pt === null) v.pt = t.height;
    // Тянулка: самый высокий верх поля (top0) и насколько его опустил человек (drop, не ниже MIN_FIELD от низа поля).
    // панель виджетов над полем (раздел 68б) — в правой панели над полем: высокое поле начинается под ней.
    const wdRoom = virtual ? 0 : D.ext.wdockRoom();
    let top0 = plus?.height && fb ? plus.bottom + G : tallTop;
    if (top0 !== null) top0 += wdRoom;
    if (tallTop !== null && !virtual) dropMax = Math.max(0, (fb || r).bottom - top0 - MIN_FIELD);
    const dropNow = tallTop === null || virtual ? 0 : Math.min(drop, dropMax);
    // Низкое поле: потолок высоты редактора — над полем не меньше MIN_FIELD px файла под строкой «+» (или под
    // шапкой; файл кончается на GAP выше поля). Высота редактора + fb.top от lowH не зависит (низ поля закреплён) —
    // раскладка не зациклится.
    const ed = tallTop === null && !virtual && fb ? lowEditor() : null;
    if (ed) lowMax = Math.max(0, ed.getBoundingClientRect().height + fb.top - ((plus?.height ? plus.bottom + G : t.bottom) + MIN_FIELD + GAP + wdRoom));
    const lowNow = ed ? Math.min(lowH, lowMax) : 0;
    // Ручка заметок: высокое поле — заметки до T (top0 без места под ними), поле не уже MIN_FIELD; низкое — верх заметок
    // не выше потолка lowMax (над полем MIN_FIELD файла), иначе поле снова сжималось бы снизу.
    wdTop = virtual ? null : tallTop !== null ? top0 - wdRoom : fb ? (plus?.height ? plus.bottom + G : t.bottom) + MIN_FIELD + GAP : null;
    wdMax = wdTop === null ? null : Math.round((tallTop !== null ? (fb || r).bottom - MIN_FIELD : r.top) - 8 - wdTop);
    dropEff = dropNow;
    // Класс сменился (закрыл файл — поле стало высоким) — рамка поля сдвинется уже после замера: перемерить.
    if (html.classList.contains('eo-lowh') !== lowNow > 0) { html.classList.toggle('eo-lowh', lowNow > 0); D.loop.schedule(); }
    if (lowNow > 0) setVar('--eo-low-h', lowNow);
    /* Линия между файлом и полем (CSS 1, border-bottom вкладки панели) — только когда над полем есть файл: поле высокое
       (длинный текст) или вкладки пустые — область файла в ноль, и линия ложилась под шапку на всю ширину. */
    const tp = virtual ? null : panel.querySelector(':scope > [role="tabpanel"]')?.getBoundingClientRect();
    const tabLine = !!tp && tp.height - Math.max(0, t.bottom - tp.top) >= 40;
    if (html.classList.contains('eo-tabline') !== tabLine) html.classList.toggle('eo-tabline', tabLine);
    const d = {
      tx: p.left - t.left,
      // Шапка всегда от самого верха панели (сдвинешь — из-под неё видна полоска фона панели, 0.6.7),
      // а на отступ G двигаем только текст названия.
      ty: p.top - t.top,
      tty: titleInk ? p.top + G - titleInk.top : 0,
      px: p.left + GAP - r.left,
      // В «предварительной» панели строка «Opus 5.5» на «Новой сессии» лежит не в поле — низ поля по прошлой раскладке.
      pb: virtual?.fbBot != null && fb ? fb.bottom - (p.bottom - virtual.fbBot) : rowInk && G !== null ? rowInk.bottom - (p.bottom - G) : r.bottom - (p.bottom - GAP),
      py: tallTop === null ? 0 : plus?.height && fb ? top0 + dropNow - fb.top : virtual && fb ? tallTop - fb.top : top0 + dropNow - r.top,
      pt: titleInk && plus?.height ? titleInk.bottom + G - plus.top : renaming ? 0 : t.height - v.pt,
    };
    // Отступ сверху не меньше 0 и не больше 200: если он вдруг не двигает строку «+», не крутимся бесконечно.
    // 0.6.81: название в одну строку — шапка (45px, со своим фоном) закрывала верх строки вкладок панели
    // («… / CLAUDE.md» срезан сверху). Строка вкладок всегда ниже шапки.
    if (plus?.height) d.pt = Math.max(d.pt, t.bottom + 6 - plus.top); // значок «+» на 6px ниже верха вкладки
    d.pt = Math.max(0, Math.min(200, v.pt + d.pt)) - v.pt;
    d.tty = Math.max(-20, Math.min(30, v.tty + d.tty)) - v.tty;
    // «Предварительная» панель: строки «+» ещё нет — верх поля = низ названия (там, где оно окажется после сдвига)
    // + прошлый зазор «название → поле» (darhanio.dock.tg). Название в панели переносится по-другому — догоним в
    // следующем кадре.
    // 0.6.95: tg запомнен от низа плашки
    // папки, а под ней ещё строка «+» — в «предварительной» панели их нет, и поле вставало выше своего места, потом
    // прыгало вниз. Верх поля — не выше, чем в настоящей панели (fbTop); длинное название — ниже, по tg.
    if (virtual?.tg != null && titleInk && fb) d.py = Math.max(titleInk.bottom + d.ty + d.tty + virtual.tg, virtual.fbTop != null ? p.top + virtual.fbTop : -Infinity) - fb.top;
    if (Object.values(d).some((x) => Math.abs(x) > 0.5)) {
      v.tx += d.tx; v.ty += d.ty; v.px += d.px; v.pb += d.pb; v.py += d.py; v.pt += d.pt; v.tty += d.tty;
      apply();
      // сходимся в том же кадре (перемер сразу после apply), иначе поле доезжает кадром позже — скачок.
      if (pass < 4) return layout(pass + 1);
      D.loop.schedule(); // перемерить после того, как браузер применит новые координаты
    } else if (!virtual && tallTop !== null && fb) {
      // Раскладка встала — запоминаем размеры панели для следующей отправки с «Новой сессии» (eo-predock).
      const slot = prompt.closest('.tiles-slot');
      const sd = { w: Math.round(p.width), top: Math.round(p.top), bot: Math.round(innerHeight - p.bottom),
        gap: slot ? Math.max(0, Math.round(p.left - slot.getBoundingClientRect().right)) : 1, fbTop: Math.round(fb.top - p.top),
        fbBot: Math.round(p.bottom - fb.bottom), tg: titleInk ? Math.round(fb.top - titleInk.bottom) : null };
      const old = savedDock();
      // Значок «+» в строке вкладок: сдвиг от её верха и высота (держать место, пока «+» не пришёл, — см. plus выше).
      const st = plusBtn && plus?.height ? panel.querySelector(SEL.paneStrip)?.getBoundingClientRect() : null;
      sd.piY = st?.height ? Math.round((plus.top - st.top) * 10) / 10 : old?.piY ?? null;
      sd.piH = st?.height ? Math.round(plus.height * 10) / 10 : old?.piH ?? null;
      if (!old || Object.keys(sd).some((k) => old[k] !== sd[k])) {
        try { sessionStorage.setItem(DOCK_KEY, JSON.stringify(sd)); } catch {}
        localStorage.setItem(DOCK_KEY, JSON.stringify(sd));
      }
    }
    setVar('--eo-th', t.height);
    /* WF2 Г2а: высота поля — на каждую side_pane (единственный потребитель, css/02-dock.css), и на невидимую (закрытая
       вкладка файла, ns.js shown): станет видимой — отступ снизу уже верный. Новая панель приходит — память D.qsAll
       сброшена наблюдателем, значение встаёт в этом же проходе, до отрисовки. */
    phLast = r.height;
    for (const sp of D.qsAll(SEL.panel)) setVar('--eo-ph', r.height, sp);
    if (!virtual && fb) gripAt(fb, false, tallTop === null);
  }
  // Ручка над рамкой поля: место (WF2 Г2а: на ней самой, css/04-dock.css: left, top, width от своих переменных), подсказка
  // и подпись по состоянию. pole — вне дока (fullview.js pminView), там ручку показывает атрибут data-eo-pole.
  function gripText(g, low) {
    const min = D.fullview.pmin;
    const gt = (min ? GRIP_MIN : low ? GRIP_LOW : GRIP_TALL)();
    g.eoLow = low;
    if (g.dataset.eoTip !== gt) {
      g.dataset.eoTip = gt; // подсказка как у «⌄» (kit/toast.js)
      g.setAttribute('aria-label', min ? D.t('Развернуть поле ввода', 'Expand input') : D.t('Свернуть поле ввода', 'Collapse input'));
    }
  }
  function gripAt(fb, pole, low) {
    const g = gripEl();
    gripText(g, low);
    for (const [k, px] of [['--eo-grip-x', fb.left], ['--eo-grip-y', fb.top], ['--eo-grip-w', fb.width]]) {
      if (g.style.getPropertyValue(k) !== `${Math.round(px * 100) / 100}px`) setVar(k, px, g); // без лишней записи в DOM
    }
    if (pole !== g.hasAttribute('data-eo-pole')) g.toggleAttribute('data-eo-pole', pole);
  }
  D.onStart(() => D.on('lang', () => { if (grip?.isConnected) gripText(grip, grip.eoLow); })); // r21-yazyk2: «Свернуть» — Collapse, не пара окна
  const gripPoleOff = () => { if (grip?.hasAttribute('data-eo-pole')) grip.removeAttribute('data-eo-pole'); };

  /* ───────────── 5. Правая панель всегда открыта ─────────────
     шапка и поле ввода живут в правой панели, поэтому она нужна всегда.
     Открываем её той же кнопкой «Боковая панель», что и человек. Если человек скрыл её сам (Cmd+. или
     кнопкой) — запоминаем и больше не открываем, пока он не откроет её снова.
     Только claude.ai/code: в обычном чате (/new, /chat) у кнопки с тем же именем другая панель — её не трогаем. */
  const SIDE_KEY = 'darhanio.sideHidden';
  const sideButton = () => document.querySelector('button[aria-label="Боковая панель"], button[aria-label="Side panel"]');
  /* уже 600 px claude.ai ставит панель под колонку чата (плитки столбиком), за обрез (css/10-dock.css, 11а) — там
     она не видна; видна только выдвинутой поверх чата (feat/dock-6.js, 71в, html.eo-side-sheet). sideCol — ветка
     столбика с панелью (сосед слота чата), null — панель рядом с чатом или её нет. */
  function sideCol(pane = sidePane()) {
    const chat = pane && document.querySelector('[data-eo-chatslot]');
    const row = chat?.parentElement;
    if (!row || chat.contains(pane) || !row.contains(pane) || getComputedStyle(row).flexDirection !== 'column') return null;
    for (const k of row.children) if (k.contains(pane)) return k;
    return null;
  }
  // sideUp — родная панель пришла (своя ширина ≥ 240), где бы ни стояла: конец предварительной раскладки (predock) по ней,
  // не по sideOpen — в столбике sideOpen ложна до выдвижения, и узкий чат стоял сжатым до срока 10 с (ревью Astra).
  const sideUp = () => (sidePane()?.getBoundingClientRect().width ?? 0) >= 240;
  const sideOpen = () => sideUp() && (html.classList.contains('eo-side-sheet') || !sideCol());
  let lastSide = 0;
  let sideAuto = false; // панель свернул просмотр HTML рядом (feat/html.js, hvPaneFit) — не открывать, он вернёт сам

  /* claude.ai ставит панель рядом с чатом уже с 600 px окна, а левое меню съедает ещё 288. Панель сбоку уступает
     ленте: колонка чата уже LENTA_MIN — сворачиваем её сами (щелчок не isTrusted — «скрыл» не пишется, dock-2.js) и держим
     sideAuto, как просмотр HTML рядом (feat/html-panel.js, hvPaneFit); стало шире на ширину панели с запасом 40 — раскрываем.
     Открыл её человек при узком окне — его воля, пока окно не станет шире. Столбик < 600 px — раздел 11а/11б, не здесь. */
  const LENTA_MIN = 400; // как HV_CHAT_MIN (feat/html.js) — уже 400 строки ленты рвутся по слогам
  let fitW = 0, fitT = 0, fitUser = false, fitIw = innerWidth, fitIwT = 0;
  function sideFit() {
    const now = performance.now();
    if (innerWidth !== fitIw) { fitIw = innerWidth; fitIwT = now; }
    // Панель сворачивается и раскрывается кадрами — 800 мс после своего щелчка не судим; окно тянут — ждём 200 мс.
    if (now < Math.max(fitT + 800, fitIwT + 200)) return;
    if (!enabled() || document.hidden || html.classList.contains('eo-full') || (sideAuto && !fitW)) return;
    const slot = document.querySelector('[data-eo-chatslot]')?.getBoundingClientRect().width || 0;
    if (!slot) return;
    const pane = sidePane(), pw = pane && !sideCol(pane) ? Math.round(pane.getBoundingClientRect().width) : 0;
    const click = () => { fitT = now; sideButton()?.click(); D.loop.schedule(); };
    if (pw >= 240) {
      if (fitW) { fitW = 0; sideAuto = false; fitUser = true; } // раскрыли не мы — человек
      if (fitUser) { if (slot >= LENTA_MIN + 40) fitUser = false; return; }
      if (slot >= LENTA_MIN || pane.contains(document.activeElement)) return;
      fitW = pw; sideAuto = true; click();
    } else if (fitW && slot - fitW >= LENTA_MIN + 40) { fitW = 0; sideAuto = false; click(); }
  }

  function keepSideOpen() {
    if (!onCode()) return;
    sideFit();
    /*
       адрес уже /code, а разметка ещё от обычного чата — кнопка «Боковая панель» та, чужая, и клик открывал её панель.
       Нет колонки чата Code — разметка не наша, ждём следующего кадра. */
    if (!document.getElementsByClassName(SEL.chatPanel)[0]) return;
    if (!enabled() || sideAuto || D.store.lookGet(SIDE_KEY) === '1' || document.hidden || sideOpen()) return;
    const b = sideButton();
    if (!b || b.getAttribute('aria-expanded') === 'true' || Date.now() - lastSide < 3000) return;
    lastSide = Date.now();
    b.click();
    predock(); // панель появится кадром позже — до тех пор раскладка по прошлым размерам, без мигания
  }

  const userToggledSide = () => { if (onCode()) D.store.lookSet(SIDE_KEY, sideOpen() ? '1' : '0'); };
  D.dock = {
    KEY, chatHidden, stripHasTab, enabled, onCode, setVar, titleTextEl, ctx2d, predock, DROP_KEY, gripAt, gripPoleOff,
    get drop() { return drop; }, set drop(v$) { drop = v$; }, LOW_KEY,
    get wdTop() { return wdTop; }, get wdMax() { return wdMax; }, get dropNow() { return dropEff; },
    get lowH() { return lowH; }, set lowH(v$) { lowH = v$; }, layout, paneSlot, paneBox, SIDE_KEY, sideButton, sideOpen, sideUp, sideCol,
    get lastSide() { return lastSide; }, set lastSide(v$) { lastSide = v$; }, keepSideOpen, userToggledSide,
    get sideAuto() { return sideAuto; }, set sideAuto(v$) { sideAuto = v$; },
  };
})();
