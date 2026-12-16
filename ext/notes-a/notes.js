// ext/notes-a/notes.js — заметки, версия A: виджет в левой панели. Список, редактор и напоминания занимают одно место.
// Опоры: DarhanioExt, ext/notes-format.js, ext/notes-a/notes-files.js, chrome.storage.local, localStorage (резервная копия текста).
// Зовут: feat/nav-notes.js через extLoad('notes-a') — когда активна версия A (darhanio.notes.ver).
// Отдаёт: side(host, signal, opts), open() для прежних вызовов, test для юнит-тестов.
// Почему так: dnote:<id> остаётся общим для всех чатов. at — правка, created — создание новой заметки.
//   Пустой title не хранится. У старой заметки без created имя в списке по-прежнему из первой строки.
//   Расписание drem: ведёт фон, у пунктов чек-листа есть устойчивые itemIds. Фон не переписывает текст.
// Камни: копия darhanio.note.<id> переживает переустановку и отказ chrome.storage. Перед уходом с карточки
//   дописываем последние 300 мс. Одновременные правки двух вкладок сохраняем обе.
// Проверка: node tools/test/unit/run.js zametki, tools/test/zones/rasshireniya/zametki.js.
(() => {
  const X = globalThis.DarhanioExt;
  if (!X) return;
  const Files = globalThis.DarhanioNoteFilesA;
  const uploads = new Map(); // Пока байты пишутся, пустой пункт тоже нужно сохранить при уходе.
  const ID = 'notes-a';
  /* Две версии
     могут быть загружены разом; live — эта версия на экране (side() до close() модуля). Неактивная ничего не пишет
     (ТЗ §3.2.7): слушатель chrome.storage только обновляет память. */
  let live = false;
  // r20-hvosty: язык — в момент показа, а не при загрузке: claude.ai меняет его без перезагрузки страницы.
  const ru = () => X.ru();
  const LOC = () => (ru() ? 'ru-RU' : 'en-US');
  const RU = {
    title: 'Заметки', add: 'Новая заметка', addK: 'Новая заметка (⌥N)', search: 'Поиск', del: 'Удалить заметку',
    deleted: 'Заметка удалена', copy: 'Копировать заметку', copied: 'Скопировано', empty: 'Пустая заметка', ph: 'Пишите — сохранится само.\nНастройки — правой кнопкой.',
    none: 'Ничего не нашлось', clear: 'Очистить поиск', noNotes: 'Пока нет заметок', font: 'Шрифт', text: 'Текст заметки',
    listBtn: 'Список заметок', copy1: 'Копировать', back: 'Назад', file: 'Файл заметок…', restore: 'Восстановить из файла…',
    fileAt: 'Файл заметок', restored: 'Восстановлено заметок', fail: 'Не вышло', check: 'Чек-лист', asText: 'Текст', asList: 'Список',
    item: 'Пункт', mark: 'Отметить', vw: 'Вид', size: 'Размер', dim: 'Яркость', szS: 'Малый', szM: 'Обычный', szL: 'Крупный',
    rename: 'Изменить имя', name: 'Имя заметки', done: 'Сделано', remind: 'Напомнить о заметке',
    remindItem: 'Напомнить о пункте', edit: 'Изменить напоминание', upcoming: 'Напоминания', noReminders: 'Ближайших напоминаний нет',
    reminder: 'Напоминание', date: 'Дата', time: 'Время', repeat: 'Повтор', once: 'Один раз', daily: 'Каждый день',
    weekdays: 'По будням', weekly: 'Раз в неделю', remove: 'Снять напоминание', save: 'Сохранить', read: 'Прочитано',
    future: 'Выберите будущее время', monday: 'Первый раз в понедельник', due: 'Пора', next: 'Ближайшие',
    noAlerts: 'Уведомления Chrome недоступны. Напоминания видны только здесь.', noAlarm: 'Фоновые напоминания недоступны в этой сборке.',
    error: 'Напоминание не сохранено. Попробуйте ещё раз.', needText: 'Сначала напишите заметку', needItem: 'Сначала заполните пункт',
  };
  const EN = {
    title: 'Notes', add: 'New note', addK: 'New note (⌥N)', search: 'Search', del: 'Delete note', deleted: 'Note deleted',
    copy: 'Copy note', copied: 'Copied', empty: 'Empty note', ph: 'Type — it saves itself.\nSettings — right-click.', none: 'Nothing found', clear: 'Clear search',
    noNotes: 'No notes yet', font: 'Font', text: 'Note text', listBtn: 'Notes list', copy1: 'Copy', back: 'Back', file: 'Notes file…',
    restore: 'Restore from file…', fileAt: 'Notes file', restored: 'Notes restored', fail: 'Failed', check: 'Checklist',
    asText: 'Text', asList: 'List', item: 'Item', mark: 'Check off', vw: 'View', size: 'Size', dim: 'Brightness',
    szS: 'Small', szM: 'Default', szL: 'Large', rename: 'Rename', name: 'Note name', done: 'Done',
    remind: 'Remind me', remindItem: 'Remind about item', edit: 'Edit reminder', upcoming: 'Reminders',
    noReminders: 'No upcoming reminders', reminder: 'Reminder', date: 'Date', time: 'Time', repeat: 'Repeat', once: 'Once',
    daily: 'Every day', weekdays: 'Weekdays', weekly: 'Weekly', remove: 'Remove reminder', save: 'Save', read: 'Mark as read',
    future: 'Choose a future time', monday: 'First reminder on Monday', due: 'Due', next: 'Upcoming',
    noAlerts: 'Chrome notifications are unavailable. Reminders only appear here.', noAlarm: 'Background reminders are unavailable in this build.',
    error: 'Reminder not saved. Try again.', needText: 'Write a note first', needItem: 'Fill in the item first',
  };
  const T = new Proxy(RU, { get: (o, k) => X.t(RU[k], EN[k]) });

  // ── 1. Хранилище ──
  const KEY = 'darhanio.notes';
  const CUR_KEY = 'darhanio.notes.cur';
  const SET_KEY = 'darhanio.notes.set';
  const SIDE = 'dnotes.side', REM = 'drem:';
  const reminders = new Map();
  const DEF = { font: 'system', doneOpen: false };
  // Общий слой ext/notes-format.js: хранилище страницы (отказало — d), разбор и склейка записи (§3.2.1).
  const { ls: LS, okNote, norm } = globalThis.DarhanioNoteFormat;
  const readJson = (k, d) => LS((s) => JSON.parse(s.getItem(k) || 'null') ?? d, d);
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
  const putNote = (n, extra = {}) => {
    const copied = copyPut(n), bad = () => { if (!copied) failed(); };
    // r17-hranenie: отказ по квоте — ещё и сторожу (точка «что-то слетело»), даже если копия в localStorage легла.
    const k = NK(n.id), say = (e) => X.storeFail?.(k, e);
    try {
      const st = cs();
      if (st) return st.set({ [k]: norm(n), ...extra }).then(() => { say(null); return true; }, (e) => { say(e); bad(); return false; });
    } catch (e) { say(e); }
    bad();
    return Promise.resolve(false);
  };
  const csDo = (f) => { try { const st = cs(); return st ? f(st).catch(() => null) : null; } catch { return null; } };
  // Удаляем из обоих мест, только если там не лежит текст свежее нашего: пустая заметка в памяти этой вкладки не сотрёт
  // текст, который другая вкладка записала мгновением раньше (он придёт сюда событием и вернётся в список).
  const fresher = (h, n) => okNote(h) && !!(h.text.trim() || h.title?.trim() || h.files?.length) && (+h.at || 0) > n.at;
  const dropNote = (n) => {
    LS((s) => { if (!fresher(readJson(CP + n.id, null), n)) s.removeItem(CP + n.id); });
    csDo(async (st) => { const k = NK(n.id); if (!fresher((await st.get(k))[k], n)) await st.remove(k); });
  };
  /* Три места — chrome.storage, копия, прежний darhanio.notes (до chrome.storage) — сводим по id, свежее at; чего в
     месте нет или там старее — дописываем. Отказ любого места не роняет остальные: раньше переполненный chrome.storage
     бросал на переносе, и окно открывалось пустым («Пустая заметка»), хотя текст лежал на месте. Прежний ключ убираем,
     только когда всё из него легло в копию. */
  async function load() {
    const map = new Map(), take = (n) => { const h = map.get(n.id); if (!h || h.at < n.at) map.set(n.id, n); };
    const st = cs(), prim = new Map();
    let stOk = false, sideId = '';
    if (st) {
      try {
        const keys = (await (st.getKeys ? st.getKeys() : st.get(null).then(Object.keys))).filter((k) => k.startsWith('dnote:') || k.startsWith(REM));
        const got = await st.get([...keys, 'dnotes.cur', SIDE]);
        for (const k of keys) {
          if (k.startsWith(REM) && got[k]) reminders.set(k, got[k]);
          else if (okNote(got[k])) prim.set(got[k].id, norm(got[k]));
        }
        sideId = got[SIDE];
        lastCur = got['dnotes.cur'] || '';
        stOk = true;
      } catch { stOk = false; }
    }
    const copy = new Map(copyAll().map((n) => [n.id, n])), old = readNotes();
    prim.forEach(take);
    copy.forEach(take);
    old.forEach(take);
    const oldCur = readJson(CUR_KEY, '');
    if (map.has(sideId)) lastCur = sideId;
    else if (!map.has(lastCur) && typeof oldCur === 'string') lastCur = oldCur;
    notes = [...map.values()];
    let copied = true;
    for (const n of notes) if (!((copy.get(n.id)?.at ?? -1) >= n.at)) copied = copyPut(n) && copied;
    if (old.length && copied) LS((s) => s.removeItem(KEY)); // нет ключа — события storage нет
    if (!stOk) return;
    const put = {};
    for (const n of notes) if (!((prim.get(n.id)?.at ?? -1) >= n.at)) put[NK(n.id)] = n;
    // Хранилище расширения было пустым (переустановка), заметки вернулись из копии — фону не звать «Восстановить из
    // файла…» (bg/disk.js dnotes.back; paket4 §1.3, хвост 2). Ключ пишет сам фон (ТЗ §3.2.6) — до записи заметок,
    // чтобы файл заметок (через 3 с после dnote:*) уже видел его. Фон старый или спит — мимо, как раньше без ключа.
    if (!prim.size && Object.keys(put).length) await Promise.resolve().then(() => chrome.runtime.sendMessage({ type: 'darhanio:notes-back' })).catch(() => null);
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
    for (const [k, { newValue: v, oldValue: old }] of Object.entries(ch)) {
      if (k === SIDE) { lastCur = v || ''; continue; }
      if (live && k === 'dnotes.file' && v?.restore && !old?.restore) fileHint(v);
      if (k.startsWith(REM)) {
        if (v) reminders.set(k, v); else reminders.delete(k);
        hit = true;
        continue;
      }
      if (!k.startsWith('dnote:')) continue;
      const id = k.slice(6), i = notes.findIndex((n) => n.id === id);
      if (!okNote(v)) {
        // Эхо записи до удаления могло заново создать копию. Бережём более свежий текст другой вкладки.
        if (okNote(old)) {
          if (i >= 0 && notes[i].at > old.at) continue;
          if (live) LS((s) => { if (!fresher(readJson(CP + id, null), old)) s.removeItem(CP + id); });
        }
        if (i >= 0) { notes.splice(i, 1); hit = true; }
        continue;
      }
      if (i >= 0 && notes[i].at > (+v.at || 0)) continue;
      const n = norm(v);
      if (i >= 0) notes[i] = n; else notes.push(n);
      if (live && !fresher(readJson(CP + id, null), n)) copyPut(n);
      hit = true;
    }
    if (hit) view?.refresh();
  };
  const sub = (on) => { try { chrome.storage.onChanged[on ? 'addListener' : 'removeListener'](onStore); return true; } catch { return false; } };
  if (sub(true)) X.signal?.addEventListener('abort', () => sub(false));
  const readSet = () => ({ ...DEF, ...readJson(SET_KEY, {}) });
  let view = null, set = readSet();
  const szOf = (v) => (v === 's' || v === 'l' ? v : 'm');
  const dimOf = (v) => (v === 70 || v === 40 ? v : 100);
  const putSet = (v) => { set = { ...set, ...v }; LS((s) => s.setItem(SET_KEY, JSON.stringify(set))); view?.look(); };
  const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const sorted = () => [...notes].sort((a, b) => b.at - a.at || (b.created || 0) - (a.created || 0));
  /* Чек-лист: в тексте заметки — простая
     разметка «- [ ] пункт» / «- [x] пункт», её же читают панель слева и файл notes.md. Заметка — чек-лист, если все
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
  // При переключении на текст напоминание остаётся у строки. При вставке или удалении в середине
  // сохраняем обе неизменные части. Пустые строки при обратном переходе в чек-лист не считаются.
  function textIds(n, text) {
    if (!n?.itemIds) return undefined;
    if (text === n.text) return n.itemIds;
    const old = parseList(n.text).map(({ text }, i) => ({ text, id: n.itemIds[i] })).filter((v) => v.text.trim());
    const lines = parseList(text);
    let a = 0, b = old.length, c = lines.length;
    while (a < b && a < c && old[a].text === lines[a].text) a++;
    while (b > a && c > a && old[b - 1].text === lines[c - 1].text) { b--; c--; }
    return lines.map((_, i) => (i >= c ? old[i - c + b]?.id : i < b ? old[i]?.id : null) || newId());
  }
  const blank = (t) => !t.split('\n').map(plain).join('').trim(); // пустая — и чек-лист из одних пустых пунктов
  const firstLine = (n) => (n.text.split('\n').map(plain).find((l) => l.trim()) || '').trim() || n.files?.[0]?.name || '';
  let formats;
  const stamp = (at) => {
    const loc = LOC();
    if (formats?.loc !== loc) formats = {
      loc, date: new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long' }),
      time: new Intl.DateTimeFormat(loc, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
    };
    const d = new Date(at);
    // EN — «December 13, 05:38»: без запятой дата и время в английском сливаются (r29); RU — «13 декабря 05:38».
    return Number.isFinite(+d) ? formats.date.format(d) + (loc === 'ru-RU' ? ' ' : ', ') + formats.time.format(d) : '';
  };
  const nameOf = (n) => (n.title || '').trim() || (n.created ? stamp(n.created) : firstLine(n));
  const bare = (n) => !n.files?.length && blank(n.text) && !(n.title || '').trim();
  const find = (id) => notes.find((n) => n.id === id);
  const forNote = (id) => [...reminders.values()].filter((r) => r.note === id);
  const reminder = (note, item = '') => forNote(note).find((r) => r.item === item);

  // ── 2. Чек-лист ──
  const el = (tag, cls, attrs = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  /* Вид чек-листа над полем: поле остаётся хранилищем текста вида — пункты пишут в него
     и зовут onInput, как набор с клавиатуры. Пункт — квадратик и текст (contenteditable plaintext-only: длинный пункт
     переносится); щелчок по квадратику — отметить (зачёркнуто, бледно); Enter — новый пункт с места курсора; Backspace
     в пустом — удалить пункт, в начале непустого — склеить с прежним; ↑↓ на краю пункта — соседний. Идентификатор пункта остаётся с его строкой,
     когда выше добавили или удалили другой пункт. */
  function listView(main, field, onInput, sig) {
    const box = el('div', 'eo-notes-ck', { role: 'list', 'aria-label': T.check, 'data-eo-shots': '' });
    main.append(box);
    // В DOM и в тексте всегда исходный порядок. CSS уводит выполненное за кнопку, поэтому при возврате
    // даже после перезагрузки не приходится угадывать прежнее место, переставлять itemIds и вложения.
    const done = el('button', 'eo-notes-done', { type: 'button' });
    const count = el('span');
    done.append(X.icon('left', 12), count);
    done.addEventListener('click', () => putSet({ doneOpen: !set.doneOpen }), { signal: sig });
    const rows = () => [...box.children].filter((r) => r !== done);
    const checked = (r) => r.hasAttribute('data-done');
    const active = () => rows().filter((r) => !checked(r));
    const visible = () => [...active(), ...rows().filter((r) => checked(r) && !r.hidden)];
    const merged = new Map();
    function fold() {
      const finished = rows().filter(checked);
      done.hidden = !finished.length;
      done.setAttribute('aria-expanded', String(!!set.doneOpen));
      count.textContent = `${T.done} (${finished.length})`;
      for (const r of finished) r.hidden = !set.doneOpen;
    }
    const put = (t) => { field.value = t; onInput(); };
    const domText = () => buildList(rows().map((r) => ({ done: r.hasAttribute('data-done'), text: r.lastChild.textContent.replace(/\n/g, ' ') })));
    const save = () => put(domText());
    function join(from, into) {
      // Между склеиваемыми строками могут быть скрытые пункты со своими файлами.
      merged.set(from.dataset.item, into.dataset.item);
      from.remove();
      save();
      fold();
    }
    const row = (it, id = newId()) => {
      const r = el('div', 'eo-notes-ci', { role: 'listitem' });
      r.dataset.item = id;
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
    const render = (ids) => {
      merged.clear();
      const items = parseList(field.value);
      if (!items.length) items.push({ done: false, text: '' });
      box.replaceChildren(done, ...items.map((it, i) => row(it, ids?.[i])));
      fold();
    };
    // Все пункты выполнены. Создаём новую строку только по нажатию на свободное место или при вставке файла.
    function target() {
      const r = active().at(-1);
      if (r) return r;
      const n = row({ done: false, text: '' });
      box.append(n);
      save();
      return n;
    }
    let on = false;
    const v = {
      get on() { return on; },
      /* Заметка — чек-лист? Пункты перерисовываем, когда текст поля разошёлся с ними (правка в другом виде или вкладке —
         поле меняют, только пока здесь не набирают), курсор — в тот же пункт; force — выбрали другую заметку. */
      rows, visible, target, fold, merged,
      ids: () => rows().map((r) => r.dataset.item),
      sync(force, ids) {
        on = isList(field.value);
        main.toggleAttribute('data-list', on);
        if (!on) return;
        if (!force && domText() === buildList(parseList(field.value))) {
          // Другая вкладка привязала напоминание к старому чек-листу, текст мог не измениться.
          if (ids) rows().forEach((r, i) => { if (ids[i]) r.dataset.item = ids[i]; });
          return;
        }
        const tx = force ? null : document.activeElement?.closest?.('.eo-notes-ct');
        const ri = tx && box.contains(tx) ? rows().indexOf(tx.parentElement) : -1, at = ri >= 0 ? caret(tx) : -1;
        render(ids);
        const r = ri >= 0 ? rows()[Math.min(ri, rows().length - 1)] : null;
        if (r && !r.hidden) place(r.lastChild, Math.max(0, at));
      },
      toggle(want, ids) {
        if (want !== on) { put(want ? toList(field.value) : unList(field.value)); v.sync(true, ids); }
        v.focus();
      },
      focus() {
        if (on) { const tx = active().at(-1)?.lastChild; if (tx) place(tx, tx.textContent.length); else done.focus(); return; }
        field.focus({ preventScroll: true });
        field.setSelectionRange(field.value.length, field.value.length);
      },
      top() {
        if (on) { const tx = active()[0]?.lastChild; if (tx) place(tx, 0); else done.focus(); return; }
        field.focus({ preventScroll: true });
        field.setSelectionRange(0, 0);
        field.scrollTop = 0;
      },
      reveal(id) {
        const r = rows().find((x) => x.dataset.item === id);
        if (r?.hidden) putSet({ doneOpen: true });
        r?.lastChild.focus();
      },
    };
    box.addEventListener('pointerdown', (e) => { if (e.target.closest('.eo-notes-cb')) e.preventDefault(); }, { signal: sig }); // фокус остаётся в пункте
    box.addEventListener('click', (e) => {
      const cb = e.target.closest('.eo-notes-cb');
      if (!cb) { if (e.target === box) { target(); v.focus(); } return; }
      e.preventDefault();
      const r = cb.parentElement, d = !r.hasAttribute('data-done');
      const focused = r.contains(document.activeElement);
      r.toggleAttribute('data-done', d);
      r.hidden = false;
      cb.setAttribute('aria-checked', String(d));
      put(markItem(field.value, rows().indexOf(r)));
      fold();
      if (focused && r.hidden) {
        const all = rows(), i = all.indexOf(r);
        const near = all.slice(i + 1).find((x) => !x.hidden) || active().at(-1);
        (near?.lastChild || done).focus({ preventScroll: true });
      }
    }, { signal: sig });
    box.addEventListener('input', save, { signal: sig });
    box.addEventListener('paste', (e) => {
      if (e.defaultPrevented) return; // файлы уже забрал обработчик снимков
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
      fold();
      if (!last.hidden) place(lt, k);
    }, { signal: sig });
    box.addEventListener('keydown', (e) => {
      const tx = e.target.closest?.('.eo-notes-ct');
      if (!tx || e.isComposing || e.metaKey || e.ctrlKey || e.altKey
        || !['Enter', 'Backspace', 'Delete', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      const r = tx.parentElement;
      // Склейка не переходит через раздел «Сделано», даже если он раскрыт.
      const group = rows().filter((x) => checked(x) === checked(r)), i = group.indexOf(r);
      const prev = group[i - 1], next = group[i + 1];
      const at = caret(tx), len = tx.textContent.length, flat = getSelection().isCollapsed;
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const t = tx.textContent, p = at < 0 ? t.length : at;
        // В начале пункта вставляем пустой перед ним. У текста остаются его отметка и напоминание.
        if (p === 0 && len) { r.before(row({ done: false, text: '' })); save(); place(tx, 0); return; }
        tx.textContent = t.slice(0, p);
        const n = row({ done: false, text: t.slice(p) });
        r.after(n);
        save();
        place(n.lastChild, 0);
      } else if (e.key === 'Backspace' && flat && at === 0 && (prev || (!len && next))) {
        e.preventDefault();
        if (!len) { join(r, prev || next); if (prev) place(prev.lastChild, prev.lastChild.textContent.length); else place(next.lastChild, 0); return; }
        const pt = prev.lastChild, k = pt.textContent.length;
        if (!k) { join(prev, r); place(tx, 0); return; }
        pt.textContent += tx.textContent;
        join(r, prev);
        place(pt, k);
      } else if (e.key === 'Delete' && flat && at === len && next) {
        e.preventDefault();
        if (!len) { join(r, next); place(next.lastChild, 0); return; }
        tx.textContent += next.lastChild.textContent;
        join(next, r);
        place(tx, len);
      } else if (!e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        const sequence = visible(), up = e.key === 'ArrowUp';
        const adjacent = sequence[sequence.indexOf(r) + (up ? -1 : 1)];
        if (!adjacent || !edge(tx, up, at)) return;
        e.preventDefault();
        place(adjacent.lastChild, Math.min(at, adjacent.lastChild.textContent.length));
      }
    }, { signal: sig });
    return v;
  }

  /* Файл на диске (фон, bg/disk.js «Заметки на диске»): «Файл заметок…» — показать его в Finder; нет права «Загрузки» —
     фон откроет окошко notesfile.html с кнопкой «Разрешить». «Восстановить из файла…» — выбрать notes.md, фон разберёт
     и сольёт по id (свежее at); новые заметки придут сюда через chrome.storage.onChanged. Фон не ответил — тихо мимо. */
  const ask = async (msg) => { try { return await chrome.runtime.sendMessage(msg); } catch { return null; } };
  function fileHint(f) {
    const name = f.path.split(/[\\/]/).pop();
    X.toast(ru() ? `Новая копия — ${name}. Чтобы вернуть старые заметки, выберите «${T.restore}» и откройте ${f.restore}.`
      : `New copy saved as ${name}. To recover older notes, choose “${T.restore}” and open ${f.restore}.`, 8000);
  }
  async function fileShow() {
    const r = await ask({ type: 'darhanio:notes-file', lang: ru() ? 'ru' : 'en', theme: (document.documentElement.dataset.eoTheme || document.documentElement.dataset.mode) === 'light' ? 'light' : 'dark' });
    if (r?.restore) return fileHint(r);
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

  function lineVal(line, calcT) {
    if (!calcT) return null;
    const s = line.trim().replace(/\s*=\s*$/, '');
    if (!s || s.length > 160 || /\d\s*:\s*\d/.test(s) || /^\+\d/.test(s) || /^\d{1,4}[.\-/]\d{1,2}[.\-/]\d{1,4}$/.test(s)) return null;
    let e = s.replace(/([\d)%])\s*[xх]\s*(?=[\d(√])/gi, '$1×');
    if (/[a-zа-яё]/i.test(e.replace(/sqrt|pi/gi, ''))) { e = calcT.words(e); if (!e) return null; }
    if (!/[\d)%π]\s*[+\-−–×*·÷/^]\s*[\d(√π]|\d\s*%|√/.test(e)) return null; // нет действия — не задача
    try { const v = calcT.evaluate(e); return Number.isFinite(v) ? v : null; } catch { return null; }
  }

  const SAVE_MS = 300;
  const send = (op, fields = {}) => ask({ type: 'darhanio:notes-reminder', op, ...fields });
  const textEl = (tag, cls, text) => { const e = el(tag, cls); e.textContent = text; return e; };
  const button = (cls, icon, label, fn) => {
    const b = el('button', cls, { type: 'button', 'aria-label': label, 'data-eo-tip': label });
    if (icon) b.append(X.icon(icon, 16)); else b.textContent = label;
    // Кнопки списка живут до перерисовки списка, постоянные — до удаления карточки.
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
    return b;
  };
  const hint = (b, label) => { b.setAttribute('aria-label', label); b.dataset.eoTip = label; };
  const itemText = (n, id) => parseList(n.text)[n.itemIds?.indexOf(id)]?.text.trim() || n.files?.find((f) => f.item === id)?.name || '';
  const subject = (n, r) => (r.item ? itemText(n, r.item) : n.title?.trim() || firstLine(n)) || nameOf(n) || T.empty;
  const timeOf = (r) => `${stamp(r.at || r.fired)} · ${T[r.repeat]}`;
  const dataText = (cls, s) => { const node = textEl('span', cls, s); node.translate = false; node.title = s; return node; };

  // ── 3. Одна карточка на месте свёрнутых «Недавних». Шапка у всех экранов одной высоты. ──
  function side(host, signal, opts = {}) {
    view?.close();
    live = true;
    host.setAttribute('data-notes-ver', 'a'); // CSS версии — только под этим корнем: обе загружены — не задевают друг друга
    set = readSet(); // пока карточка закрыта, слушателя storage у модуля нет (r-d-settings)
    X.style('ext/notes-a/notes.css');
    const ac = new AbortController(), sig = AbortSignal.any([signal, X.signal, ac.signal]);
    const on = (element, event, fn) => element.addEventListener(event, fn, { signal: sig });
    let cur = '', base = 0, created = 0, dirty = false, timer = 0, saving = Promise.resolve(true);
    let screen = 'editor', previous = 'editor', scroll = 0, selected = '', editing = false;
    let calcT = null, resRaf = 0, menu = null;
    const root = el('div', 'eo-notes', { 'data-side': '', role: 'region', 'aria-label': T.title });
    const bar = el('div', 'eo-notes-bar');
    const rename = button('eo-notes-ib eo-notes-rename', 'burger', T.rename, editName);
    const back = button('eo-notes-ib eo-notes-back', 'left', T.listBtn, goBack);
    const caption = el('span', 'eo-notes-caption');
    caption.translate = false;
    const tt = el('input', 'eo-notes-tt', { type: 'text', 'aria-label': T.name, autocomplete: 'off', maxlength: '200' });
    const search = el('div', 'eo-notes-q');
    const q = el('input', 'eo-notes-qi', { type: 'search', 'aria-label': T.search, placeholder: T.search, autocomplete: 'off' });
    search.append(X.icon('search', 14), q);
    const bell = button('eo-notes-ib eo-notes-bell', 'noteBell', T.remind, () => {
      if (screen === 'list') show('agenda');
      else editReminder(cur);
    });
    const add = button('eo-notes-ib eo-notes-add', 'plus', T.addK, newNote);
    bar.append(rename, caption, tt, back, search, bell, add);
    const main = el('div', 'eo-notes-main');
    const ta = el('textarea', 'eo-notes-ta', { 'aria-label': T.text, placeholder: T.ph, spellcheck: 'true', 'data-eo-shots': '' });
    const resEl = el('div', 'eo-notes-res', { 'aria-hidden': 'true' });
    const mir = el('div', 'eo-notes-mir', { 'aria-hidden': 'true', translate: 'no' });
    main.append(mir, ta, resEl);
    const lv = listView(main, ta, input, sig);
    const alert = el('div', 'eo-notes-alert', { role: 'status' });
    const list = el('div', 'eo-notes-list', { role: 'listbox', 'aria-label': T.listBtn });
    const agenda = el('div', 'eo-notes-agenda');
    const form = el('div', 'eo-notes-form');
    root.append(bar, alert, main, list, agenda, form);
    root.hidden = true;
    host.append(root);
    const attachments = Files.bind({
      root, main, ta, lv, signal: sig, viewer: opts.viewer, early: opts.early, editor: opts.editor, reserve, change: changeFiles,
      current: () => cur, inEditor: () => screen === 'editor', closed: ac.signal,
    });
    // Оба вида редактора принимают файлы сами (kit/paste.js). У снимка Dictatorik в буфере одновременно
    // PNG и путь для Терминала. Забираем байты до очереди чата (ovfTake, 1003), даже при полном поле.
    function pasteFiles(e) {
      if (screen !== 'editor' || !main.contains(e.target) || !e.target.closest?.('[data-eo-shots]')) return;
      const shots = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
      // Смешанную пачку сохраняем в исходном порядке, включая файлы других типов.
      const files = shots.length && shots.length === e.clipboardData.files.length ? shots : attachments.filesOf(e.clipboardData);
      if (!files.length) return; // обычный текст и путь без файла остаются текстом
      e.preventDefault();
      e.stopImmediatePropagation();
      attachments.attach(files, e.target.closest('.eo-notes-ci'));
    }
    // 1001: 1002 у paste и drop занят проверкой дубля снимка (feat/shot-dubl.js) — числа одного события не повторяются.
    if (opts.early) opts.early('paste', pasteFiles, 1001, { signal: sig });
    else main.addEventListener('paste', pasteFiles, { signal: sig, capture: true });

    function look() {
      root.dataset.fs = szOf(set.sideFs);
      root.dataset.dim = String(dimOf(set.sideDim));
      const font = X.fonts().find((f) => f.id === set.font);
      if (set.font === 'source') X.fontLoad();
      if (font && set.font !== 'system') root.style.setProperty('--notes-font', font.css);
      else root.style.removeProperty('--notes-font');
      if (lv.on) lv.fold();
      resLater();
    }
    function header() {
      const editor = screen === 'editor', inList = screen === 'list';
      rename.hidden = !editor;
      hint(rename, T.rename);
      back.hidden = inList;
      search.hidden = !inList;
      hint(back, editor ? T.listBtn : T.back);
      tt.hidden = !editor || !editing;
      caption.hidden = !tt.hidden || inList;
      tt.placeholder = stamp(created || base);
      caption.textContent = editor ? tt.value.trim() || tt.placeholder : screen === 'agenda' ? T.upcoming : T.reminder;
      caption.title = caption.textContent;
      bell.hidden = !(editor || inList);
      add.hidden = !(editor || inList);
      const r = editor && reminder(cur);
      bell.toggleAttribute('data-active', !!r);
      bell.toggleAttribute('data-due', inList && [...reminders.values()].some((x) => x.fired));
      hint(bell, inList ? T.upcoming : r ? timeOf(r) : T.remind);
    }
    function show(mode, focus = true) {
      if (screen === 'list') scroll = list.scrollTop;
      if (mode !== 'editor' && screen === 'editor') {
        finishName();
        flush();
        dropEmpty();
      }
      screen = root.dataset.screen = mode;
      list.hidden = mode !== 'list';
      main.hidden = mode !== 'editor';
      agenda.hidden = mode !== 'agenda';
      form.hidden = mode !== 'form';
      header();
      drawDue();
      if (mode === 'list') {
        selected = cur;
        drawList();
        list.scrollTop = scroll;
        reveal();
        if (focus) q.focus({ preventScroll: true });
      } else if (mode === 'agenda') {
        drawAgenda();
        if (focus) back.focus({ preventScroll: true });
      } else if (mode === 'editor') {
        if (focus) lv.focus();
        resLater();
      }
    }
    function goBack() {
      if (screen === 'form') { if (!form.hasAttribute('aria-busy')) show(previous); }
      else if (screen === 'list') pick(find(cur) ? cur : sorted()[0]?.id);
      else show('list');
    }
    function editName() {
      flush();
      editing = true;
      header();
      tt.focus({ preventScroll: true });
      tt.select();
    }
    function finishName(cancel = false) {
      if (!editing) return;
      editing = false;
      const old = find(cur)?.title || '';
      tt.value = cancel ? old : tt.value.trim();
      if (old !== tt.value) { input(); flush(); }
      header();
    }

    // ── 4. Пишем только текущую заметку. При конфликте сохраняем оба текста. ──
    function input() {
      dirty = true;
      clearTimeout(timer);
      timer = setTimeout(flush, SAVE_MS);
      resLater();
    }
    function flush(allowEmpty) {
      clearTimeout(timer);
      if (!dirty || !cur) return saving;
      dirty = false;
      const n = find(cur), text = ta.value, value = tt.value.trim() ? tt.value : '';
      if (allowEmpty !== true && !n && bare({ text, title: value })) return saving;
      const ids = lv.on ? lv.ids() : textIds(n, text);
      if (n && n.text === text && (n.title || '') === value && JSON.stringify(ids) === JSON.stringify(n.itemIds)) return saving;
      if (n && n.at > base && !bare(n)) {
        if (bare({ text, title: value })) { refresh(); return saving; }
        const twin = norm({ ...n, id: newId() });
        notes.push(twin);
        putNote(twin);
      }
      const files = Files.align(n, ids, lv.on, lv.merged);
      lv.merged.clear();
      const mine = norm({ ...n, id: cur, text, title: value, created, itemIds: ids, files, at: Math.max(Date.now(), (n?.at || 0) + 1) });
      if (n) notes[notes.indexOf(n)] = mine; else notes.push(mine);
      base = mine.at;
      saving = putNote(mine);
      if (files?.length) attachments.draw(files);
      if (screen === 'list') drawList();
      return saving;
    }
    function dropEmpty() {
      const n = find(cur);
      if (!n || !bare(n) || forNote(cur).length || uploads.has(cur)) return;
      notes.splice(notes.indexOf(n), 1);
      dropNote(n);
      base = 0;
    }
    // Сначала фиксируем идентификаторы строк. Даже если пользователь уже открыл другую заметку,
    // загрузка допишется в исходную. Удалённую карточку не воскрешаем.
    function reserve(row) {
      if (!lv.on && !ta.value) lv.toggle(true);
      const id = cur, item = lv.on ? (row || lv.target()).dataset.item : '';
      uploads.set(id, (uploads.get(id) || 0) + 1);
      dirty = true;
      flush(true);
      return { id, item, finish() {
        const left = uploads.get(id) - 1;
        if (left) uploads.set(id, left); else uploads.delete(id);
      } };
    }
    async function changeFiles(id, change) {
      if (view !== api) view?.flush();
      else if (id === cur) flush();
      const n = find(id);
      if (!n) return false;
      const files = change([...(n.files || [])], n);
      if (!files) return false;
      const next = norm({ ...n, files, at: Math.max(Date.now(), n.at + 1) });
      notes[notes.indexOf(n)] = next;
      if (view === api && cur === id) base = next.at;
      view?.refresh();
      const ok = await putNote(next);
      if (!ok && find(id) === next) {
        notes[notes.indexOf(next)] = n;
        copyPut(n);
        view?.refresh();
      }
      return ok;
    }
    function pick(id, focus = true) {
      finishName();
      flush();
      if (cur !== id) dropEmpty();
      const n = find(id);
      cur = lastCur = n?.id || newId();
      base = n?.at || 0;
      created = n ? n.created : Date.now();
      editing = dirty = false;
      tt.value = n?.title || '';
      ta.value = n?.text || '';
      ta.scrollTop = tt.scrollLeft = 0;
      lv.sync(true, n?.itemIds);
      drawItems();
      csDo((st) => st.set({ [SIDE]: cur }));
      show('editor', focus);
    }
    function newNote() {
      q.value = '';
      scroll = 0;
      pick();
    }
    function refresh() {
      if (!cur) return;
      const n = find(cur);
      if (!dirty && !n && base) {
        if (screen === 'editor') { pick(sorted()[0]?.id, false); return; }
        base = 0;
      }
      if (!dirty && n && (n.at !== base || ta.value !== n.text || (!editing && tt.value !== (n.title || '')))) {
        const a = ta.selectionStart, b = ta.selectionEnd;
        if (ta.value !== n.text) {
          ta.value = n.text;
          ta.setSelectionRange(Math.min(a, n.text.length), Math.min(b, n.text.length));
        }
        if (!editing && tt.value !== (n.title || '')) tt.value = n.title || '';
        created = n.created;
        base = n.at;
        lv.sync(false, n.itemIds);
        resLater();
      }
      header();
      drawDue();
      drawItems();
      if (screen === 'list') drawList();
      if (screen === 'agenda') drawAgenda();
    }
    function remove(id) {
      flush();
      const n = find(id);
      if (!n) return;
      const linked = Object.fromEntries([...reminders].filter(([, r]) => r.note === id));
      notes.splice(notes.indexOf(n), 1);
      dropNote(n);
      if (cur === id) base = 0;
      show('list');
      const undo = () => {
        if (find(id)) return;
        notes.push(n);
        putNote(n, linked);
        if (!sig.aborted) pick(id);
      };
      if (X.undo) X.undo(T.deleted, undo); else X.toast(T.deleted, 1600);
    }
    function copyNote(id) {
      const n = find(id);
      const h = (id === cur ? tt.value : n?.title || '').trim();
      const b = id === cur ? ta.value : n?.text || '', t = h && b.trim() ? `${h}\n${b}` : h || b;
      if (t.trim()) X.copyText(t, T.copied, 1200);
    }

    // ── 5. Поиск и возврат в ту же часть списка. Длинные строки обрезает CSS, данные не обрезаем. ──
    const rows = () => [...list.querySelectorAll('.eo-notes-it')];
    function reveal() {
      const it = rows().find((x) => x.dataset.id === selected);
      if (!it) return;
      const box = list.getBoundingClientRect(), r = it.getBoundingClientRect();
      if (r.top < box.top) list.scrollTop -= box.top - r.top;
      else if (r.bottom > box.bottom) list.scrollTop += r.bottom - box.bottom;
    }
    function drawList() {
      const query = q.value.trim().toLowerCase();
      const all = sorted().filter((n) => !bare(n) || forNote(n.id).length);
      const shown = query ? all.filter((n) => `${nameOf(n)}\n${n.text}\n${n.files?.map((f) => f.name).join('\n') || ''}`.toLowerCase().includes(query)) : all;
      if (!shown.some((n) => n.id === selected)) selected = shown[0]?.id || '';
      const top = list.scrollTop;
      list.replaceChildren(...shown.map((n) => {
        const name = nameOf(n) || T.empty;
        const b = button('eo-notes-it', '', name, () => pick(n.id));
        b.dataset.id = n.id;
        b.setAttribute('role', 'option');
        b.setAttribute('aria-selected', String(n.id === selected));
        b.removeAttribute('data-eo-tip');
        const h = dataText('eo-notes-ih', name);
        const second = (n.title || n.created) && firstLine(n);
        // T16: без второй строки «Пустая заметка» — у безымянной пустой заметки (с напоминанием) только дата.
        const w = second || n.title || !n.created ? dataText('eo-notes-iw', second || stamp(n.created || n.at)) : null;
        b.replaceChildren(h, ...(w ? [w] : []));
        const linked = forNote(n.id);
        if (linked.length) {
          const icon = X.icon('noteBell', 14);
          icon.classList.add('eo-notes-linked');
          b.append(icon);
          b.toggleAttribute('data-due', linked.some((x) => x.fired));
        }
        return b;
      }));
      if (!shown.length) {
        list.append(textEl('div', 'eo-notes-none', query ? T.none : T.noNotes));
        // Пустой виджет — одна строка (Д15; r29): «Новая заметка» — это «+» в шапке.
        if (query) list.append(button('eo-notes-link', '', T.clear, clearSearch));
      }
      list.scrollTop = top;
    }
    function clearSearch() {
      q.value = '';
      selected = cur;
      drawList();
      reveal();
      q.focus();
    }
    function searchKey(e) {
      const items = rows(), i = items.findIndex((x) => x.dataset.id === selected);
      if (e.key === 'Enter' && e.target === q) { e.preventDefault(); if (i >= 0) pick(selected); return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      const next = items[Math.max(0, Math.min(items.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
      if (!next) return;
      selected = next.dataset.id;
      items.forEach((x) => x.setAttribute('aria-selected', String(x === next)));
      if (e.target !== q) next.focus({ preventScroll: true });
      reveal();
    }

    // ── 6. Напоминания. Срок и повтор записывает фон. Сработавшее видно и после закрытия вкладки. ──
    function drawItems() {
      attachments.draw(find(cur)?.files || []);
      if (!lv.on) return;
      lv.fold();
      for (const row of lv.rows()) {
        const r = reminder(cur, row.dataset.item);
        const old = row.querySelector('.eo-notes-item-bell');
        if (!r) { old?.remove(); continue; }
        const b = old || button('eo-notes-ib eo-notes-item-bell', 'noteBell', T.edit, () => editReminder(cur, row.dataset.item));
        hint(b, timeOf(r));
        b.toggleAttribute('data-due', !!r.fired);
        if (!old) row.insertBefore(b, row.lastChild); // текст — последний ребёнок для каретки чек-листа
      }
    }
    function drawDue() {
      const due = [...reminders.values()].filter((r) => r.fired && find(r.note)).sort((a, b) => b.fired - a.fired);
      alert.hidden = screen !== 'editor' || !due.length;
      if (alert.hidden) return;
      const r = due[0];
      const open = button('eo-notes-alert-open', 'noteBell', T.upcoming, () => { show('list', false); show('agenda'); });
      open.append(dataText('eo-notes-ih', `${T.due} · ${subject(find(r.note), r)}`));
      alert.replaceChildren(open, button('eo-notes-ib', 'check', T.read, () => markRead(r)));
    }
    async function markRead(r) {
      if (!(await send('read', r))?.ok) X.toast(T.fail, 1800);
    }
    function drawAgenda() {
      const rows = [...reminders.values()].filter((r) => find(r.note));
      const due = rows.filter((r) => r.fired).sort((a, b) => b.fired - a.fired);
      const next = rows.filter((r) => r.at).sort((a, b) => a.at - b.at);
      const entry = (r, fired) => {
        const row = el('div', 'eo-notes-entry');
        const b = button('eo-notes-it', '', subject(find(r.note), r), () => {
          pick(r.note);
          if (r.item && lv.on) lv.reveal(r.item);
        });
        b.removeAttribute('data-eo-tip');
        b.replaceChildren(dataText('eo-notes-ih', subject(find(r.note), r)), textEl('span', 'eo-notes-iw', fired ? stamp(r.fired) : timeOf(r)));
        row.append(b, fired ? button('eo-notes-ib', 'check', T.read, () => markRead(r))
          : button('eo-notes-ib', 'edit', T.edit, () => editReminder(r.note, r.item)));
        return row;
      };
      agenda.replaceChildren();
      if (due.length) agenda.append(textEl('div', 'eo-notes-group', T.due), ...due.map((r) => entry(r, true)));
      if (next.length) agenda.append(textEl('div', 'eo-notes-group', T.next), ...next.map((r) => entry(r, false)));
      if (!rows.length) agenda.append(textEl('div', 'eo-notes-none', T.noReminders));
      // Т27, §3.6: магазинная сборка без alarms — честно «фоновые напоминания недоступны», а не молчание.
      if (capability?.alarms === false) agenda.append(textEl('div', 'eo-notes-warning', T.noAlarm));
      else if (rows.length && (capability?.notifications === false || due.some((r) => !r.delivered)))
        agenda.append(textEl('div', 'eo-notes-warning', T.noAlerts));
      if (capability === undefined) {
        capability = null; // один запрос: фон молчит — без плашки, как раньше
        send('status').then((v) => { capability = v; if (!sig.aborted && screen === 'agenda') drawAgenda(); });
      }
    }
    let capability;
    async function editReminder(id, item = '') {
      if (screen === 'form') return;
      const row = item && lv.rows().find((x) => x.dataset.item === item);
      // У старого чек-листа ещё нет идентификаторов. Сначала фиксируем связь со строкой.
      if (id === cur && row && !find(id)?.itemIds?.includes(item)) dirty = true;
      const saved = flush(), n = find(id);
      const r = reminder(id, item);
      if (!n || (!r && bare(n))) { X.toast(T.needText, 1600); return; }
      if (item && !r && !itemText(n, item).trim()) { X.toast(T.needItem, 1600); return; }
      previous = screen;
      const init = new Date(r?.at || Date.now() + 3600000);
      const pad = (v) => String(v).padStart(2, '0');
      const date = el('input', 'eo-notes-date', { type: 'date', 'aria-label': T.date });
      const time = el('input', 'eo-notes-time', { type: 'time', 'aria-label': T.time, step: '60' });
      const repeat = el('select', 'eo-notes-repeat', { 'aria-label': T.repeat });
      date.value = `${init.getFullYear()}-${pad(init.getMonth() + 1)}-${pad(init.getDate())}`;
      time.value = `${pad(init.getHours())}:${pad(init.getMinutes())}`;
      for (const k of ['once', 'daily', 'weekdays', 'weekly']) {
        const opt = textEl('option', '', T[k]);
        opt.value = k;
        repeat.append(opt);
      }
      repeat.value = r?.repeat || 'once';
      const at = () => new Date(`${date.value}T${time.value}`);
      const fields = el('div', 'eo-notes-fields');
      fields.append(date, time);
      const warning = el('div', 'eo-notes-warning', { role: 'status' });
      const message = el('div', 'eo-notes-message', { role: 'status' });
      const actions = el('div', 'eo-notes-actions');
      const save = button('eo-notes-save', '', T.save, () => submit('save'));
      const del = button('eo-notes-ib', 'trash', T.remove, () => submit('remove'));
      if (r) actions.append(del);
      actions.append(save);
      form.replaceChildren(dataText('eo-notes-ih', subject(n, { item })), fields, repeat, message, actions, warning);
      show('form');
      date.focus({ preventScroll: true });
      let loaded = false;
      const validate = () => {
        const d = at();
        const valid = +d > Date.now() && time.value === `${pad(d.getHours())}:${pad(d.getMinutes())}`;
        save.disabled = !valid || !loaded || !capability?.alarms;
        message.textContent = !valid ? T.future : repeat.value === 'weekdays' && [0, 6].includes(d.getDay()) ? T.monday : '';
      };
      for (const field of [date, time, repeat]) field.addEventListener('input', validate);
      validate();
      async function submit(op) {
        if (form.hasAttribute('aria-busy') || sig.aborted) return;
        validate();
        if (op === 'save' && save.disabled) return;
        form.setAttribute('aria-busy', 'true');
        save.disabled = del.disabled = true;
        const result = await send(op, { note: id, item, id: r?.id, at: +at(), repeat: repeat.value, lang: ru() ? 'ru' : 'en' });
        form.removeAttribute('aria-busy');
        if (sig.aborted) return;
        if (result?.ok) { show(previous); return; }
        del.disabled = false;
        validate();
        message.textContent = T.error;
      }
      const [ok, status] = await Promise.all([saved, send('status')]);
      if (sig.aborted || !form.contains(date)) return;
      capability = status;
      loaded = ok;
      warning.textContent = !ok ? T.error : !status?.alarms ? T.noAlarm : !status.notifications ? T.noAlerts : '';
      validate();
    }

    // ── 7. Настройки только по правой кнопке. На строке списка команды относятся к этой строке. ──
    function context(e) {
      if (e.shiftKey || e.altKey || screen === 'form') return;
      if (attachments.context(e)) return;
      e.preventDefault();
      e.stopPropagation();
      flush();
      const it = e.target.closest('.eo-notes-it');
      const id = screen === 'editor' ? cur : it?.dataset.id;
      const n = find(id);
      const item = e.target.closest('.eo-notes-ci')?.dataset.item;
      const select = () => { if (screen !== 'editor' || id !== cur) pick(id); };
      const fonts = X.fonts();
      const items = [];
      if (id) {
        if (item) items.push({ label: T.remindItem, icon: 'noteBell', fn: () => editReminder(id, item) });
        if (screen === 'editor') items.push(attachments.addItem(e.target.closest('.eo-notes-ci')));
        items.push(
          { label: T.remind, icon: 'noteBell', fn: () => editReminder(id) },
          { label: T.copy, icon: 'copy', fn: () => copyNote(id), disabled: !n || bare(n) },
          { label: T.del, icon: 'trash', fn: () => remove(id), disabled: !n },
          { sep: true },
          { label: T.vw, row: [[false, T.asText, T.asText], [true, T.asList, T.asList]],
            on: (v) => (id === cur ? lv.on : isList(n.text)) === v, pick: (v) => { select(); lv.toggle(v, find(id)?.itemIds); flush(); drawItems(); } },
        );
      }
      items.push(
        { label: T.size, row: [['s', 'S', T.szS], ['m', 'M', T.szM], ['l', 'L', T.szL]], on: (v) => szOf(set.sideFs) === v, pick: (v) => putSet({ sideFs: v }) },
        { label: T.dim, row: [100, 70, 40].map((v) => [v, String(v), ru() ? `${v} %` : `${v}%`]), on: (v) => dimOf(set.sideDim) === v, pick: (v) => putSet({ sideDim: v }) },
        { id: 'notes-font', icon: 'fontA', label: T.font, value: () => (fonts.find((f) => f.id === set.font) || fonts[0]).name,
          items: fonts.map((f) => ({ label: f.name, font: f.css, on: () => set.font === f.id, pick: () => putSet({ font: f.id }) })) },
      );
      // §3.4: пункты панели (feat/nav-notes.js: «Показывать автоматически», «Заметки: A | B») — своей группой.
      const panel = opts.items?.() || [];
      if (panel.length) items.push({ sep: true }, ...panel);
      items.push(
        { sep: true },
        { label: T.file, icon: 'folder', fn: fileShow },
        { label: T.restore, icon: 'download', fn: fileRestore },
      );
      X.fontLoad();
      menu = X.menu(e.clientX, e.clientY, items, root);
    }

    // ── 8. Результаты вычислений напротив строк, с учётом переносов и прокрутки. ──
    function resLater() {
      cancelAnimationFrame(resRaf);
      if (!sig.aborted && screen === 'editor') resRaf = requestAnimationFrame(drawRes);
    }
    function drawRes() {
      if (sig.aborted || main.hidden || lv.on) return;
      const lines = ta.value.split('\n');
      const vals = lines.map((l) => lineVal(l, calcT));
      const has = vals.some((v) => v !== null);
      root.toggleAttribute('data-res', has);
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
        d.addEventListener('click', (e) => { e.preventDefault(); const p = t.replace(/[\s ]/g, ''); X.copyText(p, `${T.copied}: ${p}`, 1200); });
        inner.append(d);
      });
      resEl.replaceChildren(inner);
    }

    // ── 9. Клавиши и срок жизни карточки ──
    // ⌘C без выделения — вся заметка (T32): в поле текста и в пункте чек-листа.
    function selected0(t) {
      if (t === ta) return ta.selectionStart !== ta.selectionEnd;
      if (!t?.closest?.('.eo-notes-ct')) return true;
      return !getSelection().isCollapsed;
    }
    on(ta, 'input', input);
    on(ta, 'scroll', () => resEl.firstElementChild?.style.setProperty('translate', `0 ${-ta.scrollTop}px`));
    on(tt, 'blur', () => finishName());
    on(tt, 'keydown', (e) => {
      if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (!['Enter', 'ArrowDown', 'Escape'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      finishName(e.key === 'Escape');
      lv.top();
    });
    on(q, 'input', () => { selected = ''; list.scrollTop = 0; drawList(); });
    on(root, 'focusout', (e) => { if (!root.contains(e.relatedTarget)) flush(); });
    on(root, 'contextmenu', context);
    on(root, 'keydown', (e) => {
      if (e.isComposing) return;
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        if (screen === 'list' && q.value) clearSearch();
        else if (screen === 'editor') document.activeElement?.blur();
        else goBack();
        return;
      }
      if (screen === 'form') {
        if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); form.querySelector('.eo-notes-save')?.click(); }
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      if (e.altKey && !mod && e.code === 'KeyN') { e.preventDefault(); newNote(); }
      else if (mod && !e.shiftKey && e.code === 'KeyF') { e.preventDefault(); show('list'); q.select(); }
      else if (mod && !e.shiftKey && e.code === 'KeyC' && !selected0(e.target)) { e.preventDefault(); copyNote(cur); }
      else if (screen === 'list') searchKey(e);
    });
    addEventListener('pagehide', () => { finishName(); flush(); }, { signal: sig });
    addEventListener('storage', (e) => { if (e.key === SET_KEY || e.key === null) { set = readSet(); look(); } }, { signal: sig });
    const ro = new ResizeObserver(resLater);
    ro.observe(ta);
    const offLang = X.onLang?.(refresh);
    const api = view = {
      pick: (id) => { if (cur) pick(id); else opts.id = id; },
      focus: () => { if (!cur) opts.focus = true; else if (screen === 'editor') lv.focus(); else q.focus(); },
      close: () => ac.abort(), refresh, look,
      // При смене версии ждём загрузки и правки вложений: поздняя запись снятой A сделала бы у B копию-близнеца.
      // Обычный ввод дописываем синхронно.
      async flush() {
        const saved = await flush();
        await attachments.pending();
        return saved;
      },
    };
    sig.addEventListener('abort', () => {
      if (!X.signal.aborted) ac.abort(); // снят host — загрузка вложений тоже (closed); замена копии скрипта — дописать
      finishName();
      flush();
      dropEmpty();
      ro.disconnect();
      cancelAnimationFrame(resRaf);
      offLang?.();
      menu?.remove();
      root.remove();
      if (view === api) view = null;
    }, { once: true });
    ready.then(() => {
      if (sig.aborted) return;
      root.hidden = false;
      look();
      pick(find(opts.id)?.id || find(lastCur)?.id || sorted()[0]?.id, !!opts.focus);
      if (reminders.size) send('status').then((v) => { capability = v; if (!sig.aborted && screen === 'agenda') drawAgenda(); });
      X.need?.('calc').then((m) => { calcT = m?.test || null; resLater(); });
    });
    return api;
  }
  function open(opts = {}) {
    if (!opts.restore) document.dispatchEvent(new CustomEvent('darhanio:notes-side', { detail: { id: opts.id || '' } }));
  }
  X.register(ID, { open, side, close: () => { live = false; view?.close(); }, test: {
    notes: sorted, flush: () => view?.flush(), lineVal, cl: { isList, parseList, buildList, toList, unList, markItem, blank, nameOf },
  } });
})();
