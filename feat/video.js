// feat/video.js — видео: свой плеер.
// Пила (tools/pila) из content.js: «45. Видео в ленте и в поле ввода — свой…».
//
// Разделы: 45. Видео в ленте и в поле ввода — свой плеер вместо скачивания.
// Стили: css/44-viewer.css.
// Опоры: D.T, D.motion, D.signal, D.t,
//   feat/viewer.js (D.viewer.rightPanelWidth, D.viewer.wantLeft, D.viewer.ICON_FULL +3),
//   feat/viewer-8.js (D.viewer.numPlace, D.viewer.numBadge),
//   kit/overlay.js (D.overlay.closeOtherViewers, D.overlay.add), feat/video-feed.js (D.vfeed.vfCardAt),
//   core/store-2.js (D.store.lookSet).
// Зовут: feat/attach-menu.js ×6, feat/viewer-8.js ×4, feat/files.js ×4, feat/video-feed.js ×3, feat/select.js ×3,
//   feat/annot-panel.js ×1, kit/overlay.js ×1, feat/fullview.js ×1, feat/dock-tablet.js ×1, feat/ochered.js ×1.
// Отдаёт D.video: VID_NAME, VID_FILE, mediaSrc, videoSrcOf, vid, numVid, vidClose, vidOpen.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - щелчок по видео открывает свой плеер, а не скачивание: видео идёт тем же путём, что картинка.
//   - скачать — правой кнопкой по ролику (раздел 58б), с именем файла: у blob из поля иначе будет UUID.
//   - номер ролика — в том же углу, что у плитки и картинки; размер, яркость и «Скрыть» — общие с
//     просмотром.
// Камни:
//   - плеер закрывает другие просмотрщики (D.overlay.closeOtherViewers('video')): вдвоём поверх ленты или
//     поля они не живут.
//   - нижний угол номера — выше полосы кнопок плеера (≈ 48 px).
// Проверка: tools/test/zones/prosmotr/, tools/test/zones/fajly/pole-video.js; подробно — docs/resheniya/prosmotr.md.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;

  /* ───────────── 45. Видео в ленте и в поле ввода — свой плеер вместо скачивания ─────────────
     Клик по ролику ленты (<video> без своих кнопок, картинка-превью или ссылка
     с именем .mp4/.mov/.m4v/.webm и адресом файла claude.ai) и плитку ролика в поле ввода (родной клик открывает blob
     вкладкой, а .mov Chrome там скачивает) глушим на захвате — мышь и Enter/пробел — и показываем <video controls> поверх:
     затемнение как у просмотра картинок, «слева» от правой панели или на всё окно (режим общий, darhanio.viewMode),
     ✕, Esc и клик по фону — закрыть; скачать — правой кнопкой по ролику (раздел 58б). Не открылось —
     надпись и ссылка «Скачать». Адрес файла — /api/…/files/<id>/contents;
     у превью /preview или /thumbnail меняем на /contents. */
  const VID_NAME = /\.(mp4|mov|m4v|webm)\b/i;
  const VID_FILE = /^((?:https:\/\/claude\.ai)?\/api\/organizations\/[\w-]+\/files\/[\w-]+\/)(?:contents|preview|thumbnail)(?=[?#]|$)/;
  // Адрес попадает и в ссылку «Скачать» при ошибке плеера. Из превью в файл меняем только последний сегмент.
  function mediaSrc(s, image = false) {
    if (typeof s !== 'string' || !s.trim()) return '';
    if (image ? /^data:image\//i.test(s) : /^data:video\//i.test(s)) return s;
    let u;
    try { u = new URL(s.replace(VID_FILE, '$1contents'), location.href); } catch { return ''; }
    if (u.username || u.password) return '';
    return /^https?:$/.test(u.protocol) || (u.protocol === 'blob:' && u.origin === location.origin) ? u.href : '';
  }
  // Ролик под щелчком: { src, name } или null. name — имя файла для «Скачать» (у blob из поля иначе будет UUID).
  function videoSrcOf(t) {
    if (!(t instanceof Element) || !t.closest('.epitaxy-chat-panel, [data-perf-region="transcript"]')) return null;
    if (t.closest('[role="dialog"], .eo-vid, .eo-dl, [data-cds-attachment-remove]')) return null;
    if (D.vfeed?.vfCardAt(t)) return null; // плашка ролика ленты — плеер на месте (feat/video-feed.js, раздел 45б)
    const v0 = t.closest('video');
    if (v0?.controls) return null; // у ролика свои кнопки — пусть играет на месте
    const box = t.closest('button, [role="button"], a');
    const name = [box?.getAttribute('download'), box?.getAttribute('title')].find((n) => n && VID_NAME.test(n)) || 'video';
    const v = v0 || box?.querySelector('video');
    const vs = v && (v.getAttribute('src') || v.querySelector('source[src]')?.getAttribute('src'));
    if (vs) { const src = mediaSrc(vs); return src ? { src, name } : null; }
    const im = t.closest('img') || box?.querySelector('img');
    if (!box && !im) return null;
    const names = [box?.getAttribute('title'), box?.getAttribute('aria-label'), box?.getAttribute('download'),
      im?.getAttribute('alt'), im?.getAttribute('data-image-file-name'), im?.getAttribute('title'), box?.textContent?.slice(0, 300)];
    const href = box?.matches('a[href]') ? box.getAttribute('href') : '';
    if (!names.some((n) => n && VID_NAME.test(n)) && !VID_NAME.test(href)) return null;
    const url = [href, im?.getAttribute('data-image-original-src'), im?.getAttribute('src')].find((u) => u && (VID_FILE.test(u) || VID_NAME.test(u)));
    const src = mediaSrc(url);
    return src ? { src, name } : null;
  }
  let vid = null; // { box, video, off, num, n }
  // Кругляш с номером ролика («так же заметно, как в полоске») — в углу кадра, как в просмотре картинок;
  // угол (тот же, что у плитки), размер и яркость просмотра, «Скрыть в просмотрщике» — общие с ним (numCfg.view,
  // sizeView, opView), правая кнопка — меню номера.
  function numVid() {
    if (!vid?.num) return;
    if (vid.video.readyState < 1) { vid.num.hidden = true; return; } // до метаданных у <video> чужой размер 300×150
    const d = vid.box.getBoundingClientRect();
    // Нижний угол — выше полосы кнопок плеера (≈ 48 px), угол тот же, что у плитки.
    D.viewer.numPlace(vid.num, vid.n, vid.video.getBoundingClientRect(), { left: d.left + 16, right: d.right - 16, top: d.top + 58, bottom: d.bottom - 60 }, 58);
  }
  function vidPlace() {
    if (!vid) return;
    const w = D.viewer.rightPanelWidth();
    const left = w > 0 && D.viewer.wantLeft();
    vid.box.style.right = left ? `${w}px` : '0px';
    const b = vid.box.querySelector('.eo-vw-mode');
    b.hidden = !w;
    b.innerHTML = left ? D.viewer.ICON_FULL : D.viewer.ICON_LEFT;
    b.dataset.eoTip = left ? D.t('На весь экран', 'Full screen') : D.t('Сдвинуть влево', 'Dock left');
    b.setAttribute('aria-label', b.title);
    numVid();
  }
  function vidClose() {
    if (!vid) return;
    const { box, video, off } = vid;
    vid = null;
    off.abort();
    try { video.pause(); video.removeAttribute('src'); video.load(); } catch {}
    box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D.motion().duration, easing: 'ease-in' }).finished.finally(() => box.remove());
  }
  function vidOpen({ src, name, n, from }) {
    src = mediaSrc(src);
    if (!src) return;
    vidClose();
    D.overlay.closeOtherViewers('video'); // плеер поверх просмотрщика ленты или поля — не вдвоём
    const box = document.createElement('div');
    box.className = 'eo-vid';
    box.innerHTML = `<video controls autoplay playsinline preload="auto"></video><div class="eo-vid-msg">${D.t('Загружаю видео…', 'Loading video…')}</div>` +
      `<button type="button" class="eo-vw-close eo-vw-mode" hidden></button>` +
      `<button type="button" class="eo-vw-close eo-vid-x" aria-label="${D.T.close}" data-eo-tip="${D.t('Закрыть (Esc)', 'Close (Esc)')}">${D.viewer.CROSS}</button>`;
    const video = box.querySelector('video');
    const msg = box.querySelector('.eo-vid-msg');
    const off = new AbortController();
    const o = { signal: off.signal };
    const num = D.viewer.numBadge();
    box.append(num);
    vid = { box, video, off, num, n, src, name, from }; // from — плитка ленты: «Скачать все» её сообщения
    video.addEventListener('loadeddata', () => { msg.hidden = true; }, o);
    video.addEventListener('loadedmetadata', numVid, o);
    video.addEventListener('resize', numVid, o);
    video.addEventListener('error', () => {
      msg.hidden = false;
      msg.innerHTML = D.t('Видео не открылось. <a download>Скачать</a>', 'Video didn’t open. <a download>Download</a>');
      msg.querySelector('a').href = src;
      msg.querySelector('a').download = name;
    }, o);
    box.addEventListener('click', (e) => {
      if (e.target === box) return vidClose();
      const b = e.target.closest('button');
      if (!b) return;
      if (b.classList.contains('eo-vid-x')) return vidClose();
      D.store.lookSet(D.viewer.MODE_KEY, D.viewer.wantLeft() ? 'full' : 'left');
      vidPlace();
    }, o);
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !vid) return;
      e.preventDefault();
      e.stopPropagation();
      vidClose();
    }, { capture: true, signal: off.signal });
    addEventListener('resize', vidPlace, o);
    addEventListener('popstate', vidClose, o);
    signal.addEventListener('abort', () => box.remove(), o);
    video.src = src;
    document.body.append(box);
    video.focus({ preventScroll: true }); // стандарт плеера: пробел — пауза, ←→ — перемотка (родные клавиши <video>)
    vidPlace();
    box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: D.motion(160).duration, easing: 'ease-out' });
  }
  /* Плеер — слой D.overlay (ревью Astra круга 4): открыт позже окна HTML, просмотра «Рядом с чатом», плашки очереди —
     первый Esc его, как верхнего; раньше их обработчики Esc (захват, при загрузке) закрывали слой под видео. Свой Esc выше
     остаётся на случай, когда разбор D.overlay Esc не берёт (открыто меню). */
  signal.addEventListener('abort', D.overlay.add({ id: 'video', group: 'viewer', prio: 2010, el: () => vid?.box, isOpen: () => !!vid, close: () => vidClose() }));
  const vidNum = (t) => t.closest?.('[data-eo-n]')?.getAttribute('data-eo-n') || null; // номер плитки (раздел номеров)
  // Свой ролик ловим раньше claude.ai: и нажатие (он мог бы открыть просмотр на pointerdown), и сам клик.
  for (const type of ['pointerdown', 'mousedown', 'click']) {
    addEventListener(type, (e) => {
      if (!e.isTrusted || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const it = videoSrcOf(e.target);
      if (!it) return;
      e.preventDefault();
      e.stopPropagation();
      if (type === 'click') vidOpen({ ...it, n: vidNum(e.target), from: e.target });
    }, { capture: true, signal });
  }
  // Клавиатура: плитку (span role=button) claude.ai открывает сам, без click — Enter на keydown, пробел на keyup; ловим оба.
  for (const type of ['keydown', 'keyup']) {
    addEventListener(type, (e) => {
      if (!e.isTrusted || (e.key !== 'Enter' && e.key !== ' ') || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!(e.target instanceof Element) || !e.target.matches('[data-cds="CardLink"], a, button, [role="button"]')) return;
      const it = videoSrcOf(e.target);
      if (!it) return;
      e.preventDefault();
      e.stopPropagation();
      if (type === 'keydown' && !e.repeat) vidOpen({ ...it, n: vidNum(e.target), from: e.target });
    }, { capture: true, signal });
  }
  D.video = {
    VID_NAME, VID_FILE, mediaSrc, videoSrcOf, get vid() { return vid; }, numVid, vidClose, vidOpen,
  };
})();
