// feat/viewer-2.js — сессия просмотра картинок поля (открыть, закрыть, жесты тачпада), обновления и «Поделиться».
// Пила (tools/pila) из content.js: «16. Картинки поля ввода: просмотр = ред…». Распил-2: зона D.viewer —
//   восемь файлов по подсистемам (viewer.js и viewer-2…8.js подряд в манифесте), этот — начало просмотра.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/30-viewer.css, css/44-viewer.css.
// Опоры: D.KEYS, D.SEL, D.html, D.onStart, D.signal, D.t,
//   feat/viewer.js (D.viewer.TILE, D.viewer.ANNOTATE, D.viewer.applyViewMode +2),
//   feat/watchdog.js (D.wd.wdRender, D.wd.wdRetried, D.wd.wdReady),
//   feat/viewer-4.js (D.viewer.panStop, D.viewer.zoomStop, D.viewer.zoomReset),
//   feat/viewer-3.js (D.viewer.markTile, D.viewer.layoutViewer, D.viewer.syncLane),
//   core/store.js (D.store.get, D.store.set), kit/overlay.js (D.overlay.closeOtherViewers, D.overlay.shown),
//   feat/viewer-6.js (D.viewer.lbFlyOut, D.viewer.chatBusy), core/css.js (D.css.cssReady), kit/toast.js (D.ui.toast),
//   feat/bookmarks-4.js (D.bm.bmCapNo), feat/bookmarks-2.js (D.bm.bmCtxAdd), feat/select-3.js (D.select.selShare),
//   feat/annot.js (D.annot.q), kit/prompt.js (D.prompt.aimed), feat/dock-4.js (D.dock.SEND_BTN),
//   feat/viewer-8.js (D.viewer.numClick), feat/viewer-5.js (D.viewer.goViewer).
// Зовут: feat/viewer-3.js ×16, feat/viewer-5.js ×9, feat/viewer-6.js ×9, feat/watchdog.js ×8, feat/viewer-8.js ×5,
//   feat/viewer-7.js ×4, feat/viewer-4.js ×2, feat/themes-menu.js ×2, feat/attach-menu.js ×2, feat/uizoom.js ×1,
//   feat/annot.js ×1, feat/annot-panel.js ×1, feat/annot-mark.js ×1, feat/tiles.js ×1, feat/viewer.js ×1,
//   feat/sync-prompt.js ×1.
// Отдаёт D.viewer: STORE, VERSION, updPending, updOrphan, markReload, checkUpdate, sess, editorEl, showPending,
//   orphanPending, shareImage, toPng, tiles, tileSrcs, realImg, previewDialog, rectOf, fixedAt, drawn, toolbarRow,
//   swiper, downSwiper, startSession, endSession, sentJust, keepAfterSend.
// Пишет в чужое: D.bm.bmCapNo, D.wd.wdReady, D.wd.wdRetried.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - части зоны D.viewer — где что искать: viewer.js — режим «слева / весь экран», раскладка кнопок (vwLayout),
//     галерея; viewer-2 — сессия sess: кто открыл, когда закрыть, жесты, завеса плитки из чата; viewer-3 — что на
//     экране: лента «1 из 3», слой поверх редактора, раскладка; viewer-4 — масштаб «− 100% +»; viewer-5 — панель вида,
//     листание, «Сохранить и закрыть», клавиши ← → Esc; viewer-6 — просмотрщик чата: распознать, рисовать из чата,
//     передать в общий просмотр, перелёты; viewer-7 — просмотрщик чата: закладка, «Поделиться», масштаб, вход,
//     «слева»; viewer-8 — правая кнопка по вложению поля, закрытие наших меню, номера скринов.
//   - части связаны только через D.viewer.<имя>; изменяемое (sess, lbz, lbFrom…) — get/set. Дописывать D.viewer может
//     только viewer-N.js (tools/check, п. 1), поэтому имена номерные, а не по подсистемам: внешние файлы зовут
//     D.viewer.* из всех частей. Части идут подряд на месте бывшего viewer-2.js — слушатели при загрузке ставятся
//     в прежнем порядке (п. 2.3); файл с чужими слушателями того же события выше или ниже не переставлять.
//   - обновления (updPending, checkUpdate, markReload) здесь по истории пилы: их зовут сторож, меню оформления и лупа
//     как D.viewer.*; своя зона — правка тех файлов.
//   - «Поделиться» — окно «Поделиться» расширения (D.select.selShare, share.html): со страницы claude.ai меню Мака
//     не открывается (web-share, 08c4113). shareImage зовут просмотр поля, просмотрщик чата (viewer-7) и меню вложения.
//   - после правки — к той же картинке, а не в список: endSession снова открывает
//     просмотр ленты на той же «N из M».
//   - ↓ не закрывает просмотр: это прокрутка, спорит с видео и документами; закрыть — жест вниз, Esc, ✕, щелчок мимо.
// Камни:
//   - подложки-ловушки сужаем только по своей метке data-eo-vw-catch (markCatchers, 4377b44): `[data-base-ui-inert]`
//     Base UI ставит и на детей редактора при открытом меню.
//   - свои нажатия кодом и искусственный wheel claude.ai (isTrusted=false, clientX=0) отсеиваем по e.isTrusted —
//     иначе прокрутка поля закрывала просмотр (c5b93d9).
//   - гаситель хвоста инерции (eatWheelTail) — первый слушатель wheel зоны: жесты просмотрщика чата (viewer-6) стоят
//     ниже и хвост не видят. Не переносить его ниже по манифесту.
//   - копия отключилась от расширения (нет chrome.runtime.id) — updOrphan зовёт «Обновить страницу»; фон без такой
//     проверки не звать.
// Проверка: tools/test/zones/prosmotr/, pole/; подробно — docs/resheniya/prosmotr.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal } = D;

  /* Обновления. Chrome сам
     скачивает новую версию из магазина и говорит фоновой части (background.js) — та присылает сюда
     darhanio:update-ready, и сторож (раздел 19) сам открывает окошко «Вышла версия X» с кнопкой «Обновить».
     После перезапуска расширения фоновая часть подключает новую копию скрипта в открытые вкладки сама; если этого не
     случилось и эта копия отключилась от расширения — окошко сторожа «Darhanio обновился, а страница осталась от
     старой версии» с кнопкой «Обновить страницу». */
  const STORE = (() => { try { return 'update_url' in chrome.runtime.getManifest(); } catch { return false; } })();
  const VERSION = (() => { try { return chrome.runtime.getManifest().version; } catch { return ''; } })();
  /* 0.6.92: есть новая версия — точка на кнопке оформления (html.eo-upd, CSS 34) и у пункта
     «Обновление»; нажатие на него тогда обновляет страницу. Новая версия уже стоит, а эта копия скрипта осталась от
     старой (расширение отключило её) — значит, страницу пора обновить. Обычно новая копия приходит сама за секунду
     и убирает эту вместе с точкой (darhanio:stop) — поэтому у распакованного ждём второй проверки. */
  let updPending = false;
  let updMiss = 0;
  const updTimer = setInterval(() => {
    let alive = false;
    try { alive = !!chrome.runtime?.id; } catch {}
    if (alive) { updMiss = 0; return; }
    if (++updMiss < (STORE ? 1 : 2)) return;
    updOrphan();
  }, 5000);
  // Эта копия отключилась от расширения — окошко сторожа «Обновить страницу». Зовут таймер выше и кнопки, которым
  // нужен фон (лупа «+»/«−»), — чтобы нажатие не пропадало молча.
  function updOrphan() {
    clearInterval(updTimer);
    if (signal.aborted || updPending) return;
    updPending = true;
    html.classList.add('eo-upd');
    D.wd.wdRender();
  }
  signal.addEventListener('abort', () => { clearInterval(updTimer); html.classList.remove('eo-upd'); });
  // Перезапуск расширения из этой вкладки (сторож, «Обновление»): метка в sessionStorage — новая копия скажет
  // «Darhanio обновлён: A → B» или «перезапущен». Метку ставим и при окошке «Вышла версия», если человек нажал «Позже»,
  // а Chrome поставил версию сам при простое — новая копия всё равно скажет «обновлён».
  const RELOADED = 'darhanio.reloaded';
  const markReload = () => { try { sessionStorage.setItem(RELOADED, JSON.stringify({ at: Date.now(), from: VERSION })); } catch {} };
  D.css.cssReady.then(() => {
    let m = null;
    try { m = JSON.parse(sessionStorage.getItem(RELOADED) || 'null'); sessionStorage.removeItem(RELOADED); } catch {}
    if (!m || signal.aborted) return;
    if (m.from && VERSION && m.from !== VERSION) D.ui.toast(D.t(`Darhanio обновлён: ${m.from} → ${VERSION}`, `Darhanio updated: ${m.from} → ${VERSION}`), 4000);
    else if (Date.now() - m.at < 15000) { D.wd.wdRetried = true; D.ui.toast(D.t(`Darhanio перезапущен (версия ${VERSION})`, `Darhanio restarted (version ${VERSION})`), 4000); }
  });
  // Сообщения фоновой части: ping — «эта копия жива» (иначе фоновая часть подключит новую), update-ready — Chrome
  // скачал новую версию. Вкладка, открытая позже события, спрашивает сама (update-state).
  const onBgMessage = (msg, sender, reply) => {
    if (signal.aborted || sender.id !== chrome.runtime.id || sender.tab) return;
    if (msg?.type === 'darhanio:ping') { reply({ ok: true }); return; }
    if (msg?.type === 'darhanio:update-ready') updateReady(msg.version);
    if (msg?.type === 'darhanio:bm-add') { D.bm.bmCapNo = false; D.bm.bmCtxAdd(); } // пункт «Добавить закладку» в меню Chrome (раздел 62): он даёт activeTab — снимок экрана можно
  };
  try {
    chrome.runtime.onMessage.addListener(onBgMessage);
    chrome.runtime.sendMessage({ type: 'darhanio:update-state' }, (r) => { void chrome.runtime.lastError; if (r?.version) updateReady(r.version); });
  } catch {}
  signal.addEventListener('abort', () => { try { chrome.runtime.onMessage.removeListener(onBgMessage); } catch {} });
  function updateReady(version) {
    if (signal.aborted || !version) return;
    D.wd.wdReady = version;
    html.classList.add('eo-upd');
    markReload();
    D.wd.wdRender();
  }
  function checkUpdate() {
    if (updPending) { location.reload(); return; }
    D.ui.toast(D.t('Проверяю обновления…', 'Checking for updates…'));
    try {
      chrome.runtime.sendMessage({ type: 'darhanio:check-update' }, (r) => {
        void chrome.runtime.lastError;
        if (r?.status === 'update_available' || r?.status === 'ready') markReload();
        if (r?.status === 'ready') D.ui.toast(D.t(`Ставлю версию ${r.version}…`, `Installing version ${r.version}…`));
        else if (r?.status === 'update_available') D.ui.toast(D.t(`Есть версия ${r.version || 'новее'} — скачиваю, Darhanio перезапустится сам`, `Version ${r.version || 'update'} available — downloading, Darhanio will restart itself`), 4000);
        else if (r?.status === 'no_update') D.ui.toast(D.t(`У вас последняя версия ${VERSION}`, `You’re on the latest version ${VERSION}`));
        else if (r?.status === 'throttled') D.ui.toast(D.t('Проверяли недавно — попробуйте через несколько минут', 'Checked recently — try again in a few minutes'));
        else D.ui.toast(STORE ? D.t('Не удалось проверить — попробуйте позже', 'Couldn’t check — try again later') : D.t(`Версия разработчика ${VERSION}: обновляется сама`, `Developer version ${VERSION}: updates itself`));
      });
    } catch { D.ui.toast(D.t('Darhanio обновился — обновите страницу', 'Darhanio updated — reload the page')); }
  }
  const toPng = (blob) => (blob.type === 'image/png' ? Promise.resolve(blob) : new Promise((ok, no) => {
    const im = new Image();
    im.onload = () => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); URL.revokeObjectURL(im.src); c.toBlob((b) => (b ? ok(b) : no(new Error('png'))), 'image/png'); };
    im.onerror = no;
    im.src = URL.createObjectURL(blob);
  }));
  async function shareImage(src, btn, name) {
    if (!src || btn.disabled) return;
    btn.disabled = true;
    try {
      const blob = await fetch(src).then((r) => r.blob());
      const type = blob.type || 'image/png';
      // Имя — вложения, если есть (меню вложения); иначе «image» с расширением по типу.
      const ext = (type.split('/')[1] || 'png').split(/[;+]/)[0].replace('jpeg', 'jpg');
      const file = new File([blob], /\.\w{2,5}$/.test(name || '') ? name : `${name || 'image'}.${ext}`, { type });
      await D.select.selShare([{ data: file, name: file.name, gname: file.name.replace(/\.[^.]+$/, '') }]);
    } catch (err) {
      console.warn('Darhanio: поделиться не вышло', err);
      D.ui.toast(D.t('Не вышло открыть «Поделиться…»', 'Couldn’t open “Share…”'));
    } finally {
      btn.disabled = false;
    }
  }
  let sess = null;
  // Порядок картинок между собой в DOM = порядок добавления (раздел 15 меняет только место видео), поэтому по DOM.
  const tiles = () => [...document.querySelectorAll(D.viewer.TILE)];
  const tileSrcs = () => tiles().map((t) => t.querySelector('img')?.src || '');
  const editorEl = () => document.querySelector('[data-image-annotator-popup]');
  const realImg = (ed) => ed?.querySelector('img:not(.eo-viewer img)');
  const previewDialog = () => [...document.querySelectorAll('[role="dialog"]')].find((d) => D.annot.q(d, D.viewer.ANNOTATE)) || null;
  const rectOf = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };
  const fixedAt = (el, r) => Object.assign(el.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0' });
  // Нарисовано ли что-то: «Сохранить» активна у claude.ai и это не только что открытый редактор (раздел 9).
  const drawn = (ed) => {
    const s = ed?.querySelector('[data-eo-save]');
    return !!s && !html.classList.contains('eo-ann-fresh') && !s.disabled && s.getAttribute('aria-disabled') !== 'true';
  };
  // Строка панели редактора целиком (Ручка … Сохранить ✕): общий предок «Ручки» и «Закрыть», без картинки.
  function toolbarRow(ed) {
    const pen = D.annot.q(ed, ['Ручка', 'Pen']);
    const close = D.annot.q(ed, ['Закрыть', 'Close']);
    let el = pen;
    while (el && el !== ed && !el.contains(close)) el = el.parentElement;
    if (!el || el === ed || el.querySelector('img:not(.eo-viewer img), canvas')) return ed.querySelector('[data-cds="EditorToolbar"]');
    return el;
  }

  /* Жест двумя пальцами по тачпаду: одна картинка за жест. Было: после листания ждали паузу или «новый рывок» (сдвиг вдвое больше прошлого) — в затухающей
     инерции тачпада такие скачки бывают, и картинка листалась второй раз; а пока инерция шла мелкими событиями,
     новый жест не принимался. Стало:
       • порог 50 px за жест, считаем только в одну сторону (смена направления — счёт заново);
       • после листания — замок минимум на 350 мс, инерция в это время просто гасится;
       • дальше замок снимает пауза в событиях > 90 мс, смена направления или новый рывок: два события подряд
         растут и стали втрое больше самого слабого с момента листания (и не меньше 12 px) — так растёт только
         новый жест, инерция только затухает. */
  function swiper(go) {
    let acc = 0;
    let locked = false;
    let firedAt = 0;
    let lastT = 0;
    let lastAbs = 0;
    let low = Infinity;
    let rising = 0;
    let dir = 0;
    return (e) => {
      const now = performance.now();
      const ab = Math.abs(e.deltaX);
      const sg = Math.sign(e.deltaX);
      const gap = now - lastT;
      lastT = now;
      if (locked) {
        rising = ab > lastAbs ? rising + 1 : 0;
        low = Math.min(low, ab);
        const fresh = gap > 90 || (sg && sg !== dir && ab > 4) || (rising >= 2 && ab >= Math.max(12, low * 3));
        if (now - firedAt > 350 && fresh) { locked = false; acc = 0; }
      } else if (gap > 90) acc = 0;
      lastAbs = ab;
      if (locked || !sg) return;
      if (Math.sign(acc) && Math.sign(acc) !== sg) acc = 0;
      acc += e.deltaX;
      if (Math.abs(acc) > 50) {
        locked = true; firedAt = now; low = Infinity; rising = 0; dir = Math.sign(acc); acc = 0;
        go(dir);
        edgeTip();
      }
    };
  }
  /* на Mac первое листание снимка
     жестом — один раз плашка, где выключить жест «смахнуть двумя пальцами от правого края». */
  const EDGE_TIP = 'darhanio.vw.edgeTip';
  D.KEYS.add('prosmotr', { [EDGE_TIP]: { where: 'local' } });
  function edgeTip() {
    if (!/Mac/.test(navigator.platform) || D.store.get(EDGE_TIP)) return;
    D.store.set(EDGE_TIP, '1');
    D.ui.toast(D.t('Листать у края мешает Центр уведомлений? Выключите жест: Системные настройки → Трекпад → Другие жесты → Центр уведомлений',
      'Notification Center opens when you swipe near the edge? Turn it off: System Settings → Trackpad → More Gestures → Notification Center'), 9000);
  }

  /* Жест двумя пальцами вниз закрывает просмотр — как в «Фото» Apple; вверх — ничего. «Пальцы вниз» при обычной для Mac «естественной» прокрутке — это
     deltaY < 0 (картинка «едет» вниз за пальцами), так же как «пальцы влево» = deltaX > 0 = следующая картинка.
     У кого прокрутка в настройках перевёрнута — оба жеста зеркальны, как и раньше листание.
       • считаем только события, где вертикаль больше горизонтали вдвое («явно вниз»); событие наискось или
         горизонтальное (сильнее 4 px) — счёт заново, так листание и жест по диагонали просмотр не закрывают;
       • порог 60 px за жест, пауза в событиях > 90 мс — новый жест;
       • сработало — дальше хвост инерции гасится (eatWheelTail), поэтому один жест = одно закрытие.
     Возвращает true, если событие «явно вертикальное» (его берём себе). Время — из события (e.timeStamp), а не
     момент обработки: пока страница занята, события приходят пачкой, и пауз между ними как будто нет. */
  const DOWN = -1;
  const CLOSE_PX = 60;
  function downSwiper(close) {
    let acc = 0;
    let lastT = 0;
    return (e) => {
      if (e.timeStamp - lastT > 90) acc = 0;
      lastT = e.timeStamp;
      const ax = Math.abs(e.deltaX);
      const ay = Math.abs(e.deltaY);
      if (ay <= ax * 2) { if (ax + ay > 4) acc = 0; return false; }
      if (Math.sign(e.deltaY) !== DOWN) { acc = 0; return true; }
      acc += ay;
      if (acc > CLOSE_PX) { acc = 0; eatWheelTail(e); close(); }
      return true;
    };
  }
  /* После закрытия жестом тачпад ещё до секунды шлёт «хвост» инерции. Просмотра уже нет — хвост достался бы тому,
     что под курсором: лента чата уезжала бы вверх. Гасим его на всём окне: минимум 350 мс, дальше — до паузы > 90 мс,
     смены направления, горизонтального движения или нового рывка (как замок в swiper), но не дольше 1,5 с.
     Слушатель стоит раньше остальных слушателей wheel, поэтому и они хвост не видят. */
  let tail = null;
  function eatWheelTail(e) { tail = { at: e.timeStamp, last: e.timeStamp, lastAbs: Infinity, low: Infinity, rising: 0 }; }
  addEventListener('wheel', (e) => {
    // claude.ai дублирует колесо над полем ввода в ленту искусственным wheel (isTrusted=false, clientX=0) —
    // жест человека всегда isTrusted; дубль не считаем (иначе прокрутка поля закрывала просмотр).
    if (!e.isTrusted || !tail) return;
    const ab = Math.abs(e.deltaY);
    const gap = e.timeStamp - tail.last;
    const age = e.timeStamp - tail.at;
    tail.rising = ab > tail.lastAbs ? tail.rising + 1 : 0;
    tail.low = Math.min(tail.low, ab);
    tail.last = e.timeStamp;
    tail.lastAbs = ab;
    const fresh = gap > 90 || (Math.sign(e.deltaY) === -DOWN && ab > 4) || Math.abs(e.deltaX) > ab + 4 || (tail.rising >= 2 && ab >= Math.max(12, tail.low * 3));
    if (age > 1500 || (age > 350 && fresh)) { tail = null; return; }
    e.preventDefault();
    e.stopImmediatePropagation();
  }, { capture: true, passive: false, signal });

  /* Лента
     скриншотов в поле ввода крутится только вбок, а claude.ai колесо над полем дублирует в ленту ответов. Курсор над
     переполненной лентой скриншотов, жест вверх-вниз — двигаем ленту вбок (вверх — к следующим), ленту ответов не
     трогаем (и на краю ленты скриншотов тоже). Стоит после гасителя хвоста: тот видит событие первым. */
  addEventListener('wheel', (e) => {
    if (!e.isTrusted || e.ctrlKey || e.metaKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const ROW = '.epitaxy-prompt [data-cds-composer-attachments-row]';
    let row = e.target instanceof Element ? e.target.closest(ROW) : null;
    while (row && row.scrollWidth <= row.clientWidth + 1) row = row.parentElement?.closest(ROW) || null;
    if (!row) return;
    e.preventDefault();
    e.stopPropagation();
    row.scrollLeft -= e.deltaY * (e.deltaMode === 1 ? 40 : 1); // вверх — вперёд, к следующим
  }, { capture: true, passive: false, signal });

  function startSession(idx) {
    if (sess) return;
    /* открыт родной просмотрщик картинок
       ленты «слева», поле ввода рядом видно — нажал картинку в поле: редактор вставал поверх, просмотрщик оставался под
       ним (лента «2 из 9» и «5 из 5», две панели). Один просмотр за раз: открываем поле — просмотрщик ленты и плеер
       закрываем (closeOtherViewers). */
    D.overlay.closeOtherViewers('field');
    const dim = document.createElement('div');
    dim.className = 'eo-vw-dim';
    document.body.append(dim);
    // Переход из чата: под завесой (уже затемняет) затемнение сразу полное, а завеса становится прозрачной.
    const cv = document.querySelector('.eo-chat-veil');
    if (cv) cv.classList.add('eo-veil-clear');
    else dim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'ease-out' }); // появление ≤ 120 мс
    html.classList.add('eo-viewing');
    const els = tiles();
    sess = { dim, cur: idx, edIdx: idx, edTile: els[idx] || null, els, ed: null, overlay: null, imgs: [], srcs: els.map((t) => t.querySelector('img')?.src || ''), switching: false, t0: performance.now(), token: 0 };
    markCatchers();
    catchMo.observe(document.body, { attributes: true, attributeFilter: ['data-base-ui-inert'], childList: true, subtree: true });
    D.viewer.applyViewMode();
  }
  /* Невидимые подложки claude.ai, ловящие нажатия вне окна редактора (fixed, на всё окно, вне редактора), — метка
     data-eo-vw-catch; в режиме «слева» CSS сужает их до края правой панели. Раньше CSS брал все [data-base-ui-inert],
     а Base UI ставит этот атрибут и на детей самого редактора, когда внутри открыто меню (наши «Фигуры», цвет,
     толщина) — панель рисования и «⛶ ✕» прыгали влево на ширину панели («дребезг»). */
  function markCatchers() {
    if (!sess) return;
    for (const el of document.querySelectorAll('[data-base-ui-inert]:not([data-eo-vw-catch])')) {
      if (el.classList.contains('eo-vw-dim') || el.closest('[data-image-annotator-popup], .eo-vw-dim')) continue;
      if (getComputedStyle(el).position === 'fixed') el.setAttribute('data-eo-vw-catch', '');
    }
  }
  const catchMo = new MutationObserver(markCatchers);
  function unmarkCatchers() {
    catchMo.disconnect();
    for (const el of document.querySelectorAll('[data-eo-vw-catch]')) el.removeAttribute('data-eo-vw-catch');
  }
  signal.addEventListener('abort', unmarkCatchers);
  /* Закрыли (щелчок мимо, ✕, Esc): claude.ai убирает картинку сразу, а затемнение гасло ещё 140 мс отдельно — «висит»
     Теперь лента с картинкой переезжает в затемнение и гаснет вместе с ним. */
  function endSession(fade = true) {
    const s = sess;
    if (!s) return;
    sess = null;
    s.barObserver?.disconnect(); // «Кому не нравится — переставят.» Закрыли просмотр — панель больше не измеряем.
    clearTimeout(s.timer);
    s.chatLoad?.abort();
    D.viewer.panStop(s);
    D.viewer.zoomStop(s);
    unmarkCatchers();
    // просмотр чата держал фокус (или его уже нет: слой спрятан) — назад туда, откуда открыли; до перелёта:
    // inert-слой (lbFlyOut) фокус теряет.
    const ae = document.activeElement;
    if (s.opener?.isConnected && (!ae || ae === document.body || s.keep?.contains(ae))) s.opener.focus({ preventScroll: true });
    if (s.veiled) fade = false; // просмотр чата ещё не показан (lbFlyIn ждёт картинку) — гасить нечего
    const fly = fade && s.chat && D.viewer.lbFlyOut(s); // WF2 (Г4а): закрытие просмотра чата — перелёт в миниатюру
    if (s.kept && !fly) { s.keep?.remove(); if (!s.chat) { s.overlay?.remove(); s.overlay = null; } } // просмотр после отправки: гаснет с затемнением; просмотр чата — лента гаснет вместе с ним
    s.ed?.removeAttribute('data-eo-away');
    html.classList.remove('eo-viewing', 'eo-switching');
    D.viewer.markTile(null);
    if (!fade) { html.classList.remove('eo-vw-left', 'eo-vw-up', 'eo-vw-tight'); D.viewer.vwLayoutOff(); s.overlay?.remove(); return s.dim.remove(); }
    // Картинку из чата положили в поле, а рисовать не стали — убираем её из поля (раздел 16, editFromChat).
    // 0.6.61: до закрытия её в поле не видно (data-eo-pending). С рисунком (картинка
    // в плитке сменилась) — показываем. При нажатии «Сохранить» attachOverlay уже снял метку и очистил fromChat.
    // рисовал на картинке из
    // просмотра ленты — после «Закрыть» или «Сохранить» снова открыт просмотр ленты на той же картинке («N из M»).
    if (s.backTo && !s.kept) setTimeout(() => {
      if (!sess && ![...document.querySelectorAll('[role="dialog"]')].some(D.overlay.shown)) s.backTo();
    }, 160);
    const fc = s.fromChat;
    if (fc?.isConnected) {
      const box = fc;
      pendingHold++; // пока решаем, показать её или убрать, — она ещё «наша» (см. orphanPending)
      D.viewer.until(() => s.discard || !fc.isConnected || fc.querySelector('img')?.src !== s.fromChatSrc, 800).then(() => {
        if (!fc.isConnected) return;
        if (fc.querySelector('img')?.src !== s.fromChatSrc) box.removeAttribute('data-eo-pending');
        else box.querySelector('button[aria-label^="Удалить"], button[aria-label^="Remove"]')?.click();
      }).finally(() => { pendingHold--; });
    }
    // Режим «слева» снимаем, когда затемнение погасло (иначе оно на миг растянулось бы на всё окно).
    const done = () => { s.dim.remove(); if (!sess) { html.classList.remove('eo-vw-left', 'eo-vw-up', 'eo-vw-tight'); D.viewer.vwLayoutOff(); } };
    if (fly) return fly.then(() => { s.keep.remove(); done(); });
    if (s.overlay) {
      s.overlay.classList.add('eo-vw-still');
      for (const im of s.imgs) im.classList.remove('eo-vw-hidden');
      s.dim.append(s.overlay);
    }
    s.dim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'ease-out', fill: 'forwards' }).finished.then(done, done);
  }
  signal.addEventListener('abort', () => endSession(false));
  /* Картинка «из чата» лежит в поле невидимой (data-eo-pending), пока человек на ней рисует. Если переход сорвался
     (ошибка, пришла новая копия скрипта), она осталась бы в поле невидимой — и ушла бы с сообщением, хотя человек её
     не видел. «Бесхозную» (никто ею сейчас не занят) показываем: при выключении скрипта сразу, иначе — самопроверка
     (раздел 19) через 4 с. */
  let pendingHold = 0;
  const showPending = () => document.querySelectorAll('[data-eo-pending]').forEach((t) => t.removeAttribute('data-eo-pending'));
  const orphanPending = () => !D.viewer.chatBusy && !pendingHold && !sess?.fromChat && !!document.querySelector('[data-eo-pending]');
  signal.addEventListener('abort', showPending);
  /* просмотр поля — это редактор claude.ai на плитке
     поля; отправил — плитки ушли с сообщением, claude.ai закрывает редактор, и просмотр гас. Теперь отправка (Enter в
     поле, кнопка «Отправить») за 5 с до пропажи редактора или плиток — просмотр остаётся: лента наших копий переезжает
     в свой слой над затемнением, листается ← → и ‹ ›, закрывается ✕ и Esc; рисовать в ней уже нечем (картинки ушли). */
  const sentJust = (s) => !!s?.sentAt && performance.now() - s.sentAt < 5000;
  function keepAfterSend() {
    const s = sess;
    if (!s?.overlay || s.kept || s.switching || !sentJust(s)) return false;
    s.kept = true;
    D.viewer.zoomReset(s);
    s.ed?.removeAttribute('data-eo-away');
    s.ed = null;
    s.edIdx = -1;
    s.els = [];
    D.viewer.markTile(null);
    for (const im of s.imgs) im.classList.remove('eo-vw-hidden');
    s.keep = document.createElement('div');
    s.keep.className = 'eo-vw-keep';
    s.keep.append(s.overlay);
    document.body.append(s.keep);
    D.viewer.layoutViewer(false);
    return true;
  }
  // Отправил черновик в просмотре — чат его плитки (основной или боковой claude.ai, ⌘;): отправка другого чата — не его.
  const sentMark = (t) => { if (sess?.overlay && !sess.kept && D.prompt.aimed(t) === (sess.edTile?.closest(D.SEL.sideChat) ? 'side' : 'main')) sess.sentAt = performance.now(); };
  addEventListener('keydown', (e) => {
    if (e.isTrusted && e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.isComposing && e.target.closest?.('.epitaxy-prompt')) sentMark(e.target);
  }, { capture: true, signal });
  addEventListener('click', (e) => { if (e.isTrusted && e.target.closest?.(D.dock.SEND_BTN)) sentMark(e.target); }, { capture: true, signal });
  // Редактор закрыли — гасим в том же кадре, а не в следующем (иначе один кадр затемнения без картинки).
  const closeMo = new MutationObserver(() => {
    if (sess?.ed && !sess.ed.isConnected && !sess.switching && !previewDialog()) { if (!keepAfterSend()) endSession(); }
  });
  D.onStart(() => { closeMo.observe(document.body, { childList: true, subtree: true }); });
  signal.addEventListener('abort', () => closeMo.disconnect());

  // Плитку нажал человек — начинаем просмотр (затемнение сразу), дальше раздел 9 сам нажмёт «Аннотировать».
  addEventListener('click', (e) => {
    if (!e.isTrusted || D.viewer.numClick(e)) return;
    const tile = e.target.closest?.(`${D.viewer.TILE}`);
    if (!tile) return;
    if (sess?.kept && !e.target.closest('button')) endSession(false); // просмотр после отправки — новая плитка открывает обычный просмотр
    const i = tiles().indexOf(tile);
    // Режим «слева»: плитки в поле видны — нажатие на плитку листает просмотр к ней, а не открывает второе окно
    // («Удалить» на плитке работает как обычно).
    if (sess && !e.target.closest('button')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (sess.overlay && i >= 0) { D.viewer.syncLane(); D.viewer.goViewer(i); }
      return;
    }
    if (!e.target.closest(SEL.cardLink)) return;
    if (i >= 0) startSession(i);
  }, { capture: true, signal });
  Object.defineProperties(D.viewer, Object.getOwnPropertyDescriptors({
    STORE, VERSION, get updPending() { return updPending; }, updOrphan, markReload, checkUpdate,
    get sess() { return sess; }, set sess(v$) { sess = v$; }, editorEl, showPending, orphanPending, shareImage, toPng,
    tiles, tileSrcs, realImg, previewDialog, rectOf, fixedAt, drawn, toolbarRow, swiper, downSwiper, startSession,
    endSession, sentJust, keepAfterSend,
  }));
})();
