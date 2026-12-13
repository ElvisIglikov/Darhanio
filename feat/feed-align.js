// feat/feed-align.js — выравнивание текста ответов Claude: по ширине (по умолчанию) или слева.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/70-feed.css.
// Опоры: D.KEYS, D.SEL, D.feedFresh, D.feedN, D.html, D.onStart, D.step, core/store.js (D.store.get, D.store.set),
//   core/loop.js (D.loop.schedule), feat/html.js (D.hv.HV_ICONS).
// Зовут: feat/themes-more.js ×2, feat/pole-menu.js ×2, feat/glass.js ×1.
// Отдаёт D.align: ALIGN_KEY, justifyOn, setJustify.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - по ширине — только абзацы и пункты списков ответа (css/70-feed.css): код, таблицы, заголовки, строки свёрток
//     (summary) и сообщения человека — слева. Поле ввода настраивается отдельно (feat/pole-menu.js).
//   - переносы (hyphens: auto) режут слово по правилам языка из lang: у claude.ai lang страницы — язык интерфейса, а
//     не ответа, и русский абзац при lang="en" не переносится — в узкой ленте между словами «реки». Поэтому lang
//     ставим каждому абзацу и пункту по его буквам (кириллица — ru, иначе en) и метим data-eo-lang; «Слева» — снимаем.
//   - по умолчанию по ширине: ключа нет — по ширине, «Слева» пишет 'left'.
//   - ответ уже MIN_EM (18 em, около 40 знаков в строке) — слева, data-eo-narrow на ответе: в совсем узкой ленте (окно
//     1100 px, масштаб 115 %, правая панель — 16 em) по ширине между словами «реки», растягиваются пробелы внутри `кода`.
//     Порог — с запасом ниже обычных колонок (1352 px, 115 %, панель — 23 em; 1100 px, 100 %, панель — 20,6 em), чтобы
//     поля ленты его не перешагивали: было 24 em при колонке 25 em, и правое поле +28 px (0.8.305) увело ответы слева
//
//   - абзац целиком жирным (подзаголовок «**Почему так**») — слева, data-eo-head: по ширине его первая из двух строк
//     растягивалась дырами между словами.
// Камни:
//   - при смене чата узел может остаться, а текст и lang поменяться. Текст разбираем заново при изменении строки
//     ленты или переносе узла, сам атрибут сверяем каждый кадр.
// Проверка: живой claude.ai — ответ по-русски и по-английски, узкая и широкая лента; «Дополнительно» → «Выравнивание».
(() => {
  const D = globalThis.Darhanio;
  const { html } = D;
  D.KEYS.add('lenta', { 'darhanio.align': { where: 'local' } }); // нет — по ширине, 'left' — слева
  const ALIGN_KEY = 'darhanio.align';
  const justifyOn = () => D.store.get(ALIGN_KEY) !== 'left';
  const setJustify = (on) => { D.store.set(ALIGN_KEY, on ? null : 'left'); D.loop.schedule(); };
  // Абзацы и пункты ответов Claude — те же опоры ответа, что у свёрток (folds.js ANSWER).
  D.SEL.add('lenta', { alignAnswer: '[data-cds="AssistantMessage"],[data-testid="assistant-message"],.font-claude-response' });
  const ANSWER = D.SEL.alignAnswer;
  const TEXT = `:is(${ANSWER}) :is(p, li)`;
  const MIN_EM = 18; // уже — ответ слева: в узкой колонке по ширине между словами «реки»
  const decided = new WeakMap();
  // слова внутри strong, ссылок и других обёрток принадлежат пункту, у подсписков свой язык.
  function itemText(el) {
    let text = '';
    for (const child of el.childNodes) {
      if (child.nodeType === 3) text += child.data;
      else if (child.nodeType === 1 && !/^(OL|UL)$/.test(child.tagName)) text += itemText(child);
    }
    return text;
  }
  function describe(el) {
    const row = el.closest(D.SEL.feedRow), prev = decided.get(el);
    if (row && prev?.row === row && prev.parent === el.parentElement && D.feedFresh(row, prev)) return prev;
    const text = el.tagName === 'LI' ? itemText(el) : el.textContent;
    // Абзац целиком жирным — подзаголовок: по ширине его вторая строка растягивается дырами — слева.
    const b = el.childElementCount === 1 && /^(STRONG|B)$/.test(el.firstElementChild.tagName) ? el.firstElementChild : null;
    const head = !!b && b.textContent.length >= text.trim().length;
    const cyr = (text.match(/[Ѐ-ӿ]/g) || []).length;
    const lat = (text.match(/[a-z]/gi) || []).length;
    const lang = cyr + lat ? (cyr * 3 >= lat ? 'ru' : 'en') : null;
    const info = { row, parent: el.parentElement, n: D.feedN, head, lang };
    decided.set(el, info);
    return info;
  }
  function feedAlign() {
    const on = justifyOn();
    if (html.classList.contains('eo-justify') !== on) html.classList.toggle('eo-justify', on);
    if (!on) {
      //
      // poleAlign уже поставил data-eo-lang на обёртке поля. «Слева» в ленте снимает только метки ответов.
      for (const el of document.querySelectorAll(`${TEXT}[data-eo-lang],[data-eo-head],[data-eo-narrow]`)) {
        if (el.hasAttribute('data-eo-lang')) { el.removeAttribute('lang'); el.removeAttribute('data-eo-lang'); }
        el.removeAttribute('data-eo-head');
        el.removeAttribute('data-eo-narrow');
        decided.delete(el);
      }
      return;
    }
    // Ширина и размер шрифта — у самого ответа: первым в DOM может быть скрытый чат с другим шрифтом.
    for (const a of document.querySelectorAll(ANSWER)) {
      const width = a.clientWidth;
      const narrow = width > 0 && width < MIN_EM * (parseFloat(getComputedStyle(a).fontSize) || 16);
      if (a.hasAttribute('data-eo-narrow') !== narrow) a.toggleAttribute('data-eo-narrow', narrow);
    }
    for (const el of document.querySelectorAll(TEXT)) {
      const { head, lang } = describe(el);
      if (el.hasAttribute('data-eo-head') !== head) el.toggleAttribute('data-eo-head', head);
      if (lang && el.getAttribute('lang') !== lang) { el.setAttribute('lang', lang); el.setAttribute('data-eo-lang', ''); }
      else if (!lang && el.hasAttribute('data-eo-lang')) { el.removeAttribute('lang'); el.removeAttribute('data-eo-lang'); }
    }
  }
  D.onStart(() => D.step('feedAlign', feedAlign, { after: 'lentaFade' }));
  // Значки строк меню «Выравнивание» (feat/themes-more.js) — в общий набор, как у соседних зон.
  Object.assign(D.hv.HV_ICONS, {
    alignJustify: ['M3 6h18', 'M3 10h18', 'M3 14h18', 'M3 18h18'],
    alignLeft: ['M3 6h18', 'M3 10h12', 'M3 14h18', 'M3 18h10'],
  });
  D.align = { ALIGN_KEY, justifyOn, setJustify };
})();
