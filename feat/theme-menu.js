// feat/theme-menu.js — кнопка тем на месте «Панели активности».
// Пила (tools/pila) из content.js: «17. Кнопка тем на месте «Панели активно…».
//
// Разделы: 17. Кнопка тем на месте «Панели активности».
// Стили: css/27-themes.css.
// Опоры: D.el, D.t, core/store-2.js (D.store.lookGet, D.store.lookPut, D.store.lookFresh),
//   feat/modes.js (D.modes.awakeOn, D.modes.CUP_ICON, D.modes.setAwake),
//   feat/context.js (D.context.activityButton, D.context.sessionId), feat/themes-menu.js (D.svoy.toggleThemeMenu),
//   core/loop.js (D.loop.schedule), kit/toast.js (D.ui.undoToast).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт D.themeMenu: themeButton.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - кнопка тем — на месте «Панели активности»: её значок в шапке лишний, то же меню открывает кольцо; значок —
//     палитра из шрифта значков claude.ai, кнопка — копия соседней, своё — того же вида, что родное.
//   - «Оформление» на виду; значок оформления не меняется и при «Не
//     засыпать».
//   - палитра — «Тема вперёд», серая стрелка у её угла — «Тема назад» (только при наведении и фокусе), меню
//     «Оформление» — правой кнопкой (r24-tema-vpered): игровое «тык-тык»; классика — строка «Оформление» слева.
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
    if (!act || !act.closest('.epitaxy-titlebar')) { b?.remove(); document.querySelector('.eo-cup')?.remove(); document.querySelector('.eo-theme-back')?.remove(); return; }
    const nx = b?.nextElementSibling;
    if (b && (nx === act || (nx?.classList.contains('eo-cup') && nx.nextElementSibling === act))) { themeBackBtn(b); return themeCup(b); }
    b?.remove();
    b = act.cloneNode(true);
    for (const a of [...b.attributes]) if (!['type', 'class', 'data-cds', 'data-cds-icon-only', 'data-cds-ghost'].includes(a.name)) b.removeAttribute(a.name);
    b.classList.add('eo-theme');
    // «Оформление» —
    // и при поле снизу (раньше кнопка была только при поле сбоку), в строке кнопок шапки и в столбике режима чтения.
    // r17-hvosty: подпись — как у строки слева «Оформление» (0.8.319), не «Darhanio».
    // r24-tema-vpered: палитра — «Тема вперёд» (щелчок, Enter, пробел); меню «Оформление» — правой кнопкой (раздел ниже).
    b.setAttribute('aria-label', D.t('Тема вперёд', 'Next theme'));
    b.dataset.eoTip = D.t('Тема вперёд', 'Next theme'); // подсказка как у родных кнопок шапки (kit/toast.js)
    const icon = b.querySelector('[data-cds="Icon"]');
    if (icon) icon.textContent = THEME_ICON;
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); themeNext(); });
    b.addEventListener('contextmenu', (e) => {
      if (e.shiftKey || e.altKey) return; // с Shift/Option — обычное меню Chrome
      e.preventDefault(); e.stopPropagation();
      D.svoy.toggleThemeMenu(b);
    });
    act.before(b);
    themeBackBtn(b);
    themeCup(b);
  }

  /* r24-tema-vpered (–00:14, снимки 1213-001148, 001329: «оформление я хочу вот здесь вот справа, в
     углу… Чтобы всегда было две кнопки. Тема вперёд. И у неё появлялась предыдущая тема… маленький кругляшок… с цветом
     темы… нажимаю… следующая, следующая… могу нажать назад… вернуться к первой… правой кнопкой по… этой кнопке… вызывает
     оформление»): игровое «тык-тык» — палитра в шапке справа (и в столбике полного просмотра) — «Тема вперёд»: следующая
     по порядку меню «Цвета» (Градиенты, потом Однотонные; за последней — первая), как выбор там (lookPut вкладки). У её
     левого верхнего угла — стрелка (.eo-theme-back; был кружок цвета предыдущей темы), «назад»: шаг по прощёлканным до первой;
     прощёлканных нет или тему сменили не здесь (меню, другой чат) — стрелки нет (ниже). Правая кнопка по обеим — меню
     «Оформление» (то же, что строка слева — «серьёзное, по классике»; с Shift или Alt — меню Chrome). Стрелка — вне потока
     (якорь CSS, css/27-themes.css): ряд и столбик шапки не сдвигаются, прячется и проявляется вместе с группой. */
  const T = () => D.themes;
  const ORDER = () => [...T().THEMES.filter((t) => T().isGrad(t.id)), ...T().THEMES.filter((t) => !T().isGrad(t.id))];
  // у чата своя тема — палитра щёлкает её (D.themes.setChatTheme), а не тему вкладки, иначе щелчок не виден.
  /* Круг 3 (ревью Astra, важно 1 и 2): a — тона областей (чата или вкладки): правка панели сбрасывает историю, «Назад»
     не вернёт галочку образца к чужим тонам; c — только существующий образец (activeCustom, baseCustom): id удалённого в
     историю не попадает. */
  const lookNow = () => {
    const sid = D.context.sessionId(), own = T().chatOwn(sid), a = T().AREAS.map(({ id }) => T().areaColor(id)).join();
    return own ? { t: T().chatTheme(sid), c: T().activeCustom() || null, a, chat: sid } : { t: D.store.lookGet(T().THEME_KEY) ?? null, c: T().baseCustom() || null, a };
  };
  let hist = [], mine = null; // прощёлканные темы вкладки (прежние значения); mine — что поставил последний щелчок
  const histOk = () => { const v = lookNow(); if (!mine || v.t !== mine.t || v.c !== mine.c || v.a !== mine.a || v.chat !== mine.chat) hist = []; };
  const stepTo = (k) => { const l = ORDER(), i = l.findIndex((t) => t.id === T().theme()); return l[(i + k + l.length) % l.length].id; };
  // → false: тема чата не записалась (хранилище полно, плашку даёт setChatTheme) — история палитры не меняется (ревью Astra, важно 5)
  // Образец из истории удалили (в этом или другом окне) — возвращаем только основу, без его id (важно 2; c, удалённый в
  // другом окне до события, отсекает и запись чата — setChatTheme сверяет его со свежим списком).
  // Круг 5 (ревью Astra круга 4, блокер 2): at — чат, где щёлкнули; пока ждали записи, вкладка ушла в другой чат — запись
  // легла в чат щелчка (v.chat), а mine и история не трогаются (→ false, остальное действие щелчка пропускается).
  const put = async (v, at) => {
    const c = v.c && T().customThemes.some((x) => x.id === v.c) ? v.c : null;
    if (v.chat) { if (!await T().setChatTheme(v.t, v.chat, c ? { c } : {})) return false; } else D.store.lookPut({ [T().THEME_KEY]: v.t, [T().CUSTOM_ACTIVE]: c });
    if (D.context.sessionId() !== at) return D.loop.schedule(), false;
    T().applyTheme(); mine = lookNow(); D.loop.schedule(); return true;
  };
  /* Круг 4: запись темы чата — под замком (асинхронно): щелчки — по очереди, следующий считает шаг от записанного.
     Адрес сменился, а снимок ещё прошлого чата (D.store.lookFresh, ревью Astra круга 3, блокер 3) — щелчок только
     синхронизирует снимок и ничего не пишет: иначе снимок чата А ушёл бы в А и следующим кадром в Б. Круг 5 (блокер 2):
     щелчок помнит чат, где его нажали (at); дошла очередь, а адрес другой — щелчок ничего не делает. */
  let queue = Promise.resolve();
  const inTurn = (f) => { const at = D.context.sessionId(); return (queue = queue.then(() => (D.context.sessionId() === at && D.store.lookFresh() ? f(at) : D.loop.schedule())).catch(() => {})); };
  /* «назад» (с — серая стрелка без кружка) — только пока есть куда вернуться
     (прощёлканные палитрой темы) и 10 минут после последнего щелчка; назад — строго по прощёлканным, вернулся к первой — стрелка гаснет. */
  const BACK_MS = 10 * 60 * 1000;
  let backUntil = 0, backTimer = 0;
  const backKeep = (on) => {
    clearTimeout(backTimer);
    backUntil = on ? Date.now() + BACK_MS : 0;
    if (on) backTimer = setTimeout(() => D.loop.schedule(), BACK_MS + 50);
  };
  const themeNext = () => inTurn(async (at) => { histOk(); const v = lookNow(); if (!await put({ t: stepTo(1), c: null, chat: v.chat }, at)) return; hist.push(v); backKeep(true); });
  const themeBack = () => inTurn(async (at) => { histOk(); const v = hist.at(-1); if (!v) return backKeep(false), D.loop.schedule(); if (!await put(v, at)) return; hist.pop(); backKeep(hist.length > 0); });
  function themeBackBtn(b) {
    let x = b.parentElement.querySelector(':scope > .eo-theme-back');
    for (const y of document.querySelectorAll('.eo-theme-back')) if (y !== x) y.remove();
    histOk(); // тему сменили не палитрой (меню, другой чат) — прощёлканных нет, стрелки нет
    if (!hist.length || Date.now() >= backUntil) { x?.remove(); return; }
    if (!x) {
      x = document.createElement('button');
      x.type = 'button';
      x.className = 'eo-theme-back';
      const dot = document.createElement('span');
      dot.append(D.el('svg', { viewBox: '0 0 12 12', width: 9, height: 9, 'aria-hidden': 'true' },
        D.el('path', { d: 'M4.5 2.5 2 5l2.5 2.5M2.3 5H7a2.5 2.5 0 0 1 0 5H5.5', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })));
      x.append(dot);
      x.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); themeBack(); });
      x.addEventListener('contextmenu', (e) => {
        if (e.shiftKey || e.altKey) return;
        e.preventDefault(); e.stopPropagation();
        const fw = document.querySelector('.eo-theme');
        if (fw) D.svoy.toggleThemeMenu(fw);
      });
      b.before(x); // порядок в группе не держим: стрелка вне потока, перед палитрой встают и ✕ вкладки, и кнопки расширений
    }
    // без кружка цвета
    // прошлой темы — серая стрелка (css/27-themes.css), подсказка — пара к палитре «Тема вперёд».
    const tip = D.t('Тема назад', 'Previous theme');
    if (x.dataset.eoTip !== tip) { x.dataset.eoTip = tip; x.setAttribute('aria-label', tip); }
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
