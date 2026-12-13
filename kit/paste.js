// kit/paste.js — вставка ⌘V в наши поля: файл в буфере важнее текста-пути — вместо пути снимка встаёт имя файла.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL, D.early.
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Образец вызова (числа — docs/STANDART.md, «Полосы чисел»: ранний перехват paste — 1009):
//   — звать нечего: работает сам для каждого нашего поля (input, textarea, contenteditable с классом eo-… у самого
//   поля). Поле, которое картинку берёт само, ставит атрибут data-eo-shots и разбирает paste своим слушателем:
//   ta.setAttribute('data-eo-shots', '');
//   ta.addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])].filter((x) => x.type.startsWith('image/')); if (f.length) { e.preventDefault(); /* картинка — в поле */ } });
// Почему так:
//   - r25-vstavka: снимок Dictatorik, вставленный ⌘V в заметку Darhanio, встал текстом
//     «~/…/Library/Application\ Support/Dictatorik/Shots/….png» вместо картинки. Dictatorik кладёт в буфер одну
//     запись трёх видов: картинку PNG, сам файл (file-url) и путь простым текстом с «\» перед пробелами — для
//     Терминала (Dictator, Sources/Dictatorik/Clipboard.swift, ShotClipboard.items). Chrome отдаёт вставке и файл
//     (clipboardData.files), и путь (text/plain): поле ввода claude.ai берёт файл (прикрепляет плиткой), а input,
//     textarea и contenteditable без своего разбора — текст, то есть путь.
//   - наши поля картинку держать не умеют (заметки, поиск, название темы, калькулятор — текст). Как у claude.ai
//     (вложение — плиткой с именем, путь в текст не попадает) и у Finder («Скопировать» файл → в текстовое поле
//     встаёт его имя): вместо пути — имя файла, у пачки — имена через пробел.
//   - только когда в буфере есть файл: путь без файла (Finder ⌥⌘C «Скопировать путь до…», путь из Терминала) — это
//     путь, его и вставляем.
//   - захват на window (D.early), а не всплытие: поле названия темы (feat/themes-menu.js) гасит всплытие paste, чтобы
//     вставку не взял claude.ai; до слушателей поля дойти нельзя, поэтому поле с картинками помечается data-eo-shots.
//   - чужие поля не трогаем: наше — с классом eo-… у самого поля (не у предка: eo-… стоят и на <html>); поле ввода
//     claude.ai (D.SEL.prompt) — мимо всегда.
// Камни:
//   - вставка — document.execCommand('insertText'): одна запись в ⌘Z и событие input, как ввод с клавиатуры (заметки
//     сохраняются по input). Не вставилось — input и textarea: setRangeText и input руками.
//   - только настоящие нажатия (isTrusted): у поддельного paste браузер текст не вставляет — и нам нечего заменять.
//   - путь без файла картинки не даёт: страница file:// не читает. Фон прочёл бы (host_permissions file:///* уже есть),
//     только если у расширения включено «Разрешить доступ к URL файлов» (chrome://extensions) — здесь не делаем.
// Проверка: node tools/test/unit/run.js vstavka; стенд — снимок файлом в буфер (osascript) и ⌘V в заметку, поиск
//   заметок, поиск закладок (plans/shots/r25-vstavka/).
(() => {
  const D = globalThis.Darhanio;
  const FIELD = 'input, textarea, [contenteditable]:not([contenteditable="false"])';
  const ROOT = /^(\/|~\/|file:\/\/)/;
  /* Текст буфера — путь (пути) к файлу: имена через пробел, иначе null. Пути — через пробел, особые знаки — с обратной
     косой (как бросает файл в Терминал Finder и как кладёт Dictatorik); пробел без косой внутри пути — тоже путь:
     новый путь начинается с «/», «~/» или file://. Перенос строки — не путь (несколько строк текста). */
  function shotNames(text) {
    const s = String(text ?? '').trim();
    if (!s || /[\r\n]/.test(s)) return null;
    const toks = [];
    let cur = '', esc = false;
    for (const ch of s) {
      if (esc) { cur += ch; esc = false; } else if (ch === '\\') esc = true;
      else if (ch === ' ' || ch === '\t') { if (cur) toks.push(cur); cur = ''; } else cur += ch;
    }
    if (cur) toks.push(cur);
    const paths = [];
    for (const t of toks) {
      if (ROOT.test(t)) paths.push(t);
      else if (paths.length) paths[paths.length - 1] += ` ${t}`;
      else return null;
    }
    const names = paths.map((p) => {
      const n = p.replace(/\/+$/, '').split('/').pop();
      if (!p.startsWith('file://')) return n;
      try { return decodeURIComponent(n); } catch { return n; }
    });
    return names.length && names.every((n) => n && n !== '~') ? names.join(' ') : null;
  }
  function put(f, text) {
    if (document.execCommand('insertText', false, text)) return;
    if (typeof f.setRangeText !== 'function' || f.selectionStart == null) return; // поле без выделения (number, email)
    f.setRangeText(text, f.selectionStart, f.selectionEnd, 'end');
    f.dispatchEvent(new Event('input', { bubbles: true }));
  }
  D.early('paste', (e) => {
    if (e.defaultPrevented || !e.isTrusted) return;
    const f = e.target?.closest?.(FIELD);
    if (!f || f.closest(`${D.SEL.prompt}, [data-eo-shots]`) || ![...f.classList].some((c) => c.startsWith('eo-'))) return;
    const dt = e.clipboardData;
    if (!dt?.files?.length) return;
    const names = shotNames(dt.getData('text/plain'));
    if (!names) return;
    e.preventDefault();
    put(f, names);
  }, 1009);
})();
