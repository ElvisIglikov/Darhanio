// feat/viewer-6.js — просмотрщик картинок чата: узнать окно, рисовать на картинке из чата, открыть в общем просмотре.
// Распил-2 из feat/viewer-2.js: часть зоны D.viewer (что в какой части — шапка feat/viewer-2.js).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/30-viewer.css, css/44-viewer.css.
// Опоры: D.SEL, D.html, D.qsAll, D.signal, D.staticFragment, D.t,
//   feat/viewer-2.js (D.viewer.swiper, D.viewer.downSwiper, D.viewer.sess +6),
//   feat/viewer-7.js (D.viewer.lbz, D.viewer.lbzTo, D.viewer.lbzPan +6),
//   feat/annot.js (D.annot.q, D.annot.outer, D.annot.barDefault +2),
//   feat/viewer.js (D.viewer.ANNOTATE, D.viewer.wantLeft, D.viewer.rightPanelWidth +2),
//   feat/viewer-3.js (D.viewer.buildOverlay, D.viewer.layoutViewer), feat/viewer-4.js (D.viewer.wheelK),
//   kit/prompt.js (D.prompt.attach), feat/tiles.js (D.tiles.domSid), kit/toast.js (D.ui.toast),
//   feat/context-2.js (D.context.wait), kit/api.js (D.api.chatFile), feat/sync.js (D.sync.SYNC_SCROLLER),
//   feat/html-monitor.js (D.hvMon.showImg), kit/overlay.js (D.overlay.closeOtherViewers).
// Зовут: feat/viewer-7.js ×10, feat/attach-menu.js ×3, feat/viewer-2.js ×2, feat/watchdog.js ×2,
//   feat/sync-prompt.js ×2, feat/annot-panel.js ×1, kit/overlay.js ×1, feat/tiles.js ×1, feat/viewer-8.js ×1,
//   feat/html-tiles-view.js ×1, feat/imgf.js ×1.
// Отдаёт D.viewer: isLightbox, lightboxMarks, lbThumbNow, lbIndex, cacheToolbar, lightboxTools, attachFile,
//   startChatSession, lbDialogs, lbZoomed, lbThumb, centerImg, chatBusy, lbHandoff, lbFlyOut.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от просмотра поля (viewer-2…5): здесь всё, что связано с родным окном claude.ai `[role="dialog"]` —
//     распознать (isLightbox), листать жестом, метки и ширина, «N из M», панель рисования из кэша (cacheToolbar,
//     barClone), editFromChat (картинка из чата → поле → редактор) и передача в общий просмотр (lbHandoff,
//     startChatSession) с перелётом из миниатюры и обратно. «Картинка из чата открылась не так, рисование
//     из чата не сработало, перелёт дёргается» — здесь; кнопки и масштаб просмотрщика — viewer-7.
//   - один просмотр на поле и чат: startChatSession строит тот же слой (buildOverlay, viewer-3) и пишет
//     D.viewer.sess — сессия общая, родной просмотрщик остаётся запасным путём, если картинки не набрались.
//   - окна страницы для шагов просмотрщика — из памяти D.qsAll (lbDialogs, WF2 09.12 Г4а): свой поиск по документу
//     в каждом кадре стоил 3 мс кадра на длинной ленте.
// Камни:
//   - просмотрщик чата — `[role="dialog"]` с «Закрыть» и картинкой, без «Аннотировать» и полей; счётчик «N из M»
//     текстом (lbItems, lbIndex): поменяет claude.ai подпись — номер и передача отвалятся, остаётся родной просмотр.
//   - бесхозная плитка data-eo-pending показывается, завеса — не дольше 12 с (veilGuard, feedef0): сбой editFromChat
//     или выключение копии иначе оставят плитку невидимой.
//   - перелёт ждёт картинку не дольше LB_WAIT (100 мс), «Меньше движения» — без перелёта (lbCalm).
// Проверка: tools/test/zones/prosmotr/, lenta/; подробно — docs/resheniya/prosmotr.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal } = D;
  /* Жест двумя пальцами влево-вправо листает и родной просмотрщик картинок в ленте («2 из 4») — нажимаем его же
     кнопки «следующая / предыдущая». */
  // Подписи стрелок: «Предыдущее / Следующее изображение», «Previous / Next image» — с начала подписи (раньше искали
  // «пред|prev» где угодно: подошла бы и чужая кнопка «Предпросмотр» / «Preview»). Выключенная — aria-disabled.
  const LB_PREV = /^(пред|prev)/i;
  const LB_NEXT = /^(след|next)/i;
  const navBtnAny = (dlg, re) => [...dlg.querySelectorAll('button')].find((b) => re.test(b.getAttribute('aria-label') || ''));
  const navBtn = (dlg, re) => [...dlg.querySelectorAll('button')].find((b) => re.test(b.getAttribute('aria-label') || '') && !b.disabled && b.getAttribute('aria-disabled') !== 'true');
  /* Родной просмотрщик картинок чата — окно во весь экран с «Закрыть» и картинкой, без «Аннотировать» (это просмотр
     файла поля) и без полей и вкладок (это настройки и формы). Раньше им считалось любое окно с «Закрыть» и картинкой:
     чёрный фон, панель рисования и «Поделиться» могли встать на чужое окно. Найденное окно помним. */
  const lightboxes = new WeakSet();
  /* WF2 09.12 (Г4а, п. 2): окна страницы для шести шагов просмотрщика (lightboxMarks, lightboxTools, lightboxShare,
     lightboxBm, lightboxZoom, lightboxMode) — из памяти D.qsAll('[role="dialog"]') (core/ns.js; так же annot.js
     annEditor). Было — свой поиск по всему документу в каждом шаге на каждом кадре: 3,16 мс кадра на lenta-4000 при
     закрытом просмотре, хотя окон почти всегда нет. Память сбрасывается наблюдателем при приходе и уходе окна и смене
     role — его вызов идёт раньше кадра (наблюдатель core/ns.js создан первым), поэтому только что вставленное окно
     видно в том же кадре. Окон нет — пустой список, и каждый шаг выходит сразу. */
  const lbDialogs = () => { const l = D.qsAll('[role="dialog"]'); return l.length ? l.filter((d) => d.isConnected) : l; };
  function isLightbox(dlg) {
    if (!dlg?.matches?.('[role="dialog"]:not([data-image-annotator-popup])')) return false;
    if (lightboxes.has(dlg)) return true;
    if (!D.annot.q(dlg, ['Закрыть', 'Close']) || !dlg.querySelector('img') || D.annot.q(dlg, D.viewer.ANNOTATE)) return false;
    if (dlg.querySelector('input, textarea, select, form, nav, [role="tablist"], [contenteditable="true"]')) return false;
    const r = dlg.getBoundingClientRect();
    if (r.width < innerWidth * 0.9 || r.height < innerHeight * 0.9) return false;
    lightboxes.add(dlg);
    return true;
  }
  // Картинка увеличена нажатием (у слайда aria-pressed="true") — колесо двигает её, жесты не наши.
  const lbZoomed = (dlg) => !!dlg.querySelector('[aria-pressed="true"] img');
  let lbDlg = null;
  const lbSwipe = D.viewer.swiper((d) => (d > 0 ? navBtn(lbDlg, LB_NEXT) : navBtn(lbDlg, LB_PREV))?.click());
  const lbDown = D.viewer.downSwiper(() => lbDlg?.isConnected && D.annot.q(lbDlg, ['Закрыть', 'Close'])?.click());
  addEventListener('wheel', (e) => {
    if (!e.isTrusted || D.viewer.sess) return; // !isTrusted — дубль колеса от claude.ai
    const dlg = e.target.closest?.('[role="dialog"]');
    if (!isLightbox(dlg) || lbZoomed(dlg)) return;
    if (e.target.closest?.('.eo-vw-set')) return; // прокрутка настроек — не жест по картинке
    // щипок (wheel с ctrlKey) — масштаб картинки вокруг пальцев; приближено — жест двигает её, а не листает.
    if (e.ctrlKey) { e.preventDefault(); if (D.viewer.lbz?.dlg === dlg) D.viewer.lbzTo(D.viewer.lbz.z * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.01)), e.clientX, e.clientY); return; }
    // ⌥ / ⌘ + колесо — масштаб в точке курсора (wheelK).
    if (e.altKey || e.metaKey) {
      e.preventDefault();
      if (D.viewer.lbz?.dlg === dlg) D.viewer.lbzTo(D.viewer.lbz.z * D.viewer.wheelK(e), e.clientX, e.clientY);
      return;
    }
    if (D.viewer.lbz?.dlg === dlg && D.viewer.lbz.z > 1.001) { e.preventDefault(); D.viewer.lbzPan(e.deltaX, e.deltaY); return; }
    lbDlg = dlg;
    if (lbDown(e)) return e.preventDefault(); // явно вертикально: вниз — закрыть (его же «Закрыть»), вверх — ничего
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    if (!navBtn(dlg, LB_NEXT) && !navBtn(dlg, LB_PREV)) return;
    e.preventDefault();
    lbSwipe(e);
  }, { capture: true, passive: false, signal });

  /* Родной просмотрщик картинок в чате: ‹ «1 из 3» › ниже, картинка выше. Метки по
     подписям стрелок: блок со стрелками — их ближайший предок с position: absolute; картинки — img этого окна. */
  function lightboxMarks() {
    for (const dlg of lbDialogs()) {
      if (!isLightbox(dlg)) continue; // isLightbox отсекает и редактор картинки (data-image-annotator-popup) // и с одной картинкой (стрелок нет) — тоже просмотрщик
      const prevB = navBtnAny(dlg, LB_PREV);
      // Фон — чёрный в ноль. Метка на ближайшем предке с фоном.
      if (!dlg.closest('[data-eo-lb-back]') && !dlg.querySelector('[data-eo-lb-back]')) {
        let el = dlg;
        while (el && el !== document.body && /^rgba\(0, 0, 0, 0\)$|^transparent$/.test(getComputedStyle(el).backgroundColor)) el = el.parentElement;
        if (el && el !== document.body) el.setAttribute('data-eo-lb-back', '');
      }
      if (prevB && !dlg.querySelector('[data-eo-lb-nav]')) {
        let el = prevB.parentElement;
        while (el && el !== dlg && getComputedStyle(el).position !== 'absolute') el = el.parentElement;
        if (el && el !== dlg) el.setAttribute('data-eo-lb-nav', '');
      }
      // слайд у нас во всю
      // ширину (lightboxWide), и крупный скриншот ложится поверх родных ✕ и соседних кнопок. Их ряд — над картинкой.
      const close = D.annot.q(dlg, ['Закрыть', 'Close']);
      if (close && !dlg.querySelector('[data-eo-lb-bar]')) {
        let el = close.parentElement;
        while (el && el !== dlg && !/^(absolute|fixed)$/.test(getComputedStyle(el).position)) el = el.parentElement;
        if (el && el !== dlg) el.setAttribute('data-eo-lb-bar', '');
        else D.annot.outer(close, close.parentElement?.parentElement || dlg).parentElement?.setAttribute('data-eo-lb-bar', 'flow');
      }
      for (const im of dlg.querySelectorAll('img:not([data-eo-lb-img])')) if (!im.closest('button')) im.setAttribute('data-eo-lb-img', '');
      lightboxWide(dlg);
    }
  }
  /* 0.6.61: картинка в чате — во всю ширину. У claude.ai
     слайд 75vw (видны соседи), лента сдвинута на номер × (75vw + 32px). Ставим слайдам 100vw − 32px, а ленте —
     свой сдвиг по номеру из «N из M» (CSS 33: --eo-lb-i): шаг ровно 100vw, текущая картинка по центру, соседей не видно. */
  function lightboxWide(dlg) {
    const im = dlg.querySelector('img[data-eo-lb-img]');
    let slide = im;
    while (slide && slide !== dlg && !/vw/.test(slide.style?.width || '')) slide = slide.parentElement;
    const track = slide && slide !== dlg ? slide.parentElement : null;
    if (!track || !/translate/.test(track.style.transform || '')) return;
    if (!track.hasAttribute('data-eo-lb-track')) track.setAttribute('data-eo-lb-track', '');
    for (const c of track.children) if (!c.hasAttribute('data-eo-lb-slide')) c.setAttribute('data-eo-lb-slide', '');
    const i = lbIndex(dlg) || 0;
    if (track.style.getPropertyValue('--eo-lb-i') !== String(i)) track.style.setProperty('--eo-lb-i', String(i));
  }
  // Номер текущей картинки (с нуля) из подписи «N из M» / «N of M»; подписи нет (картинка одна) — null.
  /* миниатюра в ленте, с которой открыт просмотр ленты, — та, что сейчас по центру («N из M» среди картинок
     того же сообщения); не нашли — та, по которой нажали. */
  let lbThumb = null;
  function lbThumbNow(dlg) {
    const t = lbThumb?.isConnected ? lbThumb : null;
    const msg = t?.closest('[data-perf-region="transcript"] [data-cds="MessageAttachments"]');
    const i = lbIndex(dlg);
    const im = msg && i != null ? msg.querySelectorAll(':scope > [data-cds="MessageAttachmentsImage"]')[i]?.querySelector('img') : null;
    return im || t;
  }
  function lbIndex(dlg) {
    const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT);
    for (let n; (n = walker.nextNode());) {
      const m = n.textContent.trim().match(/^(\d+)\s*(?:из|of)\s*\d+$/);
      if (m) return Number(m[1]) - 1;
    }
    return null;
  }

  /* «Поделиться…» и в родном просмотрщике картинок ленты: копия его же кнопки
     «Закрыть» (тот же вид), левее неё. Делится картинкой, которая сейчас по центру. */
  // Картинка, которая сейчас по центру родного просмотрщика.
  const centerImg = (dlg) => {
    const cx = innerWidth / 2;
    return [...dlg.querySelectorAll('img')].map((im) => [im, im.getBoundingClientRect()]).filter(([, r]) => r.width > 40)
      .sort((a, z) => Math.abs(a[1].left + a[1].width / 2 - cx) - Math.abs(z[1].left + z[1].width / 2 - cx))[0]?.[0] || null;
  };

  /* Рисовать на картинке из чата.
     Сверху родного просмотрщика — копия панели рисования (снята с редактора поля ввода, localStorage). Нажал инструмент —
     картинка копируется в конец поля ввода (как если бы её вставили), просмотрщик закрывается, открывается наш просмотр
     поля с редактором и сразу нужным инструментом. Закрыл с рисунком — картинка с правками остаётся в поле; без
     рисунка — убираем её из поля (раздел выше, endSession). Ничего не отправляем: отправляет человек.
     снимка ещё нет (редактор поля не открывали — новый человек) — панель по умолчанию (D.annot.barDefault). */
  const BAR_KEY = 'darhanio.annBar';
  let lastBarHtml = localStorage.getItem(BAR_KEY) || ''; // читаем один раз, а не в каждом кадре (строка в несколько КБ)
  function cacheToolbar(editor) {
    const tb = editor.querySelector('[data-cds="EditorToolbar"]');
    if (!tb || !editor.querySelector('.eo-shape') || editor.hasAttribute('data-eo-away')) return;
    const h = tb.outerHTML.replace(/\s(id|aria-describedby|aria-labelledby|aria-controls)="[^"]*"/g, '');
    if (h === lastBarHtml) return;
    lastBarHtml = h;
    try { localStorage.setItem(BAR_KEY, h); } catch {}
  }
  let chatBusy = false;
  const fileInput = () => document.querySelector('.epitaxy-prompt input[type="file"]');
  // Копия панели рисования (из кэша; нет его — панель по умолчанию); нажатый инструмент — onTool(подпись).
  // Нет поля для файла — править из чата некуда: панели нет (null).
  function barClone(onTool) {
    if (!fileInput()) return null;
    const box = document.createElement('div');
    box.append(D.staticFragment(lastBarHtml || D.annot.barDefault())); // кэш — строка из localStorage: без скриптов и обработчиков (P-bez)
    for (const g of box.querySelectorAll('[data-eo-gone]')) g.remove();
    for (const b of box.querySelectorAll('button')) {
      b.setAttribute('aria-pressed', 'false');
      b.removeAttribute('data-eo-hidden');
      if (D.annot.HISTORY.test(b.getAttribute('aria-label') || '')) { b.disabled = true; b.tabIndex = -1; }
    }
    for (const b of box.querySelectorAll('button[aria-label="Фигуры"], button[aria-label="Shapes"]')) b.setAttribute('data-eo-hidden', '');
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      e.preventDefault();
      e.stopPropagation();
      onTool(b.getAttribute('aria-label') || b.textContent.trim());
    });
    for (const ev of ['pointerdown', 'mousedown']) box.addEventListener(ev, (e) => e.stopPropagation());
    return box;
  }
  // Родной просмотрщик остаётся запасным путём: картинки чата открываются в общем просмотре (lbHandoff).
  function lightboxTools() {
    if (html.classList.contains('eo-viewing')) return;
    for (const dlg of lbDialogs()) {
      if (!isLightbox(dlg) || dlg.querySelector('.eo-lb-tools')) continue;
      const box = barClone((label) => editFromChat(lbSource(dlg), label));
      if (!box) continue;
      box.className = 'eo-lb-tools';
      dlg.append(box);
    }
  }
  // Откуда рисуем: картинка (адрес и элемент на экране), панель, миниатюра в ленте для возврата; спрятать и закрыть источник.
  const lbSource = (dlg) => ({
    src: centerImg(dlg)?.src, img: centerImg(dlg), bar: dlg.querySelector('.eo-lb-tools'), back: lbThumbNow(dlg),
    hide: () => { dlg.style.visibility = 'hidden'; },
    close: () => D.annot.q(dlg, ['Закрыть', 'Close'])?.click(),
    restore: () => { if (dlg.isConnected) dlg.style.visibility = ''; }, // не закрылся (сбой до «Закрыть») — показать обратно
  });
  // Файл — в поле ввода, как выбранный человеком (родное поле выбора файла). Здесь и в «Окнах вместе» (раздел 57).
  const attachFile = (file) => D.prompt.attach(file);
  async function editFromChat(from, label) {
    if (signal.aborted || chatBusy) return;
    const src = from.src;
    const sid = D.tiles.domSid();
    if (!src || !from.img || !sid) return D.ui.toast(D.t('Откройте картинку заново в чате', 'Reopen the image in the chat'));
    if (!fileInput()) return D.ui.toast(D.t('Не удалось прикрепить картинку. Проверьте поле ввода', 'Couldn’t attach the image. Check the message box'), 3500); // поля для файла нет — не качаем зря
    chatBusy = true;
    const source = D.viewer.sess;
    const stillOpen = () => !signal.aborted && from.img?.isConnected && D.viewer.sess === source;
    // «Закрыть» редактора может пересобрать миниатюру. Для своего просмотра достаточно
    // данных ленты, не надо повторно открывать родное окно щелчком по старому узлу.
    const chat = source?.chat && { srcs: source.srcs, feeds: source.feeds, nums: source.nums, idx: source.cur };
    const back = () => {
      if (signal.aborted || D.tiles.domSid() !== sid) return;
      if (chat) {
        if (!chat.feeds[chat.idx]?.isConnected) chat.feeds = lbFeeds(chat.srcs);
        return startChatSession(chat);
      }
      // Запасной родной просмотр запоминает фокус до открытия.
      if (!from.back?.isConnected) return;
      const b = from.back.closest('button, [role="button"], a') || from.back;
      b.focus({ preventScroll: true });
      b.click();
    };
    // Пока родной просмотрщик закрывается, а наш открывается, — сверху чёрная завеса с той же картинкой и панелью на
    // их местах; когда редактор готов, они переезжают на новые места и завеса гаснет.
    const veil = document.createElement('div');
    veil.className = 'eo-chat-veil';
    const cimg = from.img;
    const vimg = document.createElement('img');
    vimg.src = src;
    // без готовой картинки первые кадры завеса пустая и тёмная — сперва декодируем (из кэша — миллисекунды).
    await Promise.race([vimg.decode().catch(() => {}), D.context.wait(250)]);
    if (!stillOpen()) { chatBusy = false; return; }
    const r0 = cimg.getBoundingClientRect();
    Object.assign(vimg.style, { left: `${r0.left}px`, top: `${r0.top}px`, width: `${r0.width}px`, height: `${r0.height}px` });
    veil.append(vimg);
    const tb0 = from.bar;
    let vbar = null;
    if (tb0) {
      const t0 = tb0.getBoundingClientRect();
      vbar = tb0.cloneNode(true);
      vbar.className = 'eo-chat-veil-bar';
      Object.assign(vbar.style, { left: `${t0.left}px`, top: `${t0.top}px`, width: `${t0.width}px` });
      veil.append(vbar);
    }
    // В режиме «слева» завеса тоже только левее правой панели — панель с полем не темнеет на время перехода.
    const vr = D.viewer.wantLeft() ? D.viewer.rightPanelWidth() : 0;
    if (vr) veil.style.right = `${vr}px`;
    // Родной фон просмотрщика (0,8) гаснет под завесой не сразу — прячем окно, чтобы не было двойного затемнения.
    from.hide();
    document.body.append(veil);
    let unveiled = false;
    const unveil = () => {
      if (unveiled) return;
      unveiled = true;
      clearTimeout(veilGuard);
      if (signal.aborted) { veil.remove(); return; }
      const ed = D.viewer.sess?.ed;
      const im = ed?.querySelector('img:not(.eo-viewer img)');
      // редактор ещё раскрывается — ждём, пока картинка встанет (иначе перелёт в недоросшее место, потом прыжок).
      const still = async () => {
        let k0 = '';
        for (let i = 0; im && i < 30; i++) {
          await new Promise(requestAnimationFrame);
          const r = im.getBoundingClientRect();
          const k = [r.left, r.top, r.width, r.height].map(Math.round).join();
          if (k === k0) return;
          k0 = k;
        }
      };
      still().then(() => glide(ed, im));
    };
    const glide = (ed, im) => {
      const r1 = im?.getBoundingClientRect();
      const anims = [];
      if (r1?.width) {
        anims.push(vimg.animate([{}, { left: `${r1.left}px`, top: `${r1.top}px`, width: `${r1.width}px`, height: `${r1.height}px` }], { duration: 180, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)', fill: 'forwards' }).finished);
      }
      const t1 = ed?.querySelector('[data-cds="EditorToolbar"]')?.getBoundingClientRect();
      if (vbar && t1?.width) anims.push(vbar.animate([{}, { left: `${t1.left}px`, top: `${t1.top}px` }], { duration: 180, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)', fill: 'forwards' }).finished);
      const gone = () => veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 100, fill: 'forwards' }).finished.then(() => veil.remove(), () => veil.remove());
      Promise.all(anims).then(gone, gone);
    };
    // Завеса — затемнение на всё окно (слева от панели). Если картинка долго качается или что-то зависло, не держим человека перед
    // чёрным экраном: через 12 с завесу снимаем в любом случае.
    const wait = 12000;
    const veilGuard = setTimeout(unveil, wait);
    let hideNew = null;
    // Esc во время загрузки закрывает просмотр. Его снимок уже не нужно прикладывать к сообщению.
    const load = new AbortController();
    if (source) source.chatLoad = load;
    try {
      const blob = await D.api.chatFile(src, { image: true, timeout: wait });
      if (!stillOpen() || load.signal.aborted) return; // Esc во время загрузки — снимок не нужен
      if (source) source.chatLoad = null;
      if (D.tiles.domSid() !== sid) return D.ui.toast(D.t('Чат сменился. Откройте картинку заново', 'Chat changed. Reopen the image'));
      const type = blob.type && blob.type.startsWith('image/') ? blob.type : 'image/png';
      const file = new File([blob], D.t(`из чата.${(type.split('/')[1] || 'png').replace('jpeg', 'jpg')}`, `from chat.${(type.split('/')[1] || 'png').replace('jpeg', 'jpg')}`), { type });
      const before = new Set(D.viewer.tiles());
      // новую плитку прячем до первой отрисовки — наблюдатель срабатывает раньше кадра (опрос until раз в 25 мс
      // успевал показать её справа ~0,1 с).
      hideNew = new MutationObserver(() => { if (!signal.aborted) D.viewer.tiles().forEach((t) => before.has(t) || t.hasAttribute('data-eo-pending') || t.setAttribute('data-eo-pending', '')); });
      hideNew.observe(document.body, { childList: true, subtree: true });
      if (!attachFile(file)) return D.ui.toast(D.t('Не удалось прикрепить картинку. Проверьте поле ввода', 'Couldn’t attach the image. Check the message box'), 3500);
      // родное закрытие claude.ai — перелёт картинки назад к миниатюре отдельным слоем в body (z-index как у завесы,
      // но позже в DOM — рисуется поверх): картинка двоится и съезжает. На время перехода слой прячем (CSS eo-lb-closing).
      html.classList.add('eo-lb-closing');
      from.close();
      let tile = null;
      // Плитка появляется раньше, чем её можно открыть (идёт загрузка, ссылки ещё нет) — ждём ссылку (0.6.62).
      // Новую плитку сразу прячем (data-eo-pending): в поле её не видно, пока не закрыли редактор с рисунком.
      await D.viewer.until(() => {
        if (signal.aborted) return true;
        const t = D.viewer.tiles().find((x) => !before.has(x));
        if (t && !t.hasAttribute('data-eo-pending')) t.setAttribute('data-eo-pending', '');
        return (tile = t && t.querySelector('img')?.complete && t.querySelector(SEL.cardLink) ? t : null);
      }, 8000);
      if (signal.aborted) return;
      const link = tile?.querySelector(SEL.cardLink);
      if (!link) {
        D.viewer.tiles().filter((t) => !before.has(t)).forEach((t) => t.removeAttribute('data-eo-pending')); // пусть будет видна
        return D.ui.toast(D.t('Не вышло открыть картинку для рисования', 'Couldn’t open image for drawing'));
      }
      await D.viewer.until(() => signal.aborted || !document.querySelector('[role="dialog"]:not([data-image-annotator-popup])'), 800);
      if (signal.aborted || D.viewer.sess || !link.isConnected) return;
      D.viewer.startSession(D.viewer.tiles().indexOf(tile));
      const s = D.viewer.sess;
      if (!s) return;
      Object.assign(s, { fromChat: tile, fromChatSrc: tile.querySelector('img')?.src, backTo: back });
      link.click();
      await D.viewer.until(() => signal.aborted || (D.viewer.sess === s && s.ed?.isConnected && s.overlay && s.ed.querySelector('.eo-shape') && !s.switching), 4000);
      if (signal.aborted || D.viewer.sess !== s || !s.ed) return;
      const ed = s.ed;
      const btn = ed.querySelector(`button[aria-label="${CSS.escape(label)}"]`) || [...ed.querySelectorAll('button')].find((x) => x.textContent.trim() === label);
      if (btn && btn.getAttribute('aria-pressed') !== 'true') (btn.getAttribute('aria-haspopup') ? D.annot.press(btn) : btn.click());
      html.classList.remove('eo-ann-fresh');
      await D.context.wait(60);
      unveil();
    } catch (err) {
      if (load.signal.aborted || signal.aborted) return;
      const msg = D.t('Не вышло открыть картинку для рисования', 'Couldn’t open image for drawing');
      D.ui.toast(err?.why ? `${msg} — ${err.why}` : msg, 4000);
    } finally {
      if (source) source.chatLoad = null;
      chatBusy = false;
      hideNew?.disconnect();
      html.classList.remove('eo-lb-closing');
      from.restore();
      unveil();
      if (D.viewer.orphanPending()) D.viewer.showPending(); // до просмотра не дошло — картинка в поле пусть будет видна
    }
  }

  /* ──: картинки
     чата открываются в том же просмотре, что и поле ввода (buildOverlay, раздел 16): ‹ N из M ›, ✕-кнопки, масштаб, вид,
     номер, галерея, жесты, клавиши и раскладка правой кнопкой (vwLayout) — одни. Любое открытие родного просмотрщика
     (миниатюра скрина, картинка ответа, возврат после рисования, клавиатура) — один путь: lightboxEnter → lbHandoff,
     родное окно закрывается невидимым. Панель рисования — копия панели редактора (barClone) на её месте; нажал
     инструмент — картинка уходит в поле и открывается редактор (editFromChat). Своё у чата — закладка на картинку
     Картинки не набрались — остаётся родной просмотрщик со своими кнопками (запасной путь). ── */
  // Картинки родного окна по порядку, их миниатюры в ленте и номера (data-eo-n скринов, «К3» картинок Claude).
  function lbFeeds(srcs) {
    const all = [...document.querySelectorAll(`${D.sync.SYNC_SCROLLER} img`)];
    return srcs.map((src) => all.find((im) => D.viewer.lbSrc(im.currentSrc || im.src) === D.viewer.lbSrc(src)) || null);
  }
  function lbItems(dlg) {
    const m = (() => { const w = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) { const x = n.textContent.trim().match(/^(\d+)\s*(?:из|of)\s*(\d+)$/); if (x) return [+x[1] - 1, +x[2]]; } return null; })();
    const total = m ? m[1] : 1;
    const own = [...dlg.querySelectorAll('img')].filter((im) => !im.closest('button')).map((im) => im.currentSrc || im.src).filter(Boolean);
    const t = lbThumb?.isConnected ? lbThumb : null;
    const msg = t?.closest('[data-perf-region="transcript"] [data-cds="MessageAttachments"]');
    let feeds = msg ? [...msg.querySelectorAll(':scope > [data-cds="MessageAttachmentsImage"] img')] : [];
    let srcs = own.length === total ? own : feeds.length === total ? feeds.map((f) => f.currentSrc || f.src) : null;
    if (!srcs?.length) return null;
    if (feeds.length !== srcs.length) feeds = lbFeeds(srcs);
    const nums = feeds.map((f) => f?.closest('[data-cds="MessageAttachmentsImage"]')?.getAttribute('data-eo-n') || f?.closest('[data-eo-cn]')?.getAttribute('data-eo-cn') || '');
    const idx = m ? Math.max(0, Math.min(srcs.length - 1, m[0])) : Math.max(0, feeds.indexOf(t));
    return { srcs, feeds, nums, idx };
  }
  function lbHandoff(dlg) {
    let it = null;
    try { it = lbItems(dlg); } catch (err) { console.warn('Darhanio: просмотр чата — картинки не набрались', err); }
    if (!it) return false;
    // Включён «Второй экран» (feat/html-monitor.js) — картинка уходит туда, родное окно закрываем без нашего просмотра.
    if (D.hvMon?.showImg(it.srcs[it.idx])) { dlg.style.visibility = 'hidden'; D.annot.q(dlg, ['Закрыть', 'Close'])?.click(); return true; }
    // Родное окно и его перелёты (туда и обратно) не видны: закрываем его, открыт уже наш просмотр.
    html.classList.add('eo-lb-hand', 'eo-lb-closing', 'eo-lb-novt');
    dlg.style.visibility = 'hidden';
    startChatSession(it);
    D.annot.q(dlg, ['Закрыть', 'Close'])?.click();
    const s = D.viewer.sess;
    D.viewer.until(() => !dlg.isConnected, 1500).then(() => setTimeout(() => s?.grab?.(), 0)); // после родного возврата фокуса
    setTimeout(() => html.classList.remove('eo-lb-hand', 'eo-lb-closing', 'eo-lb-novt'), 700);
    return true;
  }
  // from — миниатюра, из которой вылететь (меню «Открыть», attach-menu.js); без неё — та, по которой только что нажали.
  function startChatSession({ srcs, feeds, nums, idx, from: fromEl }) {
    if (D.viewer.sess) D.viewer.endSession(false);
    D.overlay.closeOtherViewers('lightbox'); // плеер видео (раздел 45)
    const fr = fromEl?.isConnected ? D.viewer.rectOf(fromEl) : null;
    const from = fr?.width > 8 && fr.height > 8 ? fr : D.viewer.lbFrom && performance.now() - D.viewer.lbFrom.at < 1500 ? D.viewer.lbFrom.r : null;
    D.viewer.lbFrom = null;
    const dim = document.createElement('div');
    dim.className = 'eo-vw-dim';
    document.body.append(dim);
    html.classList.add('eo-viewing');
    const s = D.viewer.sess = { chat: true, kept: true, dim, cur: idx, edIdx: -1, edTile: null, els: [], ed: null, overlay: null, imgs: [], srcs, feeds, nums, switching: false, t0: performance.now(), token: 0 };
    D.viewer.buildOverlay(s);
    s.bar = barClone((label) => editFromChat(D.viewer.vwChatSource(s), label));
    if (s.bar) {
      s.bar.className = 'eo-vw-bar';
      s.overlay.append(s.bar);
    }
    D.viewer.vwBmButtons(s);
    s.keep = document.createElement('div');
    s.keep.className = 'eo-vw-keep eo-vw-chat';
    s.keep.append(s.overlay);
    document.body.append(s.keep);
    // фокус — в просмотре, как у окна: Esc и стрелки — наши, а не поля claude.ai (Esc в поле — «остановить
    // ответ»). Закрыли — фокус назад на миниатюру, с которой открыли (endSession). Родное окно, закрываясь, само
    // возвращает фокус туда, где он был до него (после редактора это поле), — берём фокус после этого (lbHandoff).
    s.opener = null; // ближайший предок, который берёт фокус (кнопка миниатюры)
    for (let e = fromEl?.isConnected ? fromEl : feeds[idx]; e && !s.opener; e = e.parentElement) if (e.tabIndex >= 0) s.opener = e;
    s.keep.tabIndex = -1;
    s.grab = () => { if (D.viewer.sess === s && s.keep.isConnected && !s.keep.contains(document.activeElement)) s.keep.focus({ preventScroll: true }); };
    setTimeout(s.grab, 0);
    // Щелчок мимо картинки и кнопок — закрыть, как у родного просмотрщика и у просмотра поля.
    s.keep.addEventListener('click', (e) => {
      if (D.viewer.sess !== s || (e.target !== s.keep && e.target !== s.overlay)) return;
      const r = s.imgs[s.cur]?.getBoundingClientRect();
      if (r?.width && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return;
      D.viewer.endSession();
    });
    D.viewer.applyViewMode();
    D.viewer.layoutViewer(false);
    lbFlyIn(s, from);
  }
  /* пока открыт просмотр чата, фокус, который поставили без человека, возвращаем в просмотр. После «Шага» и
     редактора claude.ai ставит фокус в поле, когда убирает плитку картинки (endSession, через 0,1–0,8 с после возврата
     в ленту), а родное окно возвращает его на миниатюру — Esc уходил бы полю («остановить ответ»). Поле: только без
     щелчка или клавиши человека за последние 0,5 с (в режиме «слева» человек сам переходит в поле печатать);
     миниатюра под слоем — всегда (щёлкнуть её нельзя, слой сверху). */
  let userAt = -1e9;
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, (e) => { if (e.isTrusted && e.key !== 'Escape') userAt = performance.now(); }, { capture: true, signal });
  addEventListener('focusin', (e) => {
    const s = D.viewer.sess, t = e.target;
    if (!s?.grab || s.keep.inert || s.keep.style.visibility === 'hidden') return;
    if (t === s.opener || (t.closest?.(D.SEL.prompt) && performance.now() - userAt > 500)) s.grab();
  }, { capture: true, signal });
  /* WF2 09.12 (Г4а, п. 1; человек: картинка открывается рывком, одним кадром — нужно плавное расширение на экран;
     первый пункт). Было: перелёт width/height (раскладка в главном потоке на каждом кадре) стартовал в той же
     задаче, что сборка окна, и до декодирования картинки — первые кадры перелёта уходили на сборку, раскладку и
     декодирование, картинка прыгала. Стало: окно собрано и разложено невидимым (opacity 0 у затемнения и слоя ленты),
     ждём decode() текущей картинки (не дольше LB_WAIT) и один отрисованный кадр готовой раскладки — и только тогда
     перелёт одним transform (сдвиг и масштаб от миниатюры: его ведёт композитор, раскладки нет), затемнение и кнопки —
     opacity той же кривой (LB_OPEN). Пока летит, догрузка соседних картинок не перекладывает ленту (s.flying, buildImgs) —
     раскладка после перелёта. Миниатюры нет (открыли с клавиатуры) или картинка не успела — проявление. */
  /* Закрытие просмотра чата — зеркально открытию (WF2, Г4а): картинка улетает в свою миниатюру в ленте одним transform,
     затемнение, кнопки и соседние картинки гаснут той же кривой (LB_OPEN); слой ленты (s.keep) живёт до конца перелёта
     и нажатий уже не ловит. Миниатюры нет или она за экраном — false: гаснет, как было, с затемнением. Ответ — обещание
     конца перелёта. */
  function lbFlyOut(s) {
    const im = s.imgs[s.cur], f = s.feeds?.[s.cur];
    const to = f?.isConnected ? f.getBoundingClientRect() : null;
    const w = parseFloat(im?.style.width), h = parseFloat(im?.style.height);
    if (!im?.isConnected || !s.keep?.isConnected || !(w > 0 && h > 0) || lbCalm()) return false;
    // край экрана: в режиме «слева» слой ленты обрезан по правой панели (--eo-vw-right) — миниатюра под ней не видна
    const right = innerWidth - (html.classList.contains('eo-vw-left') ? parseFloat(html.style.getPropertyValue('--eo-vw-right')) || 0 : 0);
    if (!(to?.width > 8 && to.height > 8) || to.bottom <= 0 || to.top >= innerHeight || to.right <= 0 || to.left >= right) return false;
    // inert, а не pointer-events: у кнопок панели свой pointer-events: auto (css 30), нажатие ушло бы в закрытый просмотр
    s.keep.inert = true;
    s.overlay.classList.add('eo-vw-still');
    const opt = { ...D.viewer.LB_OPEN, fill: 'forwards' };
    // Начало — с того, что на экране сейчас (закрыли посреди перелёта открытия — без прыжка к концу открытия).
    const anims = [s.dim.animate([{ opacity: getComputedStyle(s.dim).opacity }, { opacity: 0 }], opt)];
    for (const c of s.overlay.children) if (c !== im) anims.push(c.animate([{ opacity: getComputedStyle(c).opacity }, { opacity: 0 }], opt));
    const t0 = getComputedStyle(im).transform;
    anims.push(im.animate([{ transform: t0 && t0 !== 'none' ? t0 : `${im.style.transform} scale(1)` }, { transform: flyTo(to, w, h) }], opt));
    return Promise.all(anims.map((a) => a.finished)).catch(() => {});
  }
  const LB_WAIT = 100; // мс: дольше картинку не ждём — проявляем без перелёта (цель открытия — показ за 100 мс)
  // transform, который ставит картинку размера w×h (её место — style.transform) на прямоугольник r: масштаб «вписать»,
  // как было у width/height с object-fit: contain, центр — в центре r; ось масштаба — центр картинки (transform-origin).
  const flyTo = (r, w, h) => {
    const k = Math.min(r.width / w, r.height / h);
    return `translate(${r.left + r.width / 2 - w / 2}px, ${r.top + r.height / 2 - h / 2}px) scale(${k})`;
  };
  // «Меньше движения» (системная настройка): без перелётов — проявление и гашение, как без миниатюры
  const lbCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function lbFlyIn(s, from) {
    const im0 = s.imgs[s.cur];
    if (lbCalm()) from = null;
    const veil = [s.dim, s.keep];
    for (const el of veil) el.style.opacity = '0';
    s.veiled = true; // окно ещё не показано: закрыли раньше — гасим без перелёта (endSession)
    s.keep.inert = true; // невидимое окно нажатий и фокуса не ловит
    const start = () => {
      if (D.viewer.sess !== s) return;
      s.veiled = false;
      s.keep.inert = false;
      s.grab(); // таймер старта мог сработать до decode, пока слой ещё не принимал фокус
      // картинку сменили стрелкой, пока окно ждало, — летит не та: проявление
      const im = s.imgs[s.cur];
      if (im !== im0) from = null;
      for (const el of veil) el.style.opacity = '';
      s.dim.animate([{ opacity: 0 }, { opacity: 1 }], D.viewer.LB_IN);
      for (const c of s.overlay.children) if (!c.classList.contains('eo-vw-img')) c.animate([{ opacity: 0 }, { opacity: 1 }], D.viewer.LB_IN);
      const w = parseFloat(im?.style.width), h = parseFloat(im?.style.height);
      if (from && im.complete && im.naturalWidth && w > 0 && h > 0) {
        s.flying = true;
        const a = im.animate([{ transform: flyTo(from, w, h) }, { transform: `${im.style.transform} scale(1)` }], D.viewer.LB_IN);
        const end = () => { s.flying = false; if (D.viewer.sess === s && s.relayout) { s.relayout = false; D.viewer.layoutViewer(false); } };
        a.finished.then(end, end);
      } else im?.animate([{ opacity: 0 }, { opacity: 1 }], D.viewer.LB_IN);
    };
    const ready = im0 ? Promise.race([im0.decode().catch(() => {}), D.context.wait(LB_WAIT)]) : Promise.resolve();
    // Первый rAF — кадр, в котором отрисуется готовая (невидимая) раскладка; второй — старт перелёта в следующем кадре.
    ready.then(() => requestAnimationFrame(() => requestAnimationFrame(start)));
  }
  Object.defineProperties(D.viewer, Object.getOwnPropertyDescriptors({
    isLightbox, lightboxMarks, lbThumbNow, lbIndex, cacheToolbar, lightboxTools, attachFile, startChatSession,
    lbDialogs, lbZoomed, get lbThumb() { return lbThumb; }, set lbThumb(v$) { lbThumb = v$; }, centerImg,
    get chatBusy() { return chatBusy; }, lbHandoff, lbFlyOut,
  }));
})();
