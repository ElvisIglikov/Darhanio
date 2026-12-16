// core/loop-2.js — общий цикл: update, schedule, scheduleFeed, watch, главный наблюдатель; общая уборка darhanio:stop.
// Пила (tools/pila) из content.js: «Общий цикл». Часть 2 из 3: порядок действий при загрузке (п. 2.3).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.html, D.onStart, D.signal, core/loop.js (D.loop.guard, D.loop.chatSlotMark, D.loop.scheduleFeed +4),
//   feat/nav.js (D.nav.attnT, D.nav.attnIcons, D.nav.navExtras +1),
//   feat/nav-newtab.js (D.newtab.rowMenuItem, D.newtab.chevMenuItems, D.newtab.chevRareItems),
//   feat/bm-manager.js (D.bmMan.bmNextCheck, D.bmMan.navBookmarks),
//   feat/limits.js (D.limits.ownWordmark, D.limits.weekUsage), feat/dock.js (D.dock.sideUp, D.dock.layout),
//   feat/tiles.js (D.tiles.attachOrder), feat/viewer-7.js (D.viewer.lightboxEnter),
//   feat/files.js (D.files.cardMenuItem), feat/nav-own.js (D.navOrder.extRailButtons),
//   feat/header-2.js (D.header.chevLookMenu), feat/modes.js (D.modes.bypassMenuItem),
//   kit/menu-inject.js (D.menu.inject), feat/limits-days.js (D.limits.weekDays),
//   feat/fullview.js (D.fullview.toggleLayout).
// Зовут: core/loop-3.js ×1.
// Отдаёт D.loop: mo.
// Пишет в чужое: D.nav.attnT.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - главный наблюдатель страницы один (D.loop.mo, на body после D.onStart): он ставит флаги, зовёт шаги «до
//     отрисовки» и в конце пачки — кадр D.loop.schedule(). Путь пачки — по месту перемены (WF1 09.12): только лента —
//     лёгкий (D.loop.scheduleFeed), только редактор поля — короткий (D.loop.schedulePole), остальное — полный.
//   - зоны — через ?. и D.loop.guard: файла нет или он упал — ошибка у сторожа с именем вызова, пачка не обрывается.
//   - свои покадровые анимации (OWN_ANIM: Clawd в строке работы и в окошке лимитов) пачку не будят.
//   - Alt+Shift+E — D.fullview.toggleLayout, то же, что кнопка 3 (раздел 53).
// Камни:
//   - шаги «до отрисовки» (пункты меню, строки навигации, плитки, надпись слева) стоят в наблюдателе, а не в кадре:
//     в кадре был бы миг без них.
//   - логотип без надписи wmAll метит data-eo-wm-no — иначе опора наблюдателя совпадала бы всегда и weekUsage шёл
//     на каждой пачке (юнит nadpis-opora читает эту строку из файла).
//   - D.nav.attnT — таймер feat/nav.js, сюда пишется (не чаще раза в 0,5 с); снимается по abort копии.
// Проверка: юниты dom-opory, nadpis-opora; tools/test/kit/cikl/ (полигон цикла), --only zamer (время кадра).
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  /* WF1 09.12 (разведка H1: на 1000 ходах путь наблюдателя — 2,3 мс на каждую дописку ответа, до троттлинга).
     Один проход по записям пачки: где перемена — лента, редактор поля или другое; в том же проходе флаги (токены,
     сбор плиток). Дальше по месту:
     - только лента (пишется ответ, строки приходят при прокрутке) — лёгкий путь: флаги, attnT, attachOrder,
       bmNextCheck, кадр ленты. Меню, панели, надпись слева, поле, лайтбокс, строки навигации — узлы вне ленты (меню
       и лайтбокс claude.ai ставит в body), их пачка сюда не попадает. attachOrder оставлен: номера скринов на плитках
       ушедшего сообщения ставит он, до отрисовки (строка с ними приходит в ленту отдельной пачкой);
     - только редактор поля (набор) — короткий проход шагов поля, полный кадр реже (schedulePole, core/loop.js);
     - остальное — полный путь, как был; каждый вызов под своей защитой: исключение в любом раньше обрывало пачку до
       schedule() — страница оставалась без кадра и без сторожа. */
  const FEED = '[data-perf-region="transcript"]', FIELD = '.epitaxy-prompt [contenteditable="true"]';
  /* Свои покадровые анимации (Clawd в строке работы — feat/clawd-work.js, Clawd в окошке лимитов — feat/limits-sys.js)
     меняют узлы 12 раз в секунду: страница от них не меняется, шагам цикла делать нечего. Без этого фильтра Clawd,
     пока идёт фоновая задача, будил полный проход каждые 150 мс бесконечно (в окошке лимитов — каждый кадр), и на
     большом чате вкладка переставала отвечать на нажатия. */
  const OWN_ANIM = '.eo-cwk, .eo-clawd';
  // Зона — через ?. у вызова: файл не загрузился — TypeError внутри защиты, с именем вызова, а не до неё. Защита и
  // учёт ошибок — guard цикла (core/loop.js): ошибка держится у сторожа, пока тот же вызов не пройдёт чисто.
  const call = (name, fn) => D.loop.guard(`mo: ${name}`, fn);
  const mo = new MutationObserver((list) => {
    let feedOnly = true, fieldOnly = true, fieldLines = false, flagsOk = false, changed = false;
    call('флаги', () => {
      // Флаги — как раньше: по самому узлу-цели (текстовый узел их не ставит), «ход ленты» — по его родителю.
      // Зоны context и nav — через ?. (доводка Г1): файла нет — флаги не ставим, путь пачки тот же, а не полный путь и
      // ошибка на каждую мутацию ленты.
      const ctx = D.context;
      let dirty = !ctx || ctx.peeking || ctx.dirty, harvest = !ctx || ctx.harvestDirty;
      let prev, anim, inFeed;
      for (const m of list) {
        const el = m.target.nodeType === 1 ? m.target : null;
        const t = el || m.target.parentElement;
        // В смешанной пачке кадр Clawd тоже пропускаем, иначе он превращал набор и поток ответа в полный проход.
        if (t !== prev) { prev = t; anim = t?.closest(OWN_ANIM); inFeed = !anim && !!t?.closest(FEED); }
        if (anim) continue;
        changed = true;
        if (!inFeed) {
          feedOnly = false;
          if (fieldOnly && !t?.closest(FIELD)) fieldOnly = false;
          // В редакторе встал или ушёл узел — новая или убранная строка: высота поля другая уже в этом кадре.
          else if (fieldOnly && !fieldLines && m.type === 'childList') fieldLines = [...m.addedNodes, ...m.removedNodes].some((n) => n.nodeType === 1);
        } else fieldOnly = false;
        // Чат поменялся (не наша кнопка и не «Панель активности») — число токенов стоит перечитать.
        if (!dirty && el && inFeed && !el.closest('.eo-tokens, [data-session-rail-flat]')) dirty = ctx.dirty = true;
        if (!harvest && el?.closest('.epitaxy-chat-panel')) harvest = ctx.harvestDirty = true;
        if (!feedOnly && !fieldOnly && dirty && harvest) break; // путь и флаги ясны — дальше не смотрим
      }
      // Цвет метки меняет класс (его наблюдатель не видит) — перепроверяем на любое изменение, но не чаще раза в 0.5 с.
      if (changed && D.nav) D.nav.attnT ||= setTimeout(() => { D.nav.attnT = 0; call('attnIcons', D.nav.attnIcons); }, 500);
      flagsOk = true;
    });
    if (!flagsOk) feedOnly = fieldOnly = false; // проход сорвался — путь пачки неясен, идём полным
    else if (!changed) return;
    // Метка слота чата — до отрисовки: слот без метки — кадр с колонкой не во всю ширину. WF2 09.12: после флагов и не
    // на пачках только из ленты — колонка чата вне ленты, от строк ответа она не появляется и не уходит (на lenta-4000
    // вызов на каждую дописку стоил 357 мс за поток). Поле — только сверка своего списка, полный путь — полный проход.
    if (!feedOnly) call('chatSlotMark', () => D.loop.chatSlotMark(!fieldOnly));
    if (feedOnly) {
      call('attachOrder', D.tiles?.attachOrder);
      call('bmNextCheck', D.bmMan?.bmNextCheck); // переход к закладке другого чата — строка пришла в ленту
      D.loop.scheduleFeed(); // перемены только в ленте — проход реже
      return;
    }
    // Новая строка поля — полный кадр сразу (шаги, меряющие поле, — в том же кадре, что и рост; core/loop.js, FIELD_GAP).
    if (fieldOnly) { if (fieldLines) D.loop.schedule(); else D.loop.schedulePole(); return; }
    try {
      call('watch', D.loop.watch);
      call('lightboxEnter', D.viewer?.lightboxEnter);
      call('rowMenuItem', D.newtab?.rowMenuItem); // пункт «Открыть в новой вкладке» — до отрисовки меню
      call('cardMenuItem', D.files?.cardMenuItem); // «Скачать» в меню карточки файла — тоже до отрисовки
      call('chevMenuItems', D.newtab?.chevMenuItems);
      call('chevRareItems', D.newtab?.chevRareItems); // редкие пункты меню сессии — в подменю «Ещё ›»
      call('extRailButtons', D.navOrder?.extRailButtons); // расширения, закреплённые справа, — кнопками в шапке перед «Оформлением» (раздел 70)
      call('chevLookMenu', D.header?.chevLookMenu); // под меню ⌄ и «Новая вкладка» — шрифт, размер, папка, заголовок
      call('bypassMenuItem', D.modes?.bypassMenuItem); // пункт Bypass в меню режима
      call('menuFit', D.menu?.inject?.fit); // после наших пунктов — меню целиком в окне (kit/menu-inject.js)
      call('navExtras', D.nav?.navExtras); call('navMoreItems', D.nav?.navMoreItems); // строки навигации прячем и ставим в «Ещё» до отрисовки
      call('navBookmarks', D.bmMan?.navBookmarks); call('bmNextCheck', D.bmMan?.bmNextCheck); // строки «Закладки» и своё «Ещё» (раздел 66), переход к закладке другого чата
      call('attachOrder', D.tiles?.attachOrder); // новая плитка встаёт на своё место до отрисовки, а не через кадр
      // Надпись слева вверху создана заново (показали левую панель) — «7% week» и чёрточки ставим сразу, до отрисовки,
      // а не в следующем кадре: иначе на миг видны «Code» и надпись не на месте.
      call('ownWordmark', D.limits?.ownWordmark); // своя надпись в узком меню — до проверки ниже, чтобы встала сразу
      // опоры — не только прямой span.font-voice: надпись без нашей метки в любой вёрстке и логотип в ссылке «домой»
      // левой панели без data-app-wordmark (его ставит feat/limits.js, wmAll) — claude.ai перерисовал шапку, вернуть сразу.
      // Логотип без надписи wmAll метит data-eo-wm-no — иначе опора совпадала бы всегда и weekUsage шёл на каждой пачке.
      if (document.querySelector('[data-app-wordmark]:not(:has(span[data-eo-week])), [data-sidebar-home-link] [data-cds="ProductLogo"]:not([data-app-wordmark], [data-eo-wm-no])') ||
          document.querySelector('[data-app-wordmark]:not(:has(> .eo-days)) span[data-eo-week]')) {
        call('weekUsage', () => { D.limits.weekUsage(); D.limits.weekDays(); }); // weekDays — только после weekUsage, как было
      }
      // настоящая панель появилась при «предварительной» — снять её до отрисовки, а не в следующем кадре:
      // иначе кадр с колонкой чата, сжатой отступом --eo-pre-gap, и сжатой родной панелью.
      call('layout', () => { if (html.classList.contains('eo-predock') && D.dock.sideUp()) D.dock.layout(); });
    } catch (err) { D.loop.stepErr('mo', err); } finally { D.loop.schedule(); }
  });
  // aria-label — чтобы «5% week» менялся вместе с подписью кольца внизу. inert — выехало «подглядывание» (peekSbFit).
  // Панель может потерять data-perf-region="side_pane" без замены узла — разбудить сторожа.
  D.onStart(() => { mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'aria-pressed', 'aria-expanded', 'inert', 'data-perf-region'] }); });
  signal.addEventListener('abort', () => clearTimeout(D.nav?.attnT));
  addEventListener('resize', D.loop.schedule, { signal });

  addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && !e.metaKey && !e.ctrlKey && e.code === 'KeyE') {
      D.fullview.toggleLayout(); // то же, что кнопка 3 (раздел 53)
      e.preventDefault();
    }
  }, { capture: true, signal });
  Object.defineProperties(D.loop, Object.getOwnPropertyDescriptors({
    mo,
  }));
})();
