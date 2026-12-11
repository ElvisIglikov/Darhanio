/* Darhanio — расширение «Заметки». Устроено по образцу ext/calc.js (там — как
   сделать своё расширение).


   Отсюда: плавающее окно (X.float), открылось — курсор сразу в тексте последней заметки, пиши. Сохраняется само
   (через 300 мс после ввода, и при закрытии). Слева — список заметок (первая строка — имя, ниже — когда) с поиском,
   справа — текст. Пустая заметка не копится: ушли с неё — удалена.

   Хранилище: chrome.storage.local расширения, по ключу на заметку
   dnote:<id> = { id, text, at } (at — время правки, мс; вкладки не затирают друг друга), dnotes.cur — id открытой.
   Прежний localStorage claude.ai darhanio.notes переносим при первом запуске (по id, свежее at) и удаляем. Копию на диск
   (Загрузки/Darhanio/notes.md) пишет фон (background.js, «Заметки на диске»). Другая вкладка поменяла — список и текст
   подхватываем (chrome.storage.onChanged); текст, который сейчас набирают здесь, не трогаем.
   Клавиши (только окну, кроме Esc): ⌥N — новая заметка (⌘N Chrome не отдаёт странице); ⌘F — поиск; ↑↓ в поиске — по
   списку, Enter — открыть; ⌘C без выделения — копировать всю заметку; Esc в поиске с текстом — очистить, иначе Esc
   закрывает окно (сами, как калькулятор: общий обработчик content.js Esc в полях ввода не берёт). Удалить — кнопка корзины или меню, 5 секунд на «Отменить».
   Меню (правая кнопка и «…» в шапке окна): новая, копировать, удалить, размер шрифта, шрифт, список слева. */
