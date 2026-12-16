// feat/dock-4.js — поле и раскладка: шапка и поле в правой панели, правая панель, «Панель активности», строка под полем, ⌘⏎.
// Пила (tools/pila) из content.js: «12. Запись: что происходит с правой пан…». Часть 4 из 6: порядок действий при загрузке (п. 2.3).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/02-dock.css, css/04-dock.css, css/10-dock.css, css/12-dock.css, css/16-dock.css, css/29-dock.css,
//   css/32-dock.css, css/34-dock.css, css/48-dock.css, css/53-dock.css, css/68-dock.css.
// Опоры: D.SEL, D.html, D.qsAll, D.sidePane, D.signal,
//   feat/dock.js (D.dock.predock, D.dock.lastSide, D.dock.sideButton), kit/prompt.js (D.prompt.aimed, D.prompt.field),
//   core/loop.js (D.loop.chatSlot), feat/dock-3.js (D.dock.navPath).
// Зовут: feat/sync-prompt.js ×2, feat/bookmarks-send.js ×2, core/ns.js ×1, feat/viewer-2.js ×1,
//   feat/themes-first.js ×1, feat/ovf.js ×1, feat/chatday.js ×1.
// Отдаёт D.dock: SEND_BTN, promptHasContent, navWatch.
// Пишет в чужое: D.dock.lastSide, D.dock.navPath.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - новая сессия — правая панель открывается сразу, без паузы 3 с от прошлого щелчка.
//   - запись событий смены чата — всегда, без флажка: по ней разбирают сбои при смене чата.
// Камни:
//   - кнопка отправки — `aria-label*="Отправ" / "Send"` или `type="submit"` (SEND_BTN): подпись зависит от языка.
// Проверка: tools/test/zones/pole/; подробно — docs/resheniya/pole.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, sidePane, signal } = D;
  // ── dev:start (отладочная запись «darhanio.debug.nav»; в сборку для магазина не идёт — tools/build-store.sh)
  // Пишется всегда, без флажка (ответ 10 на вопросы 09.12: «всегда»): по ней разбираем сбои при смене чата,
  // а со сборки 0.8.143 она дешёвая — замер после отрисовки кадра, без поисков по всему документу. Флажок не вводить.
  try { localStorage.removeItem('darhanio.debug.chat'); } catch {} // старая запись прежних версий, больше не пишется
  /* WF2 09.12 (проба lenta-4000: 1590 мс за ввод 150, своё время — обходы ленты в 80 тыс. узлов каждые 100 мс).
     Строка плиток в два шага: tilesRowFind — поиски без геометрии, tilesRowText — геометрия соседей и строка (зовётся
     из блока чтений navRecord). Слот чата — closest от первой колонки чата, а не «.tiles-slot:has(…)» по документу;
     «:side» — из памяти D.qsAll(SEL.panel) (ключ уже есть), «:chat» — первая колонка внутри соседа (getElementsByClassName
     [0] останавливается на первой: в слоте чата она сверху); число узлов — живым getElementsByTagName('*').length,
     без списка на 80 тыс. узлов. Поля и их вид — прежние.
     WF3 13.12: «:k» (число узлов плитки) — только в последнем замере записи: живой .length обходит всю плитку
     (80 тыс. узлов на lenta-4000; с поисками плитки — 42 мс на смену чата). */
  function tilesRowFind(withK) {
    const chat = D.loop.chatSlot()?.[1] || document.getElementsByClassName(SEL.chatPanel)[0]; // видимая колонка, не первая
    const slot = chat?.closest(SEL.tileSlot) || document.querySelector(SEL.tileSlot);
    const row = slot?.parentElement;
    if (!row) return null;
    const panes = D.qsAll(SEL.panel);
    return [...row.children].map((c) => {
      const host = c.querySelector('[data-tile-host]')?.getAttribute('data-tile-host');
      return { c, head: c.className.split(' ')[0] || c.tagName.toLowerCase(),
        tail: `${panes.some((p) => c.contains(p)) ? ':side' : ''}${host ? `:${host}` : ''}${c.getElementsByClassName(SEL.chatPanel)[0] ? ':chat' : ''}${withK ? `:k${c.getElementsByTagName('*').length}` : ''}` };
    });
  }
  function tilesRowText(kids) {
    if (!kids) return null;
    return kids.map(({ c, head, tail }) => { const r = c.getBoundingClientRect(); return `${head}:${Math.round(r.left)}+${Math.round(r.width)}${tail}`; }).join(' ');
  }
  // ── dev:end
  // Отправка с «Новой сессии»: Enter в поле или кнопка отправки на /code. Боковой чат (⌘;) — не она.
  addEventListener('keydown', (e) => {
    if (e.isTrusted && e.key === 'Enter' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && !e.isComposing && location.pathname === '/code' && e.target.closest?.('.epitaxy-prompt') && D.prompt.aimed(e.target) === 'main') {
      navRecord('/code', '/code (отправка)');
      if (promptHasContent()) D.dock.predock(); // раздел 1: поле сразу на место правой панели
    }
  }, { capture: true, signal });
  const SEND_BTN = '.epitaxy-prompt button[aria-label*="Отправ"], .epitaxy-prompt button[aria-label*="Send"], .epitaxy-prompt button[type="submit"]'; // и раздел 57
  addEventListener('click', (e) => {
    if (e.isTrusted && location.pathname === '/code' && e.target.closest?.(SEND_BTN) && D.prompt.aimed(e.target) === 'main') {
      navRecord('/code', '/code (отправка)');
      if (promptHasContent()) D.dock.predock();
    }
  }, { capture: true, signal });
  // Пустое поле Enter не отправляет — тогда и раскладку не трогаем. Читаем только «есть ли что-то», не текст.
  // Поле основного чата (D.prompt.field): текст и плитки бокового чата claude.ai (⌘;) — не его.
  const promptHasContent = () => {
    const pm = D.prompt.field();
    return !!(pm?.textContent.trim() || pm?.closest('.epitaxy-prompt')?.querySelector('[data-cds="MessageAttachmentsImage"], .epitaxy-attachment-shelf [aria-label]'));
  };
  // Для проверки без отправки: window.dispatchEvent(new Event('darhanio:predock')) на /code.
  addEventListener('darhanio:predock', () => D.dock.predock(), { signal });
  function navWatch() {
    if (location.pathname === D.dock.navPath) return;
    const from = D.dock.navPath;
    D.dock.navPath = location.pathname;
    D.dock.lastSide = 0; // новая сессия — панель открыть сразу, без паузы 3 с от прошлого клика
    navRecord(from, D.dock.navPath);
  }
  // ── dev:start
  function navRecord(from, to) {
    const rec = { from, to, at: new Date().toISOString(), frames: [] };
    const t0 = performance.now();
    let done = false;
    let hitGeo = '', hitWas = null; // WF3: прошлая раскладка замера и что было в середине панели
    /* WF2 09.12: замер — сперва поиски (без геометрии), потом все чтения геометрии одним блоком: видимость панели
       (checkVisibility в sidePane — это стили), её прямоугольник, elementFromPoint, соседи. И сам замер — после
       отрисовки кадра (rAF → setTimeout 0), когда стили и раскладка уже посчитаны: раньше тик таймера попадал между
       перемен страницы, и его чтения вынуждали пересчёт стилей всего документа (80 тыс. узлов на lenta-4000) вне
       кадра. Скрытая вкладка кадров не рисует — там замер сразу, как было. */
    function sample() {
      if (done) return; // отложенный замер пришёл после последнего — запись уже сохранена
      // память qsAll не видит ухода шапки или поля при живой колонке (селектор с предком; ревью 10.12) — сверка узла
      const live = (sel) => D.qsAll(sel).some((e) => e.isConnected && e.matches(sel));
      const title = live(SEL.title), prompt = live(SEL.prompt);
      const side = D.dock.sideButton()?.getAttribute('aria-expanded') ?? null;
      const last = signal.aborted || rec.frames.length >= 79;
      const kids = tilesRowFind(last); // :k — в последнем замере (WF3)
      // ── чтения геометрии
      const pane = sidePane();
      const pr = pane?.getBoundingClientRect();
      const row = tilesRowText(kids);
      /* WF3 13.12: elementFromPoint — проверка попадания по всему документу, на lenta-4000 ~6 мс; 80 замеров
         давали 525 из 583 мс записи на смену чата. Спрашиваем, только когда раскладка замера сменилась (класс, панель,
         строка плиток, адрес), и в первом и последнем замере; иначе — прежний ответ. Ревью WF3, п. 4: прежний ответ
         отсоединён или уже не в панели (слой поверх, React перерисовал её содержимое) — спрашиваем заново; и каждый 10-й
         замер — слой поверх панели запись ловит не позже 10 замеров. */
      const geo = `${html.className}|${pr ? `${pr.left},${pr.top},${pr.width},${pr.height}` : ''}|${row}|${location.pathname}`;
      const stale = hitWas && (!hitWas.isConnected || !pane?.contains(hitWas));
      if (geo !== hitGeo || last || stale || rec.frames.length % 10 === 0) {
        hitGeo = geo;
        hitWas = pr && pr.width > 0 ? document.elementFromPoint(pr.left + pr.width / 2, pr.top + pr.height / 2) : null;
      }
      const hit = hitWas;
      rec.frames.push({
        t: Math.round(performance.now() - t0),
        dock: html.classList.contains('eo-dock'), tall: html.classList.contains('eo-tall'),
        pw: pr ? Math.round(pr.width) : null, pl: pr ? Math.round(pr.left) : null,
        title, prompt, side,
        hit: hit ? `${hit.tagName.toLowerCase()}.${String(hit.className?.baseVal ?? hit.className).slice(0, 60)}` : null,
        path: location.pathname.slice(0, 20), row,
      });
      if (signal.aborted || rec.frames.length >= 80) {
        done = true;
        clearInterval(timer);
        const all = JSON.parse(localStorage.getItem('darhanio.debug.nav') || '[]');
        localStorage.setItem('darhanio.debug.nav', JSON.stringify([...all, rec].slice(-3)));
      }
    }
    let queued = false; // кадр дольше 100 мс (lenta-4000): тики не копят замеры одного кадра
    const timer = setInterval(() => {
      if (document.hidden) { sample(); return; }
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => setTimeout(() => { queued = false; sample(); }, 0));
    }, 100);
  }
  // ── dev:end
  // ── store: function navRecord() {} // в магазинной сборке записи нет: заглушка для вызовов выше (Enter, отправка, navWatch)
  Object.defineProperties(D.dock, Object.getOwnPropertyDescriptors({
    SEND_BTN, promptHasContent, navWatch,
  }));
})();
