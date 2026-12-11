// feat/modes-2.js — режимы: Manual → Auto, Bypass, «Не засыпать».
// Пила (tools/pila) из content.js: «48. «Не засыпать» — чашка кофе». Часть 2 из 2: порядок действий при загрузке (п. 2.3).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/47-modes.css.
// Опоры: D.signal, feat/modes.js (D.modes.AWAKE_KEY, D.modes.awakeSync, D.modes.awakeOn +1).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - «Не засыпать» — одно на все вкладки и переживает перезагрузку: событие storage синхронизирует, при загрузке
//     включённое сразу шлётся заново.
// Камни:
//   - e.key === null — хранилище очищено целиком: тоже синхронизируем.
// Проверка: tools/test/zones/rezhimy/; подробно — docs/resheniya/rezhimy.md.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  addEventListener('storage', (e) => { if (e.key === D.modes.AWAKE_KEY || e.key === null) D.modes.awakeSync(); }, { signal });
  if (D.modes.awakeOn()) D.modes.awakeSend(true);
})();
