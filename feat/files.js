// feat/files.js — кнопка «Скачать» у карточки файла.
// Пила (tools/pila) из content.js: «58. Кнопка «Скачать» у карточки файла».
//
// Разделы: 58. Кнопка «Скачать» у карточки файла.
// Стили: css/26-files.css, css/43-files.css, css/54-files.css, css/65-files.css.
// Опоры: D.SEL, D.feedEo, D.feedFresh, D.feedN, D.feedRows, D.feedTouched, D.html, D.on, D.signal, D.t,
//   feat/html.js (D.hv.hvBase, D.hv.hvFind, D.hv.hvOnMac +4),
//   feat/video.js (D.video.VID_FILE, D.video.mediaSrc, D.video.videoSrcOf +1),
//   feat/attach-menu.js (D.attach.mediaAt, D.attach.mediaFile, D.attach.mediaAllIcon +1),
//   feat/video-feed.js (D.vfeed.vfSaveKey, D.vfeed.vfCardAt), feat/select.js (D.select.selEnter, D.select.selSet),
//   kit/toast.js (D.ui.toast), kit/download.js (D.download.save), feat/html-menu.js (D.hv.hvNewTab),
//   core/loop.js (D.loop.schedule), kit/menu-inject.js (D.menu.inject).
// Зовут: feat/attach-menu.js ×7, feat/video-feed.js ×4, feat/select.js ×4, core/loop-2.js ×1, feat/html-menu.js ×1,
//   feat/html-2.js ×1, feat/bookmarks-2.js ×1, feat/select-3.js ×1.
// Отдаёт D.files: fileDlOf, fileDlGo, fileDlRun, rowFileCards, fileCards, fileDlOfFeed, fileShared, DL_IMG,
//   isMediaCard, miHideNativeDl, dlLayoutKey, fileDlButtons, miTop, cardMenuItem.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - «Скачать» у каждой карточки файла: родная «Download» видна только при наведении, а у PDF и HTML щелчок
//     открывает наш просмотр.
//   - свой пункт «Скачать» в меню карточки — только без родного «Download file»: claude.ai с 06.12 у части людей
//     ставит его сам (c2092ba).
//   - файл только в среде сессии — адреса нет, жмём родную кнопку «Download» (fileDlRun).
//   - вид D (claude.ai 11.12: родной кнопки нет, только «Download file» в меню — через сервер, большие не отдаёт): файл
//     этого Мака — с диска (fileDlLocal), облачный — без нашей кнопки, родной пункт как был (r7-video).
// Камни:
//   - a[download] — только с claude.ai: чужой сайт не качает, а уводит со страницы.
//   - карточка `[data-cds="Card"]`, `[data-cds="CardLink"][download]`: с 06.12 карточка сама стала ссылкой-загрузкой
//     (cd277e1).
//   - длинный чат: карточки строки помнятся до её перемены (feedFresh); обход всех карточек на каждую давал
//     сотни тысяч сравнений — не возвращать.
// Проверка: tools/test/zones/fajly/; подробно — docs/resheniya/fajly.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, feedEo, feedFresh, feedRows, feedTouched, html, signal } = D;

  /* ───────────── 58. Кнопка «Скачать» у карточки файла ─────────────
     Родная иконка
     «Download» видна только при наведении, а у PDF/HTML с 0.7.6 открывает наш просмотр. Поэтому у каждой карточки
     файла ленты — своя видимая кнопка «↓ Скачать» соседом справа (обёртку карточки не трогаем: в ней родная иконка), и
     пункт «Скачать» в родном меню правой кнопки (TXT, картинки, прочие; у PDF/HTML он уже есть в нашем меню). Качает
     a[download] на копию claude.ai (/files/<id>/contents, отдаёт attachment), а файл только в среде сессии — родная кнопка
     «Download» карточки: без fetch, байты мимо расширения. */
  const DL_FILE = /^https:\/\/claude\.ai\/api\/organizations\/[\w-]+\/files\/[\w-]+\/contents(?=[?#]|$)/;
  // Адрес и имя копии файла у карточки; нет адреса — null (кнопку не ставим, не выдумываем). shared — у родителя карточки
  // есть и другие карточки (несколько картинок в сообщении): его a[download] не её, кнопка встаёт сразу за самой карточкой.
  function fileDlOf(card, shared) {
    const host = shared ? card : card.parentElement;
    const a = (!shared && host?.querySelector(':scope > a[download][href]')) || card.querySelector('a[data-cds="CardLink"][download][href]');
    if (a) return DL_FILE.test(a.href) ? { host, href: a.href, key: a.href, name: a.getAttribute('download') || D.hv.hvBase(new URL(a.href).pathname) } : null;
    const t = card.querySelector('[data-cds="CardLink"][title]')?.getAttribute('title');
    /* Файл только в среде сессии (нет file_uuid — так приходят файлы, что агент написал и показал путём, как TXT на скрине
       человека): адреса нет, у обёртки родная кнопка «Download» с обработчиком claude.ai — качаем её нажатием (fileDlRun). */
    const nb = !shared && host?.querySelector(':scope > button[data-cds="Button"]');
    if (nb) {
      const name = (t && D.hv.hvBase(t)) || card.querySelector('bdi')?.textContent.trim() || '';
      return { host, href: '', native: true, key: 'path:' + (t || name), name };
    }
    /* Вид D (живой claude.ai 11.12, r7-video): файл среды сессии — CardMedia > button CardLink с путём в title, родной кнопки
       «Download» рядом нет — только пункт «Download file» в меню, а он качает через сервер claude.ai и большие не отдаёт
       («too large», скрин человека 1211-004142). Файл этого Мака — копией с диска (disk → fileDlLocal, ролик — D.vfeed);
       файл облачной сессии (/home/…) — null: родной пункт меню как был, своей кнопки, которой нечего скачать, нет. */
    const link = !shared && t && card.querySelector(SEL.cardLink);
    const disk = link && !(link instanceof HTMLAnchorElement) && D.hv.hvFind(link, true, true);
    if (disk?.url && D.hv.hvOnMac(disk.url)) return { host, href: '', native: true, key: 'path:' + t, name: D.hv.hvBase(t), disk };
    // Картинка-файл: адрес превью → копия (как VID_FILE, раздел 45).
    const im = card.querySelector('img[src]');
    const src = im && [im.getAttribute('data-image-original-src'), im.getAttribute('src')].find((u) => u && D.video.VID_FILE.test(u));
    if (!src) {
      /* Ролик-файл (.mp4/.mov/.webm, «прочие типы»): адрес — src ролика или тот, что открывает наш плеер (videoSrcOf,
         раздел 45). Только с claude.ai (a[download] чужого сайта не качает, а уводит со страницы). */
      const vd = card.querySelector('video');
      const vs = vd && (vd.getAttribute('src') || vd.querySelector('source[src]')?.getAttribute('src'));
      const inner = card.querySelector('img, a[href], button, [role="button"]');
      const v = vs ? D.video.mediaSrc(vs) : inner ? D.video.videoSrcOf(inner)?.src || '' : '';
      if (!DL_FILE.test(v) && !/^blob:https:\/\/claude\.ai\//.test(v)) return null;
      const vn = [t, card.querySelector('[title]')?.getAttribute('title'), im?.getAttribute('alt'), card.querySelector('bdi')?.textContent]
        .find((x) => x && D.video.VID_NAME.test(x));
      return { host, href: v, key: v, name: vn ? D.hv.hvBase(vn.trim()) : '' };
    }
    const href = D.video.mediaSrc(src, true);
    const name = im.getAttribute('data-image-file-name') || im.getAttribute('alt') || (t && D.hv.hvBase(t)) || '';
    return { host, href, key: href, name };
  }
  // Не на D.download.save (шаг 6а): копию claude.ai с именем он качает через fetch в память, а здесь — ссылкой,
  // байты мимо страницы (большие ролики); имя всё равно даёт сервер (Content-Disposition перебивает a[download]).
  function fileDlGo(href, name) {
    if (!DL_FILE.test(href) && !/^(?:blob:https:\/\/claude\.ai\/|data:)/.test(href)) return;
    const t = document.createElement('a');
    t.href = href;
    t.download = name || '';
    t.click();
  }
  // Скачать файл карточки: адрес — a[download]; файл среды сессии — родная кнопка (React мог перерисовать — ищем заново
  // по ключу). Синтетический клик не isTrusted: перехватчик просмотра (раздел 42) его не трогает. Кнопки нет — ничего.
  function fileDlRun(f) {
    if (!f.native) return fileDlGo(f.href, f.name);
    if (D.vfeed?.vfSaveKey(f.key)) return; // ролик этого Мака — с диска: родная кнопка большие не качает (скрин 45, r6-video)
    if (f.disk) return fileDlLocal(f.disk); // вид D: родной кнопки нет, файл этого Мака — с диска
    let host = f.host?.isConnected ? f.host : null;
    if (!host) {
      const cards = fileCards();
      host = cards.map((c) => fileDlOf(c, fileShared(c, cards))).find((g) => g?.key === f.key)?.host;
    }
    host?.querySelector(':scope > button[data-cds="Button"]')?.click();
  }
  // карточки строки ленты помнятся до её перемены (feedFresh, раздел в начале), адрес и вид файла карточки — тоже.
  const rowCardMemo = new WeakMap(); // строка → { n, cards }
  const cardRow = new WeakMap(); // карточка → её строка
  function rowFileCards(row) {
    let e = rowCardMemo.get(row);
    if (feedFresh(row, e)) return e.cards;
    e = { n: D.feedN, cards: [...row.querySelectorAll(SEL.fileCard)].filter((c) => !c.closest('.epitaxy-prompt') && !c.parentElement?.closest('[data-cds="Card"], [data-cds="CardMedia"]')) };
    for (const c of e.cards) cardRow.set(c, row);
    rowCardMemo.set(row, e);
    return e.cards;
  }
  const fileCards = () => feedRows().flatMap(rowFileCards);
  const fileDlMemo = new WeakMap(); // карточка → { n, f: [fileDlOf одной, в ряду с соседями], media: [isMediaCard …] }
  function fileDlMemoOf(card) {
    const row = cardRow.get(card);
    let m = fileDlMemo.get(card);
    if (!row || !feedFresh(row, m)) fileDlMemo.set(card, (m = { n: D.feedN, f: [], media: [] }));
    return m;
  }
  // fileDlOf карточки из fileCards() того же прохода — с памятью по строке.
  function fileDlOfFeed(card, shared) {
    const m = fileDlMemoOf(card), k = shared ? 1 : 0;
    if (!(k in m.f)) m.f[k] = fileDlOf(card, shared);
    return m.f[k];
  }
  // Файл этого Мака — копией с диска (D.download.save: file:/// → фон darhanio:dl-files, chrome.downloads), не через сервер
  // claude.ai. Папки относительного пути не знаем — ищем (hvAskFolder). Нет права «Загрузки» — файл открывается вкладкой
  // (hvNewTab); фона нет (старая копия после автообновления) — «обнови страницу»; Chrome отказал — «Не вышло скачать».
  function fileDlLocal(found) {
    const miss = () => D.ui.toast(D.hv.HV_TEXT.nopath(found.raw || found.name));
    if (!found.url) {
      if (!D.hv.hvRel(found)) return miss();
      D.hv.hvAskFolder(found).then((x) => (x?.url ? fileDlLocal(x) : miss()));
      return;
    }
    D.download.save(found.url, { name: found.name }).then((r) => {
      const err = r.bad[0]?.err;
      if (err === 'noext') return D.ui.toast(D.hv.HV_TEXT.noext);
      if (err === 'perm') { D.hv.hvNewTab(found); D.ui.toast(D.t('Нет права «Загрузки» — файл открыт во вкладке', 'No “Downloads” permission — file opened in a tab'), 3200); return; }
      if (err) D.ui.toast(D.t(`Не вышло скачать «${found.name}»`, `Couldn’t download “${found.name}”`));
    });
  }
  // был обход всех карточек на каждую (сотни карточек длинного чата — сотни тысяч сравнений на проход update());
  // теперь счёт карточек по родителю — один раз на список.
  const fileSharedBy = new WeakMap();
  const fileShared = (card, cards) => {
    let by = fileSharedBy.get(cards);
    if (!by) {
      by = { per: new Map(), set: new Set(cards) };
      for (const c of cards) by.per.set(c.parentElement, (by.per.get(c.parentElement) || 0) + 1);
      fileSharedBy.set(cards, by);
    }
    return (by.per.get(card.parentElement) || 0) > (by.set.has(card) ? 1 : 0);
  };
  /* Кнопка держится на строке своей карточки (круг 2: в узкой ленте она уезжала одна под карточку). Ряд карточек
     claude.ai — flex-wrap с зазором 8 px: элемент ряда с карточкой (box — верхний её предок ниже ряда, у которого есть
     бокс; обёртка display: contents поля не держит — круг 3: кнопка ложилась на имя и размер) резервирует справа поле
     «кнопка + зазор», кнопка входит в него отрицательным отступом (CSS .eo-dl-pair) — перенос строки разлучить их не
     может. Пара — только если поле на деле применилось; иначе кнопка — обычная ячейка ряда (может уйти строкой ниже, имя
     не закроет). Места на «↓ Скачать» нет (карточка + --eo-dl-full шире ряда) — квадрат ↓ 36×36, подпись остаётся в подсказке;
     карточку тогда сжимает max-width ряда. Ширина карточки, сжатой рядом, ровно «ряд − поле» — это тоже «места нет», иначе
     квадрат не вернулся бы никогда. Пишем атрибут и класс, только если значение другое. */
  const DL_FULL = 104, DL_SQ = 44; // пока CSS не пришёл — обычные 96 / 36 px + зазор ряда 8 px (css/26-files.css)
  const dlNoBox = new WeakSet(); // где поле не применилось — не пробуем снова (иначе перекладка крутила бы цикл)
  /* WF2 09.12 (Г6, смена чата lenta-4000): было «чтение стилей и ширин → запись поля → чтение marginInlineEnd → запись
     классов» по каждой карточке — каждое чтение после записи прошлой карточки пересчитывало стили и раскладку всего
     документа (999 пересчётов и 999 раскладок за смену чата). Теперь пачкой по всем карточкам прохода, каждый шаг по
     всем: чтения (ряд, бокс, ширины), запись data-eo-dl-box, чтение marginInlineEnd, запись классов и dlNoBox — один
     пересчёт на чтение marginInlineEnd вместо одного на карточку. Порядок записей у карточки и смысл dlNoBox те же.
     jobs: [{ b, card }] → у каждого .box — бокс пары или null. */
  function fileDlFit(jobs) {
    for (const j of jobs) {
      j.box = null;
      let row = j.b.parentElement;
      while (row && getComputedStyle(row).display === 'contents') row = row.parentElement;
      if (!row || !row.contains(j.card)) { j.skip = true; continue; }
      let box = j.card;
      for (let el = j.card.parentElement; el && el !== row; el = el.parentElement) if (getComputedStyle(el).display !== 'contents') box = el;
      const s = getComputedStyle(row);
      const rowW = row.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
      j.full = parseFloat(s.getPropertyValue('--eo-dl-full')) || DL_FULL;
      j.sq = box.getBoundingClientRect().width + j.full >= rowW - 1;
      j.pair = /flex/.test(s.display) && s.flexDirection === 'row' && s.columnGap === '8px' && !dlNoBox.has(box);
      // В 212 px (окно 900 px) после резерва под ↓ у имени оставалось около 25 px.
      j.below = j.pair && j.sq && s.flexWrap === 'wrap' && rowW < 260;
      if (j.below) { j.pair = false; j.sq = false; }
      j.rbox = box;
    }
    for (const j of jobs) {
      if (j.skip) continue;
      const want = j.pair ? (j.sq ? 'sq' : 'full') : null, box = j.rbox;
      if (box.getAttribute('data-eo-dl-box') !== want) { if (want) { box.setAttribute('data-eo-dl-box', want); dlBoxOn.add(box); } else box.removeAttribute('data-eo-dl-box'); }
    }
    for (const j of jobs) if (!j.skip && j.pair) j.mie = parseFloat(getComputedStyle(j.rbox).marginInlineEnd);
    for (const j of jobs) {
      if (j.skip) continue;
      // На шагах шрифта по 5 % поле бывает дробным. Округление CSS не должно навсегда отключать пару.
      if (j.pair && Math.abs((j.mie || 0) - (j.sq ? DL_SQ : j.full)) >= 0.1) {
        dlNoBox.add(j.rbox);
        j.rbox.removeAttribute('data-eo-dl-box');
        j.pair = false;
      }
      if (j.b.classList.contains('eo-dl-pair') !== j.pair) j.b.classList.toggle('eo-dl-pair', j.pair);
      if (j.b.classList.contains('eo-dl-sq') !== j.sq) j.b.classList.toggle('eo-dl-sq', j.sq);
      if (j.b.classList.contains('eo-dl-below') !== j.below) j.b.classList.toggle('eo-dl-below', j.below);
      j.box = j.pair ? j.rbox : null;
    }
  }
  /* круг 2 — значок ↓ в углу картинки: у картинок и видео своих кнопок больше нет — скачать их можно
     правой кнопкой (раздел 58б, «Скачать» и «Скачать все»). Кнопка с подписью — только у файлов с именем (PDF, TXT, MD). */
  const DL_IMG = /\.(?:png|jpe?g|gif|webp|avif|bmp|svg|heic)$/i;
  const isMediaCard = (card, f) => !!(card.querySelector('img, video') || DL_IMG.test(f?.name || '') || D.video.VID_NAME.test(f?.name || ''));
  /* поле пары (fileDlFit) мерим заново, только если строка карточки (или наши метки в ней) менялась, в ней
     догрузилась картинка или сменилось то, что меняет раскладку вне строки: ширина ленты, шрифт, масштаб, догрузка
     шрифтов, классы html. Свои метки и кнопки помним сами —
     без обхода всей ленты. */
  const dlBoxOn = new Set(), dlBtnOn = new Set(); // где стоит data-eo-dl-box; наши кнопки ↓
  // Текст ответа общий перевод не трогает (kit/text.js). Меняем только подпись своей кнопки.
  D.on('lang', () => { for (const b of dlBtnOn) b.lastElementChild.textContent = D.hv.HV_TEXT.download; });
  const dlFitMemo = new WeakMap(); // кнопка → { n, lk, card, box }
  let dlFonts = 0;
  document.fonts?.addEventListener?.('loadingdone', () => { dlFonts++; }, { signal });
  /* WF1 09.12 (Г3, ревью 3.4): родители строк — память по массиву D.feedRows(). Ключ зовёт и selSync каждый кадр (вход
     пропуска прохода), и обход всех строк ради Set родителей стоил большую часть шага (0,08 мс, lenta-1000). Пока массив
     тот же, родители те же: перенос строки — перемена узлов в ленте вне строк, она сбрасывает массив (core/ns.js). */
  let dlPs = { rows: null, ps: null };
  /* WF2 09.12 (Г6): ширина родителей строк — от ResizeObserver, а не getBoundingClientRect на каждый вызов ключа: ключ
     зовут fileDlButtons и selSync каждый кадр, и его чтение ширины первым после перемен ленты вынуждало раскладку всего
     документа (около 10 мс на lenta-4000 — кадр за кадром в загрузке, смене чата и потоке; профиль prof-gigant после
     правок 1–3). Наблюдатель сообщает размер сам, после раскладки браузера; перемена ширины — номер dlRoN и кадр
     (иначе в покое новая ширина ждала бы постороннего кадра). Шрифт — чтением стиля по частям (семейство, размер,
     насыщенность, начертание): сокращение font несёт line-height, и его чтение в Chrome тоже вынуждало раскладку
     (профиль prof2: 115 раскладок за смену чата на этой строке).
     Ревью доводки Г6а (п. 4 и 7): перемена ширины будит ближайший кадр (schedule), а не кадр ленты — скрытие левой
     панели при той же ширине окна иначе ставило кнопку ↓ и «мелкую» карточку на место через кадр и до FEED_GAP позже
     (класс жалобы). Первый ответ наблюдателя о новом родителе — не перемена: первый кадр с ним уже мерил карточки
     при этой ширине, а номер в ключе сбросил бы всю память и дал второй полный перемер на каждой смене чата. В ключе —
     только номера: dlRoN (перемены ширины) и dlPsN (новый родитель строк — как раньше «ширины ещё нет», один перемер). */
  let dlRoN = 0, dlPsN = 0;
  const dlRoW = new WeakMap(); // родитель строк → последняя ширина от наблюдателя
  const dlRo = new ResizeObserver((es) => {
    let ch = false;
    for (const e of es) {
      const w = e.borderBoxSize?.[0]?.inlineSize ?? e.contentRect.width, w0 = dlRoW.get(e.target);
      if (w0 !== w) { dlRoW.set(e.target, w); if (w0 !== undefined) ch = true; }
    }
    if (ch) { dlRoN++; D.loop?.schedule(); }
  });
  signal.addEventListener('abort', () => dlRo.disconnect());
  function dlLayoutKey() {
    let k = `${innerWidth}|${devicePixelRatio}|${dlFonts}|${html.className}`;
    const rows = feedRows();
    if (dlPs.rows !== rows) {
      const ps = new Set();
      for (const r of rows) ps.add(r.parentElement);
      for (const p of dlPs.ps || []) if (p && !ps.has(p)) dlRo.unobserve(p);
      for (const p of ps) if (p && !dlPs.ps?.has(p)) { dlRo.observe(p); dlPsN++; }
      dlPs = { rows, ps };
    }
    k += `|${dlRoN}|${dlPsN}`;
    for (const p of dlPs.ps) if (p) { const s = getComputedStyle(p); k += `|${s.fontFamily}|${s.fontSize}|${s.fontWeight}|${s.fontStyle}|${s.getPropertyValue('--eo-dl-full')}`; }
    return k;
  }
  /* (ответ с 3 PNG и 2 PDF: «всё посъезжало… «Скачать» зачем-то там»): кнопка без пары — ряд не
     flex с зазором 8 (сетка плиток claude.ai у смешанного ряда картинок и файлов) или поле не встало — была голой
     ячейкой ряда между карточками. Без пары в таком ряду (сетка или в ряду картинки/видео) её не показываем: скачать —
     правой кнопкой по карточке (раздел 58б). Ряд одних карточек без пары — кнопка как была (ревью: зазор claude.ai
     сменится — «Скачать» не пропадёт везде молча). */
  const dlMixed = (b) => {
    let row = b.parentElement;
    while (row && getComputedStyle(row).display === 'contents') row = row.parentElement;
    const tag = (k, n) => k.getElementsByTagName(n).length > 0;
    const dl = (k) => [...k.getElementsByTagName('a')].some((a) => a.hasAttribute('download'));
    return !!row && (/grid/.test(getComputedStyle(row).display) || [...row.children].some((k) => k !== b && !k.classList.contains('eo-dl')
      && !k.classList.contains('eo-pdf') && !dl(k) && (tag(k, 'img') || tag(k, 'video'))));
  };
  const dlSolo = (b, box) => {
    const hide = !box && !!dlFitMemo.get(b)?.mixed; // смешанный ряд меряем вместе с парой (fit), не каждый кадр
    if (b.hidden !== hide) b.hidden = hide;
    return box;
  };
  /* WF2 09.12 (Г6, п. 4): пропуск прохода на чистом кадре — как у selSync и pdfSheets: тот же массив строк D.feedRows(),
     тот же D.feedN (ни одна строка не менялась, наши метки и кнопки в них тоже — их запись двигает D.feedN после кадра:
     один повторный проход без записей) и та же раскладка ленты (dlLayoutKey). Было 1,31 + 0,33 мс на кадр (fileDlButtons
     + fileShared, lenta-4000): обход всех карточек и счёт соседей по новому списку fileCards() каждый кадр. */
  let dlLast = { rows: null, n: -1, lk: '' };
  function fileDlButtons() {
    const rows0 = feedRows();
    let lk0 = null;
    if (rows0 === dlLast.rows && D.feedN === dlLast.n && (lk0 = dlLayoutKey()) === dlLast.lk) return;
    const cards = fileCards(), keep = new Set(), boxes = new Set();
    /* Ключ раскладки — до записей прохода (кнопки, метки): его чтения ширины и шрифта тогда не вынуждают раскладку.
       Мерка поля — пачкой после всех вставок кнопок (fileDlFit). */
    const lk = lk0 ?? dlLayoutKey(), jobs = [];
    const fit = (b, card) => {
      const row = cardRow.get(card), m = dlFitMemo.get(b);
      if (row && m?.card === card && m.lk === lk && m.n >= Math.max(feedTouched.get(row) || 0, feedEo.get(row) || 0)) { boxes.add(dlSolo(b, m.box)); return; }
      jobs.push({ b, card });
    };
    for (const card of cards) {
      const sh = fileShared(card, cards), f = fileDlOfFeed(card, sh);
      if (!f?.host) continue;
      const mm = fileDlMemoOf(card), k = sh ? 1 : 0;
      if (!(k in mm.media)) mm.media[k] = isMediaCard(card, f);
      // Картинка или ролик — без кнопки: скачать — правой кнопкой.
      if (mm.media[k]) {
        if (f.host.hasAttribute('data-eo-dl')) f.host.removeAttribute('data-eo-dl');
        continue;
      }
      const { host } = f;
      const old = host.nextElementSibling?.matches('.eo-dl') ? host.nextElementSibling : null;
      if (host.hasAttribute('data-eo-dl') && old && old.dataset.key === f.key) { keep.add(old); fit(old, card); continue; }
      old?.remove();
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eo-dl';
      b.dataset.key = f.key;
      if (f.href) b.dataset.href = f.href;
      b.title = f.name ? D.t(`Скачать «${f.name}»`, `Download “${f.name}”`) : D.hv.HV_TEXT.download;
      b.setAttribute('aria-label', b.title);
      const label = document.createElement('span');
      label.textContent = D.hv.HV_TEXT.download;
      b.append(D.hv.hvIcon('download', 16), label);
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fileDlRun(f); });
      // Нажатие не уходит в карточку и в перехватчики claude.ai (выделение, перетаскивание).
      for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) b.addEventListener(t, (e) => e.stopPropagation());
      host.after(b);
      host.setAttribute('data-eo-dl', '');
      keep.add(b);
      dlBtnOn.add(b);
      fit(b, card);
    }
    fileDlFit(jobs);
    // Смешанный ряд (Мелочи 2) — чтения для всех, потом записи (hidden), без раскладки на каждую кнопку.
    for (const j of jobs) dlFitMemo.set(j.b, { n: D.feedN, lk, card: j.card, box: j.box, mixed: !j.box && dlMixed(j.b) });
    for (const { b, box } of jobs) boxes.add(dlSolo(b, box));
    // Поле у элемента ряда, чья кнопка ушла, — снять.
    for (const x of dlBoxOn) if (!boxes.has(x)) { x.removeAttribute('data-eo-dl-box'); dlBoxOn.delete(x); }
    // Кнопка, чья карточка ушла или сменила место (вторая картинка в сообщении — кнопка теперь за самой карточкой), — лишняя.
    for (const b of dlBtnOn) if (!keep.has(b)) { b.remove(); dlBtnOn.delete(b); }
    dlLast = { rows: rows0, n: D.feedN, lk };
  }
  /* Правая кнопка по карточке не нашего файла: claude.ai открывает своё меню «Прикрепить как контекст / Копировать ›» —
     дополняем его пунктом «Скачать» (как «В новой вкладке» у строки чата, rowMenuItem). Наши файлы (PDF/HTML/.md вне
     папки) перехватчик раздела 42 гасит раньше — у них наше меню со «Скачать». */
  /* Пункт ставим только в меню, которое открыл этот правый клик (круг 4): событие дошло до конца (eventPhase 0), его
     погасили (preventDefault — claude.ai открывает своё меню; не погасили — меню Chrome, нам некуда) и нашего .eo-ctx нет
     (раздел 42 мог перехватить клик по PDF/HTML уже после нас). Меню — только появившееся после клика (before — какие уже
     были открыты). Любое нажатие мыши после клика сбрасывает ожидание: выбор модели, «…» и прочие меню пункт не получат. */
  let cardMenuFor = null; // { f (fileDlOf), at, ev, before }
  addEventListener('pointerdown', () => { cardMenuFor = null; }, { capture: true, signal });
  addEventListener('contextmenu', (e) => {
    cardMenuFor = null;
    if (e.shiftKey || e.altKey || !(e.target instanceof Element) || e.target.closest('.eo-dl, .eo-ctx')) return;
    const card = e.target.closest('[data-perf-region="transcript"] :is([data-cds="Card"], [data-cds="CardMedia"])');
    const cards = card ? fileCards() : [];
    const top = cards.find((c) => c === card || c.contains(card));
    let f = top && fileDlOf(top, fileShared(top, cards));
    /* Жалоба 09.12 (снимки 106–107: work/1208/…/x.mp4 → родное «Скачать файл» → «Файл слишком большой, чтобы скачать его
       здесь»): ссылка на файл этого Мака — родной пункт качает через сервер claude.ai. Вместо него наш «Скачать файл» со
       значком — с диска (fileDlLocal). Файл облачной сессии (/home/…) — родной пункт как был. */
    if (!f && !top) {
      const ref = e.target.closest(SEL.fileRef);
      const loc = ref && D.hv.hvFind(ref, true, true);
      if (loc?.kind === 'file' && /\.\w{1,8}$/.test(loc.name) && (D.hv.hvOnMac(loc.url) || D.hv.hvRel(loc))) f = { local: loc };
    }
    if (!f) return;
    cardMenuFor = { f, top, at: performance.now(), ev: e, before: new Set(document.querySelectorAll('[role="menu"]')) };
    setTimeout(cardMenuItem); // меню могло встать, пока событие ещё шло, — тогда наблюдатель уже не позовёт
  }, { capture: true, signal });
  /* наши пункты в системных меню (правая кнопка) — всегда сверху, с иконкой, отделены
     разделителем (как «В новой вкладке» у чата, раздел 20). Несколько наших — одним блоком над одной полосой. */
  function miTop(menu, item) {
    item.setAttribute('data-eo-mi-top', '');
    const have = menu.querySelector('[data-eo-mi-topsep]');
    if (have) {
      // «Добавить закладку» — первой в нашем блоке, за ней «Скачать», «Скачать все» (какой пункт встал раньше — неважно).
      const first = menu.querySelector('[data-eo-mi-top]:not([data-eo-bm-item])');
      if (item.hasAttribute('data-eo-bm-item') && first) first.before(item); else have.before(item);
      return;
    }
    const first = menu.querySelector('[role^="menuitem"]:not([data-eo-mi-top])');
    if (!first) { menu.append(item); return; }
    first.before(item);
    const d = D.menu.inject.sep(menu);
    d.setAttribute('data-eo-mi-topsep', '');
    item.after(d);
  }
  function cardMenuItem() {
    const w = cardMenuFor;
    if (!w || w.ev.eventPhase !== 0) return;
    if (performance.now() - w.at > 1500 || !w.ev.defaultPrevented || document.querySelector('.eo-ctx')) { cardMenuFor = null; return; }
    const menu = [...document.querySelectorAll('[role="menu"]:not(.eo-ctx)')].find((m) => !w.before.has(m));
    if (!menu || menu.querySelector('[data-eo-dl-item]')) return;
    const items = menu.querySelectorAll('[role="menuitem"]');
    if (!items.length) return;
    cardMenuFor = null;
    const { f } = w;
    const hideNativeDl = () => miHideNativeDl(menu);
    if (f.local) {
      // Наш — сверху, со значком. Сначала наш: полосу под наш блок miTop берёт копией родной — до того, как родную спрячем.
      miTop(menu, miClone(menu, items, D.hv.hvIcon('download', 16), D.t('Скачать файл', 'Download file'), () => fileDlLocal(f.local), 'data-eo-dl-item'));
      hideNativeDl();
      return;
    }
    /* Вид D (файл этого Мака без родной кнопки): родной «Download file» — через сервер, большие не отдаёт; наш «Скачать» —
       с диска. Ролик — пункты D.vfeed (feat/video-feed.js, меню 'card'): он и прячет родной, и ставит свой «Скачать». */
    const disk = f.disk && !D.vfeed?.vfCardAt(w.top);
    // claude.ai с 06.12 (не у всех) сам ставит в это меню «Download file» — второй пункт не дублируем.
    if (disk || ![...items].some((i) => /^(download|скачать)(?!\p{L})/iu.test(i.textContent.trim()))) {
      miTop(menu, miClone(menu, items, D.hv.hvIcon('download', 16), D.t('Скачать', 'Download'), () => fileDlRun(f), 'data-eo-dl-item'));
      if (disk) hideNativeDl();
    }
    // картинка или ролик — и «Скачать все (N)»: все картинки и ролики того же ответа.
    const hit = D.attach.mediaAt(w.ev.target);
    const all = hit ? hit.all.map(D.attach.mediaFile).filter(Boolean) : [];
    if (all.length > 1) miTop(menu, miClone(menu, items, D.attach.mediaAllIcon(), D.t(`Скачать все (${all.length})`, `Download all (${all.length})`), () => D.attach.mediaSaveAll(all), 'data-eo-dl-all'));
    // «Выбрать» (было «Выделить») — режим выбора с этой карточкой (раздел 63).
    const selEl = w.top.closest('[data-cds="MessageAttachments"] > [data-cds^="MessageAttachments"]') || w.top;
    if (selEl.matches('[data-eo-sel]:not([data-eo-sel="na"])')) miTop(menu, miClone(menu, items, D.hv.hvIcon('check', 16), D.t('Выбрать', 'Select'), () => { D.select.selEnter(); D.select.selSet(selEl, true); }, 'data-eo-sel-item'));
  }
  // Родной «Скачать файл» (через сервер) прячем вместе с полосой над ним, если под ней больше ничего не видно (ролик Мака —
  // feat/video-feed.js, ссылка и вид D — здесь). Наши пункты с той же подписью не трогаем.
  function miHideNativeDl(menu) {
    for (const i of menu.querySelectorAll(SEL.menuItem)) {
      if (i.matches('[data-eo-mi-top], [data-eo-inject]') || !/^(download|скачать)( file| файл)?$/i.test(i.textContent.trim())) continue;
      i.style.setProperty('display', 'none', 'important');
      // claude.ai 11.12: пункты в группах (div[role=group]), полоса — соседка группы; группа без видимых пунктов — тоже прячем.
      const grp = !i.previousElementSibling && i.parentElement?.matches(SEL.menuGroup) && i.parentElement.closest(SEL.nativeMenu) === menu ? i.parentElement : null;
      if (grp && ![...grp.querySelectorAll(SEL.menuItem)].some((x) => x.style.display !== 'none')) grp.style.setProperty('display', 'none', 'important');
      const sep = (grp || i).previousElementSibling;
      if (sep?.matches(SEL.menuSep) && ![...menu.querySelectorAll(SEL.menuItem)].some((x) => sep.compareDocumentPosition(x) & 4 && x.style.display !== 'none')) sep.style.setProperty('display', 'none', 'important');
    }
  }
  // Пункт в родном меню claude.ai — копия его пункта (вид, наведение) со своими значком, подписью и делом.
  function miClone(menu, items, iconNode, label, run, mark) {
    const item = ([...items].find((i) => !i.hasAttribute('data-eo-mi-top')) || items[0]).cloneNode(true); // образец — родной пункт, не наш
    item.style.removeProperty('display'); // образец мог быть спрятанным родным «Скачать» — копия видна
    for (const a of ['id', 'title', 'aria-label', 'aria-labelledby', 'data-highlighted', 'aria-disabled', 'data-disabled', 'aria-describedby', 'aria-haspopup', 'aria-expanded', 'aria-controls']) item.removeAttribute(a);
    item.setAttribute(mark, '');
    item.querySelectorAll(SEL.menuPartId).forEach((x) => x.removeAttribute('id')); // id подписи остаётся только у родного пункта
    item.tabIndex = -1;
    const icon = item.querySelector('svg, [data-cds="Icon"]');
    const ic = document.createElement('span');
    ic.className = 'eo-mi-icon';
    ic.setAttribute('aria-hidden', 'true');
    if (icon?.style.fontSize) ic.style.fontSize = icon.style.fontSize;
    ic.append(iconNode);
    if (icon) icon.replaceWith(ic); else item.prepend(ic);
    const texts = [];
    const walk = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) if (walk.currentNode.nodeValue.trim() && !ic.contains(walk.currentNode)) texts.push(walk.currentNode);
    if (texts.length) { texts[0].nodeValue = label; texts.slice(1).forEach((t) => (t.nodeValue = '')); } else item.append(label);
    item.addEventListener('pointerenter', () => item.setAttribute('data-highlighted', ''));
    item.addEventListener('pointerleave', () => item.removeAttribute('data-highlighted'));
    item.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      run();
      menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
    });
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) item.addEventListener(t, (e) => e.stopPropagation());
    return item;
  }
  D.files = {
    fileDlOf, fileDlGo, fileDlRun, rowFileCards, fileCards, fileDlOfFeed, fileShared, DL_IMG, isMediaCard, miHideNativeDl,
    dlLayoutKey, fileDlButtons, miTop, cardMenuItem,
  };
})();