(() => {
  const X = globalThis.DarhanioExt;
  if (!X) return;
  const ID = 'notes';
  const ru = X.ru();
  const LOC = ru ? 'ru-RU' : 'en-US';
  const T = ru
    ? { title: 'Заметки', menu: 'Настройки', add: 'Новая заметка', search: 'Поиск', del: 'Удалить заметку', deleted: 'Заметка удалена', copy: 'Копировать заметку',
      copied: 'Скопировано', empty: 'Пустая заметка', ph: 'Пишите — сохранится само', none: 'Ничего не нашлось', fs: 'Размер шрифта', font: 'Шрифт', list: 'Список слева',
      text: 'Текст заметки', notes: 'Заметки', now: 'сейчас', listBtn: 'Список заметок', close: 'Закрыть', copy1: 'Копировать',
      file: 'Файл заметок…', restore: 'Восстановить из файла…', fileAt: 'Файл заметок', restored: 'Восстановлено заметок', fail: 'Не вышло' }
    : { title: 'Notes', menu: 'Settings', add: 'New note', search: 'Search', del: 'Delete note', deleted: 'Note deleted', copy: 'Copy note',
      copied: 'Copied', empty: 'Empty note', ph: 'Type — it saves itself', none: 'Nothing found', fs: 'Font size', font: 'Font', list: 'List on the left',
      text: 'Note text', notes: 'Notes', now: 'now', listBtn: 'Notes list', close: 'Close', copy1: 'Copy',
      file: 'Notes file…', restore: 'Restore from file…', fileAt: 'Notes file', restored: 'Notes restored', fail: 'Failed' };

  // ── 1. Хранилище ──
  const KEY = 'darhanio.notes';
  const CUR_KEY = 'darhanio.notes.cur';
  const SET_KEY = 'darhanio.notes.set';
  const SIZES = [12, 13, 14, 15, 16, 18, 20];
  const DEF = { fs: 14, font: 'system', list: true, dockList: false };
  const readJson = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch { return d; } };
  const okNote = (n) => !!n && typeof n.id === 'string' && !!n.id && typeof n.text === 'string';
  const readNotes = () => { const v = readJson(KEY, []); return Array.isArray(v) ? v.filter(okNote).map((n) => ({ id: n.id, text: n.text, at: +n.at || 0 })) : []; };
  /* chrome.storage.local: notes — копия в памяти, ready — загрузка (build ждёт её). Пишем по заметке; после
     автообновления старая копия модуля chrome.storage теряет (бросает) — тихо мимо, как core/store.js extStore. */
  const NK = (id) => `dnote:${id}`;
  const cs = () => { try { return chrome.storage?.local || null; } catch { return null; } };
  let notes = [], lastCur = '';
  const failed = () => X.toast(ru ? 'Не сохранилось: хранилище расширения недоступно' : 'Not saved: extension storage unavailable', 3000);
  const putNote = (n) => { try { cs()?.set({ [NK(n.id)]: { id: n.id, text: n.text, at: n.at } }).catch(failed); } catch { failed(); } };
  const csDo = (f) => { try { const st = cs(); return st ? f(st).catch(() => null) : null; } catch { return null; } };
  const dropNote = (id) => csDo((st) => st.remove(NK(id)));
  const putCur = (id) => csDo((st) => st.set({ 'dnotes.cur': id }));
  async function load() {
    const st = cs();
    if (!st) { notes = readNotes(); lastCur = readJson(CUR_KEY, ''); return; } // без chrome.storage — как раньше
    const keys = (await (st.getKeys ? st.getKeys() : st.get(null).then(Object.keys))).filter((k) => k.startsWith('dnote:'));
    const got = await st.get([...keys, 'dnotes.cur']);
    const map = new Map();
    for (const k of keys) if (okNote(got[k])) map.set(got[k].id, { id: got[k].id, text: got[k].text, at: +got[k].at || 0 });
    lastCur = typeof got['dnotes.cur'] === 'string' ? got['dnotes.cur'] : '';
    // Перенос из localStorage claude.ai: по id, свежее at; ключ удаляем только после записи.
    const old = readNotes(), put = {};
    for (const n of old) { const h = map.get(n.id); if (!h || h.at < n.at) { map.set(n.id, n); put[NK(n.id)] = n; } }
    const oldCur = readJson(CUR_KEY, '');
    if (oldCur && !lastCur) { lastCur = oldCur; put['dnotes.cur'] = oldCur; }
    if (Object.keys(put).length) await st.set(put);
    localStorage.removeItem(KEY); // нет ключа — события storage нет
    localStorage.removeItem(CUR_KEY);
    notes = [...map.values()];
  }
  // Перемены, пришедшие во время load(), — в очередь и проиграть поверх снимка: иначе удаление из другой вкладки в эти
  // миллисекунды затёрлось бы снимком и заметка воскресла.
  let pend = [];
  const ready = load().catch(() => {}).then(() => { const p = pend; pend = null; for (const ch of p) onStore(ch, 'local'); });
  // Другая вкладка (и эта же — эхо своей записи): свежее at выигрывает, удалённая — удалена.
  const onStore = (ch, area) => {
    if (area !== 'local') return;
    if (pend) { pend.push(ch); return; }
    let hit = false;
    for (const [k, { newValue: v }] of Object.entries(ch)) {
      if (!k.startsWith('dnote:')) continue;
      const id = k.slice(6), i = notes.findIndex((n) => n.id === id);
      if (!okNote(v)) { if (i >= 0) { notes.splice(i, 1); hit = true; } continue; }
      if (i >= 0 && notes[i].at > (+v.at || 0)) continue;
      const n = { id: v.id, text: v.text, at: +v.at || 0 };
      if (i >= 0) notes[i] = n; else notes.push(n);
      hit = true;
    }
    if (hit) fromOtherTab();
  };
  const sub = (on) => { try { chrome.storage.onChanged[on ? 'addListener' : 'removeListener'](onStore); return true; } catch { return false; } };
  if (sub(true)) X.signal?.addEventListener('abort', () => sub(false));
  let set = { ...DEF, ...readJson(SET_KEY, {}) };
  if (!SIZES.includes(set.fs)) set.fs = DEF.fs;
  const putSet = (v) => { set = { ...set, ...v }; try { localStorage.setItem(SET_KEY, JSON.stringify(set)); } catch {} look(); };
  const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const sorted = () => [...notes].sort((a, b) => b.at - a.at);
  const nameOf = (n) => (n.text.split('\n').find((l) => l.trim()) || '').trim().slice(0, 80);
  const when = (at) => {
    const d = new Date(at), now = new Date();
    if (Date.now() - at < 60e3) return T.now;
    if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' });
    return d.toLocaleDateString(LOC, d.getFullYear() === now.getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
  };

  // ── 2. Окно ──
  let win = null, wac = null, root = null, list = null, q = null, ta = null, curId = '', saveT = 0, dirty = false;
  const el = (tag, cls, attrs = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  function look() {
    if (!root) return;
    const f = X.fonts().find((x) => x.id === set.font) || X.fonts()[0];
    if (set.font === 'source') X.fontLoad();
    root.style.setProperty('--notes-fs', `${set.fs}px`);
    root.style.setProperty('--notes-font', f.css);
    root.toggleAttribute('data-nolist', mode === 'dock' ? !set.dockList : !set.list);
    // В панели список виден ровно тогда, когда включён (узко — вместо текста, ext/notes.css), поэтому aria-pressed = dockList.
    burger?.setAttribute('aria-pressed', String(!!set.dockList));
    resLater();
  }
  /* Окно и панель над полем ввода. Одно
     содержимое (build): в окне список слева — как было; в панели — строка сверху: ☰ (список), имя заметки, +, …, ×.
     Заметки в одном месте: открыли окно — панель закрылась, и наоборот. Хранилище общее (localStorage claude.ai) —
     заметки одни во всех чатах и вкладках. */
  let dockApi = null, mode = 'win', nameEl = null, burger = null;
  /* WF1 09.12, п. 5.1 (уточнение): в узкой панели над полем (330 px и уже — тот же порог, что @container в
     ext/notes.css) включённый список стоит вместо текста. Раньше узость прятала список всегда — бургер и «Список
     заметок» в «…» меняли data-nolist, а на экране ничего не менялось. Выбрали заметку, Enter в поиске, «+» — список
     выключаем, на месте текст: иначе писать некуда. Широкая панель и окно — как были.
     Ширина — дробная (getBoundingClientRect), как её видит @container: clientWidth округляет, и на 330,0–330,5 px CSS
     сказал бы «широко» (список рядом), а здесь — «узко» (выбор заметки выключил бы видимый список). У .eo-notes нет
     полей и рамки — рамка элемента и есть ширина контейнера.
     dockList — общая настройка (darhanio.notes.set, все вкладки): выключили список здесь — он выключен и в широкой
     панели другой вкладки, бургер там честно не нажат. Так задумано: «список в панели» — одна настройка, не по ширине. */
  const NARROW = 330;
  const toText = () => { if (mode === 'dock' && set.dockList && root && root.getBoundingClientRect().width <= NARROW) putSet({ dockList: false }); };
  function build(host, sig, how) {
    mode = how;
    root = el('div', 'eo-notes');
    if (how === 'dock') root.dataset.dock = '';
    const side = el('div', 'eo-notes-side');
    const sb = el('div', 'eo-notes-q');
    sb.append(X.icon('search', 13));
    q = el('input', 'eo-notes-qi', { type: 'search', placeholder: T.search, 'aria-label': T.search, spellcheck: 'false', autocomplete: 'off' });
    sb.append(q);
    list = el('div', 'eo-notes-list', { role: 'listbox', 'aria-label': T.notes });
    side.append(sb, list);
    const main = el('div', 'eo-notes-main');
    ta = el('textarea', 'eo-notes-ta', { 'aria-label': T.text, placeholder: T.ph, spellcheck: 'true' });
    const del = el('button', 'eo-notes-del', { type: 'button', title: T.del, 'aria-label': T.del });
    del.append(X.icon('trash', 15));
    del.addEventListener('click', (e) => { e.preventDefault(); remove(curId); }, { signal: sig });
    resEl = el('div', 'eo-notes-res', { 'aria-hidden': 'true' });
    mir = el('div', 'eo-notes-mir', { 'aria-hidden': 'true' });
    main.append(mir, ta, resEl, del);
    const row = el('div', 'eo-notes-row');
    row.append(side, main);
    if (how === 'dock') {
      const bar = el('div', 'eo-notes-bar');
      const ib = (icon, label, fn, extra = {}) => {
        const b = el('button', 'eo-notes-ib', { type: 'button', title: label, 'aria-label': label, ...extra });
        b.append(X.icon(icon, 15));
        b.addEventListener('pointerdown', (e) => e.preventDefault(), { signal: sig });
        // stopPropagation — как у кнопок шапки окна (feat/ext.js, extFloat): щелчок не уходит обработчикам claude.ai
        // вокруг поля ввода.
        b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(b); }, { signal: sig });
        return b;
      };
      burger = ib('burger', T.listBtn, () => putSet({ dockList: !set.dockList }), { 'aria-pressed': 'false' });
      nameEl = el('span', 'eo-notes-name');
      bar.append(burger, nameEl,
        ib('plus', `${T.add} (⌥N)`, () => add()),
        /* «…» — как кнопка меню шапки окна (feat/ext.js, extFloat): повторное нажатие закрывает меню, aria-expanded —
           открыто ли. m.eoToggle — общий «щелчок мимо» (feat/viewer-2.js) щелчок по этой кнопке не трогает, закрывает она.
           Закрываем remove(), а не D.menu.shut, как окно: модулю отдан только DarhanioExt (X), а
           D.menu.shut сейчас — тот же remove() меню .eo-ctx (kit/menu.js). Станет он делать больше — править и здесь. */
        ib('more', T.menu, (b) => {
          const open = document.querySelector('.eo-xw-ctx');
          if (open?.eoToggle === b) { open.remove(); return; }
          const r = b.getBoundingClientRect();
          const m = menu(r.left, r.bottom + 4);
          // Снизу места нет — X.menu поднимает меню на его высоту, и оно ложится на саму «…» (второй щелчок попал бы в пункт):
          // ставим над кнопкой.
          const mr = m?.getBoundingClientRect();
          if (mr && mr.top < r.bottom && mr.bottom > r.top) m.style.top = `${Math.max(8, r.top - 4 - mr.height)}px`;
          if (m) { m.eoToggle = b; b.setAttribute('aria-expanded', 'true'); m.eoOnClose = () => b.setAttribute('aria-expanded', 'false'); }
        }, { 'aria-haspopup': 'menu', 'aria-expanded': 'false' }),
        ib('close', `${T.close} (Esc)`, () => dockApi?.close()));
      root.append(bar);
      root.addEventListener('contextmenu', (e) => { if (e.shiftKey || e.altKey || e.target.closest('[data-id]')) return; e.preventDefault(); e.stopPropagation(); menu(e.clientX, e.clientY); }, { signal: sig });
      root.addEventListener('keydown', onKey, { signal: sig });
    }
    root.append(row);
    host.append(root);
    look();
    // Открываем последнюю открытую (или самую свежую); заметок нет — новая. Хранилище асинхронное — ждём загрузку,
    // до неё поле только для чтения (набранное не потеряется при выборе заметки).
    ta.readOnly = true;
    ready.then(() => { if (sig.aborted || !ta) return; ta.readOnly = false; pick(notes.some((n) => n.id === lastCur) ? lastCur : sorted()[0]?.id || '', { keepFocus: true }); });
    ta.addEventListener('input', () => { dirty = true; clearTimeout(saveT); saveT = setTimeout(flush, 300); resLater(); }, { signal: sig });
    ta.addEventListener('blur', flush, { signal: sig });
    ta.addEventListener('scroll', () => { resEl.firstElementChild?.style.setProperty('translate', `0 ${-ta.scrollTop}px`); }, { signal: sig });
    q.addEventListener('input', () => drawList(), { signal: sig });
    q.addEventListener('keydown', onSearchKey, { signal: sig });
    list.addEventListener('click', (e) => { const it = e.target.closest('[data-id]'); if (it) { toText(); pick(it.dataset.id); } }, { signal: sig });
    list.addEventListener('contextmenu', (e) => {
      const it = e.target.closest('[data-id]');
      if (!it || e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      pick(it.dataset.id, { keepFocus: true });
      menu(e.clientX, e.clientY);
    }, { signal: sig });
    addEventListener('storage', (e) => {
      if (e.key === SET_KEY) { set = { ...DEF, ...readJson(SET_KEY, {}) }; look(); }
    }, { signal: sig });
    addEventListener('pagehide', flush, { signal: sig });
    const ro = new ResizeObserver(() => resLater());
    ro.observe(ta);
    sig.addEventListener('abort', () => { ro.disconnect(); cancelAnimationFrame(resRaf); });
    // Строки-выражения считает калькулятор (его разбор, без окна): «3 + 5» → «= 8» справа в строке.
    X.need?.('calc').then((m) => { calcT = m?.test || null; resLater(); });
  }
  function open(opts = {}) {
    if (win) { win.raise(); ta?.focus({ preventScroll: true }); return; }
    if (dockApi) X.undock(ID);
    X.style('ext/notes.css');
    wac = new AbortController();
    const sig = AbortSignal.any([X.signal, wac.signal]);
    win = X.float({
      id: ID, title: T.title, lim: { w: 240, h: 200 },
      rect: { l: innerWidth - 340 - 24, t: Math.max(56, innerHeight - 260 - 96), w: 340, h: 260 }, // по умолчанию маленькое
      onClose: () => { flush(); dropEmpty(); wac?.abort(); win = null; root = null; },
      onMenu: (e) => menu(e.clientX, e.clientY),
      buttons: [
        { id: 'notes-add', icon: 'plus', label: `${T.add} (⌥N)`, fn: () => add() },
        { id: 'notes-menu', icon: 'more', label: T.menu, menu: true, fn: (b) => { const r = b.getBoundingClientRect(); menu(r.left, r.bottom + 4); } },
      ],
    });
    build(win.body, sig, 'win');
    // Клавиши окна — только окну: claude.ai и наши общие сочетания их не видят (кроме Esc — им закрываем окно).
    win.box.addEventListener('keydown', onKey, { signal: sig });
    // Подняли сами после F5 (opts.restore) — фокус не забираем: человек мог начать печатать в чат.
    if (!opts.restore) setTimeout(() => { ta?.focus({ preventScroll: true }); ta?.setSelectionRange(ta.value.length, ta.value.length); }, 30);
  }
  function dock(host, api) {
    if (win) win.close();
    X.style('ext/notes.css');
    wac = new AbortController();
    dockApi = api;
    const ac = wac;
    build(host, AbortSignal.any([X.signal, wac.signal, api.signal]), 'dock');
    return { close: () => { flush(); dropEmpty(); ac.abort(); if (wac === ac) { root = null; dockApi = null; nameEl = null; burger = null; } } };
  }

  /* ── Счёт в строках («могу им как калькулятором пользоваться… Три плюс пять — и он сразу даёт ответ… восемь»):
     строка — выражение (цифры и знаки или слова: «три плюс пять») — справа в ней бледно «= 8», как в Numi; щелчок —
     копировать. Не считаем: просто число, время 13:50, дату, телефон. Перенос длинной строки — по зеркалу (mir): та
     же ширина и шрифт, по блоку на строку — где строка начинается. ── */
  let calcT = null, resEl = null, mir = null, resRaf = 0;
  const resLater = () => { cancelAnimationFrame(resRaf); resRaf = requestAnimationFrame(drawRes); };
  function lineVal(line) {
    if (!calcT) return null;
    const s = line.trim().replace(/\s*=\s*$/, '');
    if (!s || s.length > 160 || /\d\s*:\s*\d/.test(s) || /^\+\d/.test(s) || /^\d{1,4}[.\-/]\d{1,2}[.\-/]\d{1,4}$/.test(s)) return null;
    let e = s.replace(/([\d)%])\s*[xх]\s*(?=[\d(√])/gi, '$1×');
    if (/[a-zа-яё]/i.test(e.replace(/sqrt|pi/gi, ''))) { e = calcT.words(e); if (!e) return null; }
    if (!/[\d)%π]\s*[+\-−–×*·÷/^]\s*[\d(√π]|\d\s*%|√/.test(e)) return null; // нет действия — не задача
    try { const v = calcT.evaluate(e); return Number.isFinite(v) ? v : null; } catch { return null; }
  }
  function drawRes() {
    if (!resEl || !ta || !mir) return;
    const lines = ta.value.split('\n');
    const vals = lines.map(lineVal);
    const has = vals.some((v) => v !== null);
    root?.toggleAttribute('data-res', has);
    if (!has) { resEl.replaceChildren(); return; }
    const cs = getComputedStyle(ta);
    mir.style.width = `${ta.clientWidth}px`;
    mir.style.font = cs.font;
    mir.style.padding = cs.padding;
    mir.replaceChildren(...lines.map((l) => { const d = el('div'); d.textContent = l || '​'; return d; }));
    const inner = el('div', 'eo-notes-resin');
    inner.style.translate = `0 ${-ta.scrollTop}px`;
    vals.forEach((v, i) => {
      if (v === null) return;
      const d = el('button', 'eo-notes-rv', { type: 'button', title: T.copy1, tabindex: '-1' });
      const t = calcT.fmt(v);
      d.textContent = `= ${t}`;
      d.style.top = `${mir.children[i].offsetTop}px`;
      d.addEventListener('pointerdown', (e) => e.preventDefault());
      d.addEventListener('click', (e) => { e.preventDefault(); const p = t.replace(/[\s ]/g, ''); navigator.clipboard.writeText(p).then(() => X.toast(`${T.copied}: ${p}`, 1200), () => {}); });
      inner.append(d);
    });
    resEl.replaceChildren(inner);
  }

  // ── 3. Правка: текст пишем в заметку не чаще раза в 300 мс; заметки ещё нет (пусто) — появится с первой буквой. ──
  function flush() {
    clearTimeout(saveT);
    if (!dirty || !ta) return;
    dirty = false;
    const text = ta.value;
    let n = notes.find((x) => x.id === curId);
    if (!n) {
      if (!text.trim()) return;
      n = { id: curId || newId(), text: '', at: 0 };
      curId = n.id;
      notes.push(n);
    }
    if (n.text === text) return;
    n.text = text;
    n.at = Date.now();
    putNote(n);
    putCur(curId);
    drawList();
  }
  // Пустую заметку, с которой ушли, не храним.
  function dropEmpty(except) {
    const gone = notes.filter((n) => n.id !== except && !n.text.trim());
    if (!gone.length) return;
    notes = notes.filter((n) => !gone.includes(n));
    gone.forEach((n) => dropNote(n.id));
  }
  function pick(id, { keepFocus = false } = {}) {
    flush();
    if (id !== curId) dropEmpty(id);
    curId = id || newId();
    const n = notes.find((x) => x.id === curId);
    if (ta) ta.value = n ? n.text : '';
    dirty = false;
    resLater();
    if (curId !== lastCur) { lastCur = curId; putCur(curId); }
    drawList();
    if (!keepFocus && ta) { ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); }
  }
  function add() {
    toText();
    if (q?.value) q.value = '';
    pick(newId());
  }
  function remove(id) {
    flush();
    const i = notes.findIndex((n) => n.id === id);
    if (i < 0) { if (ta) { ta.value = ''; ta.focus(); } return; } // пустая несохранённая — просто чистый лист
    const [gone] = notes.splice(i, 1);
    dropNote(gone.id);
    pick(sorted()[0]?.id || '');
    const back = () => {
      if (notes.some((n) => n.id === gone.id)) return;
      notes.push(gone);
      putNote(gone);
      if (win) pick(gone.id);
    };
    if (X.undo) X.undo(T.deleted, back); else X.toast(T.deleted, 1600);
  }
  function copyNote() {
    const t = ta?.value ?? notes.find((n) => n.id === curId)?.text ?? '';
    if (!t.trim()) return;
    navigator.clipboard.writeText(t).then(() => X.toast(T.copied, 1200), () => {});
  }
  function fromOtherTab() {
    const n = notes.find((x) => x.id === curId);
    // Набирают здесь (ещё не сохранено) — своё важнее; иначе — текст другой вкладки, курсор на прежнем месте.
    if (ta && !dirty && n && ta.value !== n.text) {
      const a = ta.selectionStart, b = ta.selectionEnd;
      ta.value = n.text;
      ta.setSelectionRange(Math.min(a, n.text.length), Math.min(b, n.text.length));
    }
    drawList();
  }

  /* Файл на диске (фон, background.js «Заметки на диске»): «Файл заметок…» — показать его в Finder; нет права «Загрузки» —
     фон откроет окошко notesfile.html с кнопкой «Разрешить». «Восстановить из файла…» — выбрать notes.md, фон разберёт
     и сольёт по id (свежее at); новые заметки придут сюда через chrome.storage.onChanged. Фон не ответил — тихо мимо. */
  const ask = async (msg) => { try { return await chrome.runtime.sendMessage(msg); } catch { return null; } };
  async function fileShow() {
    const r = await ask({ type: 'darhanio:notes-file', lang: ru ? 'ru' : 'en', theme: document.documentElement.dataset.eoTheme === 'light' ? 'light' : 'dark' });
    if (r?.path) X.toast(`${T.fileAt}: ${r.path}`, 2600); else if (!r?.win) X.toast(T.fail, 1600);
  }
  function fileRestore() {
    const inp = el('input', '', { type: 'file', accept: '.md,.txt,text/markdown,text/plain' });
    inp.addEventListener('change', async () => {
      const f = inp.files?.[0];
      if (!f) return;
      const r = await ask({ type: 'darhanio:notes-merge', text: await f.text().catch(() => '') });
      X.toast(r && Number.isInteger(r.n) ? `${T.restored}: ${r.n}` : T.fail, 2000);
    }, { once: true });
    inp.click();
  }

  // ── 4. Список: по времени правки, свежие сверху; поиск — по всему тексту, без учёта регистра. ──
  function drawList() {
    if (!list) return;
    const s = (q?.value || '').trim().toLowerCase();
    const all = sorted();
    // Открытая, но ещё пустая (новая) заметка — первой строкой, чтобы было видно, где пишешь.
    if (!notes.some((n) => n.id === curId)) all.unshift({ id: curId, text: '', at: Date.now(), fresh: true });
    const shown = s ? all.filter((n) => n.text.toLowerCase().includes(s)) : all;
    list.replaceChildren(...shown.map((n) => {
      const it = el('div', 'eo-notes-it', { role: 'option', 'data-id': n.id, 'aria-selected': String(n.id === curId) });
      const h = el('span', 'eo-notes-ih');
      h.textContent = nameOf(n) || T.empty;
      if (!nameOf(n)) h.dataset.empty = '';
      const w = el('span', 'eo-notes-iw');
      w.textContent = n.fresh ? '' : when(n.at);
      it.append(h, w);
      return it;
    }));
    if (!shown.length) { const e = el('div', 'eo-notes-none'); e.textContent = T.none; list.append(e); }
    if (nameEl) { const n = notes.find((x) => x.id === curId); const t = nameOf(n || { text: ta?.value || '' }); nameEl.textContent = t || T.empty; nameEl.toggleAttribute('data-empty', !t); }
    list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }

  // ── 5. Клавиши ──
  function onKey(e) {
    // Esc — закрыть окно (текст уже сохранён). Общий обработчик content.js в полях ввода Esc не трогает — закрываем сами,
    // как калькулятор. Esc в поиске с текстом сюда не доходит: его чистит onSearchKey.
    if (e.key === 'Escape') { if (e.isComposing || mode === 'dock') return; e.preventDefault(); e.stopPropagation(); win?.close(); return; } // панель закрывает content.js
    e.stopPropagation();
    const mod = e.metaKey || e.ctrlKey;
    if (e.altKey && !mod && e.code === 'KeyN') { e.preventDefault(); add(); return; }
    if (mod && !e.shiftKey && e.key.toLowerCase() === 'f') { e.preventDefault(); if (mode === 'dock' ? !set.dockList : !set.list) putSet(mode === 'dock' ? { dockList: true } : { list: true }); q?.focus(); q?.select(); return; }
    if (mod && !e.shiftKey && (e.key.toLowerCase() === 'c' || e.code === 'KeyC') && e.target === ta && ta.selectionStart === ta.selectionEnd) { e.preventDefault(); copyNote(); }
  }
  function onSearchKey(e) {
    const items = [...list.querySelectorAll('[data-id]')];
    const i = items.findIndex((x) => x.dataset.id === curId);
    if (e.key === 'Escape' && q.value) { e.preventDefault(); e.stopPropagation(); q.value = ''; drawList(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = items[Math.max(0, Math.min(items.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
      if (n) pick(n.dataset.id, { keepFocus: true });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      toText();
      if (items[0] && i < 0) pick(items[0].dataset.id); else { ta.focus(); }
    }
  }

  // ── 6. Меню: правая кнопка, «…» в шапке окна и правая кнопка по заметке в списке. ──
  function menu(x, y) {
    const fonts = X.fonts();
    X.fontLoad();
    const has = !!(ta?.value.trim());
    return X.menu(x, y, [
      { label: T.add, icon: 'plus', fn: add },
      { label: T.copy, icon: 'copy', fn: copyNote, disabled: !has },
      { label: T.del, icon: 'trash', fn: () => remove(curId), disabled: !has && !notes.some((n) => n.id === curId) },
      { sep: true },
      { id: 'notes-fs', icon: 'sizeA', label: T.fs, value: () => `${set.fs}`, items: SIZES.map((n) => ({ label: `${n}`, on: () => set.fs === n, pick: () => putSet({ fs: n }) })) },
      { id: 'notes-font', icon: 'fontA', label: T.font, value: () => (fonts.find((f) => f.id === set.font) || fonts[0]).name,
        items: fonts.map((f) => ({ label: f.name, font: f.css, on: () => set.font === f.id, pick: () => putSet({ font: f.id }) })) },
      mode === 'dock' ? { label: T.listBtn, icon: 'burger', checked: !!set.dockList, fn: () => putSet({ dockList: !set.dockList }) }
        : { label: T.list, icon: 'panelL', checked: !!set.list, fn: () => putSet({ list: !set.list }) },
      { sep: true },
      { label: T.file, icon: 'folder', fn: fileShow },
      { label: T.restore, icon: 'download', fn: fileRestore },
      ...(X.pinItem ? [{ sep: true }, X.pinItem(ID)] : []),
    ], win?.box || root);
  }

  X.register(ID, { open, dock, close: () => win?.close(), test: { notes: () => sorted(), flush } });
})();
