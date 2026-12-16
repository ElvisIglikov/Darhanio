// feat/viewer-8.js — правая кнопка по вложению поля (скрин, ролик, файл), закрытие наших меню, номера скринов.
// Распил-2 из feat/viewer-2.js: часть зоны D.viewer (что в какой части — шапка feat/viewer-2.js).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/25-menu.css, css/30-viewer.css, css/38-toast.css, css/44-viewer.css.
// Опоры: D.SEL, D.el, D.html, D.pct, D.signal, D.t, feat/file-nums.js (D.cn.tileKey, D.cn.numCfg, D.cn.TILE_SIZES +4),
//   feat/viewer-2.js (D.viewer.tiles, D.viewer.sess, D.viewer.startSession +2),
//   feat/viewer.js (D.viewer.TILE, D.viewer.vwLayoutAt, D.viewer.vwMenu +1),
//   feat/video.js (D.video.VID_NAME, D.video.videoSrcOf, D.video.vidOpen +1),
//   kit/menu.js (D.menu.shut, D.menu.SVG, D.menu.open +1), feat/html.js (D.hv.hvIcon, D.hv.HV_MODES, D.hv.HV_TEXT +1),
//   feat/html-panel.js (D.hv.hvOpen, D.hv.hvCopyTab), feat/nav-newtab.js (D.newtab.rareSub, D.newtab.rareClose),
//   feat/viewer-3.js (D.viewer.vwBarEl, D.viewer.relayout), feat/limits.js (D.limits.orgId),
//   feat/select-3.js (D.select.selShare), kit/toast.js (D.ui.toast), kit/download.js (D.download.save),
//   feat/rec.js (D.rec.fmtMB), feat/tiles.js (D.tiles.shotUndoArm), feat/viewer-6.js (D.viewer.lbIndex),
//   feat/viewer-7.js (D.viewer.lbz).
// Зовут: feat/viewer-7.js ×3, feat/viewer.js ×2, feat/viewer-3.js ×2, feat/html-menu.js ×2, feat/video.js ×2,
//   feat/attach-menu.js ×2, feat/viewer-2.js ×1, feat/viewer-4.js ×1, feat/bookmarks-3.js ×1.
// Отдаёт D.viewer: ATT_TILE, attShare, numBadge, numPlace, numSet, numMenu, numVw, numLbPick, numPick, numLb,
//   numClick.
// Пишет в чужое: D.cn.numCfg.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от просмотра: меню и номера живут и без открытого просмотра. «В меню плитки нет пункта, меню не
//     закрылось по Esc или прокрутке, кругляш номера не там» — здесь.
//   - одно меню на любое вложение в поле: шапка, Открыть, Копировать, Поделиться…, Скачать, Номер
//     скрина…, Удалить; чего виду нельзя — пункт погашен, в подсказке почему. Правая кнопка по раскладке просмотра
//     (vwMenu, viewer.js) и по кругляшу номера разбирается в том же слушателе contextmenu — до меню вложения.
//   - закрытие всех наших меню .eo-ctx (щелчок мимо, Esc, blur, прокрутка того, у чего меню открыто) — здесь по
//     истории пилы: слушатели общие для меню всех зон; перенос в kit/menu меняет порядок слушателей при загрузке.
//   - кругляш номера в просмотре поля и чата — тот же, что в полоске, крупнее, в выбранном углу; мышь не ловит
//     (рисовать под ним можно), попадание — по координатам (numAt).
// Камни:
//   - наше меню вплотную под меню claude.ai (.eo-ctx-joined): щелчок по меню claude.ai его не закрывает, Esc
//     сперва закрывает наш открытый список, потом оба; открыто подменю claude.ai («Еще ›») — Esc закрывает только его,
//     наше меню остаётся (r30-shapka-esc).
//   - Esc при открытом подменю «Ещё ›» меню сессии закрывает только его — D.newtab.rareSub.
//   - с Shift или Option правая кнопка — обычное меню Chrome.
// Проверка: tools/test/zones/fajly/ (r3-media-menu.js — меню вложения), prosmotr/.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  /* одно меню на любое вложение в поле ввода — скрин, ролик,
     файл: шапка (номер «Скрин N», если есть, и имя файла), Открыть, Копировать, Поделиться…, Скачать, Номер скрина…,
     Удалить; своё по виду — ниже (HTML: три положения просмотра и «Новая вкладка», как в hvMenu). Чего с этим видом Chrome
     не умеет (ролик в буфер обмена) или у вида нет (номер у файла), — пункт погашен, в подсказке — почему (п. 8–10, 16:
     на /new вложения в поле — плитки файлов, и MP4/PNG там тоже файлом). */
  const ATT_TILE = '[data-cds-attachment]';
  const attTileOf = (t) => { const x = t?.closest?.(D.viewer.TILE) || t?.closest?.(ATT_TILE); return x && !x.closest('[data-perf-region="transcript"]') ? x : null; };
  const IMG_NAME = /\.(png|jpe?g|gif|webp|heic|bmp)$/i;
  const attName = (tile) => (tile.querySelector('[data-cds-attachment-remove]')?.getAttribute('aria-label') || '').replace(/^\S+\s+/, '').trim();
  // Файл плитки (не картинка, не ролик): blob: страницы или файл claude.ai — через fiber.js (как hvAtt).
  function attFileOf(tile) {
    let d = null;
    try {
      tile.dispatchEvent(new CustomEvent('darhanio:fiber-file', { bubbles: true }));
      d = JSON.parse(tile.getAttribute('data-eo-fiber-file') || 'null');
    } catch {}
    tile.removeAttribute('data-eo-fiber-file');
    const org = d?.uuid ? D.limits.orgId() : '';
    const url = /^blob:https:\/\/claude\.ai\//.test(d?.url || '') ? d.url
      : org && /^[\w-]+$/.test(d?.uuid || '') ? `https://claude.ai/api/organizations/${org}/files/${d.uuid}/contents` : '';
    return { name: (typeof d?.name === 'string' && d.name) || attName(tile), url };
  }
  function attKind(tile) {
    const t = tile.getAttribute('data-cds') || '';
    if (t === 'MessageAttachmentsVideo') return 'video';
    if (t === 'MessageAttachmentsImage' || tile.matches(D.viewer.TILE)) return 'image';
    const nm = attName(tile);
    if (D.video.VID_NAME.test(nm)) return 'video'; // /new: ролик в поле — плиткой файла
    if (IMG_NAME.test(nm) && tile.querySelector('img')) return 'image';
    return 'file';
  }
  // Что лежит в плитке: { kind, src, name } — src: адрес, который можно fetch (blob: или файл claude.ai).
  function attOf(tile) {
    const kind = attKind(tile);
    if (kind === 'image') return { kind, src: tile.querySelector('img')?.src || '', name: attName(tile) };
    if (kind === 'video') {
      const v = D.video.videoSrcOf(tile.querySelector('video, img, [data-cds="CardLink"], [role="button"], a') || tile);
      const nm = attName(tile);
      const src = v?.src || tile.querySelector('video')?.src || (tile.getAttribute('data-cds') === 'MessageAttachmentsVideo' ? '' : attFileOf(tile).url);
      return { kind, src, name: D.video.VID_NAME.test(nm) ? nm : v?.name || nm || 'video.mp4' };
    }
    const f = attFileOf(tile);
    return { kind, src: f.url, name: f.name };
  }
  const attBlob = (src) => fetch(src).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); });
  const attIsText = (name, type) => /^text\/|json|xml|javascript/.test(type || '') || /\.(txt|md|csv|json|js|ts|py|sh|css|html?|xml|ya?ml|log)$/i.test(name || '');
  async function attShare(a) {
    try {
      const blob = await attBlob(a.src);
      // Ролик без расширения в имени («видео-3» из меню ленты) — расширение по типу, как у «Скачать» (attach-menu.js).
      const ext = a.kind === 'video' && !/\.\w{2,5}$/.test(a.name || '') ? `.${((blob.type || 'video/mp4').split('/')[1] || 'mp4').split(/[;+]/)[0].replace('quicktime', 'mov')}` : '';
      const file = new File([blob], (a.name || (a.kind === 'video' ? D.t('видео', 'video') : 'file')) + ext, { type: blob.type || 'application/octet-stream' });
      // Меню Мака со страницы claude.ai не открывается (web-share, 08c4113) — окно «Поделиться» расширения (share.html).
      await D.select.selShare([{ data: file, name: file.name, gname: file.name.replace(/\.[^.]+$/, '') }]);
    } catch { D.ui.toast(D.t('Не вышло открыть «Поделиться…»', 'Couldn’t open “Share…”')); }
  }
  async function attDownload(a, base) {
    try {
      const blob = await attBlob(a.src);
      // Скрин — «скрин-N.png» (как раньше); ролик и файл — своим именем.
      const name = a.kind === 'image' ? `${base}.${((blob.type || 'image/png').split('/')[1] || 'png').replace('jpeg', 'jpg')}` : a.name || base;
      const r = await D.download.save(blob, { name }); // a[download] по blob:, адрес живёт минуту
      if (!r.ok) throw new Error(r.bad[0]?.err || 'download');
      D.ui.toast(D.t(`${name} · ${D.rec.fmtMB(blob.size, true)} — в Загрузках`, `${name} · ${D.rec.fmtMB(blob.size, false)} — in Downloads`), 3000);
    } catch { D.ui.toast(D.t('Не вышло скачать', 'Couldn’t download')); }
  }
  // Значки старого набора (D.menu.SVG) — строки разметки; движку — узлом (как в feat/attach-menu.js).
  const svgOf = (s) => { const t = document.createElement('template'); t.innerHTML = s; return t.content.firstElementChild; };
  // Меню вложения — движком (kit/menu.js, Р4.1): у точки нажатия, выбор закрывает меню; ряд «Размер» — своя строка (build).
  /* (ревью Astra, круги 2–3): выбор S/M/L/XL в меню плитки m. Ключ поля — в момент выбора, не при открытии (поле
     перенесли ⌥⇧E — меню и так закрывается, tileFieldWatch; ключ при записи — на всякий случай). Тот же размер — ничего.
     Выросшая плитка ушла за край ряда — ряд сдвигаем на минимальное расстояние, чтобы она была видна (шире ряда — от
     начала): меню и «Удалить» — у видимой плитки. Сдвиг ряда и прочих предков от своей перестройки (уменьшенный ряд
     браузер прижимает к новой границе) меню не закрывает: m.eoScrollHold(e) — прокрутка дошла ровно до ожидаемого
     положения (слушатели здесь и в kit/menu.js); иное значение — колесо или палец человека, меню закрывается. Держим
     два кадра — scroll приходит кадром позже; метка своя у каждого выбора, старый таймер не снимает новую. Меню — у
     плитки: стояло над ней — над новой рамкой; левый край ушёл с плитки — к её левому краю. 4 и 8 — GAP и EDGE kit/menu.js. */
  function tileSizePick(m, tile, v) {
    const k = D.cn.tileKey();
    if (D.cn.numCfg[k] === v) return k;
    const was = m.isConnected && tile.isConnected ? [m.getBoundingClientRect(), tile.getBoundingClientRect()] : null;
    numSet({ [k]: v });
    if (!was || !m.isConnected || !tile.isConnected) return k;
    const ROW = '[data-cds-composer-attachments-row]';
    let row = tile.closest(ROW);
    while (row && row.scrollWidth <= row.clientWidth + 1) row = row.parentElement?.closest(ROW) || null;
    if (row) {
      const r = row.getBoundingClientRect(), t = tile.getBoundingClientRect();
      const d = t.left < r.left ? t.left - r.left : t.right > r.right ? Math.min(t.right - r.right, t.left - r.left) : 0;
      if (d) row.scrollLeft += d;
    }
    const exp = new Map();
    for (let p = tile.parentElement; p; p = p.parentElement) exp.set(p, [p.scrollLeft, p.scrollTop]);
    const hold = (e) => {
      const el = e.target === document ? document.scrollingElement : e.target, x = exp.get(el);
      return !!x && Math.abs(el.scrollLeft - x[0]) <= 1 && Math.abs(el.scrollTop - x[1]) <= 1;
    };
    m.eoScrollHold = hold;
    requestAnimationFrame(() => requestAnimationFrame(() => { if (m.eoScrollHold === hold) m.eoScrollHold = null; }));
    const t = tile.getBoundingClientRect();
    if (was[0].bottom <= was[1].top + 1) {
      const y = t.top - 4 - was[0].height;
      if (y >= 8) m.style.top = `${Math.round(y)}px`;
    }
    if (was[0].left < t.left || was[0].left >= t.right) m.style.left = `${Math.round(Math.max(8, Math.min(t.left, innerWidth - 8 - was[0].width)))}px`;
    return k;
  }
  // ⌥⇧E и кнопка 3 переносят поле (внизу ↔ правая панель) при открытом меню плитки — меню закрываем: выделенный в нём
  // размер был бы размером другого поля (круг 3).
  function tileFieldWatch(tk, close) {
    const mo = new MutationObserver(() => { if (D.cn.tileKey() !== tk) { mo.disconnect(); close(); } });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return mo;
  }
  function tileMenu(tile, x, y) {
    D.menu.shut();
    const n = tile.getAttribute('data-eo-n') || '';
    const inNote = tile.matches(D.SEL.noteFileTile); // снимок в пункте заметки (ext/notes-a|b/notes-files.js)
    const a = attOf(tile);
    const src = a.src;
    if (a.kind === 'image' && !src) return false; // картинка ещё не догрузилась — пусть будет меню Chrome
    // Шапка у всех видов (п. 10): номер, если есть, и имя файла второй строкой.
    const kindName = { image: D.t('Картинка', 'Image'), video: D.t('Видео', 'Video'), file: D.t('Файл', 'File') }[a.kind];
    const head = [n ? D.t(`Скрин ${n}`, `Screenshot ${n}`) : a.name || kindName, n && a.name ? D.el('div', { class: 'eo-ctx-dir' }, a.name) : null];
    const isHtml = a.kind === 'file' && /\.html?$/i.test(a.name);
    const found = isHtml && src ? { node: tile, kind: 'file', name: a.name, raw: a.name, path: '', url: '', dl: src, dlName: a.name, att: true } : null;
    // off — причина, почему пункт погашен (подсказка)
    const item = (id, icon, label, run, off, danger) => ({ id, icon: typeof icon === 'string' ? svgOf(icon) : icon, label, run, disabled: !!off, tip: off || undefined, danger });
    const C = D.menu.SVG;
    const link = tile.querySelector('[data-cds="CardLink"]');
    const noSrc = src ? '' : D.t('Файл ещё не готов', 'File not ready yet');
    const text = a.kind === 'file' && attIsText(a.name);
    const items = [
      item('open', C.open, D.t('Открыть', 'Open'), () => {
        if (a.kind === 'video') { if (src) D.video.vidOpen({ src, name: a.name, n: n || null }); else link?.click(); return; }
        if (found) { D.hv.hvOpen(found); return; }
        const own = () => (link || tile.querySelector('[role="button"], button:not([data-cds-attachment-remove])'))?.click();
        if (a.kind === 'file') { own(); return; }
        const i = D.viewer.tiles().indexOf(tile);
        if (i < 0) { own(); return; }
        if (!link || D.viewer.sess) return;
        D.viewer.startSession(i);
        link.click();
      }, a.kind === 'video' && !src && !link ? D.t('Ролик ещё не готов', 'Video isn’t ready yet') : ''),
      a.kind === 'image' ? item('copy', C.copy, D.t('Копировать', 'Copy'), async () => {
        try {
          const blob = await attBlob(src);
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': D.viewer.toPng(blob) })]);
          D.ui.toast(D.t('Картинка скопирована: ⌘V', 'Image copied: ⌘V'));
        } catch { D.ui.toast(D.t('Не вышло скопировать картинку', 'Couldn’t copy the image')); }
      }) : item('copy', C.copy, D.t('Копировать', 'Copy'), async () => {
        try {
          await navigator.clipboard.writeText(await (await attBlob(src)).text());
          D.ui.toast(D.t('Текст файла скопирован: ⌘V', 'File text copied: ⌘V'));
        } catch { D.ui.toast(D.t('Не вышло скопировать', 'Couldn’t copy')); }
      }, !text ? D.t(`${a.kind === 'video' ? 'Ролик' : 'Файл'} в буфер не копируется`, `${a.kind === 'video' ? 'Video' : 'File'} can’t be copied`) : noSrc),
      a.kind === 'image' ? item('share', C.share, D.t('Поделиться…', 'Share…'), () => D.viewer.shareImage(src, document.createElement('button'), a.name))
        : item('share', C.share, D.t('Поделиться…', 'Share…'), () => attShare(a), noSrc),
      item('save', C.save, D.t('Скачать', 'Download'), () => attDownload(a, n ? D.t(`скрин-${n}`, `screenshot-${n}`) : a.kind === 'image' ? D.t('картинка', 'image') : D.t('файл', 'file')), noSrc),
      // Скрыл кругляш — вернуть здесь. Номера — у скринов и роликов; у снимка в заметке номера нет.
      !inNote && item('num', C.num, D.t('Номер скрина…', 'Screenshot number…'), () => numMenu({ n, where: 'list' }, x, y), n || a.kind !== 'file' ? '' : D.t('Номера — у скринов', 'Screenshots only')),
      // r29: снимок в заметке — «Размер ›» подменю (как «Размер скриншотов ›», feat/attach-menu.js), в нём тот же
      // ряд S–XL, что у поля: размер один на поле и заметки.
      ...(inNote ? [{ sep: true }, { id: 'size', icon: D.hv.hvIcon('shotSize', 16), label: D.t('Размер', 'Size'), sub: [],
        build: (sub) => sub.append(sizeRow(D.t('Заметки и поле', 'Notes & field'), menu, tile)) }] : []),
      // Своё по виду: HTML — положения просмотра и вкладка (как hvMenu, раздел 50).
      ...(found ? [{ sep: true }, ...D.hv.HV_MODES.map((mode) => item(mode, D.hv.hvIcon(mode, 16), D.hv.HV_TEXT[mode], () => D.hv.hvOpen(found, mode))),
        D.hv.HV_COPY.test(found.dl) && item('tab', D.hv.hvIcon('tab', 16), D.hv.HV_TEXT.tab, () => D.hv.hvCopyTab(found))] : []),
      { sep: true },
      // Кнопка «Удалить» — внутри своей плитки (искали по ряду — удалялась первая плитка, а не эта).
      item('del', C.del, D.t('Удалить', 'Delete'), () => { D.tiles.shotUndoArm(tile); tile.querySelector('[data-cds-attachment-remove]')?.click(); },
        tile.querySelector('[data-cds-attachment-remove]') ? '' : D.t('Здесь не удалить', 'Can’t delete here'), true),
    ].filter(Boolean);
    // якорь — плитка: смена размера в полном виде двигает ленту (её прокрутка), меню без якоря закрывалось
    // на первом же S/M/L/XL; с якорем закрывает только прокрутка того, что двигает саму плитку (kit/menu.js).
    let watch = null, menu = null;
    D.menu.open({ id: 'att-tile', at: { x, y }, anchor: tile, head, cls: 'eo-att-ctx', items, onClose: () => watch?.disconnect(), build: (m) => {
      menu = m;
      m.dataset.kind = a.kind;
      if (a.name) m.firstElementChild.title = a.name;
      // поле внизу и поле в правой панели — каждое со своим размером (D.cn.tileKey; запись — tileSizePick).
      watch = tileFieldWatch(D.cn.tileKey(), () => D.menu.close('att-tile'));
      // Ряд «Размер» встаёт между пунктами и «Удалить»; у снимка в заметке он в «Размер ›».
      if (!inNote) m.querySelector('[data-eo-item="del"]').before(sizeRow(D.t('Размер', 'Size'), m, tile), D.el('div', { class: 'eo-ctx-sep' }));
    } });
    return true;
  }
  // размер миниатюр — ряд кнопок, как «Размер» в меню номера: меняет сразу, меню не закрывается.
  // размер — поля, где сейчас поле (D.cn.tileKey); m — меню плитки (tileSizePick держит его прокрутку).
  function sizeRow(label, m, tile) {
    const tk = D.cn.tileKey();
    const opts = D.cn.TILE_SIZES.map(([v, txt, ru, en]) => D.el('button', { type: 'button', class: 'eo-ctx-opt', role: 'menuitemradio', 'aria-label': D.t(ru, en), title: D.t(ru, en),
      'aria-checked': String(D.cn.numCfg[tk] === v), onclick: (e) => {
        e.preventDefault(); e.stopPropagation();
        tileSizePick(m, tile, v);
        opts.forEach((o, i) => o.setAttribute('aria-checked', String(D.cn.TILE_SIZES[i][0] === v)));
      } }, txt));
    return D.el('div', { class: 'eo-ctx-row' }, D.el('span', null, label), opts);
  }
  addEventListener('contextmenu', (e) => {
    if (e.shiftKey || e.altKey) return; // с Shift/Option — обычное меню Chrome
    const hit = numAt(e);
    // Раскладка просмотра (vwMenu): по панели рисования, ✕-кнопкам, масштабу, ‹ N из M › — меню мест; кругляш — его меню.
    const vk = !(hit && !hit.nav) && D.viewer.vwLayoutAt(e);
    if (vk) { e.preventDefault(); e.stopImmediatePropagation(); D.viewer.vwMenu(vk, e.clientX, e.clientY); return; }
    if (hit) { e.preventDefault(); e.stopImmediatePropagation(); numMenu(hit, e.clientX, e.clientY); return; }
    // Ролик ленты — меню картинок и видео (раздел 58б, в нём и «Номер скрина…»); ролик в поле — меню вложения ниже
    // (tileMenu, в нём «Номер скрина…»): отдельная ветка «номера скрыты в списке» для видео больше не нужна.
    // любое вложение в поле ввода — одно меню (скрин, ролик, файл, HTML — с положениями просмотра).
    const tile = attTileOf(e.target);
    if (!tile || !tileMenu(tile, e.clientX, e.clientY)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, { capture: true, signal });
  // наше меню вплотную под меню claude.ai (.eo-ctx-joined) — щелчок по меню claude.ai его не закрывает:
  // закроется вместе с ним (chevLookMenu).
  addEventListener('pointerdown', (e) => {
    if (e.target.closest?.('.eo-ctx')) return;
    if (document.querySelector('.eo-ctx')?.eoToggle?.contains(e.target)) return; // своя кнопка меню закроет сама
    const j = document.querySelector('.eo-ctx-joined');
    if (j && e.target.closest?.('[role="menu"]')) return;
    D.menu.shut();
  }, { capture: true, signal });
  // Открытое подменю claude.ai у родного меню n: его кнопка (aria-labelledby) — строка в n, как в feat/nav-newtab.js.
  const nativeSubOpen = (n) => [...document.querySelectorAll(D.SEL.nativeMenu)].some((x) => x !== n && !x.closest('.eo-ctx')
    && !x.matches(D.SEL.menuClosed) && n.contains(document.getElementById(x.getAttribute('aria-labelledby') || '')));
  addEventListener('keydown', (e) => {
    if (!e.isTrusted || e.isComposing || e.defaultPrevented) return;
    // открыто подменю «Ещё ›» меню сессии — Esc закрывает только его.
    if (e.key === 'Escape' && D.newtab.rareSub) { const mo = D.newtab.rareSub.more; D.newtab.rareClose(); mo.focus({ preventScroll: true }); e.preventDefault(); e.stopImmediatePropagation(); return; }
    const m = e.key === 'Escape' && document.querySelector('.eo-ctx');
    if (!m) return;
    if (!m.contains(e.target) && (e.target.isContentEditable || e.target.closest?.(D.SEL.escField) || e.target.closest?.(D.SEL.nativeDialog))) return;
    const popup = document.querySelector(D.SEL.nativePopup);
    if (popup && popup !== m.eoNative && !popup.contains(m.eoAnchor)) return; // боковое подменю открыто от строки сайта
    // под меню claude.ai — Esc закрывает наш открытый список, иначе оба меню (Esc идёт дальше, к claude.ai).
    const subClosed = m.eoEsc?.();
    // r30-shapka-esc: открыто подменю claude.ai («Еще ›») — Esc его: claude.ai закрывает только подменю, наше
    // меню («Оформление чата ›») остаётся; закрыл claude.ai и само меню — закрываем и наше.
    if (m.eoNative && !subClosed) {
      const n = m.eoNative;
      if (!nativeSubOpen(n)) { D.menu.shut(); return; }
      setTimeout(() => { if (!n.isConnected || !n.hasAttribute('data-open') || n.matches(D.SEL.menuClosed)) D.menu.shut(); }, 0);
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    if (subClosed) return;
    // меню движка — с причиной 'esc': фокус назад к якорю или туда, где был до меню (в просмотр, не в body).
    if (m.eoClose) { m.eoClose('esc'); return; }
    const hadFocus = m.contains(document.activeElement);
    m.remove();
    if (hadFocus) {
      if (m.eoPrev?.isConnected && m.eoPrev !== document.body) m.eoPrev.focus({ preventScroll: true });
      if (document.activeElement === document.body) (m.eoToggle || m.eoAnchor)?.focus({ preventScroll: true });
    }
  }, { capture: true, signal });
  addEventListener('blur', D.menu.shut, { signal });
  // Прокрутка закрывает меню, только если двигает то, у чего оно открыто (m.eoAnchor); без якоря — любая, как раньше.
  // Иначе меню шапки (жмут «+» несколько раз) закрывала лента чата, которая сама подкручивается при ответе.
  // Прокрутка внутри самого меню (меню записи в низком окне, раздел 47) его не закрывает.
  addEventListener('scroll', (e) => {
    if (e.target.closest?.('.eo-ctx')) return;
    if (document.querySelector('.eo-ctx')?.eoScrollHold?.(e)) return; // ряд сдвинула смена размера, не человек (tileSizePick)
    const a = document.querySelector('.eo-ctx')?.eoAnchor;
    if (a && e.target !== document && !e.target.contains?.(a)) return;
    D.menu.shut();
  }, { capture: true, passive: true, signal });
  signal.addEventListener('abort', D.menu.shut);

  /* ── Кругляш с номером в открытом просмотре и его меню (поручение 0150 п.1) ──
     В просмотре поля и в просмотрщике картинок чата — тот же кругляш, что в полоске, крупнее (CSS 29), в выбранном
     углу картинки с отступом 10 px; зажат в видимую область, чтобы при приближении не уезжал. Правая кнопка по
     кругляшу (в полоске и ленте — и левая) — меню: копировать «скрин N», угол, размер, прозрачность, скрыть. Кругляш
     не ловит мышь (рисовать под ним можно) — попадание считаем по координатам. */
  function numBadge() {
    const b = document.createElement('div');
    b.className = 'eo-num-view';
    b.hidden = true;
    return b;
  }
  function numPlace(el, n, r, clip, padB = 10) {
    if (!el || !n || !r || r.width < 8) { if (el) el.hidden = true; return; }
    el.hidden = false;
    if (el.textContent !== String(n)) el.textContent = String(n);
    const w = el.offsetWidth, h = el.offsetHeight;
    if (!w) return; // скрыт в просмотрщике
    const c = D.cn.numCfg.view, P = 10;
    let x = c[1] === 'l' ? r.left + P : r.right - P - w;
    let y = c[0] === 't' ? r.top + P : r.bottom - padB - h;
    x = Math.max(clip.left, Math.min(clip.right - w, x));
    y = Math.max(clip.top, Math.min(clip.bottom - h, y));
    const o = el.offsetParent?.getBoundingClientRect() || { left: 0, top: 0 };
    el.style.transform = `translate(${Math.round(x - o.left)}px, ${Math.round(y - o.top)}px)`;
  }
  /* в просмотре картинок (поле и чат) кругляш не в углу картинки, а всегда слева вверху окна просмотра —
     где был масштаб (он теперь внизу), по середине ряда панели рисования; панель во втором ряду (узко) — по середине ✕.
     Угол из меню номера остаётся у плиток и ролика. */
  function numPin(el, n, area, bar) {
    if (!el || !n || !area?.width) { if (el) el.hidden = true; return; }
    el.hidden = false;
    el.classList.add('eo-num-pin'); // без кругляша, шрифтом подписей просмотра (CSS 29)
    if (el.textContent !== String(n)) el.textContent = String(n);
    const h = el.offsetHeight;
    if (!h) return; // скрыт в просмотрщике
    const cy = bar?.height && bar.top - area.top < 40 ? bar.top + bar.height / 2 : area.top + 30;
    const o = el.offsetParent?.getBoundingClientRect() || { left: 0, top: 0 };
    el.style.transform = `translate(${Math.round(area.left + 16 - o.left)}px, ${Math.round(cy - h / 2 - o.top)}px)`;
  }
  // Просмотр поля (раздел 16): кругляш — слева вверху окна редактора (numPin).
  function numVw() {
    const s = D.viewer.sess;
    if (!s?.overlay || !s.numEl) return;
    const n = s.nums ? s.nums[s.cur] : s.els?.[s.cur]?.getAttribute('data-eo-n'); // у просмотра чата — номера его картинок
    // Раскладка (vwLayout): середина ряда панели — только у панели сверху; левый верхний угол занят — кругляш правее того, что там.
    let area = s.overlay.getBoundingClientRect();
    const tl = Object.entries(D.viewer.vwLayout()).find(([k, p]) => p === 'tl' && k !== 'draw')?.[0];
    const occ = tl && s.overlay.querySelector({ ctrl: '.eo-vw-ctrl', zoom: '.eo-vw-zgrp', nav: '.eo-vw-nav' }[tl])?.getBoundingClientRect();
    if (occ?.width) area = { left: occ.right - 8, top: area.top, width: area.width };
    numPin(s.numEl, n, area, html.getAttribute('data-eo-vw-draw') === 'top' ? D.viewer.vwBarEl(s)?.getBoundingClientRect() : null);
  }
  // Просмотрщик чата листает картинки одного сообщения: номера — их data-eo-n, запомненные при нажатии на миниатюру.
  let numLbPick = null; // { nums, at }
  // Картинки Claude: просмотрщик листает картинки ответа — их «К3» по порядку карточек ответа.
  function numPick(im) {
    const msg = im?.closest('[data-perf-region="transcript"] [data-cds="MessageAttachments"]');
    const cm = !msg && im?.closest('[data-cds="Card"][data-eo-cn]')?.closest('[data-cds="AssistantMessage"]');
    numLbPick = msg && im.closest('[data-cds="MessageAttachmentsImage"]')
      ? { nums: [...msg.querySelectorAll(':scope > [data-cds="MessageAttachmentsImage"]')].map((t) => t.getAttribute('data-eo-n')), at: performance.now() }
      : cm ? { nums: D.cn.cfCards().filter((c) => cm.contains(c) && c.matches('[data-eo-cn]')).map((c) => c.getAttribute('data-eo-cn')), at: performance.now() }
      : null;
  }
  function numLb(s) {
    if (!s?.dlg?.isConnected) return;
    if (!s.num) s.num = numBadge();
    if (s.num.parentElement !== s.dlg) s.dlg.append(s.num);
    const n = s.nums?.[D.viewer.lbIndex(s.dlg) ?? 0];
    numPin(s.num, n, s.dlg.getBoundingClientRect(), s.dlg.querySelector('.eo-lb-tools')?.getBoundingClientRect()); // слева вверху
  }
  signal.addEventListener('abort', () => document.querySelectorAll('.eo-num-view').forEach((x) => x.remove()));
  function numSet(patch) {
    D.cn.numCfg = { ...D.cn.numCfg, ...patch };
    try { localStorage.setItem(D.cn.NUM_KEY, JSON.stringify(D.cn.numCfg)); } catch {}
    D.cn.numLoad();
    D.viewer.relayout(); // номер вернули, скрыли или сменили размер — его ряд и поля открытого просмотра заново
    numVw();
    numLb(D.viewer.lbz);
    D.video.numVid();
  }
  // Кругляш под точкой: в полоске/ленте — по углу и размеру ::before плитки, в просмотре — по рамке нашего элемента;
  // правая кнопка по «N из M» в просмотре — тоже (вернуть скрытый кругляш).
  function numAt(e) {
    const x = e.clientX, y = e.clientY;
    const inR = (r, pad = 2) => r && r.width && x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
    for (const el of document.querySelectorAll('.eo-num-view:not([hidden])')) if (inR(el.getBoundingClientRect())) return { n: el.textContent, where: 'view' };
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return null;
    const nav = t.closest('.eo-vw-nav, [data-eo-lb-nav]') || [...document.querySelectorAll('.eo-viewer .eo-vw-nav')].find((v) => inR(v.getBoundingClientRect(), 0));
    if (nav) {
      const n = (nav.closest('.eo-viewer') ? (D.viewer.sess?.nums ? D.viewer.sess.nums[D.viewer.sess.cur] : D.viewer.sess?.els?.[D.viewer.sess.cur]?.getAttribute('data-eo-n')) : D.viewer.lbz?.nums?.[D.viewer.lbIndex(D.viewer.lbz.dlg) ?? 0]) || '';
      return { n, where: 'view', nav: true };
    }
    const tile = t.closest('.epitaxy-attachment-row [data-eo-n], [data-perf-region="transcript"] [data-cds^="MessageAttachments"][data-eo-n]');
    if (!tile || D.cn.numCfg.listOff || t.closest('[data-cds-attachment-remove]')) return null;
    const cs = getComputedStyle(tile, '::before'), w = parseFloat(cs.width) || 0, h = parseFloat(cs.height) || 0;
    if (!w || cs.display === 'none') return null;
    const r = tile.getBoundingClientRect();
    // Место кругляша — его left/top как есть (угол, отступ «полного вида», сдвиг левее «Удалить» при наведении).
    const l = r.left + (parseFloat(cs.left) || 0), tp = r.top + (parseFloat(cs.top) || 0);
    return inR({ left: l, right: l + w, top: tp, bottom: tp + h, width: w }) ? { n: tile.getAttribute('data-eo-n'), where: 'list' } : null;
  }
  // Меню номера — движком (kit/menu.js, Р4.1): ряды кнопок и подзаголовки — свои строки (build), меню не закрывают;
  // «Скрыть …» — пункты с галочкой слева (check).
  function numMenu(hit, x, y) {
    const { n, where } = hit;
    // Файл Claude — «К3»: так его и называть («файл К3»), «скрин» — только у своих.
    const said = n && (n.startsWith(D.cn.CF_PRE) ? D.t(`файл ${n}`, `file ${n}`) : D.t(`скрин ${n}`, `screenshot ${n}`));
    const rows = document.createDocumentFragment();
    // Ряд кнопок: меняет сразу, меню не закрывается.
    const row = (label, key, opts) => {
      const bs = opts.map(([v, txt, tip]) => D.el('button', { type: 'button', class: 'eo-ctx-opt', role: 'menuitemradio', 'aria-label': tip, title: tip,
        'aria-checked': String(D.cn.numCfg[key === 'corner' ? 'list' : key] === v), onclick: (e) => {
          e.preventDefault(); e.stopPropagation();
          numSet(key === 'corner' ? { list: v, view: v } : { [key]: v });
          bs.forEach((o, i) => o.setAttribute('aria-checked', String(opts[i][0] === v)));
        } }, txt));
      rows.append(D.el('div', { class: 'eo-ctx-row' }, D.el('span', null, label), bs));
    };
    // угол — один на миниатюре и в просмотре; размер и яркость — две пары, сперва та, где нажали.
    row(D.t('Угол', 'Corner'), 'corner', [['tl', '↖', D.t('Слева сверху', 'Top left')], ['tr', '↗', D.t('Справа сверху', 'Top right')], ['bl', '↙', D.t('Слева снизу', 'Bottom left')], ['br', '↘', D.t('Справа снизу', 'Bottom right')]]);
    const pair = (w) => {
      const v = w === 'view';
      rows.append(D.el('div', { class: 'eo-ctx-sub' }, v ? D.t('В просмотре', 'In viewer') : D.t('На миниатюрах', 'On thumbnails')));
      row(D.t('Размер', 'Size'), v ? 'sizeView' : 'sizeList', [['s', 'S', D.t('Малый', 'Small')], ['m', 'M', D.t('Обычный', 'Default')], ['l', 'L', D.t('Крупный', 'Large')]]);
      row(D.t('Яркость', 'Brightness'), v ? 'opView' : 'opList', [[100, '100', D.pct(100)], [70, '70', D.pct(70)], [40, '40', D.pct(40)]]);
    };
    pair(where === 'view' ? 'view' : 'list');
    pair(where === 'view' ? 'list' : 'view');
    const tog = (label, key, hint) => ({ id: key, icon: D.hv.hvIcon('off', 16), label, check: !!D.cn.numCfg[key], run: () => {
      const off = !D.cn.numCfg[key];
      numSet({ [key]: off });
      if (off) D.ui.toast(hint, 4500);
      else for (const t of document.querySelectorAll('.eo-toast')) if (t.textContent === hint) t.remove(); // вернул — «скрыт» уже неправда
    } });
    D.menu.open({ id: 'num', at: { x, y }, head: n ? said[0].toUpperCase() + said.slice(1) : D.t('Номер скрина', 'Screenshot number'), items: [
      n && { id: 'copy', icon: svgOf(D.menu.SVG.copy), label: D.t(`Копировать «${said}»`, `Copy “${said}”`), run: async () => {
        try { await navigator.clipboard.writeText(said); D.ui.toast(D.t(`Скопировано: «${said}»`, `Copied: “${said}”`)); } catch { D.ui.toast(D.t('Не вышло скопировать', 'Couldn’t copy')); }
      } },
      { sep: true },
      { sep: true },
      tog(D.t('Скрыть в просмотрщике', 'Hide in viewer'), 'viewOff', D.t('Номер скрыт в просмотре. Вернуть — в меню номера в списке или правой кнопкой по «N из M»', 'Number hidden in viewer. To restore, use the number menu in the list or right-click “N of M”')),
      tog(D.t('Скрыть в списке', 'Hide in list'), 'listOff', D.t('Номер скрыт у плиток. Вернуть — правая кнопка по картинке → «Номер скрина…» или по видео', 'Number hidden on tiles. To restore, right-click an image or video → “Screenshot number…”')),
    ], build: (m) => m.querySelector('[data-eo-item="viewOff"]').previousElementSibling.before(rows) }); // ряды — между разделителями
  }
  // Левая кнопка по кругляшу в полоске и ленте — то же меню (в просмотре левая рисует).
  function numClick(e) {
    if (!e.isTrusted || e.button !== 0) return false;
    const hit = numAt(e);
    if (!hit || hit.where !== 'list') return false;
    e.preventDefault();
    e.stopImmediatePropagation();
    numMenu(hit, e.clientX, e.clientY);
    return true;
  }
  Object.defineProperties(D.viewer, Object.getOwnPropertyDescriptors({
    ATT_TILE, attShare, numBadge, numPlace, numSet, numMenu, numVw, get numLbPick() { return numLbPick; }, numPick,
    numLb, numClick,
  }));
})();
