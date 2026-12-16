// feat/modes-2.js — режимы: Manual → Auto, Bypass, «Не засыпать».
// Пила (tools/pila) из content.js: «48. «Не засыпать» — чашка кофе». Часть 2 из 2: порядок действий при загрузке (п. 2.3).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/47-modes.css.
// Опоры: D.signal, feat/modes.js (D.modes.awakeSync, D.modes.AWAKE_KEY, D.modes.awakeSend),
//   core/store.js (D.store.get, D.store.del).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - «Не засыпать» — одно на все вкладки и переживает перезагрузку: состояние — у фона (bg/life.js, chrome.storage),
//     вкладка при загрузке спрашивает, дальше фон сам рассылает darhanio:awake-state (r20-son2).
// Камни:
//   - localStorage darhanio.awake — флаг прежних версий: только перенос в фон один раз (фон берёт его, если своего
//     флага нет) и удаление; по нему вид не строить — очистка данных сайта прятала включённое.
// Проверка: tools/test/zones/rezhimy/; подробно — docs/resheniya/rezhimy.md.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const onBg = (m, sender) => {
    if (signal.aborted || sender.id !== chrome.runtime.id || sender.tab) return;
    if (m?.type === 'darhanio:awake-state') D.modes.awakeSync(!!m.on);
  };
  chrome.runtime.onMessage.addListener(onBg);
  signal.addEventListener('abort', () => { if (chrome.runtime?.id) chrome.runtime.onMessage.removeListener(onBg); });
  const old = D.store.get(D.modes.AWAKE_KEY);
  D.modes.awakeSend(old === '1' ? { old: true } : {}).then((r) => {
    if (!r || signal.aborted) return;
    D.modes.awakeSync(!!r.on);
    if (old !== null) D.store.del(D.modes.AWAKE_KEY);
  });
})();
