// feat/header-2.js — кнопки шапки, свой × вкладки, папка проекта и заголовок чата.
// Пила (tools/pila) из content.js: «43. Папка проекта у названия чата». Часть 2 из 4: порядок действий при загрузке (п. 2.3).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/11-header.css, css/15-header.css, css/19-header.css, css/28-header.css, css/40-header.css,
//   css/60-header.css.
// Опоры: D.SEL, D.html, D.onStart, D.sidePane, D.signal, D.step, D.t,
//   feat/header.js (D.header.titleButtons, D.header.folderNow, D.header.folderName +11),
//   kit/menu.js (D.menu.subRow, D.menu.open, D.menu.shut), core/store-2.js (D.store.LOOK_SHARED, D.store.lookSet),
//   core/loop.js (D.loop.schedule), feat/dock.js (D.dock.layout), feat/html.js (D.hv.hvIcon),
//   feat/fonts.js (D.fonts.panelLookItems), feat/context.js (D.context.sessionId), kit/menu-inject.js (D.menu.inject),
//   feat/annot.js (D.annot.press).
// Зовут: feat/header-3.js ×2, feat/header.js ×1, core/loop-2.js ×1.
// Отдаёт D.header: folderChip, folderMenu, chevLookMenu, dockBarHit.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - плашка папки (folderChip): с правой панелью имя чата встаёт в строку кнопок на место плашки тем же видом,
//     отдельной высокой строки названия нет; папки нет или ответа о ней ещё нет — имя сразу в ряду, высота
//     шапки от сети не зависит.
//   - папку чата из терминала (Remote Control, папка без git) плашка спрашивает сама из событий сессии: React не даёт ни
//     cwd, ни repo (жалоба 10.12); пустой ответ — повтор по CHIP_RETRY, второй запрос не шлём (folderAsks).
//   - меню шапки (folderMenu: «Шрифт», «Размер», «Папка ›», «Заголовок чата ›» —)
//     открывается тремя путями: под меню claude.ai у ⌄ названия и «Новой вкладки» (chevLookMenu), с пустого
//     места строки кнопок правой панели (dockBarHit) и с плашки папки — родная «•••» лежит на ней прозрачной
//     (r25-poloska; «•••» у палитры убрана снова, как в 0.8.477).
// Камни:
//   - нажатие в нашей части меню не должно доходить до claude.ai: его меню закрывается по нажатию «мимо» (слушает
//     документ) — pointerdown, mousedown, touchstart гасим у себя.
//   - data-open меню claude.ai ставит после вставки (атрибут наблюдатель не видит) — переспрашиваем.
//   - фокус «•••»: claude.ai отдаёт его раньше, чем снимает aria-expanded, — память ftVia/ftSeen, иначе Tab уводил бы
//     с «•••» на плашку.
// Проверка: юниты imya-v-ryad, papka-bez-remote; tools/test/zones/shapka/.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, sidePane, signal } = D;
  addEventListener('storage', (e) => { if (D.store.LOOK_SHARED.includes(e.key)) D.loop.schedule(); }, { signal }); // выбор в другой вкладке
  signal.addEventListener('abort', () => {
    html.removeAttribute('data-eo-title-off');
    // ревью Claude: поле переименования в ряду — метка и место плашки на h2 (folderChip) уходят вместе с копией
    for (const h of document.querySelectorAll('[data-eo-renaming]')) { h.removeAttribute('data-eo-renaming'); for (const v of FOLD_VARS) h.style.removeProperty(v); }
  });
  /* Сессии, чью папку плашка спрашивала у событий: sid → { n — сколько раз, at — когда (Date.now), miss — ответ пришёл
     пустым }.: раньше — один запрос на сессию за жизнь копии. Чат AstraChat (Remote Control, у git нет
     remote) человек открыл раньше первого вызова Bash — в событиях ещё не было cwd, ответ пустой, и папку больше не
     спрашивали: имя навсегда в ряду вместо заголовка и плашки папки. Теперь пустой ответ — повтор через CHIP_RETRY.
     Ревью: повторов не больше CHIP_RETRY.length (≈ час); с CHIP_LITE-го — лёгкий запрос (первая страница событий, без
     листания и без запроса сессии); не повторяем, когда папка на вид не влияет (скрыты и папка, и название; полный
     просмотр). */
  const chipAsked = new Map();
  const CHIP_RETRY = [15e3, 60e3, 300e3, 600e3, 1200e3, 1800e3]; // пауза перед n-м повтором; всего 6, последний ≈ через 66 мин
  const CHIP_LITE = 3; // повторы 3–6 — лёгкие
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
       прячет и не сдвигает); ввод кончился — пересчёт по тому, что известно теперь.
     a.miss: первый ответ о папке был пустым — папка нашлась позже повтором, это новое знание, а не задержка сети:
       вид по настройке (заголовок и плашка папки, как у чата с известной папкой), а не «поздний». */
  const chipMem = { row: null, edit: null };
  // Отдаёт { ttl, name, pos, off, show }: ttl — имя чата в плашке ('' — папка или ничего), pos — место плашки ('top' —
  // в ряду), off — прятать название, show — плашка есть. a — поля chipTitle и h2, sid, editing.
  function chipPlan(a, mem) {
    if (!a.editing) mem.edit = null;
    else if (mem.edit?.h2 === a.h2) return mem.edit;
    // ушли из чата или сменили настройку папки/названия — память снята насовсем: возврат прежней настройки даёт вид по
    // настройке, а не «поздний» (ревью Astra R-cl-opus-v-ryad3, блокер)
    if (mem.row && (mem.row.sid !== a.sid || mem.row.pos !== a.pos || mem.row.tOff !== a.tOff)) mem.row = null;
    const late = !!a.name && !!a.sid && a.dock && !a.full && a.pos !== 'off' && !!mem.row && !a.miss;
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
    const pos0 = D.header.folderSpot(); // 'top' — в строке кнопок (feat/header.js, раздел 11), 'bottom' / 'over' — под / над названием
    const tOff = D.header.titleOff();
    const ask = sid ? chipAsked.get(sid) : null;
    // повтор (n — повторов уже было): пустой ответ, пауза вышла, лимит не исчерпан, папка на вид влияет
    const again = !!ask?.miss && ask.n <= CHIP_RETRY.length && Date.now() - ask.at >= CHIP_RETRY[ask.n - 1] &&
      !(pos0 === 'off' && tOff) && !html.classList.contains('eo-full');
    if (sid && !name && (!ask || again)) {
      const a = { n: (ask?.n || 0) + 1, at: Date.now(), miss: !!ask?.miss };
      chipAsked.set(sid, a);
      D.header.folderFetch(sid, { lite: a.n > CHIP_LITE }).then(() => { // папка или репозиторий — в кеше
        if (signal.aborted) return;
        // пусто — повтор по CHIP_RETRY, отсчёт от at (одновременный второй запрос folderFetch не шлёт — folderAsks)
        if (!D.header.folderName(D.header.folderStore()[sid])) a.miss = true;
        D.loop.schedule();
      });
    }
    /* Ревью Claude, п. 4: идёт переименование — вместо текста поле ([data-eo-title-text] нет, feat/dock.js titleTextEl).
       Состояние шапки на это время замерло (chipPlan, edit); плашка в ряду, название спрятано — поле встаёт на место плашки
       (css/40-header.css, h2[data-eo-renaming]), высота шапки не прыгает. Ввод кончился — пересчёт (текст названия вернулся). */
    const tText = h2?.querySelector('[data-eo-title-text]')?.textContent.trim() || '';
    const editing = !!h2 && !tText && !!h2.querySelector(SEL.titleEdit);
    if (tText) chipLast = { h2, title: tText };
    const dock = html.classList.contains('eo-dock');
    const p = h2 ? chipPlan({ h2, sid, editing, name, pos: pos0, tOff, dock, full: html.classList.contains('eo-full'), miss: !!ask?.miss,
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
    /* Шаг 8в: оболочка — движок D.menu.open (посадка, фокус, стрелки, Esc, щелчок мимо, уборка), строки — те же.
       Правая кнопка по шапке — у точки, якорь — строка названия (прокрутка ленты меню не закрывает); под меню claude.ai —
       place 'under-native' (у «Новой вкладки») и 'in-native' (у ⌄ — первой строкой внутри, как было с eoTop): движок
       сам ставит наш блок к родному каждый кадр, пока оно открыто, фокус оставляет у него. */
    const { el: m } = D.menu.open({
      id: 'folder', cls: 'eo-folder-ctx eo-ctx-vetka', label: D.t('Шапка чата', 'Chat header'), items: [],
      ...(native ? { anchor: native, place: top ? 'in-native' : 'under-native' } : { at: { x, y }, anchor: document.querySelector(SEL.title) }),
      build: (m) => {
        if (!native) { look(m); return; }
        const d = document.createElement('div');
        d.className = 'eo-ctx-sep eo-look-sep';
        m.append(d);
        D.menu.subRow(m, { id: 'look', icon: ic('palette'), label: D.t('Оформление чата', 'Chat look'), tip: D.t('Папка, название, шрифт', 'Folder, name, font'), sub: [], build: (sub) => { sub.eoReseat = () => m.eoReseat?.(); look(sub); } })
          .sub.classList.add('eo-look-sub'); // «Оформление чата»: свои строки и подменю внутри (стрелки, css)
      },
    });
    if (!m) return;
    // в правой панели меню встаёт под шапкой — название и папка на виду, видно, что меняется (shrifty-3).
    // После смены шрифта или размера шапка меняет высоту — меню переставляет m.eoReseat. Под меню claude.ai ставит движок.
    m.eoReseat = () => {
      if (native) return true;
      const t = html.classList.contains('eo-dock') && m.querySelector('.eo-pf-row') && m.eoAnchor?.isConnected ? m.eoAnchor.getBoundingClientRect() : null;
      if (!t) return false;
      const h = m.getBoundingClientRect().height;
      m.style.top = `${Math.max(8, Math.min(t.bottom + 6, innerHeight - h - 8))}px`;
      m.eoPlaceSub?.();
      return true;
    };
    m.eoReseat();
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
     0.8.515 вернул «•••» левее палитры, сославшись на — но там меню «…» строки чата в левой панели, не
     шапки; живая проверка 15.12 (кадр 51) и оркестратор: «•••» рядом с палитрой убрать. Снова как в 0.8.477:
     плашка видна (папка или имя чата в ряду) — родная «•••» прозрачная, без нажатий и без Tab лежит ровно на плашке
     (data-eo-fold-trig, --eo-ft-*, CSS 40); меню claude.ai открывается от неё и встаёт под плашкой, наши пункты в нём
     («Оформление чата ›», kit/menu-inject.js) — как были. Плашки нет (скрыты и папка, и имя) — «•••» видна на своём месте.
     Плашка — кнопка меню: левый щелчок, Enter и Space жмут «•••» (D.annot.press — нажатие целиком), щелчок по открытому —
     закрыть. Esc закрывает меню, claude.ai отдаёт фокус «•••» — переводим на плашку (ftVia). */
  D.SEL.add('shapka', { titleMore: '[data-title-caret]', titleEdit: 'input, textarea' }); // «•••» у названия чата; поле переименования
  /* Ревью Astra R-cl-opus-v-ryad2, важно 1: ftVia ставило любое нажатие на плашке (правая кнопка — меню настроек,
     feat/header-3.js; отпустили мимо), и Tab до «•••» потом уводил фокус назад на плашку. Теперь ftVia — только когда
     плашка жмёт «•••», чтобы открыть меню; снимается, если меню так и не открылось за FT_WAIT мс, при нажатии мимо
     плашки и меню (щелчок мимо закрыл меню — фокус «•••» claude.ai не отдаёт) и в trigOff. ftSeen — меню после этого нажатия было открыто. */
  const FT_WAIT = 1000;
  let ftCaret = null, ftChip = null, ftOpen = false, ftVia = false, ftSeen = false, ftT = 0;
  function ftArm() { ftVia = true; ftSeen = false; ftT = performance.now(); }
  const FT_VARS = ['--eo-ft-x', '--eo-ft-y', '--eo-ft-w', '--eo-ft-h'];
  function trigOff() {
    if (ftCaret) {
      ftCaret.removeAttribute('data-eo-fold-trig');
      for (const v of FT_VARS) ftCaret.style.removeProperty(v);
      if (ftCaret.dataset.eoFtTab != null) {
        if (ftCaret.dataset.eoFtTab) ftCaret.setAttribute('tabindex', ftCaret.dataset.eoFtTab); else ftCaret.removeAttribute('tabindex');
        delete ftCaret.dataset.eoFtTab;
      }
    }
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
      caret.dataset.eoFtTab = caret.getAttribute('tabindex') ?? '';
      caret.setAttribute('tabindex', '-1');
      caret.setAttribute('data-eo-fold-trig', '');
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
    // «•••» — ровно на плашке: меню claude.ai встаёт под ней (сдвиг — от прошлого места, fixed внутри шапки)
    const st = caret.style, kr = chip.getBoundingClientRect();
    let x0 = parseFloat(st.getPropertyValue('--eo-ft-x')), y0 = parseFloat(st.getPropertyValue('--eo-ft-y'));
    if (Number.isNaN(x0) || Number.isNaN(y0)) { x0 = y0 = 0; st.setProperty('--eo-ft-x', '0px'); st.setProperty('--eo-ft-y', '0px'); }
    if (parseFloat(st.getPropertyValue('--eo-ft-w')) !== kr.width) st.setProperty('--eo-ft-w', kr.width + 'px');
    if (parseFloat(st.getPropertyValue('--eo-ft-h')) !== kr.height) st.setProperty('--eo-ft-h', kr.height + 'px');
    const cr = caret.getBoundingClientRect();
    if (Math.abs(kr.left - cr.left) > 0.5 || Math.abs(kr.top - cr.top) > 0.5) {
      st.setProperty('--eo-ft-x', (x0 + kr.left - cr.left) + 'px');
      st.setProperty('--eo-ft-y', (y0 + kr.top - cr.top) + 'px');
    }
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
