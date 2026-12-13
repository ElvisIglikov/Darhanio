// feat/pdf.js — PDF в ленте — листы под карточкой.
// Пила (tools/pila) из content.js: «56. PDF в ленте — листы под карточкой».
//
// Разделы: 56. PDF в ленте — листы под карточкой.
// Стили: css/54-files.css.
// Опоры: D.SEL, D.feedFresh, D.feedN, D.feedRows, D.qsAll, D.signal, D.t,
//   feat/html.js (D.hv.HV_COPY, D.hv.hvExt, D.hv.HV_SCOPE),
//   feat/imgf.js (D.imgf.imgfRows, D.imgf.IMGF_NAME, D.imgf.imgfSeen), core/loop.js (D.loop.scheduleFeed),
//   feat/html-panel.js (D.hv.hvRead), feat/sync.js (D.sync.SYNC_SCROLLER).
// Зовут: feat/imgf.js ×5, feat/html.js ×1, feat/video-feed.js ×1.
// Отдаёт D.pdf: pdfQueue, pdfIdOf, pdfCardOf, pdfRowOf, pdfClose, pdfTrim, pdfSheets.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - листы PDF под карточкой в ленте: claude.ai листов не отдаёт (/preview — 404, /thumbnail — только
//     первый лист), рисуем сами.
//   - «+N» на четвёртом листе открывает первый из скрытых.
// Камни:
//   - память: готовых файлов вне страницы держим не больше PDF_KEEP — старые отпускаем.
//   - ссылка на файл — у родителя карточки или, в разметке claude.ai с 06.12, внутри самой карточки (CardLink с
//     download).
//   - снимок стенда ждёт только data-state="wait": анимации в покое держать нельзя, иначе снимки не дождутся.
// Проверка: tools/test/zones/fajly/; подробно — docs/resheniya/fajly.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, signal } = D;

  /* ───────────── 56. PDF в ленте — листы под карточкой ─────────────
     Карточка PDF из чата (её
     a[download] — копия на claude.ai): под рядом карточек — до четырёх первых листов, больше — на четвёртом «+N».
     claude.ai листов не отдаёт (/preview — 404, /thumbnail — один первый лист), просмотрщик PDF Chrome картинки наружу
     не даёт — рисует pdf.js в скрытой рамке расширения (pdfthumb.html): берёт копию, отдаёт webp. Клик по листу — просмотр
     (раздел 42, hvFind) сразу на этом листе, правая кнопка — то же меню, что у карточки. Не вышло (ошибка, 20 с, большой
     файл) — полоски нет, плашка как была. */
  const pdfCache = new Map(); // id файла → { n, pages: [{ src, w, h }] } | 'wait' | 'error'; порядок — давность (LRU)
  const pdfQueue = [];
  let pdfFrame = null;
  let pdfReady = false;
  let pdfBusy = null; // AbortController запроса в рамке
  /* Память: готовых файлов, которых нет на странице, держим не больше PDF_KEEP — старые отпускаем
     (revokeObjectURL; вернутся в ленту — нарисуются заново). Рамка без дела PDF_IDLE — закрываем: её pdf.js с воркером
     и картинки листов живут в процессе расширения. Уход со страницы (pagehide) — кэш, рамку и таймеры убираем. */
  const PDF_KEEP = 30;
  const PDF_IDLE = 60000;
  let pdfReadyT = 0;
  let pdfIdleT = 0;
  let pdfVer = 0; // номер перемены pdfCache вне прохода pdfSheets (ответ рамки, ошибка, уборка) — вход пропуска прохода
  const pdfIdOf = (a) => D.hv.HV_COPY.exec(a?.href || '')?.[1] || '';
  // Карточка полоски — по id файла в её ряду (ряд лента может пересоздать — ссылок на старые узлы не держим).
  function pdfCardOf(strip) {
    const id = strip?.dataset.eoPdf;
    return id ? [...strip.parentElement?.querySelectorAll('a[download][href]') || []].find((a) => pdfIdOf(a) === id) || null : null;
  }
  // Ряд карточек ответа: первый предок обёртки карточки, что не display: contents. Ссылка — рядом с карточкой (обёртка —
  // её родитель) или, в разметке claude.ai с 06.12, внутри самой карточки (CardLink с download): тогда от карточки.
  /* WF2 09.12 (Г6, п. 3): ряд ссылки — в памяти до перемены её строки ленты (D.feedFresh): getComputedStyle после записи
     пересчитывал стили всего документа (333 пересчёта на смену чата lenta-4000, 4,0 с в потоке). Ссылка вне строки ленты
     или ряд выше строки — без памяти (их перемену наблюдатель строк не видит). */
  const pdfRowAt = new WeakMap(); // ссылка → { n, fr — её строка ленты, r — ряд }
  function pdfRowOf(a) {
    const m = pdfRowAt.get(a);
    if (m && D.feedFresh(m.fr, m)) return m.r;
    let r = (a.closest('[data-cds="Card"]') || a).parentElement?.parentElement;
    while (r && r !== document.body && getComputedStyle(r).display === 'contents') r = r.parentElement;
    r = r && r !== document.body ? r : null;
    const fr = a.closest(SEL.feedRow);
    if (fr && r && fr.contains(r)) pdfRowAt.set(a, { n: D.feedN, fr, r });
    return r;
  }
  /* WF2 09.12 (Г6, п. 5): ответ рамки, ошибка, тайм-аут — перемена только полосок в ленте. Рамка рисует файлы по одному
     (около 0,1 с на файл), и на lenta-4000 (333 PDF) каждый ответ был своим полным проходом update() — буря кадров
     загрузки (347 кадров, 34 с до тишины). Теперь ответы копятся: кадр ленты (scheduleFeed) — раз в PDF_WAKE, пока
     рамка работает, и сразу, когда очередь кончилась (последние полоски — без ожидания). Первый ответ после тишины
     дольше PDF_WAKE — тоже сразу (ревью доводки Г6а, п. 5): иначе лист у экрана ждал секунду, пока рамка рисует
     остальное; копятся только следующие за ним. */
  const PDF_WAKE = 1000;
  let pdfWakeT = 0, pdfWakeLast = -PDF_WAKE;
  function pdfWakeNow() {
    clearTimeout(pdfWakeT);
    pdfWakeT = 0;
    pdfWakeLast = performance.now();
    D.loop.scheduleFeed();
  }
  function pdfWake() {
    const ago = performance.now() - pdfWakeLast;
    if ((!pdfBusy && !pdfQueue.length) || (!pdfWakeT && ago >= PDF_WAKE)) { pdfWakeNow(); return; }
    pdfWakeT ||= setTimeout(pdfWakeNow, PDF_WAKE - ago);
  }
  function pdfFail(id) {
    pdfCache.set(id, 'error');
    pdfVer++;
    pdfWake();
  }
  function pdfPump() {
    if (pdfReady && !pdfBusy && pdfQueue.length) {
      const { id, url } = pdfQueue.shift();
      const task = pdfBusy = new AbortController();
      D.hv.hvRead(pdfFrame, `${D.hv.hvExt}/pdfthumb.html`, { darhanio: 'pdf-thumb', id, url, w: 400 }, 20000, task.signal).then((d) => {
        // После pagehide у того же файла уже может быть другой запрос.
        if (pdfBusy === task) pdfDone(d?.id === id ? d : { id, error: 'post' });
      });
    }
    pdfIdleArm();
  }
  // Очередь пуста, рамка ничего не рисует — через PDF_IDLE закрыть её; есть работа — не закрывать.
  function pdfIdleArm() {
    clearTimeout(pdfIdleT);
    pdfIdleT = pdfFrame && !pdfBusy && !pdfQueue.length ? setTimeout(pdfClose, PDF_IDLE) : 0;
  }
  function pdfClose() {
    clearTimeout(pdfIdleT);
    clearTimeout(pdfReadyT);
    clearTimeout(pdfWakeT);
    pdfIdleT = pdfReadyT = pdfWakeT = 0;
    pdfBusy?.abort();
    pdfBusy = null;
    pdfFrame?.remove();
    pdfFrame = null;
    pdfReady = false;
  }
  // Отпустить картинки листов: всех (уход со страницы) или старых сверх PDF_KEEP, кроме карточек этого прохода (keep).
  function pdfTrim(keep) {
    let n = 0;
    if (keep) for (const c of pdfCache.values()) if (c?.pages) n += 1;
    for (const [id, c] of pdfCache) {
      if (keep && n <= PDF_KEEP) break;
      if (keep && (!c?.pages || keep.has(id))) continue;
      if (c?.pages) { c.pages.forEach((p) => URL.revokeObjectURL(p.src)); n -= 1; }
      pdfCache.delete(id);
      pdfVer++;
    }
  }
  /* WF2 09.12 (Г6, п. 5): картинки листов грузим и раскодируем до вставки, вне документа, и вставляем те же узлы
     (pdfStrip). Новая <img> в ленте шлёт load — его ловят на document file-nums.js (полный кадр на каждую картинку) и
     core/ns.js (строка «тронута» — проход заново): листы 333 PDF lenta-4000 будили сотни кадров загрузки и смены чата,
     хотя размер листа и так задан (aspect-ratio кнопки). Готовая картинка вне документа load в документ не шлёт. Файл
     до конца раскодирования — «ждёт»; ушёл из кэша за это время (уборка, уход со страницы) — адреса отпускаем. */
  function pdfReady1(id, c) {
    for (const p of c.pages) { p.img = new Image(); p.img.alt = ''; p.img.draggable = false; p.img.src = p.src; }
    Promise.all(c.pages.map((p) => p.img.decode().catch(() => {}))).then(() => {
      if (pdfCache.get(id) !== 'wait') { c.pages.forEach((p) => URL.revokeObjectURL(p.src)); return; }
      pdfCache.set(id, c);
      pdfVer++;
      pdfWake();
    });
  }
  function pdfDone(d) {
    pdfBusy = null;
    const pages = !d.error && Array.isArray(d.pages) ? d.pages.filter((p) => p?.blob instanceof Blob && p.w > 0 && p.h > 0) : [];
    if (pages.length) pdfReady1(d.id, { n: Math.max(Number(d.n) || 0, pages.length), pages: pages.map((p) => ({ src: URL.createObjectURL(p.blob), w: p.w, h: p.h })) });
    else pdfFail(d.id);
    // Будит кадр тот, кто меняет кэш: pdfReady1 (после раскодирования) или pdfFail — здесь кадр был бы пустым.
    pdfPump();
  }
  function pdfAsk(id, url) {
    pdfCache.set(id, 'wait');
    pdfQueue.push({ id, url });
    if (!pdfFrame) {
      let src = '';
      try { src = chrome.runtime.getURL('pdfthumb.html'); } catch {}
      if (!src || !D.hv.hvExt) { pdfQueue.length = 0; return pdfFail(id); } // скрипт осиротел (расширение перезагружено)
      pdfFrame = document.createElement('iframe');
      pdfFrame.className = 'eo-pdf-frame';
      pdfFrame.setAttribute('aria-hidden', 'true');
      pdfFrame.tabIndex = -1;
      pdfFrame.src = src;
      document.body.append(pdfFrame);
      // Рамка не ответила «готова» — все, кто ждёт, без листов.
      pdfReadyT = setTimeout(() => { if (!pdfReady) { for (const q of pdfQueue.splice(0)) pdfCache.set(q.id, 'error'); pdfVer++; pdfIdleArm(); pdfWake(); } }, 20000);
    }
    pdfPump();
  }
  addEventListener('message', (e) => {
    const d = e.data;
    if (!e.isTrusted || !pdfFrame || !D.hv.hvExt || e.origin !== D.hv.hvExt || e.source !== pdfFrame.contentWindow) return;
    if (d?.darhanio === 'pdf-thumb-ready') { pdfReady = true; pdfPump(); }
  }, { signal });
  /* idle — файл у рамки ещё не просили (ряд не подъезжал к экрану, pdfNearOf): вид тот же, что «ждёт», но мигание на
     паузе и без aria-busy — ревью доводки Г6а, п. 2: полоски вне экрана стоят «не просили» бессрочно, и сотни бесконечных
     анимаций держали бы отрисовку в покое; снимок стенда ждёт только data-state="wait" (lib/snimok.js settle) — иначе
     каждый снимок ждал 30 с «ждущих» вне экрана (zony3: сценарии дольше 180 с). */
  function pdfStrip(id, c, name, idle) {
    const s = document.createElement('div');
    s.className = 'eo-pdf';
    s.dataset.eoPdf = id;
    if (c === 'wait') {
      s.dataset.state = idle ? 'idle' : 'wait';
      if (!idle) s.setAttribute('aria-busy', 'true');
      const w = document.createElement('div');
      w.className = 'eo-pdf-wait';
      if (idle) w.style.animationPlayState = 'paused';
      s.append(w);
      return s;
    }
    s.dataset.state = 'ok';
    c.pages.forEach((p, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eo-pdf-page';
      b.dataset.page = String(i + 1);
      b.title = name;
      b.setAttribute('aria-label', D.t(`Лист ${i + 1} из ${c.n} — открыть`, `Page ${i + 1} of ${c.n} — open`));
      b.style.aspectRatio = `${p.w} / ${p.h}`;
      /* Готовый узел из pdfReady1 — в полоску, а в кэш — его копия вне документа (грузится там же, load в документ не
         шлёт). Вставленный узел кэш не держит (ревью доводки Г6а, корректность п. 1): через родителей он держал бы
         всю снятую ленту после смены чата, пока файл в кэше (PDF_KEEP). Тот же файл дважды на странице — вторая полоска
         берёт копию. */
      let img = p.img;
      if (img) p.img = img.cloneNode();
      else {
        img = document.createElement('img');
        img.src = p.src;
        img.alt = '';
        img.draggable = false;
      }
      b.append(img);
      if (i === 3 && c.n > 4) {
        // «+N» накрывает четвёртый лист — открывает первый из скрытых.
        b.dataset.page = '5';
        b.setAttribute('aria-label', D.t(`Ещё ${c.n - 4} — открыть с листа 5 из ${c.n}`, `${c.n - 4} more — open from page 5 of ${c.n}`));
        const m = document.createElement('span');
        m.className = 'eo-pdf-more';
        m.textContent = `+${c.n - 4}`;
        m.style.setProperty('--eo-pdf-chars', String(m.textContent.length));
        b.append(m);
      }
      s.append(b);
    });
    return s;
  }
  /* WF1 09.12 (Г3, 3.4): пропуск прохода, если не менялось ничего, от чего он зависит: строки ленты (тот же массив
     D.feedRows() и тот же D.feedN — ни одна строка не менялась, наши метки data-eo-* в них тоже; догрузка картинки метит
     строку), pdfCache (pdfVer — ответ рамки, ошибка, уборка) и ссылки a[download] колонки чата вне строк (память
     D.qsAll(SEL.feedDlA) — тот же массив, пока такие узлы не приходили и не уходили). Было 0,20 мс на кадр (lenta-1000) на
     обход всех ссылок страницы. Картинки-файлы (раздел 56б, imgfRows) — и при пропуске, по рядам прошлого прохода: их
     загрузка идёт своей памятью (feat/imgf.js), готовая картинка должна встать без перемены ленты. */
  let pdfLast = { rows: null, n: -1, ver: -1, out: null, imgs: null };
  /* Ссылки прохода — по строкам (ревью WF1, 3.4: «внутри — только тронутые строки»): при потоке ответа D.feedN растёт
     каждый кадр, пропуска нет, и обход всех ссылок документа стоил бы столько же, сколько до правки. Строка не менялась
     (D.feedFresh: перемена узлов, текста и не наших атрибутов в ней — в том числе свои полоски .eo-pdf) — её ссылки из
     памяти. Колонка чата (HV_SCOPE) — по родителю строки, один closest на родителя за проход: строки ленты в боковой панели
     в проход не входят, как и раньше. Ссылки колонки вне строк — из памяти D.qsAll(SEL.feedDlA) (в ней и устаревшие
     ссылки строк: перемены внутри строк память не сбрасывают — их отсекает closest(SEL.feedRow); matches — смену class у
     предка память не видит). Порядок: сперва строки, потом ссылки вне строк — очередь pdfAsk при таких ссылках выше ленты
     может идти в другом порядке, чем раньше. */
  const pdfRowMemo = new WeakMap(); // строка ленты → { n, as — её ссылки a[download][href] }
  /* WF2 09.12 (Г6, п. 5): листы просим у рамки, только когда ряд карточки рядом с экраном — в пределах экрана выше и ниже
     (IntersectionObserver на прокрутке ленты). Раньше просили все PDF чата разом: на lenta-4000 333 файла рисовались
     больше 30 с подряд после загрузки и после каждой смены чата (готовых держим PDF_KEEP), и ответы будили проход update()
     весь этот срок — буря кадров. Полоска «ждёт» стоит у всех сразу, как раньше (высота ленты та же); листы — когда ряд
     подъезжает к экрану. Ряд вне прокрутки ленты — как раньше, сразу. */
  const pdfNear = new WeakSet(); // ряды, что подъезжали к экрану
  /* pdfIoRows — ряды под наблюдением; pdfSheets снимает с наблюдения ряды, которых в его проходе нет среди «не
     просили» (ушли из ленты, смена чата с тем же скроллером, файл попросили по другой ссылке) — ревью доводки Г6а,
     п. 6: иначе наблюдатель держал отсоединённые ряды прошлых чатов и считал их пересечения на каждой прокрутке. */
  let pdfIo = null, pdfIoRoot = null, pdfIoRows = new Set();
  function pdfNearOf(row) {
    const sc = row.closest(D.sync.SYNC_SCROLLER);
    if (!sc) return true;
    if (sc !== pdfIoRoot) {
      pdfIo?.disconnect();
      pdfIoRoot = sc;
      pdfIoRows = new Set();
      pdfIo = new IntersectionObserver((es) => {
        let ch = false;
        for (const e of es) if (e.isIntersecting) { pdfNear.add(e.target); pdfIo.unobserve(e.target); pdfIoRows.delete(e.target); ch = true; }
        if (ch) { pdfVer++; D.loop.scheduleFeed(); } // вход пропуска pdfSheets — иначе проход не увидел бы подъезд ряда
      }, { root: sc, rootMargin: '100% 0px' });
    }
    if (!pdfNear.has(row) && !pdfIoRows.has(row)) { pdfIoRows.add(row); pdfIo.observe(row); }
    return pdfNear.has(row);
  }
  signal.addEventListener('abort', () => pdfIo?.disconnect());
  function pdfLinks(rows, out) {
    const list = [], scope = new Map(); // родитель строки → в колонке чата ли
    for (const row of rows) {
      const par = row.parentElement;
      let inS = scope.get(par);
      if (inS === undefined) scope.set(par, (inS = !!par?.closest(D.hv.HV_SCOPE)));
      if (!inS) continue;
      let e = pdfRowMemo.get(row);
      if (!D.feedFresh(row, e)) pdfRowMemo.set(row, (e = { n: D.feedN, as: [...row.querySelectorAll('a[download][href]')], st: new Map(), ids: new Map() })); // st, ids — pdfSheets
      for (const a of e.as) list.push({ a, e });
    }
    for (const a of out) if (a.isConnected && !a.closest(SEL.feedRow) && a.matches(SEL.feedDlA)) list.push({ a, e: null });
    return list;
  }
  function pdfSheets() {
    const rows = D.feedRows(), out = D.qsAll(SEL.feedDlA);
    if (rows === pdfLast.rows && D.feedN === pdfLast.n && pdfVer === pdfLast.ver && out === pdfLast.out) { D.imgf.imgfRows(pdfLast.imgs); return; }
    /* WF2 09.12 (Г6, п. 3): сперва все чтения (ряды ссылок, pdfRowOf и imgfSeen), потом запросы листов (рамка — запись в
       документ), потом все записи полосок: чтение стиля после вставки полоски больше не пересчитывает стили на каждую
       ссылку. Строка ленты, что не менялась, и полоска того же вида у ссылки уже стоит (e.st: ссылка → вид, записанный в
       этой записи о строке) — ссылку не проходим: запись о строке живёт до её перемены, а своя вставка полоски строку меняет —
       один повторный проход без записей, дальше пропуск. */
    const seen = new Set(), imgs = new Map(), jobs = [], asks = [], far = new Set(); // imgs: ряд → картинки-файлы (раздел 56б); far — ряды «не просили»
    for (const { a, e } of pdfLinks(rows, out)) {
      // Имя и id ссылки нетронутой строки — из записи о строке (e.ids), не разбором заново.
      let k = e?.ids.get(a);
      if (!k) {
        const name = a.getAttribute('download') || '', img = D.imgf.IMGF_NAME.test(name);
        k = { name, img, id: !img && /\.pdf$/i.test(name) ? pdfIdOf(a) : '' };
        e?.ids.set(a, k);
      }
      const { name, id } = k;
      if (k.img) { D.imgf.imgfSeen(a, name, imgs); continue; }
      if (!id) continue;
      seen.add(id);
      const c = pdfCache.get(id), row = pdfRowOf(a);
      if (!c) { if (row && pdfNearOf(row)) asks.push({ id, href: a.href }); else if (row) far.add(row); } // не просили — только у экрана (pdfNearOf)
      else if (c.pages) { pdfCache.delete(id); pdfCache.set(id, c); } // свежий — в конец
      jobs.push({ a, id, name, e, row });
    }
    for (const { id, href } of asks) if (!pdfCache.has(id)) pdfAsk(id, href); // одна ссылка на файл дважды — один запрос
    for (const r of pdfIoRows) if (!far.has(r)) { pdfIo.unobserve(r); pdfIoRows.delete(r); }
    for (const { a, id, name, e, row } of jobs) {
      if (!row) continue;
      const c0 = pdfCache.get(id), c = c0 || 'wait', state = c === 'error' ? 'error' : c === 'wait' ? (c0 ? 'wait' : 'idle') : 'ok'; // не просили — idle
      // Пропуск — только если ряд внутри строки (память pdfRowAt): иначе чужое снятие полоски строку не тронет.
      const mem = e && pdfRowAt.get(a)?.r === row;
      if (mem && e.st.get(a) === state) continue;
      const old = row.querySelector(`:scope > .eo-pdf[data-eo-pdf="${CSS.escape(id)}"]`);
      if (mem) e.st.set(a, state);
      if (c === 'error') { old?.remove(); continue; }
      if (old?.dataset.state === state) continue;
      const s = pdfStrip(id, c, name, state === 'idle');
      if (old) old.replaceWith(s); else row.append(s);
    }
    pdfTrim(seen);
    D.imgf.imgfRows(imgs);
    // Свои перемены этого прохода (pdfAsk, уборка) уже учтены — номер после них; полоски в строках двинут D.feedN после
    // кадра — один повторный проход без записей, дальше пропуск.
    pdfLast = { rows, n: D.feedN, ver: pdfVer, out, imgs };
  }
  D.pdf = {
    pdfQueue, pdfIdOf, pdfCardOf, pdfRowOf, pdfClose, pdfTrim, pdfSheets,
  };
})();
