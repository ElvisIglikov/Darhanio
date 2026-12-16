// shared/consts.js — общие данные фона и страницы: таблица всех типов сообщений между частями расширения (кто шлёт, кто принимает) и шаги масштаба.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.signal.
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - одна опись сообщений (Р2.9): типы жили строками в двух десятках мест — фон, страница, viewer.js,
//     hvframe.js, copy.js, pdfthumb.js, sysperm.js, fiber.js, share.js. Здесь — каждый тип один раз: канал, кто шлёт,
//     кто принимает, что несёт. tools/check.js (п. 7) сверяет: тип, которого нет в таблице, — ошибка.
//   - только данные: файл грузится в мир расширения раньше core/ns.js, D не трогает; наружу — globalThis.DarhanioConsts
//     (как DarhanioExt у расширений). Фону — importScripts('shared/consts.js') первой строкой background.js (фон —
//     обычный service worker, файл ставит globalThis); сейчас фон его не грузит. Спутники таблицу не грузят:
//     совпадение их строк с таблицей сверяет check.js. Потребители не переведены и срока нет: строки в их коде
//     прежние, globalThis.DarhanioConsts читают только юниты (consts.test.js, masshtab.test.js); решать вместе с
//     переводом фона.
//   - ZOOMS — шаги масштаба одним массивом: сейчас копии в bg/life.js (ZOOMS) и feat/uizoom.js (HV_ZOOMS); равенство
//     трёх копий держит tools/test/unit/masshtab.test.js, пока потребители не переведены.
// Камни:
//   - присвоение, а не const на верхнем уровне: после автообновления фон вставляет скрипты во вкладку второй раз —
//     повторный const в том же мире бросил бы SyntaxError.
//   - канал 'dom' — CustomEvent на document или window: так мир расширения говорит с миром страницы (fiber.js) и сам с
//     собой; 'post' — window.postMessage между рамками; 'runtime' — chrome.runtime.sendMessage фону; 'tabs' —
//     chrome.tabs.sendMessage во вкладку (от фона или от страницы share.html).
//   - sysperm.js шлёт не { darhanio: тип }, а { darhanioSys: итог } — отдельной строкой SYS ниже.
// Проверка: node tools/check.js (п. 7 — все типы в таблице); node tools/test/unit/run.js (consts.test.js, masshtab.test.js).
(() => {
  // Кто: 'фон' — части bg/*.js (их грузит background.js); 'страница' — модули мира расширения во вкладке claude.ai
  // (core/, kit/, feat/); остальное — файл-спутник. Файлы — те, где тип сейчас написан строкой.
  const msg = (kanal, shlyot, prinimaet, chto) => Object.freeze({ kanal, shlyot: Object.freeze(shlyot), prinimaet: Object.freeze(prinimaet), chto });
  const MSG = Object.freeze({
    // ── Страница → фон (chrome.runtime.sendMessage) ──
    'darhanio:awake': msg('runtime', ['feat/modes.js'], ['bg/life.js'], '«Не засыпать»: { on } — переключить, {} или { old } — спросить → { ok, on }'),
    'darhanio:bm-menu': msg('runtime', ['feat/bookmarks-2.js'], ['bg/sys.js'], 'пункт «Добавить закладку» в меню Chrome: { on, title }'),
    'darhanio:blob': msg('runtime', ['feat/bookmarks-4.js', 'feat/html-tiles.js'], ['bg/blobs.js'], 'большие данные закладок и картинки человека колонки «Файлы чата» в IndexedDB: { get: [ключи] } → { v } | { put: { ключ: значение }, del: [ключи] } → { ok } | { move } → { moved, left }'),
    'darhanio:bm-shot': msg('runtime', ['feat/bm-manager.js'], ['bg/sys.js'], 'снимок места закладки: { id, vw, rect }'),
    'darhanio:chat-swing': msg('runtime', ['feat/nav-pryzhok.js'], ['bg/tabs.js'], 'событие качелей чатов: { op: seen | left | gone, path, tab, at, src, n } — фон по очереди кладёт в журнал пары в chrome.storage.local'),
    'darhanio:check-update': msg('runtime', ['feat/viewer-2.js'], ['bg/life.js'], 'проверить обновление сейчас'),
    'darhanio:displays': msg('runtime', ['feat/html-win.js'], ['bg/tabs.js'], 'список экранов → { ok, list }'),
    'darhanio:dl-files': msg('runtime', ['kit/download.js', 'feat/select-3.js'], ['bg/disk.js'], 'скачать файлы: { files: [{ url, filename }] }'),
    'darhanio:dl-perm': msg('runtime', ['kit/download.js', 'feat/select-3.js'], ['bg/disk.js'], 'есть ли право на загрузки'),
    'darhanio:dl-show': msg('runtime', ['feat/select-3.js'], ['bg/disk.js'], 'показать скачанное в Finder: { id }'),
    'darhanio:notes-file': msg('runtime', ['ext/notes-a/notes.js', 'ext/notes-b/notes.js'], ['bg/disk.js'], 'файл заметок: показать в Finder { path } или окошко права { win }'),
    'darhanio:notes-write': msg('runtime', ['notesfile.js'], ['bg/disk.js'], 'записать файл заметок сейчас: { path }'),
    'darhanio:notes-back': msg('runtime', ['ext/notes-a/notes.js', 'ext/notes-b/notes.js'], ['bg/disk.js'], 'заметки вернулись из копии страницы — фон ставит dnotes.back (ТЗ §3.2.6) → { ok }'),
    'darhanio:notes-merge': msg('runtime', ['ext/notes-a/notes.js', 'ext/notes-b/notes.js'], ['bg/disk.js'], 'слить заметки из текста notes.md: { text } → { n }'),
    'darhanio:notes-file-part': msg('runtime', ['ext/notes-a/notes-files.js', 'ext/notes-b/notes-files.js'], ['bg/notes-files.js'], 'вложение заметки в IndexedDB, запись и чтение частями'),
    'darhanio:notes-reminder': msg('runtime', ['ext/notes-a/notes.js', 'ext/notes-b/notes.js'], ['bg/notes.js'], 'напоминания заметок: возможности Chrome, сохранить, снять или отметить прочитанным'),
    'darhanio:ext': msg('runtime', ['feat/ext-api.js'], ['bg/tabs.js'], 'загрузить своё расширение во вкладку: { id, files? } — files из EXT_LIST, нет — ext/<id>.js'),
    'darhanio:mods-run': msg('runtime', ['feat/mods.js'], ['bg/mods.js'], 'модуль пользователя из хранилища — в его мир userScripts: { id, ru, nonce } → { ok } | { error }'),
    'darhanio:mods-call': msg('runtime', ['feat/mods.js'], ['bg/mods.js'], 'вызов в мир модуля пользователя: { id, fn: open|closed|menu|pick|stop, arg } → { ok, r }'),
    'darhanio:mods-perm': msg('runtime', ['feat/mods.js'], ['bg/mods.js'], 'есть ли chrome.userScripts: { open? } → { us }; open — карточка Darhanio в chrome://extensions'),
    'darhanio:mods-x': msg('runtime', ['ext/most.js'], ['bg/mods.js'], 'вызов из мира модуля (onUserScriptMessage): { id, nonce, op, arg } → darhanio:mods-do'),
    'darhanio:mods-do': msg('tabs', ['bg/mods.js'], ['feat/mods.js'], 'вызов модуля в свой документ: { id, nonce, op: store-get|store-set|float|close|title|size|menu|toast, arg } → { ok, r? }'),
    'darhanio:find-file': msg('runtime', ['feat/ovf.js'], ['bg/disk.js'], 'путь большого файла по имени и размеру: { files: [{ name, size }], cwd } → { paths, error? }'),
    'darhanio:focus-tab': msg('runtime', ['feat/html-menu.js'], ['bg/tabs.js'], 'перейти на вкладку: { tabId }'),
    'darhanio:html-monitor': msg('runtime', ['feat/html-monitor.js', 'monitor.js'], ['bg/monitor.js'], '«Второй экран»: { cmd: on | off | show | place | ready, url, viewer, copy, page, area, ext }'),
    'darhanio:icon-list': msg('runtime', ['feat/themes-more.js'], ['bg/icon.js'], 'варианты значка в панели Chrome → { ok, cur, list: [{ id, name, group, names: [ru, en], groups: [ru, en], src }] }: { lang }'),
    'darhanio:icon-set': msg('runtime', ['feat/themes-more.js'], ['bg/icon.js'], 'выбрать значок в панели Chrome: { id }'),
    'darhanio:kt-limits': msg('runtime', ['feat/limits.js'], ['bg/sys.js'], 'лимиты недели для KlodTray: { at, usage }'),
    'darhanio:link-meta': msg('runtime', ['feat/feed-links.js'], ['bg/sys.js'], 'превью ссылки в ленте: { url } → { ok, status, url, title, desc, image, site, icon } | { ok: false, status } | { error }'),
    'darhanio:open-file': msg('runtime', ['feat/html-panel.js', 'feat/html-menu.js'], ['bg/tabs.js'], 'открыть файл во вкладке: { url, viewer, copy, page, focusOnly }'),
    'darhanio:open-on-display': msg('runtime', ['feat/html-win.js'], ['bg/tabs.js'], 'открыть окно на экране: { url, display, viewer }'),
    'darhanio:open-tab': msg('runtime', ['feat/bookmarks-2.js', 'feat/nav-newtab.js', 'feat/nav-pryzhok.js'], ['bg/tabs.js'], 'новая вкладка рядом: { url }; с only, from и jump — только на вкладку, где чат уже открыт, если отправитель всё там же и прыжок жив → { ok, stale }'),
    'darhanio:reload': msg('runtime', ['feat/watchdog.js'], ['bg/life.js'], 'перезагрузить расширение'),
    'darhanio:share-open': msg('runtime', ['feat/select-3.js'], ['bg/disk.js'], 'открыть share.html со снимком: { snap, theme, lang }'),
    'darhanio:sys': msg('runtime', ['feat/limits-sys.js'], ['bg/sys.js'], 'память и процессор (chrome.system.*)'),
    'darhanio:title': msg('runtime', ['feat/html.js', 'feat/html-tiles.js', 'feat/html-2.js'], ['bg/sys.js'], 'заголовок файла file://: { url } → { ok, title }'),
    'darhanio:update-state': msg('runtime', ['feat/viewer-2.js'], ['bg/life.js'], 'готово ли обновление → { version }'),
    'darhanio:zoom': msg('runtime', ['feat/uizoom.js', 'feat/html-menu.js'], ['bg/life.js'], 'масштаб вкладки шагом: { step, fine, def } (def — масштаб человека по умолчанию для step: \'reset\')'),
    'darhanio:zoom-tab': msg('runtime', ['zoom.js'], ['bg/life.js'], 'масштаб вкладки, заданный страницей: { z }'),
    // ── Фон → вкладка (chrome.tabs.sendMessage) ──
    'darhanio:swing-alive': msg('tabs', ['bg/tabs.js'], ['feat/nav-pryzhok.js'], 'качели чатов: жив ли ещё прыжок { jump } этого документа → true | false (перед выводом вкладки цели)'),
    'darhanio:awake-state': msg('tabs', ['bg/life.js'], ['feat/modes-2.js'], '«Не засыпать» сменилось: { on } — всем вкладкам claude.ai'),
    'darhanio:bm-add': msg('tabs', ['bg/sys.js'], ['feat/viewer-2.js'], 'пункт «Добавить закладку» нажат в меню Chrome'),
    'darhanio:ping': msg('tabs', ['bg/life.js'], ['feat/viewer-2.js'], 'жива ли копия скрипта во вкладке → { ok }'),
    'darhanio:update-ready': msg('tabs', ['bg/life.js'], ['feat/viewer-2.js'], 'обновление готово: { version }'),
    'darhanio:zoom-keep': msg('tabs', ['bg/life.js'], ['zoom.js'], 'Chrome сменил масштаб вкладки: { z }'),
    'darhanio:read-ok': msg('tabs', ['bg/tabs.js'], ['feat/html-panel.js'], 'проверить разовый запрос в той же вкладке: { nonce, src } → true'),
    'darhanio:read-check': msg('runtime', ['viewer.js', 'vidfile.js', 'pdfthumb.js'], ['bg/tabs.js'], 'подтвердить запрос файла, листов PDF или текста правки: { nonce } → true'),
    // ── Страницы расширения → вкладка (chrome.tabs.sendMessage) ──
    'darhanio:sel-data': msg('tabs', ['share.js'], ['feat/select-3.js'], 'данные выбранного: { i, snap }'),
    'darhanio:sel-logged': msg('tabs', ['share.js'], ['feat/select-3.js'], 'журнал скачанного: { how, ids, indices?, snap }'),
    'darhanio:sel-snap': msg('tabs', ['share.js'], ['feat/select-3.js'], 'снимок выбранного: { snap }'),
    // ── Мир расширения → мир страницы (CustomEvent; fiber.js — мир MAIN) ──
    'darhanio:draft': msg('dom', ['feat/sync-prompt.js'], ['fiber.js'], 'черновик поля — в состояние claude.ai'),
    'darhanio:fiber-cwd': msg('dom', ['feat/html.js'], ['fiber.js'], 'папка сессии из React'),
    'darhanio:fiber-diag': msg('dom', [], ['fiber.js'], 'разбор узла для отладки — шлют руками из консоли'),
    'darhanio:fiber-file': msg('dom', ['feat/html.js', 'feat/viewer-8.js'], ['fiber.js'], 'файл карточки из React'),
    'darhanio:fiber-steps': msg('dom', ['feat/annot-mark.js'], ['fiber.js'], 'фигуры редактора картинок из React'),
    'darhanio:fiber-mode': msg('dom', ['feat/modes.js'], ['fiber.js'], 'режим чата из React'),
    'darhanio:fiber-path': msg('dom', ['feat/html.js'], ['fiber.js'], 'путь ссылки из React'),
    'darhanio:fiber-session': msg('dom', ['feat/header.js'], ['fiber.js'], 'сессия чата из React'),
    'darhanio:fiber-time': msg('dom', ['feat/folds-feed.js'], ['fiber.js'], 'время ответа из React'),
    // ── Внутри мира расширения (CustomEvent) ──
    'darhanio:notes-side': msg('dom', ['ext/notes-a/notes.js', 'ext/notes-b/notes.js'], ['feat/nav-notes.js'], 'открыть заметки в левой панели: { id }'),
    'darhanio:folds-stop': msg('dom', ['folds.js'], ['feat/folds-start.js'], 'новая копия свёрток гасит старую'),
    'darhanio:predock': msg('dom', [], ['feat/dock-4.js'], 'поле на место правой панели — для проверки руками'),
    'darhanio:stop': msg('dom', ['core/ns.js'], ['core/loop-3.js'], 'новая копия скрипта гасит старую (D.signal)'),
    'darhanio:sync-sent': msg('dom', [], ['feat/sync.js'], 'отправлено в другом окне — для проверки руками'),
    // ── Между рамками (window.postMessage, { darhanio: тип }) ──
    'hv': msg('post', ['viewer.js'], ['feat/html-panel.js', 'feat/html-win.js'], 'состояние просмотра: { id, state, code, text, fit, cols }'),
    'hv-bg': msg('post', ['hvframe.js'], ['viewer.js'], 'фон файла под рамкой: { bg } — цвет или пусто'),
    'hv-blank': msg('post', ['hvframe.js'], ['viewer.js'], 'страница пустая или битая: { broken }'),
    'hv-cmd': msg('post', ['feat/html-panel.js', 'feat/html-2.js', 'feat/html-menu.js'], ['viewer.js'], 'команда просмотру: { id, cmd, … }, file и get — с nonce и портом ответа'),
    'hv-cols': msg('post', ['viewer.js'], ['hvframe.js'], 'колонки: { n }'),
    'hv-copy': msg('post', ['viewer.js'], ['copy.js'], 'текст для копии: { text, z }'),
    'hv-copy-ok': msg('post', ['copy.js'], ['viewer.js'], 'копия показана'),
    'hv-copy-ready': msg('post', ['copy.js'], ['viewer.js'], 'рамка копии готова'),
    'hv-down': msg('post', ['hvframe.js', 'copy.js'], ['viewer.js'], 'Shift+↓ или двойная «/» в рамке — лента на дно'),
    'hv-esc': msg('post', ['hvframe.js', 'copy.js'], ['viewer.js'], 'Esc в рамке'),
    'hv-fit': msg('post', ['hvframe.js'], ['viewer.js'], 'вписать: { fit, cols }'),
    'hv-hi': msg('post', ['hvframe.js'], ['viewer.js'], 'рамка загрузилась'),
    'hv-key': msg('post', ['hvframe.js'], ['viewer.js'], '⌘+/⌘−/⌘0 в рамке: { z }'),
    'hv-print': msg('post', ['viewer.js'], ['hvframe.js', 'copy.js'], 'печать'),
    'hv-pv': msg('post', ['viewer.js'], ['hvframe.js'], 'рамка — превью'),
    'hv-scroll': msg('post', ['viewer.js'], ['hvframe.js'], 'прокрутка: { dx, dy }'),
    'hv-zoom': msg('post', ['viewer.js'], ['hvframe.js', 'copy.js'], 'масштаб: { z }'),
    'pdf-thumb': msg('post', ['feat/pdf.js'], ['pdfthumb.js'], 'запрос { id, url, w, nonce }, в порт — { id, n, pages | error }'),
    'pdf-thumb-ready': msg('post', ['pdfthumb.js'], ['feat/pdf.js'], 'рамка превью PDF готова'),
    'vid-file': msg('post', ['feat/video-feed.js'], ['vidfile.js'], 'запрос { nonce, url file:// ролика }, в порт — Blob или { error }'),
    'vid-file-ready': msg('post', ['vidfile.js'], ['feat/video-feed.js'], 'рамка роликов Мака готова'),
  });
  // Окошко «Разрешить» (sysperm.html): { darhanioSys: итог } через window.postMessage.
  const SYS = Object.freeze({ pole: 'darhanioSys', itogi: Object.freeze(['granted', 'denied', 'esc']), shlyot: 'sysperm.js', prinimaet: 'feat/limits-sys.js' });
  // Шаги масштаба ⌘+/⌘− (как у Chrome): bg/life.js ZOOMS, feat/uizoom.js HV_ZOOMS.
  const ZOOMS = Object.freeze([0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5]);
  globalThis.DarhanioConsts = Object.freeze({ MSG, SYS, ZOOMS });
})();
