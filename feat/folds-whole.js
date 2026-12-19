// feat/folds-whole.js — свёртки: строка «Развернуть / Свернуть» над свёртками ответа.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.t, folds.js (D.folds.st, D.folds.LABEL, D.folds.emptyOf +5).
// Зовут: feat/folds-paint.js ×1.
// Отдаёт D.folds: barPlace.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - строка над свёртками ответа — здесь: где встаёт «Развернуть / Свернуть» (barPlace). Решает, ставить ли её,
//     проход paint (feat/folds-paint.js); нажатия — feat/folds-start.js (toggleAll).
//   - строка — прямо над первой свёрткой ответа (над «Ждёт тебя → Отвечаю → …»), не в начале ответа под волной: была
//     в начале, а свёртки внизу длинного ответа. Ответ со свёрток — как было.
//   - кнопки «Свернуть ответ» посреди ответа и копии «Ждёт тебя» над свёрнутым ответом нет.
//   - распил-2 (10.12): перенос строк 368–590 прежнего folds.js без правок.
//   - связь частей — D.folds (место создаёт folds.js): в начале файла «const {…} = D.folds; // <файл>» по файлам-
//     источникам, в конце — Object.defineProperties(D.folds, …). По этим строкам генератор (tools/karta-papok.js)
//     и пишет «Опоры» и «Зовут» выше.
// Камни:
//   - нижней строки «Развернуть» нет (barPlace отдаёт end: null); st.ends живёт ради уборки старых строк.
// Проверка: tools/test/zones/zakladki/prevyu.js (строка «Развернуть» по одной), снимки зоны lenta.
(() => {
  const D = globalThis.Darhanio;
  const { // folds.js
    st, LABEL, emptyOf, ALL, ALL_END, WAVES, set, place,
  } = D.folds;

  const makeBar = (end = false) => {
    const bar = document.createElement('div');
    bar.setAttribute(ALL, 'bar');
    if (end) bar.setAttribute(ALL_END, '');
    for (const kind of ['open', 'close']) {
      const b = document.createElement('span');
      b.setAttribute(ALL, kind);
      b.setAttribute('role', 'button');
      b.setAttribute('tabindex', '0');
      bar.append(b);
    }
    return bar;
  };
  // Одна кнопка-переключатель: открыты все свёртки ответа — «Свернуть», иначе — «Развернуть».
  const barPaint = (bar, answer, count, opened) => {
    bar.eoAnswer = answer;
    const [open, close] = bar.children;
    const all = opened === count;
    set(open, LABEL, D.t('Развернуть', 'Expand'));
    set(open, 'aria-label', D.t(`Развернуть все свёртки ответа: ${count}`, `Expand all sections: ${count}`));
    set(open, 'aria-disabled', 'false');
    set(open, 'hidden', all ? '' : null);
    set(close, LABEL, D.t('Свернуть', 'Collapse'));
    set(close, 'aria-label', D.t('Свернуть все свёртки ответа', 'Collapse all sections'));
    set(close, 'aria-disabled', 'false');
    set(close, 'hidden', all ? null : '');
  };
  // Корень — родитель самой внешней свёртки ответа. Строка — прямо над первой свёрткой корня:
  // перед его узлом с первой головой ответа по порядку (heads — головы этого прохода, folds-paint.js); спрятанное
  // свёртками прямо над ним (сырой тег, абзац из строк голов) — под строкой, кроме волны: под волной строка встаёт сразу
  // за ней (folds.css, «волна + строка»). Ответ со свёрток — как было; заголовок h1–h3 над свёртками — над строкой.
  // Голов в корне нет — по-старому: перед первым узлом корня (под ним, если это заголовок h1–h3).
  // Нижней строки нет: end всегда null — старые нижние снимает проход paint (st.ends).
  const barPlace = (answer, folds, opened, heads) => {
    const depth = (n) => { let d = 0; for (let up = n; up; up = up.parentNode) d += 1; return d; };
    const root = folds.map((f) => f.parent).filter(Boolean).sort((a, b) => depth(a) - depth(b))[0];
    if (!root) return null;
    const bar = st.bars.get(answer) ?? makeBar();
    let before = null;
    for (const f of folds) {
      const h = heads.get(f.open);
      if (h && root.contains(h) && (!before || (h.compareDocumentPosition(before) & Node.DOCUMENT_POSITION_FOLLOWING))) before = h;
    }
    while (before && before.parentElement !== root) before = before.parentElement;
    if (before) {
      const hid = new Set(folds.flatMap((f) => f.hide));
      for (let n = before.previousElementSibling; n && (n === bar || (hid.has(n) && !n.matches(WAVES))); n = n.previousElementSibling) {
        if (n !== bar) before = n;
      }
    } else {
      let anchor = root.firstElementChild;
      while (anchor && (anchor === bar || anchor.matches(WAVES))) anchor = anchor.nextElementSibling;
      if (!anchor) return null;
      before = anchor;
      if (/^H[1-3]$/.test(anchor.tagName)) {
        before = anchor.nextElementSibling;
        if (before === bar) before = bar.nextElementSibling;
      }
    }
    if (!place(bar, root, before)) return null;
    barPaint(bar, answer, folds.filter((f) => !emptyOf(f)).length, opened);
    return { bar, end: null };
  };

  Object.defineProperties(D.folds, Object.getOwnPropertyDescriptors({
    barPlace,
  }));
})();
