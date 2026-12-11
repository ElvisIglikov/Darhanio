// Кнопка «Разрешить» в окошке лимитов (content.js раздел 53б): страница расширения в рамке — спросить Chrome
// (chrome.permissions.request) может только она, и только по нажатию; скрипту на claude.ai это недоступно.
// Итог — окошку: { darhanioSys: 'granted' | 'denied' }; Esc здесь — закрыть окошко, как Esc на странице.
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
