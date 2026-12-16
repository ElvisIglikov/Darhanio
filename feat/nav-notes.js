// feat/nav-notes.js — левая панель: заметки под свёрнутыми «Недавними».
//   Когда видны заметки, место панели, высота, кнопка «Заметки» и флаг «Показывать автоматически».
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/66-nav.css.
// Опоры: D.KEYS, D.SEL, D.early, D.signal, D.t, core/store.js (D.store.get, D.store.set),
//   feat/ext-api.js (D.ext.extLoad), feat/bm-manager.js (D.bmMan.navBookmarks), kit/toast.js (D.ui.toast),
//   feat/html.js (D.hv.hvIcon).
// Зовут: feat/nav-own.js ×3, feat/nav-vidzhet.js ×2, feat/ext-api.js ×1.
// Отдаёт D.navNotes: on, toggle, apply, ver, navItems.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - ~. Состояния: (а) «Недавние» раскрыты — все
//     чаты; (б) свёрнуты — строка открытого чата (её claude.ai оставляет сам) и заметки; (в) свёрнуты без заметок.
//     Свёртка родная (claude.ai помнит её сам); свернули любым путём — (б) при флаге AUTO, иначе (в) (по умолчанию):
//     ловим смену aria-expanded подписи в apply. Флаг — в меню панели (ext/notes-a|b/notes.js context, opts.items); снятие не
//     прячет открытые сейчас заметки — только следующие свёртки.
//   - флаг по умолчанию снят: заметки встают на место «Недавних» только по кнопке.
//   - кнопка «Заметки» (feat/nav-own.js): заметки не видны — (б) (раскрытые «Недавние» сворачиваем сами), фокус в
//     заметку; видны — прячет: открыла их эта же кнопка из (а) — назад в (а), иначе (в). Видны — строка подсвечена (13.12 02:11, Т8).
//     KEY — в localStorage claude.ai: один во всех чатах и вкладках (событие storage).
//   - содержимое панели — модуль заметок (ext/notes-a|b/notes.js, side; версия — ниже), в том числе список и напоминания.
//     Здесь только место: панель следом за группой «Недавние» ([data-eo-notesmode], CSS 66).
//   - высота — до низа прокрутки левой панели (не меньше 200 px): длинная заметка прокручивается внутри панели.
//   - версии заметок A и B: VER — 'a' (Claude) | 'b' (Astra), нет — 'a'.
//     Пункт «Версия  Claude ›» с подменю «Claude | Astra», выбранная отмечена — одинаковый в меню правой кнопки виджета (opts.items, последним над «Файл заметок…») и строки «Заметки»
//     (navItems → feat/nav-own.js navRowItems). Смена: flush
//     активной → загрузка другой → close активной → side() другой в тот же host, та же заметка (dnotes.side); не
//     загрузилась — остаётся прежняя и плашка. Другие вкладки — по событию storage (ТЗ plans/zametki-sravnenie §3.5).
// Камни:
//   - опора claude.ai — [data-row-key="label:recents"] (подпись группы «Недавние»); копий группы на странице несколько
//     (по режимам), берём видимую. Нет её — панели нет, список не трогаем.
//   - свёртку видим по aria-expanded её [data-group-toggle] (claude.ai: свёрнута — "false"); узел подписи при свёртке
//     тот же (проверено 12.12) — смену ловим только на одном узле: новая подпись (перерисовка) — не свёртка.
// Проверка: живой стенд — plans/shots/r16-zametki2/; юнит — tools/test/unit/zametki-chekl.test.js (разметка чек-листа).
// Образец вызова:
//   D.navNotes.toggle();            // строка «Заметки»: показать заметки (свернув «Недавние») ↔ спрятать
//   D.navNotes.apply();             // из navOwnRows: встать на место после перерисовки claude.ai
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const KEY = 'darhanio.nav.notes'; // '1' — под свёрнутыми «Недавними» заметки; '0' — без них; нет — по флагу AUTO
  const AUTO = 'darhanio.nav.notesauto'; // '1' — «Показывать автоматически» включён; нет (и '0') — снят
  const VER = 'darhanio.notes.ver'; // версия заметок: 'a' | 'b'; нет — 'a'
  D.KEYS.add('levaya', { [KEY]: { where: 'local' }, [AUTO]: { where: 'local' }, [VER]: { where: 'local' } });
  // Опоры claude.ai: подпись группы «Недавние», её кнопка-свёртка, прокрутка левой панели.
  D.SEL.add('levaya', { recentsLabel: '[data-row-key="label:recents"]', groupToggle: '[data-group-toggle]', navScroll: '.dframe-nav-scroll' });
  // Опоры редактора снимка в заметке. Редактор открывается на пустой прозрачной подложке.
  D.SEL.add('levaya', {
    noteFileTile: '[data-note-file]', noteSheetImage: 'img',
    noteSheets: '.epitaxy-prompt [data-cds-composer-attachments-row] [data-cds-attachment]',
    noteOpenSheet: '[data-cds="CardLink"]', noteRemoveSheet: '[data-cds-attachment-remove]',
    noteClose: 'button[aria-label="Закрыть"], button[aria-label="Close"]',
    noteClear: 'button[aria-label="Очистить всё"], button[aria-label="Clear all"]',
    noteImageBox: '[data-image-annotator-popup] > *', noteTool: 'button',
    noteOtherLayer: '.eo-viewer, button, [role="toolbar"]',
    noteEditText: 'input, textarea, [contenteditable="true"]',
    noteMenuOpen: '[role="menu"][data-open], .eo-ctx, .eo-vw-set[data-open]',
  });
  let host = null, hostAc = null, view = null, want = null; // want — { id, focus }: что сделать, когда панель встанет
  let shown = null, swapN = 0; // shown — модуль версии в host ({ v, m }); swapN — последняя смена (щелчки подряд)
  let ro = null, roSec = null; // высота панели: прокрутка левой панели и группа «Недавние» (её высота — со строкой чата)
  let lastLab = null, lastOpen = null; // видимая подпись «Недавние» и была ли группа раскрыта при прошлом apply
  let hold = null; // заметки для ближайшей свёртки от кнопки «Заметки» ('1'); null — по флагу AUTO
  let back = false; // заметки открыла «Заметки» из раскрытых «Недавних» — её второе нажатие раскроет их назад
  const recents = () => [...document.querySelectorAll(D.SEL.recentsLabel)].find((x) => x.getClientRects().length) || null;
  const caret = (lab) => lab?.querySelector(D.SEL.groupToggle) || null;
  const opened = (lab) => caret(lab)?.getAttribute('aria-expanded') !== 'false';
  const auto = () => D.store.get(AUTO) === '1';
  const ver = () => (D.store.get(VER) === 'b' ? 'b' : 'a');
  const NAME = { a: 'Claude', b: 'Astra' }; // чья версия: A — Claude, B — Astra
  const pickVer = (x) => { if (x !== ver()) { D.store.set(VER, x); swap(x); } };
  // Модуль версии и её CSS: side() ставит корень, когда стиль уже стоит — без вспышки без оформления.
  const loadVer = (v) => Promise.all([D.ext.extLoad(`notes-${v}`), globalThis.DarhanioExt?.style(`ext/notes-${v}/notes.css`)]).then(([m]) => m);
  const want1 = () => { const v = D.store.get(KEY); return v === '1' || (v == null && auto()); };
  const on = () => { const lab = recents(); return !!lab && !opened(lab) && want1(); }; // заметки видны: (б)

  // «Заметки»: не видны — свернуть «Недавние» (если раскрыты) и показать; видны — спрятать, а если их открыла эта
  // кнопка из раскрытых «Недавних» — раскрыть назад (два нажатия — как было).
  function toggle(v = !on(), opts = {}) {
    const lab = recents();
    D.store.set(KEY, v ? '1' : '0');
    want = v ? { focus: true, ...opts } : null;
    if (v) {
      back = !!lab && opened(lab);
      if (back) { hold = '1'; caret(lab).click(); }
    } else if (back) {
      back = false;
      if (lab && !opened(lab)) caret(lab).click();
    }
    apply();
    D.bmMan.navBookmarks(); // aria-pressed строки «Заметки» — сразу
  }
  function apply() {
    if (signal.aborted) return;
    const lab0 = recents(), op = lab0 ? opened(lab0) : null;
    // Свёртка «Недавних» любым путём (щелчок, Enter, пробел, кнопка «Заметки»): заметки под строкой чата — по флагу
    // «Показывать автоматически» или по кнопке. Раскрыли — кнопка «Заметки» больше не «назад».
    if (lab0 && lab0 === lastLab && lastOpen !== op) {
      if (!op) D.store.set(KEY, hold ?? (auto() ? '1' : '0'));
      else back = false;
      hold = null;
    }
    lastLab = lab0; lastOpen = op;
    const lab = lab0 && !op && want1() ? lab0 : null, sec = lab?.parentElement, anch = sec?.parentElement;
    for (const s of document.querySelectorAll('[data-eo-notesmode]')) if (s !== sec) s.removeAttribute('data-eo-notesmode');
    if (!anch) { drop(); return; }
    if (!sec.hasAttribute('data-eo-notesmode')) sec.setAttribute('data-eo-notesmode', '');
    if (!host) make();
    if (host.previousElementSibling !== sec) sec.after(host);
    // Строка открытого чата под «Недавние» пришла или ушла (новый чат попал в список, переход в чат не из списка) —
    // группа сменила высоту, панель сдвинулась: высоту заново, иначе низ уйдёт под край или останется пустое место.
    if (roSec !== sec) { if (roSec) ro.unobserve(roSec); ro.observe(sec); roSec = sec; }
    fit();
    if (want && view) { const w = want; want = null; if (w.id) view.pick(w.id); if (w.focus) view.focus(); }
  }
  function drop() {
    if (!host) return;
    shown?.m.close(); // §3.2.7: модуль снят (live = false) — иначе после смены версии из другой вкладки писали бы обе
    hostAc.abort();
    host.remove();
    host = view = ro = roSec = shown = null;
  }
  function make() {
    host = document.createElement('div');
    host.className = 'eo-snotes';
    hostAc = new AbortController();
    const sig = AbortSignal.any([signal, hostAc.signal]), h = host, w0 = want, v = ver();
    want = null;
    loadVer(v).then((m) => {
      if (sig.aborted || !m?.side) return;
      mount(h, sig, v, m, { id: w0?.id, focus: !!w0?.focus });
      if (want) apply();
      if (ver() !== v) swap(ver()); // версию сменили, пока грузилась эта (другая вкладка)
    });
    const o = ro = new ResizeObserver(() => fit());
    requestAnimationFrame(() => { const sc = h.closest(D.SEL.navScroll); if (sc && !sig.aborted) o.observe(sc); });
    sig.addEventListener('abort', () => o.disconnect());
  }
  function mount(h, sig, v, m, o) {
    const editor = { sel: D.SEL, annot: D.annot, sync: D.sync };
    shown = { v, m };
    view = m.side(h, sig, { ...o, viewer: D.viewer, early: D.early, editor, items: () => [
      { label: D.t('Показывать автоматически', 'Show automatically'), icon: 'side', checked: auto(), fn: () => D.store.set(AUTO, auto() ? null : '1') },
      // «Версия ›» — подменю, как «Шрифт ›»; Esc и щелчок мимо закрывают меню без смены.
      { id: 'notes-ver', icon: 'cols', label: D.t('Версия', 'Version'), value: () => NAME[ver()],
        items: ['a', 'b'].map((x) => ({ label: NAME[x], on: () => ver() === x, pick: () => pickVer(x) })) },
    ] });
  }
  // Смена версии в том же host: дописать активную, загрузить другую, снять активную, поставить другую на ту же заметку
  // (её id обе берут из dnotes.side). Фокус не берём — поле чата его не теряет. Загрузка не удалась — прежняя остаётся.
  async function swap(v) {
    if (!host || !shown || shown.v === v) return;
    const n = ++swapN, h = host, sig = AbortSignal.any([signal, hostAc.signal]), old = shown;
    await view?.flush?.();
    const m = await loadVer(v);
    if (n !== swapN || sig.aborted || host !== h || shown !== old || ver() !== v) return; // пока грузилась, выбрали прежнюю
    if (!m?.side) {
      if (D.store.get(VER) === v) D.store.set(VER, old.v);
      D.ui.toast(D.t(`Версия ${NAME[v]} не загрузилась`, `${NAME[v]} version failed to load`), 3500);
      return;
    }
    old.m.close();
    mount(h, sig, v, m, {});
  }
  // Пункты меню правой кнопки строки «Заметки» (D.menu, feat/nav-own.js navRowItems): показать или спрятать,
  // «Показывать автоматически» и «Версия ›» — та же, что в меню виджета.
  // Отметка и выбор версии — по ключу, не по показанной: выбор виден сразу, пока другая грузится; выбор прежней
  // возвращает ключ, и swap() другой не доводится.
  function navItems() {
    const ic = (name) => D.hv.hvIcon(name, 16);
    return [
      { id: 'notes-show', icon: ic('note'), label: on() ? D.t('Скрыть заметки', 'Hide notes') : D.t('Показать заметки', 'Show notes'), run: () => toggle() },
      { id: 'notes-auto', icon: ic('side'), label: D.t('Показывать автоматически', 'Show automatically'), check: auto(), run: () => D.store.set(AUTO, auto() ? null : '1') },
      { id: 'notes-ver', icon: ic('cols'), label: D.t('Версия', 'Version'), value: () => NAME[ver()],
        sub: ['a', 'b'].map((x) => ({ label: NAME[x], check: () => ver() === x, run: () => pickVer(x) })) },
    ];
  }
  // До низа прокрутки левой панели: место под панелью — её, не меньше 200 px.
  function fit() {
    const sc = host?.closest(D.SEL.navScroll);
    if (!sc) return;
    const top = host.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop;
    const h = `${Math.max(200, Math.floor(sc.clientHeight - top - 8))}px`;
    if (host.style.height !== h) host.style.height = h;
  }

  // Прежний программный вход extOpen('notes') ведёт в тот же виджет.
  document.addEventListener('darhanio:notes-side', (e) => {
    const id = e.detail?.id || '';
    if (on()) { want = { id, focus: true }; apply(); } else toggle(true, { id });
  }, { signal });
  addEventListener('storage', (e) => {
    if (e.key === VER || e.key === null) swap(ver()); // другая вкладка сменила версию
    if (e.key !== KEY && e.key !== null) return;
    apply();
    D.bmMan.navBookmarks();
  }, { signal });
  signal.addEventListener('abort', () => { drop(); document.querySelectorAll('[data-eo-notesmode]').forEach((s) => s.removeAttribute('data-eo-notesmode')); });

  D.navNotes = { on, toggle, apply, ver, navItems };
})();
