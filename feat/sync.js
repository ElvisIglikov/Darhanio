// feat/sync.js — окна вместе: один чат в нескольких окнах. Ядро: канал между окнами, общее состояние, жесты, «hello» и разбор сообщений, выключатель.
// Пила (tools/pila) из content.js: «57. Окна вместе: один чат в нескольких …». Распил-2 (10.12): часть 1 из 3.
//
// Разделы: 57. Окна вместе: один чат в нескольких окнах.
// Стили: css/55-sync.css.
// Опоры: D.SEL, D.feedFresh, D.feedN, D.feedRows, D.html, D.qsAll, D.signal,
//   feat/sync-prompt.js (D.syncPrompt.sentRecv, D.syncPrompt.draftBridge, D.syncPrompt.draftSend +11),
//   core/store.js (D.store.get, D.store.set), feat/sync-scroll.js (D.syncScroll.anchorGet, D.syncScroll.scrollRecv),
//   feat/tiles.js (D.tiles.domSid), feat/context.js (D.context.sessionId).
// Зовут: feat/sync-scroll.js ×13, feat/sync-prompt.js ×10, feat/bookmarks.js ×4, feat/bookmarks-5.js ×4,
//   feat/bookmarks-send.js ×4, feat/bookmarks-3.js ×3, feat/select.js ×3, feat/tiles.js ×2, feat/viewer-7.js ×2,
//   feat/themes-more.js ×2, feat/html-2.js ×2, feat/bookmarks-2.js ×2, feat/bookmarks-4.js ×2, feat/bm-manager.js ×2,
//   feat/select-2.js ×2, feat/viewer-6.js ×1, core/loop.js ×1, feat/pdf.js ×1, feat/ovf.js ×1.
// Отдаёт D.sync: SYNC_SCROLLER, SYNC_ROW, SYNC_ATT, SYNC_WIN, syncOn, syncHere, syncNewer, syncDbg, syncPost, syncEd,
//   syncScroller, syncLink, rowIdx, rowId, syncMenu, setSync, syncSt, syncBc, lastHuman, scrollHumanAt, scrollGestAt,
//   syncDraft, syncTiles, syncWantN, syncName.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - один чат в нескольких окнах на разных мониторах: масштаб и панели у окна свои, прокрутка и поле с
//     картинками — общие.
//   - зона разложена на три файла по тому, что связывают окна (Распил-2, 10.12): здесь — канал, состояние окна
//     (syncSt), жесты человека, «hello»/«state» и разбор входящих (syncRecv раздаёт их частям), выключатель в меню;
//     прокрутка (якорь, ведущее, догон) — feat/sync-scroll.js; поле (текст, отправка, картинки, номера скринов) —
//     feat/sync-prompt.js. Ищешь «лента у окон разъезжается» — scroll, «картинка не дошла во второе окно» — prompt.
//   - части — свои зоны D.syncScroll и D.syncPrompt: по имени вызова видно, в каком файле функция. Изменяемое ядра
//     (syncSt, syncBc, lastHuman, scrollHumanAt, scrollGestAt) части берут геттерами D.sync; syncRecv зовёт части при
//     сообщении, не при загрузке. Прежние имена D.sync.syncDraft, syncTiles, syncWantN, syncName (их зовут
//     core/loop.js и feat/tiles.js) остались на D.sync геттерами-пересылками в D.syncPrompt.
//   - ведомое окно ставит якорь прокрутки каждый кадр и догоняет долей пути: было раз в 60 мс шагами по 60 px —
//     отставало до 8 кадров.
//   - одинаковые картинки во втором окне не множатся; один ⌘V — одно место в очереди (ddd3675).
// Камни:
//   - ведущее — окно, где крутят, а не главный монитор, как просил человек: вживую на трёх мониторах не
//     проверено, выбор спорный — docs/resheniya/okna.md.
//   - канал — по номеру сессии из адреса (syncLink): сменился чат — старый канал закрыть, всё сбросить. syncSt
//     заменяется целиком — части берут его заново (D.sync.syncSt) и сверяют `st === D.sync.syncSt` после ожиданий.
//   - формат сообщений канала (darhanio.sync.v2.<сессия>: hello, state, scroll, draft, att, att?, edit, atts, sent) и
//     ключ sessionStorage darhanio.sync — данные окон: не переименовывать при правках частей.
//   - части — ниже по манифесту (sync-scroll, sync-prompt сразу за этим файлом): их слушатели scroll, paste, drop,
//     change, keydown, click ставятся после жестов ядра — как в целом файле.
// Проверка: tools/test/zones/okna/; подробно — docs/resheniya/okna.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal } = D;

  /* ───────────── 57. Окна вместе: один чат в нескольких окнах ─────────────
     фото, вставленные в одном
     окне, — и в других; отправил из любого — во всех остальных очищается. Окна одного чата (вкладки и окна
     Chrome-приложения «Claude Code») связаны BroadcastChannel по номеру сессии: без фона, без новых прав, на диск
     ничего не пишется (текст и картинки — только в памяти и в канале).
     • Прокрутка (переделана 07.12 вечером: «все поля лихорадят… телепортироваться») — ведущее окно то, где человек
       последним крутил ленту (колесо, касание, клавиши, полоса), во всех окнах вместе; событие scroll ведущим не делает,
       ведомое ничего не шлёт — эха нет. Якорь — по содержимому: строка ленты находится по сдвигу индексов (у окон разная
       догруженная история), внутри — промежуток между соседними блоками и доля в нём; у дна линия чтения плавно уходит
       к низу экрана — все окна у дна в своём низу. Ведомое догоняет плавно, без разворотов (glideTo).
     • Текст поля — документ редактора через fiber.js («darhanio:draft»); последняя правка побеждает (rev). Шлёт окно
       с фокусом или жестом; новое окно первые 3 с после появления поля молчит — его пустое поле и черновик, поднятый
       claude.ai, не затирают текст в живых окнах.
     • Картинки (image/*, до 20 МБ) — настоящим вложением в каждом окне (claude.ai загрузит файл из каждого); убрал
       плитку в одном — уходит во всех. Видео и прочие файлы не зеркалятся. Номер скрина едет вместе с файлом — один на
       чат (07.12: окна выдавали свои, 36 и 37); правка скрина в редакторе (claude.ai меняет картинку плитки) — новым файлом
       во все окна на то же место.
     • Отправил (Enter или кнопка — и поле опустело) — «sent»: в остальных окнах поле и картинки пусты. Отправку
       не нажимаем и Enter не перехватываем — только смотрим.
     • «Один чат в двух окнах» (бывш. «Окна вместе», «Связать окна чата», «Чат на двух экранах») — меню 🎨 →
       «Лаборатория» (r7-laba): один выключатель на
       все окна (localStorage darhanio.lab.sync = '1'; нет ключа — выкл; прежним людям core/store.js при первом запуске ставит '1' — у них было вкл).
       Выкл — окно не шлёт и не принимает ничего; включил — догоняет остальные (текст, набранный в нём, пока было выкл,
       — уходит всем). Прежний выключатель окна (sessionStorage darhanio.sync) больше не читаем. */
  const LAB_SYNC = 'darhanio.lab.sync'; // объявлен в core/store.js (там же умолчание прежним людям)
  const SYNC_SCROLLER = '[data-epitaxy-behind-title-bar="scroller"]';
  const SYNC_ROW = '[data-testid="transcript-row"]';
  const SYNC_ATT = '.epitaxy-prompt [data-cds-composer-attachments-row] > [data-cds-attachment]';
  const SYNC_WIN = Math.random().toString(36).slice(2, 10); // окно — на время жизни страницы
  const syncOn = () => D.store.get(LAB_SYNC) === '1';
  const syncNewer = (a, b) => !b || a.rev > b.rev || (a.rev === b.rev && a.from > b.from);
  // ── dev:start (проверка: счётчики прокрутки на <html> — отправлено, принято, сдвиг ведомого (mv), цель без строки (fe) — и «отправлено» без настоящей отправки)
  const syncDbg = (k, v = 1) => html.setAttribute(`data-eo-sync-${k}`, String(+((+html.getAttribute(`data-eo-sync-${k}`) || 0) + v).toFixed(1)));
  addEventListener('darhanio:sync-sent', () => syncPost({ t: 'sent' }), { signal });
  // ── dev:end
  // ── store: const syncDbg = () => {};
  let syncBc = null;
  let syncSess = null;
  let syncSt = null;
  let lastHuman = 0; // жест человека в этом окне (performance.now)
  let scrollHumanAt = 0; // жест, который крутит ленту здесь (Date.now(): часы у окон общие — сравниваем между окнами)
  const syncFresh = () => ({
    dr: { rev: 0, from: '', doc: '' }, seenRev: 0, lastDoc: '', offDoc: '', edSig: null, edSeen: false, quietUntil: Infinity,
    sendT: 0, sentT: 0, sentRev: 0, applyT: 0, pendingDoc: null, needApply: false, join: null, joinT: 0, joinAtts: null,
    scrollAt: 0, tok: 0, sendRaf: 0, tailT: 0, srcs: new WeakMap(), glA: null, glAt: 0, glRaf: 0,
    lead: '', leadG: 0, ids: new Map(), shift: null, rho: 1, glDir: 0, hidT: 0, sTop: null, sT: 0, sDir: 0, wrTop: null, vRow: null, vTop: 0, mvAcc: 0, jmpAt: -1e9,
    attsRev: 0, attsFrom: '', attsSeen: 0, known: [], expect: [], files: new Map(), removing: new Set(), seen: new WeakSet(), injectQ: new Map(),
    joinWant: new Map(), joinUntil: 0, attWait: null,
  });
  for (const t of ['keydown', 'pointerdown', 'paste', 'drop', 'beforeinput']) {
    addEventListener(t, (e) => { if (e.isTrusted) lastHuman = performance.now(); }, { capture: true, passive: true, signal });
  }
  // Жест прокрутки ленты здесь. Начало жеста — клавиша, касание, щелчок по полосе или первое колесо после паузы 120 мс
  // (инерция тачпада идёт потоком колеса без паузы — это тот же жест). Ведущим окно делает не жест, а первая прокрутка
  // ленты в 150 мс после него (горизонтальное колесо в коде, пробел на кнопке ленту не крутят — ведение не берут).
  const SCROLL_KEYS = new Set(['PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown', ' ']);
  let scrollGestAt = 0; // начало текущего жеста (Date.now())
  let barDrag = false; // тянет полосу ленты: pointerdown был на самой ленте
  for (const t of ['wheel', 'touchstart', 'touchmove', 'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown']) {
    addEventListener(t, (e) => {
      if (!e.isTrusted) return;
      if (t === 'pointerup' || t === 'pointercancel') { barDrag = false; return; }
      const tg = e.target;
      if (t === 'keydown') {
        if (!SCROLL_KEYS.has(e.key) || e.metaKey || e.ctrlKey || e.altKey) return;
        if (tg.closest?.('[contenteditable="true"], input, textarea, select, button, [role="menu"], [role="listbox"]')) return;
      } else if (t === 'pointerdown') {
        // Щелчок — только по самой ленте (её полоса прокрутки), не по сообщению: щёлкнул в текст, а ленту сдвинул
        // потоковый ответ — это не прокрутка человека.
        barDrag = !!tg.matches?.(SYNC_SCROLLER);
        if (!barDrag) return;
      } else if (t === 'pointermove') {
        if (!barDrag || !e.buttons) return;
      } else {
        if (!tg.closest?.(SYNC_SCROLLER)) return; // колесо и касание — только над лентой
        if (t === 'wheel' && (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX))) return; // щипок-масштаб, вбок
      }
      const now = Date.now();
      if ((t !== 'wheel' && t !== 'touchmove' && t !== 'pointermove') || now - scrollHumanAt > 120) scrollGestAt = now;
      scrollHumanAt = now;
    }, { capture: true, passive: true, signal });
  }
  const syncPost = (m) => {
    if (!syncBc || !syncOn()) return;
    try { syncBc.postMessage({ ...m, from: SYNC_WIN }); } catch (err) { console.debug('Darhanio: окна вместе —', err); }
  };
  /* WF1 09.12 (Г3, 3.2): редактор поля ищем от самого поля. Было — один селектор «поле … редактор» с двумя ветками на весь
     документ: Chrome разбирает его справа налево и на каждый [data-testid] и .ProseMirror страницы проверял предков —
     0,29 мс на кадр при 4 вызовах (lenta-1000). Поля — из памяти D.qsAll (узлы вне ленты), внутри — querySelector обеих
     веток: первый по порядку документа, как раньше. Ловушки памяти: убрали обёртку между колонкой чата и полем — по
     отсоединённому узлу селектор с предком не совпадает, и память поле не забывает (isConnected); класс поля или колонки
     поставили на уже стоящий узел — сброс памяти смены class не видит (не в QS_ATTR, core/ns.js), поэтому запись
     сверяем matches, а в памяти пусто — один обычный поиск поля (поле есть почти всегда, и он почти никогда не нужен). */
  const SYNC_ED_IN = '[data-testid="code-prompt-input"], .ProseMirror[contenteditable="true"]';
  const syncEd = () => {
    for (const p of D.qsAll(SEL.prompt)) { const e = p.isConnected && p.matches(SEL.prompt) && p.querySelector(SYNC_ED_IN); if (e) return e; }
    return document.querySelector(SEL.prompt)?.querySelector(SYNC_ED_IN) || null;
  };
  const syncScroller = () => document.querySelector(`.epitaxy-chat-panel ${SYNC_SCROLLER}`) || document.querySelector(SYNC_SCROLLER);
  // Строка ленты: номер (data-index) и id — общие для прокрутки (feat/sync-scroll.js) и чужих зон (выделение, просмотр, HTML).
  const rowKey = (r) => r.querySelector('[data-turn-key]')?.getAttribute('data-turn-key') || '';
  const rowIdx = (r) => +r.getAttribute('data-index');
  // Ведомое окно и закладки ищут те же ключи при каждом кадре прокрутки. Метку перемены строки ставит ядро.
  // Сменился список — старые ключи не годятся: снятый узел могли переделать вне документа и вернуть в ленту.
  const idsByList = new WeakMap();
  function rowId(r) {
    const rows = D.feedRows();
    let rowIds = idsByList.get(rows);
    if (!rowIds) idsByList.set(rows, (rowIds = new WeakMap()));
    const e = rowIds.get(r);
    if (D.feedFresh(r, e)) return e.id;
    const id = r.querySelector('[data-item-key]')?.getAttribute('data-item-key') || `t:${rowKey(r)}`;
    rowIds.set(r, { n: D.feedN, id });
    return id;
  }

  // Адрес опережает поле. До совпадения сессий не читать и не менять черновик прежнего чата.
  const syncHere = () => !!syncSess && D.tiles.domSid() === syncSess && D.context.sessionId() === syncSess;
  function syncLink() {
    const s = D.context.sessionId() || null;
    if (s === syncSess) {
      if (syncSt?.waiting && syncHere()) {
        syncSt.waiting = false;
        if (syncSt.needClear && syncOn()) D.syncPrompt.sentRecv(syncSt.needClear);
        syncSt.needClear = false;
        if (syncBc && syncOn()) syncJoin('new');
      }
      return;
    }
    syncClose();
    syncSess = s;
    syncSt = syncFresh();
    syncMenu();
    if (!s) return;
    // v2 — якорь нового вида (07.12): вкладки со старым content.js до перезагрузки не мешают
    try { syncBc = new BroadcastChannel(`darhanio.sync.v2.${s}`); } catch { return; }
    const bc = syncBc;
    bc.onmessage = (e) => { if (bc === syncBc) return syncRecv(e.data); };
    syncSt.waiting = !syncHere();
    if (!syncSt.waiting && syncOn()) syncJoin('new');
  }
  function syncClose() {
    if (syncSt) {
      clearTimeout(syncSt.sendT); clearTimeout(syncSt.sentT); clearTimeout(syncSt.applyT); clearTimeout(syncSt.joinT);
      clearTimeout(syncSt.tailT); clearTimeout(syncSt.hidT);
      cancelAnimationFrame(syncSt.sendRaf); cancelAnimationFrame(syncSt.glRaf);
      syncSt.tok++;
      syncSt = null; // отложенные действия старой копии сверяют st с D.sync.syncSt
    }
    try { syncBc?.close(); } catch {}
    syncBc = null;
  }
  signal.addEventListener('abort', syncClose);
  // «hello» — окно пришло, проснулось или включило синхрон: остальные отвечают своим состоянием (state).
  function syncJoin(kind) {
    const st = syncSt;
    clearTimeout(st.joinT); // прежний таймер не должен закончить новый сбор раньше срока
    const join = { kind, best: null };
    st.join = join;
    syncPost({ t: 'hello' });
    st.joinT = setTimeout(() => { if (st.join === join) syncJoinEnd(st); }, 600); // и сверка сбора (r-d-settings)
  }
  function syncJoinEnd(st) {
    const j = st.join;
    if (st !== syncSt || !j) return;
    st.join = null;
    if (j.kind !== 'enable' || !syncOn() || !syncHere()) return;
    // Включили: текст, набранный здесь, пока было выкл, — всем; иначе — текст остальных окон.
    const ed = syncEd();
    const r = ed && D.syncPrompt.draftBridge(ed);
    const own = r?.doc ? JSON.stringify(r.doc) : '';
    if (own) st.lastDoc = own;
    if (own && own !== st.offDoc && ed.textContent.trim() && own !== j.best?.doc) D.syncPrompt.draftSend(own);
    else if (j.best) { st.dr = { rev: 0, from: '', doc: '' }; D.syncPrompt.draftRecv(j.best); }
  }
  function syncRecv(m) {
    const st = syncSt;
    if (!st || !m || m.from === SYNC_WIN || signal.aborted || !syncOn()) return;
    if (!syncHere() || st.waiting) {
      st.waiting = true;
      if (m.t === 'sent' && (!st.needClear || m.rev > (st.needClear.rev || 0))) st.needClear = m;
      return; // при появлении своего поля запросим свежее состояние
    }
    const j = st.join;
    switch (m.t) {
      case 'hello': {
        const s = syncScroller();
        syncPost({
          t: 'state', to: m.from,
          // якорь — только от ведущего (или никто не ведёт): ведомое на ходу поставило бы новое окно на отстающее место
          scroll: s?.querySelector(SYNC_ROW) && st.scrollAt && (!st.lead || st.lead === SYNC_WIN) ? { a: D.syncScroll.anchorGet(s), at: st.scrollAt } : null,
          draft: st.dr.rev ? st.dr : null,
          atts: { rev: st.attsRev, from: st.attsFrom, list: st.known, nums: D.syncPrompt.syncNums(st.known) },
        });
        return;
      }
      case 'state':
        if (m.to !== SYNC_WIN) return;
        if (m.draft && m.draft.rev > st.sentRev) {
          if (j?.kind === 'enable') { st.seenRev = Math.max(st.seenRev, m.draft.rev); if (syncNewer(m.draft, j.best)) j.best = m.draft; }
          else D.syncPrompt.draftRecv(m.draft);
        }
        if (m.scroll) D.syncScroll.scrollRecv(m.scroll, true);
        if (m.atts && j?.kind === 'new') { if (syncNewer(m.atts, st.joinAtts)) st.joinAtts = m.atts; }
        else if (m.atts && j?.kind !== 'enable') D.syncPrompt.attsRecv(m.atts);
        return;
      case 'scroll': return D.syncScroll.scrollRecv(m);
      case 'draft': return D.syncPrompt.draftRecv(m);
      case 'att': if (m.h && m.file instanceof Blob && !st.files.has(m.h) && !D.syncPrompt.syncAdopt(m.h, m.file, m.n)) D.syncPrompt.injectFile(m.h, m.file, m.n); return;
      case 'att?': return D.syncPrompt.attAsk(m.h);
      case 'edit': return D.syncPrompt.editRecv(m);
      case 'atts': return D.syncPrompt.attsRecv(m);
      case 'sent': return D.syncPrompt.sentRecv(m);
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && syncBc && syncSt && syncOn()) syncJoin('wake');
  }, { signal });

  // Выключатель «Один чат в двух окнах» (меню 🎨 → «Лаборатория», раздел 17): на все окна — доступен и без открытого чата.
  function syncMenu() {
    for (const x of document.querySelectorAll('.eo-sync')) x.setAttribute('aria-checked', String(syncOn()));
  }
  function setSync(on) {
    if (D.store.set(LAB_SYNC, on ? '1' : null)) syncChanged(on);
    else syncMenu();
  }
  // Соседнее окно меняет тот же выключатель. Отложенные действия отменяем во всех окнах,
  // а свой черновик при включении предлагает только окно, где нажали переключатель.
  addEventListener('storage', (e) => {
    // При быстром выкл → вкл ключ уже может быть '1', но прежние таймеры всё равно нужно погасить.
    if (e.key === LAB_SYNC || e.key === null) syncChanged(e.newValue === '1' && syncOn(), true);
  }, { signal });
  function syncChanged(on, remote = false) {
    syncMenu();
    const st = syncSt;
    if (!st) return;
    if (!on) {
      st.needClear = false;
      st.needApply = false;
      // После выключения одноимённый скрин уже не относится к прежней вставке или её отмене.
      for (const h of st.injectQ.keys()) st.files.delete(h);
      st.injectQ.clear();
      for (const x of st.expect.splice(0)) if (x.h && !x.mine) st.files.delete(x.h);
      st.joinAtts = null;
      st.joinWant.clear();
      clearTimeout(st.sendT);
      clearTimeout(st.sentT);
      clearTimeout(st.applyT);
      clearTimeout(st.joinT);
      clearTimeout(st.tailT);
      clearTimeout(st.hidT);
      cancelAnimationFrame(st.sendRaf);
      cancelAnimationFrame(st.glRaf);
      st.sendRaf = st.glRaf = 0;
      st.sendT = st.applyT = 0;
      st.pendingDoc = null;
      st.needApply = false;
      st.tok++;
      st.join = null;
      st.joinAtts = null;
      st.attWait = null;
      st.offDoc = st.lastDoc;
      return;
    }
    st.edSig = null; // поле перечитать
    if (syncBc) syncJoin(remote ? 'wake' : 'enable');
  }
  // syncDraft, syncTiles (шаги core/loop.js), syncWantN, syncName (feat/tiles.js) живут в feat/sync-prompt.js —
  // здесь пересылка: чужие файлы зовут их по-прежнему как D.sync.*.
  D.sync = {
    SYNC_SCROLLER, SYNC_ROW, SYNC_ATT, SYNC_WIN, syncOn, syncHere, syncNewer, syncDbg, syncPost, syncEd, syncScroller, syncLink,
    rowIdx, rowId, syncMenu, setSync, get syncSt() { return syncSt; }, get syncBc() { return syncBc; },
    get lastHuman() { return lastHuman; }, get scrollHumanAt() { return scrollHumanAt; },
    get scrollGestAt() { return scrollGestAt; },
    get syncDraft() { return D.syncPrompt.syncDraft; }, get syncTiles() { return D.syncPrompt.syncTiles; },
    get syncWantN() { return D.syncPrompt.syncWantN; }, get syncName() { return D.syncPrompt.syncName; },
  };
})();
