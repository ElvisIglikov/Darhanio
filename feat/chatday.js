// feat/chatday.js — чат дня и карточка «Продолжить».
// Пила (tools/pila) из content.js: «67. Чат дня и карточка «Продолжить»».
//
// Разделы: 67. Чат дня и карточка «Продолжить».
// Стили: css/63-chatday.css.
// Опоры: D.SEL, D.motion, D.ru, D.signal, D.t, feat/bm-manager.js (D.bmMan.bmChatTitleNow),
//   core/store-2.js (D.store.jsonGet), kit/toast.js (D.ui.toast), kit/prompt.js (D.prompt.onSent),
//   feat/dock-4.js (D.dock.promptHasContent), kit/api.js (D.api.httpErr).
// Зовут: feat/themes-more.js ×5.
// Отдаёт D.chatday: CONT_OFF, CHATDAY_KEY, chatDayOn, contOn, dayName, chatDay.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - «отправили» — общее D.prompt.onSent (kit/prompt.js, Р3.12а) с прежним фильтром зоны: только руками, Enter без
//     ⌘, Ctrl, Alt; кнопка «Отправить» — с любыми клавишами, как было.
// Камни:
//   - Enter на кнопке внутри .epitaxy-prompt (не в самом поле) onSent не считает, прежний daySend считал (при тексте в поле).
// Проверка: tools/test/zones/teksty/chatday.js.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;

  /* ───────────── 67. Чат дня и карточка «Продолжить» ─────────────

     • Последний чат «с нами» — сессия /code/session_…, где человек нажимал или печатал (не просто открытая вкладка):
       localStorage darhanio.lastChat = { p: путь, t: название, at }.
     • Карточка «Продолжить: <название>» — только когда вкладка открылась на /code («Новая сессия» из меню — не открытие
       claude.ai), до первого перехода или ввода в поле. Нажатие — тот чат; × и Esc — скрыть сейчас; «Больше не
       показывать» — darhanio.continue.off = '1' (вернуть — меню тем → «Дополнительно» → «Карточка «Продолжить»»). Перед показом
       сессию спрашиваем (GET /v1/code/sessions/<id>, только чтение): удалена — карточки нет, запись стираем.
     • «Называть новый чат датой» (бывш. «Чат дня»; меню тем → «Лаборатория», r7-laba; darhanio.chatDay = '1', по умолчанию выкл): новая сессия, созданная отправкой с /code, получает имя
       «8 декабря 2026». Сообщений не шлём: имя ставим запросом PUT сессии (только title) — после того как claude.ai сам
       дал ей имя по первому сообщению (иначе его имя легло бы поверх нашего). */
  const LAST_CHAT = 'darhanio.lastChat';
  const CONT_OFF = 'darhanio.continue.off';
  const CHATDAY_KEY = 'darhanio.chatDay';
  const chatDayOn = () => { try { return localStorage.getItem(CHATDAY_KEY) === '1'; } catch { return false; } };
  const contOn = () => { try { return localStorage.getItem(CONT_OFF) !== '1'; } catch { return true; } };
  const RU_MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const dayName = (d = new Date(), ru = D.ru()) => (ru // ru — язык варианта пары D.t (r21-hvosty3)
    ? `${d.getDate()} ${RU_MONTHS[d.getMonth()]} ${d.getFullYear()}`
    : d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }));
  const sessApi = (id, init = {}) => fetch(`/v1/code/sessions/${encodeURIComponent(id)}`, {
    credentials: 'include', signal: AbortSignal.any([signal, AbortSignal.timeout(10e3)]), ...init,
    headers: { accept: 'application/json', 'anthropic-version': '2023-06-01', ...(init.body ? { 'content-type': 'application/json' } : {}) },
  });
  const sessTitle = (b) => String((b?.response_shape ?? b)?.title ?? '').trim();

  // Последний чат «с нами»: нажатие или клавиша в сессии (раз в 5 с), название — свежее из шапки.
  let lastMark = 0;
  const markLast = () => {
    const p = location.pathname;
    if (!/^\/code\/session_[\w-]+$/.test(p) || Date.now() - lastMark < 5000) return;
    lastMark = Date.now();
    const t = D.bmMan.bmChatTitleNow();
    try { localStorage.setItem(LAST_CHAT, JSON.stringify({ p, t: t && t !== 'Claude' ? t : (D.store.jsonGet(localStorage, LAST_CHAT)?.p === p ? D.store.jsonGet(localStorage, LAST_CHAT).t : ''), at: Date.now() })); } catch {}
  };
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, (e) => { if (e.isTrusted) markLast(); }, { capture: true, passive: true, signal });
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && D.store.jsonGet(localStorage, LAST_CHAT)?.p === location.pathname) { lastMark = 0; markLast(); } }, { signal });

  // Карточка «Продолжить».
  const openedOnNew = location.pathname === '/code';
  let contEl = null, contDone = !openedOnNew, contAsk = false;
  const contClose = () => {
    contDone = true;
    if (!contEl) return;
    const el = contEl; contEl = null;
    el.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%, -6px)' }], { duration: D.motion(140).duration, easing: 'ease-in', fill: 'forwards' }).finished.then(() => el.remove(), () => el.remove());
  };
  const goChat = (p) => {
    const a = document.querySelector(`aside a[href="${CSS.escape(p)}"], nav a[href="${CSS.escape(p)}"]`);
    if (a?.origin === location.origin) a.click(); else location.assign(location.origin + p);
  };
  function contShow(rec, title) {
    const box = document.createElement('div');
    box.className = 'eo-cont';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', D.t('Продолжить последний чат', 'Continue your last chat'));
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'eo-cont-go';
    const lab = document.createElement('span'); lab.className = 'eo-cont-lab'; lab.textContent = D.t('Продолжить', 'Continue');
    const nm = document.createElement('span'); nm.className = 'eo-cont-name'; nm.textContent = title || D.t('Последний чат', 'Last chat');
    if (title) nm.translate = false; // имя чата — данные (kit/text.js)
    const when = document.createElement('span'); when.className = 'eo-cont-when';
    const d = new Date(rec.at);
    const today = d.toDateString() === new Date().toDateString();
    const stamp = (loc, word) => `${today ? word : d.toLocaleDateString(loc, { day: 'numeric', month: 'long' })}, ${d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })}`;
    when.textContent = D.t(stamp('ru-RU', 'сегодня'), stamp('en-US', 'today'));
    const arr = document.createElement('span'); arr.className = 'eo-cont-arr'; arr.textContent = '→';
    go.append(lab, nm, when, arr);
    go.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); contClose(); goChat(rec.p); });
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'eo-cont-x';
    x.dataset.eoTip = D.t('Скрыть (Esc)', 'Hide (Esc)');
    x.setAttribute('aria-label', x.dataset.eoTip);
    x.textContent = '×';
    x.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); contClose(); });
    const never = document.createElement('label');
    never.className = 'eo-cont-never';
    const cb = document.createElement('input'); cb.type = 'checkbox';
    cb.addEventListener('change', () => {
      try { if (cb.checked) localStorage.setItem(CONT_OFF, '1'); else localStorage.removeItem(CONT_OFF); } catch {}
      if (cb.checked) { D.ui.toast(D.t('Карточки не будет. Вернуть — «Оформление» → «Ещё» → «Дополнительно»', 'Hidden. Turn back on: Appearance → More → Advanced'), 3500); contClose(); }
    });
    never.append(cb, document.createTextNode(D.t('Больше не показывать', 'Don’t show again')));
    box.append(go, x, never);
    document.body.append(box);
    box.animate([{ opacity: 0, transform: 'translate(-50%, 8px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: D.motion(180).duration, easing: 'ease-out' });
    contEl = box;
  }
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !contEl || document.querySelector('.eo-theme-menu, .eo-bmm-veil, [role="menu"]')) return;
    contClose();
  }, { capture: true, signal });
  // Ввод в поле новой сессии — человек начал новый чат: карточку убираем.
  addEventListener('input', (e) => { if (!contDone && e.target.closest?.('.epitaxy-prompt')) contClose(); }, { capture: true, signal });
  async function contCheck() {
    contAsk = true;
    const rec = D.store.jsonGet(localStorage, LAST_CHAT);
    // Запись общая со страницей. Принимаем ровно тот путь, который сохраняет markLast.
    const id = typeof rec?.p === 'string' && rec.p.match(/^\/code\/(session_[\w-]+)$/)?.[1];
    if (!id) { contDone = true; return; }
    let title = rec.t || '';
    try {
      const r = await sessApi(id);
      if (r.status === 404 || r.status === 410) { try { localStorage.removeItem(LAST_CHAT); } catch {} contDone = true; return; }
      if (r.ok) { const t = sessTitle(await r.json()); if (t) title = t; }
    } catch {} // сеть или формат — показываем по записи
    if (contDone || signal.aborted || location.pathname !== '/code' || !contOn()) { contDone = true; return; }
    contShow(rec, title);
  }

  // Чат дня: отправка с /code → новая сессия → имя дня.
  let dayPend = null, dayJob = null;
  // «Отправили» — общее D.prompt.onSent (kit/prompt.js); прежний фильтр зоны: только руками, Enter — без ⌘, Ctrl, Alt.
  D.prompt.onSent((e, how) => {
    if (!e.isTrusted || (how === 'enter' && (e.metaKey || e.ctrlKey || e.altKey)) || location.pathname !== '/code' || !chatDayOn()) return;
    if (!D.dock.promptHasContent()) return;
    const known = new Set([...document.querySelectorAll(D.SEL.navSessionRow)].map((row) => row.dataset.rowKey.slice('code:'.length)));
    dayPend = { at: Date.now(), known };
  });
  /* Имя claude.ai по первому сообщению приходит не сразу (до него — «New session»): ждём его (не дольше 25 с), ставим
     своё (PUT /v1/code/sessions/<id> { title } — тот же адрес, что читает раздел 7; проверено 08.12 на стенде: меняется
     только title, config и остальное на месте; PATCH и POST — 405). Уже названный чат не трогаем. */
  async function dayRename(id) {
    const name = dayName();
    const t0 = Date.now();
    const refused = (status) => {
      if (signal.aborted) return false;
      const [ru, en] = D.api.httpErr(status).pair;
      D.ui.toast(D.t(`Не удалось задать имя по дате — ${ru}`, `Couldn’t set the date as the title — ${en}`), 4000);
      return false;
    };
    let first = true;
    while (!signal.aborted && Date.now() - t0 < 120e3) {
      let cur = null;
      try {
        const r = await sessApi(id);
        if ([401, 403, 408, 429].includes(r.status) || (!r.ok && Date.now() - t0 > 25e3)) return refused(r.status);
        if (r.ok) cur = sessTitle(await r.json());
      } catch {
        if (signal.aborted) return false;
        if (Date.now() - t0 > 25e3) {
          D.ui.toast(D.t('Не удалось проверить название чата. Проверьте его вручную', 'Couldn’t read the chat title. Check it manually'), 4000);
          return false;
        }
      }
      if (signal.aborted) return false;
      // Не прочли (сбой сети, временный код) — снова через 1,5 с; первым считается первое прочитанное имя (K2: только ровно «New session»)
      if (cur === null) { await new Promise((ok) => setTimeout(ok, 1500)); continue; }
      const pending = cur === 'New session';
      if (!cur || (first && !pending)) return false;
      first = false;
      if (cur === name) return true;
      if (!pending || Date.now() - t0 > 25e3) {
        try {
          const r = await sessApi(id, { method: 'PUT', body: JSON.stringify({ title: name }) });
          if (!r.ok) return refused(r.status);
        } catch {
          if (!signal.aborted) D.ui.toast(D.t('claude.ai не подтвердил смену имени. Проверьте название чата', 'claude.ai didn’t confirm the rename. Check the chat title'), 4000);
          return false;
        }
        return true;
      }
      await new Promise((ok) => setTimeout(ok, 1500));
    }
    return false;
  }
  function chatDay() {
    if (!contDone && !contEl && !contAsk && location.pathname === '/code' && contOn() && document.visibilityState === 'visible') contCheck();
    if (location.pathname !== '/code' && (contEl || !contDone)) contClose();
    if (dayPend && Date.now() - dayPend.at > 60e3) dayPend = null;
    const id = dayPend && location.pathname.match(/^\/code\/(session_[\w-]+)$/)?.[1];
    if (id && !dayJob) {
      const known = dayPend.known.has(id);
      dayPend = null;
      if (!known) dayJob = dayRename(id).finally(() => { dayJob = null; });
    }
  }
  signal.addEventListener('abort', () => { contEl?.remove(); contEl = null; });
  D.chatday = {
    CONT_OFF, CHATDAY_KEY, chatDayOn, contOn, dayName, chatDay,
  };
})();
