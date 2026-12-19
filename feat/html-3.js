// feat/html-3.js — HTML рядом с чатом и превью HTML в ленте.
// Пила (tools/pila) из content.js: «42. HTML-файлы — просмотр рядом с чатом». Часть 3 из 3: порядок действий при загрузке (п. 2.3).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/39-html.css.
// Опоры: D.html, D.signal, feat/html-2.js (D.hv.hvpIO), feat/html-panel.js (D.hv.hv).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// Пишет в чужое: D.hv.hv.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - уборка HTML-просмотра при выключении копии: панели, превью, окна и классы снимаются по abort — новая копия
//     после автообновления строит их заново, без двойников.
// Камни:
//   - наблюдатель превью D.hv.hvpIO отключаем здесь же — иначе старая копия продолжит грузить превью.
// Проверка: tools/test/zones/html/; подробно — docs/resheniya/html.md.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  signal.addEventListener('abort', () => {
    D.hv.hvpIO.disconnect();
    document.querySelectorAll('.eo-hvp-row, .eo-hvp-pop, .eo-hvt-card, .eo-hvw').forEach((x) => x.remove());
    document.querySelectorAll('[data-eo-hvp-src]').forEach((x) => x.removeAttribute('data-eo-hvp-src'));
    html.classList.remove('eo-hvw-drag', 'eo-hvp-tall-on', 'eo-hvp-tall-pole');
  });
  signal.addEventListener('abort', () => {
    document.querySelectorAll('.eo-hv, .eo-hvt').forEach((b) => b.remove());
    html.classList.remove('eo-hv-side', 'eo-hv-chat');
    html.style.removeProperty('--eo-hv-pad');
    D.hv.hv = null;
  });
})();
