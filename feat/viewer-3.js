// feat/viewer-3.js — просмотр поля на экране: лента картинок «1 из 3», слой поверх редактора, ✕ и раскладка.
// Распил-2 из feat/viewer-2.js: часть зоны D.viewer (что в какой части — шапка feat/viewer-2.js).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/30-viewer.css, css/44-viewer.css.
// Опоры: D.html, D.signal, D.t, feat/viewer-2.js (D.viewer.editorEl, D.viewer.sess, D.viewer.tileSrcs +13),
//   feat/viewer.js (D.viewer.starMove, D.viewer.cmpOff, D.viewer.cmpImg +13),
//   feat/viewer-4.js (D.viewer.zoomBy, D.viewer.zoomTo, D.viewer.wheelK +10),
//   feat/viewer-5.js (D.viewer.switchTo, D.viewer.goViewer, D.viewer.closeViewer +3),
//   feat/viewer-8.js (D.viewer.numBadge, D.viewer.numVw), core/loop.js (D.loop.schedule),
//   core/store-2.js (D.store.lookSet), feat/annot.js (D.annot.stroking), feat/viewer-7.js (D.viewer.vwBm).
// Зовут: feat/viewer-5.js ×6, feat/viewer-6.js ×4, feat/viewer-2.js ×3, feat/viewer.js ×2, feat/viewer-8.js ×2,
//   feat/viewer-4.js ×1.
// Отдаёт D.viewer: viewerSync, relayout, layoutViewer, syncLane, markTile, attachOverlay, buildOverlay, vwBarEl,
//   vwBarCopy, vwBarRestore.
// Пишет в чужое: D.viewer.sess.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от сессии (viewer-2): здесь только что и где нарисовано — частая правка вида. «Кнопка уехала, картинка
//     не по центру, лента не обновилась после ⌘V» — здесь; «не открылся, закрылся сам» — viewer-2.
//   - счётчик, масштаб, ✕, номер и панель рисования — на одних местах в чате и в поле: buildOverlay и layoutViewer общие с
//     просмотром чата (startChatSession, viewer-6) — правку вида проверять в обоих.
//   - соседние картинки целиком за краем области: видна только текущая, при листании соседняя
//     въезжает из-за края.
// Камни:
//   - картинка редактора приближена — layoutViewer снимает её размер и сдвиг на время замера и возвращает масштаб в
//     том же кадре (ревью): иначе база «целиком» после ресайза оставалась старой.
//   - лента = плитки поля по DOM: порядок картинок в DOM = порядок добавления (видео двигает только раздел 15).
//   - панель рисования просмотра (vwBarEl): у поля — редактора, у просмотра чата — её копия s.bar.
// Проверка: tools/test/zones/prosmotr/; вид — снимок просмотра поля и чата, отступы слева и справа.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  function viewerSync() {
    const ed = D.viewer.editorEl();
    if (!D.viewer.sess) {
      // Редактор открылся без нашего нажатия (например, с клавиатуры) — тоже берём, если картинка из поля ввода.
      if (!ed || ed.hasAttribute('data-eo-nolist')) return;
      const i = D.viewer.tileSrcs().indexOf(D.viewer.realImg(ed)?.src);
      if (i < 0) { ed.setAttribute('data-eo-nolist', ''); return; }
      D.viewer.startSession(i);
    }
    if (D.viewer.sess.kept) return; // просмотр после отправки: редактора нет и не будет, закрывают ✕ и Esc
    if (!ed) {
      // Редактор уже был и пропал — закрыли: гасим сразу. Ещё не открывался — ждём его до 1,5 с (раздел 9 нажимает
      // «Аннотировать» не мгновенно), проверка по таймеру — не ждём следующего изменения страницы.
      if (D.viewer.sess.switching || D.viewer.previewDialog()) return;
      if (D.viewer.sess.ed || performance.now() - D.viewer.sess.t0 > 1500) return D.viewer.keepAfterSend() || D.viewer.endSession();
      clearTimeout(D.viewer.sess.timer);
      D.viewer.sess.timer = setTimeout(D.loop.schedule, 1550);
      return;
    }
    if (D.viewer.sess.ed !== ed && !D.viewer.sess.switching) attachOverlay(ed);
    else syncLane();
  }

  /* Лента = плитки поля: добавил картинку (⌘V) или удалил — лента и «1 из 3» сразу
     обновляются. Сравниваем сами плитки, а не адреса картинок: у двух одинаковых картинок адрес один. */
  function syncLane() {
    const s = D.viewer.sess;
    if (!s?.overlay || s.switching || s.kept) return;
    const els = D.viewer.tiles();
    if (els.length === s.els.length && els.every((t, k) => t === s.els[k])) {
      if (s.watchedBar !== vwBarEl(s)) layoutViewer(false); // редактор заменил панель, плитки те же
      return;
    }
    if (D.viewer.sentJust(s) && D.viewer.keepAfterSend()) return; // отправили — поле опустело, лента остаётся какой была
    const curTile = s.els[s.cur], old = s.els, oldSrcs = s.srcs;
    s.els = els;
    s.srcs = els.map((t) => t.querySelector('img')?.src || '');
    // Плиток столько же — заменили на месте («Сохранить» рисунок): номера те же, звезда — новому файлу; иначе — по плитке.
    const same = els.length === old.length;
    if (same) els.forEach((t, k) => { if (t !== old[k] && oldSrcs[k] !== s.srcs[k]) D.viewer.starMove(oldSrcs[k], s.srcs[k]); });
    const to = (i) => (same ? i : els.indexOf(old[i]));
    s.edIdx = els.indexOf(s.edTile); // удалили картинку, которая в редакторе, — −1, инструмент переоткроет с текущей
    const c = els.indexOf(curTile);
    s.cur = c >= 0 ? c : Math.max(0, Math.min(s.cur, els.length - 1));
    if (!els.length) return D.viewer.endSession();
    buildImgs(s);
    if (s.gal) { // выбор и сравнение — за своими плитками (сохранил рисунок в сравнении — оно остаётся); пропала — сначала
      s.gal.sel = s.gal.sel.map(to).filter((i) => i >= 0);
      const c2 = s.cmp == null ? -1 : to(s.cmp);
      if (c2 < 0 || c2 === s.cur) D.viewer.cmpOff(s, true); else { s.cmp = c2; D.viewer.cmpImg(s); }
      D.viewer.galBuild(s);
    }
    document.querySelector('[data-eo-vw-cur]')?.removeAttribute('data-eo-vw-cur'); // ряд — снова к текущей
    layoutViewer(false);
  }
  function buildImgs(s) {
    for (const im of s.imgs) im.remove();
    s.imgs = s.srcs.map((src) => {
      const im = document.createElement('img');
      im.className = 'eo-vw-img';
      im.src = src;
      im.alt = '';
      im.draggable = false;
      // Во время перелёта открытия (lbFlyIn) — раскладка после него: перекладка ленты посреди перелёта — работа в его окне.
      im.addEventListener('load', () => { if (D.viewer.sess !== s) return; if (s.flying) s.relayout = true; else layoutViewer(false); });
      return im; // нажатий не ловят (CSS 33): соседних не видно, а текущая не должна мешать рисовать
    });
    s.overlay.prepend(...s.imgs);
  }
  // Текущая картинка выделена в поле белой рамкой (CSS 33), ряд держит её по центру.
  function markTile(tile) {
    for (const t of document.querySelectorAll('[data-eo-vw-cur]')) if (t !== tile) t.removeAttribute('data-eo-vw-cur');
    if (!tile || tile.hasAttribute('data-eo-vw-cur')) return;
    tile.setAttribute('data-eo-vw-cur', '');
    const item = tile.closest('[data-eo-n]') || tile;
    const row = item.parentElement;
    if (!row) return;
    // Ширина плиток меняется, пока картинки догружаются (раздел 15), — доводим ещё пару раз.
    const go = () => {
      if (!tile.isConnected || !tile.hasAttribute('data-eo-vw-cur')) return;
      const ir = item.getBoundingClientRect();
      const rr = row.getBoundingClientRect();
      row.scrollTo({ left: row.scrollLeft + ir.left - rr.left - (row.clientWidth - ir.width) / 2, behavior: 'smooth' });
    };
    go();
    for (const ms of [300, 700]) setTimeout(go, ms);
  }

  function attachOverlay(ed) {
    const s = D.viewer.sess;
    s.overlay?.remove();
    s.ed = ed;
    s.els = D.viewer.tiles();
    s.srcs = s.els.map((t) => t.querySelector('img')?.src || '');
    // Какая плитка в редакторе: та, что нажали (одинаковые картинки — по плитке, не по адресу), иначе по адресу.
    const src = D.viewer.realImg(ed)?.src;
    let i = s.els.indexOf(s.edTile);
    if (i < 0 || (src && s.srcs[i] !== src)) i = s.srcs.indexOf(src);
    if (i >= 0) { s.edIdx = i; s.edTile = s.els[i]; }
    s.cur = s.edIdx;
    const el = buildOverlay(s);
    // Сразу за блоком с картинкой редактора: панель инструментов (она дальше) рисуется поверх нашей ленты.
    const host = D.viewer.realImg(ed)?.closest('[data-image-annotator-popup] > *');
    if (host) host.after(el); else ed.prepend(el);
    // Инструмент нажали, когда по центру не картинка редактора, — сначала переоткрываем редактор с нужной.
    const onTool = (e) => {
      if (!e.isTrusted || D.viewer.sess !== s || s.ed !== ed) return; // наши собственные нажатия (switchTo) не трогаем
      const b = e.target.closest?.('button');
      if (!b || el.contains(b) || /^(Закрыть|Close)$/.test(b.getAttribute('aria-label') || '')) return;
      if (s.cur === s.edIdx && !s.switching) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.type === 'click' && !s.switching) D.viewer.switchTo(s.cur, b.getAttribute('aria-label') || b.textContent.trim());
    };
    for (const ev of ['pointerdown', 'mousedown', 'click']) ed.addEventListener(ev, onTool, { capture: true });
    ed.addEventListener('click', (e) => {
      const b = e.target.closest?.('button');
      if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true' || !/^(Сохранить|Save)$/.test(b.textContent.trim())) return;
      if (D.viewer.sess !== s || s.ed !== ed || s.cur !== s.edIdx) return;
      // И при программном «Сохранить» (Esc, ✕, листание) копия из чата уже нужна. Подмена src может занять дольше
      // 800 мс — endSession не должен удалять её как пустую.
      if (s.fromChat && s.fromChat === s.edTile) {
        s.fromChat.removeAttribute('data-eo-pending');
        s.fromChat = null;
      }
      if (e.isTrusted && !s.switching) D.viewer.switchTo(s.edIdx, null, true);
    }, { capture: true });
    relayout();
  }
  /* окно
     просмотра — одно на поле ввода и на картинки чата (startChatSession): лента, ‹ N из M ›, кнопки, масштаб, вид,
     галерея, номер, жесты и клавиши — отсюда; раскладка (vwLayout) общая. s.ed — редактор поля; у просмотра чата
     и после отправки его нет. */
  function buildOverlay(s) {
    const ed = s.ed;
    const el = document.createElement('div');
    el.className = 'eo-viewer';
    /* Внизу ‹ «1 из 3» › — как у родного просмотрщика картинок в чате: крайняя стрелка
       тусклая. Панель рисования по умолчанию справа (CSS 33). */
    const nav = document.createElement('div');
    nav.className = 'eo-vw-nav';
    const count = document.createElement('span');
    count.className = 'eo-vw-count';
    const prev = document.createElement('button');
    prev.type = 'button';
    prev.className = 'eo-vw-arrow';
    prev.setAttribute('aria-label', D.t('Предыдущая картинка', 'Previous image'));
    prev.innerHTML = D.viewer.CHEVRON;
    const next = prev.cloneNode(true);
    next.setAttribute('aria-label', D.t('Следующая картинка', 'Next image'));
    next.classList.add('eo-vw-next');
    prev.addEventListener('click', (e) => { e.stopPropagation(); D.viewer.goViewer(D.viewer.sess.cur - 1); });
    next.addEventListener('click', (e) => { e.stopPropagation(); D.viewer.goViewer(D.viewer.sess.cur + 1); });
    nav.append(prev, count, next);
    // «N из M» — галерея превью (galToggle); в сравнении — назад к галерее.
    count.setAttribute('role', 'button');
    count.title = D.t('Все картинки', 'All images');
    count.addEventListener('click', (e) => { e.stopPropagation(); if (!D.viewer.cmpOff(D.viewer.sess)) D.viewer.galToggle(); });
    // Крестик справа вверху — как у родного просмотрщика картинок в ленте:
    // нажимает «Закрыть» самого редактора, дальше всё как при щелчке мимо. Нарисовано — сохраняет и закрывает
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'eo-vw-close';
    close.setAttribute('aria-label', D.t('Закрыть просмотр', 'Close viewer')); // не «Закрыть»: так зовётся кнопка редактора, её ищем по этой подписи
    close.innerHTML = `<span class="eo-ic-x">${D.viewer.CROSS}</span><span class="eo-ic-save">${D.viewer.DISK}</span>`;
    close.addEventListener('click', (e) => { e.stopPropagation(); D.viewer.closeViewer(); });
    /* Есть несохранённый рисунок — при наведении ✕ плавно становится дискетой «Сохранить». Нажатие — как раньше (closeViewer). */
    const dirtyTimer = setInterval(() => {
      if (!el.isConnected && D.viewer.sess?.overlay !== el) return clearInterval(dirtyTimer);
      const d = D.viewer.sess?.overlay === el && !!D.viewer.sess.ed?.isConnected && D.viewer.drawn(D.viewer.sess.ed);
      if (close.classList.contains('eo-vw-dirty') !== d) {
        close.classList.toggle('eo-vw-dirty', d);
        close.title = d ? D.t('Сохранить и закрыть', 'Save and close') : '';
      }
    }, 150);
    signal.addEventListener('abort', () => clearInterval(dirtyTimer));
    // «Поделиться…» — окно «Поделиться» расширения (share.html: меню Мака, Telegram, WhatsApp, ZIP); выбирает и
    // отправляет сам человек.
    const share = document.createElement('button');
    share.type = 'button';
    share.className = 'eo-vw-close eo-vw-share';
    share.setAttribute('aria-label', D.t('Поделиться картинкой', 'Share image'));
    share.title = D.t('Поделиться…', 'Share…');
    share.innerHTML = D.viewer.SHARE;
    share.addEventListener('click', (e) => { e.stopPropagation(); D.viewer.shareImage(D.viewer.sess?.srcs[D.viewer.sess.cur], share); });
    const mode = document.createElement('button');
    mode.type = 'button';
    mode.className = 'eo-vw-close eo-vw-mode';
    mode.addEventListener('click', (e) => {
      e.stopPropagation();
      D.store.lookSet(D.viewer.MODE_KEY, D.viewer.wantLeft() ? 'full' : 'left');
      relayout();
    });
    // Масштаб: − 100% + внизу слева, правее значка настроек (раздел «Масштаб» ниже).
    const { box: zoom, out: zoomOut, label: zoomLabel, inn: zoomIn } = D.viewer.zoomBar(D.viewer.zoomBy, () => D.viewer.zoomTo(1, null, null, true));
    // Раскладка (vwLayout): ✕-кнопки и масштаб со значком настроек — по группе, каждая встаёт в свой угол (CSS 33).
    const ctrl = document.createElement('div');
    ctrl.className = 'eo-vw-ctrl';
    ctrl.append(share, mode, close);
    const zgrp = document.createElement('div');
    zgrp.className = 'eo-vw-zgrp';
    zgrp.append(D.viewer.lookBlock(s), zoom);
    el.append(nav, zgrp, ctrl);
    el.append(s.numEl = D.viewer.numBadge()); // кругляш с номером (раздел «Кругляш с номером в открытом просмотре»)
    for (const ev of ['pointerdown', 'mousedown']) el.addEventListener(ev, (e) => { if (e.target !== el) e.stopPropagation(); });
    Object.assign(s, { overlay: el, count, prev, next, mode, ctrl, zoomOut, zoomLabel, zoomIn, z: 1, px: 0, py: 0 });
    buildImgs(s);
    D.viewer.galBuild(s); // галерея и сравнение — из sess.gal / sess.cmp: лента новая при каждом переоткрытии редактора
    D.viewer.cmpImg(s);
    D.viewer.applyViewMode();
    // Жест ловим на всём окне, а не только над редактором: курсор бывает над затемнением или соседней картинкой —
    // тогда жест раньше «не срабатывал».
    const swipe = D.viewer.swiper((d) => D.viewer.goViewer(s.cur + d));
    const down = D.viewer.downSwiper(D.viewer.closeViewer);
    const onWheel = (e) => {
      // После отправки остаётся только последняя лента. Обработчики прежних редакторов иначе дублируют каждый жест.
      if (D.viewer.sess !== s || s.overlay !== el || (!s.kept && !ed.isConnected)) return removeEventListener('wheel', onWheel, { capture: true });
      if (!e.isTrusted) return; // искусственный дубль колеса от claude.ai (clientX=0) — см. гаситель хвоста
      // Идёт штрих (кнопка мыши зажата на холсте) — жест не листает, не закрывает и не масштабирует:
      // второй палец на тачпаде или хвост инерции перелистывали просмотр посреди штриха. Только по e.buttons нельзя —
      // у колеса бывает buttons=0 и при зажатой кнопке.
      if (D.annot.stroking || (e.buttons & 1)) return e.preventDefault();
      const tools = s.ed ? s.watchedBar : s.bar?.firstElementChild; // в низком окне колесо прокручивает инструменты
      if (tools?.contains(e.target) && tools.scrollHeight > tools.clientHeight) { if (e.ctrlKey) e.preventDefault(); return; }
      if (e.target.closest?.('.eo-vw-set')) return; // над панелью вида жест не листает и не закрывает просмотр
      if (e.target.closest?.('.eo-vw-gal')) { if (e.ctrlKey) e.preventDefault(); return; } // над галереей — её прокрутка
      // Поле ввода лежит поверх правой панели, но в DOM оно в колонке чата — проверяем по координате.
      if (html.classList.contains('eo-vw-left') && e.clientX >= innerWidth - (parseFloat(html.style.getPropertyValue('--eo-vw-right')) || 0)) return;
      if (html.classList.contains('eo-vw-up') && e.clientY >= innerHeight - (parseFloat(html.style.getPropertyValue('--eo-vw-bottom')) || 0)) return; // над полем ввода
      if (e.target.closest?.('[role="menu"], [role="listbox"], [data-side]')) return; // меню прокручивается и при приближении
      // Щипок на тачпаде приходит как wheel с ctrlKey — над просмотром это масштаб картинки, а не страницы.
      if (e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        D.viewer.zoomTo(s.z * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.01)), e.clientX, e.clientY, false);
        return;
      }
      // ⌥ / ⌘ + колесо — масштаб в точке курсора (wheelK).
      if ((e.altKey || e.metaKey) && !e.ctrlKey) {
        e.preventDefault();
        D.viewer.zoomTo(s.z * D.viewer.wheelK(e), e.clientX, e.clientY, false);
        return;
      }
      if (e.ctrlKey || e.metaKey) return;
      // Приближено — жест двигает картинку (и вниз — не закрывает).
      if (s.z > 1.001) { e.preventDefault(); D.viewer.zoomPan(e.deltaX, e.deltaY); return; }
      if (down(e)) return e.preventDefault(); // явно вертикально: вниз — закрыть, вверх — ничего
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      swipe(e);
    };
    addEventListener('wheel', onWheel, { capture: true, passive: false, signal });
    return el;
  }
  // Картинка редактора встаёт на место с анимацией — подстраиваемся сразу и ещё пару раз.
  function relayout() {
    const s = D.viewer.sess;
    /* у просмотра картинки из ленты (startChatSession) редактора нет — ⛶ и «Сдвинуть влево» меняли режим, а
       вид не пересчитывался. Без редактора — как на resize: режим и раскладка сразу. */
    if (!s?.ed) { if (s) { D.viewer.applyViewMode(); if (s.kept) layoutViewer(false); } return; }
    D.viewer.applyViewMode();
    layoutViewer(false);
    for (const ms of [60, 200, 400]) setTimeout(() => D.viewer.sess === s && s.ed?.isConnected && layoutViewer(false), ms);
  }

  // Панель рисования просмотра: редактора поля — его; у просмотра чата — её копия (s.bar, startChatSession).
  const vwBarEl = (s) => (s?.ed ? s.ed.querySelector('[data-cds="EditorToolbar"]') : s?.bar?.isConnected ? s.bar : null);
  // Фигуры и «Отменить» появляются и после последнего таймера relayout.
  // Наблюдаем размер без преобразований: изменение scale само не вызывает ResizeObserver.
  function watchBar(s, bar) {
    if (s.watchedBar === bar) return;
    s.barObserver?.disconnect();
    s.watchedBar = bar;
    if (!bar) return;
    s.barObserver ??= new ResizeObserver(([{ target }]) => {
      if (D.viewer.sess !== s || target !== s.watchedBar || !target.isConnected || s.switching) return;
      if (s.flying) s.relayout = true; else layoutViewer(false);
    });
    s.barObserver.observe(bar, { box: 'border-box' });
  }
  // завеса живёт дольше исходного просмотра. Запоминаем сторону и размер до scale, привязываем к видимому углу.
  function vwBarCopy(host, tb) {
    const box = document.createElement('div');
    box.className = 'eo-chat-veil-bar';
    box.dataset.eoVwDraw = html.getAttribute('data-eo-vw-draw') || 'top';
    const k = parseFloat(getComputedStyle(tb.parentElement).scale) || 1;
    const r = tb.getBoundingClientRect();
    D.viewer.fixedAt(box, { left: r.left, top: r.top, width: r.width / k, height: r.height / k });
    box.style.scale = String(k);
    const copy = tb.cloneNode(true);
    copy.style.maxHeight = '100%'; // высота зафиксирована на обёртке, даже если во время перехода изменится окно
    box.append(copy);
    host.append(box);
    copy.scrollTop = tb.scrollTop;
    return box;
  }
  // До снятия завесы возвращаем прокрутку уже собранной боковой
  // панели. За время перехода могли измениться высота окна и набор инструментов.
  function vwBarRestore(ed, top) {
    const s = D.viewer.sess;
    if (!top || s?.ed !== ed || !ed.isConnected || !/^(left|right)$/.test(html.dataset.eoVwDraw)) return;
    const bar = vwBarEl(s);
    if (bar) bar.scrollTop = Math.max(0, Math.min(top, bar.scrollHeight - bar.clientHeight));
  }

  // Картинка — во всю доступную область: от края до края с полями 16 px, между
  // «1 из 3» и панелью инструментов; у картинки редактора — её настоящее место (CSS 33 растягивает и её). Соседние
  // целиком за краем области просмотра, на OUT дальше него: видна только текущая, а при листании соседняя въезжает из-за края (считаем от настоящих
  // краёв области, а не от середины окна: картинка бывает не по центру).
  function layoutViewer(animate) {
    const s = D.viewer.sess;
    if (!s?.overlay) return;
    // До замеров углов: видимость «N из M» (data-single) и его текст решают, берёт ли он место (vwInsets).
    const n = s.imgs.length;
    s.count.textContent = n > 1 ? D.t(`${s.cur + 1} из ${n}`, `${s.cur + 1} of ${n}`) : '';
    s.prev.disabled = s.cur === 0;
    s.next.disabled = s.cur === n - 1;
    s.overlay.toggleAttribute('data-single', n < 2);
    const W = s.ed?.getBoundingClientRect().width || s.overlay.getBoundingClientRect().width || innerWidth; // в режиме «слева» — до правой панели
    // узко («Поделиться / ⛶ / ✕» справа ушли бы под панель рисования по центру) — панель во втором ряду
    // (CSS 33, html.eo-vw-tight). Ширина панели — худшая (439 — с «отменить/вернуть»), чтобы ряд не прыгал после
    // первого штриха. Масштаб с 0.8.79 внизу — сверху места занимает только ряд кнопок справа.
    // При масштабе меньше 0.6 панель
    // возвращалась наверх. Оставляем по 60 px углам, при половинном размере кнопок дальше прокручиваем (CSS 33).
    // в режиме «над полем» область кончается над полем
    const H = innerHeight - (html.classList.contains('eo-vw-up') ? parseFloat(html.style.getPropertyValue('--eo-vw-bottom')) || 0 : 0);
    const tbEl = vwBarEl(s);
    watchBar(s, tbEl);
    let bar = tbEl?.getBoundingClientRect();
    const dr = html.getAttribute('data-eo-vw-draw') || 'top', row = dr === 'top' || dr === 'bottom';
    const bz0 = html.style.getPropertyValue('--eo-vw-bz');
    const need = !row && bar?.height ? bar.height / (parseFloat(bz0) || 1) : 0;
    const room = H - 120;
    const bz = need && need > room ? Math.max(0.5, room / need).toFixed(3) : '';
    if (bz !== bz0) {
      if (bz) html.style.setProperty('--eo-vw-bz', bz); else html.style.removeProperty('--eo-vw-bz');
      bar = tbEl?.getBoundingClientRect();
    }
    const tbw = Math.max(439, (row && bar?.width) || 0);
    // Узко — у панели сверху и снизу: в углах её ряда кнопки (✕ справа сверху, масштаб и «N из M» снизу),
    // панель уходит во второй ряд (сверху — ниже ✕, снизу — выше масштаба).
    const ol = s.overlay.getBoundingClientRect();
    const zr = Math.max(40, ...[...s.overlay.querySelectorAll(':scope > :is(.eo-vw-ctrl, .eo-vw-zgrp, .eo-vw-nav)')].map((b) => b.getBoundingClientRect())
      .filter((r) => r.width && (dr === 'bottom' ? ol.bottom - r.bottom : r.top - ol.top) < 60).map((r) => 16 + r.width));
    let tight = row && W < tbw + 2 * (zr + 16);
    // Сверху — в одном ряду с номером и кнопками, между ними (второй ряд съедает высоту картинки): не влезает по центру —
    // сдвиг в промежуток (--eo-vw-bx), уже промежутка — мельче (--eo-vw-tz, до 0.6), ещё уже — второй ряд.
    let bx = 0, tz = 1;
    // и снизу — в ряду масштаба и «N из M»
    if ((dr === 'top' || dr === 'bottom') && bar?.width) {
      D.viewer.numVw(); // номер слева вверху — до замера промежутка
      const mid = ol.left + ol.width / 2, z0 = parseFloat(html.style.getPropertyValue('--eo-vw-tz')) || 1;
      const occ = [s.numEl, ...s.overlay.querySelectorAll(':scope > :is(.eo-vw-ctrl, .eo-vw-zgrp, .eo-vw-nav)')]
        .map((b) => b?.getBoundingClientRect()).filter((r) => r?.width && (dr === 'top' ? r.top - ol.top : ol.bottom - r.bottom) < 60);
      const L = Math.max(ol.left, ...occ.filter((r) => r.left + r.width / 2 < mid).map((r) => r.right)) + 16;
      const R = Math.min(ol.right, ...occ.filter((r) => r.left + r.width / 2 >= mid).map((r) => r.left)) - 16;
      const tw = Math.max(439, bar.width / z0);
      tz = Math.min(1, (R - L) / tw);
      tight = tz < 0.6;
      if (tight) tz = 1;
      else bx = Math.round(Math.min(Math.max(mid, L + (tw * tz) / 2), R - (tw * tz) / 2) - mid);
      bar = { width: (bar.width / z0) * tz, height: (bar.height / z0) * tz };
    }
    if (tz < 1) html.style.setProperty('--eo-vw-tz', tz.toFixed(3)); else html.style.removeProperty('--eo-vw-tz');
    if (bx) html.style.setProperty('--eo-vw-bx', `${bx}px`); else html.style.removeProperty('--eo-vw-bx');
    html.classList.toggle('eo-vw-tight', tight);
    const pad = D.viewer.vwInsets(tight, bar, W, H);
    D.viewer.galFit(s, pad, W, H); // галерея превью и сравнение
    for (const k in pad) html.style.setProperty(`--eo-vw-p${k}`, `${pad[k]}px`);
    const real = s.ed && D.viewer.realImg(s.ed);
    // Картинка редактора приближена (свой размер и translate у обёртки) — снимаем их на время замера: место «целиком»
    // меряем заново (ресайз окна меняет его; раньше база делилась на z и оставалась старой — ревью). Ниже,
    // посчитав новую базу, возвращаем масштаб: тот же настоящий % (z пересчитан к новой базе), в том же кадре.
    const zoomedEd = !!(real && s.boxZoomed);
    if (zoomedEd) { const box = D.viewer.zoomBox(s.ed); if (box) D.viewer.zoomUnbox(box, real); }
    let rr = real && real.getBoundingClientRect().width ? D.viewer.rectOf(real) : null;
    // Как padding окна редактора в CSS 33 (vwInsets): полосы панели рисования, ‹ «1 из 3» › и ряды углов.
    const GAP = 48;
    const OUT = 8;
    const size = s.imgs.map((im, i) => {
      if (i === s.edIdx && rr) return [rr.width, rr.height];
      const f = D.viewer.vwFit(im.naturalWidth || 800, im.naturalHeight || 600, pad, W, H);
      return [f.w, f.h];
    });
    const zone = D.viewer.vwFit(1, 1, pad, W, H);
    const cx = rr ? rr.left + rr.width / 2 : zone.cx;
    const cy = rr ? rr.top + rr.height / 2 : zone.cy;
    const x = [];
    x[s.cur] = 0;
    const edge = (i, d) => Math.max(size[s.cur][0] / 2 + GAP, (d > 0 ? W - cx : cx) + OUT) * d + (d > 0 ? size[i][0] / 2 : -size[i][0] / 2);
    for (let i = s.cur + 1; i < size.length; i++) x[i] = i === s.cur + 1 ? edge(i, 1) : x[i - 1] + size[i - 1][0] / 2 + GAP + size[i][0] / 2;
    for (let i = s.cur - 1; i >= 0; i--) x[i] = i === s.cur - 1 ? edge(i, -1) : x[i + 1] - size[i + 1][0] / 2 - GAP - size[i][0] / 2;
    s.overlay.classList.toggle('eo-vw-still', !animate);
    const ob = s.base;
    s.base = { w: size[s.cur][0], h: size[s.cur][1], cx, cy, i: s.cur };
    // Приближено, та же картинка, а «целиком» поменялось (ресайз) — держим настоящий масштаб: z к новой базе.
    if (ob && ob.i === s.cur && ob.w > 0 && s.base.w > 0 && s.z !== 1 && Math.abs(ob.w - s.base.w) > 0.5) {
      s.z = Math.max(D.viewer.vwMin(s), Math.min(D.viewer.vwMax(s), (s.z * ob.w) / s.base.w));
      if (Math.abs(s.z - 1) < 0.02) { s.z = 1; s.px = s.py = 0; }
      D.viewer.zoomStop(s);
    }
    // При изменении одной высоты окна ширина базы может остаться прежней, а край сдвига уже ближе.
    if (s.px || s.py) D.viewer.clampPan(s);
    s.imgs.forEach((im, i) => {
      // Перелистнутая (копия) приближена — масштаб и сдвиг прямо в её размере и месте.
      const z = i === s.cur && i !== s.edIdx ? s.z : 1, w = size[i][0] * z, h = size[i][1] * z;
      const ox = z !== 1 ? s.px : 0, oy = z !== 1 ? s.py : 0;
      Object.assign(im.style, { width: `${w}px`, height: `${h}px`, transform: `translate(${cx + x[i] + ox - w / 2}px, ${cy + oy - h / 2}px)` });
      im.classList.toggle('eo-vw-cur', i === s.cur);
    });
    if (!animate) {
      void s.overlay.offsetWidth;
      s.overlay.classList.remove('eo-vw-still');
      D.viewer.showReal(s.cur === s.edIdx);
    }
    markTile(s.els[s.cur]);
    if (zoomedEd) D.viewer.zoomApply(s, false); // вернуть приближение картинки редактора (снято на время замера)
    D.viewer.zoomUiVw(s); // настоящий масштаб и на «целиком» — база и натуральный размер известны только здесь
    D.viewer.galMark(s);
    D.viewer.numVw();
    if (s.chat) D.viewer.vwBm(); // закладка — у текущей картинки
    D.viewer.zoomToneSoon();
  }
  Object.defineProperties(D.viewer, Object.getOwnPropertyDescriptors({
    viewerSync, relayout, layoutViewer, syncLane, markTile, attachOverlay, buildOverlay, vwBarEl, vwBarCopy, vwBarRestore,
  }));
})();
