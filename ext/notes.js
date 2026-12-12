/* Darhanio — расширение «Заметки». Устроено по образцу ext/calc.js (там — как
   сделать своё расширение).


   Отсюда: плавающее окно (X.float), открылось — курсор сразу в тексте последней заметки, пиши. Сохраняется само
   (через 300 мс после ввода, и при закрытии). Слева — список заметок (имя — заголовок, нет его — первая строка; ниже — когда) с поиском,
   справа — текст. Пустая заметка не копится: ушли с неё — удалена.

   Хранилище: chrome.storage.local расширения, по ключу на заметку
   dnote:<id> = { id, text, at, title? } (at — время правки, мс; title — заголовок, пустой не хранится; вкладки не затирают друг друга), dnotes.cur — id открытой.
   Ни аккаунт claude.ai, ни чат, ни язык в ключ не входят. Копия каждой заметки — в localStorage claude.ai
   (darhanio.note.<id>, тот же вид): её не стирает удаление расширения и не задевает переполнение chrome.storage; при
   загрузке три места (chrome.storage, копия, прежний darhanio.notes) сводятся по id, свежее at, недостающее дописывается
   обратно — ничего не удаляется. Удаляют заметку только «Удалить» (с отменой) и уход с пустой заметки, и то если в
   хранилище не лежит текст свежее. Копию на диск (Загрузки/Darhanio/notes.md) пишет фон (bg/disk.js, «Заметки на
   диске»). Другая вкладка поменяла — список и текст подхватываем (chrome.storage.onChanged); текст, который сейчас
   набирают здесь, не трогаем, а при записи пустым поверх её свежего текста не пишем.
   Клавиши (только окну, кроме Esc): ⌥N — новая заметка (⌘N Chrome не отдаёт странице); ⌘F — поиск; ↑↓ в поиске — по
   списку, Enter — открыть; ⌘C без выделения — копировать всю заметку; Esc в поиске с текстом — очистить, иначе Esc
   закрывает окно (сами, как калькулятор: общий обработчик content.js Esc в полях ввода не берёт). Удалить — кнопка корзины или меню, 5 секунд на «Отменить».
   Меню (правая кнопка и «…» в шапке окна): новая, копировать, удалить, размер шрифта, шрифт, список слева. */
