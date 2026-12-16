// feat/bm-manager.js — «Закладки» в левой панели и менеджер закладок.
// Пила (tools/pila) из content.js: «66. «Закладки» в левой панели и менедже…».
//
// Разделы: 66. «Закладки» в левой панели и менеджер закладок.
// Стили: css/62-bookmarks.css.
// Опоры: D.SEL, D.T, D.html, D.motion, D.signal, D.t, feat/bookmarks.js (D.bm.bmAll, D.bm.bmBox, D.bm.BM_SVG +10),
//   feat/bookmarks-4.js (D.bm.bmCapNo, D.bm.bmShotMem, D.bm.bmBlob +5),
//   feat/nav.js (D.nav.navBox, D.nav.navRows, D.nav.navMoreItems),
//   kit/menu.js (D.menu.close, D.menu.open, D.menu.shut),
//   feat/nav-own.js (D.navOrder.navOwnRows, D.navOrder.navOwnHidden),
//   feat/nav-order.js (D.navOrder.navKeyOf, D.navOrder.navLayoutApply),
//   feat/sync.js (D.sync.SYNC_SCROLLER, D.sync.SYNC_ROW), feat/uizoom-2.js (D.uizoom.uzMidL, D.uizoom.uzMidR),
//   feat/bookmarks-5.js (D.bm.bmGo), core/ns.js (D.input.kbFocus).
// Зовут: feat/themes-menu.js ×3, feat/bookmarks.js ×3, feat/nav-own.js ×3, core/loop-2.js ×2, feat/glass.js ×1,
//   feat/bookmarks-2.js ×1, feat/bookmarks-5.js ×1, feat/chatday.js ×1, feat/nav-order.js ×1, feat/nav-notes.js ×1,
//   feat/nav-vidzhet.js ×1, feat/nav-edit.js ×1.
// Отдаёт D.bmMan: navBookmarks, navOwnEls, navRowMake, bmChatTitleNow, bmChatsRemember, bmShot, bmNextCheck, bmmEl,
//   bmmOpen, bmmRefresh.
// Пишет в чужое: D.bm.bmCache, D.bm.bmCapNo.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - строка «Закладки» в левой панели вместо четырёх спрятанных (Проекты, Артефакты, Запланированные задачи, Плагины)
//     и окно всех закладок всех чатов — по чатам или списком по времени, поиск, фильтр по чату; отдельной
//     сущности «избранное» нет — те же закладки раздела 62 (feat/bookmarks.js).
//   - окно плавает, как окно HTML: без затемнения, тянется за шапку, место и размер помнит; узкое и
//     компактное. Номер закладки постоянный, переименования нет.
//   - переход к закладке другого чата — строкой чата в левой панели (без перезагрузки), иначе адресом; место —
//     bmGo после загрузки ленты (darhanio.bmNext в sessionStorage, шаг bmNextCheck в главном наблюдателе).
// Камни:
//   - строка — копия родной без её состояний (фокус, подсветка, [data-row-controls]); пока claude.ai грузит значки,
//     в слоте — заглушка SkeletonGroup, наш значок встаёт в слот, а не над строкой (r17-umolch).
//   - снимок места — captureVisibleTab фона (background.js), IndexedDB «bmshot:<id>», до 150 последних; снимки снятых
//     закладок убираются через 8 с после загрузки (отмена — 5 с), таймер снимается по abort копии (WF1 09.12).
//   - событие storage приходит только в другие вкладки: окно этой вкладки обновляет bmmRefresh после D.bm.bmSave
//     (микрозадачей).
// Проверка: tools/test/zones/zakladki/ (menedzher, perehod, prevyu); подробно — docs/resheniya/zakladki.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal } = D;


  /* ───────────── 66. «Закладки» в левой панели и менеджер закладок ─────────────
     Четыре строки прячем всегда (data-eo-navoff, CSS 66; в «Ещё» раздела 52 их нет). На их
     месте — своя строка «Закладки» (вид родной строки, ленточка раздела 62; без числа —). Нажатие — окно: все
     закладки всех чатов (localStorage раздела 62) по чатам или одним списком по времени, поиск, фильтр по чату.
     Превью — снимок ленты при создании (background.js, captureVisibleTab → 600 px JPEG, IndexedDB расширения
     «bmshot:<id>», до 150 последних). Нажатие — в этом чате сразу bmGo, в другой — переход, bmGo после загрузки ленты
     (sessionStorage). × — с отменой 5 с; переименования нет. */
  const BMNAV_CHATS = 'darhanio.bmChats'; // путь чата → его имя, когда видели последний раз (для чатов не из левой панели)
  const BMNEXT = 'darhanio.bmNext'; // переход к закладке в другом чате: { path, id, at }
  const NAV_DOTS = '<svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="4.5" cy="10" r="1.5"/><circle cx="10" cy="10" r="1.5"/><circle cx="15.5" cy="10" r="1.5"/></svg>';
  let navMore = null;
  // Наши строки и своё «Ещё» в блоке строк (navBox, раздел 52), вид — копия родной строки.: строки «Закладки» нет —
  // список закладок открывают «Ещё ›» меню оформления и правая кнопка по закладке («Все закладки…», feat/bookmarks-2.js).
  function navBookmarks() {
    if (signal.aborted) return; // копия выключена (новая копия скрипта): ничего не создаём — снять своё было бы некому
    const box = D.nav.navBox();
    if (!box) return;
    const rows = D.nav.navRows();
    // Образец — родная строка; нет строк — первый узел блока со ссылкой или кнопкой (не пустая заглушка чужого списка).
    const proto = (rows.find((r) => !r.el.matches('[aria-current="page"], [data-active="true"]')) || rows[0])?.w ||
      box.querySelector(':scope > :not([data-eo-bmnav], [data-eo-navmore], [data-eo-notesnav], [data-eo-looknav], [data-eo-tunenav], [data-eo-extnav], [data-eo-ownnav], [data-eo-extpin]):is(a, button, :has(a, button))');
    if (proto) D.navOrder.navOwnRows(box, proto); // «Оформление», «Расширения», закреплённые расширения — после «Создать» и «Поиска» (раздел 70)
    // Своё «Ещё» — только когда родного нет, а спрятанные строки есть (— и наши спрятанные строки). В режиме
    // «Настроить панель» спрятанные родные — data-eo-navdim вместо data-eo-navx: «Ещё» остаётся, его можно двигать.
    const native = box.querySelector('[data-nav-item="more"]');
    const want = !native && (rows.some((r) => r.w.hasAttribute('data-eo-navx') || r.w.hasAttribute('data-eo-navdim')) || D.navOrder.navOwnHidden().length > 0);
    if (want && !navMore && proto) navMore = navRowMake(proto, D.t('Ещё', 'More'), NAV_DOTS, 'data-eo-navmore', navMoreOwnMenu);
    if (navMore && !want) { D.menu.close('nav-more'); navMore.remove(); navOwnEls.delete(navMore); navMore = null; }
    // Место «Ещё» — после последней строки, перед служебными узлами claude.ai в конце блока (отступ h-3): без лишней щели.
    if (navMore) {
      const last = [...box.children].filter((k) => k !== navMore && D.navOrder.navKeyOf(k)).at(-1);
      if (last ? last.nextElementSibling !== navMore : box.firstElementChild !== navMore) { if (last) last.after(navMore); else box.prepend(navMore); }
    }
    D.navOrder.navLayoutApply(box); // порядок строк, заданный человеком (раздел 70)
  }
  /* Копия родной строки. opts.menu — строка открывает меню (aria-haspopup, aria-expanded ставит navOn, раздел 70);
     opts.pressed — переключатель окна (aria-pressed); opts.drag — строку можно утащить на «Ещё» (как родные, раздел 52).
     Значок — размера блока значка родной строки ([data-cds=Icon], у claude.ai 20×20): родные строки обычно спрятаны
     (display: none, размер не измерить) — тогда 20. */
  D.SEL.add('zakladki', { navLeadSlot: '.df-leading-slot, [data-leading-slot]' }); // слот значка родной строки левой панели
  const navOwnEls = new Set(); // наши строки: новая копия скрипта снимает их одним обработчиком (без слушателя на каждую)
  signal.addEventListener('abort', () => { for (const w of navOwnEls) w.remove(); navOwnEls.clear(); });
  function navRowMake(proto, label, svg, attr, onClick, opts = {}) {
    const pi = proto.querySelector('.df-leading-slot [data-cds="Icon"], [data-leading-slot] [data-cds="Icon"], [data-cds="Icon"]');
    const sz = Math.round(pi?.getBoundingClientRect().width || parseFloat(pi ? getComputedStyle(pi).width : '') || 20) || 20;
    const w = proto.cloneNode(true);
    for (const x of [w, ...w.querySelectorAll('*')]) {
      // Состояния родной строки (фокус, открытое меню, подсветка) копии не нужны: иначе новая строка родится подсвеченной.
      for (const a of ['id', 'data-nav-item', 'href', 'aria-current', 'data-active', 'data-state', 'aria-describedby', 'aria-controls', 'aria-expanded', 'aria-haspopup', 'aria-labelledby', 'aria-pressed',
        'data-eo-navx', 'data-eo-navdim', 'data-eo-on', 'draggable', 'data-selected', 'data-menu-open', 'data-context-menu-open', 'data-highlighted']) x.removeAttribute(a);
    }
    w.style.removeProperty('order');
    w.setAttribute(attr, '');
    const el = w.querySelector('a, button') || w;
    if (el.matches('a')) el.setAttribute('role', 'button');
    el.tabIndex = 0;
    el.setAttribute('aria-label', label);
    if (opts.menu) { el.setAttribute('aria-haspopup', 'menu'); el.setAttribute('aria-expanded', 'false'); }
    if (opts.pressed) el.setAttribute('aria-pressed', 'false');
    if (opts.drag) el.setAttribute('draggable', 'true');
    const icon = w.querySelector('.df-leading-slot [data-cds="Icon"], [data-leading-slot] [data-cds="Icon"], [data-cds="Icon"], svg');
    const ic = document.createElement('span');
    ic.className = 'eo-bmnav-ic';
    if (typeof svg === 'string') ic.innerHTML = svg; else ic.append(svg); // узел hvIcon (значки расширений, палитра)
    ic.style.width = ic.style.height = `${sz}px`;
    const g = ic.querySelector('svg');
    if (g) { g.setAttribute('width', String(sz)); g.setAttribute('height', String(sz)); }
    // Пока claude.ai грузит значки, в слоте значка родной строки — заглушка (SkeletonGroup), а не Icon: образец, снятый в
    // этот миг (первый запуск), давал наш значок мимо слота — над строкой, а в слоте вечная серая заглушка (r17-umolch).
    const slot = w.querySelector(SEL.navLeadSlot);
    if (icon && (!slot || slot.contains(icon))) icon.replaceWith(ic); else if (slot) slot.replaceChildren(ic); else if (icon) icon.replaceWith(ic); else el.prepend(ic);
    // Подпись: у Code — OverflowTooltip; в новой панели (/new) — простой span в ссылке строки. Кнопки строки при наведении
    // ([data-row-controls], «…» родной строки) копии не нужны — щелчок по ним ушёл бы в нашу строку.
    for (const x of w.querySelectorAll('[data-row-controls]')) x.remove();
    const t = w.querySelector('[data-cds="OverflowTooltip"]') || [...el.querySelectorAll('span')].find((x) =>
      !x.closest('kbd, .eo-bmnav-ic') && [...x.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()));
    if (t) t.textContent = label;
    for (const x of el.querySelectorAll('kbd, [data-cds="Badge"], [data-trailing-slot]')) x.remove();
    w.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); onClick(w); }, { capture: true });
    w.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onClick(w); } });
    for (const ev of ['pointerdown', 'mousedown']) w.addEventListener(ev, (e) => e.stopPropagation());
    w.addEventListener('contextmenu', (e) => { if (e.shiftKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); }, { capture: true }); // с Shift/Option — меню Chrome (правило 13 docs/STANDART.md)
    navOwnEls.add(w);
    return w;
  }
  // Своё «Ещё»: меню наших прочих меню — движок D.menu (kit/menu.js): под строкой, места нет — над ней; Esc, щелчок
  // мимо, стрелки; повторное нажатие на строку закрывает (якорь). Пункты ставит navMoreItems (раздел 52) построителем.
  function navMoreOwnMenu(row) {
    if (document.querySelector('.eo-navmore-menu')) { D.menu.close('nav-more', 'toggle'); return; }
    D.menu.open({ id: 'nav-more', anchor: row, cls: 'eo-navmore-menu', items: [], build: (m) => D.nav.navMoreItems(true, m) });
  }

  // Имя чата: этот — из шапки; другие — строка чата в левой панели, иначе последнее виденное (bmChats), иначе путь.
  function bmChatTitles() {
    let m = {};
    try { m = JSON.parse(localStorage.getItem(BMNAV_CHATS) || '{}') || {}; } catch {}
    return m;
  }
  function bmChatTitleNow() {
    const h = document.querySelector(`${SEL.title} h2`) || document.querySelector(SEL.title);
    const t = (h?.innerText || '').split('\n')[0].trim();
    return t || (document.title || '').replace(/\s*[-–|]\s*Claude.*$/i, '').trim();
  }
  function bmChatName(path, saved) {
    if (path === location.pathname) { const t = bmChatTitleNow(); if (t) return t; }
    const a = document.querySelector(`aside a[href="${CSS.escape(path)}"], nav a[href="${CSS.escape(path)}"]`);
    const t = (a?.innerText || '').split('\n')[0].trim();
    return t || saved[path] || path.replace(/^\/code\/?/, '') || path;
  }
  // Свежие имена чатов с закладками — в память (для чатов, которых уже нет в левой панели).
  function bmChatsRemember() {
    const all = D.bm.bmAll(), saved = bmChatTitles();
    let ch = false;
    for (const p of Object.keys(all)) {
      const t = bmChatName(p, saved);
      if (t && t !== p.replace(/^\/code\/?/, '') && saved[p] !== t) { saved[p] = t; ch = true; }
    }
    for (const p of Object.keys(saved)) if (!all[p]) { delete saved[p]; ch = true; }
    if (ch) try { localStorage.setItem(BMNAV_CHATS, JSON.stringify(saved)); } catch {}
  }

  // Снимок места при создании закладки (и при первом переходе к старой): колонка текста ленты (uzMidL…uzMidR,
  // раздел 46; без колонок луп и закладок) с полем, полоса 16:10 вокруг блока (блок — на трети сверху), нет блока — вся
  // видимая лента; снимает фон (до плашки «Закладка добавлена»). Наши окна поверх ленты (окно закладок, меню, превью) на
  // снимок не попадают: на время снимка спрятаны (html.eo-bm-shoot, CSS 66).
  function bmShot(id, el) {
    return new Promise((ok) => {
      const s = document.querySelector(`${D.sync.SYNC_SCROLLER}:has(${D.sync.SYNC_ROW})`);
      if (!s || D.bm.bmCapNo) { ok(false); return; }
      let fin = false;
      const done = (v) => { if (fin) return; fin = true; html.classList.remove('eo-bm-shoot'); if (v) D.bm.bmShotMem.delete(id); ok(v); };
      html.classList.add('eo-bm-shoot');
      requestAnimationFrame(() => setTimeout(() => {
        const b = D.bm.bmBox(s);
        let l = b.l, r = b.r;
        if (D.uizoom.uzMidL != null && D.uizoom.uzMidR != null && D.uizoom.uzMidR - D.uizoom.uzMidL > 200) { l = Math.max(b.l, D.uizoom.uzMidL - 14); r = Math.min(b.r, D.uizoom.uzMidR + 14); }
        const w = r - l;
        let t = b.t, h = b.b - b.t;
        if (h > w * 0.625) {
          h = Math.round(w * 0.625);
          if (el?.isConnected) t = Math.round(Math.max(b.t, Math.min(b.b - h, el.getBoundingClientRect().top - h * 0.3)));
        }
        try {
          chrome.runtime.sendMessage({ type: 'darhanio:bm-shot', id, vw: innerWidth, rect: { x: l, y: t, w, h } },
            (x) => { void chrome.runtime.lastError; if (/activeTab|all_urls/.test(x?.err || '')) D.bm.bmCapNo = true; done(!!x?.ok); });
        } catch { done(false); }
        setTimeout(() => done(false), 1500);
      }, 60));
    });
  }
  // Снимки и фрагменты снятых закладок — убираем при загрузке (снятую можно вернуть 5 с — сразу не трогаем).
  // WF1 09.12 (Г2 2.8): id храним и снимаем по abort — копию сменили раньше 8 с: таймер старой копии срабатывал
  // после смены (замечание оживления «таймер @feat/bm-manager.js»), уборку делает новая копия своим таймером.
  const bmCleanT = setTimeout(() => {
    if (signal.aborted) return;
    try {
      chrome.storage.local.get(['bmshot-index', 'bmfrag-index'], (r) => {
        void chrome.runtime.lastError;
        const live = new Set(Object.values(D.bm.bmAll()).flat().map((b) => b?.id));
        for (const kind of ['bmshot', 'bmfrag']) {
          const idx = r?.[`${kind}-index`] || [];
          const gone = idx.filter((id) => !live.has(id));
          if (!gone.length) continue;
          D.bm.bmBlob({ del: gone.map((id) => `${kind}:${id}`) });
          chrome.storage.local.set({ [`${kind}-index`]: idx.filter((id) => live.has(id)) }, () => void chrome.runtime.lastError);
        }
      });
    } catch {}
  }, 8000);
  signal.addEventListener('abort', () => clearTimeout(bmCleanT));

  // Переход к закладке другого чата: строка чата в левой панели (переход без перезагрузки), иначе адрес.
  function bmOpen(path, id) {
    // Ключ из localStorage — только путь на этом сайте. Схема, другой хост и обратные косые черты недопустимы.
    if (typeof path !== 'string' || !/^\/(?!\/)[^\\?#\x00-\x1f]*$/.test(path)) return;
    // окно закладок плавает рядом с чатом (как HTML) — переход его не закрывает, видно, куда приехали.
    if (path === location.pathname) { if (id) D.bm.bmGo(id); return; }
    if (id) try { sessionStorage.setItem(BMNEXT, JSON.stringify({ path, id, at: Date.now() })); } catch {}
    const a = document.querySelector(`aside a[href="${CSS.escape(path)}"], nav a[href="${CSS.escape(path)}"]`);
    if (a?.origin === location.origin) a.click(); else location.assign(location.origin + path);
  }
  let bmNextT = 0;
  function bmNextCheck() {
    let n = null;
    try { n = JSON.parse(sessionStorage.getItem(BMNEXT) || 'null'); } catch {}
    if (!n) return;
    if (Date.now() - n.at > 30000) { try { sessionStorage.removeItem(BMNEXT); } catch {} return; }
    if (n.path !== location.pathname || bmNextT) return;
    // Лента дорисовывается: ждём строки и 0,3 с без новых строк.
    let last = -1;
    const tick = () => {
      bmNextT = 0;
      if (signal.aborted || location.pathname !== n.path) return;
      const k = document.querySelectorAll(`${D.sync.SYNC_SCROLLER} ${D.sync.SYNC_ROW}`).length;
      if (!k || k !== last) { last = k; bmNextT = setTimeout(tick, 300); return; }
      try { sessionStorage.removeItem(BMNEXT); } catch {}
      D.bm.bmGo(n.id);
    };
    bmNextT = setTimeout(tick, 300);
  }

  /* Окно менеджера. Вид — по чатам (заголовок чата, его закладки по месту в ленте) или списком (новые сверху). */
  let bmmEl = null;
  const BMM_VIEW = 'darhanio.bmView';
  const BMM_POS = 'darhanio.bmPos2'; // место и размер плавающего окна закладок (— компактное, новый ключ)
  function bmmClose() {
    if (!bmmEl) return;
    const m = bmmEl;
    bmmEl = null;
    m.eoCleanup?.();
    m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D.motion().duration, easing: 'ease-in' }).finished.then(() => m.remove(), () => m.remove());
    navBookmarks();
  }
  /* окно узкое (380 px), шапка 34 px; в ряд — поиск, чат, одна кнопка вида (значок; в
     узком окне поиск и чат ужимаются, ничего не обрезается посередине слова); строка — миниатюра снимка 56×35 с номером
     закладки (снимка нет — номер крупно), имя в одну строку, чат и время мелко, × при наведении; заголовок чата —
     скруглённая плашка. Наведение на строку — крупное превью места рядом с окном (bmPeek). Переименования нет. */
  const BMM_VIEW_SVG = {
    chat: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M3.7 2.5h8.6a1.2 1.2 0 0 1 1.2 1.2v1.6a1.2 1.2 0 0 1-1.2 1.2H3.7a1.2 1.2 0 0 1-1.2-1.2V3.7a1.2 1.2 0 0 1 1.2-1.2z M5 9.5h8.5M5 12.5h8.5M2.5 9.5h.01M2.5 12.5h.01"/></svg>',
    time: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M2.5 4h11M2.5 8h11M2.5 12h11"/></svg>',
  };
  function bmmOpen() {
    if (bmmEl) return;
    D.menu.shut();
    const veil = document.createElement('div');
    veil.className = 'eo-bmm-veil';
    const m = document.createElement('div');
    m.className = 'eo-bmm';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-label', D.t('Закладки', 'Bookmarks'));
    veil.append(m);
    m.innerHTML = `<div class="eo-bmm-head"><span class="eo-bmm-ic">${D.bm.BM_SVG(true, 16)}</span><b>${D.t('Закладки', 'Bookmarks')}</b><span class="eo-bmm-cnt"></span>
      <button type="button" class="eo-bmm-x" aria-label="${D.T.close}" data-eo-tip="${D.t('Закрыть (Esc)', 'Close (Esc)')}">${D.bm.BM_X}</button></div>
      <div class="eo-bmm-bar"><input class="eo-bmm-q" type="search" placeholder="${D.t('Поиск', 'Search')}" aria-label="${D.t('Поиск по закладкам и чатам', 'Search bookmarks and chats')}">
      <select class="eo-bmm-chat" aria-label="${D.t('Чат', 'Chat')}"></select>
      <button type="button" class="eo-bmm-view"></button></div>
      <div class="eo-bmm-list"></div>`;
    const q = m.querySelector('.eo-bmm-q'), sel = m.querySelector('.eo-bmm-chat'), list = m.querySelector('.eo-bmm-list'), vb = m.querySelector('.eo-bmm-view');
    let view = 'chat';
    try { view = localStorage.getItem(BMM_VIEW) === 'time' ? 'time' : 'chat'; } catch {}
    let dragFrom = null;
    const shots = new Map(); // id → data: URL
    const shotsAsked = new Set();
    const askShots = (ids) => {
      const need = ids.filter((id) => !shotsAsked.has(id));
      if (!need.length) return;
      need.forEach((id) => shotsAsked.add(id));
      D.bm.bmBlob({ get: need.flatMap((id) => [`bmshot:${id}`, `bmfrag:${id}`]) }).then((a) => {
        const r = a?.v;
        for (const id of need) {
          const v = r?.[`bmshot:${id}`], f = r?.[`bmfrag:${id}`];
          if (v?.d) { shots.set(id, v.d); D.bm.bmShotMem.set(id, v.d); } else if (f?.h) { frags.set(id, f); D.bm.bmFragMem.set(id, f); }
        }
        if (bmmEl === veil) thumbs();
      });
    };
    // Миниатюра: снимок; нет — фрагмент ленты (раздел 62, bmFrag), уменьшенный в рамку; нет и его — номер крупно.
    const frags = new Map(); // id → фрагмент ленты
    const thumbs = () => {
      if (!list.isConnected) return; // до вставки окна размеров нет — масштаб и место считать не из чего
      let n = 0;
      for (const im of list.querySelectorAll('img[data-id]')) {
        const id = im.dataset.id, th = im.parentElement, d = shots.get(id);
        if (d) { if (im.src !== d) { im.src = d; th.removeAttribute('data-empty'); } continue; }
        if (th.querySelector('.eo-bm-prev-live') || n >= 60) continue;
        // Этот чат и место в отрисованной ленте — свежий фрагмент, иначе сохранённый.
        const b = th.parentElement.eoBm, x = b && th.parentElement.eoPath === location.pathname ? D.bm.bmFind(b) : null;
        const f = (x && D.bm.bmFragOf(x.row, x.el)) || frags.get(id);
        if (!f) continue;
        n++;
        const live = D.bm.bmFragNode(f);
        th.prepend(live);
        th.removeAttribute('data-empty');
        th.setAttribute('data-frag', '');
        const k = th.clientWidth / f.w, at = live.querySelector('[data-eo-bm-at]');
        const y = at ? at.getBoundingClientRect().top - live.getBoundingClientRect().top : 0;
        live.style.transform = `scale(${k}) translateY(${-Math.round(Math.max(0, y - (th.clientHeight / k) * 0.3))}px)`;
      }
    };
    // Превью места у строки: рядом с окном — слева, нет места — справа (раздел 62, bmPeek).
    let peekT = 0;
    const peek = (r, path, b) => {
      clearTimeout(peekT);
      if (!r) { D.bm.bmPeek(null); return; }
      // после изменения окна
      // bmPeek заново запрашивает место у строки, в том числе при смене стороны.
      const box = () => {
        const w = m.getBoundingClientRect(), rr = r.getBoundingClientRect();
        return w.left - 18 >= 260 ? { l: 8, r: w.left - 10, t: rr.top } : { l: w.right + 10, r: Math.min(innerWidth - 8, w.right + 530), t: rr.top };
      };
      peekT = setTimeout(() => D.bm.bmPeek(b, path, box, r), 300);
    };
    let shownRaw = null; // закладки, которые окно сейчас показывает (JSON) — bmmRefresh сверяет с ним
    const render = () => {
      const all = D.bm.bmAll(), saved = bmChatTitles();
      for (const p of Object.keys(all)) if (Array.isArray(all[p]) && D.bm.bmNumFix(all[p])) D.bm.bmSave(all[p], p); // постоянные номера
      shownRaw = JSON.stringify(D.bm.bmAll());
      const chats = Object.keys(all).filter((p) => Array.isArray(all[p]) && all[p].length).map((p) => ({ p, t: bmChatName(p, saved), list: all[p] }));
      chats.sort((a, b) => Math.max(...b.list.map((x) => x.at || 0)) - Math.max(...a.list.map((x) => x.at || 0)));
      const total = chats.reduce((n, c) => n + c.list.length, 0);
      m.querySelector('.eo-bmm-cnt').textContent = total ? String(total) : '';
      const cur = sel.value;
      sel.replaceChildren(new Option(D.t('Все чаты', 'All chats'), ''), ...chats.map((c) => new Option(`${c.t} · ${c.list.length}`, c.p)));
      sel.value = chats.some((c) => c.p === cur) ? cur : '';
      sel.title = sel.selectedOptions[0]?.text || '';
      vb.innerHTML = BMM_VIEW_SVG[view];
      vb.dataset.eoTip = view === 'chat' ? D.t('Вид: по чатам', 'View: by chat') : D.t('Вид: списком', 'View: list');
      vb.setAttribute('aria-label', vb.title);
      const needle = q.value.trim().toLowerCase();
      const hit = (c, b) => !needle || b.name.toLowerCase().includes(needle) || c.t.toLowerCase().includes(needle);
      const shown = chats.filter((c) => !sel.value || c.p === sel.value)
        .map((c) => ({ ...c, items: c.list.filter((b) => hit(c, b)).sort(D.bm.bmCmp) }))
        .filter((c) => c.items.length);
      peek(null);
      list.replaceChildren();
      if (!total) {
        list.innerHTML = D.t(`<div class="eo-bmm-empty">${D.bm.BM_SVG(false, 24)}<b>Закладок пока нет</b><span>Правая кнопка в ленте чата → «Добавить закладку»</span></div>`, `<div class="eo-bmm-empty">${D.bm.BM_SVG(false, 24)}<b>No bookmarks yet</b><span>Right-click in a chat → “Add bookmark”</span></div>`);
        return;
      }
      if (!shown.length) { list.innerHTML = D.t('<div class="eo-bmm-empty"><b>Ничего не нашлось</b></div>', '<div class="eo-bmm-empty"><b>No results</b></div>'); return; }
      const ids = [];
      const card = (c, b, withChat) => {
        ids.push(b.id);
        const r = document.createElement('div');
        r.className = 'eo-bmm-row';
        r.tabIndex = 0;
        r.setAttribute('role', 'button');
        r.setAttribute('aria-label', D.t(`Закладка ${b.k || ''}: ${b.name}`, `Bookmark ${b.k || ''}: ${b.name}`));
        r.dataset.id = b.id;
        r.eoBm = b;
        r.eoPath = c.p;
        const th = document.createElement('div');
        th.className = 'eo-bmm-th';
        const im = document.createElement('img');
        im.alt = '';
        im.dataset.id = b.id;
        im.decoding = 'async';
        if (shots.has(b.id)) im.src = shots.get(b.id); else th.setAttribute('data-empty', '');
        th.innerHTML = b.k ? D.bm.BM_NUM(b.k, 18) : D.bm.BM_SVG(true, 18);
        th.prepend(im);
        const tx = document.createElement('div');
        tx.className = 'eo-bmm-tx';
        const nm = document.createElement('div');
        nm.className = 'eo-bmm-nm';
        nm.textContent = b.name;
        nm.translate = false; // имя закладки — данные (kit/text.js)
        const sub = document.createElement('div');
        sub.className = 'eo-bmm-sub';
        sub.textContent = withChat ? `${c.t} · ${D.bm.bmWhen(b.at)}` : D.bm.bmWhen(b.at);
        tx.append(nm, sub);
        const x = document.createElement('button');
        x.type = 'button';
        x.className = 'eo-bmm-act';
        x.dataset.eoTip = D.t('Удалить', 'Delete');
        x.setAttribute('aria-label', D.t('Удалить закладку', 'Delete bookmark'));
        x.innerHTML = D.bm.BM_X;
        r.append(th, tx, x);
        // «местами менять»: в виде «По чатам» без поиска — строку тянуть мышью внутри своего чата; номера — свои.
        if (!withChat && !needle) {
          r.draggable = true;
          r.addEventListener('dragstart', (e) => { peek(null); dragFrom = { p: c.p, id: b.id }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', b.name); r.setAttribute('data-eo-drag', ''); });
          r.addEventListener('dragend', () => { dragFrom = null; r.removeAttribute('data-eo-drag'); list.querySelectorAll('[data-eo-drop]').forEach((z) => z.removeAttribute('data-eo-drop')); });
          r.addEventListener('dragover', (e) => {
            if (!dragFrom || dragFrom.p !== c.p || dragFrom.id === b.id) return;
            e.preventDefault();
            const rr = r.getBoundingClientRect();
            r.setAttribute('data-eo-drop', e.clientY < rr.top + rr.height / 2 ? 'before' : 'after');
          });
          r.addEventListener('dragleave', () => r.removeAttribute('data-eo-drop'));
          r.addEventListener('drop', (e) => {
            if (!dragFrom || dragFrom.p !== c.p) return;
            e.preventDefault();
            e.stopPropagation();
            const after = r.getAttribute('data-eo-drop') === 'after', moved = dragFrom.id;
            r.removeAttribute('data-eo-drop');
            const ids = c.items.map((z) => z.id).filter((z) => z !== moved);
            ids.splice(ids.indexOf(b.id) + (after ? 1 : 0), 0, moved);
            dragFrom = null;
            D.bm.bmReorder(c.p, ids);
            render();
          });
        }
        r.addEventListener('click', (e) => { if (e.target.closest('.eo-bmm-act')) return; e.preventDefault(); peek(null); bmOpen(c.p, b.id); });
        r.addEventListener('keydown', (e) => { if (e.target === r && e.key === 'Enter') { e.preventDefault(); peek(null); bmOpen(c.p, b.id); } });
        r.addEventListener('pointerenter', () => { if (!dragFrom) peek(r, c.p, b); });
        r.addEventListener('pointerleave', () => peek(null));
        r.addEventListener('focus', () => { if (D.input.kbFocus(r)) peek(r, c.p, b); });
        r.addEventListener('blur', () => peek(null));
        x.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); peek(null); del(c.p, b.id); });
        return r;
      };
      if (view === 'time') {
        const flat = shown.flatMap((c) => c.items.map((b) => ({ c, b }))).sort((a, b) => (b.b.at || 0) - (a.b.at || 0));
        for (const { c, b } of flat) list.append(card(c, b, true));
      } else {
        for (const c of shown) {
          const g = document.createElement('div');
          g.className = 'eo-bmm-group';
          const h = document.createElement('button');
          h.type = 'button';
          h.className = 'eo-bmm-gh';
          h.title = c.p === location.pathname ? D.t('Этот чат', 'This chat') : D.t('Открыть чат', 'Open chat');
          const ht = document.createElement('span');
          ht.textContent = c.t;
          const hn = document.createElement('span');
          hn.className = 'eo-bmm-gn';
          hn.textContent = String(c.items.length);
          h.append(ht, hn);
          if (c.p === location.pathname) h.setAttribute('data-here', '');
          h.addEventListener('click', (e) => { e.preventDefault(); bmOpen(c.p); });
          g.append(h);
          for (const b of c.items) g.append(card(c, b, false));
          list.append(g);
        }
      }
      askShots(ids);
      thumbs();
    };
    const del = (path, id) => {
      D.bm.bmDelUndo(id, null, path, () => {
        if (bmmEl === veil) render();
        navBookmarks();
      });
    };
    q.addEventListener('input', render);
    sel.addEventListener('change', render);
    vb.addEventListener('click', () => { view = view === 'chat' ? 'time' : 'chat'; try { localStorage.setItem(BMM_VIEW, view); } catch {} render(); });
    m.querySelector('.eo-bmm-x').addEventListener('click', bmmClose);
    /* окно закладок — плавающее,
       как окно HTML (раздел 42б): без затемнения, чат под ним живой; тянется за шапку, размер — за правый нижний угол;
       место и размер помнит (новый ключ — прежний большой размер не возвращаем). Закрывают × и Esc (фокус в окне). */
    veil.classList.add('eo-bmm-float');
    const head = m.querySelector('.eo-bmm-head');
    try {
      const g = JSON.parse(localStorage.getItem(BMM_POS) || 'null');
      if (g && g.w >= 260 && g.h >= 200) Object.assign(m.style, { width: `${Math.min(g.w, innerWidth - 16)}px`, height: `${Math.min(g.h, innerHeight - 16)}px` });
      if (g && Number.isFinite(g.x)) Object.assign(m.style, { left: `${Math.max(8, Math.min(g.x, innerWidth - 160))}px`, top: `${Math.max(8, Math.min(g.y, innerHeight - 60))}px` });
    } catch {}
    const keep = () => { const r = m.getBoundingClientRect(); try { localStorage.setItem(BMM_POS, JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) })); } catch {} };
    head.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button, input, select')) return;
      e.preventDefault();
      const r = m.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      head.setPointerCapture(e.pointerId);
      head.style.cursor = 'grabbing';
      const mv = (ev) => Object.assign(m.style, { left: `${Math.max(8 - r.width + 120, Math.min(ev.clientX - dx, innerWidth - 120))}px`, top: `${Math.max(0, Math.min(ev.clientY - dy, innerHeight - 40))}px` });
      const end = () => { head.removeEventListener('pointermove', mv); head.style.cursor = ''; keep(); };
      head.addEventListener('pointermove', mv);
      head.addEventListener('pointerup', end, { once: true });
      head.addEventListener('lostpointercapture', end, { once: true });
    });
    const ro = new ResizeObserver(() => { if (m.isConnected && m.style.width) keep(); });
    m.addEventListener('pointerup', () => { if (!m.style.width) { const r = m.getBoundingClientRect(); m.style.width = `${Math.round(r.width)}px`; m.style.height = `${Math.round(r.height)}px`; } ro.observe(m); });
    // Esc: в поиске текст — очистить; иначе — закрыть.
    const onKey = (e) => {
      if (e.key !== 'Escape' || bmmEl !== veil) return;
      if (!m.contains(document.activeElement) && document.activeElement !== document.body) return; // фокус в чате — Esc его
      e.preventDefault();
      e.stopImmediatePropagation();
      if (document.activeElement === q && q.value) { q.value = ''; render(); return; }
      bmmClose();
    };
    addEventListener('keydown', onKey, { capture: true, signal });
    /* стандарт (как в меню и поиске): ↓ из поиска — к первой закладке, ↑↓ — по закладкам, ↑ с первой — в поиск;
       Enter в поиске — первая найденная, Enter на закладке — перейти (выше). */
    m.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      const rows = [...list.querySelectorAll('.eo-bmm-row')];
      const a = document.activeElement;
      if (a === q && e.key === 'Enter') { if (rows[0]) { e.preventDefault(); rows[0].click(); } return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      if (a !== q && !rows.includes(a)) return;
      const i = a === q ? -1 : rows.indexOf(a);
      const j = e.key === 'ArrowDown' ? Math.min(rows.length - 1, i + 1) : i - 1;
      e.preventDefault();
      if (j < 0) q.focus(); else rows[j]?.focus();
      if (j >= 0) rows[j]?.scrollIntoView({ block: 'nearest' });
    });
    list.addEventListener('scroll', () => peek(null), { passive: true });
    // Закладки поменялись — перерисовать: эта вкладка (D.bm.bmSave → bmmRefresh), другая — событие storage.
    veil.eoRefresh = () => { if (bmmEl !== veil) return; D.bm.bmCache = null; if (JSON.stringify(D.bm.bmAll()) !== shownRaw) render(); };
    const onStore = (e) => { if (e.key === D.bm.BM_KEY) bmmRefresh(); };
    addEventListener('storage', onStore, { signal });
    veil.eoCleanup = () => { ro.disconnect(); clearTimeout(peekT); D.bm.bmPeek(null); removeEventListener('keydown', onKey, { capture: true }); removeEventListener('storage', onStore); };
    bmmEl = veil;
    bmChatsRemember();
    render();
    document.body.append(veil);
    thumbs();
    veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: D.motion(140).duration, easing: 'ease-out' });
    m.animate([{ transform: 'translateY(6px) scale(0.99)' }, { transform: 'none' }], { duration: D.motion(160).duration, easing: 'ease-out' });
    q.focus({ preventScroll: true });
    navBookmarks();
  }
  // Закладка сохранена (D.bm.bmSave — общий путь всех правок) — открытое окно показывает новое. Раньше окно слушало
  // только событие storage, а оно приходит лишь в другие вкладки: закладка, добавленная в этой, в окне не появлялась.
  // Микрозадачей: сначала доделает своё тот, кто сохранял (× сам перерисовывает окно — тогда второй раз не рисуем).
  let bmmRefreshQ = false;
  function bmmRefresh() {
    if (!bmmEl || bmmRefreshQ) return;
    bmmRefreshQ = true;
    queueMicrotask(() => { bmmRefreshQ = false; bmmEl?.eoRefresh?.(); });
  }
  signal.addEventListener('abort', () => { bmmEl?.remove(); bmmEl = null; });
  D.bmMan = {
    navBookmarks, navOwnEls, navRowMake, bmChatTitleNow, bmChatsRemember, bmShot,
    bmNextCheck, get bmmEl() { return bmmEl; }, bmmOpen, bmmRefresh,
  };
})();
