// feat/limits.js — недельный лимит: откуда берётся число, надпись «N% week» на месте «Code» и её меню «Текст / Шрифт».
// Пила (tools/pila) из content.js: «4. «5% week» вместо надписи «Code» слев…»; разделы 13, 53, 53б — в feat/limits-*.js.
//
// Разделы: 4. «5% week» вместо надписи «Code» слева вверху; Меню надписи «Текст / Шрифт».
// Стили: css/09-limits.css, css/17-limits.css, css/56-limits.css.
// Опоры: D.SEL, D.T, D.html, D.outN, D.qsAll, D.signal, D.t,
//   feat/fonts.js (D.fonts.pfById, D.fonts.panelFontLoad, D.fonts.PANEL_FONTS),
//   kit/menu.js (D.menu.open, D.menu.subRow, D.menu.shut), core/store-2.js (D.store.lookGet, D.store.lookPut),
//   feat/uizoom.js (D.uizoom.SHOW_SB), feat/html-panel.js (D.hv.HIDE_SB), kit/api.js (D.api.usage),
//   core/loop.js (D.loop.schedule), feat/context.js (D.context.ringButton), feat/limits-pop.js (D.limits.limClose),
//   feat/themes.js (D.themes.CUSTOM_ACTIVE), kit/toast.js (D.ui.undoToast), feat/html.js (D.hv.hvIcon).
// Зовут: feat/themes.js ×5, feat/themes-svoy.js ×5, feat/themes-menu.js ×5, feat/watchdog.js ×5,
//   feat/limits-pop.js ×4, feat/context.js ×2, feat/limits-days.js ×2, feat/themes-more.js ×2, core/loop-2.js ×2,
//   feat/viewer-8.js ×1, feat/html.js ×1.
// Отдаёт D.limits: WEEKLY, weekFromMeters, week, weekApi, orgId, weekFetch, ownWordmark, wmAll, wmSpan, WM_TEXT_KEY,
//   WM_CUSTOM_KEY, WM_FONT_KEY, WM_SIZE_KEY, WM_PCT_KEY, weekUsage, openUsage.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - распил-2 (10.12): лимиты — четыре файла по подсистемам, подряд в манифесте. Здесь — число недели
//     (полоски окна лимитов, подпись кольца, запрос /usage, память) и сама надпись; чёрточки дней, полоса 5 часов и
//     маскот — feat/limits-days.js; шапка окошка (Clawd) и блоки системы — feat/limits-sys.js; окошко лимитов (плитки,
//     открыть / закрыть, нажатия) — feat/limits-pop.js. Меню надписи (~130 строк) — здесь: оно правит ключи WM_* этого
//     файла, отдельным файлом было бы мельче 150 строк.
//   - связь частей — D.limits (здесь «D.limits ??= {}»), в конце каждой — Object.defineProperties(D.limits, …); имена
//     из файлов выше — «const {…} = D.limits; // <файл>» при загрузке, из файлов ниже и изменяемые let (week, weekApi,
//     lim, sysT…) — D.limits.<имя> в момент вызова (get).
//   - разбор «Сброс: вс 15:00» (nextReset, WEEKDAY) — здесь, у источников недели (до распила-2 стоял в разделе 13).
//   - «N% week» вместо надписи «Code»; окошко лимитов — по нажатию, не по наведению: по наведению
//     оно всплывало само.
//   - «N% week» обновляется и по возврату фокуса в окно (3f0d2e9): без этого число врало до открытия «Использование».
// Камни:
//   - надпись встаёт на место `[data-app-wordmark]`; недельный лимит — из `[data-usage-bars] [role="meter"]` по
//     подписям «Еженедельно / Weekly / На этой неделе / This week» (WEEKLY, weekFromMeters, 548f2bb): кольцо
//     показывает больший из лимитов, недельного может не быть.
//   - при 200 % масштаба «% week» не пропадает и полосы не сыплются — проверять на крупном масштабе.
//   - ключи надписи (WM_TEXT_KEY, WM_CUSTOM_KEY, WM_FONT_KEY) несёт и обмен темами (feat/themes-svoy.js) — не
//     переименовывать.
//   - подменю меню надписи (D.menu.subRow) — once: строка «Мой текст» дописывается в готовое txt.sub после вызова; без once
//     D.menu.sub пересобирал бы подменю на каждое открытие и строку терял.
// Проверка: tools/test/zones/limity/ (надпись, окошко), меню «Текст / Шрифт» — сценарий подменю r41menu
//   (plans/shots/r41-shapka/zones/); подробно — docs/resheniya/limity.md.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  D.limits ??= {}; // место частей лимитов (feat/limits-*.js) — в одной копии скрипта

  /* ───────────── 4. «5% week» вместо надписи «Code» слева вверху ─────────────
     Источники недельного лимита (что есть на странице, плюс запрос /usage — weekFetch ниже):
     1) полоски «Еженедельно · все модели» в окне лимитов (нажатие на кольцо claude.ai) или «На этой неделе»
        в «Настройках → Использование» — когда они открыты;
     2) подпись кнопки-кольца внизу («Использование: Еженедельно · все модели: 5 % …»). Кольцо показывает лимит,
        который сейчас больше: с 04.12.2026 бывает «Использование: 2% от 5-часового лимита …» — недельного там нет;
     3) последнее увиденное значение (localStorage darhanio.week) до времени сброса — пока кольцо показывает
        5-часовой лимит. Подсказка тогда говорит, на какое время число.
     Нет ни одного — атрибут убираем, и остаётся обычная надпись «Code». Само кольцо не трогаем.
     Текст показывает CSS (content.css, раздел 9) через атрибут data-eo-week на самом <span> с надписью
     (attr() в ::after читает атрибут своего элемента): React-текст не меняем. */
  const WEEK_KEY = 'darhanio.week';
  const WEEKLY = /(Еженедельно|Weekly|На этой неделе|This week)/i;
  const idsText = (ids) => (ids || '').split(/\s+/).map((id) => (id && document.getElementById(id)?.textContent) || '').join(' ').trim();
  // «вс» — в окне лимитов, «воскресенье» — в настройках. Сверяем слово целиком: «после» — не понедельник.
  const WEEKDAY = {
    вс: 0, пн: 1, вт: 2, ср: 3, чт: 4, пт: 5, сб: 6, sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6,
    воскресенье: 0, понедельник: 1, вторник: 2, среда: 3, среду: 3, четверг: 4, пятница: 5, пятницу: 5, суббота: 6, субботу: 6,
    sunday: 0, monday: 1, tuesday: 2, tues: 2, wednesday: 3, thursday: 4, thur: 4, thurs: 4, friday: 5, saturday: 6,
  };
  function nextReset(label) {
    const m = label.match(/(?:Сброс|Resets?)\s*:?\s*(?:(?:во?|on|at)\s+)?(?:([a-zа-яё]+)\.?,?\s+)?(?:(?:в|at)\s+)?(\d{1,2}):(\d{2})(?!\d)\s*([AP]M)?/i);
    if (!m) return null;
    const word = (m[1] || '').toLowerCase();
    const rel = /^(сегодня|today)$/.test(word) ? 0 : /^(завтра|tomorrow)$/.test(word) ? 1 : null;
    const wd = Object.hasOwn(WEEKDAY, word) ? WEEKDAY[word] : null;
    if (word && rel === null && wd === null) return null; // незнакомое слово — лучше без чёрточек, чем неверные
    let h = +m[2];
    if (+m[3] > 59 || (m[4] ? h < 1 || h > 12 : h > 23)) return null;
    if (m[4]) h = (h % 12) + (/pm/i.test(m[4]) ? 12 : 0);
    const now = new Date();
    // Сразу ставим час нужного дня: в день перевода часов сегодняшнего 02:30 может не быть.
    const at = (days) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, h, +m[3]);
    if (rel !== null) return at(rel);
    const t = at(wd === null ? 0 : (wd - now.getDay() + 7) % 7);
    return t > now ? t : at(wd === null ? 1 : 7);
  }
  /* WF2 09.12 (Г5а): надписи «Code» и блоки полос лимитов — из памяти D.qsAll (core/ns.js сбрасывает её, когда такой узел
     пришёл или ушёл), а не поиском по всему документу каждый кадр: на lenta-4000 (80 тыс. узлов) поиски полос, надписей и
     своей надписи стоили около 0,9 мс на круг. Ключ один на оба вида — наблюдатель core/ns.js проверяет каждый пришедший
     узел на каждый ключ. Свою надпись (ownWordmark) добавляем сами: в кадре, где её вставили, память о ней ещё не знает
     (наблюдатель отвечает после задачи). */
  const LIM_QS = '[data-app-wordmark], [data-usage-bars]';
  const limQs = (sel) => D.qsAll(LIM_QS).filter((e) => e.isConnected && e.matches(sel));
  let wmOwnEl = null; // своя заготовка надписи (ownWordmark)
  /* claude.ai
     перестроил шапку левой панели («Code» и переключатель чат | код справа), и во вкладке Chrome надпись осталась «Code»:
     опора была одна — `[data-app-wordmark] > span.font-voice` (прямой ребёнок с классом шрифта), а сторож
     (feat/watchdog.js) без такого узла считал, что надписи нет, — и не чинил. Теперь опоры запасные, от узкой к широкой:
       корень — `[data-app-wordmark]` (старая и новая вёрстка); нет его — логотип дизайн-системы `[data-cds="ProductLogo"]`
       в ссылке «домой» левой панели `[data-sidebar-home-link]`, в шапке `.df-titlebar` или в панели `aside`; такому
       ставим `data-app-wordmark` сами (метка data-eo-wm-attr — снять при остановке копии), и всё прочее (CSS 9, меню,
       окошко лимитов) работает как прежде;
       текст — прямой `span.font-voice`; нет — любой `span.font-voice` внутри; нет — span, в котором лежит видимый
       текст «Code» / «Claude» (подпись для диктора — по виду).
     Память D.qsAll проверяем на деле: нет в ней надписи с текстом — полный поиск не чаще раза в 0,5 с (узкое окно без
     надписи — один поиск в полсекунды). Надпись, которую claude.ai создал заново, подхватывает главный наблюдатель
     (core/loop-2.js) по тем же опорам — без перезагрузки. */
  const WM_TEXT_RE = /^(Claude\s*)?(Code|Claude)$/;
  D.SEL.add('limity', {
    wmRoot: '[data-app-wordmark]', // надпись «Code» / «Claude» — старая и новая вёрстка
    wmAlt: '[data-sidebar-home-link] [data-cds="ProductLogo"], .df-titlebar [data-cds="ProductLogo"], aside [data-cds="ProductLogo"]', // запасная: логотип без data-app-wordmark
    wmHomeNew: '[data-sidebar-home-link] [data-cds="ProductLogo"]:not([data-app-wordmark], [data-eo-wm-no])', // логотип «домой», ещё не проверенный
    wmVoiceKid: ':scope > span.font-voice:not(.eo-wm-txt)', // текст надписи — прямой ребёнок (как было до); свой span — не он
    wmVoice: 'span.font-voice:not(.eo-wm-txt)', // текст надписи во вложенной обёртке
    wmOwnTxt: ':scope > .eo-wm-txt', // свой span надписи: у корня нет span с текстом — голый текст или SVG
    wmNear: 'header[data-sidebar-top-bar], a[href="/code"], a[href="/new"]', // где ещё искать надпись без data-app-wordmark
    wmSvgEl: 'svg', // SVG-надпись: узел надписи без текста
    wmList: 'nav', // список левой панели: ссылки «Code» в нём — не надпись
    ownBody: '.dframe-sidebar-body:has(.df-peek-mode-switch)', // выезжающее меню (≤ 700 px) до 15.12 — место своей надписи (ownWordmark)
    ownBodyNew: '.dframe-sidebar-body:has([data-compact-mode-switcher])', // то же после 15.12; переключатель тот же и в открытом меню
    wmNearSkip: 'button, nav, input, textarea, [contenteditable], [role="radiogroup"], [role="menu"], [role="listbox"], [role="dialog"], [role="tablist"], .eo-days, .eo-five', // туда надпись не ищем
    wmSrOnly: '.sr-only', // подпись для диктора (старая вёрстка; в «hub» — по виду, wmSrOnly ниже)
    wmSpan: 'span', // любой span надписи — ищем видимый текст «Code» / «Claude»
    weekMark: 'span[data-eo-week]', // наша метка надписи недели
  });
  const { SEL } = D;
  /* (жалоба с чёрточками под ним вместо «10% week»): в вёрстке «hub» у текста надписи нет
     класса font-voice, а подпись для диктора — свой класс claude.ai, не .sr-only. Прежний запасной поиск брал «самый
     глубокий span» — им оказывалась невидимая подпись «Claude »: метка и «N% week» уходили в неё (1×1 px), а видимое
     «Code» оставалось, чёрточки вставали под ним. Подпись для диктора узнаём по виду (1×1, обрезана), не по классу;
     метка — на span, в котором лежит видимый текст «Code» / «Claude». */
  const wmSrOnly = (s) => {
    if (s.matches(SEL.wmSrOnly)) return true;
    const c = getComputedStyle(s);
    return c.position === 'absolute' && (parseFloat(c.width) <= 1 || parseFloat(c.height) <= 1 || c.clipPath.startsWith('inset(50%') || c.clip.startsWith('rect(0'));
  };
  /* у части людей
     claude.ai рисует шапку левой панели по-новому (флаг navHeader): `header[data-sidebar-top-bar]` >
     `a[data-app-wordmark="claude"]` — голый текст «Claude» и SVG-надпись, span нет. wmSpan давал null, «N% week» не
     вставал, в углу — родная «Code»; число в значке панели (weekCorner) при этом было, и сторож считал, что всё в
     порядке. Теперь у корня без span с текстом — свой span .eo-wm-txt внутри корня (метка data-eo-week — на нём; CSS 9
     прячет родное, пока у него есть текст недели). Появился родной span — свой убираем. */
  const wmOwnText = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && WM_TEXT_RE.test(n.textContent.trim()));
  // SVG-надпись — широкая (≥ 2:1: «Claude» 82×24), не значок кнопки; размер — по рамке, нет её (не видна) — по viewBox
  const wmSvg = (e) => {
    const r = e.getBoundingClientRect(), v = (e.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
    const w = r.width || v[2], h = r.height || v[3];
    return w > 0 && h > 0 && w / h >= 2;
  };
  const wmIn = (w, e) => { const k = e.closest(SEL.wmNearSkip); return !k || !w.contains(k); }; // не в кнопке, меню, чёрточках внутри w
  const wmBare = (w) => wmOwnText(w) || [...w.querySelectorAll('*')].some((e) => wmIn(w, e) && (e.matches(SEL.wmSvgEl) ? wmSvg(e) : wmOwnText(e) && !wmSrOnly(e)));
  function wmSpan(w) {
    const mine = w.querySelector(SEL.wmOwnTxt);
    const d = w.querySelector(SEL.wmVoiceKid) || w.querySelector(SEL.wmVoice);
    if (d) { mine?.remove(); return d; }
    for (const s of w.querySelectorAll(SEL.wmSpan)) {
      if (s === mine || s.closest('.eo-days, .eo-five') || wmSrOnly(s)) continue;
      if (s.hasAttribute('data-eo-week')) { mine?.remove(); return s; }
      const own = [...s.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); // видимый текст — в самом span
      if (own && WM_TEXT_RE.test(s.textContent.trim())) { mine?.remove(); return s; }
    }
    if (mine) return mine;
    // свой span — только корню надписи (claude.ai или наша метка wmAll), не логотипу на проверке в wmAll
    if (!w.matches(SEL.wmRoot) || !wmBare(w)) return null;
    const s = document.createElement('span');
    s.className = 'font-voice eo-wm-txt';
    s.setAttribute('aria-hidden', 'true'); // имя ссылки для диктора — родное
    w.append(s);
    return s;
  }
  /* нет и data-app-wordmark — ищем надпись у кнопки боковой панели: её предки до 5 уровней, ближние первыми, и
     шапка `header[data-sidebar-top-bar]`, ссылки `a[href="/code"]`, `a[href="/new"]`. Надпись — видимый текст «Code» /
     «Claude» / «Claude Code» или SVG-надпись; в кнопки, меню, переключатель и список (nav) не заходим. Обход вниз — не
     больше 600 узлов на весь поиск, каждый узел — один раз: кнопка свёрнутой панели стоит в шапке страницы, и пятый
     предок бывает всем окном с лентой (поиск — не чаще раза в 0,5 с и только когда надписи нет). */
  function wmNear() {
    const SB = `${D.uizoom.SHOW_SB}, ${D.hv.HIDE_SB}`;
    const boxes = [];
    for (const b of D.qsAll(SB)) {
      if (!b.isConnected || !b.matches(SB)) continue;
      for (let e = b.parentElement, i = 0; e && e !== document.body && i < 5; e = e.parentElement, i++) boxes.push(e);
    }
    for (const e of D.qsAll(SEL.wmNear)) if (e.isConnected && e.matches(SEL.wmNear) && !e.closest(SEL.wmList)) boxes.push(e);
    const seen = new Set();
    for (const box of boxes) {
      const q = [box];
      for (let i = 0; i < q.length && seen.size < 600; i++) {
        const e = q[i];
        if (seen.has(e)) continue;
        seen.add(e);
        if (e.matches(SEL.wmNearSkip) || e.matches('.eo-wm-own')) continue;
        const svg = e.matches(SEL.wmSvgEl);
        if (svg ? wmSvg(e) : wmOwnText(e)) {
          if (e.checkVisibility?.() === false || wmSrOnly(e)) continue;
          // корень: у SVG и текста в span — родитель (span станет надписью, как у claude.ai), иначе сам узел с текстом;
          // в корне не должно быть кнопок и меню — CSS 9 прячет всё родное в нём
          for (const w of svg ? [e.parentElement] : [e.matches(SEL.wmSpan) && e.parentElement, e]) {
            if (w && w !== document.body && !w.querySelector(SEL.wmNearSkip) && !w.closest(SEL.wmRoot) && !w.querySelector(SEL.wmRoot)) return w;
          }
          continue;
        }
        if (!svg) q.push(...e.children);
      }
    }
    return null;
  }
  let wmScanAt = -1e9;
  /* Логотипы, которым data-app-wordmark поставили сами (ниже): память D.qsAll смену атрибута не видит (core/ns.js QS_ATTR)
     и до следующей перемены узлов отдаёт список без них — второй вызов в те же 0,5 с (weekDays сразу за weekUsage)
     их терял, и чёрточки дней не вставали (макет: шапка без перемен узлов). */
  let wmMarked = [];
  /* SEL.wmHomeNew — в ссылке «домой» левой панели: ищем в ней (D.qsAll), а не по документу — на каждом вызове wmAll
     (два-три на кадр) поиск без находки обходил всю ленту (круг 2, lenta-4000 ~0,5 мс на вызов). */
  const WM_HOME_LINK = '[data-sidebar-home-link]', WM_HOME_LOGO = '[data-cds="ProductLogo"]:not([data-app-wordmark], [data-eo-wm-no])'; // SEL.wmHomeNew по частям
  const wmHomeNew = () => D.qsAll(WM_HOME_LINK).some((h) => h.isConnected && h.matches(WM_HOME_LINK) && h.querySelector(WM_HOME_LOGO));
  function wmAll() {
    const l = limQs(SEL.wmRoot);
    const o = wmOwnEl?.isConnected && wmOwnEl.querySelector(SEL.wmRoot);
    if (o && !l.includes(o)) l.push(o);
    wmMarked = wmMarked.filter((w) => w.isConnected && w.hasAttribute('data-app-wordmark'));
    for (const w of wmMarked) if (!l.includes(w)) l.push(w);
    // непроверенный логотип «домой» (claude.ai перерисовал панель) — смотрим опоры, даже если надпись уже есть: иначе он
    // без обеих меток, и проверка главного наблюдателя (core/loop-2.js) совпадала бы на каждой пачке
    if (l.some((w) => !w.closest('.eo-wm-own') && wmSpan(w)) && !wmHomeNew()) return l;
    const now = performance.now();
    if (now - wmScanAt < 500) return l;
    wmScanAt = now;
    const found = [...document.querySelectorAll(SEL.wmRoot)];
    for (const w of document.querySelectorAll(SEL.wmAlt)) {
      if (w.closest(SEL.wmRoot) || w.querySelector(SEL.wmRoot)) continue;
      /* Ревью: опора широкая (любой ProductLogo в aside) — метим только логотип с надписью «Code» / «Claude»,
         иначе чужой текст подменился бы на «N% week» и клик перехватило бы окошко лимитов. Без надписи — метка
         data-eo-wm-no: главный наблюдатель (core/loop-2.js) по такому логотипу weekUsage на каждой пачке не зовёт;
         появится надпись — подхватит обычный проход цикла (weekUsage в core/loop.js). */
      const s = wmSpan(w);
      if (!s || !(s.hasAttribute('data-eo-week') || WM_TEXT_RE.test(s.textContent.trim()))) { if (!w.hasAttribute('data-eo-wm-no')) w.setAttribute('data-eo-wm-no', ''); continue; }
      w.removeAttribute('data-eo-wm-no');
      w.setAttribute('data-app-wordmark', location.pathname.startsWith('/code') ? 'code' : 'claude');
      w.setAttribute('data-eo-wm-attr', '');
      wmMarked.push(w);
      found.push(w);
    }
    // надписи с текстом нет ни по одной опоре — у кнопки боковой панели (wmNear), метка та же
    if (!found.some((w) => !w.closest('.eo-wm-own') && wmSpan(w))) {
      const w = wmNear();
      if (w) {
        w.setAttribute('data-app-wordmark', location.pathname.startsWith('/code') ? 'code' : 'claude');
        w.setAttribute('data-eo-wm-attr', '');
        wmMarked.push(w);
        found.push(w);
      }
    }
    for (const w of l) if (!found.includes(w)) found.push(w); // своя заготовка
    return found;
  }
  signal.addEventListener('abort', () => {
    for (const s of document.querySelectorAll('.eo-wm-txt')) s.remove(); // свой span надписи
    for (const w of document.querySelectorAll('[data-eo-wm-attr]')) { w.removeAttribute('data-app-wordmark'); w.removeAttribute('data-eo-wm-attr'); }
    for (const w of document.querySelectorAll('[data-eo-wm-no]')) w.removeAttribute('data-eo-wm-no');
  });
  function weekFromMeters() {
    const rows = limQs('[data-usage-bars]').flatMap((b) => [...b.querySelectorAll('[role="meter"]')])
      .map((m) => ({ m, name: idsText(m.getAttribute('aria-labelledby')) }))
      .filter((r) => WEEKLY.test(r.name));
    const r = rows.find((x) => /(все модели|all models|На этой неделе|This week)/i.test(x.name)) || rows[0];
    const v = r && parseFloat(r.m.getAttribute('aria-valuenow'));
    if (!r || Number.isNaN(v)) return null;
    // «Сброс: вс 15:00» — в aria-describedby (окно лимитов) или текстом рядом в той же строке (настройки).
    let desc = idsText(r.m.getAttribute('aria-describedby'));
    for (let e = r.m.parentElement, i = 0; !/(Сброс|Reset)/i.test(desc) && e && i < 6; e = e.parentElement, i++) {
      if (e.querySelectorAll('[role="meter"]').length > 1) break; // дошли до соседних строк — дальше чужое время
      desc = e.textContent;
    }
    const reset = nextReset(desc);
    return { pct: String(Math.round(v)), resetAt: reset ? +reset : null };
  }
  let week = null; // { pct, resetAt, at, live } — для чёрточек (раздел 13)
  /* 0.6.92. Пока кольцо внизу показывает 5-часовой лимит, недельного на странице нет, и число
     стояло запомненным. Теперь спрашиваем его сами тем же запросом, которым claude.ai заполняет окно лимитов
     (GET /api/organizations/<org>/usage, только чтение): раз в 90 с,
     пока вкладка видна, и сразу при возврате на вкладку. Организация — из куки lastActiveOrg; ничего не сохраняем.
     С (шаг 5) сам запрос и разбор — D.api.usage (kit/api.js), здесь — когда спрашивать и куда класть ответ. */
  const ORG_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  // Номер организации человека для feat/html.js и feat/viewer-8.js: из куки lastActiveOrg; нет — '' . Та же логика —
  // D.api.org (kit/api.js); weekFetch берёт номер там, внутри D.api.usage.
  function orgId() {
    let org = '';
    try { org = decodeURIComponent(document.cookie.match(/(?:^|;\s*)lastActiveOrg=([^;]+)/)?.[1] || '').trim(); } catch {}
    if (!ORG_RE.test(org)) { // нет куки — номер из адресов запросов, которые страница уже сделала
      try { org = performance.getEntriesByType('resource').map((e) => e.name.match(/\/api\/organizations\/([0-9a-f-]{36})\//i)?.[1]).find((x) => x && ORG_RE.test(x)) || ''; } catch {}
    }
    return ORG_RE.test(org) ? org : '';
  }
  let weekApi = null; // { pct, resetAt, at }
  let weekApiTried = 0;
  // (wf/limits) ещё не в main: после вливания брать weekApi.fiveAt, fiveApiAt в weekFetch снять —
  // один источник сброса 5-часового окна.
  let fiveApiAt = null; // { at, t } — сброс 5-часового окна из /usage, для маскота
  async function weekFetch() {
    if (document.visibilityState !== 'visible' || !location.pathname.startsWith('/code')) return;
    const now = Date.now();
    if (now - weekApiTried < 20e3) return;
    weekApiTried = now;
    try {
      // Запрос и разбор ответа — D.api.usage (kit/api.js, шаг 5): нет организации, не 2xx (429 тоже), офлайн,
      // битый ответ — null, тогда всё прежнее в силе. Проценты там уже в 0–100, моменты сброса — до минуты.
      const u = await D.api.usage();
      if (!u || signal.aborted) return;
      // Сброс 5-часового окна — и когда недельного числа в ответе нет.
      fiveApiAt = { at: Date.now(), t: u.five?.resetAt ?? null };
      if (!u.week) return;
      // 5-часовой лимит: нет его у человека — five: null, полосы над «N% week» нет. Fable — недельный лимит
      // модели; записи нет — у человека его нет: fable: null.
      weekApi = { pct: String(u.week.pct), resetAt: u.week.resetAt, at: Date.now(),
        five: u.five ? u.five.pct : null, fiveAt: u.five ? u.five.resetAt : null, fable: u.fable };
      D.loop.schedule();
      // тот же ответ — на этом Маке (background.js, POST /limits), если он есть и доступ дан.
      chrome.runtime.sendMessage({ type: 'darhanio:kt-limits', at: weekApi.at, usage: u.raw }).catch(() => {});
    } catch {}
  }
  const weekTimer = setInterval(weekFetch, 90e3);
  signal.addEventListener('abort', () => clearInterval(weekTimer));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') weekFetch(); }, { signal });
  addEventListener('focus', weekFetch, { signal }); // вернулся в Chrome из другого приложения
  setTimeout(weekFetch, 1500);
  /* WF2 09.12 (Г5а): кнопка-кольцо — одна на кадр. weekUsage спрашивал её трижды (weekInfo, fiveInfo, fiveResetAt), и каждый
     раз ringButton (feat/context.js) ищет по всему документу: кольцо в поле ввода, после ленты. Подпись читаем живую. */
  let ringMem = null; // { t — кадр (document.timeline.currentTime), b — кнопка }
  const ringOnce = () => {
    const t = document.timeline.currentTime;
    if (t == null || ringMem?.t !== t || (ringMem.b && !ringMem.b.isConnected)) ringMem = { t, b: D.context.ringButton() };
    return ringMem.b;
  };
  function weekInfo() {
    const ring = ringOnce();
    let w = weekFromMeters();
    if (!w && weekApi && Date.now() - weekApi.at < 10 * 60e3) w = { pct: weekApi.pct, resetAt: weekApi.resetAt };
    if (!w) {
      const label = ring?.getAttribute('aria-label') || '';
      const pct = WEEKLY.test(label) ? label.match(/([\d.,]+)\s*%/)?.[1] : null;
      const reset = pct && nextReset(label);
      if (pct) w = { pct, resetAt: reset ? +reset : null };
    }
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(WEEK_KEY) || 'null'); } catch {}
    const now = Date.now();
    if (w) {
      if (!w.resetAt && saved?.resetAt > now) w.resetAt = saved.resetAt; // в подписи нет времени сброса — берём прежнее
      w.at = now;
      if (!saved || saved.pct !== w.pct || saved.resetAt !== w.resetAt || now - saved.at > 60e3) {
        try { localStorage.setItem(WEEK_KEY, JSON.stringify(w)); } catch {}
      }
      return { ...w, live: true };
    }
    // Запомненное — только на странице сессии (там, где есть кольцо) и только до сброса.
    if (ring && saved?.pct && saved.resetAt > now) return { ...saved, live: false };
    return null;
  }
  // 5-часовой лимит, %: подпись кольца внизу («… от 5-часового лимита») или ответ /usage; нет — null.
  function fiveInfo() {
    const label = ringOnce()?.getAttribute('aria-label') || '';
    const m = /(5-час|5-hour|five.hour)/i.test(label) ? label.match(/([\d.,]+)\s*%/)?.[1] : null;
    if (m) return Math.max(0, Math.min(100, parseFloat(m.replace(',', '.')) || 0));
    return weekApi && Date.now() - weekApi.at < 10 * 60e3 ? weekApi.five ?? null : null;
  }
  // Сброс 5-часового окна: ответ /usage, иначе «Сброс: 17:20» из подписи кольца; нет — null.
  function fiveResetAt() {
    if (fiveApiAt?.t && Date.now() - fiveApiAt.at < 10 * 60e3) return fiveApiAt.t;
    const label = ringOnce()?.getAttribute('aria-label') || '';
    return /(5-час|5-hour|five.hour)/i.test(label) ? +nextReset(label) || null : null;
  }
  // в узком окне (≤ 700 px, крупный масштаб) claude.ai в выезжающем меню надписи «Code» не создаёт — некуда
  // ставить «N% week». Кладём свою заготовку с теми же классами (снято с родной 06.12.2026) в конец body меню (не в
  // div.contents — его ведёт React); class df-peek-wordmark — чтобы дальше работал прежний код «подглядывания».
  // Появилась родная надпись (окно снова широкое) — свою убираем, иначе их две.
  function ownWordmark() {
    // WF2 (Г5а): панель — из памяти D.qsAll('aside') (тот же ключ у uizoom.js), своя заготовка — по ссылке, родная надпись —
    // по памяти LIM_QS; было — три поиска по документу каждый кадр (0,24 мс на круг lenta-4000).
    const own = wmOwnEl?.isConnected ? wmOwnEl : null;
    let body = null;
    /* (стенд 15.12, 700 px): claude.ai переименовал переключатель выезжающего меню — .df-peek-mode-switch больше нет,
       есть [data-compact-mode-switcher]; он же и в шапке открытого меню. Своя надпись — только пока меню свёрнуто (кнопки
       «Скрыть боковую панель» нет): выезжающее меню (≤ 700 px) или «подглядывание». */
    const SB = `${D.uizoom.SHOW_SB}, ${D.hv.HIDE_SB}`;
    const shut = !D.qsAll(SB).some((b) => b.isConnected && b.matches(D.hv.HIDE_SB));
    for (const a of D.qsAll('aside')) if (a.isConnected && a.classList.contains('dframe-sidebar') && (body = a.querySelector(shut ? `${SEL.ownBody}, ${SEL.ownBodyNew}` : SEL.ownBody))) break;
    // надпись, которую пометили сами (wmAll: логотип, опора от кнопки панели), память limQs не видит — смотрим и её
    const need = body && !limQs('[data-app-wordmark]').some((w) => !w.closest('.eo-wm-own')) && !wmMarked.some((w) => w.isConnected && w.hasAttribute('data-app-wordmark'));
    if (!need) { own?.remove(); return; }
    if (own?.parentElement === body) return;
    const el = own || (wmOwnEl = document.createElement('div'));
    if (!own) {
      el.className = 'df-peek-wordmark eo-wm-own';
      el.innerHTML = '<div data-app-wordmark="code" class="inline-flex flex-col items-start" style="gap:4px"><span class="whitespace-nowrap font-voice leading-none text-primary" style="font-weight:500;margin-left:-0.1em;font-optical-sizing:auto;font-variation-settings:\'wght\' 500;font-feature-settings:\'ss01\',\'dlig\'">Code</span></div>';
    }
    body.append(el);
  }
  /* что пишет надпись, каким шрифтом и размером — меню правой кнопки (wmMenu, раздел 53). Ключи — вид вкладки и
     своих тем (LOOK_THEME, «Сохранить тему», раздел 18). Нет ключа — «N% week» родным шрифтом надписи. «Скрыть» — место
     пустое (CSS, раздел 9), но мышь его ловит: правой кнопкой надпись можно вернуть. */
  /* надпись — всегда «N% week» по-английски на обоих языках, проценты слитно («73%»); вариантов текста нет —
     только свой текст (с числом недели справа, если включено «Показывать проценты») и «Скрыть»; размер — шагами (px). */
  const WM_TEXT_KEY = 'darhanio.wm.text'; // 'custom' | 'off'; нет (и прежнее 'claude') — «N% week»
  const WM_CUSTOM_KEY = 'darhanio.wm.custom';
  const WM_FONT_KEY = 'darhanio.wm.font'; // id из PANEL_FONTS (раздел 43), кроме «Как в чате»; нет — родной
  const WM_SIZE_KEY = 'darhanio.wm.size'; // px надписи; нет — 16
  const WM_PCT_KEY = 'darhanio.wm.pct'; // 'on' — у своего текста справа число недели («мой 73%»); нет — без числа
  const WM_MAX = 24;
  const WM_SIZE_DEFAULT = 16;
  const WM_SIZE_MIN = 12;
  const WM_SIZE_MAX = 22;
  const wmCustom = () => String(D.store.lookGet(WM_CUSTOM_KEY) || '').trim().slice(0, WM_MAX);
  const wmMode = () => { const v = D.store.lookGet(WM_TEXT_KEY); return v === 'off' || (v === 'custom' && wmCustom()) ? v : 'week'; };
  const wmFont = () => { const f = D.fonts.pfById(D.store.lookGet(WM_FONT_KEY)); return f?.css ? f : null; };
  const wmSize = () => { const v = String(D.store.lookGet(WM_SIZE_KEY) ?? ''); const n = +v; return /^\d+$/.test(v) && n >= WM_SIZE_MIN && n <= WM_SIZE_MAX ? n : WM_SIZE_DEFAULT; };
  const wmPct = () => D.store.lookGet(WM_PCT_KEY) === 'on';
  // Текст надписи: p — число недели (нет — null: свой текст стоит и без него, «N% week» — нет).
  const wmText = (mode, p) => (mode === 'custom' ? `${wmCustom()}${wmPct() && p != null ? ` ${p}%` : ''}` : p == null ? null : `${p}% week`);
  function wmLook() {
    const off = wmMode() === 'off';
    if (html.hasAttribute('data-eo-wm-off') !== off) html.toggleAttribute('data-eo-wm-off', off);
    const f = wmFont();
    if (f?.file) D.fonts.panelFontLoad();
    if (!f) { if (html.hasAttribute('data-eo-wm-font')) { html.removeAttribute('data-eo-wm-font'); html.style.removeProperty('--eo-wm-font'); } }
    else if (html.dataset.eoWmFont !== f.id || html.style.getPropertyValue('--eo-wm-font') !== f.css) { html.dataset.eoWmFont = f.id; html.style.setProperty('--eo-wm-font', f.css); }
    const s = wmSize();
    const sz = s === WM_SIZE_DEFAULT ? '' : `${s}px`;
    if (html.style.getPropertyValue('--eo-wm-size') !== sz) { if (sz) html.style.setProperty('--eo-wm-size', sz); else html.style.removeProperty('--eo-wm-size'); }
  }
  signal.addEventListener('abort', () => { html.removeAttribute('data-eo-wm-off'); html.removeAttribute('data-eo-wm-font'); html.style.removeProperty('--eo-wm-font'); html.style.removeProperty('--eo-wm-size'); });
  function weekUsage() {
    const wms = wmAll();
    const marks = wms.map(wmSpan).filter(Boolean); // шапка и «подглядывание»; опоры — wmSpan
    // метка прежней копии на невидимой подписи (до) — снять: чёрточки ищут первый span[data-eo-week]
    for (const w of wms) for (const o of w.querySelectorAll(SEL.weekMark)) if (!marks.includes(o)) o.removeAttribute('data-eo-week');
    week = weekInfo();
    // переход Claude → Code без перезагрузки (переключатель в шапке): на /new запрос /usage не шёл, на новой
    // сессии нет кольца — недели нет, и надпись стояла «Code» до таймера (90 с). Есть надпись, нет недели — спросить
    // сейчас (weekFetch сам не чаще раза в 20 с и только на /code).
    if (marks.length && !week) weekFetch();
    if (!marks.length) return weekCorner(); // число в значке меню — и без надписи «Code» (узкое окно)
    if (week) week.five = fiveInfo();
    if (week) week.fiveAt = fiveResetAt();
    wmLook();
    const mode = wmMode();
    // Свой текст стоит и без недели (без числа); «Скрыть» держит надпись на месте (её ловит правая кнопка).
    const text = mode === 'off' ? wmText('week', week ? week.pct : null) || 'Code' : wmText(mode, week ? week.pct : null);
    // Свой текст с числом: текст и число — раздельно (CSS 9: «…» режет только текст, «73%» видно всегда).
    const split = mode === 'custom' && text !== wmCustom() ? { 'data-eo-wm-t': wmCustom(), 'data-eo-wm-n': ` ${week.pct}%` } : null;
    for (const wordmark of marks) {
      if (text && wordmark.getAttribute('data-eo-week') !== text) wordmark.setAttribute('data-eo-week', text);
      if (!text && wordmark.hasAttribute('data-eo-week')) wordmark.removeAttribute('data-eo-week');
      for (const a of ['data-eo-wm-t', 'data-eo-wm-n']) {
        if (split && wordmark.getAttribute(a) !== split[a]) wordmark.setAttribute(a, split[a]);
        if (!split && wordmark.hasAttribute(a)) wordmark.removeAttribute(a);
      }
    }
    weekCorner();
  }
  /* меню свёрнуто — в значке «Показать боковую панель» вместо полоски число
     недели (data-eo-wpct; рамку и число рисует CSS, раздел 9б).: меню открыто — число и в значке «Скрыть боковую панель». */
  /* значок панели — снова родной; число недели — в колонке
     луп, первым, над «+» (раздел 46). */
  /* п. 2:
     число недели — снова в значке боковой панели (оба состояния, как), отдельного «27» в колонке луп нет.
     Нажатие — панель, как у claude.ai; правая кнопка — окошко лимитов (раздел 53), закреплённое. */
  /* WF1 09.12 (Г2 2.10): два поиска по всему документу каждый кадр стоили 0,42 мс на lenta-1000. Помним найденные кнопки
     и их подписи; на кадре — только проверка помнимых (в документе, всё ещё значок панели, та же подпись, метка на месте).
     Полный поиск — когда помнимая пропала или сменила подпись, сменился процент, и не реже раза в 1 с (новая кнопка
     рядом с помнимой — например, «подглядывание»). D.qsAll не годится: его память не сбрасывается по aria-label, а
     «Показать» ↔ «Скрыть боковую панель» — смена подписи той же кнопки. */
  /* Доводка Г2: новая кнопка рядом с помнимой ждала полного поиска «не реже раза в 1 с», а он шёл только на кадре — после
     2.3 кадров в покое нет, и при «подглядывании» новая кнопка стояла без числа до чужого кадра (ревью, проба C: 5,3 с).
     Приход такой кнопки видим по памяти D.qsAll(SB): core/ns.js сбрасывает её, когда пришёл или ушёл узел под селектор, —
     другой массив, значит полный поиск. Подписи помнимых сверяем, как прежде: смену aria-label та память не видит. */
  let wcBtns = [], wcLabels = [], wcList = null, wcPct = null, wcAt = 0, wcOut = 0;
  function weekCorner() {
    const n = week ? Math.round(parseFloat(String(week.pct).replace(',', '.'))) : NaN;
    const pct = Number.isFinite(n) ? String(Math.max(0, Math.min(100, n))) : '';
    const SB = `${D.uizoom.SHOW_SB}, ${D.hv.HIDE_SB}`;
    const now = performance.now();
    const list = D.qsAll(SB);
    // круг 2: и после секунды — пока вне ленты ничего не менялось (D.outN: подписи и узлы кнопок панели там):
    // иначе на длинной ленте раз в секунду два поиска по всему документу.
    if (pct === wcPct && list === wcList && (now - wcAt < 1000 || D.outN === wcOut) && wcBtns.every((b, i) => b.isConnected
      && b.getAttribute('aria-label') === wcLabels[i] && b.matches(SB) && (b.getAttribute('data-eo-wpct') || '') === pct)) return;
    for (const b of document.querySelectorAll('button[data-eo-wpct]')) if (!b.matches(SB) || !pct) b.removeAttribute('data-eo-wpct');
    wcBtns = [...document.querySelectorAll(SB)]; wcLabels = wcBtns.map((b) => b.getAttribute('aria-label')); wcList = list; wcPct = pct; wcAt = now; wcOut = D.outN;
    if (!pct) return;
    for (const b of wcBtns) if (b.getAttribute('data-eo-wpct') !== pct) b.setAttribute('data-eo-wpct', pct);
  }

  /* ───────────── Меню надписи «Текст / Шрифт» (до распила-2 — между разделами 13 и 53) ───────────── */
  // правая кнопка по надписи — своё меню (с Shift/Option — меню Chrome, как у шапки чата).
  addEventListener('contextmenu', (e) => {
    const wm = e.target.closest?.('[data-app-wordmark]');
    if (!wm || e.shiftKey || e.altKey || !wm.querySelector('span[data-eo-week]')) return; // и не прямой ребёнок
    e.preventDefault();
    e.stopImmediatePropagation();
    D.limits.limClose(); // feat/limits-pop.js
    wmMenu(wm, e.clientX, e.clientY);
  }, { capture: true, signal });
  /* Меню надписи: «Текст ›» — «N% week», свой текст (поле, Enter или ✓), «Показывать проценты» (число
     недели справа от своего текста; меняет сразу, меню не закрывает), «Скрыть»; «Шрифт ›» — шрифты Darhanio (PANEL_FONTS
     без «Как в чате»; «Родной» — как у claude.ai); «Размер» — шаги «− число +», как «Размер заголовка» (feat/fonts.js).
     Подменю, стрелки, Esc, щелчок мимо — как у меню шапки чата (подменю D.menu.sub, раздел 16). */
  function wmSet(vals) {
    D.store.lookPut({ ...vals, [D.themes.CUSTOM_ACTIVE]: null }); // своя тема изменена — галочка с неё снимается, как при смене цвета
    weekUsage();
    D.loop.schedule();
  }
  /* Любое «Скрыть» — с видимым «Вернуть» (как «Скрыть линии», 09.12): плашка «Надпись скрыта · Отменить» у надписи 6 с
     (прежний текст и галочка своей темы — как были); потом — «Дополнительно» → «Показать надпись» (themes-svoy.js) или
     правая кнопка по пустому месту надписи. */
  function wmHide(wm) {
    if (wmMode() === 'off') return;
    const at = wm.getBoundingClientRect();
    const was = { [WM_TEXT_KEY]: D.store.lookGet(WM_TEXT_KEY) ?? null, [D.themes.CUSTOM_ACTIVE]: D.store.lookGet(D.themes.CUSTOM_ACTIVE) ?? null };
    wmSet({ [WM_TEXT_KEY]: 'off' });
    D.ui.undoToast(D.t('Надпись скрыта', 'Label hidden'), () => { D.store.lookPut(was); weekUsage(); D.loop.schedule(); }, 6, at);
  }
  const ic = (name) => D.hv.hvIcon(name, 16); // значки — узлами hvIcon: в реестре D.icon их нет; '' — пустое место 16 px
  /* Шаг 8в: оболочка — движок D.menu.open (у точки, якорь — надпись: фокус, стрелки, Esc, щелчок мимо,
     прокрутка), строки — те же. */
  function wmMenu(wm, x, y) {
    D.fonts.panelFontLoad(); // «Source Serif 4» в списке — самим шрифтом
    D.menu.open({ id: 'wm', at: { x, y }, anchor: wm, cls: 'eo-cols-ctx eo-wm-ctx eo-ctx-vetka', label: D.t('Надпись', 'Label'), items: [], build: (m) => wmItems(wm, m) });
  }
  function wmItems(wm, m) {
    const mode = wmMode();
    const wt = wmText('week', week ? week.pct : 'N'); // недели ещё нет — буква на месте числа
    const txt = D.menu.subRow(m, { id: 'wm-text', icon: ic('edit'), label: D.t('Текст', 'Text'), value: () => (mode === 'off' ? D.t('Скрыта', 'Hidden') : mode === 'custom' ? wmText('custom', week ? week.pct : null) : wt),
      sub: [
        { icon: ic('percent'), label: wt, check: () => mode === 'week', run: () => wmSet({ [WM_TEXT_KEY]: null }) },
        { icon: ic('off'), label: D.T.hide, check: () => mode === 'off', run: () => wmHide(wm) },
      ] });
    // Свой текст — поле в том же списке, перед «Скрыть»: Enter или ✓ — записать; пустое — не записываем.
    const own = document.createElement('div');
    own.className = 'eo-ctx-item eo-wm-own-row';
    own.setAttribute('role', 'menuitemradio');
    own.setAttribute('aria-checked', String(mode === 'custom'));
    const mk = D.hv.hvIcon('check', 16);
    mk.classList.add('eo-ctx-mark');
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'eo-wm-input';
    inp.maxLength = WM_MAX;
    inp.placeholder = D.t('Мой текст', 'My text'); // WF1 09.12 (Г2 2.11): правило
    inp.value = D.store.lookGet(WM_CUSTOM_KEY) || '';
    inp.setAttribute('aria-label', D.t('Мой текст надписи', 'My label text'));
    const ok = document.createElement('button');
    ok.type = 'button';
    ok.className = 'eo-wm-ok';
    ok.title = D.t('Поставить (Enter)', 'Set (Enter)');
    ok.setAttribute('aria-label', D.t('Поставить мой текст', 'Set my text'));
    ok.append(D.hv.hvIcon('check', 14));
    const okSync = () => { ok.disabled = !inp.value.trim(); };
    okSync();
    const save = () => {
      const v = inp.value.trim().slice(0, WM_MAX);
      if (!v) { inp.focus(); return; }
      D.menu.shut();
      wmSet({ [WM_TEXT_KEY]: 'custom', [WM_CUSTOM_KEY]: v });
    };
    inp.addEventListener('input', okSync);
    // Набор в поле — не горячие клавиши claude.ai и не стрелки меню; Esc — дальше (закрывает список, как везде).
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') return;
      e.stopPropagation();
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); save(); }
    });
    ok.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); save(); });
    own.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === own || e.target === mk) inp.focus(); });
    own.append(mk, D.hv.hvIcon('edit', 16), inp, ok);
    txt.sub.lastElementChild.before(own);
    /* Число недели у своего текста: «Показывать проценты» — «мой 73%» или «мой». Меняет сразу и меню не
       закрывает (как ряд «Размер» у плитки); текст набран или уже задан — надпись переходит на него. */
    const mark = () => { const s = D.hv.hvIcon('check', 16); s.classList.add('eo-ctx-mark'); return s; };
    const show = document.createElement('button');
    show.type = 'button';
    show.className = 'eo-ctx-item';
    show.setAttribute('role', 'menuitemcheckbox');
    show.setAttribute('aria-checked', String(wmPct()));
    show.append(mark(), ic('open'), D.t('Показывать проценты', 'Show percent'));
    show.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const on = !wmPct();
      const vals = { [WM_PCT_KEY]: on ? 'on' : null };
      const v = inp.value.trim().slice(0, WM_MAX);
      if (v) {
        Object.assign(vals, { [WM_TEXT_KEY]: 'custom', [WM_CUSTOM_KEY]: v });
        for (const b of txt.sub.children) if (b.getAttribute('role') === 'menuitemradio') b.setAttribute('aria-checked', String(b === own));
      }
      wmSet(vals);
      show.setAttribute('aria-checked', String(on));
      const shown = [...txt.row.children].find((c) => c.classList.contains('eo-ctx-val')); // значение у строки «Текст» — вслед за надписью
      if (shown && wmMode() === 'custom') shown.textContent = wmText('custom', week ? week.pct : null);
    });
    own.after(show);
    const fontId = wmFont()?.id || '';
    const fonts = [{ id: '', name: D.t('Родной', 'Native'), css: 'var(--cds-font-voice)' }, ...D.fonts.PANEL_FONTS.filter((f) => f.css)];
    D.menu.subRow(m, { id: 'wm-font', icon: ic('fontA'), label: D.t('Шрифт', 'Font'), value: () => fonts.find((f) => f.id === fontId)?.name || D.t('Родной', 'Native'),
      sub: fonts.map((f) => {
        const nm = document.createElement('span');
        nm.className = 'eo-pf-name';
        nm.textContent = f.name;
        nm.style.fontFamily = f.css; // подпись — самим шрифтом
        return { icon: ic(''), label: nm, check: () => fontId === f.id, run: () => wmSet({ [WM_FONT_KEY]: f.id || null }) };
      }) });
    // Строка «Размер»: − число + (число — px надписи; щелчок по числу — вернуть 16) — как «Размер заголовка» (feat/fonts.js).
    const size = document.createElement('div');
    size.className = 'eo-ctx-item eo-pf-size';
    size.setAttribute('role', 'group');
    size.setAttribute('aria-label', D.t('Размер надписи', 'Label size'));
    const step = document.createElement('span');
    step.className = 'eo-pf-step';
    const sizes = {};
    const sizeSync = () => {
      const s = wmSize();
      sizes.num.textContent = String(s);
      sizes.num.setAttribute('aria-label', D.t(`Размер ${s} — вернуть ${WM_SIZE_DEFAULT}`, `Size ${s}: reset to ${WM_SIZE_DEFAULT}`));
      sizes.minus.setAttribute('aria-disabled', String(s <= WM_SIZE_MIN));
      sizes.plus.setAttribute('aria-disabled', String(s >= WM_SIZE_MAX));
    };
    for (const [id, aria, title, d] of [['minus', D.t('Мельче', 'Smaller'), D.t('Мельче', 'Smaller'), -1], ['num', '', D.t(`Вернуть ${WM_SIZE_DEFAULT}`, `Reset to ${WM_SIZE_DEFAULT}`), 0], ['plus', D.t('Крупнее', 'Larger'), D.t('Крупнее', 'Larger'), 1]]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      b.setAttribute('aria-label', aria);
      b.title = title;
      if (d) b.append(D.hv.hvIcon(d < 0 ? 'minus' : 'plusS', 12)); else b.className = 'eo-pf-num';
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (b.getAttribute('aria-disabled') === 'true') return;
        const s = d ? Math.max(WM_SIZE_MIN, Math.min(WM_SIZE_MAX, wmSize() + d)) : WM_SIZE_DEFAULT;
        wmSet({ [WM_SIZE_KEY]: s === WM_SIZE_DEFAULT ? null : String(s) });
        sizeSync();
      });
      sizes[id] = b;
      step.append(b);
    }
    const sizeName = document.createElement('span');
    sizeName.textContent = D.t('Размер', 'Size');
    size.append(mark(), ic('sizeA'), sizeName, step);
    sizeSync();
    m.append(size);
  }
  // Страница «Использование» claude.ai — как раньше вело нажатие на надпись: настройки, раскрытая «неделя».
  function openUsage() {
    location.hash = 'settings/usage';
    const t0 = Date.now();
    (function open() {
      if (signal.aborted) return;
      const t = document.querySelector('[data-testid="pace-week-toggle"]');
      if (t) { if (t.getAttribute('aria-expanded') === 'false') t.click(); return; }
      if (Date.now() - t0 < 4000) setTimeout(open, 100);
    })();
  }

  Object.defineProperties(D.limits, Object.getOwnPropertyDescriptors({
    WEEKLY, weekFromMeters, get week() { return week; }, get weekApi() { return weekApi; }, orgId, weekFetch,
    ownWordmark, wmAll, wmSpan, WM_TEXT_KEY, WM_CUSTOM_KEY, WM_FONT_KEY, WM_SIZE_KEY, WM_PCT_KEY, weekUsage, openUsage,
  }));
})();
