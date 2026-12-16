// feat/nav-newtab.js — «Открыть в новой вкладке» у чата в левом меню.
// Пила (tools/pila) из content.js: «20. «Открыть в новой вкладке» у чата в …».
//
// Разделы: 20. «Открыть в новой вкладке» у чата в левом меню.
// Стили: css/37-nav.css, css/42-nav.css, css/66-nav.css.
// Опоры: D.SEL, D.el, D.popIn, D.qsAll, D.ru, D.sidePane, D.signal, D.t,
//   feat/header.js (D.header.folderOf, D.header.sidOfUrl, D.header.folderName), kit/menu-inject.js (D.menu.inject),
//   feat/html.js (D.hv.hvIcon).
// Зовут: core/loop-2.js ×3, feat/viewer-8.js ×2, feat/bookmarks-2.js ×1.
// Отдаёт D.newtab: NEWTAB_SVG, rowMenuItem, chevMenuItems, rareSub, rareClose, chevRareItems.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - «В новой вкладке» — первым пунктом меню «⋯» у чата в левой панели,
//     правая кнопка по строке чата открывает то же меню. Вкладку делает background.js: чат уже открыт — переключаемся
//     на ту вкладку и её окно, иначе новая рядом. Внизу меню — папка чата строкой, не пунктом.
//   - в меню ⌄ шапки сверху — пункты вместо скрытых кнопок «+» и «Поделиться» (chevMenuItems); пункт «+»
//     подписан тем, что откроет.
//   - редкие родные пункты меню сессии спрятаны в «Ещё ›» (chevRareItems, rareSub); есть родное «Еще ›» у
//     claude.ai — копии встают в него, второго не ставим (r30-eshche).
// Камни:
//   - правая кнопка: claude.ai открывает своё меню левой панели — гасим его (stopImmediatePropagation, 0.6.60); меню,
//     открытое прямо в contextmenu, claude.ai закрывал отпусканием кнопки — открываем после отпускания или через 400 мс.
//   - пункты ставятся из главного наблюдателя до отрисовки (rowMenuItem, chevRareItems — core/loop-2.js); меню ⌄ нет —
//     выход без поиска по документу (WF1 09.12).
//   - нажатие в подменю — не «мимо» меню claude.ai, фокус остаётся в его меню; ↑↓ по видимым строкам — kit/menu-inject.js.
// Проверка: tools/test/zones/levaya/newtab-menu.js; юнит menyu-sboku («Ещё ›»).
(() => {
  const D = globalThis.Darhanio;
  const { sidePane, signal } = D;
  D.SEL.add('levaya', {
    menuShortcut: 'kbd, [data-cds-shortcut-cap]', // буква-подсказка пункта родного меню
    menuTrigger: 'button[aria-haspopup="menu"]', // кнопка родного меню («⋯» строки чата)
    navTopRow: '[data-eo-navtopw] :is(li, button)', // «New» и «Search» над блоком строк (feat/nav-order.js, navTopRows)
    menuByClick: '[data-instant="click"]', // родное меню открыто кнопкой или клавиатурой, не наведением (feat/nav-2.js)
    menuItemSub: '[role^="menuitem"][aria-haspopup]', // строка родного меню с подменю («Еще ›»)
  });

  /* ───────────── 20. «Открыть в новой вкладке» у чата в левом меню ─────────────
     Первым пунктом в меню «⋯» у чата; правая кнопка по чату открывает то же меню. Вкладка Chrome: если чат уже открыт
     в какой-то вкладке — переключаемся на неё (и на её окно), иначе новая вкладка рядом. Делает background.js. */
  const NEWTAB_SVG = '<svg viewBox="0 0 20 20" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4h5v5M16 4l-7 7M14 12v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3"/></svg>';
  const sessionRow = (el) => el?.closest?.('[data-row-key^="code:session_"]');
  const rowUrl = (row) => {
    const a = row?.querySelector('a[href*="/code/session_"]');
    return a?.origin === location.origin && /^\/code\/session_[\w-]+(?:\/|$)/.test(a.pathname) ? a.href : null;
  };
  const rowMenuButton = (row) => row?.querySelector('button[aria-haspopup="menu"]');
  // «⋯» строки чата, открытое с клавиатуры (Enter, пробел, ↓ на кнопке): первым подсвечен наш верхний пункт. Метка — сама
  // кнопка (не время); снимают нажатие указателем и вставка пункта.
  let kbTrig = null;
  addEventListener('pointerdown', () => { kbTrig = null; }, { capture: true, signal });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'ArrowDown') return;
    const b = e.target.closest?.('button[aria-haspopup="menu"]');
    kbTrig = sessionRow(b) ? b : null;
  }, { capture: true, signal });
  addEventListener('contextmenu', (e) => {
    if (e.shiftKey || e.altKey) return; // с Shift/Option — обычное меню Chrome
    const row = sessionRow(e.target);
    const btn = rowMenuButton(row);
    if (!btn) return;
    e.preventDefault();
    // 0.6.60: claude.ai (03.12) открывает своё меню левой панели («Новая сессия», «Группировка»…) по правой кнопке —
    // без этого вылезали два меню сразу. По строке чата — только меню «⋯».
    e.stopImmediatePropagation();
    // 0.6.71: меню, открытое прямо в contextmenu, claude.ai тут же закрывал настоящим отпусканием правой кнопки (меню
    // не появлялось вовсе). Открываем после отпускания (или через 400 мс, если его не будет — например, с тачпада).
    let done = false;
    const open = () => {
      if (done) return;
      done = true;
      removeEventListener('pointerup', open, true);
      setTimeout(() => { if (btn.isConnected && btn.getAttribute('aria-expanded') !== 'true') btn.click(); }, 0);
    };
    addEventListener('pointerup', open, { capture: true, once: true, signal });
    setTimeout(open, 400);
  }, { capture: true, signal });

  function rowMenuItem() {
    if (!D.qsAll('[role="menu"]').length) return; // меню нет — без поиска по документу (как chevMenuItems)
    /* Меню именно «⋯» строки чата: открывшая его кнопка (aria-labelledby) — «⋯» в строке, чат — из её строки. r7-newtab:
       раньше — любое меню в течение 1,5 с после «⋯» (и без aria-labelledby) — пункт вставал и в наше «Оформление»,
       открытое сразу после «⋯» + Esc. Правая кнопка по строке жмёт ту же «⋯» — то же меню. */
    let menu = null, trig = null;
    for (const m of document.querySelectorAll('[role="menu"]')) {
      if (m.matches('[data-closed]')) continue; // закрытое, которое claude.ai держит в DOM
      const by = m.getAttribute('aria-labelledby');
      const b = by && document.getElementById(by);
      if (b?.matches('button[aria-haspopup="menu"]') && sessionRow(b)) { menu = m; trig = b; break; }
    }
    if (!menu || menu.querySelector('[data-eo-newtab]')) return;
    const first = menu.querySelector('[role="menuitem"]');
    const url = rowUrl(sessionRow(trig));
    if (!first || !url) return;
    const kb = kbTrig === trig;
    kbTrig = null;
    // Образец — простой родной пункт (как D.menu.inject и feat/ext-api.js): первый — «Open in ›» с подменю, его стрелка
    // справа была единственным svg, и значок вставал на её место — справа, а не слева, как у наших пунктов.
    const item = (menu.querySelector(D.SEL.menuItemPlain) || first).cloneNode(true);
    for (const a of ['id', 'data-highlighted', 'aria-disabled', 'data-disabled', 'aria-describedby', 'aria-keyshortcuts', 'data-cds-shortcut', 'aria-haspopup', 'aria-expanded']) item.removeAttribute(a);
    item.setAttribute('data-eo-newtab', '');
    item.tabIndex = -1;
    item.querySelectorAll(D.SEL.menuShortcut).forEach((k) => k.remove()); // буква «P» образца «Pin»
    const icon = item.querySelector('svg, [data-cds="Icon"]');
    const ic = document.createElement('span');
    ic.className = 'eo-mi-icon';
    ic.setAttribute('aria-hidden', 'true');
    if (icon?.style.fontSize) ic.style.fontSize = icon.style.fontSize;
    ic.innerHTML = NEWTAB_SVG;
    if (icon) icon.replaceWith(ic); else item.prepend(ic);
    // 0.6.91: «В новой вкладке» — без слова «Открыть», под ним полоса, внизу — папка чата.
    const label = D.t('В новой вкладке', 'In new tab');
    const texts = [];
    const walk = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) if (walk.currentNode.nodeValue.trim() && !ic.contains(walk.currentNode)) texts.push(walk.currentNode);
    if (texts.length) { texts[0].nodeValue = label; texts.slice(1).forEach((t) => (t.nodeValue = '')); } else item.append(label);
    item.addEventListener('pointerenter', () => item.setAttribute('data-highlighted', ''));
    item.addEventListener('pointerleave', () => item.removeAttribute('data-highlighted'));
    const go = (e) => {
      e.preventDefault();
      e.stopPropagation();
      try { chrome.runtime.sendMessage({ type: 'darhanio:open-tab', url }); } catch { open(url, '_blank', 'noopener'); }
      menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
    };
    item.addEventListener('click', go);
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) item.addEventListener(t, (e) => e.stopPropagation());
    first.before(item);
    // Полоса — как родная (её копия), нет родной — своя.
    const sep = () => {
      const d = D.menu.inject.sep(menu);
      d.setAttribute('data-eo-newtab-sep', '');
      return d;
    };
    item.after(sep());
    // Папка проекта этого чата — строкой внизу, не пункт: нажимать нечего, полный путь — в подсказке.
    const f = D.header.folderOf(D.header.sidOfUrl(url));
    const name = D.header.folderName(f);
    if (name) {
      const items = menu.querySelectorAll('[role^="menuitem"]');
      const last = items[items.length - 1];
      const row = document.createElement('div');
      row.className = 'eo-mi-folder';
      row.setAttribute('role', 'presentation');
      row.title = f.cwd || f.repo;
      row.append(D.hv.hvIcon('folder', 14), name);
      for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) row.addEventListener(t, (e) => e.stopPropagation());
      last.after(row);
      row.before(sep());
    }
    /* С клавиатуры — фокус и подсветка на самом верхнем пункте, нашем (claude.ai ставил на первый родной; движок стрелок
       kit/menu-inject.js: ↓ с него — первый родной). r7-newtab. */
    if (kb) { D.menu.inject.aim(menu, item); return; }
    /* Мышью ни один пункт не подсвечен при открытии (claude.ai подсвечивал первый — «Открыть в», меню открыто не мышью:
       правая кнопка жмёт «⋯»). Подсветку снимает CSS (data-eo-nohl), пока мышь не двинулась по меню или не нажата стрелка. */
    menu.setAttribute('data-eo-nohl', '');
    const wake = (e) => {
      if (menu.isConnected && e.type === 'keydown' && !/^Arrow|^Home$|^End$/.test(e.key)) return;
      menu.removeAttribute('data-eo-nohl');
      menu.removeEventListener('pointermove', wake);
      removeEventListener('keydown', wake, true);
    };
    menu.addEventListener('pointermove', wake);
    addEventListener('keydown', wake, { capture: true, signal });
  }

  /* Правая панель для «+» пункта «Открыть справа…». Полный просмотр (html.eo-full) прячет открытую панель claude.ai:
     соседи слота чата — visibility: hidden (css/52-fullview.css, c94d8a95: не под Tab), а sidePane() берёт только
     видимую — с 0.8.5xx пункт пропадал из «⋯» в полном просмотре (r7-fvmenu: там те же пункты, что в обычном виде;
     сценарий shapka/shapka). Панель открыта у claude.ai (кнопка «Боковая панель» aria-expanded="true") — её side_pane
     под нашим скрытием; закрытая вкладка claude.ai (tiles-slot invisible, 834006e) — не открытая, её не берём. */
  function plusPane() {
    const p = sidePane();
    if (p || !document.documentElement.classList.contains('eo-full')) return p;
    if (![...document.querySelectorAll(D.SEL.sideToggle)].some((b) => b.getAttribute('aria-expanded') === 'true')) return null;
    return document.querySelector(`${D.SEL.tileSlot}[data-eo-chatslot] ~ * ${D.SEL.panel}`);
  }

  /* «+» (новая вкладка) и «Поделиться» из шапки — пунктами в самый верх меню ⌄.
     Сами кнопки claude.ai остаются на странице, но скрыты (CSS 23); пункт нажимает их. */
  function chevMenuItems() {
    // WF1 09.12 (Г3, 3.3): меню нет — выход без поиска по документу. Зовут каждый кадр и из наблюдателя; поиск метки ⌄ по
    // всей странице стоил 0,15 мс (lenta-1000). Список меню — память D.qsAll: сбрасывается при приходе и уходе узла и при
    // смене role, поэтому меню, вставшее до кадра, видно сразу.
    if (!D.qsAll('[role="menu"]').length) return;
    const menu = document.querySelector('[role="menu"][data-open]') || document.querySelector('[role="menu"]');
    if (!menu || menu.querySelector('[data-eo-chev-item]')) return;
    const trig = menu.getAttribute('aria-labelledby') && document.getElementById(menu.getAttribute('aria-labelledby'));
    if (!D.menu.inject.isChev(trig)) return;
    const first = menu.querySelector('[role="menuitem"]');
    const tpl = menu.querySelector('[role="menuitem"]:not([aria-haspopup])') || first;
    if (!first) return;
    const ru = D.ru();
    const plus = plusPane()?.querySelector('button[aria-label="Новая вкладка"], button[aria-label="New tab"]');
    const share = document.querySelector('.epitaxy-titlebar :is([aria-label^="Share"], [aria-label^="Поделиться"])');
    const items = [];
    /*
       пункт жмёт скрытый «+» правой панели — меню claude.ai «Изменения / Файлы / Боковой чат / Фоновые задачи» (вкладка
       в правой панели; другого видимого пути к нему нет). Подпись — что он делает, а не «Новая вкладка» (её читали как
       вкладку Chrome); подсказка — до трёх слов (стандарт, правило 1): что откроется. */
    for (const [btn, label, tip] of [
      [plus, ru ? 'Открыть справа…' : 'Open on the right…', ru ? 'Вкладка правой панели' : 'Right panel tab'],
      [share, ru ? 'Поделиться' : 'Share', ''],
    ]) {
      if (!btn) continue;
      const item = tpl.cloneNode(true);
      if (tip) item.title = tip;
      for (const a of ['id', 'data-highlighted', 'aria-disabled', 'data-disabled', 'aria-describedby', 'aria-keyshortcuts', 'data-cds-shortcut', 'aria-haspopup', 'aria-expanded', 'data-eo-rare']) item.removeAttribute(a); // шаблоном мог стать спрятанный пункт
      item.setAttribute('data-eo-chev-item', '');
      item.tabIndex = -1;
      item.querySelectorAll('kbd, [data-cds-shortcut-cap]').forEach((k) => k.remove());
      const icon = item.querySelector('svg, [data-cds="Icon"]');
      const own = btn.querySelector('[data-cds="Icon"], svg')?.cloneNode(true);
      if (own && icon) { if (icon.style.fontSize && own.style) own.style.fontSize = icon.style.fontSize; icon.replaceWith(own); }
      // У пунктов этого меню claude.ai значков нет — значок кнопки ставим сами (наши пункты — со значком) в место 20 px
      // (.eo-mi-icon, как D.menu.inject и родные значки меню claude.ai): подписи всех наших пунктов в одну линию.
      else if (own) { if (own.style) own.style.fontSize = '16px'; item.prepend(D.el('span', { class: 'eo-mi-icon', 'aria-hidden': 'true' }, own)); }
      const texts = [];
      const walk = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) if (walk.currentNode.nodeValue.trim() && !own?.contains(walk.currentNode)) texts.push(walk.currentNode);
      if (texts.length) { texts[0].nodeValue = label; texts.slice(1).forEach((t) => (t.nodeValue = '')); } else item.append(label);
      item.addEventListener('pointerenter', () => item.setAttribute('data-highlighted', ''));
      item.addEventListener('pointerleave', () => item.removeAttribute('data-highlighted'));
      item.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
        // Меню ⌄ закрылось и вернуло фокус — тогда жмём скрытую кнопку claude.ai (её меню или окно встаёт на её месте).
        setTimeout(() => { if (btn.isConnected) btn.click(); }, 60);
      });
      for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) item.addEventListener(t, (e) => e.stopPropagation());
      items.push(item);
    }
    if (!items.length) return;
    first.before(...items);
    const d = D.menu.inject.sep(menu);
    d.setAttribute('data-eo-chev-item', '');
    items.at(-1).after(d);
  }

  /* часть 2: редкие родные пункты меню сессии
     (Отметить как непрочитанное, Создать форк, Продолжить как новый проект, Отправить отзыв) спрятаны (data-eo-rare,
     CSS у .eo-rare-sub), на месте последнего — наш пункт «Ещё ›» (копия родного пункта с подменю); в его подменю —
     копии спрятанных, нажатие жмёт оригинал. Подменю — свой блок у края меню (.eo-rare-sub); фокус остаётся в меню
     claude.ai: ↑↓ Home End по видимым строкам (kit/menu-inject.js), → Enter пробел — открыть, в подменю ↑↓ Enter, ← и Esc — закрыть только его.
     r30-eshche: у claude.ai появилось своё «Еще ›» (Копировать ID сессии, Отправить отзыв…) — наше «Ещё ›» стояло
     вторым таким же. Есть родное — нашего нет: копии редких строк встают в родное подменю сверху, под ними полоса (rareInto);
     вид — как у его строк (это пункты claude.ai, не наши), ↑↓ Enter — kit/menu-inject.js (метка data-eo-rare-copy в MINE).
     Родного нет (другое меню, старый claude.ai) — наше «Ещё ›», как было. */
  const RARE_RE = /(Отметить как непрочитанн|Создать форк|Продолжить как нов|Отправить отзыв|Mark as unread|\bFork\b|Continue (as|in) (a )?new|(Send|Give|Share) feedback)/i;
  let rareSub = null; // открытое подменю: { menu, more, sub, items: [{ orig, label, b }], hi, off } — off: снять слежку за местом
  const rareLabel = (x) => {
    const t = [];
    const walk = document.createTreeWalker(x, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) if (/\p{L}/u.test(walk.currentNode.nodeValue) && !walk.currentNode.parentElement.closest('kbd, [data-cds-shortcut-cap]')) t.push(walk.currentNode);
    return t;
  };
  const rareText = (x) => rareLabel(x).map((n) => n.nodeValue.trim()).join(' ');
  function rareClose() {
    const s = rareSub;
    if (!s) return false;
    rareSub = null;
    s.off.abort();
    s.sub.remove();
    s.more.setAttribute('aria-expanded', 'false');
    if (document.activeElement !== s.more) s.more.removeAttribute('data-highlighted');
    return true;
  }
  // Родное «Еще ›» / «More ›» меню (не наше, не спрятанное): есть — редкие строки идут в его подменю.
  const MORE_RE = /^(Ещё|Еще|More)$/i;
  const nativeMore = (menu) => [...menu.querySelectorAll(D.SEL.menuItemSub)].find((x) => x.closest(D.SEL.nativeMenu) === menu
    && !x.matches('[data-eo-rare-more], [data-eo-rare], [data-eo-chev-item], [data-eo-ext-item], [data-eo-mi-top]') && MORE_RE.test(rareText(x)));
  // Копии редких строк меню menu — сверху в родное подменю sub «Еще ›», под ними полоса; нажатие жмёт оригинал.
  function rareInto(sub, menu) {
    if (sub.hasAttribute('data-closed')) return;
    const rare = [...menu.querySelectorAll(`${D.SEL.menuItem}[data-eo-rare]`)];
    const have = [...sub.querySelectorAll('[data-eo-rare-copy]')];
    const rows = have.filter((x) => x.getAttribute('role') === 'menuitem');
    if (rows.length === rare.length && rows.every((b, k) => b.eoLabel === rareText(rare[k]))) return;
    have.forEach((x) => x.remove());
    const nat = [...sub.querySelectorAll(D.SEL.menuItem)].filter((x) => x.closest(D.SEL.nativeMenu) === sub);
    const tpl = nat.find((x) => !x.hasAttribute('aria-haspopup')) || nat[0];
    if (!tpl || !rare.length) return;
    const items = rare.map((orig) => {
      const b = tpl.cloneNode(true);
      for (const a of ['id', 'data-highlighted', 'aria-disabled', 'data-disabled', 'aria-describedby', 'aria-keyshortcuts', 'data-cds-shortcut', 'aria-haspopup', 'aria-expanded', 'aria-controls', 'data-state', 'aria-checked', 'data-popup-open', 'data-open']) b.removeAttribute(a);
      b.setAttribute('role', 'menuitem');
      b.setAttribute('data-eo-rare-copy', '');
      b.tabIndex = -1;
      b.querySelectorAll(tpl.hasAttribute('aria-haspopup') ? `${D.SEL.menuShortcut}, ${D.SEL.menuIcon}` : D.SEL.menuShortcut).forEach((k) => k.remove()); // у образца-подменю — и стрелка «›»
      const label = b.eoLabel = rareText(orig);
      const texts = rareLabel(b);
      if (texts.length) { texts[0].nodeValue = label; texts.slice(1).forEach((t) => (t.nodeValue = '')); } else b.append(label);
      b.addEventListener('pointerenter', () => {
        sub.querySelectorAll(D.SEL.menuHighlighted).forEach((x) => x !== b && x.removeAttribute('data-highlighted'));
        b.setAttribute('data-highlighted', '');
        b.focus({ preventScroll: true });
      });
      b.addEventListener('pointerleave', () => b.removeAttribute('data-highlighted'));
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        // React мог пересоздать строку — тогда ищем её по тексту.
        const o = orig.isConnected ? orig : [...menu.querySelectorAll('[data-eo-rare]')].find((x) => rareText(x) === label);
        o?.click();
      });
      for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) b.addEventListener(t, (e) => e.stopPropagation());
      return b;
    });
    nat[0].before(...items);
    const d = D.menu.inject.sep(sub);
    d.setAttribute('data-eo-rare-copy', '');
    items.at(-1).after(d);
    /* С клавиатуры (→, Enter на «Еще») claude.ai ставит фокус на свою первую строку, а первая теперь — копия: переводим на
       неё (как у подменю claude.ai — подсвечена первая строка). Наведением фокус остаётся на «Еще» — не трогаем. */
    const toFirst = () => {
      if (document.activeElement !== nat[0] || nat[0].matches(':hover') || !items[0].isConnected) return;
      nat[0].removeAttribute('data-highlighted');
      items[0].setAttribute('data-highlighted', '');
      items[0].focus({ preventScroll: true });
    };
    const t0 = performance.now();
    const onIn = (e) => {
      if (performance.now() - t0 > 600) { sub.removeEventListener('focusin', onIn, true); return; }
      if (e.target === nat[0]) { sub.removeEventListener('focusin', onIn, true); requestAnimationFrame(toFirst); }
    };
    sub.addEventListener('focusin', onIn, true);
    toFirst(); // фокус пришёл до вставки
  }
  function rareHi(i) {
    const s = rareSub;
    if (!s) return;
    s.hi = i;
    s.items.forEach((x, k) => x.b.toggleAttribute('data-highlighted', k === i));
  }
  function rarePick(i) {
    const s = rareSub;
    const it = s?.items[i];
    if (!it) return;
    rareClose();
    // React мог пересоздать строку — тогда ищем её по тексту.
    const o = it.orig.isConnected ? it.orig : [...s.menu.querySelectorAll('[data-eo-rare]')].find((x) => rareText(x) === it.label);
    o?.click();
  }
  function rareOpen(menu, more, kb) {
    if (rareSub?.more === more) { if (kb && rareSub.hi < 0) rareHi(0); return; }
    rareClose();
    for (const x of document.querySelector('.eo-ctx-joined')?.eoSubs || []) x.close(); // «Оформление чата ›» — одно подменю за раз
    const sub = document.createElement('div');
    sub.className = 'eo-rare-sub';
    sub.setAttribute('role', 'menu');
    sub.setAttribute('aria-label', rareText(more));
    const items = [...menu.querySelectorAll('[data-eo-rare]:not([role="separator"])')].map((orig, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eo-ctx-item';
      b.setAttribute('role', 'menuitem');
      b.tabIndex = -1;
      const label = rareText(orig);
      const ic = orig.querySelector('svg, [data-cds="Icon"]');
      if (ic) b.append(ic.cloneNode(true));
      b.append(label);
      b.addEventListener('pointerenter', () => rareHi(k));
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); rarePick(k); });
      sub.append(b);
      return { orig, label, b };
    });
    if (!items.length) return;
    const off = new AbortController();
    rareSub = { menu, more, sub, items, hi: -1, off };
    more.setAttribute('aria-expanded', 'true');
    more.setAttribute('data-highlighted', '');
    document.body.append(sub);
    // Место — у строки «Ещё ›» по её текущему месту. Меню сдвинули (окно меньше или больше: base-ui пишет style
    // позиционера, kit/menu-inject.js fit — свой сдвиг туда же) — подменю идёт за строкой, а не висит, где открылось
    // (ревью Astra R-cl-menyu-chata).
    const place = () => {
      if (rareSub?.sub !== sub || !more.isConnected) return false;
      const mr = menu.getBoundingClientRect(), rr = more.getBoundingClientRect();
      const w = sub.offsetWidth, h = sub.offsetHeight;
      const right = mr.right + 4 + w <= innerWidth - 8; // как подменю claude.ai: справа, не помещается — слева
      const l = `${Math.round(right ? mr.right + 4 : Math.max(8, mr.left - w - 4))}px`;
      const t = `${Math.round(Math.max(8, Math.min(rr.top - 5, innerHeight - h - 8)))}px`;
      if (sub.style.left !== l) sub.style.left = l;
      if (sub.style.top !== t) sub.style.top = t;
      return right;
    };
    const right = place();
    if (menu.parentElement && menu.parentElement !== document.body) {
      const mo = new MutationObserver(() => place());
      mo.observe(menu.parentElement, { attributes: true, attributeFilter: ['style'] });
      off.signal.addEventListener('abort', () => mo.disconnect());
    }
    addEventListener('resize', () => place(), { signal: AbortSignal.any([off.signal, signal]) });
    D.popIn(sub, 'sub', right ? -1 : 1);
    if (kb) rareHi(0);
  }
  function chevRareItems() {
    if (rareSub && !(rareSub.menu.isConnected && !rareSub.menu.hasAttribute('data-closed') && rareSub.more.isConnected)) rareClose();
    if (!D.qsAll('[role="menu"]').length) return; // WF1 09.12 (Г3, 3.3): меню нет — без поиска по документу, как chevMenuItems
    for (const menu of document.querySelectorAll('[role="menu"]')) {
      if (menu.closest('.eo-ctx, .eo-rare-sub')) continue;
      const by = menu.getAttribute('aria-labelledby');
      const trig = by && document.getElementById(by);
      const up = trig?.matches(D.SEL.menuItemSub) ? trig.closest(D.SEL.nativeMenu) : null;
      if (up?.querySelector('[data-eo-rare]')) { if (nativeMore(up) === trig) rareInto(menu, up); continue; } // подменю родного «Еще ›»
      // «⋯» шапки и «⋯» (правая кнопка — та же «⋯») строки чата слева — одно меню чата: редкие пункты в «Ещё ›» у обоих.
      if (!D.menu.inject.isChev(trig) && !(trig?.matches(D.SEL.menuTrigger) && sessionRow(trig))) continue;
      const fresh = [...menu.querySelectorAll('[role="menuitem"]:not([data-eo-rare], [data-eo-chev-item], [data-eo-ext-item], [data-eo-rare-more])')].filter((x) => RARE_RE.test(rareText(x)));
      if (!fresh.length && menu.querySelector('[data-eo-rare-more]')) continue;
      fresh.forEach((x) => x.setAttribute('data-eo-rare', ''));
      const rare = [...menu.querySelectorAll('[role="menuitem"][data-eo-rare]')];
      if (!rare.length) continue;
      let more = menu.querySelector('[data-eo-rare-more]');
      if (nativeMore(menu)) { // есть родное «Еще ›» — наше не ставим (редкие — в его подменю, rareInto)
        if (more) { if (rareSub?.more === more) rareClose(); more.remove(); }
        more = null;
      } else if (!more) {
        const natives = [...menu.querySelectorAll('[role="menuitem"]')].filter((x) => !x.matches('[data-eo-chev-item], [data-eo-ext-item], [data-eo-rare]'));
        const tpl = natives.find((x) => x.hasAttribute('aria-haspopup')) || natives[0];
        if (!tpl) continue;
        more = tpl.cloneNode(true);
        for (const a of ['id', 'data-highlighted', 'aria-disabled', 'data-disabled', 'aria-describedby', 'aria-keyshortcuts', 'data-cds-shortcut', 'aria-controls', 'data-state', 'aria-checked', 'data-popup-open', 'data-open']) more.removeAttribute(a);
        more.setAttribute('aria-haspopup', 'menu');
        more.setAttribute('aria-expanded', 'false');
        more.setAttribute('data-eo-rare-more', '');
        more.tabIndex = -1;
        more.querySelectorAll('kbd, [data-cds-shortcut-cap]').forEach((k) => k.remove());
        const texts = rareLabel(more);
        const ru = D.ru();
        if (texts.length) { texts[0].nodeValue = ru ? 'Ещё' : 'More'; texts.slice(1).forEach((t) => (t.nodeValue = '')); } else more.append(ru ? 'Ещё' : 'More');
        // Значок слева (до подписи) — «⋯» нашего набора; стрелка подменю справа — родная.
        const lead = texts[0] && [...more.querySelectorAll('svg, [data-cds="Icon"]')].find((ic) => !ic.parentElement.closest('svg, [data-cds="Icon"]') && (ic.compareDocumentPosition(texts[0]) & Node.DOCUMENT_POSITION_FOLLOWING));
        if (lead) { const sz = Math.round(lead.getBoundingClientRect().width || 16) || 16; const svg = D.hv.hvIcon('more', sz); svg.classList.add('eo-ext-ico'); lead.replaceWith(svg); }
        const lit = () => {
          menu.querySelectorAll('[data-highlighted]').forEach((x) => x !== more && x.removeAttribute('data-highlighted'));
          more.setAttribute('data-highlighted', '');
        };
        more.addEventListener('pointerenter', () => { more.focus({ preventScroll: true }); lit(); rareOpen(menu, more, false); });
        more.addEventListener('focus', lit);
        more.addEventListener('blur', () => { if (rareSub?.more !== more) more.removeAttribute('data-highlighted'); });
        more.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); rareOpen(menu, more, !e.detail); });
        for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) more.addEventListener(t, (e) => e.stopPropagation());
      }
      // Место «Ещё ›» — под «Move to section» (в шапке и у строки слева редкие пункты стоят по-разному — «Ещё» на одном месте).
      const at = [...menu.querySelectorAll(D.SEL.menuItem)].find((x) => !x.hasAttribute('data-eo-rare') && /^(Move to section|Переместить в раздел)/i.test(rareText(x))) || rare.at(-1);
      if (more && more.previousElementSibling !== at) at.after(more);
      // Полоса, у которой после пряток не осталось строк (группа из одних редких), — тоже прячем.
      for (const sep of menu.querySelectorAll('[role="separator"]')) {
        if (sep.hasAttribute('data-eo-chev-item') || sep.hasAttribute('data-eo-ext-item')) continue;
        let p = sep.previousElementSibling, back = 0, n = sep.nextElementSibling, fwd = 0;
        while (p?.hasAttribute('data-eo-rare')) { p = p.previousElementSibling; back++; }
        while (n?.hasAttribute('data-eo-rare')) { n = n.nextElementSibling; fwd++; }
        const extra = (back && (!p || p.matches('[role="separator"]'))) || (fwd && !n);
        if (extra !== sep.hasAttribute('data-eo-rare')) sep.toggleAttribute('data-eo-rare', extra);
      }
    }
  }
  // Пока открыто подменю: наведение на другую строку меню (и на «Оформление чата ›») закрывает его.
  addEventListener('pointerover', (e) => {
    const s = rareSub;
    if (!s || s.sub.contains(e.target) || s.more.contains(e.target)) return;
    if (e.target.closest?.('[role^="menuitem"], .eo-ctx-item')) rareClose();
  }, { capture: true, signal });
  // Нажатие в подменю — не «мимо» меню claude.ai (pointerdown глушит раздел 16 у .eo-ctx-joined), фокус не уходит из меню.
  addEventListener('mousedown', (e) => { if (e.target.closest?.('.eo-rare-sub')) e.preventDefault(); }, { capture: true, signal });
  addEventListener('keydown', (e) => {
    const menu = document.activeElement?.closest?.('[role="menu"]');
    const more = menu?.querySelector('[data-eo-rare-more]');
    if (!more || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const k = e.key;
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    const s = rareSub?.more === more ? rareSub : null;
    if (s && /^(ArrowDown|ArrowUp|Home|End)$/.test(k)) {
      stop();
      const L = s.items.length;
      rareHi(k === 'Home' ? 0 : k === 'End' ? L - 1 : k === 'ArrowDown' ? (s.hi + 1) % L : (s.hi < 0 ? L - 1 : (s.hi + L - 1) % L));
      return;
    }
    if (s && k === 'ArrowLeft') { stop(); rareClose(); more.focus({ preventScroll: true }); return; }
    if (s && (k === 'Enter' || k === ' ') && s.hi >= 0) { stop(); rarePick(s.hi); return; }
    if (document.activeElement === more && (k === 'ArrowRight' || k === 'Enter' || k === ' ')) { stop(); rareOpen(menu, more, true); return; }
    /* ↑↓ Home End по видимым строкам меню (мимо спрятанных редких) и с переходом на «Оформление чата ›» над ним — общий
       движок kit/menu-inject.js (r7-chev): клавишу он не глушит, и claude.ai красит подсветку синим, как у своих ходов
       (здесь клавиша глушилась — подсветка была серой, как от мыши). */
  }, { capture: true, signal });
  signal.addEventListener('abort', () => {
    rareClose();
    document.querySelectorAll('[data-eo-rare-more], [data-eo-rare-copy]').forEach((x) => x.remove());
    document.querySelectorAll('[data-eo-rare]').forEach((x) => x.removeAttribute('data-eo-rare'));
  });
  D.newtab = {
    NEWTAB_SVG, rowMenuItem, chevMenuItems, get rareSub() { return rareSub; }, rareClose, chevRareItems,
  };
})();
