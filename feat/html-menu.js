// feat/html-menu.js — меню и щелчки просмотра HTML: меню места и файла, действия пунктов, перехват щелчка и клавиш.
// Распил-2 из feat/html.js: всё, что человек нажимает по файлу, ссылке и кнопке места.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/39-html.css.
// Опоры: D.SEL, D.el, D.signal, D.t, feat/html.js (D.hv.HV_MODE_KEY, D.hv.HV_MODES, D.hv.HV_MD +11),
//   feat/html-panel.js (D.hv.hvForeign, D.hv.hvCopyTab, D.hv.hvOpen +8),
//   feat/html-win.js (D.hvw.hvToFloat, D.hvw.hvOpenWin, D.hvw.hvwLayItems +1),
//   kit/menu.js (D.menu.open, D.menu.shut, D.menu.SVG), feat/html-2.js (D.hv.HV_PV_MODE_KEY, D.hv.hvIsHtml),
//   feat/html-monitor.js (D.hvMon.show, D.hvMon.items), feat/viewer-8.js (D.viewer.ATT_TILE, D.viewer.attShare),
//   feat/uizoom.js (D.uizoom.uiZoomAsk, D.uizoom.zoomDef), core/store-2.js (D.store.lookSet),
//   kit/toast.js (D.ui.toast), feat/select-3.js (D.select.selShare), feat/mods-chat.js (D.modsChat.menuItems),
//   feat/files.js (D.files.fileDlGo), kit/overlay.js (D.overlay.shown).
// Зовут: feat/html-panel.js ×5, feat/html-tiles-view.js ×1, feat/html-2.js ×1, feat/html-win.js ×1, feat/feed-2.js ×1,
//   feat/files.js ×1.
// Отдаёт D.hv: hvNewTab, hvTabFail, hvPlaceMenu, hvPrint, hvShare, hvMenu.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - вход просмотра в одном файле: «щелчок открыл не то, нет пункта в меню, ⌘S или ⌘± не работают» — здесь; сама
//     панель — feat/html-panel.js.
//   - «Новая вкладка» — обычная вкладка Chrome, не отдельное окно; «Отдельным окном» как приложение отвергнуто.
//   - файл не HTML или сайт уже открыт вкладкой — фокус на неё, второй не открываем; HTML — сразу плавающим
//     окном (feat/html-win.js). Плитки и пункты меню — явный выбор вида, их это не касается.
//   - меню места — по образцу меню панели номеров: шапка, места-радио с галочкой, «Плавающим окном».
//   - с Cmd/Ctrl/Shift/Option щелчок и правая кнопка — как у claude.ai (код справа, меню Chrome).
// Камни:
//   - клик по файлу не HTML — исход ровно один (47eabee). Спрашиваем фон open-file с focusOnly, фон вкладку
//     только называет, переключаем отсюда (darhanio:focus-tab). Нет ответа за 1 с — просмотр рядом, поздний ответ
//     ничего не делает; закрыли вкладку в этот миг — тоже просмотр рядом. Срок и флаг settled не убирать — откроются оба.
//   - пункты «Новая вкладка» и «Показать в папке» решает hvForeign (feat/html-panel.js), а не регулярка пути (c3f24a8).
//   - Esc закрывает просмотр, только если фокус не в поле ввода и не открыто меню или окно claude.ai.
//   - слушатели click, contextmenu, keydown — на захвате; при загрузке ставятся последними из частей, как и были.
// Проверка: tools/test/zones/html/rezhimy.js, tools/test/zones/fajly/otkryt*.js; меню — сценарий
//   plans/shots/r41-html/zones/menyu/ (--zones-dir, --base main).
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const { HV_MODE_KEY, HV_MODES, HV_MD, HV_TEXT, hvIcon, hvMode, hvBase, hvFileUrl, HV_COPY, hvPdfCopy, hvRel,
    hvAskFolder, hvFind, hvAtt } = D.hv; // feat/html.js
  const { hvForeign, hvCopyTab, hvOpen, hvClose, hvPost, hvLeave, hvAsk, hvSave, hvLayout } = D.hv; // feat/html-panel.js

  function hvSetMode(m) {
    D.store.lookSet(HV_MODE_KEY, m);
    hvLayout();
  }
  /* Меню места: шапка, разделитель, места-радио со значком и галочкой у нынешнего, ниже — «Плавающим окном»
     (действие, не место — не в HV_MODES). Стрелки, Enter, Esc — общие у меню; с клавиатуры фокус — обратно на
     кнопку (как у меню панели номеров, hvtPinMenu). */
  function hvPlaceMenu(b) {
    const cur = hvMode();
    const { el: m } = D.menu.open({
      id: 'hv-place', anchor: b, head: HV_TEXT.place, label: HV_TEXT.place, cls: 'eo-cols-ctx', items: [
        { sep: true },
        // Место выбрал человек у просмотра, открытого кликом по превью, — так и открываем из превью дальше (круг 4).
        ...HV_MODES.map((id) => ({ id, icon: hvIcon(id, 16), label: HV_TEXT[id], check: id === cur, run: () => {
          if (D.hv.hv?.eoPv && D.hv.hv.eoPv === D.hv.hv.found?.url) { try { localStorage.setItem(D.hv.HV_PV_MODE_KEY, id); } catch {} }
          hvSetMode(id);
        } })),
        { sep: true },
        { id: 'float', icon: hvIcon('float', 16), label: HV_TEXT.float, run: () => D.hvw.hvToFloat() },
      ],
    });
    if (!m) return; // повторный щелчок закрыл меню
    m.eoAnchor = null; // прокрутка где угодно закрывает меню (feat/viewer-2.js: без якоря — любая)
    for (const x of m.querySelectorAll('.eo-ctx-item[data-eo-item]')) x.dataset.eoHv = x.dataset.eoItem; // пункты — по data-eo-hv, как кнопки панели
    const rm = m.remove;
    m.remove = () => { const had = m.contains(document.activeElement); rm(); if (had && b.isConnected) b.focus({ preventScroll: true }); };
  }
  // Ответ фона на «вкладку» (bg/tabs.js, open-file): ошибка или окно не вывелось — тост; true — сказали об отказе.
  // Второй раз не открываем: при error:'activate' вкладка уже есть.
  function hvTabFail(r) {
    if (r?.error) { D.ui.toast(D.t('Не вышло открыть вкладку', 'Couldn’t open tab')); return true; }
    if (r?.focused !== false) return false;
    D.ui.toast(r.otherWindow
      ? D.t('Вкладка открыта в другом окне. Не удалось переключиться', 'Tab opened in another window. Couldn’t switch to it')
      : D.t('Вкладка открыта. Не удалось вывести окно на передний план', 'Tab opened. Couldn’t bring the window to the front'));
    return true;
  }
  function hvNewTab(found) {
    D.menu.shut();
    if (!found) return;
    // поздний blocked загружаемого сайта рядом открыл бы его поверх новой вкладки — при любом пути сюда (клик,
    // «Открыть», «Новая вкладка»), и до второго экрана. Готовый просмотр и файлы оставляем.
    if (found.kind === 'web' && D.hv.hv?.found?.kind === 'web' && D.hv.hv.state === 'loading') hvClose();
    if (D.hvMon.show(found)) return; // включён «Второй экран» — туда (feat/html-monitor.js)
    if (!found.url) {
      if (!hvRel(found)) return D.ui.toast(HV_TEXT.nopath(found.raw || found.name));
      hvAskFolder(found).then((f) => (f ? hvNewTab(f) : D.ui.toast(HV_TEXT.nopath(found.raw || found.name))));
      return;
    }
    try {
      chrome.runtime.sendMessage({ type: 'darhanio:open-file', url: found.url, viewer: found.kind === 'file' && HV_MD.test(found.path || found.url), copy: hvPdfCopy(found), page: found.page || 0 }, (r) => {
        if (chrome.runtime.lastError) D.ui.toast(D.t('Не вышло открыть вкладку', 'Couldn’t open tab'));
        else hvTabFail(r);
      });
    } catch {
      if (found.kind === 'web') open(found.url, '_blank', 'noopener'); else D.ui.toast(HV_TEXT.noext);
    }
  }
  /* Печать: печатает сам файл в рамке — viewer.js → hvframe.js window.print(); .md — страница просмотра.
     PDF печатает своя кнопка просмотрщика Chrome в рамке. */
  function hvPrint() {
    if (!D.hv.hv?.found || D.hv.hv.state !== 'ok') return;
    if (/\.pdf$/i.test((D.hv.hv.found.path || D.hv.hv.found.url).split(/[?#]/)[0])) return D.ui.toast(D.t('У PDF печать — кнопкой справа вверху на самом листе', 'To print a PDF, use the button at the top right of the page'));
    hvPost({ cmd: 'print' });
  }
  /* Поделиться: файл — окном «Поделиться» расширения (share.html, как у выбранных файлов: меню «Поделиться» Мака,
     Telegram, WhatsApp, ZIP). Со страницы чата меню Мака не открывалось (web-share на claude.ai — см. 08c4113; на стенде
     allowsFeature('web-share') — false), и кнопка лишь молча копировала путь. Файл берёт viewer.js (странице claude.ai
     file:// не прочесть). Сайт — ссылкой: меню Мака, если страница его даёт, иначе ссылка в буфер (окно — только файлы). */
  async function hvShare(found) {
    if (!found) return;
    if (found.kind === 'file' && D.hv.hv?.state === 'ok') {
      const { frame, src, id } = D.hv.hv;
      const blob = await D.hv.hvRead(frame, src, { darhanio: 'hv-cmd', cmd: 'file', id }, 3000);
      if (D.hv.hv?.id !== id) return;
      const name = hvBase(found.path || found.url) || found.dlName || found.name;
      if (blob instanceof Blob && name) return D.select.selShare([{ data: blob, name, gname: name.replace(/\.[^.]+$/, '') }]);
    }
    if (found.kind === 'web' && navigator.share && document.featurePolicy?.allowsFeature?.('web-share') !== false) {
      try { await navigator.share({ url: found.url, title: found.name }); return; } catch (err) { if (err?.name === 'AbortError') return; }
    }
    hvCopy(found);
  }
  async function hvCopy(found) {
    D.menu.shut();
    if (hvRel(found)) found = (await hvAskFolder(found)) || found; // относительная ссылка — полный путь от папки сессии
    const text = found.path || found.url || found.raw || found.name;
    // Файл — путь в тосте, сайт — ссылка.
    const isPath = found.kind === 'file' && !!found.path;
    try { await navigator.clipboard.writeText(text); D.ui.toast(isPath ? D.t(`Путь скопирован: ${text}`, `Path copied: ${text}`) : D.t('Ссылка скопирована', 'Link copied')); }
    catch { D.ui.toast(isPath ? D.t('Не вышло скопировать путь', 'Couldn’t copy path') : D.t('Не вышло скопировать ссылку', 'Couldn’t copy link')); }
  }

  /* Меню файла (правая кнопка по карточке, ссылке, плитке, превью) — на движке D.menu (kit/menu.js, r41-dvizhok-c): Esc,
     стрелки, щелчок мимо и посадка у края — как у всех меню. Без якоря: прокрутка где угодно закрывает меню
     (feat/viewer-2.js), правая кнопка снова — новое меню у точки. Шапка — имя и папка — построителем. */
  const svgOf = (s) => { const t = document.createElement('template'); t.innerHTML = s; return t.content.firstElementChild; };
  function hvMenu(found, x, y) {
    const head = D.el('div', { class: 'eo-ctx-head', title: found.path || found.url || found.raw || '' }, found.name || found.url);
    // Вторая строка шапки — папка файла.
    const dir = found.kind === 'file' && found.path ? found.path.replace(/\/[^/]*$/, '') || '/' : '';
    if (dir) head.append(D.el('div', { class: 'eo-ctx-dir' }, dir.replace(/^\/Users\/[^/]+(?=\/|$)/, '~')));
    const item = (id, run) => ({ id, icon: hvIcon(id, 16), label: HV_TEXT[id], run });
    const foreign = hvForeign(found);
    // вложение в поле ввода — те же «Поделиться…» и «Удалить», что у скринов и роликов (tileMenu).
    const tile = found.att ? found.node?.closest?.(D.viewer.ATT_TILE) : null;
    const del = tile?.querySelector('[data-cds-attachment-remove]');
    /* Шапка — у файла (имя и папка); у ссылки на сайт её нет: длинный адрес человеку ни к чему. Первым — наш
       «Второй экран» (feat/html-monitor.js) с меткой data-eo-own: «Добавить закладку» (feat/bookmarks-2.js, ownTop)
       встаёт под ним, черта — под нашими пунктами. */
    // lib.onClose — плитка «Файлы чата»: выбранный пункт глушит превью номеров (feat/html-tiles-view.js, hvtHushMenu).
    D.menu.open({ id: 'hv-file', at: { x, y }, cls: 'eo-hv-ctx', onClose: found.lib?.onClose, build: (m) => {
      if (found.kind !== 'web') m.prepend(head);
      const own = [...m.querySelectorAll('[data-eo-item="hmon"], [data-eo-item="here"]')];
      own.forEach((b) => b.setAttribute('data-eo-own', ''));
      if (own.at(-1)?.nextElementSibling?.classList.contains('eo-ctx-sep')) own.at(-1).nextElementSibling.setAttribute('data-eo-own-sep', '');
    }, items: [
      // «Второй экран» с галочкой; включён — под ним «На этом экране»: у чата (feat/html-monitor.js).
      ...D.hvMon.items(found, () => (D.hv.hvIsHtml(found) && found.url ? D.hvw.hvOpenWin(found) : hvOpen(found))), // как щелчок без второго экрана
      { sep: true },
      ...(D.modsChat?.menuItems(found) || []), // r6-moduli2: файл *.darhanio.js — «Установить модуль» первым, под чертой
      // «Открыть» — файл плавающим окном (hvOpen без места; сайт,
      // копия из чата — в запомненном положении), затем три положения.
      // Включён «Второй экран» — «Открыть» ведёт туда, как щелчок; положения ниже — по-прежнему у чата.
      // Сайт — как щелчок: вкладкой; рядом с чатом — пунктом «Рядом с чатом».
      item('open', () => { if (found.kind === 'web') hvNewTab(found); else if (!D.hvMon.show(found)) hvOpen(found); }),
      // любой файл с адресом — и плавающим окном (HTML так открывает и клик).
      found.kind === 'file' && found.url && item('float', () => D.hvw.hvOpenWin(found)),
      ...HV_MODES.map((mode) => item(mode, () => hvOpen(found, mode))),
      /* «Новая вкладка»: сайт и файл, который может быть на этом Маке, — вкладкой Chrome (нет файла — вкладка
         сама пишет строку); файла облачной сессии (hvForeign) file:// не откроет — копия из чата во вкладке (viewer.html
         сам берёт её с claude.ai), копии нет — пункта нет. */
      found.url && (found.kind === 'web' || !foreign) ? item('tab', () => hvNewTab(found))
        : found.dl && (!found.att || HV_COPY.test(found.dl)) && item('tab', () => hvCopyTab(found)), // blob: вкладке не взять
      // HTML — колонками окон (нет окна — сперва открыть его).
      ...(D.hv.hvIsHtml(found) && found.url ? [{ sep: true }, ...D.hvw.hvwLayItems(() => D.hvw.hvwByUrl(found.url) || D.hvw.hvOpenWin(found))] : []),
      { sep: true },
      // Finder расширению Chrome не открыть — папку показывает вкладка Chrome со списком (как раздел 51).
      dir && !foreign && item('folder', () => hvNewTab({ kind: 'file', url: hvFileUrl(dir), path: dir, name: hvBase(dir), raw: dir })),
      found.kind === 'web' ? item('copy', () => hvCopy(found)) : found.path && item('copyPath', () => hvCopy(found)),
      // файл, присланный чатом, — его копия на claude.ai (то же, что ⌥-клик по родной иконке «Download»).
      // у файла из среды сессии адреса нет — нажимаем родную кнопку «Download» карточки (клик не isTrusted — просмотр его не берёт).
      found.dl ? item('download', () => D.files.fileDlGo(found.dl, found.dlName))
        : found.dlBtn && item('download', () => found.dlBtn.isConnected && found.dlBtn.click()),
      found.att && found.dl && { id: 'share', icon: svgOf(D.menu.SVG.share), label: D.t('Поделиться…', 'Share…'), run: () => D.viewer.attShare({ kind: 'file', src: found.dl, name: found.dlName }) },
      // Плитка колонки «Файлы чата» (feat/html-tiles-view.js): «Просмотрено» — галочка руками, «Убрать из списка» —
      // только из списка (файл и чат на месте), сбор ленты его не вернёт.
      found.lib && { sep: true },
      found.lib && { id: 'seen', icon: hvIcon('seen', 16), label: D.t('Просмотрено', 'Viewed'), check: found.lib.seen, run: found.lib.toggle },
      // r27-fajly: у плитки несколько редакций файла — прежние подменю (новая — сама плитка)
      found.lib?.vers?.length > 0 && { id: 'vers', icon: hvIcon('tab', 16), label: D.t('Редакции', 'Versions'), value: String(found.lib.vers.length + 1), sub: found.lib.vers },
      found.lib && { id: 'untile', icon: hvIcon('close', 16), label: D.t('Убрать из списка', 'Remove from list'), run: found.lib.del },
      del && { sep: true },
      del && { id: 'del', icon: svgOf(D.menu.SVG.del), label: D.t('Удалить', 'Delete'), danger: true, run: () => del.isConnected && del.click() },
    ] });
  }
  addEventListener('click', (e) => {
    if (!e.isTrusted || e.button !== 0 || e.shiftKey || e.altKey) return;
    const found = hvAtt(e.target) || hvFind(e.target, false);
    if (!found) return;
    /*
       по П-лента-09 сайт открываем вкладкой. «Рядом с чатом» остаётся в меню. */
    if (found.kind === 'web') {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const sel = getSelection();
      if (e.detail && sel?.rangeCount && !sel.isCollapsed && sel.getRangeAt(0).intersectsNode(found.node)) return;
      return hvNewTab(found); // включён «Второй экран» — туда, как в main; загружаемый сайт рядом hvNewTab закроет
    }
    // ⌘-клик по вложению — копия во вкладке, если её можно взять по адресу; нет — просмотр рядом.
    if ((e.metaKey || e.ctrlKey) && found.att) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return HV_COPY.test(found.dl) ? hvCopyTab(found) : hvOpen(found);
    }
    /* ⌘-клик: по файлу этого Мака — как пункт «Новая вкладка» (переход на file:// Chrome со страницы запрещает:
       «Not allowed to load local resource», клик был мёртвый). Сайт и файл облака — ⌘-клик как у Chrome. */
    if (e.metaKey || e.ctrlKey) {
      if (found.kind !== 'file' || !found.url || hvForeign(found)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      return hvNewTab(found);
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    if (D.hvMon.show(found)) return; // включён «Второй экран» — туда (feat/html-monitor.js)
    if (D.hv.hvIsHtml(found) && found.url) { D.hvw.hvOpenWin(found); return; } // HTML — плавающим окном (раздел 42б)
    /* файл уже открыт вкладкой Chrome — переключаемся на неё (background.js, focusOnly), нет —
       просмотр рядом, как раньше. Плитки и пункты меню — явный выбор вида, их не трогаем. */
    // Срок ответа (круг 3: SW не ответил — просмотр не открылся вовсе): нет ответа за 1 с — просмотр рядом; поздний
    // ответ ничего не делает. Background вкладку только называет, переключаем по ней отсюда — исход один: фокус на
    // вкладку или просмотр рядом. Вкладку закрыли в этот миг — просмотр рядом.
    if (found.url && chrome.runtime?.id) {
      let settled = false;
      const late = setTimeout(() => { if (!settled) { settled = true; hvOpen(found); } }, 1000);
      try {
        chrome.runtime.sendMessage({ type: 'darhanio:open-file', url: found.url, focusOnly: true }, (r) => {
          const err = chrome.runtime.lastError;
          if (settled) return;
          settled = true;
          clearTimeout(late);
          if (err || r?.tabId == null) { hvOpen(found); return; }
          try {
            chrome.runtime.sendMessage({ type: 'darhanio:focus-tab', tabId: r.tabId }, (f) => {
              if (chrome.runtime.lastError || !f?.ok) hvOpen(found);
            });
          } catch { hvOpen(found); }
        });
        return;
      } catch { settled = true; clearTimeout(late); }
    }
    hvOpen(found);
  }, { capture: true, signal });
  addEventListener('contextmenu', (e) => {
    if (e.shiftKey || e.altKey) return; // с Shift/Option — обычное меню Chrome
    const found = hvAtt(e.target) || hvFind(e.target, true);
    if (!found) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    hvMenu(found, e.clientX, e.clientY);
  }, { capture: true, signal });
  addEventListener('keydown', (e) => {
    if (D.hv.hv?.edit && (e.metaKey || e.ctrlKey) && !e.altKey && e.code === 'KeyS') { e.preventDefault(); e.stopImmediatePropagation(); hvSave(); return; }
    /* ⌘+ / ⌘− / ⌘0 при открытом файле — масштаб файла, чат не трогаем. Фокус в файле — то же шлёт hvframe.js. */
    const zk = (e.metaKey || e.ctrlKey) && !e.altKey && ({ Equal: 1, NumpadAdd: 1, Minus: -1, NumpadSubtract: -1, Digit0: 'reset', Numpad0: 'reset' })[e.code];
    if (zk && D.hv.hv?.state === 'ok' && (D.hv.hv.found?.kind === 'file' || D.hv.hv.found?.kind === 'web')) { e.preventDefault(); e.stopImmediatePropagation(); D.uizoom.uiZoomAsk(zk); return; }
    /* ⌘0 в чате — масштаб вкладки этого человека по умолчанию (новому 130 %, D.uizoom.zoomDef), как пункт «130 % ⌘0»
       меню масштаба; родной ⌘0 Chrome ставит свои 100 %. Прежнему (100 %) и копии без связи с фоном — родной ⌘0. Просмотр
       картинки ловит ⌘0 раньше (feat/viewer-7.js, capture) — его не трогаем (defaultPrevented). */
    if (zk === 'reset' && !e.defaultPrevented && D.uizoom.zoomDef() !== 1) {
      let ask = null;
      try { if (chrome.runtime?.id) ask = chrome.runtime.sendMessage({ type: 'darhanio:zoom', step: 'reset', def: D.uizoom.zoomDef() }); } catch (err) { console.debug('Darhanio: ⌘0 — нет связи с фоном, родной ⌘0', err); }
      if (ask) { e.preventDefault(); e.stopImmediatePropagation(); ask.catch(() => {}); return; }
    }
    if (e.key !== 'Escape' || !D.hv.hv || e.defaultPrevented || document.querySelector('.eo-ctx')) return;
    // Открыто меню или окно claude.ai — Esc его.
    if ([...document.querySelectorAll('[role="menu"], [role="dialog"], [role="alertdialog"]')].some(D.overlay.shown)) return;
    if (e.target.closest?.(D.SEL.field) && !D.hv.hv.box.contains(e.target)) return; // Esc в поле ввода — claude.ai
    e.preventDefault();
    e.stopImmediatePropagation();
    if (D.hv.hv.then) hvAsk(null); else if (D.hv.hv.edit) hvLeave(); else hvClose();
  }, { capture: true, signal });
  Object.defineProperties(D.hv, Object.getOwnPropertyDescriptors({
     hvNewTab, hvTabFail, hvPlaceMenu, hvPrint, hvShare, hvMenu,
  }));
})();
