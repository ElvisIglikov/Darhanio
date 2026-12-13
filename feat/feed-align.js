// feat/feed-align.js — выравнивание текста ответов Claude: по ширине (по умолчанию) или слева.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/70-feed.css.
// Опоры: D.KEYS, D.SEL, D.html, D.onStart, D.step, core/store.js (D.store.get, D.store.set),
//   core/loop.js (D.loop.schedule), feat/html.js (D.hv.HV_ICONS).
// Зовут: feat/themes-more.js ×2, feat/glass.js ×1.
// Отдаёт D.align: ALIGN_KEY, justifyOn, setJustify.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - по ширине — только абзацы и пункты списков ответа (css/70-feed.css): код, таблицы, заголовки, строки свёрток
//     (summary), сообщения человека и поле ввода — как были, слева.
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
//   - абзац, пока Claude его печатает, короткий — язык решаем, когда в нём набралось LETTERS букв; до того — каждый
//     кадр заново (это короткие строки, дёшево).
//   - lang на узлах React безопасен: React не трогает атрибуты, которых сам не ставил; узел пересоздан — шаг
//     поставит заново.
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
  const LETTERS = 24;
  const MIN_EM = 18; // уже — ответ слева: в узкой колонке по ширине между словами «реки»
  const decided = new WeakSet(); // узлы, чей язык решён окончательно
  const langOf = (s) => {
    const cyr = (s.match(/[Ѐ-ӿ]/g) || []).length;
    const lat = (s.match(/[a-z]/gi) || []).length;
    return { lang: cyr && cyr * 3 >= lat ? 'ru' : 'en', n: cyr + lat };
  };
  function feedAlign() {
    const on = justifyOn();
    if (html.classList.contains('eo-justify') !== on) html.classList.toggle('eo-justify', on);
    if (!on) {
      for (const el of document.querySelectorAll('[data-eo-lang],[data-eo-head],[data-eo-narrow]')) { if (el.hasAttribute('data-eo-lang')) el.removeAttribute('lang'); el.removeAttribute('data-eo-lang'); el.removeAttribute('data-eo-head'); el.removeAttribute('data-eo-narrow'); decided.delete(el); }
      return;
    }
    // Узкая колонка (меньше MIN_EM знаков шрифта ответа) — этот ответ слева: у каждой панели чата своя ширина.
    let em = 0;
    for (const a of document.querySelectorAll(ANSWER)) {
      em ||= parseFloat(getComputedStyle(a).fontSize) || 16;
      const narrow = a.clientWidth > 0 && a.clientWidth < MIN_EM * em;
      if (a.hasAttribute('data-eo-narrow') !== narrow) a.toggleAttribute('data-eo-narrow', narrow);
    }
    for (const el of document.querySelectorAll(TEXT)) {
      // Абзац целиком жирным — подзаголовок: по ширине его вторая строка растягивается дырами — слева.
      const b = el.childElementCount === 1 && /^(STRONG|B)$/.test(el.firstElementChild.tagName) ? el.firstElementChild : null;
      const head = !!b && b.textContent.length >= el.textContent.trim().length;
      if (el.hasAttribute('data-eo-head') !== head) el.toggleAttribute('data-eo-head', head);
      if (decided.has(el)) continue;
      const { lang, n } = langOf(el.textContent);
      if (!n) continue;
      if (el.getAttribute('lang') !== lang) { el.setAttribute('lang', lang); el.setAttribute('data-eo-lang', ''); }
      if (n >= LETTERS) decided.add(el);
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
