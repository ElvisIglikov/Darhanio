// feat/nav-notes.js — левая панель: заметки под свёрнутыми «Недавними».
//   Когда видны заметки, место панели, высота, кнопка «Заметки» и флаг «Показывать автоматически».
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/66-nav.css.
// Опоры: D.KEYS, D.SEL, D.early, D.signal, D.t, core/store.js (D.store.get, D.store.set),
//   feat/bm-manager.js (D.bmMan.navBookmarks), feat/ext-api.js (D.ext.extLoad).
// Зовут: feat/nav-own.js ×2, feat/nav-vidzhet.js ×2.
// Отдаёт D.navNotes: on, toggle, apply.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - ~. Состояния: (а) «Недавние» раскрыты — все
//     чаты; (б) свёрнуты — строка открытого чата (её claude.ai оставляет сам) и заметки; (в) свёрнуты без заметок.
//     Свёртка родная (claude.ai помнит её сам); свернули любым путём — (б) лишь при флаге AUTO (с 13.12 снят), иначе (в):
//     ловим смену aria-expanded подписи в apply. Флаг — в меню панели (ext/notes.js context, opts.items); снятие не
//     прячет открытые сейчас заметки — только следующие свёртки.
//   - кнопка «Заметки» (feat/nav-own.js): заметки не видны — (б) (раскрытые «Недавние» сворачиваем сами), фокус в
//     заметку; видны — прячет: открыла их эта же кнопка из (а) — назад в (а), иначе (в). Видны — строка подсвечена (13.12 02:10).
//     KEY — в localStorage claude.ai: один во всех чатах и вкладках (событие storage).
//   - содержимое панели — модуль заметок (ext/notes.js, side), в том числе список и напоминания.
//     Здесь только место: панель следом за группой «Недавние» ([data-eo-notesmode], CSS 66).
//   - высота — до низа прокрутки левой панели (не меньше 200 px): длинная заметка прокручивается внутри панели.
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
  const AUTO = 'darhanio.nav.notesauto'; // '1' — «Показывать автоматически» включён; нет (или прежний '0') — снят
  // — свёртка «Недавних» сама заметки не показывает (флаг по умолчанию снят): заметки — кнопкой «Заметки».
  D.KEYS.add('levaya', { [KEY]: { where: 'local' }, [AUTO]: { where: 'local' } });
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
  let ro = null, roSec = null; // высота панели: прокрутка левой панели и группа «Недавние» (её высота — со строкой чата)
  let lastLab = null, lastOpen = null; // видимая подпись «Недавние» и была ли группа раскрыта при прошлом apply
  let hold = null; // заметки для ближайшей свёртки от кнопки «Заметки» ('1'); null — по флагу AUTO
  let back = false; // заметки открыла «Заметки» из раскрытых «Недавних» — её второе нажатие раскроет их назад
  const recents = () => [...document.querySelectorAll(D.SEL.recentsLabel)].find((x) => x.getClientRects().length) || null;
  const caret = (lab) => lab?.querySelector(D.SEL.groupToggle) || null;
  const opened = (lab) => caret(lab)?.getAttribute('aria-expanded') !== 'false';
  const auto = () => D.store.get(AUTO) === '1';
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
    hostAc.abort();
    host.remove();
    host = view = ro = roSec = null;
  }
  function make() {
    host = document.createElement('div');
    host.className = 'eo-snotes';
    hostAc = new AbortController();
    const sig = AbortSignal.any([signal, hostAc.signal]), h = host, w0 = want;
    want = null;
    D.ext.extLoad('notes').then((m) => {
      if (sig.aborted || !m?.side) return;
      const editor = { sel: D.SEL, annot: D.annot, sync: D.sync };
      view = m.side(h, sig, { id: w0?.id, focus: !!w0?.focus, viewer: D.viewer, early: D.early, editor, items: () => [
        { label: D.t('Показывать автоматически', 'Show automatically'), icon: 'side', checked: auto(), fn: () => D.store.set(AUTO, auto() ? null : '1') },
      ] });
      if (want) apply();
    });
    const o = ro = new ResizeObserver(() => fit());
    requestAnimationFrame(() => { const sc = h.closest(D.SEL.navScroll); if (sc && !sig.aborted) o.observe(sc); });
    sig.addEventListener('abort', () => o.disconnect());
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
    if (e.key !== KEY && e.key !== null) return;
    apply();
    D.bmMan.navBookmarks();
  }, { signal });
  signal.addEventListener('abort', () => { drop(); document.querySelectorAll('[data-eo-notesmode]').forEach((s) => s.removeAttribute('data-eo-notesmode')); });

  D.navNotes = { on, toggle, apply };
})();
