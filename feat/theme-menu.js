// feat/theme-menu.js — кнопка тем на месте «Панели активности».
// Пила (tools/pila) из content.js: «17. Кнопка тем на месте «Панели активно…».
//
// Разделы: 17. Кнопка тем на месте «Панели активности».
// Стили: css/27-themes.css.
// Опоры: D.t, feat/modes.js (D.modes.awakeOn, D.modes.CUP_ICON, D.modes.setAwake),
//   feat/context.js (D.context.activityButton), feat/themes-menu.js (D.svoy.toggleThemeMenu),
//   kit/toast.js (D.ui.undoToast).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт D.themeMenu: themeButton.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - кнопка тем — на месте «Панели активности»: её значок в шапке лишний, то же меню открывает кольцо; значок —
//     палитра из шрифта значков claude.ai, кнопка — копия соседней, своё — того же вида, что родное.
//   - «Оформление» на виду; значок оформления не меняется и при «Не
//     засыпать».
// Камни:
//   - место держится на кнопке «Панель активности» claude.ai: уберёт или переименует её — кнопка тем потеряет место.
// Проверка: tools/test/zones/temy/; подробно — docs/resheniya/temy.md.
(() => {
  const D = globalThis.Darhanio;

  /* ───────────── 17. Кнопка тем на месте «Панели активности» (просьбы) ─────────────
     Значок «Панель активности» (≡) в шапке лишний: то же меню открывает кольцо и число токенов внизу. Его прячем
     (CSS, раздел 30; сама кнопка остаётся на странице — её нажимают кольцо и раздел 7), а на его месте — «Darhanio».
     Значок — палитра из шрифта значков claude.ai (как «Внешний вид» в настройках), кнопка — копия соседней.
     Самих тем ещё нет: нажатие пока ничего не делает. */
  const THEME_ICON = '';
  function themeButton() {
    const act = D.context.activityButton();
    let b = document.querySelector('.eo-theme');
    if (!act || !act.closest('.epitaxy-titlebar')) { b?.remove(); document.querySelector('.eo-cup')?.remove(); return; }
    const nx = b?.nextElementSibling;
    if (b && (nx === act || (nx?.classList.contains('eo-cup') && nx.nextElementSibling === act))) return themeCup(b);
    b?.remove();
    b = act.cloneNode(true);
    for (const a of [...b.attributes]) if (!['type', 'class', 'data-cds', 'data-cds-icon-only', 'data-cds-ghost'].includes(a.name)) b.removeAttribute(a.name);
    b.classList.add('eo-theme');
    // «Оформление» —
    // и при поле снизу (раньше кнопка была только при поле сбоку), в строке кнопок шапки и в столбике режима чтения.
    // r17-hvosty: подпись — как у строки слева «Оформление» (0.8.319), не «Darhanio».
    b.setAttribute('aria-label', D.t('Оформление', 'Appearance'));
    b.dataset.eoTip = D.t('Оформление', 'Appearance'); // подсказка как у родных кнопок шапки (kit/toast.js)
    const icon = b.querySelector('[data-cds="Icon"]');
    if (icon) icon.textContent = THEME_ICON;
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); D.svoy.toggleThemeMenu(b); });
    act.before(b);
    themeCup(b);
  }
  /* →. Палитра — всегда; включено «Не засыпать» (раздел 48) — сразу за ней своя
     кнопка-кружка (вид — копия палитры, значок мельче); нажатие — выключить, на плашке «Отменить». */
  function themeCup(b) {
    const on = D.modes.awakeOn();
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
