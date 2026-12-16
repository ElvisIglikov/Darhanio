// core/start.js — запуск последним файлом: отложенные observe, watch(), schedule() (п. 2.4).
// Пила (tools/pila) из content.js: «70. Левая панель: «Оформление», «Расшир…».
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.loaded, D.onStart, core/loop.js (D.loop.watch, D.loop.schedule, D.loop.stepErr +1).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// Пишет в чужое: D.loop.moduli.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так: (Р2.1) после всех файлов сверяет загруженное с content_scripts манифеста — файл, бросивший
//   исключение при загрузке (ловит D.loaded из core/ns.js — видит и файлы выше core/loop.js), уходит сторожу записью «загрузка <файл>» и держится до перезагрузки.
// Камни: сверка — таймером 0: ниже по манифесту ещё folds.js, а микрозадача верхнего уровня запрещена (план, п. 2.4.5).
// Проверка: tools/test/kit/cikl/ (D.loop.moduli — итог сверки).
(() => {
  const D = globalThis.Darhanio;
  D.onStart(() => { D.loop.watch(); });
  D.onStart(() => { D.loop.schedule(); });
  D.onStart.run();
  setTimeout(() => {
    if (!D.loop?.stepErr || !D.loaded) return; // core/loop.js не загрузился — некуда записать, пропажу шагов не покажет и сторож
    const errs = D.loaded();
    let want = [];
    try { want = chrome.runtime.getManifest().content_scripts.find((c) => c.js?.includes('core/start.js'))?.js || []; } catch { want = []; } // контекст расширения снят — сверять не с чем
    const failed = want.filter((f) => errs.has(f));
    for (const f of failed) D.loop.stepErr(`загрузка ${f}`, errs.get(f));
    D.loop.moduli = { want: want.length, failed };
    if (failed.length) D.loop.schedule(); // сторож покажет в ближайшем кадре
  }, 0);
})();
