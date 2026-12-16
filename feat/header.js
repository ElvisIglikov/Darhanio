// feat/header.js — кнопки шапки, свой × вкладки, папка проекта и заголовок чата.
// Пила (tools/pila) из content.js: «11. Кнопки шапки — во второй строке пра…», «11б. Свой × у вкладки правой панели», «43. Папка проекта у названия чата». Часть 1 из 4: порядок действий при загрузке (п. 2.3).
//
// Разделы: 11. Кнопки шапки — во второй строке правой панели; 11б. Свой × у вкладки правой панели; ─.
// Стили: css/11-header.css, css/15-header.css, css/19-header.css, css/28-header.css, css/40-header.css,
//   css/60-header.css.
// Опоры: D.SEL, D.html, D.qsAll, D.sidePane, D.signal, D.t,
//   feat/dock.js (D.dock.titleTextEl, D.dock.sideButton, D.dock.setVar +1),
//   feat/html.js (D.hv.hvCwd, D.hv.HV_SCOPE, D.hv.hvBase), core/store-2.js (D.store.lookGet, D.store.lookSet),
//   feat/context.js (D.context.activityButton), feat/annot.js (D.annot.outer), feat/ext-wbar.js (D.ext.wbarPins),
//   core/loop.js (D.loop.schedule), feat/select.js (D.select.sel), feat/header-2.js (D.header.folderChip).
// Зовут: feat/header-2.js ×14, feat/glass.js ×5, feat/html.js ×4, feat/header-3.js ×4, feat/nav-newtab.js ×3,
//   kit/overlay.js ×2, feat/ochered.js ×1, feat/ovf.js ×1.
// Отдаёт D.header: titleButtons, closeTab, tabX, nwTight, tabCloseButton, FOLDER_POS_KEY, FOLDER_POS, folderPos,
//   folderSpot, sidNow, sidOfUrl, folderStore, folderOf, folderName, folderNow, folderFetch, titleOff, setTitleOff,
//   TITLE_POS, titlePos.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - кнопки шапки — во второй строке правой панели: название сессии не влезало из-за кнопок
//     справа; место — рядом с «+» (Новая вкладка), «⌄» слева на месте «+» — так логичнее для людей (0.6.60).
//   - открыт файл — кнопки ставим левее всей группы кнопок панели, а не только «Боковой панели»: иначе «Темы»
//     ложилась на «Развернуть» (0.6.81).
// Камни:
//   - опора --eo-tb-r — только от узла вне группы [data-eo-tb-end]: значок внутри группы едет вместе со сдвигом, и
//     каждый круг уводил кнопки левее — до −7600 px за край (aa453cc). Мерить от того, что сам двигаешь, нельзя.
//   - position: fixed здесь считается не от окна — у предка claude.ai contain: strict.
//   - пока название переименовывают, в шапке поле ввода — группу не сбрасываем, иначе кнопки прыгают вверх.
// Проверка: tools/test/zones/shapka/; подробно — docs/resheniya/shapka.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, sidePane, signal } = D;

  /* ───────────── 11. Кнопки шапки — во второй строке правой панели ─────────────
     название сессии не влезало из-за кнопок справа («Поделиться», «Панель
     активности» и т. п.). Группу кнопок показываем строкой ниже — между «+» и значком боковой панели,
     а название получает всю ширину шапки. В DOM ничего не переносим: только position: absolute (CSS, раздел 23). */
  /* WF1 09.12 (Г3, 3.5): свои метки шапки (data-eo-tb-end, -chev, -plus) помним ссылкой — ставит и снимает их только
     titleButtons (и уборка ухода копии, core/loop-3.js). Было — 3–4 поиска по всему документу каждый кадр (0,10 мс на
     lenta-1000). Первый вызов подбирает метки, что уже стоят на странице (копия до перезагрузки ушла без уборки). */
  let tbEnd, tbChev, tbPlus; // undefined — ещё не искали; null — метки нет
  // r20-papka: плашка папки «Сверху» в строке кнопок (метка data-eo-fold-row, CSS 43) — ссылкой, как метки выше.
  let foldRow = null;
  const foldOff = () => { foldRow?.removeAttribute('data-eo-fold-row'); foldRow = null; };
  const TB_GAP = 6; // зазор между кнопками правой группы (CSS 23, gap группы): «⌄» — Темы — кружка — правая панель
  const FOLD_GAP = 16; // r20-papka2: от плашки папки в строке до «⌄» не ближе
  /* Закреплённые кнопки виджетов (.eo-wbar, feat/ext-wbar.js wbarAnchor) встают на место скрытой «+» — правее плашки на
     6 px, не дальше «⌄». С 0.8.515 «•••» не прячется под плашку и её 34 px больше не отдаёт: плашка с вкладками
     брала всё до «⌄», кнопкам места не оставалось, и они пропадали (wbar.hidden). Теперь плашка и строка вкладок
     ужимаются на их ширину: n кнопок размером с «+» (w) через 2 px — как в wbarPlace. */
  const wbarW = (n, w) => (n > 0 && w > 0 ? n * w + (n - 1) * 2 : 0);
  // От левого края плашки в строке до «⌄» — сколько ей оставить справа: без виджетов FOLD_GAP; с ними — 6 до кнопок,
  // кнопки и зазор группы TB_GAP до «⌄» (как между «⌄» и «Темами»).
  const foldReserve = (W) => (W ? 6 + W + TB_GAP : FOLD_GAP);
  // Вкладки строки, ужатые до своего минимума, «+» левее не пускают: её место от начала строки в этот миг (строка уже
  // «+» с краем — упёрлась) помним — по нему место плашки рядом с кнопками виджетов. Мерить каждый кадр от нынешнего
  // места «+» нельзя: пока вкладки не упёрлись, оно само едет за шириной плашки (плашка росла и сжималась кругами).
  // Сброс — сменилось то, от чего минимум вкладок: подписи, метка data-eo-tab-tight (без родного ×), видимые
  // родные ×, размер шрифта, число кнопок (ревью: по одним подписям минимум, ставший меньше, держал плашку зря узкой).
  // plusWN — ширина «+» без сжатия (наибольшая с того же сброса): без места под кнопки «+» сжимается (как без них), и
  // по сжатой кнопки «влезали» — включали место, «+» разжималась, не влезали — качалось бы на границе.
  let tabMin = 0, tabMinKey = '', plusWN = 0;
  /* «Новое окно» (feat/header-3.js, 11в) в строке панели уступает закреплённым виджетам (—
     пропадали кнопки): не влезают с ней, а без неё влезают — прячем её (nwTight), а не кнопки. Обратно — когда места
     хватает с её шириной (nwSpace — помним: спрятанную не измерить) и запасом NW_SLACK, иначе мигала бы на границе. */
  const NW_SLACK = 16;
  let nwTight = false, nwSpace = 0;
  const TB_ACT = 'button[aria-label="Панель активности"], button[aria-label="Activity panel"]'; // как в D.context.activityButton
  // строка вкладок правой панели — где стоят кнопки шапки: «+» (Новая вкладка; скрыта, но место держит) или сама
  // строка; нет панели или строки — null.
  const TB_PLUS = 'button[aria-label="Новая вкладка"], button[aria-label="New tab"]';
  const tbRow = (pane) => {
    const plus = pane?.querySelector(TB_PLUS)?.getBoundingClientRect();
    return plus?.height ? plus : pane?.querySelector(SEL.paneStrip)?.getBoundingClientRect() || null;
  };
  const tbAdopt = () => {
    if (tbEnd !== undefined) return;
    tbEnd = document.querySelector('[data-eo-tb-end]');
    tbChev = document.querySelector('[data-eo-tb-chev]');
    tbPlus = document.querySelector('[data-eo-tb-plus]');
  };
  function titleButtons() {
    tbAdopt();
    // Шапка — из памяти D.qsAll (узел вне ленты). Ловушка памяти: её сброс видит приход и уход узлов, но не смену class
    // (не в QS_ATTR, core/ns.js), а SEL.title — селектор по классам с предком. Поэтому запись сверяем (isConnected и
    // matches), а пусто — один обычный поиск: шапка есть почти всегда, и он почти никогда не нужен.
    const bar = D.qsAll(SEL.title).find((e) => e.isConnected && e.matches(SEL.title)) || document.querySelector(SEL.title);
    /* «Панель активности» — сперва в самой шапке: поиск D.context.activityButton() идёт по всему документу каждый кадр
       (часть 0,06 мс шага, lenta-1000). Кнопка вне этой шапки (другая .epitaxy-titlebar) — прежний поиск. */
    const act = bar?.querySelector(TB_ACT) || D.context.activityButton();
    // Пока название переименовывают, вместо текста в шапке поле ввода — группу не сбрасываем (иначе кнопки прыгали вверх).
    const title = D.dock.titleTextEl(bar) || bar?.querySelector('input, textarea, [contenteditable="true"]');
    const old = tbEnd;
    // В полном просмотре (раздел 53) кнопки шапки — столбиком справа, а не во второй строке панели.
    if (!html.classList.contains('eo-dock') || html.classList.contains('eo-full') || !bar || !act || !title) {
      old?.removeAttribute('data-eo-tb-end');
      tbChev?.removeAttribute('data-eo-tb-chev');
      tbPlus?.removeAttribute('data-eo-tb-plus');
      tbEnd = tbChev = tbPlus = null;
      nwTight = false;
      foldOff();
      return;
    }
    let g = act;
    // Подсказка: группа — ближайшая к «Панели активности» обёртка, в которой ещё нет названия.
    while (g.parentElement && g.parentElement !== bar && !g.parentElement.contains(title)) g = g.parentElement;
    if (g.contains(title)) return; // кнопки и название в одной обёртке — не трогаем
    if (old && old !== g) old.removeAttribute('data-eo-tb-end');
    if (!g.hasAttribute('data-eo-tb-end')) g.setAttribute('data-eo-tb-end', '');
    tbEnd = g;
    // Вертикально — по центру значка боковой панели во второй строке, справа — левее него.
    // Опора — только то, что стоит вне группы: значок внутри неё (так в макетах стенда) едет вместе с --eo-tb-r,
    // и каждый круг сдвигал кнопки ещё левее — до −7600 px за левым краем (стенд Р0.2в).
    const side = D.dock.sideButton();
    const b = bar.getBoundingClientRect();
    // От блока, в котором кнопки стоят (absolute): у шапки в ноль (eo-tnone) он выше шапки на полвысоты.
    const cb = g.offsetParent?.getBoundingClientRect() || b;
    const s = side && !g.contains(side) ? side.getBoundingClientRect() : null;
    // «Во второй строке» = значок ниже середины шапки. Раньше сравнивали с низом шапки, но после 0.6.7 шапка
    // заходит на вторую строку (низ 45px, значок с 42px) — проверка не срабатывала, кнопки застревали на 11px ниже.
    if (s && s.top > b.top + b.height / 2) {
      D.dock.setVar('--eo-tb-y', s.top + s.height / 2 - cb.top);
      // 0.6.81: открыт файл — у панели слева от «Боковой панели» ещё «Развернуть»; кнопки
      // ставим левее всей группы кнопок панели, а не только «Боковой панели» (иначе «Темы» ложилась на «Развернуть»).
      const acts = side.closest('[data-pane-actions]');
      const edge = Math.min(s.left, ...[...(acts?.querySelectorAll('button') || [])].filter((x) => !g.contains(x)).map((x) => x.getBoundingClientRect()).filter((x) => x.width).map((x) => x.left));
      // r20-papka2: зазор до кнопок панели — как между кнопками группы (TB_GAP; было 8 — «⌄», Темы, панель вразнобой)
      D.dock.setVar('--eo-tb-r', cb.right - edge + TB_GAP);
    } else if (!s) {
      /* «Боковая панель» в самой группе (опоры вне группы нет) — строка кнопок — строка вкладок панели, по
         центру «+» (как «•••» ниже) или самой строки. Было: --eo-tb-y не ставили, кнопки стояли на 66 px от верха шапки —
         при длинном имени в две строки и при плашке папки под ним на строке плашки, «•••» вкладок — строкой ниже. */
      const row = tbRow(sidePane());
      if (row?.height) D.dock.setVar('--eo-tb-y', Math.round((row.top + row.height / 2 - cb.top) * 10) / 10);
    }
    // Галочка ⌄ (меню сессии) — правее «+». Это либо своя кнопка рядом с названием, либо значок внутри
    // кнопки названия; во втором случае двигаем только значок, нажатие всё равно попадает в кнопку названия.
    const oldChev = tbChev;
    let chev = [...bar.querySelectorAll('button')].find((x) => !g.contains(x) && !x.contains(title) && x.getAttribute('aria-haspopup'));
    if (!chev) {
      const own = title.closest('button');
      const icons = own ? [...own.querySelectorAll('svg, [data-cds="Icon"]')].filter((i) => !i.contains(title) && !title.contains(i)) : [];
      chev = icons.at(-1);
      chev = chev && D.annot.outer(chev, own);
    }
    if (oldChev && oldChev !== chev) oldChev.removeAttribute('data-eo-tb-chev');
    tbChev = chev || null;
    if (!chev) return foldOff();
    if (!chev.hasAttribute('data-eo-tb-chev')) chev.setAttribute('data-eo-tb-chev', '');
    // position: fixed здесь считается не от окна (у предка claude.ai есть contain: strict), поэтому, как и в
    // разделе 1: ставим, меряем, где галочка оказалась, и поправляем (в 0.6.1–0.6.2 она уезжала за правый край окна).
    // Место — во второй строке рядом с «+» (Новая вкладка); «+» не нашли — левее группы кнопок.
    // 0.6.60: «⌄» слева — на месте «+» (так логичнее для людей), а «+» сдвигаем вправо на ширину
    // «⌄» + 4px (метка data-eo-tb-plus, CSS 23). Левый край «+» без сдвига = его текущий левый край − сдвиг.
    const plus = sidePane()?.querySelector(TB_PLUS);
    const oldPlus = tbPlus;
    if (oldPlus && oldPlus !== plus) { oldPlus.removeAttribute('data-eo-tb-plus'); tbPlus = null; }
    const ar = (plus || g).getBoundingClientRect();
    const cr = chev.getBoundingClientRect();
    /* r20-papka2: «⌄» — первой в правой группе, левее «Тем» на зазор группы TB_GAP; место «⌄» — chevL. Папка «Сверху»
       (r20-papka, снимок 83) — плашка (fixed, как «⌄») на месте «+» в начале строки, «+» сдвигается вправо на её ширину
       и зазор kw; строка вкладок панели сжимается и на неё. Ширина плашки — всё место до «⌄» без FOLD_GAP: имя режется
       «…» только когда правда не влезает (было: не шире 220 px и 64 px пустыми до кнопок за «⌄» — в узкой панели имя
       ужималось до «Pi…»). Вкладки панели в строке есть — плашка за ними и берёт не больше половины строки. */
    const gl = Math.min(...[...g.children].map((x) => x.getBoundingClientRect()).filter((x) => x.width).map((x) => x.left));
    // (r25-poloska, как в 0.8.477): «•••» лежит под плашкой (метка data-eo-fold-trig, feat/header-2.js folderTrig) —
    // в строке ей места нет: chevL — край группы, плашке достаётся и место «•••»; саму «•••» не двигаем (её место ставит
    // folderTrig). Без этого ширина «•••» — ширина плашки, а плашка мерится от chevL: качались обе на 1 px каждый кадр,
    // с ними «+» и кнопки виджетов на её месте (появлялись и пропадали — щелчок не попадал, shapka/rejka-esc п. 4).
    const trig = chev.hasAttribute('data-eo-fold-trig');
    const chevL = (Number.isFinite(gl) ? gl : ar.left) - (trig ? 0 : TB_GAP + cr.width);
    let fc = bar.querySelector('.eo-folder');
    if (fc?.parentElement.dataset.eoFolder !== 'top') fc = null;
    if (foldRow && foldRow !== fc) foldOff();
    let kr = fc?.getBoundingClientRect();
    // Слева от плашки — столько же, сколько справа от кнопки панели до края панели (отступы строки равны): сдвиг kd
    // от места «+» (вкладок в строке нет). plus0 — левый край «+» без нашего сдвига.
    let tabs = !!(fc && plus) && D.dock.stripHasTab(sidePane());
    // (кадр 900 px: вкладка «Файлы» ужата до края значка, имя папки «u…»): с вкладками плашке в строке — половина
    // места до «⌄» (cap ниже); не влезают значок и хоть 3 буквы имени — плашка остаётся в шапке над строкой (как «Снизу»).
    // Закреплённые кнопки виджетов на месте «+» (wbarW, foldReserve): плашке справа — место под них (cap ниже).
    // Ширина «+» — вверх до целого (кнопки виджетов — её ширины, в долях px). «+» в ужатой строке не сжимается (CSS 19):
    // сжатая, она качала место кнопок 20 ↔ 21,4 px каждый кадр — кнопки дрожали, щелчок не попадал (shapka/rejka-esc п. 4).
    // Не влезают кнопки и при плашке в один значок за упёршимися вкладками (узкая панель, ревью: 360–440 px с 1–3
    // закреплёнными) — раскладка как без закреплённых: плашка в ряду с именем, кнопки скрыты (wbarPlace), а не плашка
    // в значок или над рядом при всё равно скрытых кнопках.
    const wbN = D.ext?.wbarPins?.().length || 0;
    const plus0 = plus ? ar.left - (plus.hasAttribute('data-eo-tb-plus') ? parseFloat(html.style.getPropertyValue('--eo-plus-dx')) || 0 : 0) : 0;
    const nm = tabs ? fc.querySelector('.eo-folder-name') : null;
    const sh = nm ? sidePane()?.querySelector(SEL.paneStripHead) : null, shr = sh?.getBoundingClientRect(), sl = shr?.left;
    if (sh && wbN && plus) {
      const key = wbN + '|' + getComputedStyle(sh).fontSize + '|' + sh.querySelectorAll('[data-eo-tab-tight]').length + '|'
        + [...sh.querySelectorAll(TAB_CLOSE)].filter((x) => x.getBoundingClientRect().width).length + '|' + sh.textContent;
      if (key !== tabMinKey) { tabMinKey = key; tabMin = 0; plusWN = 0; }
      if (plus0 + ar.width > shr.right + 1) tabMin = plus0 - sl;
    }
    if (plus && wbN) plusWN = sh ? Math.max(plusWN, Math.ceil(ar.width)) : Math.ceil(ar.width); // без вкладок «+» не сжата
    // наименьшая плашка рядом с кнопками — не пустая: поля (и значок, если есть) и хоть «…» (8 px); в ряду значка
    // нет, и при одних полях плашка была пустой полоской 15 px (макет vidzhety, панель 400, закреплён 1)
    const icon = tabs ? Math.ceil(kr.width - nm.clientWidth + Math.min(nm.scrollWidth, 8)) : 0;
    let wbW = plus ? wbarW(wbN, plusWN) : 0;
    const need = wbW && tabs && tabMin ? tabMin + icon + 6 + wbW + TB_GAP : 0;
    const nwr = g.querySelector('.eo-newwin')?.getBoundingClientRect();
    if (nwr?.width) nwSpace = Math.ceil(nwr.width) + TB_GAP;
    if (!need) nwTight = false;
    else if (nwr?.width) { if (need > chevL - sl && need <= chevL + nwSpace - sl) nwTight = true; }
    else if (nwTight && need + nwSpace + NW_SLACK <= chevL - sl) nwTight = false;
    // спрятать её решили в этом кадре — место кнопкам уже с её шириной (без кадра «плашка во всю строку»)
    if (need && need > chevL + (nwTight && nwr?.width ? nwSpace : 0) - sl) wbW = 0;
    const fR = foldReserve(wbW);
    if (sl !== undefined && Math.max(40, Math.round((chevL - FOLD_GAP - sl) / 2)) < kr.width - nm.clientWidth + Math.min(nm.scrollWidth, 36)) {
      fc = null; kr = undefined; tabs = false;
    }
    // с виджетами за упёршимися вкладками плашка ужимается хоть до «…» (icon выше): кнопки важнее букв имени, а
    // отдельной строкой над рядом плашку не ставим (kosyaki.md п. 20)
    const kMin = tabs && wbW && tabMin ? icon : 40;
    const pr = fc && plus && s && !tabs ? sidePane()?.getBoundingClientRect() : null;
    // r25-poloska: правее «Боковой панели» в шапке панели теперь «Весь экран» (feat/fullview.js fsAnchor) — отступ справа
    // считаем от последней кнопки за ней (было: от «Боковой панели» — слева 48 px против 16 справа при 1440 и 900).
    let sR = s?.right || 0;
    if (pr) for (let x = side.nextElementSibling; x; x = x.nextElementSibling) { const q = x.getBoundingClientRect(); if (q.width) sR = Math.max(sR, q.right); }
    const kd = pr ? Math.max(0, Math.round(pr.left + pr.right - sR - plus0)) : 0;
    const kw = kr?.width ? Math.round(kr.width) + 6 + kd : 0;
    // 0.6.81: строка вкладок панели (вкладка файла «… / CLAUDE.md», «+») кончается левее «⌄»-сдвига и наших кнопок —
    // не ложится под них. Сжимаем её отступом справа (CSS 23), вкладка сама сокращает подпись.
    const strip = sidePane()?.querySelector('[data-pane-first-header] [data-side-panel-strip]');
    if (strip && cr.width) {
      // Левый край — у «⌄» перед первой видимой кнопкой группы (в начале группы пустая обёртка claude.ai, она съедала 24px).
      const m0 = parseFloat(html.style.getPropertyValue('--eo-strip-end')) || 0;
      // Правый край строки без отступа: right + m0 верно, пока строка сжимается. Упёрлась в свой минимум — край стоит,
      // и отступ рос каждый круг (стенд: 134 → 506 564px). Потому край — не дальше места в шапке панели, отступ — не
      // больше ширины строки.
      const sr = strip.getBoundingClientRect(), hd = strip.parentElement, hs = getComputedStyle(hd);
      let lim = hd.getBoundingClientRect().right - (parseFloat(hs.paddingRight) || 0) - (parseFloat(hs.borderRightWidth) || 0);
      for (let x = strip.nextElementSibling; x; x = x.nextElementSibling) {
        const w = x.getBoundingClientRect().width;
        if (w && !/absolute|fixed/.test(getComputedStyle(x).position)) lim -= w + (parseFloat(hs.columnGap) || 0);
      }
      const right = Math.min(sr.right + m0, lim);
      const want = Number.isFinite(gl) ? Math.max(0, Math.round(Math.min(right - sr.left, right - (chevL - 6 - (plus ? kw + Math.max(0, wbW - plusWN) : 0))))) : 0;
      if (Math.abs(want - m0) > 0.5) { D.dock.setVar('--eo-strip-end', want); D.loop.schedule(); }
    } else if (html.style.getPropertyValue('--eo-strip-end')) html.style.removeProperty('--eo-strip-end');
    if (ar.width && cr.width) {
      let plusLeft = ar.left;
      if (plus) {
        const shift = kw;
        if (!plus.hasAttribute('data-eo-tb-plus')) plus.setAttribute('data-eo-tb-plus', '');
        else plusLeft -= parseFloat(html.style.getPropertyValue('--eo-plus-dx')) || 0;
        tbPlus = plus;
        // «wb» — место под кнопки виджетов: «+» не сжимается (CSS 19); без него — как без закреплённых
        if (plus.getAttribute('data-eo-tb-plus') !== (wbW ? 'wb' : '')) plus.setAttribute('data-eo-tb-plus', wbW ? 'wb' : '');
        if (parseFloat(html.style.getPropertyValue('--eo-plus-dx')) !== shift) { D.dock.setVar('--eo-plus-dx', shift); D.loop.schedule(); }
      }
      const dx = chevL - cr.left;
      const dy = ar.top + ar.height / 2 - (cr.top + cr.height / 2);
      if (!trig && (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5)) {
        const x0 = parseFloat(html.style.getPropertyValue('--eo-chev-x'));
        const y0 = parseFloat(html.style.getPropertyValue('--eo-chev-y'));
        D.dock.setVar('--eo-chev-x', (Number.isNaN(x0) ? cr.left : x0) + dx);
        D.dock.setVar('--eo-chev-y', (Number.isNaN(y0) ? cr.top + cr.height / 2 : y0) + dy);
        D.loop.schedule();
      }
      if (fc && kw) {
        // Координаты плашки — на ней самой (меняются редко; на <html> — пересчёт стилей всего документа, WF2 Г2а).
        const kx = (plus ? plusLeft + kd : chevL - FOLD_GAP - kr.width) - kr.left;
        const ky = ar.top + ar.height / 2 - (kr.top + kr.height / 2);
        // место от начала строки (вкладки панели есть — половина строки) до «⌄» без FOLD_GAP
        const row0 = tabs ? (strip?.getBoundingClientRect().left ?? plusLeft) : plus ? plusLeft + kd : b.left + 8;
        const room = chevL - fR - row0;
        // с вкладками и виджетами — ещё не шире места от места «+» за упёршимися вкладками (tabMin) до кнопок виджетов:
        // половины строки им не хватало
        const cap = Math.max(kMin, Math.round(tabs ? Math.min(room / 2, wbW && tabMin ? room - tabMin : Infinity) : room));
        const wasRow = fc.hasAttribute('data-eo-fold-row');
        if (!wasRow) { fc.setAttribute('data-eo-fold-row', ''); foldRow = fc; }
        const st = fc.style, x0 = parseFloat(st.getPropertyValue('--eo-fold-x')), y0 = parseFloat(st.getPropertyValue('--eo-fold-y'));
        // ширина сменилась — ещё круг: сдвиг «+» и край строки (kw) мерены по прежней (минимум вкладок перемерен — плашка
        // стала шире, а «+» и строка стояли по старой)
        if (Number.isFinite(cap) && parseFloat(st.getPropertyValue('--eo-fold-w')) !== cap) { st.setProperty('--eo-fold-w', cap + 'px'); D.loop.schedule(); }
        if (!wasRow || Math.abs(kx) > 0.5 || Math.abs(ky) > 0.5) {
          // до метки плашка стояла в шапке: первая прикидка — от её места там, дальше «ставим, меряем, поправляем»
          st.setProperty('--eo-fold-x', ((wasRow && !Number.isNaN(x0) ? x0 : kr.left) + kx) + 'px');
          st.setProperty('--eo-fold-y', ((wasRow && !Number.isNaN(y0) ? y0 : kr.top + kr.height / 2) + ky) + 'px');
          D.loop.schedule();
        }
      } else if (foldRow) foldOff();
    } else foldOff();
  }

  /* ───────────── 11б. Свой × у вкладки правой панели (07.12.2026) ─────────────
     Список фоновых задач трудно закрыть: строку вкладок панели сжимаем под свои кнопки (--eo-strip-end, раздел 11),
     и родной крестик вкладки обрезан. Пока в строке есть вкладка — в ряду наших кнопок (левее «Тем») свой ×: он
     нажимает родной «Close tab» выбранной вкладки. То же — Esc (не в поле ввода, меню и окна закрыты) и повторное
     нажатие на «N агентов работают», пока открыты «Фоновые задачи». */
  const TAB_CLOSE = 'button[aria-label="Close tab"], button[aria-label="Закрыть вкладку"]';
  const selTab = () => sidePane()?.querySelector('[data-side-panel-strip] [role="tab"][aria-selected="true"]') || null;
  const tabCloseBtn = () => selTab()?.closest('[data-vtb-id]')?.querySelector(TAB_CLOSE) || null;
  // esc — по Esc (kit/overlay.js): при выделении или ZIP вкладку не закрываем — Esc, не взятый выделением, шёл виджету ленты
  // (значок «Улучшено», превью ролика после своего слоя), а не вкладке (ревью Astra круга 6).
  const closeTab = (esc) => {
    if (esc && (D.select?.sel.on || D.select?.sel.busy)) return false;
    const b = tabCloseBtn(); if (!b) return false; b.click(); D.loop.schedule(); return true;
  };
  let tabX = null;
  /* (кадр 900 px: вкладка «Файлы» — «( ×», край «Ф» и родной ×): строка вкладок сжата под наши кнопки, подпись
     выбранной вкладки не влезает — родной × прячем (его делает наш × в ряду), подпись берёт его место и режется «…»
     (метка data-eo-tab-tight, CSS 23). Назад — когда подпись влезет и с ним (запас 30 px — без мигания). */
  let tabTight = null;
  function tabFit(native) {
    const box = native?.closest(SEL.paneTab) || null, txt = box?.querySelector(SEL.paneTabText);
    if (tabTight && tabTight !== box) { tabTight.removeAttribute('data-eo-tab-tight'); tabTight = null; }
    if (!txt) return;
    const rg = document.createRange();
    rg.selectNodeContents(txt);
    const need = rg.getBoundingClientRect().width, have = txt.clientWidth;
    const on = box === tabTight, want = on ? need > have - 30 : need > have + 0.5;
    if (want === on) return;
    box.toggleAttribute('data-eo-tab-tight', want);
    tabTight = want ? box : null;
    D.loop.schedule();
  }
  signal.addEventListener('abort', () => { tabTight?.removeAttribute('data-eo-tab-tight'); tabTight = null; });
  function tabCloseButton() {
    tbAdopt();
    const g = tbEnd?.isConnected ? tbEnd : null; // WF1 09.12: метка группы — ссылкой titleButtons, без поиска по документу
    const native = g && D.dock.stripHasTab(sidePane()) ? tabCloseBtn() : null;
    tabFit(native);
    if (!native) { if (tabX && !tabX.hidden) tabX.hidden = true; return; }
    if (!tabX) {
      tabX = document.createElement('button');
      tabX.type = 'button';
      tabX.setAttribute('aria-label', D.t('Закрыть вкладку', 'Close tab'));
      tabX.dataset.eoTip = D.t('Закрыть вкладку (Esc)', 'Close tab (Esc)'); // подсказка как у родных (kit/toast.js)
      tabX.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); closeTab(); });
      signal.addEventListener('abort', () => { tabX?.remove(); tabX = null; });
    }
    // Вид — как у соседней кнопки шапки («Панель активности»), значок — тот же глиф, что у родного крестика вкладки.
    const look = D.context.activityButton() || native;
    if (tabX.dataset.cls !== look.className) { tabX.dataset.cls = look.className; tabX.className = `${look.className} eo-tabx`; }
    const glyph = native.querySelector('[data-cds="Icon"]');
    if (glyph && tabX.dataset.g !== glyph.outerHTML) { tabX.dataset.g = glyph.outerHTML; tabX.replaceChildren(glyph.cloneNode(true)); }
    else if (!glyph && !tabX.firstChild) tabX.textContent = '×';
    const anchor = g.querySelector(':scope > .eo-theme') || g.lastElementChild;
    if (tabX.parentElement !== g || tabX.nextElementSibling !== anchor) anchor ? anchor.before(tabX) : g.append(tabX);
    if (tabX.hidden) tabX.hidden = false;
  }
  // «N агентов работают» (claude.ai: «# agents working…», по-русски «N субагентов работают») — открыты «Фоновые
  // задачи» — нажатие закрывает их; другая вкладка или ничего — родное поведение (открыть список).
  const AGENTS_RE = /^\s*\d+\s+(?:sub)?agents?\s+working|^\s*\d+\s+(?:суб)?агент\S*\s+работа/i;
  addEventListener('click', (e) => {
    if (!e.isTrusted || e.button !== 0) return;
    let el = e.target instanceof Element ? e.target : null;
    for (let i = 0; el && i < 5 && !AGENTS_RE.test(el.textContent || ''); i++) el = el.parentElement;
    if (!el || (el.textContent || '').length > 120) return;
    const box = selTab()?.closest('[data-vtb-id]');
    if (!box || !(box.dataset.vtbId === 'tasks' || /Background tasks|Фоновые задачи/i.test(box.textContent))) return;
    if (!closeTab()) return;
    e.preventDefault();
    e.stopPropagation();
  }, { capture: true, signal });

  /* ───────────── 43. Папка проекта у названия чата ─────────────
     Плашка со значком папки и именем папки сессии — под названием чата («Снизу», по умолчанию: «под именем чата») или
     в строке кнопок шапки («Сверху», r20-papka ниже); правой кнопкой по плашке или названию: Сверху / Снизу / Скрыто, выбор
     запоминается (darhanio.folder.pos).
     Скрыта — та же правая кнопка по названию возвращает. Папка — из React-пропсов строки чата в списке слева (fiber.js,
     «darhanio:fiber-session»), её нет — пропс cwd у колонки чата; найденное помним (darhanio.folders), чтобы плашка была и
     при свёрнутом списке. Папки не знаем — плашки нет, правая кнопка по названию — обычная (в правой панели — меню только
     со шрифтом и размером). Правая панель закрыта
     (шапка в одну строку) — плашка слева от названия в той же строке. */
  const FOLDER_POS_KEY = 'darhanio.folder.pos';
  const FOLDER_CACHE_KEY = 'darhanio.folders';
  /* r20-papka: «Сверху» ('top') — плашка в строке кнопок шапки первой, за ней «⌄» (раздел 11; без правой
     панели шапка и так в одну строку — плашка слева от названия). «Снизу» ('bottom') — как было: под названием. 'over' —
     над названием (бывшее «Сверху»): его ставит только «Название чата → Снизу», в меню папки он — «Сверху».
     folderSpot — место как есть, folderPos — пункт меню папки. */
  const FOLDER_POS = { get top() { return D.t('Сверху', 'Top'); }, get bottom() { return D.t('Снизу', 'Bottom'); }, get off() { return D.t('Скрыто', 'Hidden'); } };
  const folderSpot = () => { const v = D.store.lookGet(FOLDER_POS_KEY); return v === 'top' || v === 'off' || v === 'over' ? v : 'bottom'; };
  const folderPos = () => { const v = folderSpot(); return v === 'over' ? 'top' : v; };
  const sidNow = () => location.pathname.match(/\/code\/(session_[A-Za-z0-9_-]+)/)?.[1] || '';
  const sidOfUrl = (u) => { try { return new URL(u, location.origin).pathname.match(/\/code\/(session_[A-Za-z0-9_-]+)/)?.[1] || ''; } catch { return ''; } };
  let folderCache = null;
  const folderStore = () => {
    if (!folderCache) { try { folderCache = JSON.parse(localStorage.getItem(FOLDER_CACHE_KEY) || '{}') || {}; } catch { folderCache = {}; } }
    return folderCache;
  };
  function folderOf(sid) {
    if (!sid) return null;
    let f = null;
    // 0.6.94 (у человека плашки всё нет): сессию ищем у строки списка слева и, если там папки нет, у шапки чата.
    const fromNode = (node) => {
      if (!node) return null;
      let r = null;
      try {
        node.setAttribute('data-eo-sid', sid);
        node.dispatchEvent(new CustomEvent('darhanio:fiber-session', { bubbles: true }));
        const raw = node.getAttribute('data-eo-fiber-folder');
        if (raw) r = JSON.parse(raw);
      } catch {}
      node.removeAttribute('data-eo-fiber-folder');
      node.removeAttribute('data-eo-sid');
      return r;
    };
    f = fromNode(document.querySelector(`[data-row-key="code:${CSS.escape(sid)}"]`));
    if (!f?.cwd && !f?.repo && sid === sidNow()) {
      const t = fromNode(document.querySelector(SEL.title)?.querySelector('h2'));
      if (t?.cwd || t?.repo) f = t;
    }
    if (!f?.cwd && sid === sidNow()) {
      const cwd = D.hv.hvCwd(document.querySelector(D.hv.HV_SCOPE));
      if (cwd) f = { cwd, repo: f?.repo || '' };
    }
    const store = folderStore();
    if (f && (f.cwd || f.repo)) {
      const old = store[sid];
      // Известную папку пустой не затираем: у чата из терминала React даёт { cwd: '', repo }.
      const cwd = f.cwd || old?.cwd || '';
      if (!old || old.cwd !== cwd || old.repo !== (f.repo || '')) {
        delete store[sid];
        store[sid] = { cwd, repo: f.repo || '' };
        const keys = Object.keys(store);
        for (const k of keys.slice(0, Math.max(0, keys.length - 300))) delete store[k];
        try { localStorage.setItem(FOLDER_CACHE_KEY, JSON.stringify(store)); } catch {}
      }
    }
    return store[sid] || null;
  }
  const folderName = (f) => (f?.cwd ? D.hv.hvBase(f.cwd.replace(/\/+$/, '')) : '') || f?.repo || '';
  let folderMemo = { sid: '', at: -Infinity, f: null };
  function folderNow() {
    const sid = sidNow();
    if (folderMemo.sid !== sid || performance.now() - folderMemo.at > 3000) folderMemo = { sid, at: performance.now(), f: folderOf(sid) };
    return folderMemo.f;
  }
  /* Папка сессии из её событий. У чата Remote Control claude.ai папку в данные страницы не кладёт; она есть у вызовов Bash —
     payload.wire_ingest_context[<id вызова>].cwd. Берём самую частую (cd посреди работы не сбивает), пишем в общий
     кеш папок. Повтор при пустом ответе или ошибке — у вызывающего: плашка (feat/header-2.js folderChip, CHIP_RETRY:
     не больше 6 повторов за ≈ час) и следующий клик по ссылке. Одновременные вызовы на одну сессию — один запрос
     (folderAsks). o.lite (поздние повторы плашки) — только первая страница событий, без листания и без запроса
     сессии (репозиторий узнаёт полный запрос). */
  const folderAsks = new Map();
  /* вызовов с cwd ещё нет, репозитория нет — папку ищем в самой сессии
     и в её первых событиях (system init несёт cwd), по тем же именам полей, что fiber.js у React. Первый путь от корня.
     Ревью Astra: только данные самой сессии и system init — поле вызова инструмента (`directory` у Glob/Grep, cwd в
     команде) папкой сессии не считаем: ветки вызовов и сообщений (tool_use, input, content, messages) не обходим. */
  const CWD_KEYS = /^(cwd|workingDirectory|working_directory|workDir|projectPath|project_path|rootPath|directory)$/;
  const CWD_SKIP = /^(input|content|messages?|tool_use|tool_result|events?)$/;
  function cwdIn(o) {
    let level = [o], seen = 0;
    for (let depth = 0; depth < 5 && level.length; depth++) {
      const next = [];
      for (const x of level) {
        if (!x || typeof x !== 'object' || ++seen > 2000 || /^(tool_use|tool_result)$/.test(x.type)) continue;
        for (const [k, v] of Object.entries(x)) {
          if (typeof v === 'string') { if (CWD_KEYS.test(k) && /^\/./.test(v)) return v.replace(/\/+$/, ''); } else if (v && typeof v === 'object' && !CWD_SKIP.test(k)) next.push(v);
        }
      }
      level = next;
    }
    return '';
  }
  function folderFetch(sid, o = {}) {
    if (!sid) return Promise.resolve('');
    const known = folderStore()[sid]?.cwd || '';
    if (/^\/./.test(known)) return Promise.resolve(known.replace(/\/+$/, ''));
    if (folderAsks.has(sid)) return folderAsks.get(sid);
    const ask = (async () => {
      const skip = ['stream_event', 'user', 'system', 'result', 'control_request'].map((t) => `&exclude_types=${t}`).join('');
      /* limit=200 — это 200 номеров событий вместе с исключёнными (вернулось 89), и у
         главного чата среди последних 200 вызовов с cwd может не быть ни одного — папка не находилась. Листаем назад
         (next_cursor → &cursor=, проверено на стенде), пока не найдём, до 5 страниц. */
      /* Жалоба 09.12 (снимок 108: work/1208/upushcheno-hvosty.md в главном чате — «Не знаю, в какой папке лежит»): длинный
         главный чат ведут помощники, и в последних 1000 событиях вызовов Bash с cwd бывает ни одного. Тогда — с начала
         сессии (sort_order=asc): первый ход старта читает файлы проекта, cwd там есть. */
      /* (чат Claude Desktop с удалённым управлением — плашки папки не было): у такой сессии cwd пуст
         и в system, и в wire_ingest_context. Папка видна в путях вызовов: папка проекта Claude Code
         `~/.claude/projects/<cwd, где всё кроме букв и цифр — «-»>/` и пути из команд и file_path; cwd — тот путь из
         вызовов, чей код совпал с папкой проекта. */
      const n = new Map();
      const enc = new Map();
      const paths = new Set();
      const encOf = (p) => p.replace(/[^A-Za-z0-9]/g, '-');
      const guess = () => {
        for (const [e] of [...enc].sort((a, b) => b[1] - a[1])) {
          for (const p of paths) for (let q = p; q.lastIndexOf('/') > 0; q = q.slice(0, q.lastIndexOf('/'))) if (encOf(q) === e) return q;
        }
        return '';
      };
      let cursor = '';
      for (let page = 0, order = 'desc'; page < (o.lite ? 1 : 7) && !n.size; page++) {
        if (page === 5) { order = 'asc'; cursor = ''; }
        const r = await fetch(`/v1/code/sessions/${encodeURIComponent(sid)}/events?limit=200&sort_order=${order}${skip}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`,
          { credentials: 'include', headers: { accept: 'application/json', 'anthropic-version': '2023-06-01' }, signal: AbortSignal.timeout(10000) });
        if (!r.ok) break;
        const body = await r.json();
        for (const ev of Array.isArray(body?.data) ? body.data : []) {
          for (const c of Object.values(ev?.payload?.wire_ingest_context || {})) {
            const cwd = typeof c?.cwd === 'string' ? c.cwd.replace(/\/+$/, '') : '';
            if (/^\/./.test(cwd)) n.set(cwd, (n.get(cwd) || 0) + 1);
          }
          for (const c of Array.isArray(ev?.payload?.message?.content) ? ev.payload.message.content : []) {
            for (const v of c?.type === 'tool_use' && c.input ? Object.values(c.input) : []) {
              if (typeof v !== 'string') continue;
              for (const m of v.matchAll(/\/\.claude\/projects\/(-[A-Za-z0-9-]+)\//g)) enc.set(m[1], (enc.get(m[1]) || 0) + 1);
              if (paths.size < 400) for (const m of v.matchAll(/(?<![\w.~/])\/(?:Users|home)\/[A-Za-z0-9._@+/-]+/g)) paths.add(m[0].replace(/\/+$/, ''));
            }
          }
        }
        if (!n.size && enc.size) { const g = guess(); if (g) n.set(g, 1); }
        const next = body?.next_cursor == null ? '' : String(body.next_cursor);
        if (!next || next === cursor) break;
        cursor = next;
      }
      let cwd = '';
      for (const [k, v] of n) if (!cwd || v > n.get(cwd)) cwd = k; // при равенстве — самая свежая (события — новые первыми)
      const store = folderStore();
      /* Папки нет и в вызовах — имя репозитория сессии (её источник git): его раньше давала строка списка слева
         (repoInfo), а claude.ai убрал сессию из её пропсов. */
      let repo = '';
      if (!cwd) {
        if (o.lite || store[sid]?.repo) return '';
        const r = await fetch(`/v1/code/sessions/${encodeURIComponent(sid)}`,
          { credentials: 'include', headers: { accept: 'application/json', 'anthropic-version': '2023-06-01' }, signal: AbortSignal.timeout(10000) });
        const s = r.ok ? await r.json() : null;
        const cfg = (s?.response_shape || s)?.config;
        const src = (Array.isArray(cfg?.sources) ? cfg.sources : []).find((x) => x?.type === 'git_repository' && typeof x.url === 'string');
        repo = src?.url.replace(/\.git$/, '').replace(/\/+$/, '').split('/').pop() || '';
        if (!repo) cwd = cwdIn(s);
        if (!repo && !cwd && r.ok) { // сессия не ответила — первые события не спрашиваем
          const q = await fetch(`/v1/code/sessions/${encodeURIComponent(sid)}/events?limit=20&sort_order=asc&exclude_types=stream_event`,
            { credentials: 'include', headers: { accept: 'application/json', 'anthropic-version': '2023-06-01' }, signal: AbortSignal.timeout(10000) });
          const b = q.ok ? await q.json() : null;
          // только событие инициализации (system init) — его cwd верхним полем; прочие события (вызовы) не смотрим
          for (const ev of Array.isArray(b?.data) ? b.data : []) {
            const p = ev?.payload;
            if (p?.type === 'system' && p.subtype === 'init' && typeof p.cwd === 'string' && /^\/./.test(p.cwd)) { cwd = p.cwd.replace(/\/+$/, ''); break; }
          }
        }
        if (!repo && !cwd) return '';
      }
      const old = store[sid];
      delete store[sid];
      store[sid] = { cwd: cwd || old?.cwd || '', repo: repo || old?.repo || '' }; // известное пустым не затираем
      try { localStorage.setItem(FOLDER_CACHE_KEY, JSON.stringify(store)); } catch {}
      folderMemo = { sid: '', at: -Infinity, f: null };
      return cwd;
    })().catch(() => '');
    folderAsks.set(sid, ask);
    ask.then((cwd) => { if (!cwd) folderAsks.delete(sid); });
    return ask;
  }
  // «Заголовок чата → Скрыть» — название в шапке прячется (CSS 43, data-eo-title-off), плашка папки остаётся;
  // общее для всех чатов и окон (LOOK_SHARED). Вернуть — правая кнопка по шапке → «Заголовок чата» → «Сверху» или «Снизу».
  const TITLE_OFF_KEY = 'darhanio.title.off';
  const titleOff = () => D.store.lookGet(TITLE_OFF_KEY) === '1';
  /* место заголовка —
     как у папки проекта, относительно её плашки: «Снизу» — под папкой (папка над названием, 'over'), «Сверху» — над ней
     (папка в строке кнопок, под названием или скрыта). Своего ключа нет — место одно на двоих, его держит
     darhanio.folder.pos. r20-papka: «Скрыто», как у папки. */
  const TITLE_POS = { get top() { return D.t('Сверху', 'Top'); }, get bottom() { return D.t('Снизу', 'Bottom'); }, get off() { return D.t('Скрыто', 'Hidden'); } };
  const titlePos = () => (titleOff() ? 'off' : folderSpot() === 'over' ? 'bottom' : 'top');
  function setTitleOff(on) {
    D.store.lookSet(TITLE_OFF_KEY, on ? '1' : null);
    D.header.folderChip();
    D.loop.schedule();
  }
  D.header = {
    titleButtons, closeTab, get tabX() { return tabX; }, get nwTight() { return nwTight; }, tabCloseButton, FOLDER_POS_KEY, FOLDER_POS, folderPos, folderSpot,
    sidNow, sidOfUrl, folderStore, folderOf, folderName, folderNow, folderFetch, titleOff, setTitleOff, TITLE_POS, titlePos,
  };
})();
