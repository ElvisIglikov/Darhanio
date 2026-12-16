// feat/html-monitor.js — «Второй экран» (Second display; был «HTML-монитор»): окно Chrome на втором экране (или рядом с чатом) показывает всё, что открывают в чате.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/39-html.css.
// Опоры: D.el, D.html, D.signal, D.t, feat/html.js (D.hv.HV_ICONS, D.hv.HV_TEXT, D.hv.hvPdfCopy +5),
//   feat/html-panel.js (D.hv.hvOpen, D.hv.hv, D.hv.hvClose), kit/toast.js (D.ui.toast), kit/menu.js (D.menu.shut),
//   feat/html-tiles.js (D.hv.hvTileAdd).
// Зовут: feat/html-2.js ×3, feat/html-tiles-view.js ×2, feat/html-menu.js ×2, feat/viewer-6.js ×1,
//   feat/html-panel.js ×1, feat/html-win.js ×1, feat/attach-menu.js ×1.
// Отдаёт D.hvMon: label, put, show, showImg, panelBtn, winBtn, items.
// Пишет в чужое: D.hv.HV_ICONS.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - вместо «Новая вкладка → перетащить на второй экран → растянуть» каждый раз: одна кнопка включает режим, окно
//     ставит фон (bg/monitor.js: второй экран во весь экран; один экран — чат и монитор пополам; место запоминается).
//   - пока режим включён, щелчок по HTML-файлу, ссылке, вложению-HTML, плитке и превью, «Новая вкладка» — в одну
//     вкладку окна монитора (show), а не в просмотр рядом или плавающее окно. Явный выбор места в меню файла
//     («Рядом с чатом», «Плавающим окном») по-прежнему открывает у чата.
//   - что берём: HTML, .md, PDF (файлы и копии с claude.ai) и ссылки на сайты, которые Darhanio и так открывает у себя в
//     просмотре, — то, что просмотр показал бы рядом. Папки, картинки и прочее — как без монитора.
//   - состояние — ключ darhanio-hmon в chrome.storage.local (пишет только фон): кнопки во всех вкладках чата горят
//     сразу, окно монитора закрыли — гаснут сами.
// Камни:
//   - щелчок решается сразу (preventDefault уже сделан), ответ фона — позже: не вышло — просмотр рядом, как без монитора.
//   - кнопку окна HTML строит kit/win.js после winBtn — состояние кнопке ставим следующим микрозаданием (sync).
// Проверка: стенд live/ — включить кнопкой у просмотра, открыть 2–3 HTML из ленты (одна вкладка в окне монитора),
//   закрыть окно монитора (кнопка гаснет), включить снова (окно на прежнем месте).
(() => {
  const D = globalThis.Darhanio;
  const { html } = D;
  const KEY = 'darhanio-hmon'; // bg/monitor.js
  let on = false;
  // Просто экран на ножке, без знаков внутри (был со знаком «</>» — читался как «код»). У кнопки «Отобразить на мониторе»
  // в шапке окна HTML значок другой — два экрана (feat/html.js, displays): рядом они не путаются.
  // here — «На этом экране»: ноутбук (экран, за которым сидят).
  Object.assign(D.hv.HV_ICONS, { hmon: D.hv.HV_ICONS.monitor, here: ['M6 5h12a1 1 0 0 1 1 1v9H5V6a1 1 0 0 1 1-1z', 'M2.5 18.5h19'] });
  const label = () => D.t('Второй экран', 'Second display');
  // Подпись под пунктом меню: функция редкая — пункт сам объясняет, зачем он.
  const desc = () => D.t('Выберите экран — туда пойдут картинки, HTML и .md из чата. Удобно, если есть второй монитор.',
    'Pick a display — images, HTML and .md from the chat show up there. Handy if you have a second monitor.');
  const sync = () => {
    for (const b of document.querySelectorAll('[data-eo-hv="hmon"], [data-eo-win-btn="hmon"]')) b.setAttribute('aria-pressed', String(on));
  };
  const send = (msg) => new Promise((res) => {
    try {
      chrome.runtime.sendMessage({ type: 'darhanio:html-monitor', lang: D.t('ru', 'en'), ...msg }, (r) => res(chrome.runtime.lastError ? { error: 'noext' } : r || {}));
    } catch { res({ error: 'noext' }); }
  });
  try {
    chrome.storage.local.get(KEY, (r) => { if (chrome.runtime.lastError || D.signal.aborted) return; on = !!r?.[KEY]; sync(); });
    const onMonitor = (ch, area) => {
      if (area !== 'local' || !ch[KEY] || D.signal.aborted) return;
      const was = on;
      on = !!ch[KEY].newValue;
      sync();
      if (was && !on && document.visibilityState === 'visible') D.ui.toast(D.t('Второй экран выключен', 'Second display off'));
    };
    chrome.storage.onChanged.addListener(onMonitor);
    D.signal.addEventListener('abort', () => { if (chrome.runtime?.id) chrome.storage.onChanged.removeListener(onMonitor); });
  } catch { on = false; } // копия расширения устарела — кнопка просто не горит

  // Включить: фон открывает окно и ставит его; файл, открытый сейчас у чата, сразу уходит на монитор (done — закрыть его у чата).
  async function toggle(found, done) {
    D.menu.shut();
    if (on) {
      const r = await send({ cmd: 'off' });
      if (r?.error) D.ui.toast(r.error === 'noext' ? D.hv.HV_TEXT.noext : D.t('Не вышло выключить второй экран', 'Couldn’t turn off Second display'));
      return;
    }
    const r = await send({
      cmd: 'on', theme: html.dataset.eoTheme === 'light' ? 'light' : 'dark', ext: screen.isExtended === true,
      area: { left: screen.availLeft, top: screen.availTop, width: screen.availWidth, height: screen.availHeight },
    });
    if (!r?.ok) { D.ui.toast(r?.error === 'noext' ? D.hv.HV_TEXT.noext : D.t('Не вышло открыть второй экран', 'Couldn’t open Second display')); return; }
    on = true;
    sync();
    if (found && go(found)) done?.();
    D.ui.toast(D.t('Второй экран включён: файлы и ссылки из чата — в его окне', 'Second display on: files and links from the chat open in its window'), 3200);
  }

  // { img: адрес } — картинка из её меню (feat/attach-menu.js), остальное — файл или ссылка.
  const go = (found) => (found?.img ? showImg(found.img) : show(found));

  // Открыть файл на втором экране (кнопка над превью в ленте): режим выключен — включить, файл уйдёт
  // туда же; включён — показать там. Не для второго экрана (папка и т. п.) — как обычно, у чата.
  function put(found, done) {
    D.menu.shut();
    if (!on) return toggle(found, done);
    if (go(found)) done?.(); else if (found && !found.img) D.hv.hvOpen(found);
  }

  /* Подсказка, один раз на установку: второй экран подключён (screen.isExtended), режим выключен, а файл открывают у
     чата — плашка называет кнопку. Ключ HINT пишет страница; без второго экрана плашки нет вовсе. */
  const HINT = 'darhanio-hmon-hint';
  let hinted = false;
  function hint(found) {
    if (hinted || screen.isExtended !== true || found?.kind !== 'file' || !chrome.runtime?.id) return; // копия расширения устарела — без подсказки
    hinted = true;
    chrome.storage.local.get(HINT, (r) => {
      if (chrome.runtime.lastError || r?.[HINT] || on || D.signal.aborted) return;
      chrome.storage.local.set({ [HINT]: 1 });
      D.ui.toast(D.t('Подключён второй экран: кнопка «Второй экран» откроет файл там', 'A second display is connected: the “Second display” button opens the file there'), 6000);
    });
  }

  // Показать на мониторе; false — монитор выключен или это не для него (вызывающий открывает как обычно).
  function show(found) {
    if (!on && found) hint(found);
    if (!on || !found) return false;
    const p = (found.path || found.url || '').split(/[?#]/)[0];
    const copy = D.hv.hvPdfCopy(found);
    let msg = null;
    if (found.url && (found.kind === 'web' || (found.kind === 'file' && /\.(?:html?|md|markdown|pdf)$/i.test(p)))) {
      // внешний .md идёт на монитор напрямую, в viewer — только файл.
      msg = { url: found.url, viewer: found.kind === 'file' && D.hv.HV_MD.test(p), copy, page: found.page || 0 };
    } else if (!found.url && found.dl && D.hv.HV_COPY.test(found.dl)) {
      msg = { copy: found.dl, pdf: !!copy, name: found.dlName || found.name || '' };
    } else if (D.hv.hvRel(found) && /\.(?:html?|md|markdown|pdf)$/i.test(found.raw)) {
      // Относительный путь — сперва папка сессии, как у просмотра; не нашли — просмотр сам скажет почему.
      D.hv.hvAskFolder(found).then((f) => { if (!f || !show(f)) D.hv.hvOpen(f || found); });
      return true;
    }
    if (!msg) return false;
    if (msg.url && found.kind === 'file') D.hv.hvTileAdd(found, true); // открытый файл — в колонку и «просмотрен», как у hvOpen
    send({ cmd: 'show', ...msg }).then((r) => {
      if (r?.ok) return;
      if (r?.off) { on = false; sync(); }
      D.ui.toast(D.t('Второй экран не ответил — открыл здесь', 'Second display didn’t respond — opened here')); // файл — окном, не панелью
      D.hv.hvOpen(found);
    });
    return true;
  }

  /* Картинка из чата (родной просмотр claude.ai → feat/viewer-6.js, lbHandoff): при включённом режиме — на второй экран,
     как HTML. Адрес сайта фон открывает сам; data: и blob: — страницей monitor.html (картинку несёт фон, blob: страницы
     чата окну монитора не виден — сперва в data:). false — режим выключен, просмотр открывается как обычно. */
  function showImg(src) {
    if (!on || typeof src !== 'string' || !/^(?:https?:|data:image\/|blob:)/i.test(src)) return false;
    const go = async () => {
      let img = src;
      if (/^blob:/i.test(img)) {
        const b = await (await fetch(img)).blob();
        img = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
      }
      return send(/^https?:/i.test(img) ? { cmd: 'show', url: img } : { cmd: 'show', img });
    };
    go().catch(() => ({})).then((r) => {
      if (r?.ok) return;
      if (r?.off) { on = false; sync(); }
      D.ui.toast(D.t('Второй экран не показал картинку', 'Second display couldn’t show the image'));
    });
    return true;
  }

  // Кнопка в полосе просмотра рядом с «Новая вкладка» (feat/html-panel.js): включение уносит файл на монитор.
  function panelBtn(btn) {
    const b = btn('hmon', label(), () => toggle(D.hv.hv?.found, () => D.hv.hvClose()));
    b.setAttribute('aria-pressed', String(on));
    return b;
  }
  // Кнопка в шапке плавающего окна HTML (feat/html-win.js) — то же; close закрывает это окно.
  function winBtn(btn, found, close) {
    queueMicrotask(sync);
    return btn('hmon', label(), () => toggle(found, close));
  }
  /* Пункты меню файла (правая кнопка по ссылке, плитке, превью), одинаково у HTML, .md и ссылок. «Второй экран» — галочка:
     режим включён; выключенный включается, и файл уходит туда. Пока режим включён, под ним — «На этом экране» (here —
     открыть у чата, как без второго экрана); «Открыть» и щелчок тогда ведут на второй экран. Наши пункты — первыми, у
     «Второго экрана» подпись второй строкой (.eo-ctx-desc); метки data-eo-own ставит hvMenu (feat/html-menu.js),
     «Добавить закладку» встаёт под ними. Картинка (меню картинки feat/attach-menu.js) — found { img: адрес }:
     один пункт без галочки, как кнопка над превью (put — выключен: включить и показать, включён: показать), одной
     строкой — её меню бывает родным меню claude.ai, где галочки и второй строки нет. */
  const items = (found, here) => (found?.img ? [{ id: 'hmon', icon: D.hv.hvIcon('hmon', 16), label: label(), run: () => put(found) }] : [{
    id: 'hmon', icon: D.hv.hvIcon('hmon', 16), check: on, run: () => toggle(on ? null : found),
    label: D.el('span', { class: 'eo-ctx-two' }, label(), D.el('span', { class: 'eo-ctx-desc' }, desc())),
  }, on && { id: 'here', icon: D.hv.hvIcon('here', 16), label: D.t('На этом экране', 'On this display'), run: here }]);

  D.hvMon = { label, put, show, showImg, panelBtn, winBtn, items };
})();
