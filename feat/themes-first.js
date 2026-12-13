// feat/themes-first.js — первое открытие: окно «Выберите тему» (сетка тем, «Готово», подсказка «Оформление» слева).
// r11-temy: после установки, пока тема не выбрана, — предложить тему один раз.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/31-themes.css, css/61-themes.css.
// Опоры: D.SEL, D.T, D.el, D.icon, D.menu, D.motion, D.onStart, D.signal, D.t,
//   feat/themes.js (D.themes.THEME_KEY, D.themes.CUSTOM_ACTIVE, D.themes.theme +3),
//   core/store.js (D.store.get, D.store.set, D.store.lookBase), core/store-2.js (D.store.lookGet, D.store.lookPut),
//   feat/themes-2.js (D.themes.activeCustom, D.themes.applyTheme), feat/html.js (D.hv.hvIcon),
//   core/loop.js (D.loop.schedule), kit/overlay.js (D.overlay.add).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт D.themesFirst: firstOpen, firstClose.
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
  const chosen = () => !!(D.store.lookGet(D.themes.THEME_KEY) || D.themes.activeCustom());
  const otherDialog = () => [...document.querySelectorAll(D.SEL.nativeDialog)].some((d) => d.getClientRects().length); // свои окна (закладки…) — тоже ждём
  D.icon.add('temy-x', ['M6 6l12 12', 'M18 6L6 18']);

  function firstClose(keep) {
    if (!veil) return;
    const v = veil;
    veil = null;
    done();
    v.eoClose?.(keep);
    v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D.motion().duration, easing: 'ease-in' }).finished.then(() => v.remove(), () => v.remove());
  }

  function firstOpen() {
    if (veil) return;
    D.menu?.shut?.();
    const was = { t: D.store.lookGet(D.themes.THEME_KEY), c: D.store.lookGet(D.themes.CUSTOM_ACTIVE) };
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
    const foot = D.el('div', { class: 'eo-first-foot' }, D.el('span', { class: 'eo-first-note', text: D.t('Сменить тему можно когда угодно: «Оформление» слева', 'You can change it any time: Appearance on the left') }), ok);
    // Сразу сказать, что это такое (в меню «Оформление» строки-шапки больше нет, поэтому — здесь, в окне первого
    // открытия). Без «скин».
    const lead = D.el('div', { class: 'eo-first-lead', text: D.t('Darhanio — цвета чатов и удобства для Claude Code', 'Darhanio adds chat colors and handy extras to Claude Code') });
    m.append(head, lead, grid, foot);
    v.append(m);
    const tiles = () => [...grid.querySelectorAll('.eo-first-tile')];
    const mark = () => { for (const b of tiles()) { const on = b.dataset.eoThemeId === cur; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; } };
    function pick(id) {
      cur = id;
      D.store.lookPut({ [D.themes.THEME_KEY]: id, [D.themes.CUSTOM_ACTIVE]: null });
      D.themes.applyTheme();
      D.loop.schedule();
      mark();
    }
    v.eoClose = (keep) => {
      off();
      removeEventListener('storage', onStore);
      if (keep) { D.store.lookBase(D.themes.THEME_KEY, cur); return; } // общий слой — новые вкладки в этой теме
      if (D.store.lookGet(D.themes.THEME_KEY) !== was.t) { // перебирал плитки — вернуть тему, что была до окна
        D.store.lookPut({ [D.themes.THEME_KEY]: was.t, [D.themes.CUSTOM_ACTIVE]: was.c });
        D.themes.applyTheme();
        D.loop.schedule();
      }
    };
    x.addEventListener('click', () => firstClose(false));
    ok.addEventListener('click', () => firstClose(true));
    v.addEventListener('pointerdown', (e) => { if (e.target === v) firstClose(false); });
    // ←→↑↓ — по плиткам (вверх/вниз — на ряд), пробел — выбрать (кнопка), Enter — выбрать и «Готово», Tab — к «Готово».
    grid.addEventListener('keydown', (e) => {
      const all = tiles(), i = all.indexOf(document.activeElement);
      if (i < 0 || e.metaKey || e.ctrlKey || e.altKey) return;
      const cols = Math.max(1, Math.round(grid.clientWidth / all[0].offsetWidth));
      const j = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + cols, ArrowUp: i - cols, Home: 0, End: all.length - 1 }[e.key];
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
    (tiles().find((b) => b.dataset.eoThemeId === cur) || ok).focus({ preventScroll: true });
  }

  // Ждём страницу claude.ai (левая панель с нашими строками) и паузу без чужих окон; тема выбрана раньше — молча 'done'.
  D.onStart(() => {
    if (!ask()) return;
    if (chosen()) { done(); return; }
    let n = 0;
    const tick = () => {
      if (signal.aborted || veil || !ask()) return;
      if (chosen()) { done(); return; }
      const ready = document.querySelector('[data-eo-looknav]') && !otherDialog() && !document.querySelector('.eo-theme-menu');
      n = ready ? n + 1 : 0;
      if (n >= 2) firstOpen(); else setTimeout(tick, TICK);
    };
    setTimeout(tick, TICK);
  });
  // Копию сменило автообновление — окно убрать, не помечая 'done': без её слушателей Esc и «щелчок мимо» не работали, а новая
  // копия ждала, пока это окно уйдёт (otherDialog), и не открывала своё.
  signal.addEventListener('abort', () => { const v = veil; veil = null; if (!v) return; try { v.eoClose(false); } catch (err) { console.debug('Darhanio: окно темы при смене копии', err); } v.remove(); });
  D.themesFirst = { firstOpen, firstClose };
})();
