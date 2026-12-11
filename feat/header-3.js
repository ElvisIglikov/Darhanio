// feat/header-3.js — кнопки шапки, свой × вкладки, папка проекта и заголовок чата.
// Пила (tools/pila) из content.js: «43. Папка проекта у названия чата». Часть 3 из 4: порядок действий при загрузке (п. 2.3).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/11-header.css, css/15-header.css, css/19-header.css, css/28-header.css, css/40-header.css,
//   css/60-header.css.
// Опоры: D.SEL, D.html, D.signal, feat/header.js (D.header.titleOff, D.header.folderNow),
//   feat/header-2.js (D.header.dockBarHit, D.header.folderMenu).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal } = D;
  addEventListener('contextmenu', (e) => {
    if (e.shiftKey || e.altKey) return; // с Shift/Option — обычное меню Chrome
    // Рейка полного просмотра: значок папки там — как соседние кнопки, без своего меню; папка и заголовок — в «•••» → «Оформление чата».
    if (html.classList.contains('eo-full') && e.target.closest?.('.eo-folder')) return;
    let h2 = e.target.closest?.(`${SEL.title} h2`);
    // в правой панели — по всей шапке (шрифт и размер панели), кроме кнопок, ссылок и полей.
    // название скрыто — и без панели по всей шапке (иначе вернуть его было бы негде).
    if (!h2 && (html.classList.contains('eo-dock') || D.header.titleOff()) && !e.target.closest?.('button, a')) h2 = e.target.closest?.(SEL.title)?.querySelector('h2');
    if (!h2 && html.classList.contains('eo-dock') && D.header.dockBarHit(e)) h2 = document.querySelector(`${SEL.title} h2`);
    if (!h2 || e.target.closest('input, textarea, [contenteditable="true"]')) return;
    const f = D.header.folderNow();
    e.preventDefault();
    e.stopImmediatePropagation();
    D.header.folderMenu(f, e.clientX, e.clientY);
  }, { capture: true, signal });
})();
