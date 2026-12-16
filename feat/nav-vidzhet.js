// feat/nav-vidzhet.js — левая панель: виджет на месте заметок — калькулятор и календарь вместо заметок под «Недавними».
//   Строки «Заметки», «Калькулятор», «Календарь» переключают, что в карточке под свёрнутыми «Недавними».
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/66-nav.css.
// Опоры: D.KEYS, D.SEL, D.signal, core/store.js (D.store.get, D.store.set),
//   feat/nav-notes.js (D.navNotes.on, D.navNotes.toggle), feat/ext-api.js (D.ext.extOpen, D.ext.extLoad),
//   feat/ext-dock.js (D.ext.wdockState, D.ext.wdockSet), feat/bm-manager.js (D.bmMan.navBookmarks).
// Зовут: feat/nav-own.js ×4.
// Отдаёт D.navVid: pick, notes, shown, apply.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - –00:42 (снимок 1213-162): «калькулятор… под заметками… здесь калькулятор… появлялся на этом
//     месте… что-то вроде виджета переключаемого»; порядок: Поиск, Оформление, Заметки, Калькулятор — над виджетом.
//     Место — карточка заметок (feat/nav-notes.js: видна при свёрнутых «Недавних»); здесь — только что в ней. KEY —
//     'calc' | 'calendar': карточка показывает модуль вместо заметок (заметки прячет CSS 66 — следом стоит .eo-navvid);
//     нет KEY — заметки. Код заметок не трогаем: показать или спрятать карточку — D.navNotes.toggle, как строка «Заметки».
//   - строка модуля: карточка не видна или в ней другое — показать этот модуль (свернув «Недавние», как «Заметки»);
//     видна с ним — спрятать карточку, следующий показ — заметки. «Заметки»: в карточке модуль — заметки на том же месте.
//   - содержимое рисует модуль по договору панели над полем ввода (feat/ext-dock.js): mod.dock(host, { signal, close,
//     focus }) → { close }; калькулятор — ext/calc.js dock, календарь — ext/calendar.js dock (его ✕ — close: спрятать).
//     Карточки нет (нет «Недавних» на странице) — модуль открывается окном, как из «Расширений».
//   - клавиши карточки — только ей (claude.ai не перехватывает набор); Esc — фокус из карточки, как у заметок слева.
//   - высота — до низа прокрутки левой панели (не меньше 200 px), как у заметок.
// Камни:
//   - календарь в карточке и в панели над полем ввода сразу — модуль один (dockApi): панель над полем закрываем.
// Проверка: живой стенд — plans/shots/r25-levaya/.
// Образец вызова:
//   D.navVid.pick('calc');   // строка «Калькулятор»: показать в карточке ↔ спрятать карточку
//   D.navVid.notes();        // строка «Заметки»: заметки в карточке (был модуль — на его месте)
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const KEY = 'darhanio.nav.vid'; // 'calc' | 'calendar' — что в карточке вместо заметок; нет — заметки
  const IDS = ['calc', 'calendar'];
  D.KEYS.add('levaya', { [KEY]: { where: 'local' } });
  let host = null, hostId = '', hostAc = null, inst = null, ro = null, focusAt = 0; // focusAt — когда нажали строку: фокус в модуль, если карточка встанет вскоре
  const cur = () => { const v = D.store.get(KEY); return IDS.includes(v) ? v : ''; };
  const shown = () => (cur() && D.navNotes.on() ? cur() : ''); // модуль, видный в карточке сейчас; '' — заметки или ничего
  const card = () => document.querySelector('.eo-snotes');
  const recents = () => [...document.querySelectorAll(D.SEL.recentsLabel)].some((x) => x.getClientRects().length); // опора feat/nav-notes.js

  function pick(id) {
    if (shown() === id) { D.store.set(KEY, null); D.navNotes.toggle(false); apply(); return; }
    // Карточке негде встать (на странице нет «Недавних») — окно, как из «Расширений».
    if (!recents()) { D.store.set(KEY, null); D.ext.extOpen(id); return; }
    D.store.set(KEY, id);
    focusAt = Date.now();
    // «Недавние» раскрыты — их сворачивает D.navNotes.toggle щелчком claude.ai: карточка встанет со следующим apply.
    if (!D.navNotes.on()) D.navNotes.toggle(true);
    apply();
    D.bmMan.navBookmarks(); // aria-pressed строк — сразу
  }
  function notes() {
    const was = shown();
    D.store.set(KEY, null);
    apply();
    if (was) D.navNotes.toggle(true); // карточка видна — остаётся, в ней заметки (фокус — в заметку)
    else D.navNotes.toggle();
  }
  function apply() {
    if (signal.aborted) return;
    const id = shown(), sn = id ? card() : null;
    if (!sn) { drop(); return; }
    if (host && hostId !== id) drop();
    if (!host) make(id);
    if (sn.nextElementSibling !== host) sn.after(host);
    fit();
  }
  function drop() {
    if (!host) return;
    const i = inst;
    inst = null;
    hostAc.abort();
    host.remove();
    host = ro = null;
    hostId = '';
    i?.close();
  }
  function make(id) {
    host = document.createElement('div');
    host.className = 'eo-navvid';
    host.dataset.eoVid = id;
    hostId = id;
    hostAc = new AbortController();
    const sig = AbortSignal.any([signal, hostAc.signal]), h = host, focus = Date.now() - focusAt < 3000;
    focusAt = 0;
    h.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !e.isComposing && !e.defaultPrevented) { e.preventDefault(); e.stopPropagation(); document.activeElement?.blur(); return; }
      e.stopPropagation();
    }, { signal: sig });
    D.ext.extLoad(id).then((m) => {
      if (sig.aborted || !m?.dock) return;
      if (D.ext.wdockState().id === id) D.ext.wdockSet('');
      inst = m.dock(h, { signal: sig, focus, close: () => { if (shown() === id) pick(id); } }) || null;
      if (focus && id !== 'calc') setTimeout(() => { if (!sig.aborted) h.querySelector('[tabindex], button, input')?.focus({ preventScroll: true }); }, 30);
    });
    const o = ro = new ResizeObserver(() => fit());
    requestAnimationFrame(() => { const sc = h.closest(D.SEL.navScroll); if (sc && !sig.aborted) o.observe(sc); });
    sig.addEventListener('abort', () => o.disconnect());
  }
  // До низа прокрутки левой панели: место под карточкой — её, не меньше 200 px (как заметки, feat/nav-notes.js).
  function fit() {
    const sc = host?.closest(D.SEL.navScroll);
    if (!sc) return;
    const top = host.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop;
    const h = `${Math.max(200, Math.floor(sc.clientHeight - top - 8))}px`;
    if (host.style.height !== h) host.style.height = h;
  }

  addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return;
    apply();
    D.bmMan.navBookmarks();
  }, { signal });
  signal.addEventListener('abort', drop);

  D.navVid = { pick, notes, shown, apply };
})();
