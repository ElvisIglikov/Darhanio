// feat/context.js — кнопка и окошко контекста, число токенов.
// Пила (tools/pila) из content.js: «2. Кнопка с числом токенов», «6б. Окошко контекста по нажатию на числ…». Часть 1 из 2: порядок действий при загрузке (п. 2.3).
//
// Разделы: 2. Кнопка с числом токенов; 6б. Окошко контекста по нажатию на число и кольцо.
// Стили: css/06-context.css, css/13-context.css, css/18-context.css, css/35-context.css, css/58-context.css.
// Опоры: D.SEL, D.html, D.pct, D.ru, D.signal, D.t, D.unit,
//   feat/limits-pop.js (D.limits.LIM_RIGHT, D.limits.limPut, D.limits.limHtml +3),
//   feat/limits-sys.js (D.limits.sys, D.limits.sysHtml, D.limits.sysPoll +1),
//   feat/context-2.js (D.context.ctxNum, D.context.ctxFetch), feat/limits.js (D.limits.week, D.limits.weekFetch),
//   feat/annot.js (D.annot.outer), feat/dock-2.js (D.dock.railShown), core/loop.js (D.loop.schedule),
//   feat/nav.js (D.nav.toggleRail), kit/toast.js (D.ui.toast), feat/glass.js (D.glass.promptInsert).
// Зовут: feat/context-2.js ×7, feat/limits-sys.js ×3, feat/theme-menu.js ×2, feat/watchdog.js ×2, feat/limits.js ×1,
//   feat/limits-pop.js ×1, feat/dock-2.js ×1, feat/header.js ×1, feat/tiles.js ×1, feat/themes.js ×1,
//   core/store-2.js ×1, feat/themes-svoy.js ×1, feat/themes-cveta.js ×1, feat/themes-menu.js ×1, feat/nav.js ×1,
//   feat/header-2.js ×1, feat/modes.js ×1, feat/fullview.js ×1, feat/ochered.js ×1, feat/ovf.js ×1, feat/sync.js ×1,
//   feat/nav-own.js ×1.
// Отдаёт D.context: sessionId, activityButton, readContext, tokenButton, ringButton, numRu, ctxPop, CTX_HIT, ctxSync,
//   ctxClose.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - число токенов справа у кольца; числа нет или 0 — кнопки нет. Кольцо — заполнение контекста
//     до порога автосжатия, а не недельный лимит: кнопку claude.ai не трогаем, её рисунок прячем и кладём свой (CSS 22).
//   - нажатие на число и кольцо — своё компактное окошко контекста (раздел 6б), из него «Подробнее» — в
//     «Панель активности»; «Сжать» и «Автосжатие» — ссылками, «свободно» — до целых тысяч.
//   - порог автосжатия страница не знает (он в ~/.claude/settings.json): свой выбор, darhanio.autoCompact, по
//     умолчанию 300 тыс.; поменять по-настоящему — просьба к Claude в пустое поле (ctxInsert), шлёт человек.
// Камни:
//   - язык числа — язык claude.ai (D.ru), не браузера; страница приходит с lang="en-US" и русеет позже, а число
//     записано на языке своего мига — единицы переводятся при каждом показе в обе стороны («248.3K» ↔ «248,3 тыс.»,
//     ).
//   - кольцо — только у поля основного чата: у бокового claude.ai (⌘;) своё поле и своё кольцо. Родную полоску
//     не показываем никогда: в новом чате числа нет — кольцо пустое, 0 % — только обод.
//   - /compact работает только с начала поля: черновик не трогаем, вставляем только в пустое поле.
// Проверка: tools/test/zones/limity/; подробно — docs/resheniya/limity.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal } = D;

  /* ───────────── 2. Кнопка с числом токенов ─────────────
     Два источника: «Панель активности» claude.ai, пока она открыта на экране ([data-rail-context-summary],
     например «237,2 тыс. / 400 тыс.»), и запрос сессии, которым её заполняет сама страница (раздел 7, ctxFetch).
     Последнее увиденное число помним для каждой сессии (localStorage darhanio.ctx.<session>). */

  const sessionId = () => location.pathname.match(/session_[\w-]+/)?.[0];
  const ctxKey = () => `darhanio.ctx.${sessionId()}`;
  const activityButton = () =>
    document.querySelector('.epitaxy-titlebar button[aria-label="Панель активности"], .epitaxy-titlebar button[aria-label="Activity panel"]');

  function readContext() {
    const el = document.querySelector('[data-rail-context-summary]');
    const id = sessionId();
    if (!el || !id) return;
    const text = el.textContent.trim();
    const n = tokenCount(text, NaN); // «1,2 млн» и «1.2M» — 1200 тысяч, пустая строка не затирает прежнее число
    if (!Number.isFinite(n)) return;
    let old = null; // своё сохранённое, не число кольца claude.ai (ctxSaved)
    try { old = JSON.parse(localStorage.getItem(ctxKey()) || 'null'); } catch { old = null; }
    const same = old?.text === text;
    // Для «1.2M» у API есть точное число тысяч. Сохраняем его, но исправляем ноль старой версии.
    const k = same && old.k > 0 ? old.k : Math.floor(n / 1000);
    const pct = el.getAttribute('data-rail-context-pct') ?? (same ? old.pct : null);
    if (same && old.k === k && old.pct === pct) return;
    localStorage.setItem(ctxKey(), JSON.stringify({ k, text, pct, at: Date.now() }));
  }

  // число токенов у русского
  // человека — «тыс.», не «K» (чек-лист: «не все понимают»). — язык числа — язык claude.ai (D.ru), не браузера: на английском claude.ai — «246K», как у самого Claude.
  // Камень остаётся: claude.ai отдаёт страницу с lang="en-US" и ставит русский позже, а число записано в
  // хранилище в тот миг (ctxFetch) или снято с «Панели активности» на её языке — поэтому единицы переводим при каждом
  // показе в обе стороны («248.3K» ↔ «248,3 тыс.»), а не при записи.
  const numRu = () => D.ru();
  const unitsRu = (s) => (numRu()
    ? s.replace(/(\d)\.(\d)/g, '$1,$2').replace(/\s*(?:K\b|тыс\.?)/gi, D.unit('', 'тыс.')).replace(/\s*(?:M\b|млн\.?)/gi, D.unit('', 'млн'))
    : s.replace(/(\d),(\d)/g, '$1.$2').replace(/\s*тыс\.?/gi, D.unit('', 'K')).replace(/\s*млн\.?/gi, D.unit('', 'M')));

  // Подпись как на самой странице, только без дробной части: «154,8 тыс. / 400 тыс.» → «154 тыс.»
  // (по-английски «154K», слитно, как у Claude; пробел — D.unit). Дробь оставляем у маленьких чисел: «1,2 млн».
  function shortLabel(text) {
    const used = unitsRu(text).split('/')[0].trim();
    const m = used.match(/^([\d\s]+)(?:([,.])(\d+))?\s*(.*)$/);
    if (!m) return used;
    const int = m[1].replace(/\s/g, '');
    const frac = m[3] && int.length < 2 ? m[2] + m[3] : '';
    return m[4] ? D.unit(int + frac, m[4]) : int + frac;
  }

  // «274 тыс. / 400 тыс.» → 274000; «1,2 млн» → 1200000; «950» → 950.
  function tokenCount(text, fallback = 0) {
    const used = text.split('/')[0].trim();
    const n = parseFloat(used.replace(/\s/g, '').replace(',', '.'));
    if (Number.isNaN(n)) return fallback;
    return n * (/млн|m/i.test(used) ? 1e6 : /тыс|k/i.test(used) ? 1e3 : 1);
  }

  function tokenButton() {
    const prompt = document.querySelector(SEL.prompt);
    // кольцо — до поиска модели: модель появилась позже кольца или сменила подпись — полоска claude.ai всё равно под ним.
    const ring = ringButton();
    const saved = ctxNow(ring);
    // Числа нет или оно 0 (сессия только началась) — кнопку не показываем совсем.
    const tokens = saved ? tokenCount(saved.text) : 0;
    const empty = tokens === 0;
    // Подсветка по размеру контекста: от 200 тыс. — бледно-жёлтый, от 300 тыс. — бледно-красный,
    // от 500 тыс. — ярко-красный (CSS, раздел 16).
    const level = tokens >= 500000 ? 'max' : tokens >= 300000 ? 'high' : tokens >= 200000 ? 'warn' : ''; // по числу токенов, не по % от порога
    contextRing(ring, empty ? null : saved, level);
    const model = prompt && (prompt.querySelector(SEL.modelBtn)
      || [...prompt.querySelectorAll('button[aria-label]')].find((b) => /^(Модель|Model)/.test(b.getAttribute('aria-label'))));
    if (!model) return;
    let btn = prompt.querySelector('.eo-tokens');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `${model.className} eo-tokens`;
      btn.innerHTML = '<span class="eo-tokens-num"></span>';
      // Нажимает сам человек: окошко контекста (раздел 6б), из него «Подробнее» — «Панель активности».
      btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); ctxToggle(); });
    }
    // Число — справа, рядом с кольцом; кольца нет — после «Opus 5.5».
    const anchor = ring && D.annot.outer(ring, ring.closest('[data-size][data-touch-size]'));
    if (anchor) { if (btn.nextElementSibling !== anchor) anchor.before(btn); }
    else if (btn.previousElementSibling !== model) model.after(btn);

    if (btn.hasAttribute('data-eo-empty') !== empty) btn.toggleAttribute('data-eo-empty', empty);
    const label = saved ? shortLabel(saved.text) : '';
    const num = btn.querySelector('.eo-tokens-num');
    if (num.textContent !== label) num.textContent = label;
    const pct = saved?.pct;
    const title = saved
      ? `${D.t('Контекст', 'Context')}: ${unitsRu(saved.text)}${pct != null && pct !== '' ? ` (${D.pct(pct)})` : ''}`
      : D.t('Открыть контекст', 'Open context');
    if (btn.dataset.eoTip !== title) btn.dataset.eoTip = title; // подсказка как у родных (kit/toast.js)
    const aria = `${D.t('Токены контекста', 'Context tokens')}: ${saved ? label : D.t('неизвестно', 'unknown')}`;
    if (btn.getAttribute('aria-label') !== aria) btn.setAttribute('aria-label', aria);
    if ((btn.getAttribute('data-eo-level') || '') !== level) level ? btn.setAttribute('data-eo-level', level) : btn.removeAttribute('data-eo-level');
    const pressed = ctxPop || D.dock.railShown() ? 'true' : 'false';
    if (btn.getAttribute('aria-pressed') !== pressed) btn.setAttribute('aria-pressed', pressed);
  }

  /* Кольцо внизу справа показывает заполнение контекста, а не недельный лимит (он и так слева вверху, «6% week»).
     весь круг — порог из «Панели активности» («173,3 тыс. / 400 тыс.» → 43 %),
     цвет — как у числа токенов. Кнопку claude.ai не трогаем: прячем её рисунок и кладём поверх свой
     (CSS, раздел 22). Нажатие открывает своё окошко контекста (ниже). */
  // Нажатие на кольцо открывает окошко контекста (раздел 6б; до того — «Панель активности», 03.12.2026),
  // а не окно claude.ai с лимитами. Только когда кольцо уже наше: у кнопки с полоской claude.ai — всегда (и пустое),
  // у прежней «Использование» — когда есть число.
  for (const type of ['pointerdown', 'mousedown', 'click']) {
    addEventListener(type, (e) => {
      const r = e.target.closest?.('.epitaxy-prompt button:has(> .eo-ring)');
      if (!r || !e.isTrusted) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (type === 'click') ctxToggle();
    }, { capture: true, signal });
  }
  /* Кольцо в поле ввода (r17-koltso, 12.12): claude.ai рисует в нём контекст — «Контекстное окно» / «Context window»,
     полоска data-testid="composer-context-meter"; прежняя кнопка лимита — «Использование: …» / «Usage: …» (полоски нет,
     claude.ai выбирает вид сам). Ищем по полоске, без неё — по названию (с 13.12 claude.ai зовёт её и «Контекст: …»). */
  D.SEL.add('context', { ringMeter: '[data-testid="composer-context-meter"]', modelBtn: 'button[data-testid="epitaxy-cds-model-selector"]' });
  const RING_LABEL = /^(Использование|Usage|Контекстное окно|Context window|Контекст:|Context\s+\d)/;
  // Кольцо поля основного чата: у бокового claude.ai (⌘;) своё поле — раньше в DOM, его кольцо не наше.
  const ringButton = () => document.querySelector(`.epitaxy-prompt:not(${SEL.sideChat} *) button:has(${SEL.ringMeter})`)
    || [...document.querySelectorAll(`.epitaxy-prompt:not(${SEL.sideChat} *) button[aria-label]`)].find((b) => RING_LABEL.test(b.getAttribute('aria-label')));
  /* в только что созданном чате нашего числа ещё нет (запрос сессии
     не ответил, «Панель активности» не открывали) — кольцо снималось, и в строке оставалась родная полоска claude.ai
     (composer-context-meter: капсула 24×10 с синей точкой — похожа на переключатель), а «30 тыс.» пропадало. claude.ai
     пишет число в название кнопки («Контекст: 30,1 тыс. / 1 млн (3%)», «Context 30.1K / 1M (3%)») — пока своего нет,
     берём его. Только у кнопки с полоской: у прежней «Использование: …» в названии недельный лимит, не контекст.
     Процент в скобках — не обязателен («(<1%)», «(0,5 %)», без скобок): долю кольцо считает само (ctxLimit). */
  const RING_CTX = /(\d[\d\s.,]*(?:тыс\.?|млн|[KM])?)\s*\/\s*(\d[\d\s.,]*(?:тыс\.?|млн|[KM])?)(?:\s*\(\D*(\d+(?:[.,]\d+)?)\s*%\))?/i;
  function ringCtx(ring) {
    if (!ring?.querySelector(SEL.ringMeter)) return null;
    const m = (ring.getAttribute('aria-label') || '').replace(/\u00a0/g, ' ').match(RING_CTX);
    if (!m) return null;
    const text = `${m[1].trim()} / ${m[2].trim()}`;
    const max = tokenCount(m[2]);
    return { text, pct: m[3] ? m[3].replace(',', '.') : String(max ? Math.round(tokenCount(text) / max * 100) : 0) };
  }
  // Число для строки и окошка: своё (localStorage); нет его или в нём 0 (запрос ответил до первого хода), а у claude.ai
  // в названии кольца больше нуля — число claude.ai.
  function ctxNow(ring) {
    let own = null;
    try { own = JSON.parse(localStorage.getItem(ctxKey()) || 'null'); } catch { own = null; }
    if (typeof own?.text !== 'string') own = null; // повреждённая запись — как нет числа
    if (own && tokenCount(own.text) > 0) return own;
    const cl = ringCtx(ring);
    return cl && tokenCount(cl.text) > 0 ? cl : own || cl;
  }
  const RING_R = 7;
  const RING_LEN = 2 * Math.PI * RING_R;
  function contextRing(ring, saved, level) {
    if (!ring) return;
    let svg = ring.querySelector(':scope > .eo-ring');
    // Родную полоску не показываем никогда: числа нет и у claude.ai — кольцо пустое; без полоски (прежняя
    // кнопка «Использование») — рисунок claude.ai, как было.
    if (!saved && !ring.querySelector(SEL.ringMeter)) { if (svg) svg.remove(); return; }
    const limit = saved ? ctxLimit(saved) : 0; // до порога автосжатия (раздел 6б)
    const pct = !saved ? 0 : Math.max(0, Math.min(100, limit ? (tokenCount(saved.text) / limit) * 100 : parseFloat(saved.pct) || 0));
    if (!svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'eo-ring');
      svg.setAttribute('viewBox', '0 0 20 20');
      svg.setAttribute('aria-hidden', 'true');
      svg.innerHTML = `<circle class="eo-ring-track" cx="10" cy="10" r="${RING_R}"/><circle class="eo-ring-fill" cx="10" cy="10" r="${RING_R}" stroke-dasharray="${RING_LEN}"/>`;
      ring.append(svg);
    }
    const off = String(Math.round(RING_LEN * (1 - pct / 100) * 100) / 100);
    const fill = svg.querySelector('.eo-ring-fill');
    if (fill.getAttribute('stroke-dashoffset') !== off) fill.setAttribute('stroke-dashoffset', off);
    // 0 % — дуги нет совсем (круглые концы остатка рисовали точку сверху), только обод.
    if (svg.hasAttribute('data-eo-zero') !== !(pct > 0)) svg.toggleAttribute('data-eo-zero', !(pct > 0));
    if ((svg.getAttribute('data-eo-level') || '') !== level) level ? svg.setAttribute('data-eo-level', level) : svg.removeAttribute('data-eo-level');
  }

  /* ───────────── 6б. Окошко контекста по нажатию на число и кольцо ─────────────
     про /compact: «где-то вот там справа должен быть вызов».
     Было (03.12): нажатие открывало «Панель активности» целиком. Теперь — маленькое окошко над кольцом, в стиле окошка
     лимитов (раздел 53, тот же графит): сколько занято из окна и %, полоса цветом кольца; «Сжать» — /compact в поле
     ввода (не отправляем — отправляет человек); «Подробнее» — та самая «Панель активности». Повторное нажатие, Esc,
     щелчок мимо, уход со вкладки — закрывают.
     Окошко стало виджетом: сверху контекст, под ним свёрнутые строки лимитов
     (limHtml(true), раздел 53), блок «Процессор и оперативка» (sysHtml, раздел 53б), внизу (было до) Clawd (клик —
     другая) и «Сжать», «Подробнее».: «Сжать» и строка «Автосжатие» — ссылки «сжать» и «автосжатия» в карточке
     контекста, «Разрешить» — маленькая в ряду (раньше — с Clawd). Части пишутся каждая по своей подписи.: Clawd в виджете лишний — убран (ряд .eo-cw-act); человечек остаётся в ленте и в окошке лимитов.
     Класс — eo-cw, не eo-ctx: eo-ctx у меню плиток (раздел 16), их общие закрывалки снимали бы и виджет. */
  let ctxPop = null;
  const CTX_HIT = '.epitaxy-prompt :is(.eo-tokens, button:has(> .eo-ring))';
  const ctxSaved = () => ctxNow(ringButton());
  /* Порог автосжатия. Страница порога не знает (он в ~/.claude/settings.json, autoCompactWindow) —
     свой выбор в Darhanio, по умолчанию 300 тыс.; полоса, кольцо и «свободно» считают до него (не больше окна модели).
     Строка «Автосжатие» в виджете раскрывает, где порог меняется по-настоящему, и выбор порога здесь. */
  const AC_KEY = 'darhanio.autoCompact';
  const AC_CHOICES = [200000, 300000, 400000, 500000];
  let ctxAcOpen = false;
  // 21:46 и 22:05: раскрытая строка — «советуем 300 тыс.» и пороги; нажатие на порог ставит его здесь
  // и вставляет в поле ввода просьбу к Claude поменять порог — отправляет человек. Путей и ключей на экране нет.
  // Объявлены функциями: кольцо (раздел 6) зовёт их и до этой строки — константы здесь ещё недоступны.
  function acWindow() { let v = 0; try { v = parseInt(localStorage.getItem('darhanio.autoCompact'), 10); } catch {} return v >= 10000 ? v : 300000; }
  function ctxLimit(s) { const max = s ? tokenCount(s.text.split('/')[1] || '') : 0; return max ? Math.min(max, acWindow()) : acWindow(); }
  function ctxAcHtml() {
    const ru = D.ru();
    const ac = acWindow();
    const n = (x) => D.context.ctxNum(x, ru);
    // строки «Автосжатие › 300 тыс.»
    // нет — выбор раскрывает ссылка «автосжатия» в строке «Осталось N до автосжатия» (ctxHtml).
    if (!ctxAcOpen) return '';
    const opts = AC_CHOICES.map((x) => `<button type="button" class="eo-cw-aco" data-ac="${x}" aria-checked="${x === ac}" title="${ru ? `Автосжатие на ${n(x)}` : `Auto-compact at ${n(x)}`}">${x / 1000}</button>`).join('');
    return `<div class="eo-cw-acp"><div class="eo-cw-acr"><span>${ru ? 'Советуем' : 'We suggest'} ${n(300000)}</span>${opts}</div></div>`;
  }
  function ctxHtml() {
    const s = ctxSaved();
    const ru = D.ru();
    const used = s ? tokenCount(s.text) : 0;
    const max = s ? ctxLimit(s) : 0;
    const pct = max ? Math.max(0, Math.min(100, (used / max) * 100)) : parseFloat(s?.pct) || 0;
    const level = used >= 500000 ? 'max' : used >= 300000 ? 'high' : used >= 200000 ? 'warn' : '';
    const m = s ? shortLabel(s.text).match(/^([\d.,]+)\s*(.*)$/) : null;
    const of = s ? D.context.ctxNum(max, numRu()) : ''; // единица — как у числа слева (shortLabel)
    // «свободно 281 тыс.», не «281,9 тыс.» («Не надо до девятых писать, округляй»): вниз до целых тысяч.
    const free = Math.max(0, max - used);
    const left = max ? D.context.ctxNum(free >= 1000 && free < 999950 ? Math.floor(free / 1000) * 1000 : free, ru) : '';
    const esc = (x) => String(x).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    // «подробнее›» — в заголовке контекста (21:46): % — сразу за «Контекст»,
    // «сжать» — тихая ссылка справа от «/ 300 тыс.», «автосжатия» — ссылка на выбор порога (ctxAcHtml).
    const acLink = (word) => `<button type="button" class="eo-cw-link" data-act="ac" aria-expanded="${ctxAcOpen}" title="${ru ? 'Порог автосжатия' : 'Auto-compact threshold'}">${word}</button>`;
    return `<div class="eo-lim-c eo-ctx-c"><div class="eo-lim-l"><span>${ru ? 'Контекст' : 'Context'}</span>`
      + `${s ? `<span class="eo-ctx-pct">${D.pct(Math.round(pct))}</span>` : ''}`
      + `<button type="button" class="eo-cw-more" data-act="more" title="${ru ? 'Панель активности' : 'Activity panel'}">${ru ? 'подробнее' : 'details'}${D.limits.LIM_RIGHT}</button></div>`
      + `<div class="eo-lim-h${s ? '' : ' eo-lim-sub'}"${level ? ` data-eo-level="${level}"` : ''}><b>${m ? esc(m[1]) : '—'}</b>${m && m[2] ? `<i>${esc(D.unit('', m[2]))}</i>` : ''}`
      + `${of ? `<i class="eo-ctx-of">&nbsp;/ ${esc(of)}</i>` : ''}`
      + `<button type="button" class="eo-cw-link eo-cw-cmp" data-act="compact" title="${ru ? 'Вставить команду сжатия' : 'Insert compact command'}">${ru ? 'сжать' : 'compact'}</button></div>`
      + `<div class="eo-lim-bar"${level ? ` data-eo-level="${level}"` : ''}>${s && pct > 0 ? `<i style="width:${Math.round(pct * 10) / 10}%"></i>` : ''}</div>`
      + `<div class="eo-lim-n">${s ? (used >= max ? (ru ? `Порог ${acLink('автосжатия')} пройден — нажмите «сжать»` : `${acLink('Auto-compact')} threshold passed — press “compact”`) : (ru ? `Осталось ${esc(left)} до ${acLink('автосжатия')}` : `${esc(left)} left before ${acLink('auto-compact')}`)) : (ru ? 'Число появится, когда откроете «подробнее»' : 'Open “details” to get the number')}</div></div>`;
  }
  function ctxPlace() {
    const btns = [...document.querySelectorAll(CTX_HIT)].filter((b) => b.checkVisibility());
    if (!btns.length) return false;
    const rs = btns.map((b) => b.getBoundingClientRect());
    const top = Math.min(...rs.map((r) => r.top));
    const right = Math.max(...rs.map((r) => r.right));
    const w = ctxPop.offsetWidth, h = ctxPop.offsetHeight;
    const left = `${Math.round(Math.max(8, Math.min(right - w, innerWidth - w - 8)))}px`;
    const y = `${Math.round(Math.max(8, top - h - 8))}px`;
    if (ctxPop.style.left !== left) ctxPop.style.left = left;
    if (ctxPop.style.top !== y) ctxPop.style.top = y;
    return true;
  }
  function ctxSync() {
    if (!ctxPop) return;
    if (!ctxPlace()) { ctxClose(); return; } // кольцо пропало (ушли из сессии, поле спрятано) — и окошко с ним
    const [top, ac, grid, box] = ctxPop.children;
    D.limits.limPut(top, ctxHtml());
    D.limits.limPut(ac, ctxAcHtml());
    D.limits.limPut(grid, D.limits.week ? D.limits.limHtml(true) : ''); // недели ещё нет (ответ /usage не пришёл) — без строк лимитов
    D.limits.limPut(box, D.limits.sys.granted ? D.limits.sysHtml() : ''); // права нет — блока нет («Разрешить» — в окошке лимитов)
    ctxPlace();
  }
  function ctxOpen() {
    if (ctxPop) return;
    if (D.limits.lim) D.limits.limClose();
    ctxPop = document.createElement('div');
    ctxPop.className = 'eo-lim eo-cw';
    ctxPop.setAttribute('role', 'dialog');
    ctxPop.setAttribute('aria-label', D.t('Контекст', 'Context'));
    ctxPop.addEventListener('pointerdown', (e) => e.stopPropagation());
    ctxPop.addEventListener('click', (e) => {
      e.stopPropagation();
      const pick = e.target.closest?.('.eo-cw-aco')?.dataset.ac;
      if (pick) { // порог здесь (кольцо — тоже до него) и просьба к Claude в поле ввода
        try { localStorage.setItem(AC_KEY, pick); } catch {}
        const ru = D.ru();
        const num = `${pick / 1000} 000`;
        ctxInsert(ru ? `Поставь автосжатие на ${num} токенов: autoCompactWindow в ~/.claude/settings.json`
          : `Set auto-compact to ${pick / 1000},000 tokens: autoCompactWindow in ~/.claude/settings.json`);
        D.loop.schedule();
        return;
      }
      const act = e.target.closest?.('[data-act]')?.dataset.act;
      if (act === 'more') { ctxClose(); if (!D.dock.railShown()) D.nav.toggleRail(); }
      else if (act === 'compact') ctxCompact();
      else if (act === 'ac') { ctxAcOpen = !ctxAcOpen; ctxSync(); }
    });
    ctxPop.innerHTML = '<div class="eo-cw-top"></div><div class="eo-cw-ac"></div><div class="eo-lim-g"></div><div class="eo-sys"></div>';
    document.body.append(ctxPop);
    ctxSync();
    D.limits.limTick();
    D.limits.sysPoll();
    D.context.ctxFetch(); // число свежее; пришёл ответ — schedule() → update() → ctxSync()
    D.limits.weekFetch(); // лимиты свежие
    D.loop.schedule(); // aria-pressed у кнопки с числом
  }
  function ctxClose() {
    if (!ctxPop) return;
    ctxPop.remove();
    ctxPop = null;
    ctxAcOpen = false;
    D.limits.popIdle();
    D.loop.schedule();
  }
  // «Сжать»: /compact в пустое поле ввода, фокус — в поле; Enter жмёт человек. Команда работает только с начала поля,
  // поэтому черновик не трогаем: в поле уже есть текст — говорим об этом и ничего не вставляем.
  // Так же — просьба про автосжатие (ctxInsert): черновик не трогаем, вставляем только в пустое поле.
  const ctxCompact = () => ctxInsert('/compact');
  async function ctxInsert(text) {
    ctxClose();
    const ed = document.querySelector(`${SEL.prompt} [contenteditable="true"]`);
    if (!ed) { D.ui.toast(D.t('Поле ввода не найдено', 'Message box not found')); return; }
    const cur = ed.textContent.trim();
    if (cur === text) { ed.focus(); return; }
    if (cur) { ed.focus(); D.ui.toast(D.t('В поле уже есть текст — вставлю в пустое поле', 'The message box must be empty to insert this'), 3200); return; }
    if (!(await D.glass.promptInsert(text))) D.ui.toast(D.t('Не получилось вставить в поле ввода', 'Couldn’t paste into the message box'));
  }
  function ctxToggle() { if (ctxPop) ctxClose(); else ctxOpen(); }
  D.context = {
    sessionId, activityButton, readContext, tokenButton, ringButton, numRu, get ctxPop() { return ctxPop; }, CTX_HIT,
    ctxSync, ctxClose,
  };
})();
