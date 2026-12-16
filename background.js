// background.js — фон расширения (service worker MV3): автообновление разработчика и загрузка частей фона из bg/ по порядку.
//
// Опоры: — (D.* в фоне нет; только chrome.*).
// Зовут: никто — Chrome запускает по манифесту (background.service_worker).
// Отдаёт: BG — список частей фона (его же читает автообновление), fromChat — проверка отправителя команд.
// Почему так:
//   - распил-2: был один файл на 669 строк из восьми подсистем; части — в bg/ (bg/README.md — какая
//     подсистема где и какой тип сообщения какая часть принимает). Здесь — только вход: что грузить и в каком порядке.
//   - importScripts, а не модули: фон в манифесте без "type": "module"; importScripts синхронный, части выполняются
//     при старте в порядке BG — слушатели ставятся до первого события, в том же порядке, что до распила.
//   - автообновление (блок между метками dev ниже) остаётся здесь: tools/build-store.sh вырезает его из пакета
//     магазина. Право alarms нужно и заметкам. Части bg/ оно сверяет через ...BG в FILES — новый файл bg/ дописать только в BG.
// Камни:
//   - importScripts — только с верхнего уровня при первом запуске: позже (в обработчике, после await) Chrome его не даст.
//   - части — обычные скрипты в одном глобальном окружении: имена верхнего уровня разных частей не повторять.
//   - пакет магазина и выпуск берут bg/ по строке «bg/» в tools/files.txt.
// Проверка: node tools/check.js --base main; bash tools/build-store.sh (zip с bg/); стенд tools/test/run.js — фон
//   поднимается, оживление и сообщения отвечают.
// Образец вызова (новая часть фона):
//   const BG = [..., 'bg/<часть>.js'];   // + строка в bg/README.md

const BG = ['bg/tabs.js', 'bg/life.js', 'bg/blobs.js', 'bg/sys.js', 'bg/disk.js', 'bg/notes.js', 'bg/notes-files.js', 'bg/mods.js', 'bg/icon.js', 'bg/monitor.js']; // части фона по порядку исходного файла

// У hvframe.js на сторонних сайтах тот же id расширения. Команды фону — только от верхней страницы чата.
// Окна самого расширения (monitor.html, notesfile.html) проверяют отдельно у их двух команд.
const fromChat = (sender) => sender.id === chrome.runtime.id && sender.origin === 'https://claude.ai'
  && sender.frameId === 0 && sender.tab?.id != null;

// ── dev:start (автообновление разработчика; tools/build-store.sh вырезает этот блок)
// Darhanio: автообновление во время разработки.
// Работает только у распакованного расширения (у установленного из Chrome Web Store есть update_url).
// Каждые пару секунд сверяет файлы расширения на диске; если они поменялись — перезагружает расширение;
// открытые вкладки после перезагрузки оживляет общая часть (reviveTabs, bg/life.js).
const DEV = !('update_url' in chrome.runtime.getManifest());
const FILES = ['manifest.json', 'background.js', ...BG, ...new Set([...chrome.runtime.getManifest().content_scripts.flatMap((c) => c.js || []),
  ...chrome.runtime.getManifest().web_accessible_resources.flatMap((w) => w.resources).filter((f) => f.startsWith('css/'))]), 'folds.js', 'folds.css', 'fiber.js', 'hvframe.js', 'viewer.html', 'viewer.js', 'zoom.js', 'wco.js', 'ext/calc.js', 'ext/calc.css', 'ext/calendar.js', 'ext/calendar.css', 'ext/notes-format.js', 'ext/notes-a/notes-draw.js', 'ext/notes-a/notes-files.js', 'ext/notes-a/notes.js', 'ext/notes-a/notes.css', 'ext/notes-b/notes-draw.js', 'ext/notes-b/notes-files.js', 'ext/notes-b/notes.js', 'ext/notes-b/notes.css', 'ext/most.js', 'share.html', 'share.js', 'lib/zipstore.js', 'pdfthumb.html', 'pdfthumb.js', 'copy.html', 'copy.js', 'sysperm.html', 'sysperm.js', 'notesfile.html', 'notesfile.js'];

async function fingerprint() {
  const texts = await Promise.all(FILES.map((f) => fetch(chrome.runtime.getURL(f), { cache: 'no-store' }).then((r) => r.text())));
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texts.join('\u0000')));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function check() {
  const now = await fingerprint().catch(() => null);
  if (!now) return;
  const { fp } = await chrome.storage.session.get('fp');
  if (!fp) return chrome.storage.session.set({ fp: now });
  if (fp !== now) chrome.runtime.reload();
}

if (DEV) {
  chrome.alarms.create('darhanio-dev', { periodInMinutes: 1 / 30 }); // Chrome может поднять до 30 с
  chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'darhanio-dev') check(); });
  chrome.runtime.onInstalled.addListener(() => check());
}
// ── dev:end

// Части фона (bg/README.md): вкладки и окна, жизнь вкладки (оживление, обновление, масштаб, сон), сведения и закладки,
// диск (загрузки, путь файла, заметки).
importScripts(...BG);
