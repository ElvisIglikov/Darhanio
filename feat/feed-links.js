// feat/feed-links.js — превью ссылок в ленте: карточки сайтов под ответом Claude и под сообщением человека (выключены, LK_ON).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/70-feed.css.
// Опоры: D.SEL, D.feedFresh, D.feedN, D.feedRows, D.onStart, D.signal, D.step, D.t,
//   feat/html.js (D.hv.hvIcon, D.hv.HV_ICONS).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// Пишет в чужое: D.hv.HV_ICONS.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   -: как в мессенджерах — под сообщением карточка сайта: картинка сверху, значок и домен, заголовок,
//     описание в две строки. Сведения достаёт фон (bg/sys.js, darhanio:link-meta): со страницы claude.ai чужой сайт
//     не прочитать. Новых разрешений нет: в магазинной сборке фон сайт не читает — карточка с доменом и текстом ссылки.
//   - грузим само, только видимые карточки, по LK_PAR за раз — выбор с ценой: сайт видит
//     заход, счётчики коротких ссылок растут. Ссылки входа, с ключами, отписки и удаления (lkRisky) и адреса
//     локальной сети (lkLocal) не грузим вовсе — карточка с доменом и причиной.
//   - карточка — сама ссылка (a.eo-lk-a, её ::after на всю карточку): щелчок, правая кнопка, Enter и ⌘-щелчок — те же,
//     что у ссылки в тексте (feat/html-menu.js → hvFind: сайт вкладкой, рядом с чатом — из меню). Имя для панели — заголовок.
//   - размер карточки после ответа сайта не меняется (место под картинку есть сразу) — лента не прыгает; карточка без
//     загрузки — без места под картинку с самого начала.
//   - ответ, пока Claude его печатает, не трогаем — карточки, когда текст готов (как превью HTML, feat/html-2.js).
//   - не больше LK_MAX карточек на сообщение; адрес повторился — одна карточка; ссылки на claude.ai и файлы — нет.
//   -:
//     номер «» в тексте claude.ai сам делает ссылкой на GitHub репозитория сессии (адреса в тексте ответа нет) —
//     такая ссылка (текст — только номер, LK_REF) карточкой не становится. Сайт ответил 404/410 или пусто (ни заголовка,
//     ни описания, ни картинки) — карточку прячем (hidden), все спрятаны — прячется и ряд (css/70-feed.css).
//   - 16.12 (про карточки под ответом главного чата: «А вот зачем … эти HTML-ки вообще? Вот здесь вот они …
//     меня только сбивают, они такими важными кажутся… Выключи их вывод вот этих вот первого, второго, третьего… это не
//     надо делать… Убирай это.»): карточки выключены — LK_ON = false; шаг цикла стоит пустым, слежки за href нет, код
//     оставлен. Настройки у карточек не было. Превью HTML-файлов (feat/html-2.js) — своё, его это не касается.
// Камни:
//   - место ряда — за последним Prose ответа и за рядом превью HTML (.eo-hvp-row: feat/html-2.js hvpScan ставит его
//     сразу за Prose); у человека — за пузырём, внутри [data-cds="UserMessage"] (колонка, прижатая вправо).
//     React перерисовал строку — ряд вернёт следующий проход.
//   - адреса у человека — текст (claude.ai их ссылками не делает): ищем по тексту, хвостовую пунктуацию отрезаем.
// Проверка: живой стенд — ссылки в ленте полигона (plans/shots/r23-ssylki2/kartochki.js); сценарии tools/test/zones/lenta/.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  D.SEL.add('lenta', {
    lkProse: '[data-cds="Prose"]', lkA: 'a[href]', lkHuman: '[data-cds="UserMessage"]', lkHumanBody: '.cds-user-message-body',
    lkBusy: '[data-is-streaming="true"], .epitaxy-prompt, [contenteditable="true"]',
  });
  const LK_ON = false; // карточки ссылок под сообщениями — шапка, «Почему так»
  const LK_MAX = 3; // карточек на сообщение
  const LK_PAR = 2; // запросов к фону за раз
  const LK_SCAN_MS = 400; // проход по ленте — не чаще
  const LK_TEXT = /\bhttps?:\/\/[^\s<>"'`«»]+/gi;
  // Текст ссылки — номер задачи или PR («», «owner/repo#12»): claude.ai связывает его с GitHub сам.
  const LK_REF = /^(?:[\w.-]+\/[\w.-]+)?#\d+$/;
  // Имя параметра — ключ, код, подпись, сессия: такую ссылку сайт может засчитать как вход или действие.
  const LK_RISK_Q = /^(?:.*[_.-])?(?:token|code|key|apikey|sig|signature|secret|pass|password|pwd|session|sid|otp|ticket|auth|jwt|nonce)(?:[_.-].*)?$/i;
  const LK_RISK_P = /(?:^|[/_.-])(?:log-?in|log-?out|sign-?in|sign-?out|sign-?up|auth|oauth2?|sso|unsubscribe|opt-?out|delete|reset|verify|confirm|activate|magic|password)(?:$|[/_.-])/i;
  const T = {
    risky: () => D.t('Без превью — личная ссылка', 'No preview — personal link'),
    local: () => D.t('Без превью — локальная сеть', 'No preview — local network'),
  };
  // Та же проверка — в фоне (bg/sys.js lmLocal): имя без точки, localhost, .local и подобные, частные IPv4 и IPv6.
  const lkLocal = (host) => {
    const h = host.replace(/^\[|\]$|\.+$/g, '').toLowerCase();
    return (!h.includes('.') && !h.includes(':')) || /(^|\.)(localhost|local|lan|home|internal|intranet)$/.test(h)
      || /^(0|10|127)\.|^169\.254\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(h)
      || /^(::1?$|::ffff:|f[cd][0-9a-f]{0,2}:|fe[89ab][0-9a-f]?:)/.test(h);
  };
  function lkRisky(u) {
    if (u.username || u.password) return true;
    const names = [...u.searchParams.keys(), ...new URLSearchParams(u.hash.slice(1)).keys()];
    let path = u.pathname;
    try { path = decodeURIComponent(path); } catch { path = u.pathname; }
    return names.some((n) => LK_RISK_Q.test(n)) || LK_RISK_P.test(path);
  }
  // Адрес ссылки → { href, key (без #), u, text }; не сайт, claude.ai или ссылка-номер («») — null.
  function lkItem(href, text) {
    let u;
    const t = (text || '').replace(/\s+/g, ' ').trim();
    if (LK_REF.test(t)) return null;
    try { u = new URL(href); } catch { return null; }
    if (!/^https?:$/.test(u.protocol) || /(^|\.)claude\.ai\.*$/i.test(u.hostname)) return null;
    const k = new URL(u.href);
    k.hash = '';
    return { href: u.href, key: k.href, u, text: t };
  }
  // Адрес из текста: хвостовая пунктуация — не его, закрывающая скобка — если открывающей в адресе нет.
  const lkTrim = (s) => {
    let t = s.replace(/[.,;:!?…'"»]+$/, '');
    while (/[)\]}]$/.test(t) && (t.match(/[([{]/g) || []).length < (t.match(/[)\]}]/g) || []).length) t = t.slice(0, -1).replace(/[.,;:!?…]+$/, '');
    return t;
  };
  // Ссылки строки ленты: { list, after } — after: узел, за которым встаёт ряд; null — строка не наша.
  function lkFind(row) {
    const list = [];
    const add = (it) => { if (it && list.length < LK_MAX && !list.some((x) => x.key === it.key)) list.push(it); };
    const human = row.querySelector(D.SEL.lkHuman);
    if (human) {
      // Текст — пузырь (.cds-user-message-body, без имён вложений); ряд — за пузырём, в колонке сообщения (она
      // прижимает всё вправо); пузыря нет (старая разметка) — текст всего сообщения, ряд — за ним.
      const msg = human.querySelector(D.SEL.lkHumanBody) || human;
      let after = msg;
      while (after !== human && after.parentElement !== human) after = after.parentElement;
      for (const a of msg.querySelectorAll(D.SEL.lkA)) if (/^https?:/i.test(a.getAttribute('href'))) add(lkItem(a.href, a.textContent));
      for (const m of msg.textContent.matchAll(LK_TEXT)) add(lkItem(lkTrim(m[0]), ''));
      return { list, after, human };
    }
    const prose = [...row.querySelectorAll(D.SEL.lkProse)].filter((p) => !p.closest('.eo-lk-row, .eo-hvp-row'));
    for (const p of prose) {
      for (const a of p.querySelectorAll(D.SEL.lkA)) {
        if (!a.closest('.eo-lk-row, .eo-hvp-row') && /^https?:/i.test(a.getAttribute('href'))) add(lkItem(a.href, a.textContent));
      }
    }
    const last = prose.pop() || null;
    const hvp = last?.nextElementSibling;
    return { list, after: hvp?.classList.contains('eo-hvp-row') ? hvp : last, human: null };
  }

  /* Сведения сайтов — за сеанс вкладки: адрес → ответ фона (null — в пути). Видимая карточка просит, очередь отдаёт
     фону по LK_PAR за раз; ответ красит все карточки этого адреса. */
  const lkMeta = new Map();
  const lkQueue = [];
  let lkRun = 0;
  function lkLoad(key) {
    if (lkMeta.has(key)) { lkPaintAll(key); return; }
    if (!lkQueue.includes(key)) lkQueue.push(key);
    lkPump();
  }
  function lkPump() {
    while (lkRun < LK_PAR && lkQueue.length) {
      const key = lkQueue.shift();
      if (lkMeta.has(key)) { lkPaintAll(key); continue; }
      lkMeta.set(key, null);
      lkRun += 1;
      const done = (r) => {
        lkRun -= 1;
        if (signal.aborted) return;
        lkMeta.set(key, r && typeof r === 'object' ? r : { error: 'net' });
        lkPaintAll(key);
        lkPump();
      };
      if (!chrome.runtime?.id) { done(null); continue; }
      chrome.runtime.sendMessage({ type: 'darhanio:link-meta', url: key }).then(done, () => done(null));
    }
  }
  const lkIO = new IntersectionObserver((es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      lkIO.unobserve(e.target);
      // Между созданием карточки и появлением на экране страница могла поменять data-url.
      const key = e.target.eoLk?.key;
      if (!key) continue;
      if (!lkMeta.get(key)) e.target.dataset.state = 'wait';
      lkLoad(key);
    }
  });
  function lkPaintAll(key) {
    for (const c of document.querySelectorAll('.eo-lk')) if (c.dataset.url === key) lkPaint(c);
  }
  // Значок сайта: картинка — когда загрузилась (до того и при ошибке — глобус, без «битой картинки»).
  function lkIco(box, src) {
    if (!src || box.dataset.src === src) return;
    box.dataset.src = src;
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.alt = '';
    img.addEventListener('load', () => { if (img.naturalWidth > 1 && box.dataset.src === src) box.replaceChildren(img); }, { once: true });
    img.src = src;
  }
  function lkPaint(card) {
    const m = lkMeta.get(card.eoLk?.key);
    if (!m || !card.eoLk) return;
    const { a, desc, ico, media, site } = card.eoLk;
    const fav = card.eoLk.u.protocol === 'https:' ? `${card.eoLk.u.origin}/favicon.ico` : '';
    if (m.error || (m.ok === false && m.status !== 404 && m.status !== 410)) {
      card.dataset.state = 'plain';
      lkIco(ico, fav);
      return;
    }
    // страницы нет (404/410) или сайт ничего о ней не сказал — карточка без пользы, прячем.
    if (m.ok === false || (!m.title && !m.desc && !m.image)) {
      card.dataset.state = m.ok === false ? 'dead' : 'empty';
      card.hidden = true;
      return;
    }
    card.dataset.state = 'ok';
    if (m.title) a.textContent = m.title;
    // 16.12: та же страница, что окно HTML этого ответа (feat/html-2.js hvpDup), — дубль, прячем.
    if (D.hv.hvpDup?.(card, a.textContent)) { card.dataset.state = 'dup'; card.hidden = true; return; }
    desc.textContent = m.desc || '';
    if (m.site && m.site.toLowerCase() !== site.textContent.toLowerCase()) site.textContent = `${m.site} · ${site.dataset.host}`;
    lkIco(ico, m.icon || fav);
    if (m.image && media && !media.querySelector('.eo-lk-pic')) {
      const pic = new Image();
      pic.className = 'eo-lk-pic';
      pic.referrerPolicy = 'no-referrer';
      pic.alt = '';
      pic.decoding = 'async';
      pic.addEventListener('load', () => pic.toggleAttribute('data-ok', true), { once: true });
      pic.addEventListener('error', () => pic.remove(), { once: true });
      pic.src = m.image;
      media.append(pic);
    }
  }
  function lkCard(it) {
    const local = lkLocal(it.u.hostname);
    const load = !local && !lkRisky(it.u);
    const el = (tag, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; return x; };
    const card = el('div', 'eo-lk');
    card.dataset.url = it.key;
    card.dataset.state = load ? 'idle' : 'plain';
    let media = null;
    if (load) {
      media = el('div', 'eo-lk-media');
      media.append(D.hv.hvIcon('globe', 28));
      card.append(media);
    }
    const body = el('div', 'eo-lk-body');
    const line = el('div', 'eo-lk-site');
    const ico = el('span', 'eo-lk-ico');
    ico.append(D.hv.hvIcon('globe', 14));
    const site = el('span');
    site.dataset.host = it.u.hostname.replace(/^www\./, '');
    site.textContent = site.dataset.host;
    line.append(ico, site);
    const a = el('a', 'eo-lk-a');
    a.href = it.href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    // Текст ссылки — пока нет заголовка сайта; голый адрес — короче: домен и путь.
    const bare = !it.text || /^https?:\/\//i.test(it.text) || it.text === site.dataset.host;
    a.textContent = bare ? `${site.dataset.host}${it.u.pathname.replace(/\/$/, '')}` : it.text;
    const desc = el('div', 'eo-lk-desc');
    if (!load) desc.textContent = local ? T.local() : T.risky();
    body.append(line, a, desc);
    card.append(body);
    card.eoLk = { a, desc, ico, media, site, u: it.u, key: load ? it.key : '' };
    if (load) { if (lkMeta.get(it.key)) lkPaint(card); else lkIO.observe(card); }
    return card;
  }

  /* Проход по строкам ленты (шаг цикла, не чаще LK_SCAN_MS): строка не менялась с разбора — её ряд на месте. */
  const lkRows = new WeakMap(); // строка ленты → { el, n }
  let lkT = 0;
  function lkScan(changed) {
    for (const row of changed || D.feedRows()) {
      const was = lkRows.get(row);
      if (!changed && D.feedFresh(row, was) && (!was.el || row.contains(was.el))) continue;
      if (row.matches(D.SEL.lkBusy) || row.querySelector(D.SEL.lkBusy)) continue;
      const { list, after, human } = lkFind(row);
      // при смене одного #якоря адрес карточки тоже должен обновиться.
      const sig = list.map((x) => x.href).join('\n');
      let el = was?.el || null;
      if (el && (el.dataset.sig !== sig || !row.contains(el))) { el.remove(); el = null; }
      if (list.length && after && !el) {
        el = document.createElement('div');
        el.className = 'eo-lk-row';
        el.dataset.sig = sig;
        if (human) el.dataset.side = 'human';
        el.append(...list.map(lkCard));
      }
      if (el && !after) { el.remove(); el = null; }
      if (el && el.previousElementSibling !== after) after.after(el);
      lkRows.set(row, { el, n: D.feedN });
    }
  }
  function feedLinks() {
    if (!LK_ON) return;
    if (!lkT) lkT = setTimeout(() => { lkT = 0; lkScan(); }, LK_SCAN_MS);
  }
  // смена одного href не будит общий цикл.
  // Обновляем только затронутые строки до следующего клика, без ожидания прохода всей ленты.
  const lkHref = new MutationObserver((changes) => {
    const rows = new Set();
    for (const { target } of changes) {
      if (target.localName !== 'a' || !target.isConnected || target.closest('.eo-lk-row')) continue;
      const row = target.closest(D.SEL.feedRow);
      if (lkRows.has(row)) rows.add(row);
    }
    if (rows.size) lkScan(rows);
  });
  D.onStart(() => { if (LK_ON) lkHref.observe(document.body, { subtree: true, attributeFilter: ['href'] }); });
  signal.addEventListener('abort', () => {
    clearTimeout(lkT);
    lkHref.disconnect();
    lkIO.disconnect();
    for (const x of document.querySelectorAll('.eo-lk-row')) x.remove();
  });
  Object.assign(D.hv.HV_ICONS, {
    globe: ['M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z', 'M2 12h20', 'M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z'],
  });
  D.onStart(() => D.step('feedLinks', feedLinks, { after: 'feedAlign' }));
})();
