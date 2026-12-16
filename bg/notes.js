// bg/notes.js — фон виджета заметок. Одно ближайшее напоминание будит воркер для всех вкладок.
// Опоры: chrome.storage.local, alarms, notifications (если разрешены).
// Зовут: background.js при старте, ext/notes-a|b/notes.js через darhanio:notes-reminder.
// Отдаёт: drem:[id заметки,id пункта] — срок, повтор, последнее срабатывание до прочтения.
// Почему так: фон не пишет в dnote: и не трогает время правки. В очереди и будильник, и команды вкладок.
// Камни: после сна или перезапуска пропущенные повторы показываем один раз, следующий — по местному календарю.
// Проверка: node tools/test/unit/run.js zametki-napominaniya
// Образец вызова: chrome.runtime.sendMessage({ type: 'darhanio:notes-reminder', op: 'status' })
(() => {
  const { alarms, notifications, runtime, storage } = chrome;
  const st = storage.local, ALARM = 'darhanio-notes', PREFIX = 'drem:';
  const key = (note, item) => PREFIX + JSON.stringify([note, item]);
  async function available() {
    try { return !!notifications?.create && await notifications.getPermissionLevel() === 'granted'; }
    catch { return false; }
  }

  // От исходных часов и минут, а не от момента пробуждения или от числа миллисекунд в сутках.
  function next(start, repeat, after) {
    if (repeat === 'once') return start > after ? start : 0;
    const time = new Date(start), day = new Date(Math.max(start, after));
    for (let i = 0; i <= 7; i++) {
      const d = new Date(day.getFullYear(), day.getMonth(), day.getDate() + i, time.getHours(), time.getMinutes());
      if (+d <= after || +d < start) continue;
      if (repeat === 'weekdays' && (d.getDay() === 0 || d.getDay() === 6)) continue;
      if (repeat === 'weekly' && d.getDay() !== time.getDay()) continue;
      return +d;
    }
    return 0;
  }

  const line = (n, item) => {
    if (typeof n?.text !== 'string') return null;
    if (!item) return n.text.trim().split('\n')[0].replace(/^[-*] \[[ xX]\] ?/, '') || n.files?.[0]?.name || '';
    const i = n.itemIds?.indexOf(item) ?? -1;
    if (i < 0) return null;
    const row = n.text.split('\n').filter((s) => s.trim())[i];
    if (row == null) return null;
    return row.replace(/^\s*[-*] \[[ xX]\] ?/, '').trim() || n.files?.find((f) => f.item === item)?.name || '';
  };
  async function notify(r, n, text) {
    if (!await available()) return false;
    const title = n.title?.trim() || (r.lang === 'en' ? 'Reminder' : 'Напоминание');
    const message = text.trim() || (r.lang === 'en' ? 'Note' : 'Заметка');
    await notifications.create('dnote-' + r.id, {
      type: 'basic', iconUrl: runtime.getURL('icons/icon128.png'), title: title.slice(0, 100), message: message.slice(0, 220),
    });
    return true;
  }

  // Перечитываем только расписания и связанные заметки. Текст мог измениться уже после постановки.
  async function reconcile() {
    if (!alarms) return;
    const keys = (await (st.getKeys ? st.getKeys() : st.get(null).then(Object.keys))).filter((k) => k.startsWith(PREFIX));
    const records = keys.length ? await st.get(keys) : {};
    const ids = [...new Set(Object.values(records).map((r) => 'dnote:' + r.note))];
    const notes = ids.length ? await st.get(ids) : {};
    let first = Infinity;
    for (const [k, r] of Object.entries(records)) {
      const n = notes['dnote:' + r.note], text = line(n, r.item);
      if (text == null) { await st.remove(k); continue; }
      if (!r.at) continue; // отработавшее разовое ждёт прочтения в виджете
      if (r.at <= Date.now()) {
        const delivered = await notify(r, n, text).catch(() => false);
        const fired = r.at;
        r.at = next(r.start, r.repeat, Date.now());
        await st.set({ [k]: { ...r, fired, delivered } });
      }
      if (r.at) first = Math.min(first, r.at);
    }
    const alarm = await alarms.get(ALARM);
    if (!Number.isFinite(first)) { if (alarm) await alarms.clear(ALARM); }
    else if (alarm?.scheduledTime !== first) await alarms.create(ALARM, { when: first });
  }

  async function command(m) {
    if (m.op === 'status') return { alarms: !!alarms, notifications: await available() };
    const { note, item = '', at, repeat } = m;
    if (typeof note !== 'string' || !note || typeof item !== 'string') return { ok: false };
    const k = key(note, item);
    if (m.op === 'save') {
      if (!alarms || !Number.isSafeInteger(at) || at <= Date.now() || at % 60000 || !Number.isFinite(+new Date(at))
        || !['once', 'daily', 'weekdays', 'weekly'].includes(repeat)) return { ok: false };
      const nk = 'dnote:' + note;
      const text = line((await st.get(nk))[nk], item);
      if (text == null || (item && !text.trim())) return { ok: false };
      const r = { id: crypto.randomUUID(), note, item, start: at, at: next(at, repeat, at - 1), repeat, lang: m.lang === 'en' ? 'en' : 'ru' };
      await st.set({ [k]: r });
    } else {
      const r = (await st.get(k))[k];
      if (!r || r.id !== m.id) return { ok: false };
      if (m.op === 'remove' || (m.op === 'read' && !r.at)) await st.remove(k);
      else if (m.op === 'read' && r.fired === m.fired) {
        delete r.fired;
        delete r.delivered;
        await st.set({ [k]: r });
      } else return { ok: false };
    }
    await reconcile();
    return { ok: true };
  }

  let queue = Promise.resolve();
  function run(fn) {
    const result = queue.then(fn);
    // Если временно отказал storage или постановка, следующая попытка не зависит от открытой страницы.
    queue = result.catch(() => alarms?.create(ALARM, { delayInMinutes: 1 })).catch(() => undefined);
    return result;
  }
  // Несколько одновременных срабатываний дают пачку событий storage. Достаточно одной сверки вслед.
  let pending = false;
  const wake = () => {
    if (pending) return;
    pending = true;
    run(() => { pending = false; return reconcile(); });
  };
  alarms?.onAlarm.addListener((a) => { if (a.name === ALARM) wake(); });
  runtime.onStartup.addListener(wake);
  runtime.onInstalled.addListener(wake);
  storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    // Включая отмену удаления заметки. Обычный набор текста без перестановки пунктов будильник не трогает.
    if (Object.entries(changes).some(([k, c]) => k.startsWith(PREFIX) || (k.startsWith('dnote:') &&
      (!c.newValue || JSON.stringify(c.oldValue?.itemIds) !== JSON.stringify(c.newValue.itemIds))))) wake();
  });
  runtime.onMessage.addListener((m, sender, reply) => {
    // Как остальные команды фона (background.js fromChat): только верхняя страница чата, не hvframe.js с чужого сайта.
    if (m?.type !== 'darhanio:notes-reminder' || !fromChat(sender)) return;
    run(() => command(m)).then(reply, () => reply({ ok: false }));
    return true;
  });
  wake();
})();
