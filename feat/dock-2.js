// feat/dock-2.js — поле и раскладка: шапка и поле в правой панели, правая панель, «Панель активности», строка под полем, ⌘⏎.
// Пила (tools/pila) из content.js: «5. Правая панель всегда открыта», «6. «Панель активности»», «8. Подсказка «⌘⏎ — поставить в очередь»», «10. Строка под полем ввода без многоточ…». Часть 2 из 6: порядок действий при загрузке (п. 2.3).
//
// Разделы: 6. «Панель активности»; 8. Подсказка «⌘⏎ — поставить в очередь»; 10. Строка под полем ввода без многоточий.
// Стили: css/02-dock.css, css/04-dock.css, css/10-dock.css, css/12-dock.css, css/16-dock.css, css/29-dock.css,
//   css/32-dock.css, css/34-dock.css, css/45-nav.css, css/48-dock.css, css/53-dock.css, css/68-dock.css.
// Опоры: D.SEL, D.html, D.qsAll, D.signal, feat/dock.js (D.dock.userToggledSide, D.dock.KEY, D.dock.SIDE_KEY),
//   feat/fullview.js (D.fullview.sideFull), feat/context.js (D.context.activityButton).
// Зовут: feat/dock-3.js ×8, feat/nav.js ×3, feat/context-2.js ×2, feat/context.js ×1, core/loop.js ×1,
//   feat/modes.js ×1, feat/fullview.js ×1.
// Отдаёт D.dock: railShown, railOpen, lastOpen, queueHint, ROW_EN, ownText, rowEnglish, rowWaves, rowCut, rowNeed,
//   fitSig, rowOver.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - строка «Opus · Высокий · токены» под полем — без многоточий (раздел 10): эфорт и режим — меткой data-eo-en,
//     слово рисует CSS, текст claude.ai не меняем (d9b2879).
//   - мельче нельзя: пусть claude.ai сам ужмёт колонку «…», чем строка наедет на кнопки.
// Камни:
//   - строка модели — `${SEL.prompt} [data-size][data-touch-size]` (ищет feat/dock-3.js); сменит claude.ai разметку
//     строки — метки data-eo-en не встанут, слова вернутся длинными.
// Проверка: tools/test/zones/pole/; подробно — docs/resheniya/pole.md.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  // при поле сбоку и в полном просмотре кнопка и ⌘. — вход и выход из полного просмотра (раздел 53), панель не закрывают.
  addEventListener('click', (e) => {
    if (e.isTrusted && e.target.closest?.('button[aria-label="Боковая панель"], button[aria-label="Side panel"]') && !D.fullview.sideFull(e)) D.dock.userToggledSide();
  }, { capture: true, signal });
  addEventListener('keydown', (e) => {
    if (e.isTrusted && e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && e.code === 'Period' && !D.fullview.sideFull(e)) D.dock.userToggledSide();
  }, { capture: true, signal });
  // «человек скрыл панель — поле внизу» заменила кнопка 3 (поле снизу ↔ сбоку, раздел 53) — переводим в «снизу».
  // Общий слой, напрямую: вид окна (lookGet, раздел 18) здесь ещё не объявлен — enabled() упал бы (TDZ).
  if (localStorage.getItem(D.dock.KEY) !== '0' && localStorage.getItem(D.dock.SIDE_KEY) === '1') { localStorage.setItem(D.dock.KEY, '0'); localStorage.removeItem(D.dock.SIDE_KEY); }

  /* ───────────── 6. «Панель активности» ─────────────
     Держать её открытой и спрятанной не получилось (03.12.2026): колонкой в чате она занимает место
     даже невидимой, а всплывающей забирает фокус из поля ввода. Поэтому открыта она, только когда её
     показали (кнопкой с числом или в шапке, html.eo-rail-show); число токенов обновляется в эти моменты.
     Если claude.ai сам открыл её спрятанной (помнит с прошлого раза) — закрываем. */
  const railShown = () => html.classList.contains('eo-rail-show');
  const railOpen = () => D.context.activityButton()?.getAttribute('aria-pressed') === 'true';
  let lastOpen = 0;

  /* ───────────── 8. Подсказка «⌘⏎ — поставить в очередь» ─────────────
     Пока Claude отвечает, claude.ai пишет в пустом поле ввода эту подсказку. У нас Cmd+Enter — новая строка
     (раздел 3), так что подсказка врёт: прячем её (CSS, раздел 13). */
  // Подсказка — внутри поля из своего списка (D.qsAll): queueHint идёт на каждую клавишу (короткий проход поля,
  // core/loop.js polePass), а поиск по документу без подсказки (в поле уже текст) обходил всю ленту — ~0,5 мс на
  // клавишу на lenta-4000. Поля в чате нет (новая вкладка /code) — как было, по документу.
  function queueHint() {
    const pr = D.qsAll(D.SEL.prompt).find((e) => e.isConnected && e.matches(D.SEL.prompt));
    const el = pr ? pr.querySelector(D.SEL.placeholder) : document.querySelector('.epitaxy-prompt [data-composer-placeholder]');
    if (!el) return;
    const hide = /^(⌘\s*[⏎↩↵]|Cmd\s*\+\s*Enter)/i.test(el.textContent.trim());
    if (el.hasAttribute('data-eo-hide') !== hide) el.toggleAttribute('data-eo-hide', hide);
  }

  /* ───────────── 10. Строка под полем ввода без многоточий ─────────────
     При узкой панели — плохо. Пока что-то в строке
     обрезано, уменьшаем её шрифт на 0,5px (не меньше 8px; CSS, раздел 21). Поменялась ширина поля ввода —
     начинаем заново с обычного размера. */
  /* 0.6.67: эфорт и
     режим под полем — по-английски (метка data-eo-en, CSS рисует слово через ::after, родной текст и aria-label те
     же). Число токенов остаётся «тыс.» (чек-лист: «не K — не все понимают»).
    обрезка проверялась в целых пикселях (scrollWidth > clientWidth + 1), а недобор дробный — «Fable 5…»,
     «Ав…» при панели 280–310; и шрифт только уменьшался — сменил эфорт на короткий, строка оставалась мелкой.
     Теперь: дробная проверка (Range по тексту), подбор шрифта за один кадр, заново при смене ширины или текста. */
  const ROW_EN = {
    'Низкий': 'Low', 'Средний': 'Medium', 'Высокий': 'High', 'Сверхвысокий': 'Extra', 'Максимальный': 'Max',
    'Extra high': 'Extra', 'Maximum': 'Max',
    'Авто': 'Auto', 'Вручную': 'Manual', 'Принимать правки': 'Accept edits', 'Принятие правок': 'Accept edits', 'Планирование': 'Plan',
    // «Обход запросов разрешений» — коротко «Bypass».
    'Обход запросов разрешений': 'Bypass', 'Bypass permissions': 'Bypass',
  };
  const ownText = (el) => { let t = ''; for (const n of el.childNodes) if (n.nodeType === 3) t += n.textContent; return t.trim(); };
  function rowEnglish(row) {
    for (const el of row.querySelectorAll('span')) {
      const en = ROW_EN[ownText(el)];
      if (en) { if (el.getAttribute('data-eo-en') !== en) el.setAttribute('data-eo-en', en); }
      else if (el.hasAttribute('data-eo-en')) el.removeAttribute('data-eo-en');
    }
  }
  /* во время диктовки claude.ai
     ставит в эту строку волну-индикатор (полоски без текста и кнопок). Подбор шрифта считал её частью строки и ужимал
     «Opus · Высокий · Авто · тыс.» до 8px. Теперь волна в замер не входит: шрифт строки — как без неё, а волна берёт
     только оставшееся место (data-eo-dwave, max-width — fitRow; CSS раздел 21), не влезла — ужимается до нуля.
     Волна — верхний элемент строки без текста и без кнопок, внутри которого svg/canvas или от 3 элементов (полоски). */
  function rowWaves(row) {
    const out = [];
    for (const e of row.querySelectorAll('*')) {
      if (out.some((w) => w.contains(e)) || e.closest('button, [role="button"]')) continue;
      if (e.textContent.trim() || e.querySelector('button, [role="button"]')) continue;
      if (/^(svg|canvas)$/i.test(e.tagName) || e.querySelector('svg, canvas') || e.getElementsByTagName('*').length >= 3) out.push(e);
    }
    for (const e of row.querySelectorAll('[data-eo-dwave]')) if (!out.includes(e)) { e.removeAttribute('data-eo-dwave'); e.style.removeProperty('max-width'); }
    for (const e of out) if (!e.hasAttribute('data-eo-dwave')) e.setAttribute('data-eo-dwave', '');
    return out;
  }
  const inWave = (e) => !!e.closest('[data-eo-dwave]');
  /* r20-stroka (12.12, съёмка кадров 1.0.1): в облачной сессии строка «Облако · Haiku · тыс.» ужималась до 8 px при любом
     месте — и в ступени «строка» (⌘.), и в доке. Кнопка среды claude.ai держит невидимый замерщик «Облако…» (invisible
     absolute w-max) в блоке overflow-hidden, а значок — с отрицательным полем (-ms-1 / -me-1): scrollWidth > clientWidth
     и «…» в textContent при любом шрифте. Обрезкой считаем только видимое: текст видимых узлов и потомков в потоке по
     внешнему краю (отрицательное поле — замысел claude.ai), невидимые и absolute — не в счёт. */
  const shown = (e) => e.checkVisibility({ visibilityProperty: true });
  const flowKids = (e) => [...e.children].flatMap((c) => (getComputedStyle(c).display === 'contents' ? flowKids(c) : [c]));
  /* r20-stroka2 (12.12, съёмка кадров 1.0.1, правая панель 270): подпись «Облако» — line-clamp 1 с break-all. Не хватило
     доли пикселя (строке нужно 256,3 из 256 — меньше допуска rowNeed 0,5) — флекс ужал подпись, она переломилась на вторую
     строку, а line-clamp нарисовал «Обла…». Ширина при этом не выходит (scrollWidth = clientWidth), «…» в тексте нет —
     обрезка по высоте: свой видимый текст под line-clamp выше своего бокса. */
  const clamped = (e) => e.scrollHeight > e.clientHeight + 1 && getComputedStyle(e).webkitLineClamp !== 'none' && !!ownText(e) && shown(e);
  function boxOver(e) {
    if (clamped(e)) return true;
    if (e.scrollWidth <= e.clientWidth) return false;
    if (e.hasAttribute('data-eo-en') || (ownText(e) && shown(e))) return true; // слово ::after или свой текст не влез
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    const L = r.left + parseFloat(cs.borderLeftWidth), R = r.right - parseFloat(cs.borderRightWidth);
    return flowKids(e).some((c) => {
      const s = getComputedStyle(c);
      if (s.position === 'absolute' || s.position === 'fixed' || !shown(c)) return false;
      const b = c.getBoundingClientRect();
      return b.right + parseFloat(s.marginRight) > R + 0.5 || b.left - parseFloat(s.marginLeft) < L - 0.5;
    });
  }
  function shownText(row) {
    let t = '';
    const w = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) if (n.parentElement && shown(n.parentElement)) t += n.textContent;
    return t;
  }
  // Обрезано ли что-то в строке: целые пиксели для всех + дробно по тексту у элементов с собственным текстом.
  function rowCut(row) {
    if (row.scrollWidth > row.clientWidth) return true;
    if (/…|\.\.\./.test(shownText(row))) return true; // claude.ai сам сократил подпись («Opus …»)
    if (rowNeed(row) > row.getBoundingClientRect().width + 0.5) return true;
    const rg = document.createRange();
    for (const e of row.querySelectorAll('*')) {
      if (e.clientWidth <= 4 || inWave(e)) continue;
      if (boxOver(e)) return true;
      if (!ownText(e) || e.hasAttribute('data-eo-en')) continue;
      rg.selectNodeContents(e);
      const cs = getComputedStyle(e);
      const box = e.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (rg.getBoundingClientRect().width > box + 0.05) return true;
    }
    return false;
  }
  /* при крупном размере панели у человека — «Opus …» и «Aut», а проверка выше обрезки не видела — английское
     слово рисует ::after (у span ширины нет), а кнопки claude.ai ужимаются флексом. Поэтому ещё и прямой замер: сколько
     строке нужно без ужатия (всё max-content, метка data-eo-row-need — CSS раздел 21) против того, что у неё есть. */
  /* WF2 09.12 (Г2а): метка замера — на самой строке, не класс на <html>: перемена класса <html> — пересчёт
     стилей всего документа (lenta-4000 — 80 тыс. узлов, 127 мс на каждый замер), метка на строке — только её поддерево. */
  function rowNeed(row) {
    row.setAttribute('data-eo-row-need', '');
    const w = row.getBoundingClientRect().width;
    row.removeAttribute('data-eo-row-need');
    return w;
  }
  let fitSig = '';
  // Дёшево, без перекладки: кто-то в строке шире своего бокса (обрезан).
  const rowOver = (row) => row.scrollWidth > row.clientWidth || [...row.querySelectorAll('span, button, div')].some((e) => e.clientWidth > 4 && !inWave(e) && boxOver(e));
  Object.defineProperties(D.dock, Object.getOwnPropertyDescriptors({
    railShown, railOpen, get lastOpen() { return lastOpen; }, set lastOpen(v$) { lastOpen = v$; }, queueHint, ROW_EN,
    ownText, rowEnglish, rowWaves, rowCut, rowNeed, get fitSig() { return fitSig; }, set fitSig(v$) { fitSig = v$; },
    rowOver,
  }));
})();
