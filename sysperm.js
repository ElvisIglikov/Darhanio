// sysperm.js — кнопка «Разрешить» в окошке лимитов: просит у Chrome права на процессор, память и 127.0.0.1.
// Подробно: кнопка «Разрешить» в окошке лимитов (content.js раздел 53б): страница расширения в рамке — спросить Chrome
// (chrome.permissions.request) может только она, и только по нажатию; скрипту на claude.ai это недоступно.
// Итог — окошку: { darhanioSys: 'granted' | 'denied' }; Esc здесь — закрыть окошко, как Esc на странице.
// Опоры: — (D.* нет: страница расширения); chrome.permissions.request — system.cpu, system.memory, http://127.0.0.1/*.
// Зовут: feat/limits-sys.js — рамкой sysperm.html (?lang=en — язык страницы claude.ai).
// Отдаёт: родителю claude.ai — { darhanioSys: 'granted' | 'denied' | 'esc' } (поле — shared/consts.js, SYS).
// Почему так: chrome.permissions.request работает только со страницы расширения и только по нажатию человека —
//   скрипту на claude.ai он недоступен.
// Камни:
//   - итог — только на https://claude.ai (PAGE), не «*».
//   - кнопка выключена, пока Chrome спрашивает: второе нажатие не открывает второй запрос.
// Проверка: юнит consts (поле darhanioSys и итоги); сценария нет — на стенде: окошко лимитов → «Разрешить».
const PAGE = 'https://claude.ai';
const b = document.getElementById('b');
if (new URLSearchParams(location.search).get('lang') === 'en') { // язык страницы claude.ai (feat/limits-sys.js)
  document.documentElement.lang = 'en';
  document.title = 'Allow';
  b.textContent = 'Allow';
}
b.addEventListener('click', async () => {
  b.disabled = true;
  let ok = false;
  try {
    ok = await chrome.permissions.request({ permissions: ['system.cpu', 'system.memory'], origins: ['http://127.0.0.1/*'] });
  } catch {}
  b.disabled = false;
  parent.postMessage({ darhanioSys: ok ? 'granted' : 'denied' }, PAGE);
});
addEventListener('keydown', (e) => { if (e.key === 'Escape') parent.postMessage({ darhanioSys: 'esc' }, PAGE); });
