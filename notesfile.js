// notesfile.js — окошко «Файл заметок»: право «Загрузки» для копии заметок на диск.
// Открывает его фон (bg/disk.js «Заметки на диске»; пункт меню «Файл заметок…» в ext/notes-a/, ext/notes-b/): попросить у Chrome
// необязательное право «Загрузки» (downloads + downloads.ui) может только страница расширения и только по нажатию.
// Дали — фон сразу пишет Загрузки/Darhanio/notes.md, здесь путь; отказали — сказать, заметки всё равно в расширении.
// Esc и «Закрыть» — закрыть окошко.
// Опоры: — (D.* нет: страница расширения); chrome.permissions — downloads, downloads.ui; фон — 'darhanio:notes-write'
//   (bg/disk.js пишет Загрузки/Darhanio/notes.md и отвечает путём, restore — где старая копия).
// Зовут: bg/disk.js — окном notesfile.html (?theme, ?lang) по 'darhanio:notes-file' из меню заметок («Файл заметок…»,
//   ext/notes-a/, ext/notes-b/).
// Отдаёт: — (право в Chrome; фону — 'darhanio:notes-write').
// Почему так: копия заметок на диске переживает выход и переустановку; право «Загрузки» необязательное — Chrome даёт
//   спросить только странице расширения и только по нажатию.
// Камни:
//   - фон принимает 'darhanio:notes-write' только от этой страницы (sender.url — notesfile.html).
//   - право уже есть — сразу пишем файл, кнопки «Разрешить» нет; отказ — заметки всё равно в расширении.
//   - файл ещё не записан (нечего писать) — «запишется при следующей правке», не ошибка.
// Проверка: юнит zametki-fajl (формат файла, bg/disk.js); tools/test/zones/rasshireniya/zametki.js.
const qs = new URLSearchParams(location.search);
document.documentElement.dataset.theme = qs.get('theme') === 'light' ? 'light' : 'dark'; // как у чата
const ru = qs.get('lang') !== 'en'; // язык страницы claude.ai (ext/notes-a/, ext/notes-b/)
const $ = (id) => document.getElementById(id);
const ok = $('ok'), no = $('no'), st = $('st');
if (!ru) {
  document.documentElement.lang = 'en';
  document.title = 'Notes file — Darhanio';
  $('h').textContent = 'Notes file';
  const c = document.createElement('code');
  c.textContent = 'Downloads/Darhanio/notes.md';
  $('t').replaceChildren('A copy of your notes goes to ', c, ': it survives signing out and reinstalling. Chrome will ask to “Manage your downloads”.');
  ok.textContent = 'Allow';
  no.textContent = 'Close';
}
const say = (t, err) => { st.textContent = t; st.toggleAttribute('data-err', !!err); };
async function written() {
  const r = await chrome.runtime.sendMessage({ type: 'darhanio:notes-write' }).catch(() => null);
  if (r?.restore) $('t').textContent = ru
    ? `Старая копия сохранена. Чтобы вернуть заметки, выберите «Восстановить из файла…» в меню заметок и откройте ${r.restore}.`
    : `Your old copy is safe. To recover your notes, choose “Restore from file…” in the notes menu and open ${r.restore}.`;
  if (r?.path) say(`${ru ? 'Готово' : 'Done'}: ${r.path}`);
  else say(ru ? 'Право есть, файл пока не записан — запишется при следующей правке' : 'Allowed; the file will be written on the next edit');
}
ok.addEventListener('click', async () => {
  ok.disabled = true;
  const g = await chrome.permissions.request({ permissions: ['downloads', 'downloads.ui'] }).catch(() => false);
  if (!g) { ok.disabled = false; say(ru ? 'Chrome не разрешил. Заметки всё равно хранятся в расширении' : 'Chrome said no. Notes are still kept in the extension', true); return; }
  ok.hidden = true;
  no.classList.add('main');
  say(ru ? 'Пишу файл…' : 'Writing the file…');
  await written();
});
no.addEventListener('click', () => window.close());
addEventListener('keydown', (e) => { if (e.key === 'Escape') window.close(); });
(async () => {
  const g = await chrome.permissions.contains({ permissions: ['downloads', 'downloads.ui'] }).catch(() => false);
  if (g) { ok.hidden = true; no.classList.add('main'); await written(); } else ok.focus();
})();
