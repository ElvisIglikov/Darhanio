// dispperm.js — окошко «Мониторы»: необязательное право system.display для «Отобразить на мониторе» (r7-magazin2).
// Открывает его фон (bg/tabs.js, darhanio:displays с ask — нажатие на кнопку окна HTML, feat/html-win.js): попросить у
// Chrome право может только страница расширения и только по нажатию. Дали — нажать кнопку окна ещё раз; Esc и
// «Закрыть» — закрыть окошко. Образец — notesfile.js.
// Опоры: — (D.* нет: страница расширения); chrome.permissions — system.display.
// Зовут: bg/tabs.js — окном dispperm.html (?theme, ?lang) по 'darhanio:displays' с ask от feat/html-win.js.
// Отдаёт: — (право в Chrome; дальше человек жмёт кнопку окна HTML ещё раз).
// Почему так: право system.display необязательное (r7-magazin2) — Chrome даёт спросить только странице расширения и
//   только по нажатию; скрипту на claude.ai это недоступно.
// Камни:
//   - право уже есть (permissions.contains) — сразу «Готово», кнопки «Разрешить» нет.
//   - кнопка выключена, пока Chrome спрашивает; отказ — строкой с data-err, окошко не закрывается.
// Проверка: сценария нет — на стенде: окно HTML → «Отобразить на мониторе» без права → окошко → «Разрешить».
const qs = new URLSearchParams(location.search);
document.documentElement.dataset.theme = qs.get('theme') === 'light' ? 'light' : 'dark'; // как у чата
const ru = qs.get('lang') !== 'en'; // язык страницы claude.ai
const $ = (id) => document.getElementById(id);
const ok = $('ok'), no = $('no'), st = $('st');
const PERM = { permissions: ['system.display'] };
if (!ru) {
  document.documentElement.lang = 'en';
  document.title = 'Displays — Darhanio';
  $('h').textContent = 'Displays';
  $('t').textContent = 'To open a file on another display, Darhanio needs the list of displays.';
  ok.textContent = 'Allow';
  no.textContent = 'Close';
}
const say = (t, err) => { st.textContent = t; st.toggleAttribute('data-err', !!err); };
const done = () => {
  ok.hidden = true;
  no.classList.add('main');
  no.focus();
  say(ru ? 'Готово — нажмите «Отобразить на мониторе» ещё раз' : 'Done. Click “Show on display” again');
};
ok.addEventListener('click', async () => {
  ok.disabled = true;
  const g = await chrome.permissions.request(PERM).catch(() => false);
  ok.disabled = false;
  if (g) done(); else say(ru ? 'Chrome не разрешил' : 'Chrome said no', true);
});
no.addEventListener('click', () => window.close());
addEventListener('keydown', (e) => { if (e.key === 'Escape') window.close(); });
chrome.permissions.contains(PERM).then((g) => (g ? done() : ok.focus()), () => ok.focus());
