// kit/menu-keys.js — стрелки по меню, собранным зонами руками (.eo-ctx без движка, .eo-theme-menu): ↑↓ по строкам, ←→ — подменю.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/25-menu.css.
// Опоры: D.menu, D.signal.
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - стрелки движка (kit/menu.js) ходят только по меню D.menu.open (D.early 3000, раньше этих) и наружу не отданы;
//     меню зон без движка (меню папки, «Оформление» с панелями, плитки и файлы, собранные руками) и подменю
//     D.menu.sub на чужом узле (m.eoSubs, eo-look-sub) водит этот слушатель. Вынесен из снятой прослойки старых меню (Р4.1)
//     как был, на его место в манифесте.
// Камни:
//   - место в манифесте — нарочно ниже feat/nav-newtab.js и feat/viewer-2.js (их стрелки — захват на window, ставятся
//     раньше и идут первыми): в kit/menu.js этот слушатель встал бы раньше них и гасил бы их нажатия
//     (stopImmediatePropagation), пока на странице есть .eo-ctx или .eo-theme-menu.
// Проверка: зоны html, shapka, okna, prosmotr, fajly (стрелки в меню) — --only scenarii,snimki --base main.
// Образец вызова: — (вызывать нечего: слушатель keydown на window, захват). Меню зоны получает стрелки, если оно
//   .eo-ctx (не движка) или .eo-theme-menu, строки — button, подменю — m.eoSubs (D.menu.sub) или m.eoSub (шрифты).
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  // Стрелки по меню папки (Esc и щелчок мимо закрывают его, как все наши меню — раздел 16). ↑↓ — по строкам меню, а при
  // открытом списке шрифтов — по нему (фокус на шрифте = примерка); «−», число, «+» — в обходе, погасшие пропускаются.
  // ← на строке «Шрифт» открывает список (он слева), → в списке закрывает; список справа (узкое окно) — наоборот.
  // стандарт: ↑↓ ходят по любому нашему меню (.eo-ctx — плитки, файла, номера, записи, закладки…), не только по
  // меню папки; ←→ — подменю, где оно есть. Поле ввода внутри меню — стрелки по буквам.
  addEventListener('keydown', (e) => {
    // WF2 09.12 (Г5б, ввод): сперва клавиша, потом поиск меню. Раньше три поиска по всему документу шли на каждую клавишу
    // набора (23,8 мс на 40 клавиш, lenta-1000), хотя слушателю нужны только стрелки.
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    // и меню «Оформление» (темы) с его панелями сбоку — по строкам того, где фокус, иначе основного.
    let m = document.querySelector('.eo-folder-ctx, .eo-cols-ctx') || document.querySelector('.eo-ctx')
      || document.activeElement?.closest?.('.eo-theme-menu') || document.querySelector('.eo-theme-menu:not(.eo-input-fly)');
    if (!m) return;
    if (m.eoNative && !m.contains(document.activeElement)) return; // фокус в меню claude.ai — стрелки его
    const ed = e.target.closest?.('.eo-wm-input, input, textarea, [contenteditable="true"]');
    if (ed && (m.contains(ed) || !m.matches('.eo-folder-ctx, .eo-cols-ctx'))) return; // в поле — стрелки по буквам (меню-подсказка при наборе их не берёт)
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // фокус внутри «Оформления чата» — стрелки по его строкам; «назад» (→ при подменю слева) на его строке — закрыть.
    const lk = (m.eoSubs || []).find((x) => x.sub.classList.contains('eo-look-sub') && x.isOpen() && x.sub.contains(document.activeElement));
    if (lk) {
      const inner = (lk.sub.eoSubs || []).find((x) => x.isOpen() || document.activeElement === x.row) || lk.sub.eoSub;
      const back = e.key === (lk.side() === 'right' ? 'ArrowLeft' : 'ArrowRight');
      if (back && !(inner?.isOpen() && inner.sub.contains(document.activeElement))) {
        e.preventDefault();
        e.stopImmediatePropagation();
        lk.close();
        return;
      }
      m = lk.sub;
    }
    // подменю несколько — берём открытое или то, на чьей строке фокус; иначе список шрифтов.
    const s = (m.eoSubs || []).find((x) => x.isOpen() || document.activeElement === x.row) || m.eoSub;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (!s) return;
      const toSub = e.key === ((s.side ? s.side() : m.eoSubSide()) === 'right' ? 'ArrowRight' : 'ArrowLeft');
      if (toSub && document.activeElement === s.row) s.open(true);
      else if (!toSub && s.isOpen() && s.sub.contains(document.activeElement)) s.close();
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    const inSub = !!s?.isOpen();
    const box = inSub ? s.sub : m; // только свои строки: не вложенные подменю (— подменю в подменю)
    const items = [...box.querySelectorAll('button:not(:disabled)')].filter((b) => (b.closest('.eo-pf-sub') || m) === box && b.checkVisibility()); // скрытые — мимо
    const d = e.key === 'ArrowDown' ? 1 : items.length - 1;
    let i = items.indexOf(document.activeElement);
    e.preventDefault();
    e.stopImmediatePropagation();
    for (let k = 0; k < items.length; k++) { // тусклые «−/+» на границе размера пропускаем
      i = (i + d + (i < 0 && d > 1 ? 1 : 0)) % items.length;
      if (items[i].getAttribute('aria-disabled') !== 'true') { items[i].focus(); break; }
    }
  }, { capture: true, signal });
  // подсвечен один пункт — текущий (фокус), как у меню claude.ai (Radix) и macOS. Мышь на пункте — фокус на нём
  // (стрелки пойдут от него), мышь ушла с пунктов (поле меню, разделитель, погашенный пункт, мимо меню) — фокус на
  // уровень меню, где он был: подсветки нет. Для всех наших меню — движка и собранных руками. Не трогаем, если фокус не
  // у нашего меню (подсказка при наборе, меню под меню claude.ai — фокус у поля и у родного) и если он в поле внутри
  // меню (набор не рвём). Только настоящее движение: после прокрутки и пересборки Chrome шлёт мыши «движение» на месте —
  // оно увело бы фокус с пункта, выбранного стрелками (css/25-menu.css гасит наведение без фокуса).
  const BOX = '.eo-pf-sub, .eo-ctx, .eo-theme-menu';
  let mx = NaN, my = NaN;
  addEventListener('mousemove', (e) => {
    if (e.clientX === mx && e.clientY === my) return; // мышь на месте окна, двинулось содержимое
    mx = e.clientX; my = e.clientY;
    const a = document.activeElement;
    const home = a?.closest?.(BOX);
    if (home ? a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) : a && a !== document.body) return;
    const box = e.target.closest?.(BOX);
    let it = box && e.target; // кнопка под мышью внутри меню — по имени тега: чужие селекторы растят храповик check.js, п. 9
    while (it && it !== box && it.tagName !== 'BUTTON') it = it.parentElement;
    if (it && it !== box && !it.disabled && it.getAttribute('aria-disabled') !== 'true') {
      if (it !== a) it.focus({ preventScroll: true });
    } else if (home && a !== home) D.menu.hold(home);
  }, { capture: true, passive: true, signal });
})();
