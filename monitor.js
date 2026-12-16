// monitor.js — страница окна «Второй экран» (Second display): до первого файла — схема и пояснение, ?img — картинка.
// До первого файла: схема «один экран → два», что это, «На второй экран», «Выключить». Окно открывает фон
// (bg/monitor.js) по кнопке «Второй экран» у просмотра HTML (feat/html-monitor.js); первый же файл
// из чата заменяет эту страницу в той же вкладке. «На второй экран» видна, когда у Mac больше одного экрана
// (screen.isExtended — без права): право system.display Chrome даёт спросить только странице расширения и только по
// нажатию — здесь его и спрашиваем, потом фон ставит окно на другой экран во весь экран. Образец — dispperm.js.
// Опоры: — (D.* нет: страница расширения); фон — 'darhanio:html-monitor' (ready, place, off), chrome.permissions —
//   system.display, chrome.storage.session darhanio-hmon-img (картинка из чата).
// Зовут: bg/monitor.js — окном monitor.html по кнопке «Второй экран» у просмотра HTML (feat/html-monitor.js).
// Отдаёт: — (фону команды ready, place, off).
// Почему так:
//   - окно «Второй экран» сначала показывает, что это (схема и пояснение); первый же файл из чата заменяет страницу в
//     той же вкладке, ?img — картинка во всё окно.
//   - «На второй экран» видна только при screen.isExtended (без права); право system.display спрашиваем здесь — по
//     нажатию и со страницы расширения, потом фон ставит окно на другой экран.
// Камни:
//   - фон на 'ready' может ответить close — окно лишнее, закрываем сразу.
//   - нет права или экран один — подсказка «перенесите окно сами, место запомнится», не ошибка.
// Проверка: юнит fon (bg/monitor.js); сценария нет — на стенде: просмотр HTML → «Второй экран».
const qs = new URLSearchParams(location.search);
document.documentElement.dataset.theme = qs.get('theme') === 'light' ? 'light' : 'dark'; // как у чата
const ru = qs.get('lang') !== 'en'; // язык страницы claude.ai
const $ = (id) => document.getElementById(id);
const two = $('two'), off = $('off'), st = $('st');
if (!ru) {
  document.documentElement.lang = 'en';
  document.title = 'Second display — Darhanio';
  $('h').textContent = 'Second display';
  $('t').textContent = 'Images and HTML you open in the claude.ai chat will show up here, in this window. The chat stays on its screen, and you view things large on the other one. Have a second monitor? Give it a try.';
  $('c1').textContent = 'One display';
  $('c2').textContent = 'Chat here, images and HTML on the second';
  two.textContent = 'To second display';
  off.textContent = 'Turn off';
}
// ?img — картинка из чата (фон положил её в storage.session, bg/monitor.js hmonShow): во всё окно, по центру.
if (qs.get('img')) {
  document.title = ru ? 'Картинка — Второй экран' : 'Image — Second display';
  $('m').hidden = true; // пояснение не мелькает, пока картинка читается
  chrome.storage.session.get('darhanio-hmon-img').then((r) => {
    const src = r?.['darhanio-hmon-img'];
    if (!src) return;
    const img = document.createElement('img');
    img.className = 'pic';
    img.alt = '';
    img.src = src;
    document.body.replaceChildren(img);
    document.body.classList.add('pic-on');
  }, () => {});
}
const say = (t, err) => { st.textContent = t; st.toggleAttribute('data-err', !!err); };
const send = (cmd) => chrome.runtime.sendMessage({ type: 'darhanio:html-monitor', cmd }).catch((e) => ({ error: String(e?.message || e) }));
if (qs.has('theme')) send('ready').then((r) => { if (r?.close) window.close(); });
two.hidden = screen.isExtended !== true;
two.addEventListener('click', async () => {
  two.disabled = true;
  const g = await chrome.permissions.request({ permissions: ['system.display'] }).catch(() => false);
  const r = g ? await send('place') : null;
  two.disabled = false;
  if (!g) say(ru ? 'Chrome не разрешил — перенесите окно сами, место запомнится' : 'Chrome said no. Move the window yourself, the place is remembered', true);
  else if (r?.ok) say(ru ? 'Готово' : 'Done');
  else if (r?.one) say(ru ? 'Экран один — перенесите окно сами, место запомнится' : 'Only one display. Move the window yourself, the place is remembered', true);
  else say(ru ? 'Не вышло перенести окно' : 'Couldn’t move the window', true);
});
off.addEventListener('click', async () => {
  off.disabled = true;
  const r = await send('off');
  if (r?.ok) return;
  off.disabled = false;
  say(ru ? 'Не вышло выключить второй экран' : 'Couldn’t turn off Second display', true);
});
