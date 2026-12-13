// feat/header-2.js — кнопки шапки, свой × вкладки, папка проекта и заголовок чата.
// Пила (tools/pila) из content.js: «43. Папка проекта у названия чата». Часть 2 из 4: порядок действий при загрузке (п. 2.3).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/11-header.css, css/15-header.css, css/19-header.css, css/28-header.css, css/40-header.css,
//   css/60-header.css.
// Опоры: D.SEL, D.html, D.menu, D.onStart, D.popIn, D.sidePane, D.signal, D.step, D.t,
//   feat/header.js (D.header.titleOff, D.header.folderNow, D.header.folderName +9),
//   core/store-2.js (D.store.LOOK_SHARED, D.store.lookSet), core/loop.js (D.loop.schedule),
//   feat/html.js (D.hv.hvIcon), feat/fonts.js (D.fonts.panelLookItems), feat/context.js (D.context.sessionId),
//   feat/annot.js (D.annot.press).
// Зовут: feat/header-3.js ×2, feat/header.js ×1, core/loop-2.js ×1.
// Отдаёт D.header: folderChip, folderMenu, chevLookMenu, dockBarHit.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, sidePane, signal } = D;
  addEventListener('storage', (e) => { if (D.store.LOOK_SHARED.includes(e.key)) D.loop.schedule(); }, { signal }); // выбор в другой вкладке
  signal.addEventListener('abort', () => {
    html.removeAttribute('data-eo-title-off');
    // ревью Claude: поле переименования в ряду — метка и место плашки на h2 (folderChip) уходят вместе с копией
    for (const h of document.querySelectorAll('[data-eo-renaming]')) { h.removeAttribute('data-eo-renaming'); for (const v of FOLD_VARS) h.style.removeProperty(v); }
  });
  const chipAsked = new Set(); // сессии, чью папку плашка уже спросила у событий: один запрос на сессию за жизнь копии
  /* с правой панелью имя чата встаёт в строку кнопок на место плашки тем же видом (без значка папки),
     отдельной высокой строки названия нет. Ревью Astra (R-cl-opus-v-ryad): папка скрыта («Скрыто») — имя в ряду, если
     название не скрыто, известна папка или нет; скрыто и то и другое — ничего, что бы ни ответил сервер. Папка видна, но
     её нет или ответа о ней ещё нет — имя сразу в ряду (высота шапки от сети не зависит), нашлась — на этом месте плашка
     папки. Папки у чата нет — имя в ряду, даже если название скрыто настройкой. Скрыты и папка, и название — пусто, «•••» и значки.
     Полный просмотр (eo-full): название и так спрятано, папка — значком в столбике; имени там нет (п. 3: пустая кнопка).
     Astra — «Astra». Отдаёт имя или '' (плашка — папка или ничего). */
  function chipTitle({ name, pos, tOff, dock, full, title }) {
    if (!dock || full || !title) return '';
    if (pos === 'off') return tOff ? '' : title;
    return name ? '' : title;
  }
  let chipLast = { h2: null, title: '' }; // последнее имя чата в шапке — на время переименования (поля вместо текста)
  const FOLD_VARS = ['--eo-fold-x', '--eo-fold-y', '--eo-fold-w'];
  /* Память плашки на жизнь копии (ревью Astra R-cl-opus-v-ryad2 и ревью Claude, круг 2):
     row — чат (sid), у которого имя стояло в ряду, пока папку не знали, и настройки в тот миг. Папка пришла позже
       (ответ сети) — плашка папки встаёт в ряд на место имени, название остаётся спрятанным: шапка не растёт на строку
       (П-шапка-13). Сменили настройку папки или названия — память не действует, дальше по настройке.
     edit — состояние шапки на начало переименования: пока идёт ввод, оно не меняется (поздний ответ о папке поле не
       прячет и не сдвигает); ввод кончился — пересчёт по тому, что известно теперь. */
  const chipMem = { row: null, edit: null };
  // Отдаёт { ttl, name, pos, off, show }: ttl — имя чата в плашке ('' — папка или ничего), pos — место плашки ('top' —
  // в ряду), off — прятать название, show — плашка есть. a — поля chipTitle и h2, sid, editing.
  function chipPlan(a, mem) {
    if (!a.editing) mem.edit = null;
    else if (mem.edit?.h2 === a.h2) return mem.edit;
    // ушли из чата или сменили настройку папки/названия — память снята насовсем: возврат прежней настройки даёт вид по
    // настройке, а не «поздний» (ревью Astra R-cl-opus-v-ryad3, блокер)
    if (mem.row && (mem.row.sid !== a.sid || mem.row.pos !== a.pos || mem.row.tOff !== a.tOff)) mem.row = null;
    const late = !!a.name && !!a.sid && a.dock && !a.full && a.pos !== 'off' && !!mem.row;
    const ttl = late ? '' : chipTitle(a);
    if (ttl && !a.name && a.sid) mem.row = { sid: a.sid, pos: a.pos, tOff: a.tOff };
    const pos = ttl || late ? 'top' : a.pos;
    const p = { h2: a.h2, ttl, name: a.name, pos, off: a.tOff || !!ttl || late, show: !!ttl || (!!a.name && pos !== 'off') };
    if (a.editing) mem.edit = p;
    return p;
  }
  /* Ревью Astra R-cl-opus-v-ryad2, блокер 1 (П-шапка-13: отдельной строки «ни на миг»): раскладка шапки в кадре (layout,
     titleButtons, core/loop.js STEPS) идёт раньше folderChip — новая плашка в ряду или только что спрятанное название кадр-два
     стояли отдельной строкой, пока следующий проход не ставил плашку в ряд. Плашка появилась, сменила место или название
     спряталось — повторяем их сразу, до отрисовки: titleButtons ставит плашку в ряд (data-eo-fold-row), layout меряет
     шапку уже без неё, второй titleButtons — место по новой высоте шапки. */
  function chipRelayout() {
    D.header.titleButtons();
    D.dock.layout();
    D.header.titleButtons();
  }
  function folderChip() {
    const h2 = document.querySelector(SEL.title)?.querySelector('h2');
    const f = h2 ? D.header.folderNow() : null;
    const name = D.header.folderName(f);
    /* Жалоба 10.12 10:11 («папка… раньше выводилась, а сейчас не выводится»): у чата из терминала (Remote Control) в папке
       без git React не даёт ни cwd, ни repo, и плашка ждала кеша папок — его заполняли только ссылки на файлы
       (D.header.folderFetch по клику). Теперь папку из событий сессии спрашивает и сама плашка; нашлась — следующий кадр. */
    const sid = h2 ? D.header.sidNow() : '';
    if (sid && !name && !chipAsked.has(sid)) {
      chipAsked.add(sid);
      D.header.folderFetch(sid).then(() => { if (!signal.aborted) D.loop.schedule(); }); // папка или репозиторий — в кеше
    }
    const pos0 = D.header.folderSpot(); // 'top' — в строке кнопок (feat/header.js, раздел 11), 'bottom' / 'over' — под / над названием
    const tOff = D.header.titleOff();
    /* Ревью Claude, п. 4: идёт переименование — вместо текста поле ([data-eo-title-text] нет, feat/dock.js titleTextEl).
       Состояние шапки на это время замерло (chipPlan, edit); плашка в ряду, название спрятано — поле встаёт на место плашки
       (css/40-header.css, h2[data-eo-renaming]), высота шапки не прыгает. Ввод кончился — пересчёт (текст названия вернулся). */
    const tText = h2?.querySelector('[data-eo-title-text]')?.textContent.trim() || '';
    const editing = !!h2 && !tText && !!h2.querySelector(SEL.titleEdit);
    if (tText) chipLast = { h2, title: tText };
    const dock = html.classList.contains('eo-dock');
    const p = h2 ? chipPlan({ h2, sid, editing, name, pos: pos0, tOff, dock, full: html.classList.contains('eo-full'),
      title: tText || (editing && chipLast.h2 === h2 ? chipLast.title : '') }, chipMem) : { ttl: '', name, pos: pos0, off: tOff, show: false };
    const { ttl, pos, show } = p;
    const ren = editing && show && pos === 'top' && p.off;
    if (h2 && h2.hasAttribute('data-eo-renaming') !== ren) h2.toggleAttribute('data-eo-renaming', ren);
    if (h2 && !ren) for (const v of FOLD_VARS) if (h2.style.getPropertyValue(v)) h2.style.removeProperty(v);
    let moved = html.hasAttribute('data-eo-title-off') !== p.off;
    if (moved) html.toggleAttribute('data-eo-title-off', p.off);
    for (const o of document.querySelectorAll('.eo-folder')) if (!show || o.parentElement !== h2) o.remove();
    if (!h2) return;
    if (!show) { if (h2.hasAttribute('data-eo-folder')) h2.removeAttribute('data-eo-folder'); return; }
    let chip = h2.querySelector(':scope > .eo-folder');
    if (!chip) {
      chip = document.createElement('span');
      chip.className = 'eo-folder';
      const label = document.createElement('span');
      label.className = 'eo-folder-name';
      label.translate = false; // имя папки — данные (kit/text.js)
      chip.append(D.hv.hvIcon('folder', 13), label);
      h2.append(chip);
      moved = true;
    }
    const label = chip.querySelector('.eo-folder-name');
    const text = ttl || p.name;
    if (label.textContent !== text) label.textContent = text;
    if (chip.hasAttribute('data-eo-chip-title') !== !!ttl) chip.toggleAttribute('data-eo-chip-title', !!ttl);
    // подсказка как у родных (kit/toast.js) — путь папки в одну строку, длинный — с обрезкой середины; у имени чата — оно целиком
    const path = p.name ? String(f?.cwd || f?.repo || '') : '';
    // r20-papka2: конец пути — не короче имени папки: в строке кнопок оно может быть обрезано «…», в подсказке — целиком
    const tail = Math.max(18, p.name.length + 1);
    const tip = ttl || (path.length > tail + 12 ? `${path.slice(0, 11)}…${path.slice(-tail)}` : path); // 30 знаков — в ширину подсказки (240 px)
    if (chip.dataset.eoTip !== tip) chip.dataset.eoTip = tip;
    // место плашки в ряду (feat/header.js, раздел 11, на самой плашке) — полю переименования, оно встаёт туда же
    if (ren) for (const v of FOLD_VARS) { const x = chip.style.getPropertyValue(v); if (h2.style.getPropertyValue(v) !== x) h2.style.setProperty(v, x); }
    if (h2.getAttribute('data-eo-folder') !== pos) { h2.setAttribute('data-eo-folder', pos); moved = true; }
    if (moved && dock && pos === 'top') chipRelayout();
  }
  function setFolderPos(pos) {
    D.store.lookSet(D.header.FOLDER_POS_KEY, pos);
    folderChip();
    D.loop.schedule(); // шапка поменяла высоту — отступы правой панели пересчитать
  }
  // заголовок чата «Сверху» / «Снизу» — папка встаёт по другую сторону (скрытая папка при «Сверху» остаётся
  // скрытой, при «Снизу» показывается над ним); «Скрыто» — название прячется, папка на месте. r20-papka: «Снизу» — папка
  // над названием ('over'), «Сверху» после этого — папка в строке кнопок, как у нового человека.
  function setTitlePos(pos) {
    if (pos === 'off') return D.header.setTitleOff(true);
    const fp = D.header.folderSpot();
    if (pos === 'bottom' && fp !== 'over') D.store.lookSet(D.header.FOLDER_POS_KEY, 'over');
    else if (pos === 'top' && fp === 'over') D.store.lookSet(D.header.FOLDER_POS_KEY, 'top');
    D.header.setTitleOff(false); // он же перерисует плашку и пересчитает отступы
  }
  const ic = (name) => D.hv.hvIcon(name, 16); // значки — узлами hvIcon: в реестре D.icon их нет
  function folderMenu(f, x, y, native, top) {
    D.menu.shut();
    const m = document.createElement('div');
    m.className = 'eo-ctx eo-folder-ctx';
    m.setAttribute('role', 'menu');
    m.setAttribute('aria-label', D.t('Шапка чата', 'Chat header'));
    const cur = D.header.folderPos();
    // «Шрифт» и «Размер» правой панели (как в прототипе shrifty.html).: ниже —
    // «Папка ›» (Сверху / Снизу / Скрыто; строка есть и у чата без папки) и «Заголовок чата ›» (Сверху / Снизу / Скрыть,
    // как у папки). Строки с именем папки над списком нет.
    /* под меню
       claude.ai — за полосой одна строка «Оформление чата ›» (палитра), в её подменю — шрифт, размер, папка, заголовок.
       Правая кнопка по шапке (меню и так только об оформлении) — те же строки сразу, без лишнего шага. */
    // r12: порядок — «Папка проекта», «Название чата» (бывш. «Заголовок чата»), за чертой «Шрифт» и «Размер».
    const look = (t) => {
      // Строка папки — всегда: место папки общее для всех чатов, а без неё у чата без известной папки (облачный, без репо)
      // в меню не было и самой настройки. Папки у чата нет — подсказка так и говорит.
      D.menu.subRow(t, { id: 'folder', icon: ic('folder'), label: D.t('Папка проекта', 'Project folder'),
        tip: D.header.folderName(f) ? D.t('Где показать папку', 'Where to show the folder') : D.t('Где показать папку (у этого чата её нет)', 'Where to show the folder (this chat has none)'),
        // папки у чата нет — справа так и написано, а не «Сверху» при пустой шапке; место — в подменю
        value: () => (D.header.folderName(f) ? D.header.FOLDER_POS[D.header.folderPos()] : D.t('Нет папки', 'No folder')),
        sub: ['top', 'bottom', 'off'].map((pos) => ({ icon: ic(pos), label: D.header.FOLDER_POS[pos], check: () => D.header.folderPos() === pos, run: () => setFolderPos(pos) })) });
      D.menu.subRow(t, { id: 'title', icon: ic('heading'), label: D.t('Название чата', 'Chat name'), tip: D.t('Где показать название', 'Where to show the name'), value: () => D.header.TITLE_POS[D.header.titlePos()],
        sub: ['top', 'bottom', 'off'].map((pos) => ({ icon: ic(pos), label: D.header.FOLDER_POS[pos], check: () => D.header.titlePos() === pos, run: () => setTitlePos(pos) })) });
      const d = document.createElement('div');
      d.className = 'eo-ctx-sep';
      t.append(d);
      D.fonts.panelLookItems(t);
      if (t.lastElementChild === d) d.remove(); // шрифта нет (не в режиме панелей) — и черты нет
    };
    if (native) {
      const d = document.createElement('div');
      d.className = 'eo-ctx-sep eo-look-sep';
      m.append(d);
      D.menu.subRow(m, { id: 'look', icon: ic('palette'), label: D.t('Оформление чата', 'Chat look'), tip: D.t('Папка, название, шрифт', 'Folder, name, font'), sub: [], build: (sub) => { sub.eoReseat = () => m.eoReseat?.(); look(sub); } })
        .sub.classList.add('eo-look-sub'); // «Оформление чата»: свои строки и подменю внутри (стрелки, css)
    } else look(m);
    m.eoAnchor = document.querySelector(SEL.title);
    if (native) {
      m.eoNative = native;
      m.eoTop = !!top;
      m.classList.add('eo-ctx-joined');
      if (top) m.classList.add('eo-ctx-joined-top');
      native.setAttribute('data-eo-joined', top ? 'top' : '');
    }
    document.body.append(m);
    const r = m.getBoundingClientRect();
    m.style.left = `${Math.max(8, Math.min(x, innerWidth - r.width - 8))}px`;
    // в правой панели меню встаёт под шапкой — название и папка на виду, видно, что меняется (shrifty-3).
    // После смены шрифта или размера шапка меняет высоту — меню переставляет m.eoReseat.
    m.eoReseat = () => {
      if (m.eoNative) return D.menu.join(m);
      const t = html.classList.contains('eo-dock') && m.querySelector('.eo-pf-row') && m.eoAnchor?.isConnected ? m.eoAnchor.getBoundingClientRect() : null;
      if (!t) return false;
      const h = m.getBoundingClientRect().height;
      m.style.top = `${Math.max(8, Math.min(t.bottom + 6, innerHeight - h - 8))}px`;
      m.eoPlaceSub?.();
      return true;
    };
    if (!m.eoReseat()) m.style.top = `${Math.max(8, y + r.height > innerHeight - 8 ? y - r.height : y)}px`;
    D.popIn(m);
    // Под меню claude.ai фокус остаётся у него (его стрелки и Esc); наш блок — мышью или Tab.
    if (!native) (m.querySelector(':scope > [aria-checked="true"]') || m.querySelector(':scope > .eo-ctx-item'))?.focus({ preventScroll: true }); // как у движка: выбранный, иначе первый
    else { let n = 0; const follow = () => { if (m.isConnected && D.menu.join(m) && ++n < 20) requestAnimationFrame(follow); }; requestAnimationFrame(follow); }
  }
  /* открылось меню claude.ai — ⌄ у названия чата (меню сессии, data-eo-tb-chev) или «Новая вкладка»
     (Изменения / Файлы / Боковой чат / Фоновые задачи) — под ним вплотную встаёт меню шапки (folderMenu: Шрифт,
     Размер, Папка, Заголовок чата) той же ширины: одно меню, родные пункты сверху, наши снизу. Закрылось меню
     claude.ai — закрывается и наше; Esc закрывает оба; щелчок по нашей части меню claude.ai не закрывает.
     Правая кнопка по шапке — как раньше. */
  // В начале строки пункта — невидимый знак значка, поэтому без ^.
  const JOIN_TABS = /(Changes|Изменения|Files|Файлы|Side chat|Боковой чат|Background tasks|Фоновые задачи)/;
  let joinTries = 0;
  // Нажатие в нашей части не должно доходить до claude.ai: его меню закрывается по нажатию «мимо» (слушает документ).
  for (const t of ['pointerdown', 'mousedown', 'touchstart']) {
    addEventListener(t, (e) => { if (e.target.closest?.('.eo-ctx-joined, .eo-rare-sub')) e.stopPropagation(); }, { capture: true, signal });
  }
  function chevLookMenu() {
    const j = document.querySelector('.eo-ctx-joined');
    if (j && !(j.eoNative?.isConnected && j.eoNative.hasAttribute('data-open'))) {
      j.eoNative?.removeAttribute('data-eo-joined');
      j.eoNative?.style.removeProperty('min-width');
      j.eoNative?.style.removeProperty('padding-top');
      D.menu.shut();
    }
    const bar = document.querySelector(SEL.title);
    if (!bar || !D.context.sessionId()) return;
    for (const menu of document.querySelectorAll('[role="menu"]:not([data-closed])')) {
      if (menu.hasAttribute('data-eo-joined') || menu.closest('.eo-ctx')) continue;
      const by = menu.getAttribute('aria-labelledby');
      const trig = by && document.getElementById(by);
      const isChev = D.menu.inject.isChev(trig);
      const names = [...menu.querySelectorAll('[role^="menuitem"]:not([data-eo-ext-item])')].map((x) => x.textContent.trim());
      const isTabs = !isChev && names.length <= 6 && names.filter((t) => JOIN_TABS.test(t)).length >= 2;
      if (!isChev && !isTabs) continue;
      // data-open claude.ai ставит после вставки меню (атрибут наш наблюдатель не видит) — переспрашиваем.
      if (!menu.hasAttribute('data-open')) { if (joinTries++ < 15) setTimeout(chevLookMenu, 40); return; }
      joinTries = 0;
      const r = menu.getBoundingClientRect();
      folderMenu(D.header.folderNow(), r.left, r.bottom, menu, isChev);
      return;
    }
  }
  /* пустое место строки кнопок правой панели (⌄, «+», запись, «Темы», значки панели) — по высоте строки «+»,
     внутри правой панели, мимо кнопок, ссылок и вкладок — то же меню шапки. */
  function dockBarHit(e) {
    const pane = sidePane();
    const plus = pane?.querySelector('button[aria-label="Новая вкладка"], button[aria-label="New tab"]');
    const t = e.target;
    if (!plus || !pane.contains(t) || t.closest?.('button, a, [role="tab"], [draggable="true"]')) return false;
    const p = plus.getBoundingClientRect(), r = pane.getBoundingClientRect();
    return p.height > 0 && e.clientY >= p.top - 4 && e.clientY <= p.bottom + 4 && e.clientX >= r.left && e.clientX <= r.right;
  }
  /* r25-poloska: «•••» в полоске убрать — «пусть при нажатии на
     папку проект… будет открываться это подменю». До родная «•••» ([data-title-caret]) лежала прозрачной на плашке
     папки, меню вставало под плашкой.
     (главный чат 14.12: «…» человек пользуется): «•••» не прячется — стоит на своём месте левее палитры и при
     плашке папки, и при имени чата в ряду; меню claude.ai открывается от неё и встаёт под ней, наши пункты в нём
     («Оформление чата ›», kit/menu-inject.js) — как были. Плашка — дополнительная кнопка того же меню: левый щелчок, Enter
     и Space жмут «•••» (D.annot.press — нажатие целиком), щелчок по открытому — закрыть. Esc закрывает меню, claude.ai
     отдаёт фокус «•••»; открыли плашкой (ftVia) — фокус переводим на плашку, открыли «•••» — остаётся на ней. */
  D.SEL.add('shapka', { titleMore: '[data-title-caret]', titleEdit: 'input, textarea' }); // «•••» у названия чата; поле переименования
  /* Ревью Astra R-cl-opus-v-ryad2, важно 1: ftVia ставило любое нажатие на плашке (правая кнопка — меню настроек,
     feat/header-3.js; отпустили мимо), и Tab до «•••» потом уводил фокус назад на плашку. Теперь ftVia — только когда
     плашка жмёт «•••», чтобы открыть меню; снимается, если меню так и не открылось за FT_WAIT мс, при нажатии мимо
     плашки и меню (щелчок мимо закрыл меню — фокус «•••» claude.ai не отдаёт) и в trigOff. ftSeen — меню после этого нажатия было открыто. */
  const FT_WAIT = 1000;
  let ftCaret = null, ftChip = null, ftOpen = false, ftVia = false, ftSeen = false, ftT = 0;
  function ftArm() { ftVia = true; ftSeen = false; ftT = performance.now(); }
  function trigOff() {
    if (ftChip) for (const a of ['data-eo-fold-trig', 'tabindex', 'role', 'aria-haspopup', 'aria-expanded', 'aria-label']) ftChip.removeAttribute(a);
    ftCaret = ftChip = null;
    ftOpen = ftVia = ftSeen = false;
  }
  signal.addEventListener('abort', trigOff);
  function folderTrig() {
    const bar = document.querySelector(SEL.title);
    const caret = bar?.querySelector(SEL.titleMore) || null;
    const chip = bar?.querySelector('.eo-folder') || null; // одна на странице, в названии чата (folderChip)
    const on = !!(caret && chip?.getClientRects().length);
    if (!on || caret !== ftCaret || chip !== ftChip) trigOff();
    if (!on) return;
    if (!ftCaret) {
      ftCaret = caret; ftChip = chip;
      chip.setAttribute('data-eo-fold-trig', '');
      chip.setAttribute('tabindex', '0');
      chip.setAttribute('role', 'button');
      chip.setAttribute('aria-haspopup', 'menu');
    }
    const name = chip.querySelector('.eo-folder-name')?.textContent || '';
    if (chip.getAttribute('aria-label') !== name) chip.setAttribute('aria-label', name); // в столбике имя скрыто
    const open = caret.getAttribute('aria-expanded') === 'true';
    if (ftVia && open) ftSeen = true;
    // меню закрылось, а фокус «•••» claude.ai отдал раньше, чем снял aria-expanded (ftFocus его не застал), — плашке
    else if (ftVia && ftSeen && document.activeElement === caret) { ftVia = ftSeen = false; chip.focus({ preventScroll: true }); }
    else if (ftVia && !ftSeen && performance.now() - ftT > FT_WAIT) ftVia = false; // нажатие меню так и не открыло
    const ex = ftVia && open ? 'true' : 'false'; // открыли «•••» — плашка не горит
    if (chip.getAttribute('aria-expanded') !== ex) chip.setAttribute('aria-expanded', ex);
  }
  const ftHit = (e) => (ftChip && e.target.closest?.('.eo-folder[data-eo-fold-trig]') === ftChip ? ftChip : null);
  // Нажатие «мимо» закрывает меню claude.ai раньше щелчка — открыто ли оно было, помним с нажатия левой кнопкой.
  // Нажатие человека мимо плашки и мимо меню («•••», щелчок мимо закрыл меню) — память ftVia снята: фокус claude.ai
  // тогда «•••» не отдаёт, а Tab до неё потом уводил бы его на плашку. D.annot.press шлёт свои — не в счёт.
  function ftDown(e) {
    if (ftHit(e)) { if (e.button === 0) ftOpen = ftCaret?.getAttribute('aria-expanded') === 'true'; } else if (e.isTrusted && !e.target.closest?.(SEL.nativeMenu)) ftVia = ftSeen = false;
  }
  function ftClick(e) {
    if (e.button !== 0 || !ftHit(e)) return;
    e.preventDefault();
    e.stopPropagation();
    const was = ftOpen;
    ftOpen = false;
    if (!ftCaret?.isConnected) return;
    // было закрыто — открыть; было открыто и нажатие «мимо» его не закрыло — закрыть тем же нажатием «•••»
    if (!was) { ftArm(); D.annot.press(ftCaret); return; }
    // закрыли той же плашкой — память ftVia/ftSeen снята сразу, фокус на плашке: иначе Tab на «•••» потом уводил бы
    // фокус назад (ревью Astra R-cl-opus-v-ryad3, важно 1)
    ftVia = ftSeen = false;
    if (ftCaret.getAttribute('aria-expanded') === 'true') D.annot.press(ftCaret);
    setTimeout(() => { if (ftChip?.isConnected) ftChip.focus({ preventScroll: true }); }, 0);
  }
  function ftKey(e) {
    if ((e.key !== 'Enter' && e.key !== ' ') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!ftHit(e)) { if (e.isTrusted && ftCaret && e.target === ftCaret) ftVia = false; return; }
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat && ftCaret?.isConnected && ftCaret.getAttribute('aria-expanded') !== 'true') { ftArm(); D.annot.press(ftCaret); }
  }
  // Меню закрылось (Esc, выбор пункта) — claude.ai отдаёт фокус «•••»; открыли плашкой — фокус плашке.
  function ftFocus(e) {
    if (!ftCaret || e.target !== ftCaret || !ftVia) return;
    setTimeout(() => {
      if (document.activeElement === ftCaret && ftCaret.getAttribute('aria-expanded') !== 'true') { ftVia = ftSeen = false; ftChip?.focus({ preventScroll: true }); }
    }, 0);
  }
  addEventListener('pointerdown', ftDown, { capture: true, signal });
  addEventListener('click', ftClick, { capture: true, signal });
  addEventListener('keydown', ftKey, { capture: true, signal });
  addEventListener('focusin', ftFocus, { capture: true, signal });
  D.onStart(() => D.step('folderTrig', folderTrig, { after: 'fullView' }));
  Object.defineProperties(D.header, Object.getOwnPropertyDescriptors({
    folderChip, folderMenu, chevLookMenu, dockBarHit,
  }));
})();
