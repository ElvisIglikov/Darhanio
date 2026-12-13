// feat/viewer-7.js — просмотрщик картинок чата: закладка и «Поделиться», масштаб, вход с перелётом, режим «слева».
// Распил-2 из feat/viewer-2.js: часть зоны D.viewer (что в какой части — шапка feat/viewer-2.js).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/30-viewer.css, css/44-viewer.css.
// Опоры: D.SEL, D.html, D.signal, D.t,
//   feat/viewer-6.js (D.viewer.lbDialogs, D.viewer.isLightbox, D.viewer.centerImg +7),
//   feat/viewer-4.js (D.viewer.zoomToneSoon, D.viewer.zoomUi, D.viewer.zoomStop +7),
//   feat/bookmarks.js (D.bm.bmDel, D.bm.bmAdd, D.bm.bmList +4),
//   feat/viewer.js (D.viewer.SHARE, D.viewer.wantLeft, D.viewer.rightPanelWidth +3),
//   feat/viewer-2.js (D.viewer.sess, D.viewer.endSession, D.viewer.shareImage +1),
//   feat/viewer-8.js (D.viewer.numLb, D.viewer.numLbPick, D.viewer.numPick), feat/annot.js (D.annot.q, D.annot.outer),
//   feat/sync.js (D.sync.SYNC_SCROLLER, D.sync.SYNC_ROW), feat/select.js (D.select.sel, D.select.selStamp),
//   feat/select-3.js (D.select.selZip, D.select.selOne), feat/viewer-5.js (D.viewer.zoomBar, D.viewer.lookBlock),
//   feat/html.js (D.hv.hvIcon), kit/toast.js (D.ui.toast), feat/themes-2.js (D.themes.viewerLook),
//   core/store-2.js (D.store.lookSet).
// Зовут: feat/viewer-6.js ×9, feat/viewer-4.js ×2, feat/annot-panel.js ×1, feat/viewer-3.js ×1, feat/viewer-5.js ×1,
//   feat/viewer-8.js ×1, core/loop-2.js ×1.
// Отдаёт D.viewer: lightboxShare, lightboxBm, lbz, lightboxZoom, lightboxEnter, lightboxMode, vwChatSource,
//   vwBmButtons, vwBm, lbSrc, lbCur, lbzTo, lbzPan, lbFrom, LB_OPEN, LB_IN.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от распознавания и рисования из чата (viewer-6): здесь кнопки и поведение открытого окна — закладка на
//     картинку и «Сохранить закладки», «Поделиться», «− 100% +» и панель вида в родном окне (lbz,
//     ), вход (lightboxEnter: прятать родной перелёт, свой из миниатюры) и «слева / на весь экран»
//     (lightboxMode). «Нет закладки или масштаба у картинки чата, окно открылось рывком, «слева» поехало» — здесь.
//   - масштаб чата — своё состояние lbz, но математика общая с полем (zMaxOf, zoomStep, zoomTween, zoomUi — viewer-4).
//   - «Поделиться» — окно «Поделиться» расширения (D.viewer.shareImage → share.html; web-share на claude.ai нет, 08c4113).
// Камни:
//   - перелёт claude.ai `body > .rr-block`: с 07.12 claude.ai открывает своим перелётом — его копию прячем (9d89efc).
//     lightboxEnter — из MutationObserver до отрисовки, окно скрыто 300 мс (aeb87d7): в requestAnimationFrame не
//     переносить — картинка уедет влево.
//   - смена «слева ↔ весь экран»: лента встаёт сразу (eo-lb-snap), картинка переезжает FLIP за 220 мс (27937b7) — у
//     ленты claude.ai своя анимация сдвига.
//   - родное окно держит фокус в себе: в режиме «слева» его focusout о переходе в правую панель до окна не доводим
//     (слушатель на window, перехват), иначе печатать в поле нельзя.
// Проверка: tools/test/zones/prosmotr/, lenta/; подробно — docs/resheniya/prosmotr.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal } = D;
  // Рисовать на картинке просмотра чата: источник для editFromChat — текущая картинка и наша панель.
  const vwChatSource = (s) => ({
    src: s.srcs[s.cur], img: s.imgs[s.cur], bar: s.bar, back: s.feeds?.[s.cur] || null,
    hide: () => { s.keep && (s.keep.style.visibility = 'hidden'); s.dim.style.visibility = 'hidden'; },
    close: () => { if (D.viewer.sess === s) D.viewer.endSession(false); },
    restore: () => { if (D.viewer.sess === s) { s.keep && (s.keep.style.visibility = ''); s.dim.style.visibility = ''; } },
  });
  // Закладка на картинку и «Сохранить закладки» — в ряду ✕-кнопок просмотра чата, левее «Поделиться».
  function vwBmButtons(s) {
    const mk = (attr, label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eo-vw-close';
      b.setAttribute(attr, '');
      b.setAttribute('aria-label', label);
      b.title = label;
      const ic = document.createElement('span');
      ic.className = 'eo-mi-icon';
      b.append(ic);
      return b;
    };
    const b = mk('data-eo-lb-bm', D.t('Закладка', 'Bookmark'));
    const n = document.createElement('span');
    n.className = 'eo-lb-bm-n';
    n.hidden = true;
    b.append(n);
    b.addEventListener('click', (e) => { e.stopPropagation(); vwBmToggle(s); });
    const sv = mk('data-eo-lb-bmsave', D.t('Сохранить закладки', 'Save bookmarks'));
    sv.querySelector('.eo-mi-icon').append(D.hv.hvIcon('download', 18));
    const t = document.createElement('span');
    t.className = 'eo-lb-bmsave-t';
    sv.append(t);
    sv.addEventListener('click', (e) => { e.stopPropagation(); lbBmSave(sv); });
    s.ctrl.prepend(sv, b);
    Object.assign(s, { bmBtn: b, bmSave: sv });
    vwBm();
  }
  function vwBmToggle(s) {
    const x = lbBmOf(s.feeds?.[s.cur]);
    if (!x) return D.ui.toast(D.t('Эту картинку не найти в ленте — закладку не поставить', 'Can’t find this image in the chat — can’t bookmark it'), 2600);
    if (x.bm) { D.bm.bmDel(x.bm.id); D.ui.toast(D.t('Закладка снята', 'Bookmark removed'), 1400); }
    else D.bm.bmAdd({ ...x.id, src: s.srcs[s.cur] }, D.t('Картинка', 'Image'));
    vwBm();
  }
  function vwBm() {
    const s = D.viewer.sess;
    if (!s?.chat || !s.bmBtn) return;
    const on = !!lbBmOf(s.feeds?.[s.cur])?.bm;
    const cnt = D.bm.bmList().filter(LB_BM_IMG).length;
    const k = `${on}|${cnt}`;
    if (s.bmBtn.dataset.eoK === k) return;
    s.bmBtn.dataset.eoK = k;
    s.bmBtn.setAttribute('aria-pressed', String(on));
    s.bmBtn.querySelector('.eo-mi-icon').innerHTML = D.bm.BM_SVG(on, 20);
    const n = s.bmBtn.querySelector('.eo-lb-bm-n');
    n.hidden = !cnt;
    n.textContent = String(cnt);
    s.bmSave.hidden = !cnt;
    s.bmSave.querySelector('.eo-lb-bmsave-t').textContent = cnt > 1 ? D.t(`Сохранить закладки · ${cnt}`, `Save bookmarks · ${cnt}`) : D.t('Сохранить закладку', 'Save bookmark');
  }

  function lightboxShare() {
    if (html.classList.contains('eo-viewing')) return;
    for (const dlg of D.viewer.lbDialogs()) {
      if (!D.viewer.isLightbox(dlg) || dlg.querySelector('[data-eo-lb-share]')) continue;
      const close = D.annot.q(dlg, ['Закрыть', 'Close']);
      const b = close.cloneNode(true);
      for (const a of ['id', 'data-testid', 'aria-describedby']) b.removeAttribute(a);
      b.setAttribute('data-eo-lb-share', '');
      b.setAttribute('aria-label', D.t('Поделиться картинкой', 'Share image'));
      b.title = D.t('Поделиться…', 'Share…');
      const icon = b.querySelector('[data-cds="Icon"], svg');
      const ic = document.createElement('span');
      ic.className = 'eo-mi-icon';
      ic.innerHTML = D.viewer.SHARE;
      if (icon) icon.replaceWith(ic); else b.append(ic);
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        D.viewer.shareImage(D.viewer.centerImg(dlg)?.src, b);
      });
      D.annot.outer(close, close.parentElement?.parentElement || dlg).before(b);
    }
  }

  /* в просмотрщике картинок ленты — ленточка левее «Поделиться». Нажатие — закладка раздела 62 на эту
     картинку в ленте (та же, что правой кнопкой: значок в колонке номеров, менеджер «Закладки»), ещё раз — снять.
     Циферка на ленточке — сколько картинок этого чата в закладках; есть хоть одна — «Сохранить закладки»: подсистема
     сохранения (адрес картинки — в закладке, поле src): одна — файлом, две и больше — одним ZIP. */
  const LB_BM_IMG = (b) => /^(IMG|VIDEO)/.test(b.sig || '');
  const lbSrc = (s) => (s || '').split(/[?#]/)[0];
  // Миниатюра в ленте, которую сейчас показывает просмотрщик: скрины человека — по «N из M» (lbThumbNow), картинки
  // Claude — по адресу (у ответа несколько карточек, а нажатая миниатюра — одна).
  function lbFeedImg(dlg) {
    const cur = lbCur(dlg) || D.viewer.centerImg(dlg);
    const src = lbSrc(cur?.currentSrc || cur?.src);
    const t = D.viewer.lbThumbNow(dlg);
    if (t?.closest('[data-cds="MessageAttachments"]') || !src) return { feed: t, cur };
    for (const im of document.querySelectorAll(`${D.sync.SYNC_SCROLLER} ${D.sync.SYNC_ROW} img`)) if (lbSrc(im.currentSrc || im.src) === src) return { feed: im, cur };
    return { feed: t, cur };
  }
  function lbBmOf(feed) {
    const row = feed?.closest(D.sync.SYNC_ROW);
    if (!row) return null;
    const c = { el: feed, row, blocks: D.bm.bmBlocks(row), s: row.closest(D.sync.SYNC_SCROLLER) };
    if (!c.blocks.includes(feed)) return null;
    const id = D.bm.bmIdOf(c);
    return { id, bm: D.bm.bmList().find((b) => b.rid === id.rid && b.sig === id.sig && b.n === id.n) };
  }
  function lbBmToggle(dlg) {
    const { feed, cur } = lbFeedImg(dlg);
    const x = lbBmOf(feed);
    if (!x) return D.ui.toast(D.t('Эту картинку не найти в ленте — закладку не поставить', 'Can’t find this image in the chat — can’t bookmark it'), 2600);
    if (x.bm) { D.bm.bmDel(x.bm.id); D.ui.toast(D.t('Закладка снята', 'Bookmark removed'), 1400); }
    else D.bm.bmAdd({ ...x.id, src: cur?.currentSrc || cur?.src || feed.currentSrc || feed.src }, D.t('Картинка', 'Image'));
    lightboxBm();
  }
  // Адрес картинки закладки: записан при постановке; закладки из ленты (правая кнопка) — с картинки, если она в ленте.
  const lbBmSrc = (b) => b.src || (() => { const el = D.bm.bmFind(b)?.el; return el?.matches('img') ? el.currentSrc || el.src : ''; })();
  // «Сохранить закладки» — подсистемой сохранения (раздел 63): 2+ — один ZIP, одна — файлом; в журнале скачанного.
  async function lbBmSave(btn) {
    if (btn.getAttribute('aria-busy') === 'true' || D.select.sel.busy) return;
    const list = D.bm.bmList().filter(LB_BM_IMG);
    const gname = D.t(`Закладки ${D.select.selStamp()}`, `Bookmarks ${D.select.selStamp()}`);
    const items = list.map((b) => ({ href: lbBmSrc(b), name: b.name || D.t('Картинка', 'Image'), group: 'bm', gname })).filter((it) => it.href);
    if (!items.length) return D.ui.toast(D.t('Картинок закладок нет в ленте — прокрутите к ним и сохраните снова', 'Bookmarked images aren’t loaded — scroll to them and save again'), 3200);
    btn.setAttribute('aria-busy', 'true');
    try { await (items.length > 1 ? D.select.selZip(items) : D.select.selOne(items)); } finally { btn.removeAttribute('aria-busy'); }
    const miss = list.length - items.length;
    if (miss) D.ui.toast(D.t(`Не в ленте: ${miss} из ${list.length} — прокрутите к ним и сохраните снова`, `Not loaded: ${miss} of ${list.length} — scroll to them and save again`), 4000);
  }
  function lightboxBm() {
    vwBm(); // закладка в просмотре чата
    if (html.classList.contains('eo-viewing')) return;
    for (const dlg of D.viewer.lbDialogs()) {
      if (!D.viewer.isLightbox(dlg)) continue;
      let b = dlg.querySelector('[data-eo-lb-bm]'), sv = dlg.querySelector('[data-eo-lb-bmsave]');
      if (!b) {
        const close = D.annot.q(dlg, ['Закрыть', 'Close']);
        if (!close) continue;
        const mk = (attr, label, tip) => {
          const x = close.cloneNode(true);
          for (const a of ['id', 'data-testid', 'aria-describedby']) x.removeAttribute(a);
          x.setAttribute(attr, '');
          x.setAttribute('aria-label', label);
          x.title = tip;
          const icon = x.querySelector('[data-cds="Icon"], svg');
          const ic = document.createElement('span');
          ic.className = 'eo-mi-icon';
          if (icon) icon.replaceWith(ic); else x.append(ic);
          for (const t of ['pointerdown', 'mousedown']) x.addEventListener(t, (e) => e.stopPropagation());
          return x;
        };
        b = mk('data-eo-lb-bm', D.t('Закладка на картинку', 'Bookmark image'), D.t('Закладка на картинку — ещё раз, чтобы снять', 'Bookmarked — click again to remove'));
        const n = document.createElement('span'); n.className = 'eo-lb-bm-n'; n.hidden = true; b.append(n);
        b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); lbBmToggle(dlg); });
        sv = mk('data-eo-lb-bmsave', D.t('Сохранить закладки', 'Save bookmarks'), D.t('Сохранить картинки с закладками в «Загрузки»', 'Save bookmarked images to Downloads'));
        sv.querySelector('.eo-mi-icon').append(D.hv.hvIcon('download', 18));
        const t = document.createElement('span'); t.className = 'eo-lb-bmsave-t'; t.textContent = D.t('Сохранить закладки', 'Save bookmarks'); sv.append(t);
        sv.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); lbBmSave(sv); });
        const anchor = dlg.querySelector('[data-eo-lb-share]') || close;
        D.annot.outer(anchor, anchor.parentElement?.parentElement || dlg).before(sv, b);
      }
      // Вид — на каждом проходе: перелистнули, сняли закладку в ленте или в другой вкладке.
      const on = !!lbBmOf(lbFeedImg(dlg).feed)?.bm;
      const cnt = D.bm.bmList().filter(LB_BM_IMG).length;
      const k = `${on}|${cnt}`;
      if (b.dataset.eoK === k) continue;
      b.dataset.eoK = k;
      b.setAttribute('aria-pressed', String(on));
      b.querySelector('.eo-mi-icon').innerHTML = D.bm.BM_SVG(on, 20);
      const n = b.querySelector('.eo-lb-bm-n');
      n.hidden = !cnt;
      n.textContent = String(cnt);
      sv.hidden = !cnt;
      sv.querySelector('.eo-lb-bmsave-t').textContent = cnt > 1 ? D.t(`Сохранить закладки · ${cnt}`, `Save bookmarks · ${cnt}`) : D.t('Сохранить закладку', 'Save bookmark');
    }
  }

  /* − 100% + и в родном просмотрщике
     картинок чата — те же кнопки и место, что в просмотре поля (раздел «Масштаб» выше). Холста здесь нет — хватает
     CSS scale и translate у самой картинки. ⌘+ ⌘− ⌘0 (и + − 0), щипок — вокруг пальцев, приближено — жест двигает
     картинку. Перелистнул, сменил режим или закрыл — снова 100 %. */
  let lbz = null; // { dlg, box, out, label, inn, img, idx, dw, z, px, py, w, h, cx, cy }
  // Текущая картинка — ближайшая к середине самого окна (в режиме «слева» середина экрана — уже соседний слайд).
  const lbCur = (dlg) => {
    const d = dlg.getBoundingClientRect(), cx = d.left + d.width / 2;
    return [...dlg.querySelectorAll('img[data-eo-lb-img]')].map((im) => [im, im.getBoundingClientRect()])
      .filter(([, r]) => r.width > 40 && r.left + r.width / 2 > d.left && r.left + r.width / 2 < d.right)
      .sort((a, z) => Math.abs(a[1].left + a[1].width / 2 - cx) - Math.abs(z[1].left + z[1].width / 2 - cx))[0]?.[0] || null;
  };
  function lbzApply(s) {
    const on = s.z !== 1 || s.px || s.py;
    if (s.img) {
      if (on) {
        s.img.style.setProperty('scale', String(s.z), 'important');
        s.img.style.setProperty('translate', `${s.px}px ${s.py}px`, 'important');
      } else {
        s.img.style.removeProperty('scale');
        s.img.style.removeProperty('translate');
      }
    }
    lbzUi(s);
    s.box.toggleAttribute('data-zoomed', s.z !== 1);
    D.viewer.numLb(s);
    D.viewer.zoomToneSoon();
  }
  /* Подпись — настоящий масштаб: масштабируемая картинка — от её места при «целиком» (s.w), иначе текущая
     картинка как есть (на «целиком» её рамка и есть место без масштаба). */
  function lbzUi(s) {
    const own = !!s.img?.isConnected && s.w > 0;
    const im = own ? s.img : lbCur(s.dlg);
    D.viewer.zoomUi(s, s.z, own ? s.w : im?.getBoundingClientRect().width || 0, im?.naturalWidth || 0, lbSlideW(s, im));
  }
  function lbzReset(s) {
    D.viewer.zoomStop(s);
    D.viewer.panStop(s);
    s.z = 1; s.px = s.py = 0;
    lbzApply(s);
    s.img = null;
  }
  // Ширина слайда — область «по ширине» (CSS 33: ширина окна − 32 px).
  const lbSlideW = (s, im) => im?.closest('[data-eo-lb-slide]')?.getBoundingClientRect().width || s.dlg.getBoundingClientRect().width - 32;
  function lbzLim(s) {
    const d = s.dlg.getBoundingClientRect();
    const top = s.dlg.hasAttribute('data-eo-lb-tight') ? 198 : 110; // узко панель рисования во втором ряду (+88, как в CSS 33)
    return { mx: Math.max(0, (s.w * s.z - d.width + 32) / 2), my: Math.max(0, (s.h * s.z - d.height + top) / 2) };
  }
  function lbzClamp(s) {
    const { mx, my } = lbzLim(s);
    s.px = Math.max(-mx, Math.min(mx, s.px));
    s.py = Math.max(-my, Math.min(my, s.py));
  }
  // Картинка, которую масштабируем (текущая), и её место при 100 %; нет — false.
  function lbzImg(s) {
    if (s.img?.isConnected) return true;
    s.img = lbCur(s.dlg);
    if (!s.img) return false;
    s.z = 1; s.px = s.py = 0;
    const r = s.img.getBoundingClientRect();
    Object.assign(s, { w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 });
    return true;
  }
  function lbzTo(z, ax, ay, tween) {
    const s = lbz;
    if (!s?.dlg.isConnected) return false;
    if (!tween) D.viewer.zoomStop(s);
    if (!lbzImg(s)) return false;
    z = Math.max(D.viewer.zMinOf(s.w, s.img.naturalWidth), Math.min(D.viewer.zMaxOf(s.w, s.img.naturalWidth, lbSlideW(s, s.img)), z));
    if (ax == null) { ax = s.cx + s.px; ay = s.cy + s.py; }
    const k = z / s.z;
    s.px = ax - s.cx - (ax - s.cx - s.px) * k;
    s.py = ay - s.cy - (ay - s.cy - s.py) * k;
    s.z = z;
    if (z === 1) s.px = s.py = 0;
    lbzClamp(s);
    lbzApply(s);
  }
  // Шаг «+» / «−»: область — слайд (CSS 33: ширина окна − 32 px, картинка не выше 100vh − 116 px; узко, панель
  // рисования во втором ряду (data-eo-lb-tight) — 100vh − 204 px).
  function lbzBy(dir) {
    const s = lbz;
    if (!s?.dlg.isConnected || !lbzImg(s) || !s.w || !s.h) return;
    const slide = lbSlideW(s, s.img);
    const nat = s.img.naturalWidth, zmax = D.viewer.zMaxOf(s.w, nat, slide), zmin = D.viewer.zMinOf(s.w, nat);
    const to = Math.max(zmin, Math.min(zmax, D.viewer.zoomStep(s.tw ? s.tw.to : s.z, dir, slide / s.w, nat ? nat / s.w : 0, zmax, zmin)));
    D.viewer.zoomTween(s, to, (z) => lbz === s && s.dlg.isConnected && lbzTo(z, null, null, true) !== false);
  }
  function lbzPan(dx, dy) {
    const s = lbz;
    if (!s?.img) return false;
    D.viewer.zoomStop(s);
    s.px -= dx;
    s.py -= dy;
    lbzClamp(s);
    lbzApply(s);
  }
  // Тень вида — только у текущей картинки чата: соседние слайды рядом, их тень легла бы в кадр.
  function lbShadowCur(s) {
    if (!s?.dlg?.isConnected) return;
    const c = lbCur(s.dlg);
    for (const im of s.dlg.querySelectorAll('img[data-eo-lb-cur]')) if (im !== c) im.removeAttribute('data-eo-lb-cur');
    c?.setAttribute('data-eo-lb-cur', '');
  }
  function lightboxZoom() {
    const dlg = html.classList.contains('eo-viewing') ? null : D.viewer.lbDialogs().find(D.viewer.isLightbox);
    if (!dlg) {
      if (lbz) { if (lbz.img?.isConnected) lbzReset(lbz); lbz = null; }
      return;
    }
    if (lbz?.dlg !== dlg) {
      const zm = D.viewer.zoomBar(lbzBy, () => lbzTo(1)); // те же − 100% + и значок настроек, что в просмотре поля
      zm.box.classList.add('eo-lb-zoom');
      lbz = { dlg, ...zm, img: null, idx: null, dw: 0, z: 1, px: 0, py: 0,
        nums: D.viewer.numLbPick && performance.now() - D.viewer.numLbPick.at < 3000 ? D.viewer.numLbPick.nums : null };
      lbz.set = D.viewer.lookBlock(lbz);
      lbz.set.classList.add('eo-lb-set');
      // Нажатия в панели вида не доходят до окна claude.ai (щелчок по его фону закрывает просмотр).
      for (const ev of ['pointerdown', 'mousedown', 'click']) lbz.set.addEventListener(ev, (e) => e.stopPropagation());
      lbzApply(lbz);
    }
    if (lbz.box.parentElement !== dlg) dlg.append(lbz.box);
    if (lbz.set.parentElement !== dlg) dlg.append(lbz.set);
    const idx = D.viewer.lbIndex(dlg), dw = Math.round(dlg.getBoundingClientRect().width);
    // узко — панель рисования во втором ряду (CSS 33, .eo-lb-tools). С 0.8.79 масштаб внизу: сверху место
    // занимают только кнопки справа (⛶, «Поделиться», ✕) — меряем их ряд.
    const dr = dlg.getBoundingClientRect().right;
    const rw = Math.max(0, ...[...dlg.querySelectorAll('[data-eo-lb-bar] button')].map((b) => b.getBoundingClientRect()).filter((r) => r.width && r.top < 80).map((r) => dr - r.left)) || 130;
    dlg.toggleAttribute('data-eo-lb-tight', dw < 439 + 2 * (rw + 16));
    if (idx !== lbz.idx || dw !== lbz.dw || D.viewer.lbZoomed(dlg)) {
      lbz.idx = idx; lbz.dw = dw;
      if (lbz.z !== 1 || lbz.img) lbzReset(lbz);
      const s = lbz;
      setTimeout(() => { D.viewer.numLb(s); lbShadowCur(s); if (lbz === s && !s.img) lbzUi(s); }, 260); // после перелёта слайда
      setTimeout(() => { if (lbz === s && !s.img) lbzUi(s); }, 700); // и после открытия (перелёт из миниатюры, догрузка)
    }
    if (!lbz.img && !lbz.tw) lbzUi(lbz); // не приближено — подпись по текущей картинке (догрузилась, сменилась)
    D.viewer.numLb(lbz);
    D.viewer.zoomToneSoon();
  }
  addEventListener('keydown', (e) => {
    if (!e.isTrusted || e.altKey || e.isComposing || e.defaultPrevented || D.viewer.sess || !lbz?.dlg.isConnected) return;
    const mod = e.metaKey || e.ctrlKey;
    if (!mod && e.target?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return;
    const k = e.key;
    // Приближено — стрелки двигают картинку (arrowPan); у края ← → — родное листание claude.ai.
    if (D.viewer.PAN_KEY[k]) {
      if (mod || document.querySelector(SEL.vwOpenMenu)) return;
      if (D.viewer.arrowPan(e, lbz, lbzLim, lbzPan)) { e.preventDefault(); e.stopImmediatePropagation(); }
      return;
    }
    const act = k === '+' || k === '=' ? () => lbzBy(1) : k === '-' || k === '_' ? () => lbzBy(-1) : k === '0' ? () => lbzTo(1) : null;
    if (!act) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    act();
  }, { capture: true, signal });
  signal.addEventListener('abort', () => { if (lbz) { lbzReset(lbz); lbz.box.remove(); lbz.set?.remove(); lbz = null; } });
  // Ход «+» / «−» идёт, пока ничего другого не делают: Esc, ✕, щелчок, листание, смена режима — сразу стоп
  // (клавиши масштаба и сами кнопки «− 100% +» — нет: они ведут ход к новой цели; модификаторы тоже нет — ⌘ перед
  // «=» иначе обрывал ход, и следующий ⌘= считался от промежуточного масштаба, а не от цели).
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, (e) => {
    if (!D.viewer.sess?.tw && !lbz?.tw) return;
    if (ev === 'keydown' ? /^([-+=_0]|Meta|Control|Shift|Alt)$/.test(e.key) : e.target.closest?.('.eo-vw-zbtn')) return;
    D.viewer.zoomStop(D.viewer.sess);
    D.viewer.zoomStop(lbz);
  }, { capture: true, signal });

  /* Кнопка «слева / на весь экран» и в просмотрщике картинок чата. Режим общий с просмотром поля (darhanio.viewMode). «Слева» — окно, его подложки-ловушки (метка
     data-eo-lb-catch), слайды и шаг ленты — только левее правой панели (CSS 33, --eo-lb-w); поле ввода рядом. */
  /* Режим «слева»: картинка из чата открывалась по центру всего окна и потом уезжала влево —
     claude.ai считает анимацию открытия до нашего режима. Новое окно просмотра ловим сразу (MutationObserver, до
     отрисовки): метки и режим ставим тут же, а окно до конца родной анимации прячем и показываем уже на месте. */
  /* 0.6.91: прятать окно на
     время родной анимации мало — родной перелёт claude.ai (view transition) рисуется поверх страницы и прятки не
     видит: картинка летела к центру всего окна, а затемнение и прыжок влево были в конце. Теперь родной перелёт
     выключен (CSS eo-lb-novt), лента встаёт на место без своей анимации (eo-lb-snap), а свой перелёт — из миниатюры
     прямо на место «слева», и затемнение с кнопками проявляются той же анимацией. */
  let lbFrom = null; // { r, at } — миниатюра, по которой только что нажали в ленте
  addEventListener('pointerdown', (e) => {
    if (!e.isTrusted || e.button !== 0) return;
    const t = e.target instanceof Element ? e.target : null;
    const im = t && (t.closest('img') || t.closest('button, [role="button"], a')?.querySelector('img'));
    const r = im && !im.closest('[role="dialog"]') ? im.getBoundingClientRect() : null;
    if (r) D.viewer.numPick(im);
    lbFrom = r && r.width > 8 && r.height > 8 ? { r: D.viewer.rectOf(im), at: performance.now() } : null;
    if (r) D.viewer.lbThumb = im;
  }, { capture: true, signal });
  const LB_OPEN = { duration: 240, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)' };
  // появление — 120 мс (перелёт, затемнение, кнопки); закрытие — LB_OPEN.
  const LB_IN = { ...LB_OPEN, duration: 120 };
  function lightboxEnter() {
    for (const d of document.querySelectorAll('[role="dialog"]:not([data-image-annotator-popup]):not([data-eo-lb-seen])')) {
      if (!D.viewer.isLightbox(d)) continue;
      d.setAttribute('data-eo-lb-seen', '');
      if (html.classList.contains('eo-viewing')) continue;
      if (D.viewer.lbHandoff(d)) continue; // картинки чата — в общем просмотре
      // И на весь экран: слайд во всю ширину (lightboxWide) ставим сразу и без анимации ленты — иначе родной перелёт
      // сначала целился правее и съезжал влево (проверка 0.6.91 в Playwright).
      const left = D.viewer.wantLeft() && !!D.viewer.rightPanelWidth();
      html.classList.add('eo-lb-snap');
      if (left) html.classList.add('eo-lb-novt');
      D.viewer.lightboxMarks();
      lightboxMode();
      if (left) lightboxOpenAnim(d);
      requestAnimationFrame(() => requestAnimationFrame(() => html.classList.remove('eo-lb-snap')));
    }
  }
  /* claude.ai теперь
     открывает картинку своим перелётом — копия картинки в body (div.rr-block, 350 мс), а настоящую в окне прячет
     (visibility: hidden) до конца перелёта. В режиме «слева» его копия стояла на месте миниатюры, наш перелёт шёл у
     спрятанной картинки — и в конце она появлялась крупной разом. На время открытия его копию прячем, а настоящую
     картинку показываем (CSS 33, html.eo-lb-open) — виден наш перелёт той же кривой и длительности, что затемнение. */
  function lbHideFly() {
    html.classList.add('eo-lb-open');
    const mark = () => { for (const c of document.querySelectorAll('body > .rr-block:not([data-eo-lb-fly])')) c.setAttribute('data-eo-lb-fly', ''); };
    mark();
    const mo = new MutationObserver(mark);
    mo.observe(document.body, { childList: true });
    const t0 = performance.now();
    const end = () => {
      // Копия claude.ai ещё летит — ждём её конца (до 1 с): без неё он снимает и «спрятать» с настоящей картинки.
      if (document.querySelector('body > .rr-block[data-eo-lb-fly]') && performance.now() - t0 < 1000) return setTimeout(end, 50);
      mo.disconnect();
      html.classList.remove('eo-lb-open');
    };
    setTimeout(end, LB_IN.duration + 60);
  }
  signal.addEventListener('abort', () => html.classList.remove('eo-lb-open'));
  /* в открытом просмотрщике
     картинок чата claude.ai вставку ⌘V не берёт — фокус в его окне, а не в поле, и вставка пропадает (в просмотре поля
     её берёт сам claude.ai). Картинки из буфера кладём в поле сами, как выбранные (attachFile). Вставку в поле ввода
     или другое поле (фокус там, claude.ai её уже взял) не трогаем. */
  addEventListener('paste', (e) => {
    if (e.defaultPrevented || e.target?.closest?.('input, textarea, [contenteditable="true"], [contenteditable=""]')) return;
    if (!D.viewer.sess?.chat && ![...document.querySelectorAll('[role="dialog"]')].some(D.viewer.isLightbox)) return; // и в просмотре чата
    const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    e.preventDefault();
    for (const f of files) if (!D.viewer.attachFile(f)) return D.ui.toast(D.t('Скрин не вставился. Повторите вставку в поле ввода', 'Couldn’t attach the screenshot. Paste it in the message box'), 3500);
  }, { signal });
  function lightboxOpenAnim(d) {
    const from = lbFrom && performance.now() - lbFrom.at < 1500 ? lbFrom.r : null;
    lbFrom = null;
    setTimeout(() => html.classList.remove('eo-lb-novt'), LB_IN.duration + 60);
    const back = d.closest('[data-eo-lb-back]') || d.querySelector('[data-eo-lb-back]') || d;
    const R = innerWidth - (D.viewer.rightPanelWidth() || 0);
    const pick = [...d.querySelectorAll('img[data-eo-lb-img]')].map((i) => [i, i.getBoundingClientRect()])
      .filter(([, r]) => r.width > 8 && r.height > 8 && r.right > 0 && r.left < R)
      .sort((a, z) => Math.abs(a[1].left + a[1].width / 2 - R / 2) - Math.abs(z[1].left + z[1].width / 2 - R / 2))[0];
    // Картинка ещё не загрузилась или нажали не мышью — просто проявляем окно.
    if (!pick || !from) return d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: LB_IN.duration, easing: 'ease-out' });
    lbHideFly();
    // Двигаем обёртку картинки того же размера (у claude.ai она обрезает края — картинка внутри неё обрезалась бы).
    let mover = pick[0];
    const z = pick[1];
    for (let p = mover.parentElement; p && p !== d && !p.hasAttribute('data-eo-lb-slide'); p = p.parentElement) {
      const r = p.getBoundingClientRect();
      if (Math.abs(r.width - z.width) > 2 || Math.abs(r.height - z.height) > 2) break;
      mover = p;
    }
    mover.animate([
      { transformOrigin: '0 0', transform: `translate(${from.left - z.left}px, ${from.top - z.top}px) scale(${from.width / z.width}, ${from.height / z.height})` },
      { transformOrigin: '0 0', transform: 'none' },
    ], LB_IN);
    // Всё остальное в окне (кнопки, «1 из 3», панель рисования) проявляется, фон темнеет — той же анимацией.
    const stop = back.contains(d) ? back : d;
    const chain = new Set();
    for (let n = mover; n; n = n.parentElement) { chain.add(n); if (n === stop) break; }
    for (const n of chain) {
      if (n === mover) continue;
      for (const c of n.children) if (!chain.has(c)) c.animate([{ opacity: 0 }, { opacity: 1 }], LB_IN);
    }
    if (back.contains(mover) && back.hasAttribute('data-eo-lb-back')) {
      back.animate([{ '--eo-lb-dim': '0' }, { '--eo-lb-dim': String(D.themes.viewerLook().dim / 100) }], LB_IN); // фон с !important (CSS 33) — через переменную; сила — из вида просмотра
    } else if (back.contains(mover)) {
      const bg = getComputedStyle(back).backgroundColor;
      back.animate([{ backgroundColor: 'rgba(0, 0, 0, 0)' }, { backgroundColor: bg }], LB_IN);
    } else back.animate([{ opacity: 0 }, { opacity: 1 }], LB_IN);
  }

  let lbCatch = false; // стоят ли метки data-eo-lb-catch (снять, когда окно уйдёт)
  function lightboxMode() {
    const dlg = html.classList.contains('eo-viewing') ? null : D.viewer.lbDialogs().find(D.viewer.isLightbox);
    const w = dlg ? D.viewer.rightPanelWidth() : 0;
    const left = !!dlg && w > 0 && D.viewer.wantLeft();
    if (left) html.style.setProperty('--eo-vw-right', `${w}px`);
    if (html.classList.contains('eo-lb-left') !== left) html.classList.toggle('eo-lb-left', left);
    if (!dlg) {
      // Метки подложек снимаем один раз, когда окно ушло (lbCatch): поиск по всему документу на каждом кадре при
      // закрытом просмотре был одним из шести поисков (WF2, Г4а, п. 2).
      if (lbCatch) { lbCatch = false; for (const e of document.querySelectorAll('[data-eo-lb-catch]')) e.removeAttribute('data-eo-lb-catch'); }
      return;
    }
    if (left) {
      for (const e of document.querySelectorAll('[data-base-ui-inert]:not([data-eo-lb-catch])')) {
        if (e.contains(dlg) || dlg.contains(e) || e.closest('.eo-vw-dim')) continue;
        if (getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().width >= innerWidth * 0.9) { e.setAttribute('data-eo-lb-catch', ''); lbCatch = true; }
      }
    }
    let b = dlg.querySelector('[data-eo-lb-mode]');
    if (!b) {
      const close = D.annot.q(dlg, ['Закрыть', 'Close']);
      if (!close) return;
      b = close.cloneNode(true);
      for (const a of ['id', 'data-testid', 'aria-describedby']) b.removeAttribute(a);
      b.setAttribute('data-eo-lb-mode', '');
      const icon = b.querySelector('[data-cds="Icon"], svg');
      const ic = document.createElement('span');
      ic.className = 'eo-mi-icon';
      if (icon) icon.replaceWith(ic); else b.append(ic);
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        /* Смена режима меняет ширину слайда и шаг ленты, а у ленты claude.ai своя анимация сдвига — картинка
           «пролистывалась» вбок. Ленту ставим на место сразу (eo-lb-snap), а текущая
           картинка плавно растягивается/сжимается со старого места на новое (FLIP), как в просмотре поля. */
        const d = b.closest('[role="dialog"]') || dlg;
        const mid = innerWidth / 2;
        const img = [...d.querySelectorAll('img[data-eo-lb-img]')].map((i) => [i, i.getBoundingClientRect()])
          .filter(([, r]) => r.width && r.right > 0 && r.left < innerWidth)
          .sort((x, y) => Math.abs(x[1].left + x[1].width / 2 - mid) - Math.abs(y[1].left + y[1].width / 2 - mid))[0];
        html.classList.add('eo-lb-snap');
        D.store.lookSet(D.viewer.MODE_KEY, D.viewer.wantLeft() ? 'full' : 'left');
        lightboxMode();
        if (img) {
          const [el, a] = img;
          const z = el.getBoundingClientRect();
          if (z.width && z.height) {
            el.animate([
              { transformOrigin: '0 0', transform: `translate(${a.left - z.left}px, ${a.top - z.top}px) scale(${a.width / z.width}, ${a.height / z.height})` },
              { transformOrigin: '0 0', transform: 'none' },
            ], { duration: 220, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)' });
          }
        }
        requestAnimationFrame(() => requestAnimationFrame(() => html.classList.remove('eo-lb-snap')));
      });
      D.annot.outer(close, close.parentElement?.parentElement || dlg).before(b);
    }
    b.hidden = !w;
    const want = left ? 'full' : 'left';
    if (b.dataset.eoIcon !== want) {
      b.dataset.eoIcon = want;
      b.querySelector('.eo-mi-icon').innerHTML = left ? D.viewer.ICON_FULL : D.viewer.ICON_LEFT;
      b.title = left ? D.t('На весь экран', 'Full screen') : D.t('Сдвинуть влево', 'Dock left');
      b.setAttribute('aria-label', b.title);
    }
  }
  // Родное окно держит фокус в себе: ушёл фокус в поле ввода — возвращает его на свою кнопку, печатать нельзя. В режиме
  // «слева» его focusout о переходе в правую панель до окна не доводим (наш слушатель на window, фаза перехвата).
  for (const ev of ['focusout', 'focusin']) {
    addEventListener(ev, (e) => {
      if (!html.classList.contains('eo-lb-left')) return;
      const to = ev === 'focusout' ? e.relatedTarget : e.target;
      if (to?.closest?.(SEL.panel) || to?.closest?.(SEL.prompt)) e.stopImmediatePropagation();
    }, { capture: true, signal });
  }
  signal.addEventListener('abort', () => {
    html.classList.remove('eo-lb-left');
    document.querySelectorAll('[data-eo-lb-mode]').forEach((b) => b.remove());
    document.querySelectorAll('[data-eo-lb-catch]').forEach((e) => e.removeAttribute('data-eo-lb-catch'));
  });
  Object.defineProperties(D.viewer, Object.getOwnPropertyDescriptors({
    lightboxShare, lightboxBm, get lbz() { return lbz; }, lightboxZoom, lightboxEnter, lightboxMode, vwChatSource,
    vwBmButtons, vwBm, lbSrc, lbCur, lbzTo, lbzPan, get lbFrom() { return lbFrom; }, set lbFrom(v$) { lbFrom = v$; },
    LB_OPEN, LB_IN,
  }));
})();
