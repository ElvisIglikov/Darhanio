// feat/ochered.js — плашка «Claude Code в терминале не отвечает»: очередь Remote Control стоит, а хода нет.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/71-ochered.css.
// Опоры: D.SEL, D.motion, D.onStart, D.qsAll, D.signal, D.step, D.t, feat/mic.js (D.mic.dictHave, D.mic.micMode),
//   feat/modes.js (D.modes.modeInfo), feat/context.js (D.context.sessionId), feat/fullview.js (D.fullview.turnBusy),
//   feat/header.js (D.header.folderNow), feat/html.js (D.hv.hvBase), core/loop.js (D.loop.schedule),
//   kit/overlay.js (D.overlay.add), feat/video.js (D.video.vid).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт D.ochered: zhdet, waitMs.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - — сессия Remote Control (CLI на компьютере)
//     занята в самом терминале (диалог /auto-mode-setup, вопрос), долгой командой или отключилась (компьютер спит);
//     веб копит «N сообщений в очереди», и человек думает, что Claude завис. Очередь стоит дольше WAIT_MS и хода нет —
//     крупная плашка над полем: что случилось и куда идти. Очередь ушла или пошёл ход — плашка плавно уходит.
//   - только Remote Control (vidSessii): у облачной сессии терминала нет — там плашки нет.
//   - ×, «Понятно» и Esc (D.overlay; Esc в поле — полю, как у всех слоёв) прячут плашку до следующего залипания:
//     очередь ушла, сменилась (другая первая строка) или пошёл ход — счёт заново.
//   - «Открыть терминал» — только со своей сборкой с Dictator (D.mic.dictHave и микрофон «Dictator», как метка
//     редактора): ссылка TERM_URL, Dictator выводит вперёд окно Терминала или iTerm, где идёт claude; с ?project= —
//     окно этого проекта (последний сегмент cwd сессии, D.header.folderNow); папка неизвестна — без параметра.
//     Без Dictator вывести Терминал вперёд из расширения нечем (x-man-page:// и подобные открывают новое окно) —
//     остаётся текст и «Понятно».
//   - Своего таймера на каждый кадр нет: шаг цикла (D.step) смотрит очередь и ход, на время ожидания — один
//     setTimeout; смену хода без перемен в DOM (атрибуты data-busy, data-turn-working, data-state не в списке общего
//     наблюдателя core/loop-2.js) ловит свой MutationObserver колонки чата — только пока стоит очередь.
// Камни:
//   - опора claude.ai — список очереди над полем `[data-cds="ChatComposerQueuedMessages"]` (строки — li) или карточка
//     `[data-testid="composer-foot-queued"]` (уходя, получает data-fc-leaving); подписи «в очереди» не читаем — они на
//     языке страницы. Очередь узнаём по тексту первой строки и числу строк (не по узлу: React перерисует тот же li — и
//     «Понятно» сбросилось бы); другая первая строка — новая очередь (в фоне кадры стоят, и новая очередь иначе
//     унаследовала бы время или «Понятно» старой).
//   - ход — D.fullview.turnBusy (data-busy, «Остановить», data-turn-working) и строка работы внизу ленты
//     (`[data-testid="code-working-line"]`, её TurnStatus data-state busy / pending / blocked — как feat/clawd-work.js).
//     blocked — не ход Claude: вопрос в вебе ждёт разрешения; держим как ход — ответ ждут здесь, не в терминале.
//   - вид сессии — D.modes.modeInfo от поля (fiber, kind: bridge у Remote Control), запомнен на сессию (sid, сверен с
//     адресом) — fiber не чаще раза в секунду, перед показом спрашиваем заново. Remote Control — только явный bridge:
//     fiber молчит — вид неизвестен, плашки нет (облаку совет открыть терминал хуже, чем плашка позже); подпись
//     «Облако» / «Cloud» в ряду под полем (как значок среды в feat/nav.js) лишь подтверждает облако, модель — не вид.
//   - sid из fiber (sessionRef.id) — `session_01…`, 32 знака, как в адресе (стенд 14.12): сверка с D.context.sessionId.
//   - для проверок, не мёртвое: D.ochered.zhdet (юнит, tools/test/lib/snimok.js, сценарий lenta/statusy) и
//     D.ochered.waitMs (юнит); модули не читают — не убирать.
// Проверка: node tools/test/unit/run.js ochered; на стенде — макет очереди и D.ochered.waitMs (plans/shots/r40-ochered/).
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;

  D.SEL.add('pole', {
    queueRow: '.epitaxy-chat-panel :is([data-cds="ChatComposerQueuedMessages"] li, [data-testid="composer-foot-queued"]:not([data-fc-leaving]))',
    queueBox: ':is([data-cds="ChatComposerQueuedMessages"], [data-testid="composer-foot-queued"])', // список очереди целиком (для closest)
    turnLine: '.epitaxy-chat-panel [data-testid="code-working-line"]', // строка работы внизу ленты
    turnState: '[data-cds="TurnStatus"]', // её состояние: data-state busy / pending / blocked / done
  });

  // Схема Dictator — согласовано с Dictator 14.12: вперёд окно Терминала или iTerm с claude (сначала ждущее ввода «✳»),
  // ?project=<папка> — окно этого проекта, без него — последнее.
  const TERM_URL = 'dictator://terminal';
  const WAIT_MS = 30000;
  const VID_RETRY = 1000; // вид сессии неизвестен к сроку — спросить снова через столько
  const VID_TTL = 2000; // вид из fiber — без нового вопроса не дольше (та же сессия на том же адресе)

  // Логика без DOM (юнит-тест tools/test/unit/ochered.test.js). s — { since, closed, path, id }: since — когда очередь
  // встала без хода (null — не стоит), closed — плашку закрыли до следующего залипания, id — первая строка очереди.
  // vid — вид сессии (vidSessii): 'rc' — Remote Control, 'cloud' — облако, '' — неизвестен (плашки нет, ждём вида).
  // shown — плашка уже на экране: неизвестный вид её не прячет (fiber на миг молчит, пока поле перерисовывается, —
  // иначе плашка мигает), прячет только облако. Отдаёт { show, left }: left — сколько ещё ждать до плашки или до нового вопроса о виде (−1 — ждать нечего).
  function zhdet(s, { queued, busy, path, id = null, vid = 'rc', shown = false }, now, wait = WAIT_MS) {
    if (s.path !== path || s.id !== id) { s.path = path; s.id = id; s.since = null; s.closed = false; }
    if (!queued || busy || vid === 'cloud') { s.since = null; s.closed = false; return { show: false, left: -1 }; }
    if (s.since === null) s.since = now;
    const left = s.since + wait - now;
    if (left > 0) return { show: false, left };
    if (vid !== 'rc' && !shown) return { show: false, left: s.closed ? -1 : VID_RETRY };
    return { show: !s.closed, left: 0 };
  }
  // Вид сессии: Remote Control — только kind === 'bridge' из fiber; другой kind — облако. kind нет — подпись ряда под
  // полем может лишь подтвердить облако («Облако» / «Cloud»), остальное (модель, режим) — '' (неизвестен, плашки нет).
  // Отдаёт 'rc' | 'cloud' | ''.
  const vidSessii = (kind, texts) => {
    if (kind) return kind === 'bridge' ? 'rc' : 'cloud';
    return texts.some((x) => /^(Облако|Cloud)$/.test(x)) ? 'cloud' : '';
  };
  // Вид по ответу fiber { kind, sid } и подписям ряда (без DOM, юнит). rec — последний принятый kind { sid, path, at, v };
  // cur — сессия из адреса (D.context.sessionId). sid как в адресе — свой всегда; иначе ответ чужого чата (sid не тот,
  // что в адресе, или тот же sid уже был на другом адресе: адрес сменился, поле ещё старое) — '' и не запоминаем.
  // kind пропал — прежний вид той же сессии не старше VID_TTL, дальше — неизвестен. Отдаёт { v, rec }.
  const vidIz = (rec, { kind = '', sid = '' }, texts, path, cur, now) => {
    if (sid && sid !== cur && ((cur && /^session_/.test(sid)) || (sid === rec.sid && rec.path !== path))) return { v: '', rec };
    if (kind) { const v = vidSessii(kind, []); return { v, rec: sid ? { sid, path, at: now, v } : rec }; }
    if (sid && sid === rec.sid && now - rec.at < VID_TTL) return { v: rec.v, rec };
    return { v: vidSessii('', texts), rec };
  };

  const st = { since: null, closed: false, path: '', id: null };
  let waitMs = WAIT_MS, timer = 0, timerAt = 0, box = null; // timerAt — когда сработает timer
  // vid — последний kind из fiber (на сессию sid; запасной по подписи не храним); ask — последний вопрос fiber: не чаще
  // VID_RETRY на любом пути (fiber молчит — до шести обходов по 150 уровней), на тот же узел поля и адрес; soft — облако
  // только по подписи. chat — узел поля и адрес, at — когда сменились; tickN — номер шага (fresh — раз за шаг).
  // vid.pr — узел поля, на котором принят kind (быстрый возврат — только ему); sig — подписи ряда под полем.
  let vid = { sid: '', path: '', at: 0, v: '', pr: null }, ask = { at: -1e15, path: '', pr: null, sig: '', v: '', n: -1, soft: false }, tickN = 0;
  let chat = { pr: null, path: '', sig: '', at: -1e15 };
  // Очереди нет — узлы поля не держим (снятое поле с потомками иначе живёт до следующей очереди).
  const otpusti = () => { chat.pr = null; ask.pr = null; vid.pr = null; };
  // Облако только по подписи вскоре после смены чата или подписей (адрес уже B, поле ещё A, fiber молчит) — перепроверить
  // через VID_RETRY: поле B может прийти без перемен, которые разбудят шаг. Отдаёт мс до проверки или −1.
  const SOFT_MS = 3000;
  const vidRetry = () => (ask.v === 'cloud' && ask.soft && Date.now() - chat.at < SOFT_MS ? VID_RETRY : -1);

  // fresh — спросить fiber, даже если вид свежий (перед показом плашки; если в этом шаге уже спросили — тот ответ).
  const vidNow = (fresh) => {
    const pr = document.querySelector(D.SEL.prompt);
    if (!pr) return '';
    const now = Date.now(), path = location.pathname;
    const chin = pr.querySelector(D.SEL.chin);
    const texts = [...(chin?.querySelectorAll('*') || [])].filter((x) => !x.childElementCount).map((x) => x.textContent.trim());
    const sig = texts.join('\n'); // подписи сменились (и позже окна SOFT_MS) — вопрос заново, окно перепроверки снова
    if (chat.pr !== pr || chat.path !== path || chat.sig !== sig) chat = { pr, path, sig, at: now };
    if (ask.path === path && ask.pr === pr && ask.sig === sig && (fresh ? ask.n === tickN : now - ask.at < VID_RETRY)) return ask.v;
    if (!fresh && vid.v && vid.path === path && vid.pr === pr && now - vid.at < VID_TTL) return vid.v; // fiber не каждый кадр
    const info = D.modes?.modeInfo?.(pr) || {}; // modeInfo сам ловит ошибку разбора — отдаёт {}
    const r = vidIz(vid, info, texts, path, D.context?.sessionId?.() || '', now);
    vid = r.rec === vid ? vid : { ...r.rec, pr };
    ask = { at: now, path, pr, sig, v: r.v, n: tickN, soft: r.v === 'cloud' && !info.kind };
    return r.v;
  };
  // Ход: родные признаки поля (turnBusy) или последняя строка работы в ходе (data-turn-working, TurnStatus busy / pending /
  // blocked) — ход без «Остановить» тоже ход.
  const turnOn = () => {
    if (D.fullview.turnBusy()) return true;
    const ls = document.querySelectorAll(D.SEL.turnLine), line = ls[ls.length - 1];
    if (!line) return false;
    return line.getAttribute('data-turn-working') === 'true' || /^(busy|pending|blocked)$/.test(line.querySelector(D.SEL.turnState)?.getAttribute('data-state') || '');
  };
  const dictOn = () => { try { return !!D.mic?.dictHave && D.mic.micMode() === 'dictator'; } catch { return false; } };
  const termUrl = () => {
    const f = D.header?.folderNow?.();
    const name = f?.cwd ? D.hv.hvBase(f.cwd.replace(/\/+$/, '')) : ''; // только папка сессии; неизвестна — без параметра
    return name ? `${TERM_URL}?project=${encodeURIComponent(name)}` : TERM_URL;
  };

  // Смена хода при той же очереди: общий наблюдатель этих атрибутов не видит — свой, пока стоит очередь: атрибуты хода
  // в колонке чата (data-state — только у TurnStatus, у Radix он почти везде) и «Остановить» в поле (узел или та же
  // кнопка сменила aria-label / data-testid). Ход начался — время и «Понятно» сбрасываем сразу, без кадра: в фоне кадры
  // стоят, и ход с одной «Остановить» прошёл бы незамеченным (после него очередь та же — «Понятно» пережило бы ход).
  // Так же очередь опустела (ушла строка или список, data-fc-leaving) и к разбору записей пуста — сброс: тот же текст,
  // отправленный снова, — новое залипание; замена li в одной перерисовке «Понятно» не сбрасывает (очередь не пуста).
  // Шаг — в ближайший кадр общего цикла (D.loop.schedule).
  const WAKE = ['data-busy', 'data-turn-working', 'data-state', 'data-fc-leaving', 'aria-label', 'data-testid'];
  const STOP = (() => { let sel = ''; return () => sel || (sel = `${D.SEL.promptBusy}, ${D.SEL.promptStop}`); })(); // раз, при первом зове
  // Строка работы ленты в ходе, вставленная целиком (атрибута не меняла — запись только childList; убрать её могут до кадра).
  const WORK = (() => { let sel = ''; return () => sel || (sel = `[data-testid="code-working-line"][data-turn-working="true"], ${D.SEL.turnState}:is([data-state="busy"], [data-state="pending"], [data-state="blocked"])`); })();
  const hodRec = (r) => r.type === 'childList'
    ? [...r.removedNodes].some((n) => n.nodeType === 1 && (n.matches(STOP()) || !!n.querySelector(STOP())))
      || [...r.addedNodes].some((n) => n.nodeType === 1 && (n.matches(STOP()) || !!n.querySelector(STOP()) || n.matches(WORK()) || !!n.querySelector(WORK())))
    : r.attributeName === 'data-state' ? r.target.matches(D.SEL.turnState)
    : r.attributeName === 'aria-label' || r.attributeName === 'data-testid' ? r.target.localName === 'button' && !!r.target.closest(D.SEL.promptRoot)
    : r.attributeName !== 'data-fc-leaving';
  const qRec = (r) => r.type === 'childList'
    ? r.removedNodes.length > 0 && (!!r.target.closest?.(D.SEL.queueBox)
      || [...r.removedNodes].some((n) => n.nodeType === 1 && (n.matches(D.SEL.queueBox) || !!n.querySelector(D.SEL.queueBox))))
    : r.attributeName === 'data-fc-leaving';
  const wakeRecs = (recs) => {
    const hod = recs.some(hodRec), q = recs.some(qRec);
    if (!hod && !q) return;
    const empty = q && !document.querySelector(D.SEL.queueRow);
    if ((st.since !== null || st.closed) && ((hod && turnOn()) || empty)) { st.since = null; st.closed = false; }
    if (empty) { wake.disconnect(); wakeOn = null; otpusti(); } // в скрытой вкладке кадра ждать долго — не обходить ленту зря
    D.loop.schedule();
  };
  let wakeOn = null;
  const wake = new MutationObserver(wakeRecs);
  const watch = (on) => {
    const col = (on && document.querySelector(D.SEL.prompt)?.closest(D.SEL.chatPanelSel)) || null;
    if (col === wakeOn) return;
    wake.disconnect();
    wakeOn = col;
    if (col) wake.observe(col, { attributes: true, subtree: true, attributeFilter: WAKE, childList: true });
  };

  // Плашка — по ширине поля (правый край не ближе EDGE к краю окна: крестик выступает за угол). Место — где оно есть:
  // низом над очередью (нет очереди — над полем) или верхом под полем и рядом под ним (модель, счётчик). Не влезает
  // ни туда, ни туда — на большую сторону, текст прокручивается, кнопки в окне. Стиль пишем только при перемене.
  const GAP = 10, EDGE = 14;
  const place = () => {
    const pr = document.querySelector(D.SEL.prompt);
    if (!box || !pr) return;
    const r = (pr.querySelector(D.SEL.composerCard) || pr).getBoundingClientRect();
    const q = document.querySelector(D.SEL.queueRow)?.closest(D.SEL.queueBox);
    const top = Math.min(r.top, q?.getBoundingClientRect().top ?? Infinity);
    const chin = pr.querySelector(D.SEL.chin)?.getBoundingClientRect();
    const low = Math.max(r.bottom, chin?.height ? chin.bottom : -Infinity);
    const right = Math.min(r.right, innerWidth - EDGE);
    const key = `${r.left} ${right} ${top} ${low} ${innerHeight}`;
    if (box.eoPos === key) return;
    box.eoPos = key;
    const txt = box.querySelector('.eo-ocher-txt');
    box.style.left = `${r.left}px`;
    box.style.width = `${right - r.left}px`;
    txt.style.maxHeight = '';
    const h = box.offsetHeight, up = top - 2 * GAP, down = innerHeight - low - 2 * GAP;
    const above = h <= up || (h > down && up >= down);
    const room = above ? up : down;
    if (h > room) txt.style.maxHeight = `${Math.max(40, txt.offsetHeight - (h - room))}px`;
    // Совсем низкое окно — и так не влезло: в пределы окна, поверх очереди или поля (кнопки и заголовок видны).
    const y = above ? top - GAP - box.offsetHeight : low + GAP;
    box.style.top = `${Math.max(GAP, Math.min(y, innerHeight - GAP - box.offsetHeight))}px`;
  };

  const hide = (closed) => {
    if (closed) st.closed = true;
    if (!box) return;
    const el = box; box = null;
    el.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(6px)' }], { duration: D.motion(160).duration, easing: 'ease-in', fill: 'forwards' })
      .finished.then(() => el.remove(), () => el.remove());
  };

  const button = (cls, text, run) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text;
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); run(); });
    return b;
  };
  // Кнопки — по Dictator сейчас: микрофон сменили при открытой плашке — набор заново (место — тоже, таймер не трогаем).
  const fillBtns = (el) => {
    const btns = el.querySelector('.eo-ocher-btns'), d = dictOn();
    el.eoDict = d; el.eoPos = '';
    // Ссылкой, как dictator://mark (feat/annot-mark.js): фокус остаётся на странице, новой вкладки нет.
    const go = d && button('eo-ocher-go', D.t('Открыть терминал', 'Open terminal'), () => {
      if (!dictOn()) { fillBtns(el); place(); return; } // Dictator выключили до клика — ссылку не открываем
      const a = document.createElement('a'); a.href = termUrl(); a.click();
    });
    btns.replaceChildren(...[go, button('eo-ocher-ok', D.t('Понятно', 'Got it'), () => hide(true))].filter(Boolean));
  };
  const show = () => {
    const el = document.createElement('div');
    el.className = 'eo-ocher';
    el.setAttribute('role', 'alert');
    const ico = document.createElement('span'); ico.className = 'eo-ocher-ico'; ico.textContent = '>_'; ico.setAttribute('aria-hidden', 'true');
    const txt = document.createElement('div'); txt.className = 'eo-ocher-txt';
    const h = document.createElement('div'); h.className = 'eo-ocher-h';
    h.textContent = D.t('Claude Code в терминале не отвечает', 'Claude Code in the terminal isn’t responding');
    const p = document.createElement('div'); p.className = 'eo-ocher-p';
    p.textContent = D.t('Откройте терминал на компьютере: там может ждать вопрос или сессия отключена.',
      'Open the terminal on your computer: a question may be waiting there, or the session is disconnected.');
    txt.append(h, p);
    const btns = document.createElement('div'); btns.className = 'eo-ocher-btns';
    const x = button('eo-ocher-x', '×', () => hide(true));
    x.dataset.eoTip = D.t('Скрыть (Esc)', 'Hide (Esc)');
    x.setAttribute('aria-label', x.dataset.eoTip);
    el.append(ico, txt, btns, x);
    fillBtns(el);
    document.body.append(el);
    box = el;
    place();
    el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: D.motion(180).duration, easing: 'ease-out' });
  };

  const QUEUE_ANY = '.epitaxy-chat-panel :is([data-cds="ChatComposerQueuedMessages"] li, [data-testid="composer-foot-queued"])';
  function tick() {
    tickN += 1;
    // поиск по всему документу с «li внутри …» перебирал каждый пункт списков ленты (3 мс на кадр, lenta-4000) —
    // кандидаты из памяти узлов вне ленты (D.qsAll, core/ns.js; без :not — смену data-fc-leaving память не видит), их
    // отбор — тем же селектором.
    const rows = D.qsAll(QUEUE_ANY).filter((e) => e.matches(D.SEL.queueRow)), row = rows[0];
    const busy = !!row && turnOn();
    watch(!!row);
    if (!row) otpusti();
    const q = { queued: !!row, busy, path: location.pathname, id: row ? `${rows.length}\n${row.textContent.trim()}` : null, vid: row && !busy ? vidNow(false) : '', shown: !!box };
    let now = Date.now(), z = zhdet(st, q, now, waitMs);
    if (z.show && !box && (q.vid = vidNow(true)) !== 'rc') z = zhdet(st, q, now = Date.now(), waitMs); // перед показом — вид заново
    const left = z.left > 0 ? z.left : q.vid === 'cloud' ? vidRetry() : z.left;
    // Один таймер на ближайший срок: стоящий дальше (30 с прежнего чата) — перепоставить на ранний повтор.
    if (left > 0) { if (!timer || now + left < timerAt) { clearTimeout(timer); timerAt = now + left; timer = setTimeout(() => { timer = 0; tick(); }, left); } }
    else if (timer) { clearTimeout(timer); timer = 0; }
    if (z.show && !box) show();
    else if (!z.show && box) hide(false);
    else if (box) { if (box.eoDict !== dictOn()) fillBtns(box); place(); }
  }

  D.onStart(() => {
    D.step('ochered', tick, { after: 'fullView' });
    // Плашка под развёрнутым плеером (слой выше, css/44-viewer.css): пока видео открыто, Esc её не выбирает (under) — меню
    // и плеер решают порядком открытия, предупреждение не гаснет молча. Открытой и со своим номером открытия она остаётся:
    // после видео окна, открытые поверх неё (калькулятор), закрываются раньше (ревью Astra кругов 5–7).
    D.overlay.add({ id: 'ochered', prio: 2080, el: () => box, isOpen: () => !!box?.isConnected, under: () => !!D.video?.vid, close: () => hide(true) });
    addEventListener('resize', place, { signal });
    signal.addEventListener('abort', () => { clearTimeout(timer); wake.disconnect(); box?.remove(); });
  });

  D.ochered = {
    zhdet,
    get waitMs() { return waitMs; }, set waitMs(v) { waitMs = v; clearTimeout(timer); timer = 0; tick(); }, // крючок проверки на стенде
  };
})();
