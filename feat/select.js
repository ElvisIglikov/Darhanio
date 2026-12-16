// feat/select.js — выделение файлов в ленте: что выбрано, разбор карточек по группам, повторы, нажатия и клавиши выбора.
// Пила (tools/pila) из content.js: «63. Выделение файлов и пакетное сохране…». Часть 1 из 3 (распил-2, 10.12): вид
// (плашки групп, панель выделения) — feat/select-2.js, сохранение и журнал скачанного — feat/select-3.js, ниже по манифесту.
//
// Разделы: 63. Выделение файлов и пакетное сохранение.
// Стили: css/65-files.css.
// Опоры: D.SEL, D.feedEo, D.feedFresh, D.feedN, D.feedRows, D.feedTouched, D.html, D.signal, D.t,
//   feat/files.js (D.files.rowFileCards, D.files.fileDlOfFeed, D.files.fileShared +1),
//   kit/overlay.js (D.overlay.ESC_BUSY, D.overlay.shown, D.overlay.top +1),
//   feat/sync.js (D.sync.SYNC_SCROLLER, D.sync.SYNC_ROW, D.sync.rowId),
//   feat/video.js (D.video.VID_FILE, D.video.mediaSrc, D.video.vid),
//   feat/select-2.js (D.select.selCap, D.select.selPlace), feat/html-win.js (D.hvw.hvwTop, D.hvw.extWins),
//   feat/html.js (D.hv.hvBase), feat/dock.js (D.dock.onCode), feat/select-3.js (D.select.selLogBtn),
//   kit/toast.js (D.ui.toast), feat/html-panel.js (D.hv.hv), feat/html-tiles-view.js (D.hv.hvtEsc),
//   feat/improve-2.js (D.improve.impTipEsc).
// Зовут: feat/select-2.js ×7, feat/select-3.js ×6, core/ns.js ×3, feat/viewer-7.js ×2, feat/files.js ×2,
//   feat/attach-menu.js ×2, feat/header.js ×1, feat/html-panel.js ×1, feat/html-tiles.js ×1, feat/html-win.js ×1.
// Отдаёт D.select: sel, selStamp, selSync, selSet, selEnter, selDown, selClick, selKey, selCool, selList, selExit,
//   selPicked, selContOf, selClean, selFileName, selFiles, selFolder, selNum.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - три файла по вопросу, с которым приходят (распил-2, 10.12): «не выбирается / выбралось не то / карточка
//     дважды / Esc не снимает» — здесь; «плашка не там / подпись налезла / панель не по центру» — feat/select-2.js;
//     «ZIP не тот / не скачалось / журнал / Поделиться» — feat/select-3.js. Состояние sel и имена файлов — здесь,
//     части берут их через D.select; selPlace, selCap, selZip, selLogBtn… зовём у частей в момент вызова.
//   - повторы (dupSync, ~90 строк) не вынесены: мельче 150, вход и выход — список selScan внутри selSync.
//   - выделение файлов и пакетное сохранение; «Выбрать» вместо «Выделить», плашка над группой закрывала
//     подпись и колонку закладок — отвергнута.
//   - папка и имя архива — по подписи группы (40 знаков), две группы — «А + Б», иначе чат и время.
//   - файл в ходе Claude — один раз, в группе: картинку, которую Claude
//     прочитал сам, лента claude.ai показывает ещё раз.
// Камни:
//   - разбор карточек строки помнится до её перемены (feedFresh); метки data-eo-sel и data-eo-gtop ведём
//     набором, без обхода страницы; размер карточки не мерим, пока не менялись строка и раскладка.
// Проверка: tools/test/zones/fajly/ (gruppy.js, dubl.js); подробно — docs/resheniya/fajly.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, feedEo, feedFresh, feedRows, feedTouched, html, signal } = D;

  /* ───────────── 63. Выделение файлов и пакетное сохранение ─────────────

     Группа — ряд карточек одного сообщения (flex-wrap claude.ai; ключ — строка ленты rowId + номер ряда в ней): файлы
     Claude и вложения человека (скрины с номерами раздела 15). Над группой из 2+ файлов при наведении — «↓ Скачать все
     (N) · Выделить». Режим выделения: «Выделить», долгое нажатие 450 мс, пункт «Выделить» в меню карточки, кружок в углу
     карточки. В режиме нажатие по карточке — выделить (Shift — диапазон, ⌘A — все отрисованные: лента виртуальная),
     номер скрина становится галочкой; панель сверху колонки чата: ZIP, по одной, поделиться, копировать. Кружок — CSS
     (::before у карточки Claude — её ::after занят рамкой, ::after у плитки человека — ::before занят номером) по
     атрибуту data-eo-sel: узлов внутрь React не ставим. Нажатия перехватываются в начале скрипта (selDown, selClick,
     selKey) — раньше просмотра раздела 42 и a[download]. Файлы среды сессии (без адреса) — серые: байтов у страницы нет.
     «Поделиться» — окно расширения share.html: меню Chrome берёт до 10 файлов и на каждую пачку просит своё нажатие, а
     качать файлы дольше 5 с, что живёт нажатие на странице; в окне — превью, пачки 1–10, 11–20, ZIP и папка. Журнал
     скачанного — chrome.storage.local darhanio.dl, кнопка в столбике луп слева. */
  const SEL_PRESS = 450; // долгое нажатие — режим выделения
  const SEL_DOT = 34; // кружок в углу карточки (8 + 24 px): зона нажатия от левого верхнего угла
  const SEL_SMALL = 72; // плитка меньше — без кружка при наведении (он закрыл бы её): выбор — долгим нажатием
  const sel = { on: false, path: '', map: new Map(), last: null, busy: null, hotG: null, hotT: 0, press: null, swallow: 0 };
  const selInfo = new WeakMap(); // элемент карточки → { key, href, data, name, group, gname, na }
  const selContOf = new WeakMap(); // элемент → ряд-группа (flex-wrap)
  const selNameOf = new WeakMap(); // ряд-группа → подпись (начало текста над ней)
  let selList = []; // отрисованные карточки, по порядку ленты
  const selRu = (n, one, few, many) => { const a = n % 100, b = n % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many; };
  const selFiles = (n, ru) => { // ru — язык варианта пары D.t, где число стоит (r21-hvosty3); без него — пара
    const r = `${n} ${selRu(n, 'файл', 'файла', 'файлов')}`, en = `${n} ${n === 1 ? 'file' : 'files'}`;
    return ru === undefined ? D.t(r, en) : ru ? r : en;
  };
  const selClean = (s, max = 80) => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f~]+/g, ' ').replace(/\s+/g, ' ').slice(0, max).replace(/^[.\s]+|[.\s]+$/g, ''); // точка в конце — Chrome не сохранит
  const SEL_EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'application/pdf': 'pdf', 'video/mp4': 'mp4', 'text/html': 'html', 'text/plain': 'txt' };
  function selFileName(it, type) {
    let n = selClean(it.name, 120) || D.t('файл', 'file');
    const mime = type || (typeof it.data === 'string' ? it.data.match(/^data:([^;,]+)/)?.[1] : it.data?.type) || '';
    if (!/\.[a-z0-9]{2,5}$/i.test(n) && SEL_EXT[mime]) n += `.${SEL_EXT[mime]}`;
    return n;
  }
  // Имя без подписи группы: «<чат> ДД.ММ ЧЧ-ММ».
  const selStamp = () => {
    const d = new Date(), p = (x) => String(x).padStart(2, '0');
    const chat = selClean(document.title.replace(/\s*[-–|]\s*Claude\s*$/i, ''), 30) || 'Claude';
    return `${chat} ${p(d.getDate())}.${p(d.getMonth() + 1)} ${p(d.getHours())}-${p(d.getMinutes())}`;
  };
  // Папка и имя архива: подпись группы (40 знаков); две группы — «А + Б»; иначе — чат и время.
  function selFolder(list) {
    const g = [...new Set(list.map((it) => selClean(it.gname, 40)))];
    if (g.length === 1 && g[0]) return g[0];
    if (g.length === 2 && g[0] && g[1]) return selClean(`${g[0]} + ${g[1]}`, 80);
    return selStamp();
  }
  // Номер по порядку ленты — «01-имя»; имя уже с номером в начале — как есть.
  const selNum = (i, name) => (/^\d{1,3}[-_. ]/.test(name) ? name : `${String(i + 1).padStart(2, '0')}-${name}`);
  // Выбранное — по порядку на экране (не по порядку нажатий): y, x карточки в ленте на момент выбора (selSync обновляет).
  const selPos = (el) => { const s = document.querySelector(D.sync.SYNC_SCROLLER), r = el.getBoundingClientRect(); return { y: Math.round(r.top + (s?.scrollTop || 0)), x: Math.round(r.left) }; };
  const selPicked = () => [...sel.map.values()].sort((a, b) => (Math.abs(a.y - b.y) > 4 ? a.y - b.y : a.x - b.x));
  // Ряд-группа карточки: ближайший flex-wrap предок внутри строки ленты (у вложений человека — MessageAttachments).
  function selCont(el, row) {
    let c = selContOf.get(el);
    if (c?.isConnected && row.contains(c)) return c;
    c = el.parentElement;
    for (; c && c !== row; c = c.parentElement) { const s = getComputedStyle(c); if (/flex/.test(s.display) && s.flexWrap === 'wrap') break; }
    if (!c || c === row) c = el.parentElement;
    selContOf.set(el, c);
    return c;
  }
  // Подпись группы: у человека — текст его сообщения, у Claude — последний абзац над рядом карточек.
  function selName(cont, row, um) {
    if (selNameOf.has(cont)) return selNameOf.get(cont);
    let t = '';
    if (um) t = um.querySelector('.cds-user-message-body')?.innerText || '';
    else {
      const before = [...row.querySelectorAll('p, li, h1, h2, h3, h4, h5, h6')]
        .filter((b) => !b.contains(cont) && (b.compareDocumentPosition(cont) & Node.DOCUMENT_POSITION_FOLLOWING));
      t = before.length ? before[before.length - 1].innerText : '';
    }
    t = selClean(t.replace(/[:：]\s*$/, ''), 40);
    selNameOf.set(cont, t);
    return t;
  }
  /* разбор карточек строки помнится до её перемены (feedFresh) — каждый проход только собирает список; номер
     «na:» без ключа файла — место в общем списке, его ставим при сборке. */
  const selRowMemo = new WeakMap(); // строка → { n, items: [{ it, naAt }] }
  const selElRow = new WeakMap(); // элемент выбора → его строка
  D.SEL.add('fajly', {
    selUser: '[data-cds="UserMessage"]',
    selAtt: '[data-cds="MessageAttachments"] > :is([data-cds="MessageAttachmentsImage"], [data-cds="MessageAttachmentsFile"])',
  });
  function selScan() {
    const out = [];
    for (const row of feedRows()) {
      let e = selRowMemo.get(row);
      if (!feedFresh(row, e)) selRowMemo.set(row, (e = { n: D.feedN, items: selScanRow(row) }));
      for (const { it: b, naAt } of e.items) {
        const it = { ...b };
        if (naAt) it.key = `na:${out.length}`;
        selInfo.set(it.el, it);
        selElRow.set(it.el, row);
        out.push(it);
      }
    }
    return out;
  }
  function selScanRow(r) {
    const cards = D.files.rowFileCards(r), out = [], rowConts = new Map();
    // Вложения бывают рядом с UserMessage, без Card внутри. Берём каждую плитку один раз, в порядке сообщения.
    const bare = [...r.querySelectorAll(SEL.selAtt)].filter((x) => !x.querySelector(SEL.fileCard) && !x.closest(SEL.prompt));
    const items = bare.length ? [...cards, ...bare].sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1) : cards;
    for (const card of items) {
      const att = card.closest(SEL.msgAtt);
      const um = card.closest(SEL.selUser) || (att && (att.closest(SEL.humanTurn) || r));
      if (um && !att) continue;
      const el = att || card;
      const row = el.closest(D.sync.SYNC_ROW);
      if (!row) continue;
      const cont = selCont(el, row);
      let conts = rowConts.get(row);
      if (!conts) rowConts.set(row, (conts = []));
      if (!conts.includes(cont)) conts.push(cont);
      const f = card !== att && D.files.fileDlOfFeed(card, D.files.fileShared(card, cards));
      let it = null;
      if (f?.href) it = { ...(/^(?:blob:|data:image\/)/i.test(f.href) ? { data: f.href } : { href: f.href }), key: f.href, name: f.name };
      else if (um) {
        const im = el.querySelector('img');
        const s = im && (im.getAttribute('data-image-original-src') || im.getAttribute('src'));
        const n = el.getAttribute('data-eo-n');
        const name = im?.getAttribute('alt') || D.t(`скрин-${n || [...el.parentElement.children].indexOf(el) + 1}`, `screenshot-${n || [...el.parentElement.children].indexOf(el) + 1}`);
        if (s && D.video.VID_FILE.test(s)) { const href = D.video.mediaSrc(s, true); it = { href, key: href, name }; }
        else if (s && /^https:\/\//i.test(s) && D.video.mediaSrc(s, true) && new URL(s).origin !== location.origin) it = { href: s, key: s, name };
        else if (s && /^(data|blob):/.test(s) && D.video.mediaSrc(s, true)) it = { data: s, key: `d:${um.getAttribute('data-turn-key') || D.sync.rowId(row)}:${[...el.parentElement.children].indexOf(el)}`, name };
      }
      if (!it) it = { na: true, key: `na:${f?.key}`, name: f?.name || '' };
      it.group = `${D.sync.rowId(row)}#${conts.indexOf(cont)}`;
      it.gname = selName(cont, row, um);
      it.um = !!um;
      it.el = el;
      out.push({ it, naAt: it.na && !f?.key });
    }
    return out;
  }
  /* файл в ходе Claude — один
     раз, в группе. Причина — claude.ai: картинку, которую Claude прочитал сам (Read — проверка перед отправкой), лента
     показывает плиткой результата инструмента (button[data-testid="tool-image-open"]), а следом та же картинка приходит
     файлом в ряду SendUserFile. Тот же класс — файл, присланный сперва один, а потом ещё раз в ряду из 2+. В одном ходе
     Claude (между сообщениями человека) прячем атрибутом data-eo-dup (CSS, раздел 63) плитку чтения, если файл с тем же
     именем в ходе прислан, и одиночную карточку, если тот же файл дальше есть в ряду; из выбора («Скачать все») они уходят.
     Узлы React не трогаем. Лента виртуальная: спрятанное помним по строке (rowId) и имени — строка с рядом выгрузилась,
     плитка над ней не возвращается. Шапка вызова Read остаётся. */
  const DUP_STOP = `${D.sync.SYNC_ROW}, [data-item-key], [data-turn-key], [data-cds="AssistantMessage"], [data-cds="Prose"], [data-perf-region="transcript"]`;
  const DUP_KIN = 'img, video, canvas, iframe, p, li, pre, table, h1, h2, h3, h4, h5, h6, [data-cds="Card"], [data-cds="CardMedia"], [data-testid="tool-image-open"], [data-testid="tool-row-header"]';
  const dupMem = new Set(); // `${путь чата}|${rowId строки}|${вид}|${имя}` — уже спрятанное
  const dupNorm = (s) => { const b = D.hv.hvBase(String(s || '').trim()).toLowerCase(); return /\.[a-z0-9]{2,5}$/.test(b) ? b : ''; };
  function dupReadName(btn) {
    const im = btn.querySelector(SEL.dupImg), al = btn.getAttribute('aria-label') || '';
    // aria-label claude.ai: «View D2.png», «View image 2 of 3: D2.png»; alt — имя или «Image».
    for (const s of [im?.getAttribute('alt'), al.includes(': ') ? al.slice(al.lastIndexOf(': ') + 2) : al.replace(/^\S+\s+/, '')]) { const n = dupNorm(s); if (n) return n; }
    const head = btn.closest(SEL.dupItem)?.querySelector(SEL.dupHead)?.textContent || '';
    const m = head.match(/[^\s/\\]+\.(?:png|jpe?g|webp|gif|heic|avif|bmp|svg)\b/i); // подпись «Image» — путь в шапке вызова Read
    return m ? m[0].toLowerCase() : '';
  }
  function dupCardName(it) {
    const el = it.el, im = el.querySelector(SEL.dupImg);
    for (const s of [it.name, im?.getAttribute('data-image-file-name'), el.querySelector(SEL.dupCardTitle)?.getAttribute('title'),
      el.querySelector(SEL.dupTitle)?.getAttribute('title'), el.querySelector(SEL.dupDl)?.getAttribute('download'), im?.getAttribute('alt'), el.querySelector(SEL.dupBdi)?.textContent]) {
      const n = dupNorm(s);
      if (n) return n;
    }
    return '';
  }
  // Что прятать: сам элемент и обёртки, где кроме него только кнопки скачивания (родные и наша ↓) — без пустого места.
  function dupBox(el) {
    let box = el;
    for (let p = el.parentElement; p && !p.matches(DUP_STOP); p = p.parentElement) {
      if ([...p.children].some((c) => c !== box && !c.matches(SEL.dupKeep) && (c.matches(DUP_KIN) || c.querySelector(DUP_KIN) || c.textContent.trim()))) break;
      box = p;
    }
    return box;
  }
  // что в строке для повторов (ход человека, id, плитки Read и их имена, имена карточек) — до её перемены.
  const dupRowMemo = new WeakMap(); // строка → { n, human, id, reads, names }
  function dupRow(r) {
    let e = dupRowMemo.get(r);
    if (!feedFresh(r, e)) dupRowMemo.set(r, (e = { n: D.feedN, human: r.getAttribute('data-perf-row') === 'human' || !!r.querySelector(SEL.dupHuman), id: null, reads: null, names: new Map() }));
    return e;
  }
  const dupOn = new Set(); // где стоит data-eo-dup
  function dupSync(list) {
    const hide = new Set();
    if (list) {
      const seg = new Map();
      let s = 0;
      for (const r of feedRows()) {
        if (dupRow(r).human) s++;
        seg.set(r, s);
      }
      const at = (el) => { const r = el.closest(D.sync.SYNC_ROW); return r && seg.has(r) ? { g: seg.get(r), id: (dupRow(r).id ??= D.sync.rowId(r)) } : null; };
      const memo = (w, kind, nm) => `${location.pathname}|${w.id}|${kind}|${nm}`;
      const gn = new Map(), sent = new Map(); // `${ход}|${имя}` → присланные по порядку ленты: { it, n — карточек в ряду }
      for (const it of list) gn.set(it.group, (gn.get(it.group) || 0) + 1);
      for (const it of list) {
        if (it.um) continue;
        const r = it.el.closest(D.sync.SYNC_ROW), names = r && dupRow(r).names;
        let nm = names?.get(it.el);
        if (nm === undefined) { nm = dupCardName(it); names?.set(it.el, nm); }
        const w = nm && at(it.el);
        if (!w) continue;
        const k = `${w.g}|${nm}`;
        if (!sent.has(k)) sent.set(k, []);
        sent.get(k).push({ it, n: gn.get(it.group), w, nm });
        if (dupMem.has(memo(w, 'c', nm))) hide.add(it.el);
      }
      for (const arr of sent.values()) arr.forEach((x, i) => {
        if (x.n === 1 && arr.slice(i + 1).some((y) => y.n > 1)) { hide.add(x.it.el); dupMem.add(memo(x.w, 'c', x.nm)); }
      });
      for (const r of feedRows()) {
        const e = dupRow(r);
        for (const [b, nm] of (e.reads ??= [...r.querySelectorAll(SEL.dupRead)].map((x) => [x, dupReadName(x)]))) {
          const w = nm && at(b);
          if (!w) continue;
          if (sent.has(`${w.g}|${nm}`)) dupMem.add(memo(w, 'r', nm));
          if (dupMem.has(memo(w, 'r', nm))) hide.add(b);
        }
      }
    }
    const boxes = new Set([...hide].map(dupBox));
    for (const x of dupOn) if (!boxes.has(x)) { x.removeAttribute('data-eo-dup'); dupOn.delete(x); }
    for (const x of boxes) { dupOn.add(x); if (!x.hasAttribute('data-eo-dup')) x.setAttribute('data-eo-dup', ''); }
    return list ? list.filter((it) => !hide.has(it.el)) : [];
  }
  signal.addEventListener('abort', () => document.querySelectorAll('[data-eo-dup]').forEach((x) => x.removeAttribute('data-eo-dup')));
  const selOn = new Set(), gtopOn = new Set(); // где стоят data-eo-sel и data-eo-gtop (без обхода страницы)
  const selSmMemo = new WeakMap(); // элемент → { n, lk }: когда мерили его размер (data-eo-sel-sm)
  /* WF1 09.12 (Г3, 3.4): пропуск прохода (разбор карточек, повторы dupSync, метки выбора, размеры, строки «Скачать все»),
     если не менялись его входы: строки ленты (тот же массив D.feedRows() и тот же D.feedN — ни одна строка не менялась,
     наши метки data-eo-* в них тоже), адрес, чат кода (D.dock.onCode), режим выбора и раскладка ленты (D.files.dlLayoutKey —
     окно, шрифты, классы <html>, ширина колонок: от неё «мелкая» карточка). Выбрано хоть одно — без пропуска: место
     выбранных (selPos) мерится каждый проход. Было 0,15 + 0,16 мс (selSync + dupSync) на кадр, lenta-1000. Панель и
     полоски (selPlace, selLogBtn) — каждый раз: они идут за прокруткой и наведением. Внутри прохода строки и так из
     памяти по строке (selScan, dupRow — D.feedFresh). */
  let selLast = { rows: null, n: -1, key: '' };
  function selSync() {
    if (sel.path !== location.pathname) { if (sel.on || sel.map.size) selExit(); sel.path = location.pathname; }
    const rows = feedRows(), onCode = D.dock.onCode();
    const lk0 = sel.map.size ? null : D.files.dlLayoutKey();
    const key = lk0 === null ? null : `${location.pathname}|${onCode}|${sel.on}|${lk0}`;
    if (key !== null && rows === selLast.rows && D.feedN === selLast.n && key === selLast.key) { selTail(); return; }
    selList = dupSync(onCode ? selScan() : null);
    const seen = new Set();
    let lk = lk0; // раскладка уже снята для пропуска — второй раз не меряем
    /* WF2 09.12 (Г6, смена чата lenta-4000): было «запись data-eo-sel → чтение размера» по каждой карточке — каждое чтение
       после чужой записи пересчитывало раскладку всего документа (1666 вынужденных раскладок за смену чата). Теперь три
       прохода: решения и ключ раскладки (только чтения памяти), все записи data-eo-sel, все чтения размеров (одна
       раскладка на проход), все записи data-eo-sel-sm. Порядок записей у каждой карточки тот же: сперва метка выбора,
       потом мерка — размер берётся уже с меткой. */
    const meas = [], wants = []; // meas: { it, want, row } — карточки, чей размер меряем в этом проходе; wants — метка каждой
    for (const it of selList) {
      seen.add(it.el);
      const want = it.na ? 'na' : sel.map.has(it.key) ? 'on' : '';
      wants.push(want);
      // размер карточки не мерим, пока не менялись её строка (и наши метки в ней) и раскладка ленты; выбранную — всегда.
      const row = selElRow.get(it.el), m = selSmMemo.get(it.el);
      if (want !== 'on' && row && m && m.lk === (lk ??= D.files.dlLayoutKey()) && m.n >= Math.max(feedTouched.get(row) || 0, feedEo.get(row) || 0)) continue;
      meas.push({ it, want, row });
    }
    selList.forEach((it, i) => {
      selOn.add(it.el);
      if (it.el.getAttribute('data-eo-sel') !== wants[i]) it.el.setAttribute('data-eo-sel', wants[i]);
    });
    for (const x of meas) {
      x.r = x.it.el.getBoundingClientRect();
      if (x.r.width && x.want === 'on') x.pos = selPos(x.it.el);
    }
    if (meas.some((x) => x.row)) lk ??= D.files.dlLayoutKey(); // ключ — до записей sm: его чтения не вынуждают раскладку
    for (const { it, row, r, pos } of meas) {
      const sm = !!r.width && Math.min(r.width, r.height) < SEL_SMALL;
      if (it.el.hasAttribute('data-eo-sel-sm') !== sm) it.el.toggleAttribute('data-eo-sel-sm', sm);
      if (pos) Object.assign(sel.map.get(it.key), pos);
      if (row) selSmMemo.set(it.el, { n: D.feedN, lk });
    }
    for (const x of selOn) if (!seen.has(x)) { x.removeAttribute('data-eo-sel'); x.removeAttribute('data-eo-sel-sm'); selOn.delete(x); }
    /* круг 3: у ряда из 2+ файлов без подписи над ним — своя строка сверху под плашку «Скачать все» (постоянно:
       наведение ленту не двигает); высота — строка подписи ленты (content.css, data-eo-gtop). */
    const gn = new Map(), gtop = new Set(), gseen = new Set();
    for (const it of selList) if (!it.na) gn.set(it.group, (gn.get(it.group) || 0) + 1);
    for (const it of selList) {
      const c = gn.get(it.group) > 1 && selContOf.get(it.el);
      if (!c || gseen.has(c)) continue;
      gseen.add(c);
      if (it.um || !D.select.selCap(it.el)) gtop.add(c);
    }
    for (const c of gtop) { gtopOn.add(c); if (!c.hasAttribute('data-eo-gtop')) c.setAttribute('data-eo-gtop', ''); }
    for (const x of gtopOn) if (!gtop.has(x)) { x.removeAttribute('data-eo-gtop'); gtopOn.delete(x); }
    // Свои метки этого прохода двинут D.feedN после кадра (наблюдатель — микрозадачей): один повторный проход без записей.
    selLast = { rows, n: D.feedN, key };
    selTail();
  }
  function selTail() {
    if (html.hasAttribute('data-eo-selmode') !== sel.on) html.toggleAttribute('data-eo-selmode', sel.on);
    D.select.selPlace();
    D.select.selLogBtn();
  }
  const selItemAt = (t) => (t instanceof Element && !t.closest('.eo-selbar, .eo-selg') ? t.closest('[data-perf-region="transcript"] [data-eo-sel]') : null);
  function selSet(el, on) {
    const it = selInfo.get(el);
    if (!it || it.na) return;
    if (on) { const { el: _e, ...rest } = it; sel.map.set(it.key, { ...rest, ...selPos(el) }); } else sel.map.delete(it.key);
    sel.last = it.key;
    const want = on ? 'on' : '';
    selOn.add(el);
    if (el.getAttribute('data-eo-sel') !== want) el.setAttribute('data-eo-sel', want);
    D.select.selPlace();
  }
  function selEnter() {
    if (sel.on) return;
    sel.on = true;
    html.toggleAttribute('data-eo-selmode', true);
    D.select.selPlace();
  }
  function selExit() {
    sel.on = false;
    sel.map.clear();
    sel.last = null;
    html.removeAttribute('data-eo-selmode');
    for (const x of document.querySelectorAll('[data-eo-sel="on"]')) x.setAttribute('data-eo-sel', '');
    D.select.selPlace();
  }
  // Нажатия — из начала скрипта (раньше всех перехватчиков).
  function selDown(e) {
    clearTimeout(sel.press?.t);
    sel.press = null;
    sel.swallow = 0; // новое нажатие: клик прошлого долгого нажатия уже прошёл (или его не было — отпустили мимо)
    if (!e.isTrusted || e.button !== 0) return;
    const el = selItemAt(e.target);
    if (!el || el.getAttribute('data-eo-sel') === 'na') return;
    sel.press = { el, x: e.clientX, y: e.clientY, t: setTimeout(() => {
      sel.press = null;
      if (!el.isConnected) return;
      selEnter();
      selSet(el, true);
      sel.swallow = performance.now(); // отпускание после долгого нажатия — не клик по карточке
    }, SEL_PRESS) };
  }
  for (const t of ['pointerup', 'pointercancel', 'dragstart']) addEventListener(t, () => { clearTimeout(sel.press?.t); sel.press = null; }, { capture: true, signal });
  /* WF1 09.12 (Г3, 3.6): подсветка группы под мышью — не чаще раза в кадр, по последней точке (образец — bmMoveRaf,
     feat/bookmarks.js): pointermove приходит чаще кадров, а selHover ищет карточку предками. Отмена долгого нажатия
     (сдвиг больше 8 px) — сразу, на каждое движение: она решает, станет ли нажатие выбором. Слушателя abort нет: колбэк
     кадра сам проверяет signal.aborted. Панель группы строится реже (кадр сливает промежуточные наведения) — в журнале
     шпиона selBtn в сценарии gruppy меньше раз, чем без слияния (21 против 23), вид тот же. */
  let selHovRaf = 0, selHovPt = null;
  addEventListener('pointermove', (e) => {
    if (sel.press && Math.hypot(e.clientX - sel.press.x, e.clientY - sel.press.y) > 8) { clearTimeout(sel.press.t); sel.press = null; }
    selHovPt = e;
    if (!selHovRaf) selHovRaf = requestAnimationFrame(() => { selHovRaf = 0; const p = selHovPt; selHovPt = null; if (p && !signal.aborted) selHover(p); });
  }, { capture: true, passive: true, signal });
  function selClick(e) {
    if (sel.swallow) {
      const s = sel.swallow;
      sel.swallow = 0;
      if (performance.now() - s < 1500 && selItemAt(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    }
    if (!e.isTrusted) return;
    const el = selItemAt(e.target);
    if (!el) return;
    const na = el.getAttribute('data-eo-sel') === 'na';
    if (!sel.on) {
      const r = el.getBoundingClientRect();
      const zone = Math.min(r.width, r.height) >= SEL_SMALL ? SEL_DOT : 0; // мелкая плитка — кружка нет
      if (na || e.clientX - r.left > zone || e.clientY - r.top > zone) return; // мимо кружка — как обычно
      e.preventDefault(); e.stopImmediatePropagation();
      selEnter();
      selSet(el, true);
      return;
    }
    e.preventDefault(); e.stopImmediatePropagation();
    if (na) { D.ui.toast(D.t('Этот файл только в среде сессии — скачайте его кнопкой ↓ у карточки', 'This file is only in the session environment — use the ↓ button on its card'), 3500); return; }
    const it = selInfo.get(el);
    if (e.shiftKey && sel.last && it) {
      const keys = selList.filter((x) => !x.na).map((x) => x.key);
      const a = keys.indexOf(sel.last), b = keys.indexOf(it.key);
      if (a >= 0 && b >= 0) {
        for (const x of selList.filter((y) => !y.na).slice(Math.min(a, b), Math.max(a, b) + 1)) selSet(x.el, true);
        sel.last = it.key;
        return;
      }
    }
    selSet(el, !sel.map.has(it?.key));
  }
  // Открыто плавающее окно HTML или расширения (feat/html-win.js): Esc закроет верхнее из них.
  const floatOpen = () => !!D.hvw && (!!D.hvw.hvwTop() || [...D.hvw.extWins.values()].some((x) => !x.box.hidden && !x.min));
  /* Цель Esc «ничья» — только тогда Esc выделению (выход, отмена ZIP): страница (body, html), само выделение (.eo-sel-ui:
     плашки групп, «Качаю N/M», панель) или лента чата вне нашего слоя (узел eo-* между целью и лентой: ролик на месте и т. п.).
     Фокус в любом другом месте — список «Файлы чата», календарь над полем, подсказка «Улучшено», панель, окно — Esc ему:
     выделение уступает и событие не гасит (ревью Astra круга 5: чёрный список слоёв пропускал то одно, то другое). */
  function escFree(t) {
    if (!(t instanceof Element) || t === document.body || t === document.documentElement || t.closest('.eo-sel-ui')) return true;
    const feed = t.closest(D.sync.SYNC_SCROLLER);
    if (!feed) return false;
    for (let n = t; n !== feed; n = n.parentElement) if ([...n.classList].some((c) => c.startsWith('eo-'))) return false;
    return true;
  }
  function selKey(e) {
    if (!sel.on && !sel.busy) return;
    if (e.key === 'Escape' && !e.isComposing) {
      if (!escFree(e.target)) return;
      if ([...document.querySelectorAll(`${D.overlay.ESC_BUSY}, .eo-viewer`)].some(D.overlay.shown)) return; // открыт просмотр, меню, окно — Esc им
      if (e.target instanceof Element && e.target.closest(D.SEL.field)) return; // Esc в поле — claude.ai (остановить ответ)
      // Выделение — нижний слой: открыт любой слой D.overlay (выдвинутая панель, окно, меню) — Esc ему, выделение и пакет целы
      // (ревью Astra: selKey раньше разбора D.overlay гасил Esc, и выдвинутая панель оставалась).
      if (D.overlay.top()) return;
      // Шторка меню узкого окна (SEL.sideSheet, без роли — мимо ESC_BUSY) открыта — верхний слой: Esc ей, claude.ai её
      // закроет (п. 10 STANDART; видна и во всю ширину — метка остаётся и после закрытия, D.overlay.sheetUp).
      if (D.overlay.sheetUp()) return;
      // Плеер (.eo-vid, свой Esc E21), окна HTML и расширений (свой Esc E13) и просмотр «Рядом с чатом» (D.hv.hv, свой Esc
      // в feat/html-menu.js) открыты, а фокус на странице — тоже выше выделения (ревью Astra кругов 3–4). Так же
      // список «Файлы чата» и подсказка «Улучшено», открытые наведением: их Esc берут те же проверки (ревью круга 6).
      if (D.video?.vid || floatOpen() || D.hv?.hv || D.hv?.hvtEsc?.() || D.improve?.impTipEsc?.()) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (sel.busy) sel.busy.ac.abort(); else selExit();
      return;
    }
    // Выдвинутая панель узкого окна закрывает панель выделения: её клавиши (⌘A, стрелки, Delete) — ей, скрытый выбор чата
    // не меняем (ревью Astra круга 3: ⌘A в панели добавлял вложения ленты к выбору).
    if (D.html.classList.contains('eo-side-sheet')) return;
    if (sel.on && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.code === 'KeyA') {
      const t = e.target;
      if (t instanceof Element && t.closest(D.SEL.field)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      for (const x of selList) if (!x.na) selSet(x.el, true);
      D.ui.toast(D.t(`Выделено на экране: ${selFiles(selList.filter((x) => !x.na).length, true)} — лента подгружается по мере прокрутки`, `Selected on screen: ${selFiles(selList.filter((x) => !x.na).length, false)} — more load as you scroll`), 3000);
    }
  }
  // Наведение: какая группа под мышью (полоска «Скачать все» над ней).
  function selHover(e) {
    if (e.pointerType === 'touch') return;
    const t = e.target;
    let g = null; // WF1 09.12: selItemAt — один вызов (было два: проверка и сама карточка)
    if (t instanceof Element) { g = t.closest('.eo-selg')?.dataset.g; if (!g) { const el = selItemAt(t); g = el && selInfo.get(el)?.group; } }
    if (g) { clearTimeout(sel.hotT); sel.hotT = 0; if (sel.hotG !== g) { sel.hotG = g; D.select.selPlace(); } return; }
    if (sel.hotG && !sel.hotT) sel.hotT = setTimeout(() => { sel.hotT = 0; sel.hotG = null; D.select.selPlace(); }, 350);
  }
  /* просмотр файла открылся под мышью (щелчок по карточке) — наведение группы снять сразу: над iframe просмотра
     (PDF, текст) движения мыши до ленты не доходят, и плашка «⬇ ✓» висела бы поверх файла до выхода мыши из него. */
  function selCool() {
    clearTimeout(sel.hotT); sel.hotT = 0; sel.hotG = null;
    D.select.selPlace(); requestAnimationFrame(D.select.selPlace); // панель просмотра встаёт кадром позже — плашки под ней прячет selPlace
  }
  let selRaf = 0;
  const selReplace = () => { if (!selRaf && (sel.on || sel.hotG || sel.busy)) selRaf = requestAnimationFrame(() => { selRaf = 0; D.select.selPlace(); }); };
  addEventListener('scroll', selReplace, { capture: true, passive: true, signal });
  addEventListener('resize', selReplace, { passive: true, signal }); // окно уже — панель выделения переходит на значки
  // Вторая строка — для вида (feat/select-2.js) и сохранения (feat/select-3.js); свои имена они дописывают сами.
  D.select = {
    sel, selStamp, selSync, selSet, selEnter, selDown, selClick, selKey, selCool,
    get selList() { return selList; }, selExit, selPicked, selContOf, selClean, selFileName, selFiles, selFolder, selNum,
  };
})();
