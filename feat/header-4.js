// feat/header-4.js — кнопки шапки, свой × вкладки, папка проекта и заголовок чата.
// Пила (tools/pila) из content.js: «43. Папка проекта у названия чата». Часть 4 из 4: порядок действий при загрузке (п. 2.3).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/11-header.css, css/15-header.css, css/19-header.css, css/28-header.css, css/40-header.css,
//   css/60-header.css.
// Опоры: D.html, D.signal, feat/fonts.js (D.fonts.pfFace).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - уборка при выключении копии: папка проекта, метки и шрифт шапки снимаются по abort — новая копия после
//     автообновления ставит их заново.
// Камни:
//   - шрифт D.fonts.pfFace удаляем из document.fonts — иначе после автообновления копии шрифта копятся.
// Проверка: tools/test/zones/shapka/; подробно — docs/resheniya/shapka.md.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  signal.addEventListener('abort', () => {
    document.querySelectorAll('.eo-folder, .eo-mi-folder, [data-eo-newtab-sep]').forEach((x) => x.remove());
    document.querySelectorAll('[data-eo-folder]').forEach((x) => x.removeAttribute('data-eo-folder'));
    html.removeAttribute('data-eo-pf');
    html.style.removeProperty('--eo-pf');
    html.style.removeProperty('--eo-pf-scale');
    if (D.fonts.pfFace) document.fonts.delete(D.fonts.pfFace); // иначе после автообновления копии шрифта копятся
  });
})();
