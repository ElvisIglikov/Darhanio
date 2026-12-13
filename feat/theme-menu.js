// feat/theme-menu.js — кнопка тем на месте «Панели активности».
// Пила (tools/pila) из content.js: «17. Кнопка тем на месте «Панели активно…».
//
// Разделы: 17. Кнопка тем на месте «Панели активности».
// Стили: css/27-themes.css.
// Опоры: D.t, feat/modes.js (D.modes.awakeOn, D.modes.CUP_ICON, D.modes.setAwake),
//   core/store-2.js (D.store.lookGet, D.store.lookPut), feat/context.js (D.context.activityButton),
//   feat/themes-menu.js (D.svoy.toggleThemeMenu), core/loop.js (D.loop.schedule), kit/toast.js (D.ui.undoToast).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт D.themeMenu: themeButton.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - кнопка тем — на месте «Панели активности»: её значок в шапке лишний, то же меню открывает кольцо; значок —
//     › (до r27-tema-strelki — палитра), кнопка — копия соседней, своё — того же вида, что родное.
//   - «Оформление» на виду; значок оформления не меняется и при «Не
//     засыпать».
//   - две стрелки ‹ › — «Тема назад» и «Тема вперёд» (правая крупнее), меню «Оформление» — правой кнопкой по обеим
//     (r24-tema-vpered → r27-tema-strelki): игровое «тык-тык», как переключатель; классика — строка слева.
//   - ‹ — только своя (переменная prev): кнопку прежней копии скрипта не берём — её щелчок шёл в выключенную копию.
// Камни:
//   - место держится на кнопке «Панель активности» claude.ai: уберёт или переименует её — кнопка тем потеряет место.
// Проверка: tools/test/zones/temy/; подробно — docs/resheniya/temy.md.
(() => {
  const D = globalThis.Darhanio;

  /* ───────────── 17. Кнопка тем на месте «Панели активности» (просьбы) ─────────────
     Значок «Панель активности» (≡) в шапке лишний: то же меню открывает кольцо и число токенов внизу. Его прячем
     (CSS, раздел 30; сама кнопка остаётся на странице — её нажимают кольцо и раздел 7), а на его месте — «Darhanio».
     Значок — › (r27-tema-strelki; была палитра), кнопка — копия соседней. */
  // r27-tema-strelki: значки ‹ › — свой SVG того же рисунка, что «Весь экран» (feat/fullview.js, fsIcon); ‹ мельче ›.
  function arrowIcon(back) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    const at = { width: 18, height: 18, viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' };
    for (const [k, v] of Object.entries(at)) svg.setAttribute(k, v);
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', back ? 'M12 6.5 8.5 10l3.5 3.5' : 'M7.5 4l6 6-6 6');
    svg.append(p);
    return svg;
  }
  // Кнопка — копия соседней родной (вид, наведение, нажатие, фокус — её), без её подписей и обработчиков.
  function headBtn(act, cls, back) {
    const b = act.cloneNode(true);
    for (const a of [...b.attributes]) if (!['type', 'class', 'data-cds', 'data-cds-icon-only', 'data-cds-ghost'].includes(a.name)) b.removeAttribute(a.name);
    b.classList.add(cls);
    const tip = back ? D.t('Тема назад', 'Previous theme') : D.t('Тема вперёд', 'Next theme');
    b.setAttribute('aria-label', tip);
    b.dataset.eoTip = tip; // подсказка как у родных кнопок шапки (kit/toast.js)
    const icon = b.querySelector('[data-cds="Icon"]');
    if (icon) icon.replaceChildren(arrowIcon(back)); else b.replaceChildren(arrowIcon(back));
    return b;
  }
  let prev = null; // ‹ этой копии скрипта
  function themeButton() {
    const act = D.context.activityButton();
    let b = document.querySelector('.eo-theme');
    // r27-tema-strelki: «назад» прежней копии (и кружок r24) — вон: на нём обработчик выключенной копии, щелчок не менял тему.
    for (const x of document.querySelectorAll('.eo-theme-prev, .eo-theme-back')) if (x !== prev) x.remove();
    if (!act || !act.closest('.epitaxy-titlebar')) { b?.remove(); document.querySelector('.eo-cup')?.remove(); prev?.remove(); return; }
    const nx = b?.nextElementSibling;
    if (b && (nx === act || (nx?.classList.contains('eo-cup') && nx.nextElementSibling === act))) { themePrev(b); return themeCup(b); }
    b?.remove();
    b = headBtn(act, 'eo-theme', false);
    // «Оформление» —
    // и при поле снизу (раньше кнопка была только при поле сбоку), в строке кнопок шапки и в столбике режима чтения.
    // r17-hvosty: подпись — как у строки слева «Оформление» (0.8.319), не «Darhanio».
    // r24-tema-vpered: «Тема вперёд» (щелчок, Enter, пробел); меню «Оформление» — правой кнопкой (раздел ниже).
    // r27-tema-strelki: значок — › вместо палитры.
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); themeNext(); });
    b.addEventListener('contextmenu', (e) => {
      if (e.shiftKey || e.altKey) return; // с Shift/Option — обычное меню Chrome
      e.preventDefault(); e.stopPropagation();
      D.svoy.toggleThemeMenu(b);
    });
    act.before(b);
    themePrev(b);
    themeCup(b);
  }

  /* r24-tema-vpered (–00:14, снимки 1213-001148, 001329: «оформление я хочу вот здесь вот справа, в
     углу… Чтобы всегда было две кнопки. Тема вперёд. И у неё появлялась предыдущая тема… маленький кругляшок… с цветом
     темы… нажимаю… следующая, следующая… могу нажать назад… вернуться к первой… правой кнопкой по… этой кнопке… вызывает
     оформление»): игровое «тык-тык» — в шапке справа (и в столбике полного просмотра) — «Тема вперёд»: следующая
     по порядку меню «Цвета» (Градиенты, потом Однотонные; за последней — первая), как выбор там (lookPut вкладки).
     «Назад» — шаг по прощёлканным до первой; прощёлканных нет или тему сменили не здесь (меню, другой чат) — предыдущая
     по порядку. Правая кнопка по обеим — меню «Оформление» (то же, что строка слева — «серьёзное, по классике»; с Shift
     или Alt — меню Chrome).
     r27-tema-strelki: вместо палитры с кружком — две кнопки в ряду:
     ‹ «Тема назад» (.eo-theme-prev) и › «Тема вперёд» (.eo-theme), › крупнее. */
  const T = () => D.themes;
  const ORDER = () => [...T().THEMES.filter((t) => T().isGrad(t.id)), ...T().THEMES.filter((t) => !T().isGrad(t.id))];
  const lookNow = () => ({ t: D.store.lookGet(T().THEME_KEY) ?? null, c: D.store.lookGet(T().CUSTOM_ACTIVE) ?? null });
  let hist = [], mine = null; // прощёлканные темы вкладки (прежние значения); mine — что поставил последний щелчок
  const histOk = () => { const v = lookNow(); if (!mine || v.t !== mine.t || v.c !== mine.c) hist = []; };
  const stepTo = (k) => { const l = ORDER(), i = l.findIndex((t) => t.id === T().theme()); return l[(i + k + l.length) % l.length].id; };
  const backTo = () => { histOk(); return hist[hist.length - 1] || { t: stepTo(-1), c: null }; };
  const put = (v) => { D.store.lookPut({ [T().THEME_KEY]: v.t, [T().CUSTOM_ACTIVE]: v.c }); T().applyTheme(); mine = lookNow(); D.loop.schedule(); };
  function themeNext() { histOk(); hist.push(lookNow()); put({ t: stepTo(1), c: null }); }
  function themeBack() { const v = backTo(); if (hist.length) hist.pop(); put(v); }
  function themePrev(b) {
    if (prev && prev.dataset.cls !== b.className) { prev.remove(); prev = null; } // вид соседней сменился — копия заново
    if (!prev) {
      prev = headBtn(b, 'eo-theme-prev', true);
      prev.classList.remove('eo-theme');
      prev.dataset.cls = b.className;
      prev.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); themeBack(); });
      prev.addEventListener('contextmenu', (e) => {
        if (e.shiftKey || e.altKey) return; // с Shift/Option — обычное меню Chrome
        e.preventDefault(); e.stopPropagation();
        const fw = document.querySelector('.eo-theme');
        if (fw) D.svoy.toggleThemeMenu(fw);
      });
    }
    if (prev.nextElementSibling !== b) b.before(prev); // ✕ вкладки и кнопки расширений встают перед парой (feat/header.js, nav-own.js)
  }
  /* →. Палитра — всегда; включено «Не засыпать» (раздел 48) — сразу за ней своя
     кнопка-кружка (вид — копия палитры, значок мельче); нажатие — выключить, на плашке «Отменить».
     r25-poloska: кружку в шапке пока не
     показываем; «Не засыпать» работает, переключатель — в меню «Оформления». Вернуть — SHOW_CUP = true. */
  const SHOW_CUP = false;
  function themeCup(b) {
    const on = SHOW_CUP && D.modes.awakeOn();
    let cup = b.nextElementSibling?.classList.contains('eo-cup') ? b.nextElementSibling : null;
    for (const x of document.querySelectorAll('.eo-cup')) if (x !== cup) x.remove();
    if (!on) { cup?.remove(); return; }
    if (cup) return;
    cup = b.cloneNode(true);
    for (const a of [...cup.attributes]) if (!['type', 'class', 'data-cds', 'data-cds-icon-only', 'data-cds-ghost'].includes(a.name)) cup.removeAttribute(a.name);
    cup.classList.remove('eo-theme');
    cup.classList.add('eo-cup');
    cup.setAttribute('aria-label', D.t('Не засыпать — включено', 'Stay awake — on'));
    // r20-son: подсказка честная, как у пункта меню «Не засыпать»: что держит и что не удержит.
    cup.dataset.eoTip = D.t('Мак не уснёт, пока открыт Chrome; крышку закроете — уснёт', 'Mac stays awake while Chrome is open; a closed lid still sleeps');
    const icon = cup.querySelector('[data-cds="Icon"]');
    if (icon) icon.innerHTML = D.modes.CUP_ICON.replace(/width="20" height="20"/, 'width="16" height="16"');
    cup.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      D.modes.setAwake(false);
      D.ui.undoToast(D.t('Не засыпать — выключено', 'Stay awake — off'), () => D.modes.setAwake(true), 5, cup.getBoundingClientRect());
    });
    b.after(cup);
  }
  D.themeMenu = {
    themeButton,
  };
})();
