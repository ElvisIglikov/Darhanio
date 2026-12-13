// feat/attach-menu.js — правая кнопка по картинке и видео — «Скачать».
// Пила (tools/pila) из content.js: «58б. Правая кнопка по картинке и видео …».
//
// Разделы: 58б. Правая кнопка по картинке и видео — «Скачать», «Скачать все».
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL, D.menu, D.pct, D.signal, D.t, feat/files.js (D.files.DL_IMG, D.files.fileDlOf, D.files.fileShared +4),
//   feat/video.js (D.video.mediaSrc, D.video.videoSrcOf, D.video.VID_FILE +3),
//   feat/viewer-8.js (D.viewer.attShare, D.viewer.numMenu, D.viewer.numSet),
//   feat/viewer-6.js (D.viewer.startChatSession, D.viewer.isLightbox, D.viewer.lbThumbNow),
//   feat/file-nums.js (D.cn.numCfg, D.cn.FEED_IMG, D.cn.feedImg),
//   feat/viewer-2.js (D.viewer.shareImage, D.viewer.sess), feat/bookmarks.js (D.bm.BM_SVG, D.bm.bmFeed),
//   feat/select.js (D.select.selEnter, D.select.selSet), feat/html.js (D.hv.HV_ICONS, D.hv.hvIcon),
//   feat/imgf.js (D.imgf.imgfAt), kit/toast.js (D.ui.toast), feat/html-monitor.js (D.hvMon.items),
//   feat/bookmarks-2.js (D.bm.bmCtxAdd), feat/pole-menu.js (D.pole.stepRow).
// Зовут: feat/files.js ×4, feat/video-feed.js ×4.
// Отдаёт D.attach: mediaAllIcon, mediaFile, mediaAt, mediaSaveAll.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - меню одно у картинки и видео — «Скачать» и «Скачать все (N)» (0.8.108): родное меню Chrome у них разное
//     («Сохранить изображение» и «Сохранить видео»), а человеку всё равно, что под мышью, — нужно скачать это или все
//     вложения рядом; кнопка «Скачать» сбоку в просмотре убрана — пункт в меню. Решение — docs/resheniya/fajly.md.
//   - меню «Скачать» — на движке D.menu (kit/menu.js, Р3): стрелки, Esc, щелчок мимо, посадка у края и фокус
//     на первом пункте — как у всех наших меню; разметка та же (.eo-ctx, .eo-ctx-item); после Esc и выбора фокус —
//     обратно на плитку (движок сам, 0.8.188: меню у точки щелчка — туда, где фокус был до открытия).
// Камни:
//   - пункт закладки несёт data-eo-bm-item: по нему bmCtxItem (feat/bookmarks.js) не ставит второй такой же.
//   - правая кнопка (слушатель contextmenu) пока своя — переход на D.menu.context отдельной сдачей.
// Проверка: tools/test/zones/fajly/r3-media-menu.js (правая кнопка по картинке ленты: пункты, стрелки, Esc, мимо, выбор).
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;

  /* ───────────── 58б. Правая кнопка по картинке и видео — «Скачать», «Скачать все» ─────────────
     Картинки и ролики ленты (вложения сообщения и карточки ответа Claude),
     плеер (раздел 45) и просмотрщик картинок чата: вместо меню Chrome («Копировать изображение / Сохранить изображение») —
     наше: «Добавить закладку» (только в ленте), полоса, «Скачать», «Скачать все (N)» — все картинки и ролики того же
     сообщения. Открыл меню claude.ai (карточка ответа) — наши пункты в нём сверху (cardMenuItem). Слушаем на всплытии у
     window — последними: событие никто не погасил (preventDefault) — значит, встало бы меню Chrome. */
  const MEDIA_ATT = ':is([data-cds="MessageAttachmentsImage"], [data-cds="MessageAttachmentsVideo"])';
  const MEDIA_IMG = '[data-cds="MessageAttachmentsImage"]';
  const mediaAllIcon = () => {
    const t = document.createElement('template');
    t.innerHTML = D.menu.svg('<path d="M10 2.5v8M7 8l3 3 3-3M4 13.5V15a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-1.5M6.5 18h7"/>');
    return t.content.firstElementChild;
  };
  // Файл плитки сообщения или карточки ответа: { href, name, n, kind: 'I' | 'V', native? } или null (не картинка и не ролик).
  function mediaFile(el) {
    if (el.matches(MEDIA_ATT)) {
      const n = el.getAttribute('data-eo-n') || '';
      const v = el.querySelector('video');
      const vs = v && (v.getAttribute('src') || v.querySelector('source[src]')?.getAttribute('src'));
      if (el.matches('[data-cds="MessageAttachmentsVideo"]') || vs) {
        const it = vs ? { src: D.video.mediaSrc(vs), name: '' } : D.video.videoSrcOf(el.querySelector('img, a[href], button, [role="button"]') || el);
        const pv = !it && [...el.querySelectorAll('img')].map((x) => x.getAttribute('data-image-original-src') || x.getAttribute('src')).find((x) => x && D.video.VID_FILE.test(x));
        // Имя ролика — с самой плитки (download, title, alt превью), иначе «видео-N».
        const nm = [...el.querySelectorAll('[download], [title], img[alt]')].flatMap((x) => [x.getAttribute('download'), x.getAttribute('title'), x.getAttribute('alt')])
          .find((x) => x && D.video.VID_NAME.test(x)) || (it?.name && it.name !== 'video' ? it.name : '');
        if (pv) return { href: D.video.mediaSrc(pv), name: nm, n, kind: 'V' }; // превью ролика claude.ai: /files/<id>/thumbnail → /contents
        return it?.src ? { href: it.src, name: nm, n, kind: 'V' } : null;
      }
      const im = el.querySelector('img');
      const u = im && [im.getAttribute('data-image-original-src'), im.getAttribute('src')].find(Boolean);
      const href = D.video.mediaSrc(u, true);
      if (!href) return null;
      const alt = im.getAttribute('alt') || '';
      return { href, name: im.getAttribute('data-image-file-name') || (D.files.DL_IMG.test(alt) ? alt : ''), n, kind: 'I' };
    }
    const f = D.files.fileDlOf(el, D.files.fileShared(el, D.files.fileCards()));
    if (!f || !D.files.isMediaCard(el, f)) return null;
    return { ...f, n: el.getAttribute('data-eo-cn') || '', kind: el.querySelector('video') || D.video.VID_NAME.test(f.name || '') ? 'V' : 'I' };
  }
  // Картинка или ролик ленты под элементом: { el, all } — сам и все такие же его сообщения (по порядку), или null.
  function mediaAt(t) {
    if (!(t instanceof Element) || !t.closest('[data-perf-region="transcript"]')) return null;
    const att = t.closest(MEDIA_ATT);
    if (att) {
      const grp = att.closest('[data-cds="MessageAttachments"]') || att.parentElement;
      return mediaFile(att) ? { el: att, all: [...grp.querySelectorAll(MEDIA_ATT)].filter((x) => !x.parentElement.closest(MEDIA_ATT)) } : null;
    }
    // Наше превью картинки-файла (раздел 56б) — её плашка.
    const card = t.closest(':is([data-cds="Card"], [data-cds="CardMedia"])') || (t.closest('.eo-imgf-pic') ? D.imgf.imgfAt(t)?.card : null);
    if (!card) return null;
    const cards = D.files.fileCards();
    const top = cards.find((c) => c === card || c.contains(card));
    if (!top || !mediaFile(top)) return null;
    const own = top.closest('[data-item-key]') || top.closest('[data-turn-key]') || top.parentElement;
    return { el: top, all: cards.filter((c) => own.contains(c)) };
  }
  // Скачать: fetch → blob → a[download] с именем (у blob из поля иначе UUID). Файл только в среде сессии — родная кнопка.
  async function mediaSave(f) {
    if (f.native) { D.files.fileDlRun(f); return true; }
    try {
      const r = await fetch(f.href);
      if (!r.ok) throw new Error(String(r.status));
      const blob = await r.blob();
      const type = blob.type || (f.kind === 'V' ? 'video/mp4' : 'image/png');
      const ext = (type.split('/')[1] || 'png').split(/[;+]/)[0].replace('jpeg', 'jpg').replace('quicktime', 'mov');
      const base = f.name || `${f.kind === 'V' ? D.t('видео', 'video') : f.n && /^\d/.test(f.n) ? D.t('скрин', 'screenshot') : D.t('картинка', 'image')}${f.n ? `-${f.n}` : ''}`;
      const u = URL.createObjectURL(blob);
      D.files.fileDlGo(u, /\.\w{2,5}$/.test(base) ? base : `${base}.${ext}`);
      setTimeout(() => URL.revokeObjectURL(u), 15000);
      return true;
    } catch { return false; }
  }
  // Картинка в буфер — PNG (буфер Chrome берёт только его), как «Копировать» у плитки поля (viewer-2.js, tileMenu).
  async function mediaCopy(f) {
    try {
      const r = await fetch(f.href);
      if (!r.ok) throw new Error(String(r.status));
      const blob = await r.blob();
      const png = blob.type === 'image/png' ? Promise.resolve(blob) : createImageBitmap(blob).then((bm) => {
        const c = document.createElement('canvas');
        c.width = bm.width; c.height = bm.height;
        c.getContext('2d').drawImage(bm, 0, 0);
        bm.close();
        return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('png'))), 'image/png'));
      });
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      D.ui.toast(D.t('Картинка скопирована: ⌘V', 'Image copied: ⌘V'));
    } catch { D.ui.toast(D.t('Не вышло скопировать картинку', 'Couldn’t copy the image')); }
  }
  /* «Поделиться…» — как у плитки поля: картинка — shareImage, ролик — attShare (расширение имени — по типу); оба —
     окном «Поделиться» расширения (share.html). */
  function mediaShare(f) {
    if (f.kind !== 'V') { D.viewer.shareImage(f.href, document.createElement('button'), f.name); return; }
    D.viewer.attShare({ kind: 'video', src: f.href, name: f.name || D.t(`видео${f.n ? `-${f.n}` : ''}`, `video${f.n ? `-${f.n}` : ''}`) });
  }
  async function mediaSaveAll(list) {
    let bad = 0;
    for (const f of list) {
      if (!(await mediaSave(f))) bad++;
      await new Promise((r) => setTimeout(r, 250)); // Chrome один раз спросит «Разрешить скачивание нескольких файлов»
    }
    if (bad) D.ui.toast(bad === list.length ? D.t('Не вышло скачать', 'Couldn’t download') : D.t(`Не скачалось: ${bad} из ${list.length}`, `Not downloaded: ${bad} of ${list.length}`), 3000);
  }
  /* «Открыть» из меню — то же, что щелчок по плитке или карточке (ролик — наш плеер, раздел 45). Картинка вложения —
     сразу наш просмотр с картинками её сообщения, как imgfOpen (imgf.js): синтетический click() родной просмотрщик не
     передаёт в наш (lbThumb ставит только доверенный левый pointerdown, viewer-2.js) — открывались чужие картинки. */
  function mediaOpen(el, all) {
    const f = mediaFile(el);
    if (f?.kind === 'I' && el.matches(MEDIA_IMG)) {
      const ts = all.filter((x) => x.matches(MEDIA_IMG));
      const feeds = ts.map((x) => x.querySelector(D.SEL.ownMedia));
      const idx = ts.indexOf(el);
      if (idx >= 0 && feeds.every((im) => im?.tagName === 'IMG')) {
        D.viewer.startChatSession({ srcs: feeds.map((im) => im.currentSrc || im.src), feeds,
          nums: ts.map((x) => x.getAttribute('data-eo-n') || ''), idx, from: feeds[idx] });
        return;
      }
    }
    const tgt = el.querySelector(D.SEL.cardLink) || el.querySelector(D.SEL.ownMedia) || el.querySelector(D.SEL.btn) || el;
    const it = f?.kind === 'V' && (D.video.videoSrcOf(tgt) || (f.href && !f.native ? { src: f.href, name: f.name } : null));
    if (it) { D.video.vidOpen({ ...it, n: f.n || null, from: tgt }); return; }
    tgt.click();
  }
  // Меню — на движке D.menu (kit/menu.js, Р3): стрелки, Esc, щелчок мимо и посадка у края — как у всех меню.
  // Значки старого набора (D.menu.SVG, BM_SVG) — строки разметки; движку — узлом.
  const svgOf = (s) => { const t = document.createElement('template'); t.innerHTML = s; return t.content.firstElementChild; };
  function mediaMenu(self, all, x, y, opt = {}) {
    const isV = self.kind === 'V';
    const C = D.menu.SVG;
    // off — подсказка погашенного пункта, как в tileMenu (viewer-2.js).
    const item = (icon, label, run, off) => ({ icon: typeof icon === 'string' ? svgOf(icon) : icon, label, run, disabled: !!off, tip: off || undefined });
    /* стандарт: та же картинка или ролик в поле ввода —
       «Открыть», «Копировать», «Поделиться…», «Скачать» (tileMenu, viewer-2.js); в ленте их было только «Скачать».
       «Открыть» — только в ленте (в плеере и просмотре картинка уже открыта); ролик в буфер не копируется, файл только
       в среде сессии (native, адреса нет) не скопировать и не отдать — пункты погашены с подсказкой, как в поле. */
    const noSrc = self.href ? '' : D.t('Файл ещё не готов', 'File not ready yet');
    // картинка — «Второй экран» первым, как в меню файла.
    const mon = !isV && self.href ? D.hvMon.items({ img: self.href }).filter(Boolean) : [];
    const items = [
      ...mon,
      opt.bm && item(D.bm.BM_SVG(false), D.t('Добавить закладку', 'Add bookmark'), D.bm.bmCtxAdd), (opt.bm || mon.length) && { sep: true },
      opt.open && item(C.open, D.t('Открыть', 'Open'), opt.open),
      item(C.copy, D.t('Копировать', 'Copy'), () => mediaCopy(self), isV ? D.t('Ролик в буфер не копируется', 'Videos can’t be copied') : noSrc),
      item(C.share, D.t('Поделиться…', 'Share…'), () => mediaShare(self), noSrc),
      item(C.save, D.t('Скачать', 'Download'), () => mediaSave(self).then((ok) => { if (!ok) D.ui.toast(D.t('Не вышло скачать', 'Couldn’t download'), 2500); })),
      all.length > 1 && item(mediaAllIcon(), D.t(`Скачать все (${all.length})`, `Download all (${all.length})`), () => mediaSaveAll(all)),
      opt.sel && item(D.menu.svg('<path d="M4.5 10.5 8 14l7.5-8"/>'), D.t('Выбрать', 'Select'), () => { D.select.selEnter(); D.select.selSet(opt.sel, true); }), // раздел 63
      // Номера скрыты в списке — вернуть их здесь (как «Номер скрина…» у плитки поля).
      ...(opt.num && D.cn.numCfg.listOff ? [{ sep: true }, item(C.num, D.t('Номер скрина…', 'Screenshot number…'), () => D.viewer.numMenu({ n: opt.num, where: 'list' }, x, y))] : []),
    ];
    const head = self.n ? `${isV ? D.t('Видео', 'Video') : /^\d/.test(self.n) ? D.t('Скрин', 'Screenshot') : D.t('Картинка', 'Image')} ${self.n}` : isV ? D.t('Видео', 'Video') : D.t('Картинка', 'Image');
    const { el } = D.menu.open({ id: 'media', at: { x, y }, head, items });
    // Пункты без id: data-eo-item поменял бы ключи снимков (вид тот же). Метка закладки (первый пункт) — по ней bmCtxItem
    // (feat/bookmarks.js) не ставит второй, files.js ставит наши пункты под ним.
    if (opt.bm) el.querySelector('.eo-ctx-item:not([data-eo-item="hmon"])')?.setAttribute('data-eo-bm-item', ''); // «Второй экран» — над ней
  }
  /* Правую кнопку по ролику и картинке в сообщении claude.ai теперь берёт сам: у ролика — меню сообщения без
     сохранения, у картинки — «Copy image / Save image»; наше меню ниже до них не доходит. Наши пункты — сверху родного
     меню: у ролика «Скачать», у обоих «Поделиться…», «Скачать все (N)» (при нескольких), «Выбрать» (как в нашем меню
     ниже); «Копировать» и «Скачать» картинки — родные. */
  // Цель правой кнопки — своя, по точке нажатия: целью события у меню сообщения claude.ai ставит скрытый
  // span[data-popup-open], не плитку (его же видит механизм как c.src).
  let rcAt = null;
  addEventListener('contextmenu', (e) => { const el = document.elementFromPoint(e.clientX, e.clientY); if (el) rcAt = { el, t: performance.now() }; }, { capture: true, signal });
  D.menu.inject.add({
    id: 'media-msg', menu: 'any', prio: 1,
    match: (c) => {
      const hit = !c.trig && rcAt && performance.now() - rcAt.t < 1500 && rcAt.el.isConnected ? mediaAt(rcAt.el) : null;
      const self = hit && mediaFile(hit.el);
      if (self?.kind !== 'V' && self?.kind !== 'I') return null;
      let sel = hit.el.closest('[data-eo-sel]') || hit.el.querySelector('[data-eo-sel]');
      if (sel?.getAttribute('data-eo-sel') === 'na') sel = null;
      // меню карточки файла (плашка): «Скачать» ставит feat/video-feed.js, «Скачать все» и «Выбрать» — feat/files.js
      // (cardMenuItem); здесь их второй раз не ставим — в меню плашки ролика были повторы (r17-makety)
      const card = !hit.el.matches(MEDIA_ATT); // плашка карточки, не вложение сообщения
      return { self, all: card ? [] : hit.all.map(mediaFile).filter(Boolean), sel: card ? null : sel, card };
    },
    items: ({ self, all, sel, card }) => [
      ...(self.kind === 'I' && self.href ? D.hvMon.items({ img: self.href }) : []), // «Второй экран» — первым
      self.kind === 'V' && !card && { id: 'save', icon: svgOf(D.menu.SVG.save), label: D.t('Скачать', 'Download'), run: () => mediaSave(self).then((ok) => { if (!ok) D.ui.toast(D.t('Не вышло скачать', 'Couldn’t download'), 2500); }) },
      { id: 'share', icon: svgOf(D.menu.SVG.share), label: D.t('Поделиться…', 'Share…'), run: () => mediaShare(self), disabled: !self.href, tip: self.href ? undefined : D.t('Файл ещё не готов', 'File not ready yet') },
      all.length > 1 && { id: 'save-all', icon: mediaAllIcon(), label: D.t(`Скачать все (${all.length})`, `Download all (${all.length})`), run: () => mediaSaveAll(all) },
      sel && { id: 'select', icon: svgOf(D.menu.svg('<path d="M4.5 10.5 8 14l7.5-8"/>')), label: D.t('Выбрать', 'Select'), run: () => { D.select.selEnter(); D.select.selSet(sel, true); } },
      !card && shotSizeItem(),
    ],
  });
  /* r25-skriny: «Размер скриншотов ›» — последним из наших пунктов у скрина и ролика сообщения. Как
     «Шрифт ›» и «Масштаб ›» меню сообщения (feat/pole-menu.js, feat/uizoom-2.js): подменю выезжает сбоку от строки,
     родное меню остаётся (kit/menu-inject.js more, r25-shrift); якорь — строка (прокрутка ленты не закрывает). В нём
     «В ленте − 100 % +» (D.pole.stepRow): щелчок меняет сразу, меню не закрывается; число — вернуть 100 %. Та же
     настройка — ползунок «Оформление → Ещё → Дополнительно → Размер скриншотов» (D.cn.numCfg.feed, feat/file-nums.js). */
  Object.assign(D.hv.HV_ICONS, {
    shotSize: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M9 7a2 2 0 1 0 0 4a2 2 0 1 0 0-4', 'M21 15l-3.1-3.1a2 2 0 0 0-2.8 0L6 21'],
  });
  function shotSizeItem() {
    const label = D.t('Размер скриншотов', 'Screenshot size');
    return { id: 'shot-size', icon: D.hv.hvIcon('shotSize', 16), label, tip: D.t('Картинки в ленте', 'Images in the feed'), more: true, run: (e, c, o) => {
      const F = D.cn.FEED_IMG;
      const row = () => D.pole.stepRow({ label: D.t('В ленте', 'In the feed'), icon: 'shotSize', title: D.t('Картинки и ролики в ленте чата', 'Images and videos in the chat feed'),
        tips: [D.t('Мельче', 'Smaller'), D.t('Крупнее', 'Larger')], get: D.cn.feedImg,
        step: (d) => D.viewer.numSet({ feed: d ? D.cn.feedImg() + d * F.step : F.def }), min: F.min, max: F.max, def: F.def, fmt: (n) => D.pct(n) });
      return D.menu.open({ id: 'shot-size', anchor: o.anchor, place: 'side', focus: o.kb, onClose: o.onClose, label, items: [], build: (m) => m.append(row()) });
    } };
  }
  addEventListener('contextmenu', (e) => {
    if (e.defaultPrevented || e.shiftKey || e.altKey || !(e.target instanceof Element) || e.target.closest('.eo-ctx')) return;
    const t = e.target;
    let hit = null, self = null, bm = false, sl = null, open = null;
    if (D.video.vid?.box?.contains(t)) {
      // Плеер: ролик и его сообщение (плитка, с которой открыли); плитки уже нет — только он сам.
      if (!t.closest('video')) return;
      hit = D.video.vid.from?.isConnected ? mediaAt(D.video.vid.from) : null;
      self = hit ? mediaFile(hit.el) : { href: D.video.vid.src, name: D.video.vid.name && D.video.vid.name !== 'video' ? D.video.vid.name : '', n: D.video.vid.n || '', kind: 'V' };
    } else if (D.viewer.sess?.chat && t.closest('.eo-vw-keep')) {
      // Просмотр чата: правая кнопка по картинке — меню её миниатюры в ленте (скачать, закладка).
      const r = D.viewer.sess.imgs[D.viewer.sess.cur]?.getBoundingClientRect();
      if (!r?.width || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
      hit = mediaAt(D.viewer.sess.feeds?.[D.viewer.sess.cur]);
      self = hit && mediaFile(hit.el);
    } else {
      const dlg = t.closest('[role="dialog"]');
      if (dlg) {
        // Просмотрщик картинок чата: картинка по центру — её миниатюра в ленте.
        if (!t.closest('img') || !D.viewer.isLightbox(dlg)) return;
        hit = mediaAt(D.viewer.lbThumbNow(dlg));
      } else {
        hit = mediaAt(t);
        if (hit) open = () => mediaOpen(hit.el, hit.all);
        bm = !!hit && !!D.bm.bmFeed(e.clientX, e.clientY, t);
        sl = hit && (hit.el.closest('[data-eo-sel]') || hit.el.querySelector('[data-eo-sel]'));
        if (sl?.getAttribute('data-eo-sel') === 'na') sl = null;
      }
      self = hit && mediaFile(hit.el);
    }
    if (!self) return;
    e.preventDefault();
    const all = hit ? hit.all.map(mediaFile).filter(Boolean) : [self];
    mediaMenu(self, all, e.clientX, e.clientY, { bm, sel: sl, num: hit?.el.getAttribute('data-eo-n') || '', open });
  }, { signal });
  signal.addEventListener('abort', () => {
    document.querySelectorAll('.eo-dl, [data-eo-dl-item], [data-eo-sel-item], [data-eo-mi-topsep]').forEach((e) => e.remove());
    document.querySelectorAll('[data-eo-dl]').forEach((e) => e.removeAttribute('data-eo-dl'));
    document.querySelectorAll('[data-eo-dl-box]').forEach((e) => e.removeAttribute('data-eo-dl-box'));
    document.querySelectorAll('[data-eo-dl-img]').forEach((e) => e.removeAttribute('data-eo-dl-img'));
  });
  D.attach = {
    mediaAllIcon, mediaFile, mediaAt, mediaSaveAll,
  };
})();