(() => {
  const X = globalThis.DarhanioExt;
  if (!X) return;
  const ID = 'notes';
  // r20-hvosty: язык — в момент показа, а не при загрузке: claude.ai меняет его без перезагрузки страницы.
  const ru = () => X.ru();
  const LOC = () => (ru() ? 'ru-RU' : 'en-US');
  const RU = { title: 'Заметки', menu: 'Настройки', add: 'Новая заметка', addK: 'Новая заметка (⌥N)', search: 'Поиск', del: 'Удалить заметку', deleted: 'Заметка удалена', copy: 'Копировать заметку',
      copied: 'Скопировано', empty: 'Пустая заметка', ph: 'Пишите — сохранится само', none: 'Ничего не нашлось', fs: 'Размер шрифта', font: 'Шрифт', list: 'Список слева',
      text: 'Текст заметки', notes: 'Заметки', now: 'сейчас', listBtn: 'Список заметок', close: 'Закрыть', closeK: 'Закрыть (Esc)', copy1: 'Копировать',
      file: 'Файл заметок…', restore: 'Восстановить из файла…', fileAt: 'Файл заметок', restored: 'Восстановлено заметок', fail: 'Не вышло',
      toSide: 'В левую панель', check: 'Чек-лист', asText: 'Текст', asList: 'Список', item: 'Пункт', mark: 'Отметить', view: 'Вид заметки',
      vw: 'Вид', size: 'Размер', dim: 'Яркость', szS: 'Малый', szM: 'Обычный', szL: 'Крупный', all: 'Все заметки', ttl: 'Заголовок' };
  const EN = { title: 'Notes', menu: 'Settings', add: 'New note', addK: 'New note (⌥N)', search: 'Search', del: 'Delete note', deleted: 'Note deleted', copy: 'Copy note',
      copied: 'Copied', empty: 'Empty note', ph: 'Type — it saves itself', none: 'Nothing found', fs: 'Font size', font: 'Font', list: 'List on the left',
      text: 'Note text', notes: 'Notes', now: 'now', listBtn: 'Notes list', close: 'Close', closeK: 'Close (Esc)', copy1: 'Copy',
      file: 'Notes file…', restore: 'Restore from file…', fileAt: 'Notes file', restored: 'Notes restored', fail: 'Failed',
      toSide: 'To sidebar', check: 'Checklist', asText: 'Text', asList: 'List', item: 'Item', mark: 'Check off', view: 'Note view',
      vw: 'View', size: 'Size', dim: 'Brightness', szS: 'Small', szM: 'Default', szL: 'Large', all: 'All notes', ttl: 'Title' };
  // Слово — на языке claude.ai в момент чтения, пара — в общий перевод подписей (X.t = D.t, kit/text.js relabel): уже
  // стоящие подписи окна (подсказка пустой заметки, «Заголовок», aria-label, шапка) меняют язык вместе с claude.ai.
  const T = new Proxy(RU, { get: (o, k) => X.t(RU[k], EN[k]) });

  // ── 1. Хранилище ──
  const KEY = 'darhanio.notes';
  const CUR_KEY = 'darhanio.notes.cur';
  const SET_KEY = 'darhanio.notes.set';
  const SIZES = [12, 13, 14, 15, 16, 18, 20];
  const DEF = { fs: 14, font: 'system', list: true, dockList: false };
  const LS = (f, d) => { try { return f(localStorage); } catch { return d; } }; // хранилище страницы: отказало — d
  const readJson = (k, d) => LS((s) => JSON.parse(s.getItem(k) || 'null') ?? d, d);
  const okNote = (n) => !!n && typeof n.id === 'string' && !!n.id && typeof n.text === 'string';
  /* Заголовок — поле title, отдельно от текста; пустой — поля нет вовсе. У старых заметок
     его нет — заголовок пустой, первая строка им не становится; текст не трогаем (переносить нечего). */
  const norm = (n) => { const o = { id: n.id, text: n.text, at: +n.at || 0 }; if (typeof n.title === 'string' && n.title) o.title = n.title; return o; };
  const readNotes = () => { const v = readJson(KEY, []); return Array.isArray(v) ? v.filter(okNote).map(norm) : []; };
  /* chrome.storage.local: notes — копия в памяти, ready — загрузка (build ждёт её). Пишем по заметке; после
     автообновления старая копия модуля chrome.storage теряет (бросает) — тихо мимо, как core/store.js extStore. */
  const NK = (id) => `dnote:${id}`;
  const cs = () => { try { return chrome.storage?.local || null; } catch { return null; } };
  let notes = [], lastCur = '';
  const failed = () => X.toast(ru() ? 'Не сохранилось: хранилище расширения недоступно' : 'Not saved: extension storage unavailable', 3000);
  /* Копия в localStorage claude.ai (darhanio.note.<id>): пишется первой и синхронно. Её не стирает удаление расширения
     (chrome.storage.local Chrome удаляет вместе с ним) и не задевает отказ chrome.storage (переполнен, старая копия
     скрипта после автообновления) — load() вернёт текст отсюда. Заметка больше ~1 МБ сюда не идёт: место сайта общее
     с claude.ai. Её видит и сама страница claude.ai — как прежний darhanio.notes. */
  const CP = 'darhanio.note.';
  const copyAll = () => LS((s) => {
    const out = [];
    for (let i = 0; i < s.length; i++) { const k = s.key(i), v = k?.startsWith(CP) ? readJson(k, null) : null; if (okNote(v)) out.push(norm(v)); }
    return out;
  }, []);
  const copyPut = (n) => LS((s) => { const v = JSON.stringify(norm(n)); if (v.length > 1e6) return false; s.setItem(CP + n.id, v); return true; }, false);
  const putNote = (n) => {
    const copied = copyPut(n), bad = () => { if (!copied) failed(); };
    // r17-hranenie: отказ по квоте — ещё и сторожу (точка «что-то слетело»), даже если копия в localStorage легла.
    const k = NK(n.id), say = (e) => X.storeFail?.(k, e);
    try { const st = cs(); if (!st) bad(); else st.set({ [k]: norm(n) }).then(() => say(null), (e) => { say(e); bad(); }); } catch { bad(); }
  };
  const csDo = (f) => { try { const st = cs(); return st ? f(st).catch(() => null) : null; } catch { return null; } };
  // Удаляем из обоих мест, только если там не лежит текст свежее нашего: пустая заметка в памяти этой вкладки не сотрёт
  // текст, который другая вкладка записала мгновением раньше (он придёт сюда событием и вернётся в список).
  const fresher = (h, n) => okNote(h) && !!h.text.trim() && (+h.at || 0) > n.at;
  const dropNote = (n) => {
    LS((s) => { if (!fresher(readJson(CP + n.id, null), n)) s.removeItem(CP + n.id); });
    csDo(async (st) => { const k = NK(n.id); if (!fresher((await st.get(k))[k], n)) await st.remove(k); });
  };
  const putCur = (id) => csDo((st) => st.set({ 'dnotes.cur': id }));
  /* Три места — chrome.storage, копия, прежний darhanio.notes (до chrome.storage) — сводим по id, свежее at; чего в
     месте нет или там старее — дописываем. Отказ любого места не роняет остальные: раньше переполненный chrome.storage
     бросал на переносе, и окно открывалось пустым («Пустая заметка»), хотя текст лежал на месте. Прежний ключ убираем,
     только когда всё из него легло в копию. */
  async function load() {
    const map = new Map(), take = (n) => { const h = map.get(n.id); if (!h || h.at < n.at) map.set(n.id, n); };
    const st = cs(), prim = new Map();
    let stOk = false;
    if (st) {
      try {
        const keys = (await (st.getKeys ? st.getKeys() : st.get(null).then(Object.keys))).filter((k) => k.startsWith('dnote:'));
        const got = await st.get([...keys, 'dnotes.cur']);
        for (const k of keys) if (okNote(got[k])) prim.set(got[k].id, norm(got[k]));
        if (typeof got['dnotes.cur'] === 'string') lastCur = got['dnotes.cur'];
        stOk = true;
      } catch { stOk = false; }
    }
    const copy = new Map(copyAll().map((n) => [n.id, n])), old = readNotes();
    prim.forEach(take);
    copy.forEach(take);
    old.forEach(take);
    const oldCur = readJson(CUR_KEY, '');
    if (!lastCur && typeof oldCur === 'string') lastCur = oldCur;
    notes = [...map.values()];
    let copied = true;
    for (const n of notes) if (!((copy.get(n.id)?.at ?? -1) >= n.at)) copied = copyPut(n) && copied;
    if (old.length && copied) LS((s) => s.removeItem(KEY)); // нет ключа — события storage нет
    if (!stOk) return;
    const put = {};
    for (const n of notes) if (!((prim.get(n.id)?.at ?? -1) >= n.at)) put[NK(n.id)] = n;
    if (lastCur && lastCur === oldCur) put['dnotes.cur'] = lastCur;
    if (Object.keys(put).length && !(await st.set(put).then(() => true, () => false))) return;
    if (oldCur !== '') LS((s) => s.removeItem(CUR_KEY));
  }
  // Перемены, пришедшие во время load(), — в очередь и проиграть поверх снимка: иначе удаление из другой вкладки в эти
  // миллисекунды затёрлось бы снимком и заметка воскресла.
  let pend = [];
  const ready = load().catch(() => {}).then(() => { const p = pend; pend = null; for (const ch of p) onStore(ch, 'local'); });
  // Другая вкладка (и эта же — эхо своей записи): свежее at выигрывает (и ложится в копию), удалённая — удалена.
  const onStore = (ch, area) => {
    if (area !== 'local') return;
    if (pend) { pend.push(ch); return; }
    let hit = false;
    for (const [k, { newValue: v }] of Object.entries(ch)) {
      if (!k.startsWith('dnote:')) continue;
      const id = k.slice(6), i = notes.findIndex((n) => n.id === id);
      if (!okNote(v)) { if (i >= 0) { notes.splice(i, 1); hit = true; } continue; }
      if (i >= 0 && notes[i].at > (+v.at || 0)) continue;
      const n = norm(v);
      if (i >= 0) notes[i] = n; else notes.push(n);
      copyPut(n);
      hit = true;
    }
    if (hit) fromOtherTab();
  };
  const sub = (on) => { try { chrome.storage.onChanged[on ? 'addListener' : 'removeListener'](onStore); return true; } catch { return false; } };
  if (sub(true)) X.signal?.addEventListener('abort', () => sub(false));
  // Копия скрипта уходит (автообновление): набранное за последние 300 мс — хотя бы в копию на странице.
  X.signal?.addEventListener('abort', () => flush());
  let set = { ...DEF, ...readJson(SET_KEY, {}) };
  if (!SIZES.includes(set.fs)) set.fs = DEF.fs;
  // Размер и яркость (меню заметок, раздел 6): окно и панель — size, dim; карточка слева — sideFs, sideDim.
  const SZ_PX = { s: 13, m: 14, l: 16 };
  const szOf = (v) => (v === 's' || v === 'l' ? v : 'm');
  const dimOf = (v) => (v === 70 || v === 40 ? v : 100);
  const winSz = () => (set.size ? szOf(set.size) : set.fs <= 13 ? 's' : set.fs >= 16 ? 'l' : 'm');
  const putSet = (v) => { set = { ...set, ...v }; LS((s) => s.setItem(SET_KEY, JSON.stringify(set))); look(); sideLook(); };
  const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const sorted = () => [...notes].sort((a, b) => b.at - a.at);
  /* Чек-лист: в тексте заметки — простая
     разметка «- [ ] пункт» / «- [x] пункт», её же читают окно, панель слева и файл notes.md. Заметка — чек-лист, если все
     её непустые строки — пункты; пустые строки в списке не хранятся. «Текст» снимает разметку (отметки теряются),
     «Список» делает пунктом каждую непустую строку. */
  const CL = /^\s*[-*] \[( |x|X)\](?: (.*))?$/;
  const plain = (l) => { const m = CL.exec(l); return m ? m[2] || '' : l; };
  const isList = (t) => { const ls = t.split('\n').filter((l) => l.trim()); return ls.length > 0 && ls.every((l) => CL.test(l)); };
  const parseList = (t) => t.split('\n').filter((l) => l.trim()).map((l) => { const m = CL.exec(l); return m ? { done: m[1] !== ' ', text: m[2] || '' } : { done: false, text: l.trim() }; });
  const buildList = (items) => items.map((i) => `- [${i.done ? 'x' : ' '}] ${i.text}`).join('\n');
  const toList = (t) => buildList(t.trim() ? parseList(t) : [{ done: false, text: '' }]);
  const unList = (t) => parseList(t).map((i) => i.text).join('\n');
  const markItem = (t, i) => { const items = parseList(t); if (items[i]) items[i].done = !items[i].done; return buildList(items); };
  const blank = (t) => !t.split('\n').map(plain).join('').trim(); // пустая — и чек-лист из одних пустых пунктов
  // Имя в списках (окно, «Все заметки», панель над полем): заголовок, нет его — первая строка, чтобы список читался.
  const nameOf = (n) => ((n.title || '').trim() || (n.text.split('\n').map(plain).find((l) => l.trim()) || '').trim()).slice(0, 80);
  const bare = (n) => blank(n.text) && !(n.title || '').trim(); // пустая заметка: ни текста, ни заголовка
  const when = (at) => {
    const d = new Date(at), now = new Date();
    if (Date.now() - at < 60e3) return T.now;
    if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' });
    return d.toLocaleDateString(LOC(), d.getFullYear() === now.getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
  };

  // ── 2. Окно ──
  let win = null, wac = null, root = null, list = null, q = null, ta = null, tt = null, curId = '', saveT = 0, dirty = false, lv = null;
  let taAt = 0; // at версии заметки, которая сейчас в поле: свежее в хранилище — её записала другая вкладка
  const el = (tag, cls, attrs = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  /* Вид чек-листа над полем (окно и панель слева): поле остаётся хранилищем текста вида — пункты пишут в него
     и зовут onInput, как набор с клавиатуры. Пункт — квадратик и текст (contenteditable plaintext-only: длинный пункт
     переносится); щелчок по квадратику — отметить (зачёркнуто, бледно); Enter — новый пункт с места курсора; Backspace
     в пустом — удалить пункт, в начале непустого — склеить с прежним; ↑↓ на краю пункта — соседний. Esc — у вида:
     окно закрывается, панель слева отпускает фокус. */
  function listView(main, field, onInput, sig) {
    const box = el('div', 'eo-notes-ck', { role: 'list', 'aria-label': T.check });
    main.append(box);
    const rows = () => [...box.children];
    const put = (t) => { field.value = t; onInput(); };
    const domText = () => buildList(rows().map((r) => ({ done: r.hasAttribute('data-done'), text: r.lastChild.textContent.replace(/\n/g, ' ') })));
    const save = () => put(domText());
    const row = (it) => {
      const r = el('div', 'eo-notes-ci', { role: 'listitem' });
      if (it.done) r.dataset.done = '';
      const cb = el('button', 'eo-notes-cb', { type: 'button', role: 'checkbox', 'aria-checked': String(it.done), 'aria-label': T.mark, tabindex: '-1' });
      cb.append(X.icon('check', 12));
      const tx = el('div', 'eo-notes-ct', { contenteditable: 'plaintext-only', spellcheck: 'true', 'aria-label': T.item });
      tx.textContent = it.text;
      r.append(cb, tx);
      return r;
    };
    const caret = (tx) => {
      const s = getSelection();
      if (!s.rangeCount || !tx.contains(s.focusNode)) return -1;
      const r = document.createRange();
      r.selectNodeContents(tx);
      r.setEnd(s.focusNode, s.focusOffset);
      return r.toString().length;
    };
    const place = (tx, at) => {
      tx.focus({ preventScroll: true });
      const t = tx.firstChild, r = document.createRange(), s = getSelection();
      if (t) r.setStart(t, Math.min(at, t.length)); else r.setStart(tx, 0);
      r.collapse(true);
      s.removeAllRanges();
      s.addRange(r);
      tx.scrollIntoView({ block: 'nearest' });
    };
    // Курсор на первой (вверх) или последней (вниз) строке пункта: длинный пункт переносится — внутри него стрелки свои.
    const edge = (tx, up, at) => {
      const rr = getSelection().getRangeAt(0).getClientRects()[0];
      if (!rr) return up ? at === 0 : at === tx.textContent.length;
      const b = tx.getBoundingClientRect(), lh = parseFloat(getComputedStyle(tx).lineHeight) || 18;
      return up ? rr.top - b.top < lh * 0.8 : b.bottom - rr.bottom < lh * 0.8;
    };
    const render = () => {
      const items = parseList(field.value);
      if (!items.length) items.push({ done: false, text: '' });
      box.replaceChildren(...items.map(row));
    };
    let on = false;
    const v = {
      get on() { return on; },
      /* Заметка — чек-лист? Пункты перерисовываем, когда текст поля разошёлся с ними (правка в другом виде или вкладке —
         поле меняют, только пока здесь не набирают), курсор — в тот же пункт; force — выбрали другую заметку. */
      sync(force) {
        on = isList(field.value);
        main.toggleAttribute('data-list', on);
        if (!on || (!force && domText() === buildList(parseList(field.value)))) return;
        const tx = force ? null : document.activeElement?.closest?.('.eo-notes-ct');
        const ri = tx && box.contains(tx) ? rows().indexOf(tx.parentElement) : -1, at = ri >= 0 ? caret(tx) : -1;
        render();
        const r = ri >= 0 ? rows()[Math.min(ri, rows().length - 1)] : null;
        if (r) place(r.lastChild, Math.max(0, at));
      },
      toggle(want) {
        if (want !== on) { put(want ? toList(field.value) : unList(field.value)); v.sync(true); }
        v.focus();
      },
      focus() {
        if (on) { const tx = rows().at(-1)?.lastChild; if (tx) place(tx, tx.textContent.length); return; }
        field.focus({ preventScroll: true });
        field.setSelectionRange(field.value.length, field.value.length);
      },
      top() { // в начало текста (Enter и ↓ из заголовка)
        if (on) { const tx = rows()[0]?.lastChild; if (tx) place(tx, 0); return; }
        field.focus({ preventScroll: true });
        field.setSelectionRange(0, 0);
        field.scrollTop = 0;
      },
      onTop: null,
    };
    box.addEventListener('pointerdown', (e) => { if (e.target.closest('.eo-notes-cb')) e.preventDefault(); }, { signal: sig }); // фокус остаётся в пункте
    box.addEventListener('click', (e) => {
      const cb = e.target.closest('.eo-notes-cb');
      if (!cb) { if (e.target === box) v.focus(); return; } // мимо пунктов (ниже последнего) — в конец последнего
      e.preventDefault();
      const r = cb.parentElement, d = !r.hasAttribute('data-done');
      r.toggleAttribute('data-done', d);
      cb.setAttribute('aria-checked', String(d));
      put(markItem(field.value, rows().indexOf(r)));
    }, { signal: sig });
    box.addEventListener('input', save, { signal: sig });
    box.addEventListener('paste', (e) => {
      const tx = e.target.closest?.('.eo-notes-ct'), t = e.clipboardData?.getData('text/plain') || '';
      if (!tx || !t.includes('\n')) return;
      e.preventDefault(); // несколько строк — несколько пунктов (их разметка «- [ ]» — тоже)
      const parts = parseList(t);
      if (!parts.length) return;
      const cur = tx.textContent, at = caret(tx), p = at < 0 ? cur.length : at, tail = cur.slice(p);
      tx.textContent = cur.slice(0, p) + parts[0].text;
      let last = tx.parentElement;
      for (const it of parts.slice(1)) { const n = row(it); last.after(n); last = n; }
      const lt = last.lastChild, k = lt.textContent.length;
      lt.textContent += tail;
      save();
      place(lt, k);
    }, { signal: sig });
    box.addEventListener('keydown', (e) => {
      const tx = e.target.closest?.('.eo-notes-ct');
      if (!tx || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
      const r = tx.parentElement, prev = r.previousElementSibling, next = r.nextElementSibling;
      const at = caret(tx), len = tx.textContent.length, flat = getSelection().isCollapsed;
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const t = tx.textContent, p = at < 0 ? t.length : at;
        tx.textContent = t.slice(0, p);
        const n = row({ done: false, text: t.slice(p) });
        r.after(n);
        save();
        place(n.lastChild, 0);
      } else if (e.key === 'Backspace' && flat && at === 0 && (prev || (!len && next))) {
        e.preventDefault();
        if (!len) { r.remove(); save(); if (prev) place(prev.lastChild, prev.lastChild.textContent.length); else place(next.lastChild, 0); return; }
        const pt = prev.lastChild, k = pt.textContent.length;
        pt.textContent += tx.textContent;
        r.remove();
        save();
        place(pt, k);
      } else if (e.key === 'Delete' && flat && at === len && next) {
        e.preventDefault();
        tx.textContent += next.lastChild.textContent;
        next.remove();
        save();
        place(tx, len);
      } else if (e.key === 'ArrowUp' && !prev && !e.shiftKey && flat && at === 0 && v.onTop) {
        e.preventDefault();
        v.onTop(); // ↑ в начале первого пункта — в заголовок
      } else if (e.key === 'ArrowUp' && prev && !e.shiftKey && edge(tx, true, at)) {
        e.preventDefault();
        place(prev.lastChild, Math.min(at, prev.lastChild.textContent.length));
      } else if (e.key === 'ArrowDown' && next && !e.shiftKey && edge(tx, false, at)) {
        e.preventDefault();
        place(next.lastChild, Math.min(at, next.lastChild.textContent.length));
      }
    }, { signal: sig });
    return v;
  }
  /* Поле заголовка — над текстом в окне и в карточке слева: пустое — в покое не видно ничего, при наведении и в
     фокусе серая подсказка «Заголовок» (место под него есть всегда — текст не прыгает). Enter и ↓ — в начало текста, ↑ в
     начале текста — сюда; Esc — как в тексте (окно закрывается, карточка слева отпускает фокус). */
  function titleField(lv, field, onInput, sig, cls) {
    const tt = el('input', `eo-notes-tt${cls ? ` ${cls}` : ''}`, { type: 'text', placeholder: T.ttl, 'aria-label': T.ttl, spellcheck: 'true', autocomplete: 'off', maxlength: '200' });
    tt.addEventListener('input', onInput, { signal: sig });
    tt.addEventListener('keydown', (e) => {
      if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); lv.top(); }
    }, { signal: sig });
    const up = () => { tt.focus({ preventScroll: true }); tt.setSelectionRange(tt.value.length, tt.value.length); };
    lv.onTop = up;
    field.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowUp' || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (field.selectionStart === 0 && field.selectionEnd === 0) { e.preventDefault(); up(); }
    }, { signal: sig });
    return tt;
  }
  function look() {
    if (!root) return;
    const f = X.fonts().find((x) => x.id === set.font) || X.fonts()[0];
    if (set.font === 'source') X.fontLoad();
    root.style.setProperty('--notes-fs', `${SZ_PX[winSz()]}px`);
    root.dataset.dim = String(dimOf(set.dim)); // яркость текста — ext/notes.css
    root.style.setProperty('--notes-font', f.css);
    root.toggleAttribute('data-nolist', mode === 'dock' ? !set.dockList : !set.list);
    // В панели список виден ровно тогда, когда включён (узко — вместо текста, ext/notes.css), поэтому aria-pressed = dockList.
    burger?.setAttribute('aria-pressed', String(!!set.dockList));
    resLater();
  }
  /* Окно и панель над полем ввода. Одно
     содержимое (build): в окне список слева — как было; в панели — строка сверху: ☰ (список), заголовок, +, …, ×.
     Заголовок в панели — поле titleField в этой строке, как в карточке слева, а не над текстом: одно место; пустой —
     не выводится (подсказка при наведении и в фокусе), первая строка текста сюда больше не попадает (раньше — дубль).
     Заметки в одном месте: открыли окно — панель закрылась, и наоборот. Хранилище общее (localStorage claude.ai) —
     заметки одни во всех чатах и вкладках. */
  let dockApi = null, mode = 'win', burger = null;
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
  const SAVE_MS = 300; // запись не чаще раза в 300 мс (окно и панель слева)
  const onTa = () => { dirty = true; clearTimeout(saveT); saveT = setTimeout(flush, SAVE_MS); resLater(); };
  function build(host, sig, how) {
    flush(); // несохранённое из прежнего поля — до того, как ta станет новым пустым полем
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
    mir = el('div', 'eo-notes-mir', { 'aria-hidden': 'true', translate: 'no' }); // строки текста заметки — данные
    main.append(mir, ta, resEl, del);
    lv = listView(main, ta, onTa, sig);
    tt = titleField(lv, ta, onTa, sig);
    tt.addEventListener('blur', flush, { signal: sig });
    const col = el('div', 'eo-notes-col');
    if (how !== 'dock') col.append(tt); // в панели заголовок — в строке сверху (ниже)
    col.append(main);
    const row = el('div', 'eo-notes-row');
    row.append(side, col);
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
      bar.append(burger, tt,
        ib('plus', T.addK, () => add()),
        /* «…» — как кнопка меню шапки окна (feat/ext.js, extFloat): повторное нажатие закрывает меню, aria-expanded —
           открыто ли. m.eoToggle — общий «щелчок мимо» (feat/viewer-2.js) щелчок по этой кнопке не трогает, закрывает она.
           Закрываем remove(), а не D.menu.shut, как окно: модулю отдан только DarhanioExt (X), а
           D.menu.shut сейчас — тот же remove() меню .eo-ctx (kit/menu.js). Станет он делать больше — править и здесь. */
        ib('more', T.menu, (b) => {
          const open = document.querySelector('.eo-xw-ctx');
          if (open?.eoToggle === b) { open.remove(); return; }
          fromBtn(b);
          const r = b.getBoundingClientRect();
          const m = menu(r.left, r.bottom + 4);
          // Снизу места нет — X.menu поднимает меню на его высоту, и оно ложится на саму «…» (второй щелчок попал бы в пункт):
          // ставим над кнопкой.
          const mr = m?.getBoundingClientRect();
          if (mr && mr.top < r.bottom && mr.bottom > r.top) m.style.top = `${Math.max(8, r.top - 4 - mr.height)}px`;
          if (m) { m.eoToggle = b; b.setAttribute('aria-expanded', 'true'); m.eoOnClose = () => b.setAttribute('aria-expanded', 'false'); }
        }, { 'aria-haspopup': 'menu', 'aria-expanded': 'false' }),
        ib('close', T.closeK, () => dockApi?.close()));
      root.append(bar);
      root.addEventListener('contextmenu', (e) => { if (e.shiftKey || e.altKey || e.target.closest('[data-id]')) return; e.preventDefault(); e.stopPropagation(); menu(e.clientX, e.clientY); }, { signal: sig });
      root.addEventListener('keydown', onKey, { signal: sig });
    }
    root.append(row);
    host.append(root);
    look();
    // Открываем последнюю открытую (или самую свежую); заметок нет — новая. Хранилище асинхронное — ждём загрузку,
    // до неё поле только для чтения (набранное не потеряется при выборе заметки).
    ta.readOnly = tt.readOnly = true;
    ready.then(() => { if (sig.aborted || !ta) return; ta.readOnly = tt.readOnly = false; pick(notes.some((n) => n.id === lastCur) ? lastCur : sorted()[0]?.id || '', { keepFocus: true }); });
    ta.addEventListener('input', onTa, { signal: sig });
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
      onClose: () => { flush(); dropEmpty(); wac?.abort(); win = null; root = null; lv = null; },
      onMenu: (e) => menu(e.clientX, e.clientY),
      buttons: [
        { id: 'notes-side', icon: 'panelL', label: T.toSide, fn: () => toSide() }, // эту заметку — в левую панель, окно закрыть
        { id: 'notes-add', icon: 'plus', label: T.addK, fn: () => add() },
        { id: 'notes-menu', icon: 'more', label: T.menu, menu: true, fn: (b) => { fromBtn(b); const r = b.getBoundingClientRect(); menu(r.left, r.bottom + 4); } },
      ],
    });
    build(win.body, sig, 'win');
    // Клавиши окна — только окну: claude.ai и наши общие сочетания их не видят (кроме Esc — им закрываем окно).
    win.box.addEventListener('keydown', onKey, { signal: sig });
    // Курсор в заметку, как при открытии кнопкой. Подняли сами после F5 (opts.restore) — только если фокус ничей (body):
    // человек мог начать печатать в чат — тогда фокус не забираем (как ext/calc.js).
    setTimeout(() => {
      const a = document.activeElement;
      if (opts.restore && a && a !== document.body && a !== document.documentElement) return;
      ta?.focus({ preventScroll: true });
      ta?.setSelectionRange(ta.value.length, ta.value.length);
    }, 30);
  }
  function dock(host, api) {
    if (win) win.close();
    X.style('ext/notes.css');
    wac = new AbortController();
    dockApi = api;
    const ac = wac;
    build(host, AbortSignal.any([X.signal, wac.signal, api.signal]), 'dock');
    return { close: () => { flush(); dropEmpty(); ac.abort(); if (wac === ac) { root = null; dockApi = null; burger = null; lv = null; } } };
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
    if (!curId) curId = newId();
    const r = commit(curId, ta.value, taAt, tt?.value || '');
    taAt = r.at;
    if (r.back != null) { ta.value = r.back; if (tt) tt.value = r.backT; lv?.sync(); drawList(); return; }
    if (!r.wrote) return;
    putCur(curId);
    drawList();
    sideFresh(); // та же заметка в панели слева — сразу
  }
  /* Записать текст поля (окна или панели слева) в заметку id; base — at версии, что лежала в поле. Другая вкладка или
     другой вид записали эту заметку позже: пустым поверх её текста не пишем — back вернёт его в поле; оба не пустые —
     её версия остаётся отдельной заметкой, наша ложится сюда. */
  function commit(id, text, base, title) {
    let n = notes.find((x) => x.id === id);
    const mine = { text, title };
    if (!n) {
      if (bare(mine)) return { at: base };
      n = { id, text: '', at: 0 };
      notes.push(n);
    }
    if (n.text === text && (n.title || '') === title) return { at: n.at };
    if (n.at > base && !bare(n)) {
      if (bare(mine)) return { at: n.at, back: n.text, backT: n.title || '' };
      const twin = norm({ ...n, id: newId() });
      notes.push(twin);
      putNote(twin);
    }
    n.text = text;
    if (title) n.title = title; else delete n.title;
    n.at = Date.now();
    putNote(n);
    return { at: n.at, wrote: true };
  }
  // Пустую заметку, с которой ушли, не храним.
  function dropEmpty(except) {
    const gone = notes.filter((n) => n.id !== except && n.id !== sv?.cur && bare(n)); // открытую в панели слева не трогаем
    if (!gone.length) return;
    notes = notes.filter((n) => !gone.includes(n));
    gone.forEach(dropNote);
  }
  function pick(id, { keepFocus = false } = {}) {
    flush();
    if (id !== curId) dropEmpty(id);
    curId = id || newId();
    const n = notes.find((x) => x.id === curId);
    if (ta) ta.value = n ? n.text : '';
    if (tt) tt.value = n?.title || '';
    taAt = n ? n.at : 0;
    dirty = false;
    lv?.sync(true);
    resLater();
    if (curId !== lastCur) { lastCur = curId; putCur(curId); }
    drawList();
    if (!keepFocus && ta) lv?.focus();
  }
  function add() {
    toText();
    if (q?.value) q.value = '';
    pick(newId());
  }
  function remove(id) {
    flush();
    const i = notes.findIndex((n) => n.id === id);
    if (i < 0) { if (ta) { ta.value = ''; if (tt) tt.value = ''; ta.focus(); } return; } // пустая несохранённая — просто чистый лист
    const [gone] = notes.splice(i, 1);
    dropNote(gone);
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
    const n = notes.find((x) => x.id === curId), h = (tt ? tt.value : n?.title || '').trim();
    const b = ta?.value ?? n?.text ?? '', t = h && b.trim() ? `${h}\n${b}` : h || b; // заголовок — первой строкой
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
    if (tt && !dirty && n && tt.value !== (n.title || '')) tt.value = n.title || '';
    if (ta && !dirty && n) taAt = n.at;
    lv?.sync();
    drawList();
    sideFresh();
  }

  /* Файл на диске (фон, background.js «Заметки на диске»): «Файл заметок…» — показать его в Finder; нет права «Загрузки» —
     фон откроет окошко notesfile.html с кнопкой «Разрешить». «Восстановить из файла…» — выбрать notes.md, фон разберёт
     и сольёт по id (свежее at); новые заметки придут сюда через chrome.storage.onChanged. Фон не ответил — тихо мимо. */
  const ask = async (msg) => { try { return await chrome.runtime.sendMessage(msg); } catch { return null; } };
  async function fileShow() {
    const r = await ask({ type: 'darhanio:notes-file', lang: ru() ? 'ru' : 'en', theme: document.documentElement.dataset.eoTheme === 'light' ? 'light' : 'dark' });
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
  const itemOf = (n, sel) => {
    const it = el('div', 'eo-notes-it', { role: 'option', 'data-id': n.id, 'aria-selected': String(sel) });
    const h = el('span', 'eo-notes-ih');
    h.textContent = nameOf(n) || T.empty;
    if (!nameOf(n)) h.dataset.empty = ''; else h.translate = false; // имя заметки — данные: смена языка его не переводит
    const w = el('span', 'eo-notes-iw');
    w.textContent = when(n.at); // и у новой пустой — «сейчас»: строка той же высоты, без пустой полосы под именем
    it.append(h, w);
    return it;
  };
  function drawList() {
    if (!list) return;
    const s = (q?.value || '').trim().toLowerCase();
    const all = sorted();
    // Открытая, но ещё пустая (новая) заметка — первой строкой, чтобы было видно, где пишешь.
    if (!notes.some((n) => n.id === curId)) all.unshift({ id: curId, text: '', at: Date.now(), fresh: true });
    const shown = s ? all.filter((n) => `${n.title || ''}\n${n.text}`.toLowerCase().includes(s)) : all;
    list.replaceChildren(...shown.map((n) => itemOf(n, n.id === curId)));
    if (!shown.length) { const e = el('div', 'eo-notes-none'); e.textContent = T.none; list.append(e); }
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
  /* Верх меню заметок — один во всех трёх местах (карточка слева, окно, панель над полем): ряды «Вид: Текст | Список», «Размер: S | M | L»,
     «Яркость: 100 | 70 | 40» — как в карточке, где их сделали первыми (09:10, снимок 78). Шкала одна; выбор — свой у
     карточки (sideFs, sideDim: шрифт от строк левой панели) и общий у окна и панели (size, dim: это одно содержимое, открыто
     одно из двух). Окно и панель: «Обычный» — прежние 14 px, шаги — как у карточки (−1, +2); прежний «Размер шрифта» 12–20
     (fs) — в ближайший шаг. Ниже рядов — пункты своего места. */
  function looks(view, sz, dim, keys) {
    const pct = (v) => (ru() ? `${v} %` : `${v}%`);
    return [
      { label: T.vw, row: [[false, T.asText, T.asText], [true, T.asList, T.asList]], on: (v) => !!view()?.on === v, pick: (v) => view()?.toggle(v) },
      { label: T.size, row: [['s', 'S', T.szS], ['m', 'M', T.szM], ['l', 'L', T.szL]], on: (v) => sz() === v, pick: (v) => putSet({ [keys[0]]: v }) },
      { label: T.dim, row: [100, 70, 40].map((v) => [v, `${v}`, pct(v)]), on: (v) => dim() === v, pick: (v) => putSet({ [keys[1]]: v }) },
      { sep: true },
    ];
  }
  /* «…» (окно, панель, карточка) не берёт фокус щелчком (pointerdown — preventDefault: курсор остаётся в поле), поэтому
     меню вернуло бы его не туда, откуда открыли. Фокус — на «…» до меню: Esc и выбор пункта возвращают его на кнопку, как
     движок меню (kit/menu.js, якорь) и меню «Оформление». */
  const fromBtn = (b) => b.focus({ preventScroll: true });
  function menu(x, y) {
    const fonts = X.fonts();
    X.fontLoad();
    const has = !bare({ text: ta?.value || '', title: tt?.value });
    return X.menu(x, y, [
      ...looks(() => lv, winSz, () => dimOf(set.dim), ['size', 'dim']),
      { label: T.add, icon: 'plus', fn: add },
      { label: T.copy, icon: 'copy', fn: copyNote, disabled: !has },
      { label: T.del, icon: 'trash', fn: () => remove(curId), disabled: !has && !notes.some((n) => n.id === curId) },
      { sep: true },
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

  /* ── 7. Панель слева: на месте списка «Недавние» (место и режим — feat/nav-notes.js). Второй вид того же хранилища, что окно:
     своя открытая заметка (dnotes.side в chrome.storage.local — одна во всех чатах и вкладках), запись — тем же commit,
     правка здесь сразу видна в окне и наоборот (sideFresh / fromOtherTab), другая вкладка — через onStore. Esc — уйти из
     поля (панель остаётся).
     (снимок 66): ☰ убран, с ним и «+» (и ⌥N здесь): без списка новая заметка уводила бы прежнюю туда,
     куда из панели не вернуться. Панель — одно постоянное поле («всегда с тем же самым содержимым»); другая заметка — в
     окне (список, «+», ⌥N; «Все заметки» в меню панели), его «В левую панель» кладёт её сюда.
     (снимок 78): сверху — серый заголовок, «Текст | Список» ушёл в своё меню панели (правая
     кнопка или «…» справа от заголовка; раньше правая кнопка давала меню claude.ai «Новая сессия…»): вид, размер и яркость
     текста — ряды кнопок, как «Размер» и «Яркость» в меню номера скрина. Шрифт — как у строк «Создать», «Поиск»
     (семейство и толщина — от левой панели, размер — --df-row-font, «Обычный»); выбор — в darhanio.notes.set (sideFs,
     sideDim), окно его не трогает.
     ~09:45: заголовок — своё поле (titleField), а не первая строка; не указан — не выводится. */
  const SIDE = 'dnotes.side';
  let sv = null;
  function sideFresh() {
    if (!sv) return;
    const n = notes.find((x) => x.id === sv.cur);
    if (!n && sv.at && !sv.dirty) { sidePick(sorted()[0]?.id || '', { keepFocus: true }); return; } // удалили в окне или другой вкладке
    if (n && !sv.dirty && sv.ta.value !== n.text) {
      const a = sv.ta.selectionStart, b = sv.ta.selectionEnd;
      sv.ta.value = n.text;
      sv.ta.setSelectionRange(Math.min(a, n.text.length), Math.min(b, n.text.length));
    }
    if (n && !sv.dirty && sv.tt.value !== (n.title || '')) sv.tt.value = n.title || '';
    if (n && !sv.dirty) sv.at = n.at;
    sv.lv.sync();
  }
  function sideFlush() {
    if (!sv) return;
    clearTimeout(sv.t);
    if (!sv.dirty) return;
    sv.dirty = false;
    const r = commit(sv.cur, sv.ta.value, sv.at, sv.tt.value);
    sv.at = r.at;
    if (r.back != null) { sv.ta.value = r.back; sv.tt.value = r.backT; sv.lv.sync(true); }
    if (r.wrote) fromOtherTab(); // окно с той же заметкой — сразу
  }
  function sidePick(id, { keepFocus = false } = {}) {
    if (!sv) return;
    sideFlush();
    const old = notes.find((x) => x.id === sv.cur);
    sv.cur = id || newId();
    // Ушли с пустой — не храним (как в окне), если её не держит окно.
    if (old && old.id !== sv.cur && !(win && old.id === curId) && bare(old)) { notes = notes.filter((x) => x !== old); dropNote(old); drawList(); }
    const n = notes.find((x) => x.id === sv.cur);
    sv.ta.value = n ? n.text : '';
    sv.tt.value = n?.title || '';
    sv.at = n ? n.at : 0;
    sv.dirty = false;
    sv.lv.sync(true);
    csDo((st) => st.set({ [SIDE]: sv.cur }));
    if (!keepFocus) sv.lv.focus();
  }
  function sideLook() {
    if (!sv) return;
    sv.root.dataset.fs = ['s', 'l'].includes(set.sideFs) ? set.sideFs : 'm';
    sv.root.dataset.dim = String([70, 40].includes(set.sideDim) ? set.sideDim : 100);
  }
  function sideMenu(x, y) {
    if (!sv) return null;
    return X.menu(x, y, [
      ...looks(() => sv?.lv, () => szOf(set.sideFs), () => dimOf(set.sideDim), ['sideFs', 'sideDim']),
      ...(sv.items?.() || []), // пункты места панели (feat/nav-notes.js: «Показывать автоматически»)
      { label: T.all, icon: 'burger', fn: () => open() },
    ], sv.root);
  }
  function side(host, sig, opts = {}) {
    X.style('ext/notes.css');
    sv?.ac.abort();
    const ac = new AbortController(), s2 = AbortSignal.any([X.signal, sig, ac.signal]);
    const root = el('div', 'eo-notes');
    root.dataset.side = '';
    const bar = el('div', 'eo-notes-bar');
    /* «…» — как в панели над полем (build, dock): повторное нажатие закрывает меню, aria-expanded — открыто ли; снизу места
       нет — меню над кнопкой. */
    const more = el('button', 'eo-notes-ib', { type: 'button', title: T.menu, 'aria-label': T.menu, 'aria-haspopup': 'menu', 'aria-expanded': 'false' });
    more.append(X.icon('more', 15));
    more.addEventListener('pointerdown', (e) => e.preventDefault(), { signal: s2 });
    more.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const was = document.querySelector('.eo-xw-ctx');
      if (was?.eoToggle === more) { was.remove(); return; }
      fromBtn(more);
      const r = more.getBoundingClientRect();
      const m = sideMenu(r.left, r.bottom + 4);
      const mr = m?.getBoundingClientRect();
      if (mr && mr.top < r.bottom && mr.bottom > r.top) m.style.top = `${Math.max(8, r.top - 4 - mr.height)}px`;
      if (m) { m.eoToggle = more; more.setAttribute('aria-expanded', 'true'); m.eoOnClose = () => more.setAttribute('aria-expanded', 'false'); }
    }, { signal: s2 });
    const main = el('div', 'eo-notes-main');
    const ta = el('textarea', 'eo-notes-ta', { 'aria-label': T.text, placeholder: T.ph, spellcheck: 'true' });
    main.append(ta);
    const onIn = () => { if (!sv) return; sv.dirty = true; clearTimeout(sv.t); sv.t = setTimeout(sideFlush, SAVE_MS); };
    const lv2 = listView(main, ta, onIn, s2);
    const tt = titleField(lv2, ta, onIn, s2);
    bar.append(tt, more);
    root.append(bar, main);
    host.append(root);
    sv = { root, ta, tt, lv: lv2, cur: '', at: 0, dirty: false, t: 0, ac, items: opts.items };
    sideLook();
    ta.readOnly = tt.readOnly = true;
    ready.then(async () => {
      if (s2.aborted) return;
      let want = opts.id || '';
      if (!want) want = (await csDo((st) => st.get(SIDE)))?.[SIDE] || '';
      if (s2.aborted || sv?.ac !== ac) return;
      ta.readOnly = tt.readOnly = false;
      const has = (x) => !!x && notes.some((n) => n.id === x);
      sidePick(opts.id || (has(want) ? want : has(lastCur) ? lastCur : sorted()[0]?.id || ''), { keepFocus: !opts.focus });
    });
    ta.addEventListener('input', onIn, { signal: s2 });
    root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget)) sideFlush(); }, { signal: s2 });
    // Правая кнопка — своё меню, не меню левой панели claude.ai; с Shift или Option — меню Chrome (правило 13 docs/STANDART.md).
    root.addEventListener('contextmenu', (e) => { if (e.shiftKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); sideMenu(e.clientX, e.clientY); }, { signal: s2 });
    root.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      e.stopPropagation(); // клавиши панели — ей: claude.ai и наши общие сочетания их не видят
      if (e.key === 'Escape') { e.preventDefault(); document.activeElement?.blur(); }
    }, { signal: s2 });
    addEventListener('pagehide', sideFlush, { signal: s2 });
    addEventListener('storage', (e) => { if (e.key === SET_KEY) { set = { ...DEF, ...readJson(SET_KEY, {}) }; sideLook(); } }, { signal: s2 });
    s2.addEventListener('abort', () => { sideFlush(); if (sv?.ac === ac) sv = null; });
    return { pick: (id) => sidePick(id), focus: () => { if (sv?.ac === ac) sv.lv.focus(); }, close: () => ac.abort() };
  }
  // «В левую панель» в шапке окна: эта заметка — в панель слева (feat/nav-notes.js включит её на месте «Недавних»), окно закрыть.
  function toSide() {
    flush();
    const id = notes.some((n) => n.id === curId) ? curId : '';
    if (id) csDo((st) => st.set({ [SIDE]: id }));
    win?.close();
    if (sv) { if (id) sidePick(id); else sv.lv.focus(); }
    document.dispatchEvent(new CustomEvent('darhanio:notes-side', { detail: { id } }));
  }

  X.register(ID, { open, dock, side, close: () => win?.close(), test: { notes: () => sorted(), flush, cl: { isList, parseList, buildList, toList, unList, markItem, blank, nameOf } } });
})();
