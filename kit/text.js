// kit/text.js — язык интерфейса: D.ru() — страница по-русски, D.t(ru, en) — строка на её языке, D.T — частые слова, D.pct(n) — проценты (Р2.2).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: —.
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - язык — как у claude.ai: lang страницы, нет его — язык браузера (так же решали feat/ext.js extRu и feat/nav.js
//     NAVX_RU); спрашиваем при каждом вызове: claude.ai меняет язык без перезагрузки.
//   - D.T — слова, которые повторяются по зонам (кнопки и пункты меню, docs/TEKSTY.md из `node tools/check.js --docs`):
//     один перевод на всё расширение, «Закрыть» не станет где-то «Close», а где-то «Dismiss». Английский — тот, что уже
//     стоит в коде. Существующих потребителей Р2.2 не переводит — переходят зоны в волне 3.
// Камни: D.T.<слово> — геттер: брать в момент показа, а не сохранять строку при загрузке файла.
// Проверка: tools/test/kit/yadro/.
// Образец вызова:
//   btn.title = D.t('Скачать все', 'Download all');
//   D.undo(D.T.deleted, restore);   // «Удалено» / «Deleted»
//   pctEl.textContent = D.pct(38);   // «38 %» / «38%»
(() => {
  const D = globalThis.Darhanio;
  const ru = () => /^ru/.test(document.documentElement.lang || navigator.language);
  const t = (r, en) => (en == null || ru() ? r : en);
  const WORDS = {
    cancel: ['Отмена', 'Cancel'],
    undo: ['Отменить', 'Undo'],
    del: ['Удалить', 'Delete'],
    deleted: ['Удалено', 'Deleted'],
    download: ['Скачать', 'Download'],
    close: ['Закрыть', 'Close'],
    open: ['Открыть', 'Open'],
    copy: ['Копировать', 'Copy'],
    save: ['Сохранить', 'Save'],
    hide: ['Скрыть', 'Hide'],
    show: ['Показать', 'Show'],
    more: ['Ещё', 'More'],
    done: ['Готово', 'Done'],
    minimize: ['Свернуть', 'Minimize'],
    settings: ['Настройки', 'Settings'],
  };
  const T = {};
  for (const [k, [r, en]] of Object.entries(WORDS)) Object.defineProperty(T, k, { get: () => t(r, en), enumerable: true });
  // Проценты по языку (r7-melochi2): по-русски «38 %» (неразрывный пробел — число не уходит от знака), по-английски
  // «38%», как у claude.ai.
  const pct = (n) => (ru() ? `${n}\u00a0%` : `${n}%`);
  Object.assign(D, { ru, t, T, pct });
})();
