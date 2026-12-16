// feat/context-2.js — кнопка и окошко контекста, число токенов.
// Пила (tools/pila) из content.js: «6б. Окошко контекста по нажатию на числ…», «7. Число токенов обновляем незаметно». Часть 2 из 2: порядок действий при загрузке (п. 2.3).
//
// Разделы: 7. Число токенов обновляем незаметно.
// Стили: css/06-context.css, css/13-context.css, css/18-context.css, css/35-context.css, css/58-context.css.
// Опоры: D.html, D.onStart, D.signal, D.unit,
//   feat/context.js (D.context.ctxPop, D.context.CTX_HIT, D.context.ctxClose +4),
//   feat/dock-2.js (D.dock.railOpen, D.dock.railShown), kit/overlay.js (D.overlay.add),
//   feat/nav.js (D.nav.toggleRail), kit/api.js (D.api.session), core/loop.js (D.loop.schedule),
//   feat/dock.js (D.dock.sideOpen).
// Зовут: feat/context.js ×2, feat/annot.js ×1, feat/viewer.js ×1, feat/viewer-6.js ×1, feat/watchdog.js ×1,
//   feat/nav.js ×1, feat/html-tiles.js ×1, feat/dock-tablet.js ×1.
// Отдаёт D.context: peeking, pointerDown, dirty, harvestDirty, wait, ctxNum, ctxFetch.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - число токенов у кольца контекста обновляем незаметно, само.
//   - «% week» обновляется при возврате на вкладку и по таймеру 90 с.
// Камни:
//   - токены — `GET /v1/code/sessions/<id>` → external_metadata.context_usage (ctxFetch, 782e9f5; запрос и разбор —
//     D.api.session в kit/api.js, шаг 5): не чаще раза в 15 с и только при переменах ленты; сбой — повтор
//     через 15 с.
//   - ответ после смены чата: пишем в darhanio.ctx.<id> своей сессии, ok — только если ctxApi.id === id; «текущий
//     чат» после await не читать.
//   - peekTimer снимается по abort: после автообновления таймер старой копии иначе тикал бы вечно (feedef0).
// Проверка: tools/test/zones/limity/; подробно — docs/resheniya/limity.md.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  // Щелчок мимо — закрыть (по числу и кольцу — их обработчики нажатия, это переключатель).
  addEventListener('pointerdown', (e) => {
    if (D.context.ctxPop && !D.context.ctxPop.contains(e.target) && !e.target.closest?.(D.context.CTX_HIT)) D.context.ctxClose();
  }, { capture: true, signal });
  // Esc закрывает окошко и дальше не идёт: в поле ввода Esc у claude.ai мог бы остановить ответ. Разбор — общий D.overlay
  // (kit/overlay.js; шаг 8д: был свой слушатель keydown), из поля ввода тоже (field). D.onStart — kit/overlay.js
  // ниже по манифесту.
  D.onStart(() => signal.addEventListener('abort', D.overlay.add({ id: 'kontekst', prio: 2061, el: () => D.context.ctxPop, isOpen: () => !!D.context.ctxPop, field: () => true, close: () => D.context.ctxClose() })));
  addEventListener('blur', () => setTimeout(() => { if (D.context.ctxPop && !D.context.ctxPop.contains(document.activeElement)) D.context.ctxClose(); }, 0), { signal });
  /* WF1 09.12 (Г2 2.1): по abort — ctxClose(), а не только remove(): ctxPop обнуляется, и popOpen() в limits.js больше не
     видит открытый виджет (иначе sysPoll и минутный тик старой копии перевзводили себя). Ловушка: ctxClose() зовёт
     D.limits.popIdle() и D.loop.schedule() умершей копии — безопасно: popIdle только снимает таймеры, update() выходит
     по signal.aborted. */
  signal.addEventListener('abort', () => D.context.ctxClose());

  // Человек нажал «Панель активности» в шапке: панель открыта (спрятана) → только показываем или прячем.
  addEventListener('click', (e) => {
    if (!e.isTrusted || !e.target.closest?.('.epitaxy-titlebar button[aria-label="Панель активности"], .epitaxy-titlebar button[aria-label="Activity panel"]')) return;
    if (!D.dock.railOpen()) { html.classList.add('eo-rail-show'); return; } // закрыта — пусть откроется как обычно, видимой
    e.preventDefault();
    e.stopImmediatePropagation();
    D.nav.toggleRail();
  }, { capture: true, signal });

  /* ───────────── 7. Число токенов обновляем незаметно ─────────────
     число должно быть свежим без нажатий. Раз в 15 с, если в чате что-то
     поменялось (и сразу при заходе в сессию), спрашиваем его тем же запросом, которым claude.ai грузит сессию
     и заполняет «Панель активности»: GET /v1/code/sessions/<id> → external_metadata.context_usage (только
     чтение, ctxFetch). Так число есть и в bridge-сессии без связи с Маком (там раздел «Context» панели пуст),
     и при закрытой правой панели (06.12.2026).
     Запасной путь, пока запрос не отвечает (peekContext): на долю секунды открываем «Панель активности»
     спрятанной (CSS, раздел 11), читаем число и закрываем. Панель при этом забирает фокус, поэтому: только при
     открытой правой панели (там она всплывает поверх и ничего не сдвигает), только если человек 4 с ничего не
     печатал и не держит кнопку мыши, а фокус (и курсор в поле ввода) сразу возвращаем на место. */
  let peeking = false;
  let lastPeek = 0;
  let lastInput = 0;
  let pointerDown = false;
  let dirty = true;
  let harvestDirty = true; // лента чата менялась с прошлого сбора плиток HTML (hvTileHarvest)
  addEventListener('keydown', (e) => { if (e.isTrusted) lastInput = Date.now(); }, { capture: true, signal });
  addEventListener('pointerdown', (e) => { if (e.isTrusted) { pointerDown = true; lastInput = Date.now(); } }, { capture: true, signal });
  addEventListener('pointerup', () => { pointerDown = false; }, { capture: true, signal });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // «212,3 тыс.» / «212.3K», «1,2 млн» / «1.2M», «950» — как пишет сама панель, на языке страницы.
  function ctxNum(n, ru) {
    if (n < 1000) return String(Math.round(n));
    const big = n >= 999950; // 999 960 — уже «1M», не «1000K»
    let v = String(Math.round(n / (big ? 1e5 : 100)) / 10); // 1150 → 1,2 тыс., без округления двоичного 1,15 вниз
    if (ru) v = v.replace('.', ',');
    return D.unit(v, big ? (ru ? 'млн' : 'M') : (ru ? 'тыс.' : 'K'));
  }
  let ctxApi = { id: null, at: 0, ok: false };
  async function ctxFetch() {
    const id = D.context.sessionId();
    if (signal.aborted || !id || document.visibilityState !== 'visible') return;
    const now = Date.now();
    if (ctxApi.id === id && !((dirty || !ctxApi.ok) && now - ctxApi.at >= 15000)) return;
    ctxApi = { id, at: now, ok: ctxApi.id === id && ctxApi.ok }; // пока ждём ответа — прошлый успех в силе, панель не трогаем
    const request = ctxApi; // за время ответа могли снова открыть тот же чат или повторить запрос
    dirty = false; // перемены в ленте за время запроса снова поднимут флаг — через 15 с спросим ещё
    try {
      // Запрос и разбор — D.api.session (kit/api.js, шаг 5): не 2xx (429 тоже), офлайн, битый ответ — null; нет
      // числа (пусто, не число, max ≤ 0) — context: null. Ответ на прежний запрос или после выключения копии — мимо.
      const s = await D.api.session(id);
      if (signal.aborted || ctxApi !== request) return;
      if (!s?.context) throw 0; // сбой или нет числа — не затираем прежнее нулём, повтор через 15 с
      const { used, max } = s.context;
      const ru = D.context.numRu(); // язык claude.ai в этот миг; показ переводит единицы заново (context.js unitsRu)
      const text = `${ctxNum(used, ru)} / ${ctxNum(max, ru)}`;
      const key = `darhanio.ctx.${id}`;
      try {
        const old = JSON.parse(localStorage.getItem(key) || 'null');
        const k = Math.floor(used / 1000), pct = String(Math.round(used / max * 100));
        if (!old || old.text !== text || old.k !== k || old.pct !== pct) {
          localStorage.setItem(key, JSON.stringify({ k, text, pct, at: Date.now() }));
        }
      } catch {}
      ctxApi.ok = true;
      /* Ловушка (WF1 09.12, Г2 2.4): этот кадр не только показывает свежее число — он же страховка для перемен, которых
         наблюдатели не видят (class и data-mode на <html>, медиазапросы, шрифты, тень — опись 2.0 в
         plans/wf1-1209/gruppa-wf1-fichi.md). Убирать — только по той описи. Но он не регулярный: запрос идёт лишь
         после перемены ленты (dirty) или сбоя и не чаще раза в 15 с, на вкладке без сессии и на скрытой — никогда;
         в покое без перемен в чате этого кадра нет. */
      D.loop.schedule();
    } catch {
      if (!signal.aborted && ctxApi === request) { ctxApi.ok = false; dirty = true; }
    }
  }

  async function peekContext() {
    if (ctxApi.ok && ctxApi.id === D.context.sessionId()) return; // число даёт запрос — панель не трогаем
    const b = D.context.activityButton();
    if (!b || peeking || !dirty || D.dock.railOpen() || D.dock.railShown() || !D.dock.sideOpen() || document.hidden || pointerDown) return;
    if (Date.now() - lastPeek < 15000 || Date.now() - lastInput < 4000) return;
    peeking = true;
    lastPeek = Date.now();
    const prev = document.activeElement;
    try {
      b.click();
      for (let i = 0; i < 30 && !document.querySelector('[data-rail-context-summary]'); i++) await wait(50);
      D.context.readContext();
    } finally {
      if (D.dock.railOpen()) D.context.activityButton()?.click();
      if (prev && prev !== document.body && prev.isConnected) prev.focus({ preventScroll: true });
      await wait(300); // перемены на странице от самого открытия-закрытия не считаем
      dirty = false;
      peeking = false;
      D.loop.schedule();
    }
  }
  // Таймер снимаем, когда приходит новая копия скрипта (раньше у каждой старой копии он тикал вечно).
  const peekTimer = setInterval(() => { ctxFetch(); peekContext(); }, 5000);
  signal.addEventListener('abort', () => clearInterval(peekTimer));
  Object.defineProperties(D.context, Object.getOwnPropertyDescriptors({
    get peeking() { return peeking; }, get pointerDown() { return pointerDown; },
    get dirty() { return dirty; }, set dirty(v$) { dirty = v$; },
    get harvestDirty() { return harvestDirty; }, set harvestDirty(v$) { harvestDirty = v$; }, wait, ctxNum, ctxFetch,
  }));
})();
