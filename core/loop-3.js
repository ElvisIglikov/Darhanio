// core/loop-3.js — общий цикл: update, schedule, scheduleFeed, watch, главный наблюдатель; общая уборка darhanio:stop.
// Пила (tools/pila) из content.js: уборка стояла после раздела «43. Папка проекта у названия чата» (отсюда имя), её место
// в манифесте (после feat/header-4.js) держит прежний порядок слушателей при загрузке. Часть 3 из 3.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.ac, D.html, D.signal, core/loop.js (D.loop.ro), core/loop-2.js (D.loop.mo).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - общая уборка по darhanio:stop (пришла новая копия скрипта): отмена копии ac.abort(), отключить наблюдатели
//     D.loop.ro и D.loop.mo, снять узлы, метки и переменные, которые на странице оставили зоны этой копии.
//   - отдельным файлом и ниже по манифесту (после feat/header-4.js) — чтобы порядок слушателей при загрузке остался
//     прежним, как в монолите (план распила, п. 2.3); переставлять — только со сверкой журнала шпиона (план
//     рефакторинга, §6).
// Камни:
//   - .eo-lb-tools (панель рисования в просмотрщике) снимается целиком: на ней обработчики старой копии, иначе
//     инструмент запускал старый код и картинка «из чата» оставалась в поле невидимой.
//   - слушатель — once и с signal своей копии: уборка идёт один раз и только у старой копии; новая копия ставит
//     снятое заново своими обработчиками.
// Проверка: tools/test/run.js --only ozhivlenie (оживление после перезапуска расширения).
(() => {
  const D = globalThis.Darhanio;
  const { ac, html, signal } = D;

  // Пришла новая копия скрипта: всё отключаем; кнопку с числом она создаст заново со своим обработчиком.
  document.addEventListener('darhanio:stop', () => {
    ac.abort();
    D.loop.ro.disconnect();
    D.loop.mo.disconnect();
    // .eo-lb-tools — копия панели рисования в просмотрщике чата: на ней обработчики этой (старой) копии скрипта, новая
    // поставит свою. Иначе нажатие инструмента запускало старый код, и картинка «из чата» оставалась в поле невидимой.
    document.querySelectorAll('[data-eo-ghost], [data-eo-lb-share], [data-eo-newtab], [data-eo-chev-item], .eo-lb-tools, .eo-tokens, .eo-shape, .eo-sep, .eo-ring, .eo-days, .eo-five, .eo-lim, .eo-theme, .eo-cup, .eo-theme-menu').forEach((b) => b.remove());
    document.querySelectorAll('[data-eo-ar]').forEach((t) => { delete t.dataset.eoAr; t.style.removeProperty('--eo-ar'); });
    // Надписи «Code»: подсказка прежних копий и сдвиги (с WF2 — на самой надписи, до него — на <html>) — одним поиском.
    const wms = document.querySelectorAll('[data-app-wordmark]');
    wms.forEach((w) => w.removeAttribute('title'));
    for (const el of [html, ...wms]) for (const K of ['', 'p', 'o', 's']) for (const a of 'xy') el.style.removeProperty(`--eo-wm-${K}${a}`);
    document.querySelector('.eo-wm-own')?.remove();
    document.querySelector('[data-eo-tb-end]')?.removeAttribute('data-eo-tb-end');
    document.querySelector('[data-eo-tb-chev]')?.removeAttribute('data-eo-tb-chev');
    document.querySelector('[data-eo-tb-plus]')?.removeAttribute('data-eo-tb-plus');
    html.classList.remove('eo-ann-fresh', 'eo-switching', 'eo-lb-novt', 'eo-lb-snap', 'eo-lb-closing');
    // WF2 09.12 (Г2а): подгон шрифта строки под полем (fitRow, feat/dock-3.js) — метка и шрифт на самой строке, не на <html>.
    document.querySelectorAll('[data-eo-fit]').forEach((r) => { r.removeAttribute('data-eo-fit'); r.style.removeProperty('--eo-row-fs'); });
  }, { once: true, signal });
})();
