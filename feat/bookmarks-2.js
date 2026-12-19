// feat/bookmarks-2.js — закладки в ленте, часть 2 из 5: меню и постановка — правая кнопка в ленте, пункт в чужом меню и в меню Chrome, значок при наведении, меню плитки.
// Распил-2 раздела «62. Закладки в ленте»; данные — feat/bookmarks.js выше.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/59-bookmarks.css, css/62-bookmarks.css.
// Опоры: D.SEL, D.el, D.signal, D.t, feat/bookmarks.js (D.bm.BM_SVG, D.bm.bmList, D.bm.bmAt +8),
//   feat/bookmarks-3.js (D.bm.bmLayerEl, D.bm.bmAxis, D.bm.bmBusy +2),
//   kit/menu.js (D.menu.shut, D.menu.svg, D.menu.open +1), feat/sync.js (D.sync.rowId, D.sync.SYNC_SCROLLER),
//   feat/uizoom.js (D.uizoom.stripK, D.uizoom.colsItem), kit/toast.js (D.ui.toast), feat/files.js (D.files.miTop),
//   kit/menu-inject.js (D.menu.inject), feat/nav-newtab.js (D.newtab.NEWTAB_SVG),
//   feat/pole-menu.js (D.pole.feedItems), feat/html-tiles-view.js (D.hv.HVT_DELAY), feat/bookmarks-4.js (D.bm.bmPeek),
//   feat/bm-manager.js (D.bmMan.bmmOpen).
// Зовут: feat/bookmarks-3.js ×2, core/ns.js ×1, feat/viewer-2.js ×1, feat/attach-menu.js ×1, feat/feed-3.js ×1.
// Отдаёт D.bm: bmCtxOn, bmCtxAdd, bmHoverPlace, bmMenu.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - все пути «поставить или снять закладку» и все меню закладок — в одном файле. Ищешь «меню закладки», «правая
//     кнопка в ленте», «Добавить закладку внизу меню», «значок при наведении не появляется» — здесь.
//   - наши пункты в чужих меню — сверху, со значком, под ними разделитель (ownTop): пункт расширения в меню
//     Chrome встаёт только внизу, поэтому в ленте — наше меню (bmFeedMenu), ⇧ + правая кнопка — меню Chrome.
//   - в меню закладки — «Все закладки…», сторона колонки и «Удалить» («Отменить» 5 с в плашке); переименования нет
//
//   - значок при наведении — через D.hv.HVT_DELAY стоянки (docs/STANDART.md, правило 9); на оси закладок
//     (bookmarks-3.js, D.bm.bmAxis), на плитки и кнопки шапки не встаёт.
//   - слушатели — в прежнем порядке, сразу после bookmarks.js: contextmenu, затем наведение, затем меню Chrome.
// Камни:
//   - правая кнопка: слушатель на окне, на всплытии — меню claude.ai или наше (событие уже погашено) не трогаем, туда
//     пункт сверху ставит bmCtxItem; ⇧ + правая кнопка — меню Chrome.
//   - место для закладки запоминает второй слушатель — D.early('contextmenu', …, 1000) в core/ns.js зовёт
//     D.bm.bmCtxOn; одним слушателем его заменять нельзя.
//   - пункт в меню claude.ai — копия его родного пункта (вид, наведение): сменят разметку меню — пункт поедет.
//   - пункт «Добавить закладку» в меню Chrome виден, только пока мышь над лентой (darhanio:bm-menu фоновой части).
// Проверка: tools/test/zones/zakladki/zakladki.js (значок по наведению), снимки меню закладки — сценарий
//   plans/shots/r41-zakladki/zones/menyu/menyu.js; подробно — docs/resheniya/zakladki.md.
// Образец вызова: D.bm.bmMenu(плитка, id) — меню закладки; D.bm.bmCtxOn(e, before) — из core/ns.js на правую кнопку.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/59-bookmarks.css, css/62-bookmarks.css.
// Опоры: D.menu, D.ru, D.signal, feat/bookmarks-3.js (D.bm.bmLayerEl, D.bm.bmAxis, D.bm.bmBusy +2),
//   feat/sync.js (D.sync.rowId, D.sync.SYNC_SCROLLER), kit/toast.js (D.ui.toast), feat/files.js (D.files.miTop),
//   feat/nav-newtab.js (D.newtab.NEWTAB_SVG), feat/html.js (D.hv.HVT_DELAY), feat/uizoom.js (D.uizoom.stripK),
//   feat/bookmarks-4.js (D.bm.bmPeek), feat/bm-manager.js (D.bmMan.bmmOpen).
// Зовут: core/ns.js ×1, feat/viewer-2.js ×1, feat/attach-menu.js ×1.
// Отдаёт D.bm: bmCtxOn, bmCtxAdd, bmHoverPlace, bmMenu.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const { BM_SVG, bmList, bmAt, bmBox, bmFeed, bmRowAt, bmReal, bmIdOf, bmName, bmAdd, bmDelUndo } = D.bm;

  // Правая кнопка: место запоминаем сразу (лента виртуальная — блок может уйти из DOM, пока открыто меню Chrome).
  let bmCtx = null; // { id, name, path, at }
  function bmCtxOn(e, before) {
    if (signal.aborted) return;
    const c = !e.altKey && bmAt(e.clientX, e.clientY, e.target); // ⇧ — меню Chrome, но пункт «Добавить закладку» в нём работает
    bmCtx = c ? { id: bmIdOf(c), name: bmName(c.el), path: location.pathname, at: Date.now() } : null;
    if (!bmCtx || !e.defaultPrevented) return; // меню Chrome — пункт из background.js
    // Меню Chrome не будет: встало наше или claude.ai — пункт в него. Меню строки чата встаёт после отпускания кнопки.
    let k = 0;
    const look = () => {
      const m = [...document.querySelectorAll('.eo-ctx, [role="menu"]')].find((x) => !before.has(x) && x.isConnected);
      if (m) { bmCtxItem(m); return; }
      if (++k < 12) setTimeout(look, 50);
    };
    look();
  }
  function bmCtxAdd() {
    const c = bmCtx;
    bmCtx = null;
    if (!c || c.path !== location.pathname || Date.now() - c.at > 120000) { D.ui.toast(D.t('Закладку ставят правой кнопкой в ленте чата', 'Right-click in a chat to add a bookmark'), 2200); return; }
    bmAdd(c.id, c.name);
  }
  function bmCtxItem(m) {
    if (m.querySelector('[data-eo-bm-item]')) return;
    if (m.eoClose) { // наше меню — движка D.menu (kit/menu.js: у его меню eoClose), иначе — claude.ai
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eo-ctx-item';
      b.setAttribute('role', 'menuitem');
      b.setAttribute('data-eo-bm-item', '');
      b.innerHTML = BM_SVG(false);
      b.append(D.t('Добавить закладку', 'Add bookmark'));
      // Меню с местом под галочку (движок D.menu: checkSpace или пункты с check) — и у нашего пункта невидимая галочка,
      // иначе значки расходятся в два столбца (нашёл r41-dvizhok-a, 10.12).
      const mark = m.querySelector(':scope > .eo-ctx-item > .eo-ctx-mark');
      if (mark) b.prepend(mark.cloneNode(true));
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); D.menu.shut(); bmCtxAdd(); });
      ownTop(m, b); // наши пункты — сверху, с иконкой, под ними разделитель
      // Меню стало выше — не вылезти за низ окна.
      const r = m.getBoundingClientRect();
      if (r.bottom > innerHeight - 8) m.style.top = `${Math.max(8, Math.round(innerHeight - r.height - 8))}px`;
      return;
    }
    // Меню claude.ai: копия его пункта (вид, наведение), как «Скачать» у карточки файла (раздел 58).
    const items = m.querySelectorAll('[role="menuitem"]');
    if (!items.length) return;
    const item = ([...items].find((i) => !i.hasAttribute('data-eo-mi-top') && !i.closest('[data-eo-inject]')) || items[0]).cloneNode(true); // не кнопка «−» ряда «Скрины» // образец — родной пункт, не наш
    item.style.removeProperty('display'); // образец мог быть спрятанным родным «Скачать» — копия видна
    for (const a of ['id', 'data-highlighted', 'aria-disabled', 'data-disabled', 'aria-describedby', 'aria-haspopup', 'aria-expanded', 'aria-controls']) item.removeAttribute(a);
    item.setAttribute('data-eo-bm-item', '');
    item.tabIndex = -1;
    const icon = item.querySelector('svg, [data-cds="Icon"]');
    const ic = document.createElement('span');
    ic.className = 'eo-mi-icon';
    ic.setAttribute('aria-hidden', 'true');
    ic.innerHTML = BM_SVG(false);
    if (icon) icon.replaceWith(ic); else item.prepend(ic);
    const texts = [];
    const walk = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) if (walk.currentNode.nodeValue.trim() && !ic.contains(walk.currentNode)) texts.push(walk.currentNode);
    if (texts.length) { texts[0].nodeValue = D.t('Добавить закладку', 'Add bookmark'); texts.slice(1).forEach((t) => (t.nodeValue = '')); } else item.append(D.t('Добавить закладку', 'Add bookmark'));
    item.addEventListener('pointerenter', () => item.setAttribute('data-highlighted', ''));
    item.addEventListener('pointerleave', () => item.removeAttribute('data-highlighted'));
    item.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      bmCtxAdd();
      m.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
    });
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) item.addEventListener(t, (e) => e.stopPropagation());
    D.files.miTop(m, item); // сверху, за полосой
    D.menu.inject.lineUp(m); // по линии наших пунктов, если они уже стоят
  }
  /* Наш пункт в чужом меню (claude.ai или наше .eo-ctx) —
     первым (после заголовка), несколько наших — подряд в порядке вставки, под ними один разделитель (копия родного). */
  function ownTop(menu, item) {
    item.setAttribute('data-eo-own', '');
    const ctx = !!menu.eoClose; // наше меню движка D.menu, не claude.ai
    const own = [...menu.querySelectorAll('[data-eo-own]')].filter((x) => x !== item);
    if (own.length) own.at(-1).after(item);
    else {
      const first = [...menu.querySelectorAll(ctx ? '.eo-ctx-item, .eo-ctx-row, [role^="menuitem"]' : '[role^="menuitem"]')].find((x) => x !== item);
      if (first) first.before(item); else menu.append(item);
    }
    menu.querySelectorAll('[data-eo-own-sep]').forEach((x) => x.remove());
    const last = [...menu.querySelectorAll('[data-eo-own]')].at(-1);
    if (!last?.nextElementSibling) return;
    // В нашем меню — как полоса движка (kit/menu.js), без role: стиль страницы «[role=menu] [role=separator]» (макет стенда
    // повторяет claude.ai) перекрашивал её, с нашей прозрачностью 0.12 полосы не было видно (меню кадра ролика, r6-hvost).
    // В родном — общая полоса родного меню (копия родной или запасная, kit/menu-inject.js).
    const d = ctx ? D.el('div', { class: 'eo-ctx-sep' }) : D.menu.inject.sep(menu);
    d.setAttribute('data-eo-own-sep', '');
    last.after(d);
  }
  /* правая кнопка в ленте — наше меню вместо меню Chrome: пункт расширения Chrome всегда ставит внизу своего меню,
     поднять его нельзя. Сверху — «Добавить закладку» («Снять закладку», если она тут уже есть), разделитель, дальше —
     нужное из меню Chrome: «Копировать» (есть выделение), у ссылки — открыть и скопировать адрес, у картинки — открыть
     и скопировать. ⇧ + правая кнопка — меню Chrome как было. Меню claude.ai или наше (событие уже погашено, всплытие
     дошло до окна последним) не трогаем — туда пункт сверху ставит bmCtxItem. */
  addEventListener('contextmenu', (e) => {
    if (e.defaultPrevented || e.shiftKey || e.altKey || signal.aborted) return;
    if (e.target.closest?.(D.SEL.field)) return;
    const c = bmAt(e.clientX, e.clientY, e.target);
    if (!c) return;
    e.preventDefault();
    bmFeedMenu(e, c);
  }, { signal });
  const BM_COPY = '<path d="M7.5 7.5h8v8.5a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1Z M12.5 7.5V5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h2"/>';
  const BM_LINK = '<path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2L10 5.8 M11.5 8.5a3 3 0 0 0-4.2 0l-2.6 2.6a3 3 0 0 0 4.2 4.2l1.1-1.1"/>';
  const bmCopyText = (t) => navigator.clipboard.writeText(t).then(() => D.ui.toast(D.t('Скопировано', 'Copied'), 1200), () => D.ui.toast(D.t('Не скопировать: нет доступа к буферу', 'Can’t copy: no clipboard access'), 2200));
  async function bmCopyImg(img) {
    try {
      const cv = document.createElement('canvas');
      const bl = await (await fetch(img.currentSrc || img.src)).blob();
      const bmp = await createImageBitmap(bl);
      cv.width = bmp.width; cv.height = bmp.height;
      cv.getContext('2d').drawImage(bmp, 0, 0);
      const png = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      D.ui.toast(D.t('Картинка скопирована', 'Image copied'), 1200);
    } catch { D.ui.toast(D.t('Картинку не скопировать — ⇧ + правая кнопка, меню Chrome', 'Can’t copy image — use ⇧ + right-click for Chrome’s menu'), 2600); }
  }
  // значок строкой svg (BM_SVG, D.menu.svg, NEWTAB_SVG) — узлом для движка меню (kit/menu.js берёт узел или имя)
  const bmIcon = (svg) => { const t = document.createElement('template'); t.innerHTML = svg; return t.content.firstElementChild; };
  // Меню — движок D.menu у точки нажатия (стрелки, Esc, щелчок мимо, посадка у края). Якорь — колонка чата (как
  // у меню пустого места, feat/pole-menu.js): «−» размера и полей внизу ленты подкручивает её, без якоря меню
  // закрывалось. Наш пункт и черта под ним — с метками data-eo-bm-item, data-eo-own, data-eo-own-sep: по ним bmCtxItem
  // (событие этого же нажатия) не ставит пункт второй раз.
  function bmFeedMenu(e, c) {
    const id = bmIdOf(c);
    const had = bmList().find((b) => b.rid === id.rid && b.sig === id.sig && b.n === id.n);
    const sel = String(getSelection() || '').trim() ? String(getSelection()) : '';
    const a = e.target.closest?.('a[href]');
    const img = e.target.closest?.('img');
    const rest = [];
    if (sel) rest.push({ id: 'copy', icon: bmIcon(D.menu.svg(BM_COPY)), label: D.t('Копировать', 'Copy'), run: () => bmCopyText(sel) });
    const href = a?.href;
    if (a && /^(?:https?|mailto|tel|file|computer):$/.test(a.protocol)) rest.push({ id: 'open', icon: bmIcon(D.newtab.NEWTAB_SVG), label: D.t('Открыть ссылку в новой вкладке', 'Open link in new tab'), run: () => {
      // r23-ssylki: фон (darhanio:open-tab) берёт только чат claude.ai — ссылка на сайт по этому пункту молча не открывалась
      if (!/^https:\/\/claude\.ai\/code\/session_/.test(href)) return void open(href, '_blank', 'noopener');
      try { chrome.runtime.sendMessage({ type: 'darhanio:open-tab', url: href }); } catch { open(href, '_blank', 'noopener'); }
    } },
      { id: 'link', icon: bmIcon(D.menu.svg(BM_LINK)), label: D.t('Копировать адрес ссылки', 'Copy link address'), run: () => bmCopyText(href) });
    if (img?.src) rest.push({ id: 'img', icon: bmIcon(D.menu.svg(BM_COPY)), label: D.t('Копировать картинку', 'Copy image'), run: () => bmCopyImg(img) });
    D.menu.open({
      id: 'bm-feed', at: { x: e.clientX, y: e.clientY }, anchor: c.s.closest(D.SEL.chatPanelSel) || c.s,
      items: [
        had ? { id: 'bm', icon: bmIcon(BM_SVG(true)), label: D.t('Снять закладку', 'Remove bookmark'), run: () => bmDelUndo(had.id) }
          : { id: 'bm', icon: bmIcon(BM_SVG(false)), label: D.t('Добавить закладку', 'Add bookmark'), run: () => bmAdd(id, bmName(c.el)) },
        { sep: true },
        // «Выравнивание › Отступы › Шрифт ленты › Масштаб» — те же, что на пустом месте ленты (feat/pole-menu.js);
        // «Масштаб ›» (r20-masshtab) — как в родном меню сообщения (feat/uizoom-2.js): масштаб и колонки
        ...D.pole.feedItems(),
        rest.length && { sep: true },
        ...rest,
      ],
      build: (m) => {
        const bi = m.querySelector('[data-eo-item="bm"]');
        bi?.setAttribute('data-eo-bm-item', '');
        bi?.setAttribute('data-eo-own', '');
        m.querySelector(':scope > .eo-ctx-sep')?.setAttribute('data-eo-own-sep', '');
        m.append(D.el('div', { class: 'eo-ctx-hint' }, D.t('⇧ + правая кнопка — меню Chrome', '⇧ + right-click for Chrome’s menu')));
      },
    });
  }
  /* наведение на сообщение ленты — значок закладки справа вверху у сообщения (вне текста, правее; места
     нет — внутри угла). Нажатие — закладка на всё сообщение. На сообщении с закладкой значка нет — там её значок с
     номером, снять — крестиком у него. */
  /* docs/STANDART.md, правило 9 (13 из желаний: «появление — с задержкой»): значок встаёт через D.hv.HVT_DELAY мс стоянки
     на строке (bmHovOk — строка, для которой задержка прошла); ушёл курсор раньше — значка нет. */
  let bmHov = null, bmHovRow = null, bmHovOk = null, bmHovT = 0;
  const bmRowMark = (row) => { const rid = D.sync.rowId(row); return bmList().find((b) => b.rid === rid && b.sig === 'ROW'); };
  function bmHoverEl() {
    if (bmHov?.isConnected) return bmHov;
    const b = bmHov = document.createElement('button');
    b.type = 'button';
    b.tabIndex = -1;
    b.className = 'eo-bmh';
    b.hidden = true;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const row = bmHovRow;
      if (!row?.isConnected || bmRowMark(row)) return;
      bmAdd(bmIdOf({ el: row, row }), bmName(row));
      bmHoverPlace();
    });
    D.bm.bmLayerEl().append(b);
    return b;
  }
  function bmHover(pt, s) {
    const t = pt.target;
    if (t?.closest?.('.eo-bmh')) return;
    let row = s ? bmRowAt(s, pt.clientY, t) : null; // WF2 (Г5а): без перебора всех строк — см. bmRowAt
    if (row && !bmReal(row)) row = null;
    if (row === bmHovRow && (!row || bmHovT || bmHov && !bmHov.hidden)) return;
    if (row !== bmHovRow) {
      clearTimeout(bmHovT);
      bmHovT = 0;
      bmHovOk = null;
      if (row) bmHovT = setTimeout(() => { bmHovT = 0; bmHovOk = bmHovRow; bmHoverPlace(); }, D.hv.HVT_DELAY);
    }
    bmHovRow = row;
    bmHoverPlace();
  }
  function bmHoverPlace() {
    const row = bmHovRow;
    if (row && !row.isConnected) { clearTimeout(bmHovT); bmHovT = 0; bmHovRow = bmHovOk = null; }
    const s = row?.isConnected && row === bmHovOk && row.closest(D.sync.SYNC_SCROLLER);
    if (!s) { if (bmHov && !bmHov.hidden) bmHov.hidden = true; return; }
    const b = bmHoverEl();
    const box = bmBox(s);
    const msg = row.querySelector('[data-cds="UserMessage"], [data-cds="AssistantMessage"]') || row;
    const r = msg.getBoundingClientRect();
    const top = Math.max(r.top, box.t + 4);
    if (!r.height || top > Math.min(r.bottom, box.b) - 24) { if (!b.hidden) b.hidden = true; return; }
    const ax = D.bm.bmAxis(); // на оси закладок справа, в ряд с верхом сообщения; на плитку и кнопки шапки не встаёт
    if (!ax || D.bm.bmBusy().some((q) => q.height && top + 26 > q.top && top < q.bottom && ax.x + 13 > q.left && ax.x - 13 < q.right)) { if (!b.hidden) b.hidden = true; return; }
    if (bmRowMark(row)) { if (!b.hidden) b.hidden = true; return; }
    if (!b.firstChild) {
      b.innerHTML = BM_SVG(false, 18);
      b.dataset.eoTip = D.t('Добавить закладку', 'Add bookmark'); // подсказка — до трёх слов (стандарт, правило 1)
      b.setAttribute('aria-label', b.dataset.eoTip);
    }
    const k = D.uizoom.stripK(); // слой значков — в полосе с zoom: его единицы
    // WF2 (Г5а): место и показ — только при перемене: запись того же значения — всё равно запись атрибута style
    // (наблюдателям) и пересчёт стиля значка на каждое движение мыши.
    const l = `${Math.round(ax.x / k - 13)}px`, tp = `${Math.round(top / k)}px`;
    if (b.style.left !== l) b.style.left = l;
    if (b.style.top !== tp) b.style.top = tp;
    if (b.hidden) b.hidden = false;
  }
  signal.addEventListener('abort', () => { clearTimeout(bmHovT); bmHovT = 0; bmHov = null; bmHovRow = null; bmHovOk = null; });
  document.addEventListener('pointerout', (e) => {
    if (e.relatedTarget) return;
    bmPt = null;
    if (bmHovRow) { clearTimeout(bmHovT); bmHovT = 0; bmHovRow = null; bmHovOk = null; bmHoverPlace(); }
  }, { signal });
  // Пункт в меню Chrome виден, только пока мышь над лентой: вкладка говорит фоновой части при входе и выходе.
  let bmMenuOn = null, bmMoveRaf = null, bmPt = null;
  const bmMenuSet = (on) => {
    if (bmMenuOn === on) return;
    bmMenuOn = on;
    try { chrome.runtime.sendMessage({ type: 'darhanio:bm-menu', on, title: D.t('Добавить закладку', 'Add bookmark') }).catch(() => {}); } catch {}
  };
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    bmPt = e;
    bmMoveRaf ??= requestAnimationFrame(() => {
      bmMoveRaf = null;
      const pt = bmPt;
      bmPt = null; // событие держит target, а с ним и снятую ленту
      if (!pt) return;
      const s = bmFeed(pt.clientX, pt.clientY, pt.target);
      bmMenuSet(!!s);
      bmHover(pt, s);
    });
  }, { capture: true, passive: true, signal });
  // Правая кнопка без движения мыши (окно только что стало активным) — успеть до меню.
  addEventListener('pointerdown', (e) => { if (e.button === 2 || (e.button === 0 && e.ctrlKey)) bmMenuSet(!!bmFeed(e.clientX, e.clientY, e.target)); }, { capture: true, signal });
  signal.addEventListener('abort', () => {
    if (bmMoveRaf != null) cancelAnimationFrame(bmMoveRaf);
    bmPt = null;
    try { chrome.runtime.sendMessage({ type: 'darhanio:bm-menu', on: false }).catch(() => {}); } catch {}
  });
  // Правая кнопка по плитке и значку у места: «Все закладки…» и «Удалить» (как у
  // плитки картинки: внизу, за чертой, красным; «Отменить» 5 с).
  // Меню — движок D.menu (стрелки, Esc, щелчок мимо); якорь — плитка: лента сама подкручивается при ответе — меню от
  // этого не закрывается. Галочка стороны — слева, движком (check), как у всех наших меню (glaza-E).
  function bmMenu(anchor, only) {
    D.bm.bmPeek(null);
    const side = (left) => ({ id: left ? 'left' : 'right', label: left ? D.t('Закладки слева', 'Bookmarks on left') : D.t('Закладки справа', 'Bookmarks on right'), check: () => D.bm.bmLeft() === left, run: () => D.bm.bmSideSet(left),
      icon: bmIcon(D.menu.svg(`<path d="M5 3.5h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z M${left ? 7.5 : 12.5} 3.5v13"/>`)) });
    const a = anchor.getBoundingClientRect();
    const { el: m } = D.menu.open({
      id: 'bm-tile', at: { x: a.left, y: a.top }, anchor,
      items: [
        { id: 'all', icon: bmIcon(BM_SVG(false)), label: D.t('Все закладки…', 'All bookmarks…'), run: D.bmMan.bmmOpen },
        { sep: true },
        // где колонка — справа (под кнопками шапки) или слева (под лупами); выбранная — с галочкой.
        side(false), side(true),
        D.uizoom.colsItem(), // r20-masshtab: «Скрыть / Показать колонки» — луп и закладок (feat/uizoom.js)
        { sep: true },
        { id: 'del', icon: bmIcon(D.menu.SVG.del), label: D.t('Удалить', 'Delete'), danger: true, run: () => bmDelUndo(only, anchor) },
      ],
      build: (el) => el.querySelector('[data-eo-item="all"]')?.setAttribute('data-eo-bm-all', ''),
    });
    if (!m) return;
    // Колонка справа — меню левее плитки; места нет — правее (размер без масштаба появления).
    const w = m.offsetWidth, h = m.offsetHeight;
    const left = a.left - w - 8 >= 8 ? a.left - w - 8 : Math.min(a.right + 8, innerWidth - w - 8);
    m.style.left = `${Math.round(left)}px`;
    m.style.top = `${Math.round(Math.max(8, Math.min(a.top, innerHeight - h - 8)))}px`;
  }
  Object.defineProperties(D.bm, Object.getOwnPropertyDescriptors({
    bmCtxOn, bmCtxAdd, bmHoverPlace, bmMenu,
  }));
})();
