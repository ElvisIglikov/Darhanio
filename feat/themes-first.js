// feat/themes-first.js — первое открытие: окно «Выберите тему» (сетка тем, «Готово», подсказка «Оформление» слева).
// r11-temy: после установки, пока тема не выбрана, — предложить тему один раз.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/61-themes.css.
// Опоры: D.SEL, D.T, D.el, D.icon, D.motion, D.onStart, D.signal, D.t,
//   feat/themes.js (D.themes.THEME_KEY, D.themes.chatAny, D.themes.theme +5),
//   core/store.js (D.store.get, D.store.set, D.store.lookBase),
//   kit/overlay.js (D.overlay.ESC_BUSY, D.overlay.shown, D.overlay.add),
//   core/store-2.js (D.store.lookGet, D.store.lookPut), feat/themes-2.js (D.themes.activeCustom, D.themes.applyTheme),
//   feat/improve.js (D.improve.consentPending), kit/menu.js (D.menu.shut), feat/html.js (D.hv.hvIcon),
//   core/loop.js (D.loop.schedule), feat/uizoom.js (D.uizoom.asideW), feat/dock-4.js (D.dock.promptHasContent).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// Пишет в чужое: D.themes.preview.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - показ один раз: метку darhanio.temy.first = 'ask' ставит core/store.js только новому человеку (нет наших ключей);
//     закрыл окно любым способом — 'done', больше не показываем. Прежним людям окна нет.
//   - выбор в сетке сразу виден на странице (как в меню «Оформление»); «Готово» (и Enter на плитке) оставляет его и
//     кладёт в общий слой — новые вкладки откроются в нём же; Esc, × и щелчок мимо — отмена: тема как до окна.
//   - вид — как окно закладок (feat/bm-manager.js): шапка 34 px со значком, заголовком и ×, скругление 12 px.
// Камни:
//   - окно ждёт, пока на странице нет чужого диалога claude.ai (например, «Включить уведомления»): два окна разом не
//     показываем.
// Проверка: живой стенд с чистым профилем (plans/shots/r11-temy/).
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const FIRST_KEY = 'darhanio.temy.first';
  let veil = null;
  const TICK = 700; // мс между проверками «страница готова»
  const ask = () => D.store.get(FIRST_KEY) === 'ask';
  const done = () => D.store.set(FIRST_KEY, 'done');
  // (ревью Astra, важно 3): своя тема хоть у одного чата — тоже выбор; окно не откроется и не запишет её как общую.
  const chosen = () => !!(D.store.lookGet(D.themes.THEME_KEY) || D.themes.activeCustom() || D.themes.chatAny());
  /* Ждём (0.8.444): меню, окна (закладки…), «Оформление», просмотр, вопрос о разборе — плавающее окно (role=region),
     с паузой до его появления (D.improve.consentPending). Видимость — D.overlay.shown (диалог под inert не открыт). */
  D.SEL.add('temy', { firstBusy: `${D.overlay.ESC_BUSY}, [role="alertdialog"]` });
  const busy = () => D.improve.consentPending || [...document.querySelectorAll(D.SEL.firstBusy)].some(D.overlay.shown);
  D.icon.add('temy-x', ['M6 6l12 12', 'M18 6L6 18']);

  function firstClose(keep) {
    if (!veil) return;
    const v = veil;
    veil = null;
    v.eoClose?.(keep);
    done(); // другие вкладки должны увидеть уже сохранённую тему
    v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D.motion().duration, easing: 'ease-in' }).finished.then(() => v.remove(), () => v.remove());
  }

  function firstOpen() {
    if (veil) return;
    D.menu?.shut?.();
    const back = document.activeElement;
    let cur = D.themes.theme();
    const v = D.el('div', { class: 'eo-first-veil' });
    const m = D.el('div', { class: 'eo-first', role: 'dialog', 'aria-modal': 'true', 'aria-label': D.t('Выберите тему', 'Choose a theme') });
    const x = D.el('button', { type: 'button', class: 'eo-first-x', 'aria-label': D.T.close, 'data-eo-tip': D.t('Закрыть (Esc)', 'Close (Esc)') }, D.icon('temy-x'));
    const head = D.el('div', { class: 'eo-first-head' }, D.el('span', { class: 'eo-first-ic' }, D.hv.hvIcon('palette', 16)), D.el('b', { text: D.t('Выберите тему', 'Choose a theme') }), x);
    const grid = D.el('div', { class: 'eo-first-grid', role: 'radiogroup', 'aria-label': D.t('Темы', 'Themes') });
    const group = (name, list) => [D.el('div', { class: 'eo-first-grp', text: name }), ...list.map((t) => {
      const b = D.el('button', { type: 'button', class: 'eo-first-tile', role: 'radio', dataset: { eoThemeId: t.id } },
        D.el('span', { class: 'eo-first-sw', style: { background: D.themes.themeSwatch(t) } }), D.el('span', { class: 'eo-first-name', text: t.name }));
      b.addEventListener('click', () => pick(t.id));
      return b;
    })];
    const grad = D.themes.THEMES.filter((t) => D.themes.isGrad(t.id));
    grid.append(...group(D.t('Градиенты', 'Gradients'), grad), ...group(D.t('Однотонные', 'Solid'), D.themes.THEMES.filter((t) => !D.themes.isGrad(t.id))));
    const ok = D.el('button', { type: 'button', class: 'eo-first-ok', text: D.t('Готово', 'Done') });
    const foot = D.el('div', { class: 'eo-first-foot' }, D.el('span', { class: 'eo-first-note', text: D.t('Сменить тему — «Оформление» слева → «Цвета»', 'Change it later in Appearance → Colors on the left') }), ok);
    // Сразу сказать, что это такое (в меню «Оформление» строки-шапки больше нет, поэтому — здесь, в окне первого
    // открытия). Без «скин».
    const lead = D.el('div', { class: 'eo-first-lead', text: D.t('Darhanio — цвета чатов и удобства для Claude Code', 'Darhanio adds chat colors and handy extras to Claude Code') });
    m.append(head, lead, grid, foot);
    v.append(m);
    const tiles = () => [...grid.querySelectorAll('.eo-first-tile')];
    const mark = () => { for (const b of tiles()) { const on = b.dataset.eoThemeId === cur; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; } };
    function pick(id) {
      if (veil !== v) return;
      cur = D.themes.preview = id;
      D.themes.applyTheme();
      D.loop.schedule();
      mark();
    }
    v.eoClose = (keep) => {
      off();
      removeEventListener('storage', onStore);
      if (keep) {
        if (D.themes.preview) D.store.lookPut({ [D.themes.THEME_KEY]: cur, [D.themes.CUSTOM_ACTIVE]: null });
        D.store.lookBase(D.themes.THEME_KEY, cur);
      }
      D.themes.preview = null;
      if (!keep && !signal.aborted) { // в другой вкладке уже могли выбрать тему — читаем заново
        D.themes.applyTheme();
        D.loop.schedule();
      }
      if (v.contains(document.activeElement) && back?.isConnected) back.focus({ preventScroll: true });
      v.inert = true;
    };
    x.addEventListener('click', () => firstClose(false));
    ok.addEventListener('click', () => firstClose(true));
    v.addEventListener('pointerdown', (e) => { if (e.target === v) { e.preventDefault(); firstClose(false); } });
    m.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || e.target !== (e.shiftKey ? x : ok)) return;
      e.preventDefault();
      (e.shiftKey ? ok : x).focus();
    });
    // ←→↑↓ — по плиткам (вверх/вниз — на ряд), пробел — выбрать (кнопка), Enter — выбрать и «Готово», Tab — к «Готово».
    grid.addEventListener('keydown', (e) => {
      const all = tiles(), i = all.indexOf(document.activeElement);
      if (i < 0 || e.metaKey || e.ctrlKey || e.altKey) return;
      let j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key];
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        // Группы начинаются с новой строки. В последнем ряду градиентов одна плитка, а не четыре.
        const y = all[i].offsetTop;
        const next = e.key === 'ArrowUp' ? all.findLast((b) => b.offsetTop < y) : all.find((b) => b.offsetTop > y);
        const row = all.filter((b) => b.offsetTop === (next || all[i]).offsetTop);
        j = all.indexOf(row.find((b) => b.offsetLeft === all[i].offsetLeft) || row.at(-1));
      }
      if (e.key === 'Enter') { e.preventDefault(); pick(all[i].dataset.eoThemeId); firstClose(true); return; } // Enter — выбрать и «Готово»
      if (j == null) return;
      e.preventDefault();
      const t = all[Math.max(0, Math.min(all.length - 1, j))];
      t.focus();
      pick(t.dataset.eoThemeId);
    });
    const off = D.overlay.add({ id: 'temy-first', prio: 2071, el: () => v, isOpen: () => v.isConnected, close: () => firstClose(false) });
    const onStore = (e) => { if (e.key === FIRST_KEY && e.newValue === 'done' && veil === v) { veil = null; v.eoClose(false); v.remove(); } }; // закрыли в другой вкладке
    addEventListener('storage', onStore, { signal });
    veil = v;
    mark();
    document.body.append(v);
    v.animate([{ opacity: 0 }, { opacity: 1 }], { duration: D.motion(140).duration, easing: 'ease-out' });
    m.animate([{ transform: 'translateY(6px) scale(0.99)' }, { transform: 'none' }], { duration: D.motion(160).duration, easing: 'ease-out' });
    (tiles().find((b) => b.dataset.eoThemeId === cur) || ok).focus(); // на низком экране докрутить сетку до выбранной
  }

  /* — вид нового (
     21: — снимок 260
     «Недавние» свёрнуты, виден открытый чат).
     Пока окно темы не показано (метка 'ask' — только новому): левую панель раскрыть, если claude.ai запомнил её свёрнутой,
     и свернуть «Недавние» — по одному нажатию на страницу; дальше — как человек оставит. Шторка узкого окна (ширины нет)
     не трогаем. Опоры — D.SEL.leftPanel, sbShow (feat/fullview.js), recentsLabel и groupToggle (feat/nav-notes.js), только чтение. */
  const vid = { sb: false, rec: false };
  function novyjVid() {
    const a = document.querySelector(D.SEL.leftPanel), w = a && D.uizoom.asideW(a);
    if (!vid.sb && w) {
      vid.sb = true;
      if (w < 80) document.querySelector(D.SEL.sbShow)?.click();
    }
    const lab = vid.rec || !(w >= 80) ? null : [...document.querySelectorAll(D.SEL.recentsLabel)].find((x) => x.getClientRects().length);
    if (!lab) return;
    vid.rec = true;
    const c = lab.querySelector(D.SEL.groupToggle);
    if (c?.getAttribute('aria-expanded') !== 'false') c?.click();
  }

  // Ждём страницу claude.ai (левая панель с нашими строками) и паузу без чужих окон; тема выбрана раньше — молча 'done'.
  D.onStart(() => {
    if (!ask()) return;
    if (chosen()) { done(); return; }
    let n = 0;
    const tick = () => {
      if (signal.aborted || veil || !ask()) return;
      novyjVid();
      if (chosen()) { done(); return; }
      const ready = !document.hidden && document.querySelector('[data-eo-looknav]') && !busy() && !D.dock.promptHasContent();
      n = ready ? n + 1 : 0;
      if (n >= 2) firstOpen(); else setTimeout(tick, TICK);
    };
    setTimeout(tick, TICK);
  });
  // Копию сменило автообновление — окно убрать, не помечая 'done': без её слушателей Esc и «щелчок мимо» не работали, а новая
  // копия ждала, пока это окно уйдёт (busy), и не открывала своё.
  signal.addEventListener('abort', () => { const v = veil; veil = null; if (!v) return; try { v.eoClose(false); } catch (err) { console.debug('Darhanio: окно темы при смене копии', err); } v.remove(); });
})();
