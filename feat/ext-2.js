// feat/ext-2.js — расширения Darhanio: реестр, окна, кнопки виджетов.
// Пила (tools/pila) из content.js: «70. Левая панель: «Оформление», «Расшир…». Часть 2 из 2: порядок действий при загрузке (п. 2.3).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/64-ext.css, css/67-ext.css.
// Опоры: D.KEYS, D.signal, core/store.js (D.store.get, D.store.set),
//   feat/ext-dock.js (D.ext.wdockState, D.ext.wdockSet), feat/ext.js (D.ext.EXT_LIST),
//   feat/html-win.js (D.hvw.extWins), feat/ext-wbar.js (D.ext.wbarPlace), core/loop.js (D.loop.schedule).
// Зовут: feat/themes-more.js ×2.
// Отдаёт D.ext: labOn, labSet.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
(() => {
  const D = globalThis.Darhanio;
  // Расширения «Календарь» и «Заметки» — в общий реестр раздела 68 (файлы ext/calendar.js, ext/notes.js).
  D.ext.EXT_LIST.push(
    { id: 'calendar', ru: 'Календарь', en: 'Calendar', icon: 'calendar' },
    { id: 'notes', ru: 'Заметки', en: 'Notes', icon: 'note' },
  );
  // Копия заметок в localStorage claude.ai — ключ на заметку (ext/notes.js): переживает удаление расширения.
  D.KEYS.add('rasshireniya', { 'darhanio.note.': { where: 'local' } });
  /* «Лаборатория» (r7-magazin2, решение 5, 11.12): «Калькулятор» и «Календарь» далеки от claude.ai — выключатели в меню
     «Оформление» → «Лаборатория»; у новых выкл, у прежних вкл (core/store.js). Выкл — строки нет в EXT_LIST: пропадает из
     «…», «Расширений» и кнопок шапки, открытое окно и панель над полем закрываются. */
  const LAB = { calc: 'darhanio.lab.calc', calendar: 'darhanio.lab.calendar' };
  const rows = Object.fromEntries(Object.keys(LAB).map((id) => [id, D.ext.EXT_LIST.find((e) => e.id === id)]));
  const labOn = (id) => D.store.get(LAB[id]) === '1';
  function labSync() {
    const L = D.ext.EXT_LIST;
    for (const id of Object.keys(LAB)) {
      const i = L.indexOf(rows[id]), on = labOn(id);
      if (on && i < 0) L.splice(id === 'calc' ? 0 : L.indexOf(rows.calc) + 1, 0, rows[id]); // порядок прежний: калькулятор, календарь
      if (!on && i >= 0) {
        L.splice(i, 1);
        D.hvw.extWins.get(id)?.close('off');
        if (D.ext.wdockState().id === id) D.ext.wdockSet('');
      }
    }
    D.ext.wbarPlace();
    D.loop.schedule();
  }
  function labSet(id, on) { D.store.set(LAB[id], on ? '1' : null); labSync(); }
  for (const id of Object.keys(LAB)) if (!labOn(id)) D.ext.EXT_LIST.splice(D.ext.EXT_LIST.indexOf(rows[id]), 1);
  addEventListener('storage', (e) => { if (e.key === null || Object.values(LAB).includes(e.key)) labSync(); }, { signal: D.signal });
  Object.defineProperties(D.ext, Object.getOwnPropertyDescriptors({ labOn, labSet }));
})();
