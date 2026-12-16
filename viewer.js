// viewer.js — страница просмотра HTML, .md, PDF и сайтов рядом с чатом: файл во вложенной рамке, правка, масштаб.
// Подробно: страница просмотра HTML (content.js, раздел 42). Открывается рамкой в панели рядом с чатом или
// отдельной вкладкой. Сама показывает файл во вложенной рамке: страница claude.ai не может открыть file:// (запрет
// Chrome и CSP claude.ai), а страница расширения — может, если у Darhanio включён доступ к файлам (у распакованного
// он включён сам). Сначала читаем файл (XMLHttpRequest: fetch файлы не читает) — нет файла или доступа, пишем
// понятную строку; есть — ставим его адрес во вложенную рамку, и картинки и стили рядом с файлом подхватываются.
// Состояние сообщаем панели: { darhanio: 'hv', id, state: 'ok' | 'error' | 'esc', code }.
// Опоры: — (D.* нет: страница расширения); hvframe.js и copy.js во вложенной рамке — сообщениями 'hv-…'; фон —
//   'darhanio:read-check' (nonce команды file и get).
// Зовут: feat/html.js, feat/html-2.js, feat/html-panel.js, feat/html-menu.js — рамкой viewer.html (?u= файл, ?h=1 копия
//   из чата, ?p=1 превью, ?lang=) и командами { darhanio: 'hv-cmd', cmd: zoom | edit | cols | print | doc | file |
//   get … }; bg/tabs.js и bg/monitor.js — вкладкой viewer.html.
// Отдаёт: панели (только в рамке) — { darhanio: 'hv', id, state, code, text }: ok, error, wait, blocked, esc, down,
//   zoomkey, bg, dirty, save; в порт команд file и get — файл или текст правки.
// Почему так:
//   - страница claude.ai не может открыть file:// (запрет Chrome и CSP claude.ai), страница расширения — может, если
//     у Darhanio включён доступ к файлам; файл читаем XMLHttpRequest (fetch файлы не читает).
//   - копия из чата — песочница copy.html (встроенные скрипты идут); .md — своей разметкой (0.6.91,
//     ); простой текст — как есть; PDF — копия с claude.ai.
//   - превью в ленте и у плиток (?p=1) — файл в песочнице: alert и confirm не всплывают.
// Камни:
//   - копия — только адрес файла из чата (COPY, /api/…/files/<id>/contents): запрос идёт с куками claude.ai.
//   - команды file и get — только с nonce, который подтвердил фон: родитель — общее окно с сайтом.
//   - сайт в рамке: 'ok' — только по привету 'hv-hi' от hvframe.js; нет привета — сайт не дал показать себя,
//     панель откроет вкладкой.
//   - полосы прокрутки в правке (srcdoc) — свои: hvframe.js туда не попадает.
// Проверка: юниты html-plavayushchee, bezopasnost, fon, oshibki, lokali; tools/test/zones/html/ (r3-okno, sboku).
(() => {
  const qs = new URLSearchParams(location.search);
  // Язык — как у вкладки claude.ai (?lang= от feat/html-*.js), нет его — язык браузера.
  const ru = /^ru(?:[-_]|$)/i.test(qs.get('lang') || navigator.language);
  const t = (r, en) => (ru ? r : en);
  const htmlCopy = qs.get('h') === '1';
  const url = htmlCopy ? '' : qs.get('u') || '';
  const id = qs.get('id') || '';
  const name = qs.get('n') || decodeURIComponent(url.split(/[?#]/)[0].split('/').pop() || '') || 'Darhanio';
  /* PDF из чата: c — копия файла на claude.ai (адрес родной иконки «Download»), pg — лист
     (не p: p=1 — превью в песочнице, ниже; лист 1 открывался песочницей, а PDF в песочнице Chrome не показывает). Файла нет на этом Маке
     (облачная сессия, Remote Control с другого Мака) или нет доступа к файлам — показываем копию: берём её сами (с куками
     claude.ai) и ставим в рамку из blob: — прямо адрес копии Chrome скачал бы (content-disposition: attachment).
     Копию принимаем только этого вида: иначе страницу расширения можно заставить ходить с куками куда угодно. */
  const COPY = /^https:\/\/claude\.ai\/api\/organizations\/[\w-]+\/files\/[\w-]+\/contents(?=[?#]|$)/;
  const copy = COPY.test(qs.get('c') || '') ? qs.get('c') : '';
  const page = Math.max(0, parseInt(qs.get('pg') || '', 10) || 0);
  const inPanel = window.top !== window;
  const PAGE = 'https://claude.ai';
  const frame = document.getElementById('f');
  if (!ru) {
    document.documentElement.lang = 'en';
    frame.title = 'File';
    const note = document.getElementById('note');
    if (note) { note.title = 'Dismiss'; note.textContent = 'Copy of the chat file: it isn’t on this Mac'; }
  }
  const msg = document.getElementById('msg');
  /* Превью в ленте и у плиток (content.js hvLive): p=1 — файл в песочнице: alert/confirm не всплывают,
     окна не открываются, верхняя вкладка не уходит. В просмотре и плавающем окне песочницы нет — файл работает как есть.
     allow-same-origin песочницу здесь не снимает: файл (file://) чужого начала с этой страницей (chrome-extension://),
     его frameElement — null, до атрибута sandbox своей рамки ему не дотянуться. */
  const preview = qs.get('p') === '1';
  if (preview) { frame.sandbox = 'allow-scripts allow-same-origin'; frame.tabIndex = -1; }
  document.title = name;
  const tell = (state, code, text) => { if (inPanel) parent.postMessage({ darhanio: 'hv', id, state, code, text }, PAGE); };
  const TEXT = {
    get noaccess() { return t('Нет доступа к файлам.\nchrome://extensions → Darhanio → «Сведения» → включить «Разрешить доступ к URL файлов».', 'No file access.\nchrome://extensions → Darhanio → “Details” → turn on “Allow access to file URLs”.'); },
    get missing() { return t(`Файл не открылся: его нет на этом компьютере.\n${url.replace(/^file:\/\//, '')}\nЕсли сессия в облаке — файл лежит там, а не на Маке.`, `File didn’t open: it isn’t on this computer.\n${url.replace(/^file:\/\//, '')}\nIf the session is in the cloud, the file is there, not on your Mac.`); },
    get bad() { return t('Не понимаю адрес файла.', 'Can’t read the file address.'); },
    get nocopy() { return t('Не вышло взять копию файла из чата. Обновите claude.ai и откройте снова.', 'Couldn’t get a copy of the file from the chat. Reload claude.ai and open it again.'); },
    get broken() { return t('Файл открылся пустым: он сломан — в <head> не закрыт тег <script>, и весь текст страницы попал в скрипт.\nОтдельной вкладкой Chrome он тоже белый: поправить надо сам файл или то, что его собирает.', 'File opened blank: it’s broken — a <script> tag in <head> isn’t closed, so the whole page went into the script.\nIt’s blank in a separate Chrome tab too: fix the file itself or whatever builds it.'); },
    get empty() { return t('Файл открылся пустым: на странице нет ни текста, ни картинок.', 'File opened blank: the page has no text or images.'); },
    // r23-ssylki: сайт ответил ошибкой и пустой страницей (hvframe.js); тот же текст у панели — HV_ERR.http (feat/html.js)
    get http() { return t(`Страница не открылась: сайт ответил ошибкой ${status}${status === 404 ? ' — такой страницы нет.\nСсылка устарела или в ней опечатка.' : '.'}`, `Page didn’t open: the site answered with error ${status}${status === 404 ? ' — no such page.\nThe link is outdated or has a typo.' : '.'}`); },
  };
  let status = 0;
  const fail = (code) => {
    document.body.classList.add('err');
    msg.textContent = TEXT[code] || TEXT.bad;
    tell('error', code, code === 'http' ? String(status) : undefined);
  };
  // ⌘+ / ⌘− / ⌘0 — масштаб файла, а не вкладки (как hvframe.js в листе); считает панель (content.js, uiZoomAsk).
  const zoomKey = (e) => {
    const z = (e.metaKey || e.ctrlKey) && !e.altKey && ({ Equal: 1, NumpadAdd: 1, Minus: -1, NumpadSubtract: -1, Digit0: 'reset', Numpad0: 'reset' })[e.code];
    if (!z || !inPanel) return false;
    e.preventDefault();
    tell('zoomkey', z);
    return true;
  };
  // Shift+↓ — ленту чата на дно (как Shift+↓ на странице): фокус здесь, в файле ('hv-down') или в правке.
  const downKey = (e) => {
    if (e.key !== 'ArrowDown' || !e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || !e.isTrusted) return false;
    e.preventDefault();
    if (!e.repeat) tell('down');
    return true;
  };
  // Двойная «/» («.» в русской) за 300 мс вне полей — тоже 'down' (как hvframe.js). Любая другая клавиша, Esc и
  // Shift+↓ тоже, пару сбрасывает. В правке клавиши идут в документ рамки (editKeys, designMode) — там двойной «/» нет.
  let slashT = -1;
  const SLASH_FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'; // поля, где печатают (как D.SEL.field)
  const slashKey = (e) => {
    // Мёртвая клавиша и набор IME (key 'Dead', 'Process') — не знак, пару сбрасывают; поле в Shadow DOM — по composedPath.
    const ok = e.code === 'Slash' && e.key.length === 1 && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && !e.isComposing && !e.repeat && e.isTrusted
      && document.designMode !== 'on' && !e.composedPath()[0]?.closest?.(SLASH_FIELD);
    const t = slashT;
    slashT = ok && (t < 0 || e.timeStamp - t > 300) ? e.timeStamp : -1;
    if (!ok || t < 0 || e.timeStamp - t > 300) return false;
    e.preventDefault();
    tell('down');
    return true;
  };
  addEventListener('keydown', (e) => { const two = slashKey(e); if (e.key === 'Escape') tell('esc'); else if (!two && !downKey(e)) zoomKey(e); });
  /* Сайт в рамке: hvframe.js в нём шлёт 'hv-hi' на document_start — по нему и 'ok' (до привета панель держит
     «Загрузка» поверх рамки). Загрузилась без привета — Chrome показал свою серую страницу «отказано в подключении»
     (X-Frame-Options, CSP): говорим панели 'blocked', она откроет вкладкой. Файл и .md — 'ok' по load, как было. */
  const web = /^https?:/i.test(url);
  let hi = false;
  frame.addEventListener('load', () => { if (frame.src && !web) tell('ok'); });
  addEventListener('message', (e) => {
    if (!e.source || e.source !== frame.contentWindow || htmlCopy || editing) return;
    if (e.data?.darhanio === 'hv-hi') {
      hi = true;
      tell('ok');
      // превью — hvframe.js прячет окна файла поверх страницы (его затемнение, страничный просмотр).
      if (preview) e.source.postMessage({ darhanio: 'hv-pv' }, '*');
    }
    if (e.data?.darhanio === 'hv-esc') tell('esc'); // Esc в самом файле (hvframe.js)
    // фон файла (hvframe.js) — под рамкой здесь и у окна: при растягивании открывшаяся полоса его цвета, не белая.
    if (e.data?.darhanio === 'hv-bg' && !editing) {
      const bg = typeof e.data.bg === 'string' && CSS.supports('background-color', e.data.bg) ? e.data.bg : '';
      for (const x of [document.documentElement, document.body]) x.style.background = bg;
      tell('bg', bg);
    }
    if (e.data?.darhanio === 'hv-down') tell('down'); // Shift+↓ в самом файле (hvframe.js)
    // Файл открылся белым (hvframe.js): вместо белого окна — причина; правка файла (srcdoc) — не наш случай.
    if (e.data?.darhanio === 'hv-blank' && !editing) { status = Number(e.data.status) || 0; fail(status ? 'http' : e.data.broken ? 'broken' : 'empty'); }
    if (e.data?.darhanio === 'hv-key' && [1, -1, 'reset'].includes(e.data.z)) tell('zoomkey', e.data.z);
    // Колонки: сколько влезает в рамку и сколько показано — панели, для меню «Колонки».
    if (e.data?.darhanio === 'hv-fit' && inPanel) parent.postMessage({ darhanio: 'hv', id, state: 'fit', fit: Number(e.data.fit) || 1, cols: Number(e.data.cols) || 1 }, PAGE);
  });
  // 1,5 с после load (задание): медленный сайт успевает прислать привет, ложного «открыл вкладкой» нет.
  if (web) frame.addEventListener('load', () => setTimeout(() => { if (!hi && frame.src && !frame.src.startsWith('about:')) tell('blocked'); }, 1500), { once: true });
  /* Масштаб HTML (content.js, uiZoomAsk): команда {cmd:'zoom', z}. .md — наш, ставим CSS zoom сами.
     Файл, сайт, копия и правка — масштабом самой рамки: рамка шириной и высотой 100 % / z, transform: scale(z) от левого верха. Прежний CSS zoom на
     <html> файла ломал всё, что считает от окна: vw/vh и innerWidth оставались в px без масштаба — окно сайта «left: 50vw»
     или по innerWidth / 2 при 33 % вставало на 1/6 ширины. Под масштабом рамки окно файла — честные W / z px, как у
     масштаба Chrome: середина — середина. Файлу (hvframe.js) — только z для толщины полосы прокрутки ('hv-zoom', outer). */
  let zoom = 1;
  // PDF показывает просмотрщик Chrome: в него не войти — масштаб ему параметром адреса #zoom=. Смену одного #…
  // просмотрщик не замечает (тот же документ) — перезагружаем через about:blank.
  const isPdf = /\.pdf$/i.test(url.split(/[?#]/)[0]) || (!url && !!copy && /\.pdf$/i.test(name));
  /* Копия файла из чата (?h=1): файла нет на Маке, а родного открытия у карточки нет — панель шлёт текст копии
     командой 'doc' (во вкладке — читаем сами по ?d=, адрес копии на claude.ai). Показывает её copy.html — песочница
     со своей CSP: под CSP расширения скрипты страницы молчали бы. */
  const copyShow = (text) => {
    srcText = String(text ?? '');
    // копия .md — нашей разметкой, как .md с Мака (showMd), без рамки copy.html.
    if (/\.(?:md|markdown)$/i.test(name)) return showMd(srcText);
    document.body.classList.add('copy');
    let sent = false;
    addEventListener('message', (e) => {
      if (!e.source || e.source !== frame.contentWindow || e.origin !== 'null') return;
      // У песочницы непрозрачное начало. После перехода внутри рамки повторно текст не выдаём.
      if (e.data?.darhanio === 'hv-copy-ready' && !sent) {
        sent = true;
        e.source.postMessage({ darhanio: 'hv-copy', text: srcText, z: 1 }, '*');
      }
      else if (e.data?.darhanio === 'hv-copy-ok') tell('ok');
      else if (e.data?.darhanio === 'hv-esc') tell('esc');
      else if (e.data?.darhanio === 'hv-down') tell('down');
    });
    // копия простого текста (.txt, .log, .csv, .json) — текстом как есть (?t=1), не разметкой HTML.
    frame.src = /\.html?$/i.test(name) ? 'copy.html' : 'copy.html?t=1';
  };
  let pdfNext = null;
  // Что показано в рамке: сам файл (url) или копия с claude.ai (blob:). Масштаб и лист — от него, якорь один: #page=N&zoom=Z.
  let shown = url;
  let copyBlob = null;
  const pdfHash = () => {
    const h = [page ? `page=${page}` : '', zoom !== 1 ? `zoom=${Math.round(zoom * 100)}` : ''].filter(Boolean).join('&');
    return h ? `#${h}` : '';
  };
  const zoomApply = () => {
    if (isPdf) { const u = shown + pdfHash(); if (!frame.src || frame.src === u || pdfNext === u) return;
      pdfNext = u; frame.src = 'about:blank';
      frame.addEventListener('load', () => { if (pdfNext) { frame.src = pdfNext; pdfNext = null; } }, { once: true });
      return;
    }
    const v = zoom === 1 ? '' : String(zoom);
    const md = document.querySelector('.md');
    if (md) { md.style.zoom = v; return; }
    const k = zoom === 1 ? '' : `${100 / zoom}%`;
    Object.assign(frame.style, { width: k, height: k, transform: v && `scale(${v})`, transformOrigin: v && '0 0' });
    // Рамка шире окна (100 % / z) — scale раскладку не сжимает: без этого у страницы просмотра свои полосы прокрутки.
    document.documentElement.style.overflow = v ? 'hidden' : '';
    if (!editing) try { frame.contentWindow?.postMessage({ darhanio: 'hv-zoom', z: 1, outer: zoom }, '*'); } catch {}
  };
  /* Ссылки .md на сайты — новой вкладкой, не внутри просмотра; у HTML-файла это делает hvframe.js. */
  addEventListener('click', (e) => {
    const a = e.button === 0 && e.target.closest?.('a[href]');
    if (!a || !/^https?:$/.test(a.protocol)) return;
    e.preventDefault();
    window.open(a.href, '_blank', 'noopener');
  }, true);
  const show = () => { frame.src = isPdf ? url + pdfHash() : url; };
  // Копия PDF с claude.ai (см. выше); не взялась или это не PDF — прежняя строка ошибки.
  const showCopy = async (code) => {
    if (!isPdf || !copy) return fail(code);
    try {
      const r = await fetch(copy, { credentials: 'include', signal: AbortSignal.timeout(30e3) });
      if (!r.ok) throw new Error(String(r.status));
      copyBlob = new Blob([await r.arrayBuffer()], { type: 'application/pdf' });
      shown = URL.createObjectURL(copyBlob);
      frame.src = shown + pdfHash();
    } catch { fail(code); }
  };
  /* Правка (0.6.98): по команде панели {darhanio:'hv-cmd', cmd:'edit'} — тот же текст файла рамкой srcdoc с
     <base> на папку файла (картинки и стили подхватываются, скрипты файла не идут — CSP расширения) и designMode.
     Первая правка — «dirty», ⌘S — «save», Esc — «esc»; «get» — текст обратно (без нашего <base>), «view» — снова файл. */
  let srcText = null;
  let editing = false;
  const BASE = 'data-darhanio-base';
  // Полосы прокрутки в правке — как в просмотре (hvframe.js в srcdoc не попадает); serialize() их вырежет вместе с <base>.
  const SB = '*, *::before, *::after { scrollbar-color: auto !important; }'
    + ' ::-webkit-scrollbar { width: 8px; height: 8px; background: transparent !important; }'
    + ' ::-webkit-scrollbar-track, ::-webkit-scrollbar-corner { background: transparent !important; }'
    + ' ::-webkit-scrollbar-thumb { background: rgba(128, 128, 128, 0.45) padding-box !important; border: 2px solid transparent !important; border-radius: 8px !important; }'
    + ' ::-webkit-scrollbar-thumb:hover, ::-webkit-scrollbar-thumb:active { background-color: rgba(128, 128, 128, 0.7) !important; }'
    + ' ::-webkit-scrollbar-button { display: none !important; }'
    + ' [style*="scrollbar-width:thin" i], [style*="scrollbar-width: thin" i] { scrollbar-width: auto !important; }';
  // thin → auto в правилах листа правки — как hvframe.js в просмотре (там — почему). Правка через CSSOM в текст <style>
  // не попадает: serialize() сохранит лист как был. Чужой .css (cssRules бросает) — пропускаем: метить элементы нельзя,
  // метка ушла бы в сохранённый файл.
  const unthin = (rules) => { for (const r of rules) { if (r.style?.scrollbarWidth === 'thin') r.style.scrollbarWidth = 'auto'; if (r.cssRules?.length) unthin(r.cssRules); } };
  const withBase = (t) => {
    const b = `<base href="${url.replace(/"/g, '%22')}" ${BASE}><style ${BASE}>${SB}</style>`;
    return /<head\b[^>]*>/i.test(t) ? t.replace(/<head\b[^>]*>/i, (m) => m + b) : t.replace(/^(\s*<!doctype[^>]*>)?/i, (m) => m + b);
  };
  const serialize = () => {
    const d = frame.contentDocument;
    if (!d?.documentElement) return null;
    const root = d.documentElement.cloneNode(true);
    root.querySelectorAll(`[${BASE}]`).forEach((b) => b.remove());
    const t = d.doctype;
    const dt = t ? `<!DOCTYPE ${t.name}${t.publicId ? ` PUBLIC "${t.publicId}"` : ''}${t.systemId ? `${t.publicId ? '' : ' SYSTEM'} "${t.systemId}"` : ''}>\n` : '';
    return `${dt}${root.outerHTML}\n`;
  };
  const editKeys = (e) => {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.code === 'KeyS') { e.preventDefault(); tell('save'); }
    else if (e.key === 'Escape') { e.preventDefault(); tell('esc'); }
    else if (!downKey(e)) zoomKey(e);
  };
  function edit() {
    if (srcText == null || editing || htmlCopy || preview || !/\.html?$/i.test(url.split(/[?#]/)[0])) return;
    editing = true;
    frame.onload = () => {
      const d = frame.contentDocument;
      if (!d) return;
      for (const st of d.styleSheets) { try { unthin(st.cssRules); } catch {} }
      d.designMode = 'on';
      d.addEventListener('input', () => tell('dirty'), { once: true });
      d.addEventListener('keydown', editKeys);
      zoomApply();
      frame.contentWindow.focus();
    };
    frame.sandbox = 'allow-same-origin'; // доступ редактору к DOM, без исполнения скриптов из srcdoc
    frame.removeAttribute('src');
    frame.srcdoc = withBase(srcText);
  }
  function view() {
    if (!editing) return;
    editing = false;
    frame.onload = null;
    frame.removeAttribute('sandbox');
    frame.removeAttribute('srcdoc');
    frame.src = url;
    frame.blur(); // фокус — в просмотрщик: в рамке файла (file://) Esc до нас не дойдёт
  }
  addEventListener('message', async (e) => {
    const d = e.data;
    if (!inPanel || e.origin !== PAGE || e.source !== parent || d?.darhanio !== 'hv-cmd' || d.id !== id) return;
    if (d.cmd === 'edit') edit();
    else if (d.cmd === 'view') view();
    else if (d.cmd === 'zoom') { zoom = Number(d.z) || 1; zoomApply(); }
    // Колесо над превью — прокрутить, не открывая; .md и правка — наши, крутим сами, файл — через hvframe.js.
    else if (d.cmd === 'scroll') {
      const md = !!document.querySelector('.md');
      const dx = (Number(d.dx) || 0) / (md || isPdf ? 1 : zoom); // рамка под scale(z): px экрана → px файла
      const dy = (Number(d.dy) || 0) / (md || isPdf ? 1 : zoom);
      if (md) scrollBy({ left: dx, top: dy, behavior: 'instant' });
      else if (editing) frame.contentWindow?.scrollBy({ left: dx, top: dy, behavior: 'instant' });
      else try { frame.contentWindow?.postMessage({ darhanio: 'hv-scroll', dx, dy }, '*'); } catch {}
    }
    // Колонки — только у HTML-файла (не .md, не PDF, не правка, не сайт): hvframe.js.
    else if (d.cmd === 'cols') { if (!editing && !isPdf && !document.querySelector('.md')) try { frame.contentWindow?.postMessage({ darhanio: 'hv-cols', n: Number(d.n) || 1 }, '*'); } catch {} }
    else if (d.cmd === 'print') { if (document.querySelector('.md') || editing) window.print(); else try { frame.contentWindow?.postMessage({ darhanio: 'hv-print' }, '*'); } catch {} }
    else if (d.cmd === 'doc' && htmlCopy && srcText == null) copyShow(d.text);
    else if (d.cmd === 'file' || d.cmd === 'get') {
      // Родитель — общее окно с сайтом. Запрос подтверждает скрипт расширения этой вкладки, ответ — в его порт.
      const port = e.ports[0];
      if (preview || !port || typeof d.nonce !== 'string') return;
      try {
        if (await chrome.runtime.sendMessage({ type: 'darhanio:read-check', nonce: d.nonce }) !== true) return;
        if (d.cmd === 'get') return port.postMessage(editing ? serialize() : null);
        if (htmlCopy) return port.postMessage(srcText == null ? null : new Blob([srcText], { type: 'text/html' }));
        if (copyBlob || scheme !== 'file:') return port.postMessage(copyBlob);
        const x = new XMLHttpRequest();
        x.open('GET', url);
        x.responseType = 'blob';
        x.onload = () => port.postMessage(x.response);
        x.onerror = () => port.postMessage(null);
        x.send();
      } catch { port.postMessage(null); }
    }
    else if (d.cmd === 'saved' && editing) {
      srcText = serialize() ?? srcText;
      frame.contentDocument?.addEventListener('input', () => tell('dirty'), { once: true });
    }
  });
  /* .md (0.6.91): файл вне папки сессии claude.ai прочитать не может — показываем сами, разметкой: заголовки, списки,
     цитаты, код, таблицы, ссылки, картинки, <details>/<summary>. Остальной HTML из файла —
     текстом (экранируем), скриптов нет. Относительные ссылки и картинки — от папки файла (<base>). */
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const inline = (t) => {
    // Выделение и код не должны попадать внутрь атрибутов. Готовые теги подставляем последними.
    const parts = [];
    const hold = (s) => `\u0000${parts.push(s) - 1}\u0000`;
    t = t.replace(/\0/g, '\ufffd').replace(/`([^`]+)`|(!?)\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g, (m, code, img, label, href) => {
      if (code) return hold(`<code>${esc(code)}</code>`);
      // Код в подписи ссылки тоже защищаем от выделения. В alt картинки остаётся только текст.
      if (!img) label = label.replace(/`([^`]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`));
      let u;
      try { u = new URL(href, url || location.href); } catch { return label; }
      // Соседний файл допустим у местного .md. Копия из чата не получает доступ к file: и страницам расширения.
      if (!/^https?:$/.test(u.protocol) && !(u.protocol === 'file:' && !htmlCopy && !u.host)
          && !(!img && (u.protocol === 'mailto:' || href.startsWith('#')))) return label;
      return img ? hold(`<img alt="${esc(label)}" src="${esc(u.href)}">`) : hold(`<a href="${esc(u.href)}">`) + label + hold('</a>');
    });
    return esc(t)
      .replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, (m, a, b) => `<strong>${a || b}</strong>`)
      .replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
      .replace(/~~([^~]+)~~/g, '<del>$1</del>')
      .replace(/\u0000(\d+)\u0000/g, (m, i) => parts[i]);
  };
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  function md(src) {
    const L = src.replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let i = 0;
    const para = [];
    const flush = () => { if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`); para.length = 0; };
    while (i < L.length) {
      const l = L[i];
      let m;
      if ((m = /^\s*(```|~~~)(.*)$/.exec(l))) {
        flush();
        const body = [];
        for (i += 1; i < L.length && !L[i].trim().startsWith(m[1]); i += 1) body.push(L[i]);
        out.push(`<pre><code>${esc(body.join('\n'))}</code></pre>`);
        i += 1;
      } else if (!l.trim()) { flush(); i += 1; }
      else if ((m = /^(#{1,6})\s+(.*?)\s*#*$/.exec(l))) { flush(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); i += 1; }
      else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { flush(); out.push('<hr>'); i += 1; }
      else if (/^\s*<\/?(details|summary)\b[^>]*>/i.test(l)) {
        flush();
        out.push(l.trim().replace(/<(\/?)(details|summary)\b[^>]*>|([^<]+|<)/gi, (x, c, t, txt) => (t ? `<${c}${t.toLowerCase()}>` : inline(txt))));
        i += 1;
      } else if (/^\s*>/.test(l)) {
        flush();
        const body = [];
        for (; i < L.length && /^\s*>/.test(L[i]); i += 1) body.push(L[i].replace(/^\s*>\s?/, ''));
        out.push(`<blockquote>${md(body.join('\n'))}</blockquote>`);
      } else if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|?\s*:?-{3,}/.test(L[i + 1] || '')) {
        flush();
        const head = cells(l);
        i += 2;
        const rows = [];
        for (; i < L.length && /^\s*\|.*\|\s*$/.test(L[i]); i += 1) rows.push(cells(L[i]));
        out.push(`<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${
          rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      } else if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
        flush();
        const body = [];
        for (; i < L.length && (/^\s*([-*+]|\d+[.)])\s+/.test(L[i]) || (/^\s{2,}\S/.test(L[i]))); i += 1) body.push(L[i]);
        out.push(list(body));
      } else { para.push(l.trim()); i += 1; }
    }
    flush();
    return out.join('\n');
  }
  // Список с вложенными (по отступу): пункт — строка с маркером, строки с бо́льшим отступом — его вложенный список.
  function list(lines) {
    const ind = (l) => /^\s*/.exec(l)[0].length;
    const base = ind(lines[0]);
    const ordered = /^\s*\d+[.)]/.test(lines[0]);
    const items = [];
    for (const l of lines) {
      if (ind(l) <= base && /^\s*([-*+]|\d+[.)])\s+/.test(l)) items.push({ text: l.replace(/^\s*([-*+]|\d+[.)])\s+/, ''), sub: [] });
      else if (items.length) items[items.length - 1].sub.push(l);
    }
    const li = items.map((it) => {
      const sub = it.sub.filter((x) => /^\s*([-*+]|\d+[.)])\s+/.test(x)).length ? list(it.sub) : it.sub.length ? ` ${inline(it.sub.map((x) => x.trim()).join(' '))}` : '';
      const box = /^\[([ xX])\]\s+/.exec(it.text);
      const t = box ? `<input type="checkbox" disabled${box[1] !== ' ' ? ' checked' : ''}> ${inline(it.text.slice(box[0].length))}` : inline(it.text);
      return `<li>${t}${sub}</li>`;
    }).join('');
    return ordered ? `<ol>${li}</ol>` : `<ul>${li}</ul>`;
  }
  function showMd(text) {
    const base = document.createElement('base');
    base.href = url;
    document.head.append(base);
    frame.remove();
    const doc = document.createElement('article');
    doc.className = 'md';
    doc.innerHTML = md(text);
    document.body.append(doc);
    document.body.classList.add('md-on');
    tell('ok');
  }
  document.getElementById('note')?.addEventListener('click', (e) => e.currentTarget.remove());
  if (htmlCopy && inPanel) return tell('wait');
  if (htmlCopy) {
    const dl = qs.get('d') || '';
    // Только адрес файла из чата (/api/…/files/<id>/contents): запрос идёт с куками claude.ai.
    if (!COPY.test(dl)) return fail('bad');
    fetch(dl, { credentials: 'include', signal: AbortSignal.timeout(30e3) }).then((r) => (r.ok ? r.text() : Promise.reject())).then(copyShow, () => fail('nocopy'));
    return;
  }
  let scheme = '';
  try { scheme = new URL(url).protocol; } catch {}
  if (scheme === 'http:' || scheme === 'https:') return show();
  if (scheme !== 'file:') return showCopy(url ? 'bad' : 'nocopy'); // адреса нет — была только копия из чата, и она не взялась
  const isMd = /\.(?:md|markdown)$/i.test(url.split(/[?#]/)[0]);
  const read = () => {
    const x = new XMLHttpRequest();
    x.open('GET', url);
    x.onload = () => {
      if (x.status !== 0 && x.status !== 200) return showCopy('missing');
      srcText = x.responseText;
      // «Новая вкладка»: файл есть — сама вкладка уходит на него, как открыл бы Chrome; нет — остаётся строка выше.
      if (qs.get('go') === '1' && !isMd && !inPanel) return location.replace(isPdf ? url + pdfHash() : url);
      return isMd ? showMd(x.responseText) : show();
    };
    x.onerror = () => showCopy('missing');
    try { x.send(); } catch { showCopy('missing'); }
  };
  try { chrome.extension.isAllowedFileSchemeAccess((ok) => (ok ? read() : showCopy('noaccess'))); } catch { read(); }
})();
