// feat/viewer-4.js — масштаб просмотра «− 100% +»: шаги, ⌘ + колесо, щипок, стрелки при приближении, цвет кнопок.
// Распил-2 из feat/viewer-2.js: часть зоны D.viewer (что в какой части — шапка feat/viewer-2.js).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/30-viewer.css, css/44-viewer.css.
// Опоры: D.SEL, D.html, D.pct, D.signal, D.t, feat/viewer-2.js (D.viewer.sess, D.viewer.realImg),
//   feat/viewer-7.js (D.viewer.lbz, D.viewer.lbCur), feat/annot.js (D.annot.stroking),
//   feat/viewer-3.js (D.viewer.layoutViewer), feat/viewer-8.js (D.viewer.numVw), feat/viewer.js (D.viewer.vwPad).
// Зовут: feat/viewer-3.js ×13, feat/viewer-7.js ×10, feat/viewer-5.js ×5, feat/viewer-2.js ×3, feat/viewer.js ×1,
//   feat/viewer-6.js ×1.
// Отдаёт D.viewer: zoomReset, Z_MIN, zMaxOf, zMinOf, zoomUi, zoomStep, wheelK, PAN_KEY, arrowPan, panStop, zoomTween,
//   zoomStop, zoomToneSoon, zoomBox, zoomUnbox, zoomApply, vwMax, vwMin, zoomUiVw, zoomLim, clampPan, zoomTo, zoomBy,
//   zoomPan.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно: масштаб — своя математика (предел, шаг, плавный ход, сдвиг), общая у просмотра поля и просмотрщика
//     чата (lbz, viewer-7 берёт zMaxOf, zoomStep, zoomTween, zoomUi, arrowPan). «+ не приближает, 100% не то, картинка
//     уехала краем внутрь, кнопки не видно на белом» — здесь; сами кнопки «− 100% +» собирает zoomBar (viewer-5).
//   - масштаб: первое «+» — вписать по ширине, «100%» — реальный, ⌥/⌘ + колесо — в точке курсора; шаги ×1,25
//     отвергнуты — мало.
//   - подпись — настоящий масштаб к натуральному размеру, z — множитель к «целиком».
//   - свой сдвиг картинки — в s.tx/s.ty: разбор style.translate при Y = 0 давал NaN, картинка замирала (fb23496).
// Камни:
//   - атрибуты кнопок — только при перемене (setAttr): главный MutationObserver слушает aria-label, запись того же
//     значения крутила update() каждый кадр (ревью).
//   - картинка редактора с холстом рисунка увеличивается настоящим размером (рисовать можно и приближенной), копия
//     ленты — через layoutViewer (viewer-3).
//   - для проверок, не мёртвое: D.viewer.Z_MIN — его читает только юнит; модули не читают — не убирать.
// Проверка: tools/test/zones/prosmotr/; подробно — docs/resheniya/prosmotr.md.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  /* ── Масштаб ──
     Кнопки − 100% + внизу слева, ⌘+ / ⌘− / ⌘0 (и просто + − 0, когда не печатаешь), щипок на тачпаде — вокруг
     пальцев. Приближено — жест двумя пальцами двигает картинку, а не листает. Картинка редактора с холстом рисунка
     увеличивается настоящим размером (рисовать можно и приближенной), копию ленты — layoutViewer.
     Перелистнул, переоткрыл или закрыл — снова 100 %. */
  /* z — множитель к «вписать целиком» (z = 1, так и было), а подпись между
     «−» и «+» — настоящий масштаб картинки к её натуральному размеру (CSS-пиксели): вписанный большой скриншот — «43%»,
     приблизил — «54%», «100%» — пиксель в пиксель. Отдаляем ниже «целиком» (r24-masshtab, ниже); приближаем
     до 6× от «целиком», а большую картинку, вписанную мелко, — до 400 % натурального (но не дальше 12× от «целиком»).
     Предел никогда не меньше «по ширине» и 100 % — с запасом в два шага за большим из них (ревью: длинный
     скриншот 1170×12000 упирался в 12× раньше «по ширине», «+» сразу тускнел); всё это ещё ×3 (Z_UP, r24-masshtab).
     areaW — ширина области для «по ширине». */
  /* r24-masshtab: Z_MIN — по-прежнему «вписать целиком» (z = 1: подпись «вписано», стрелки двигают только
     приближенную), но отдалять можно ниже — до Z_LOW «целиком», не мельче Z_REAL_LOW натурального (zMinOf); меньше окна
     картинка стоит по середине (предел сдвига 0). Верхний предел — втрое выше прежнего (Z_UP). */
  /* нижний предел втрое ниже прежнего — девятая часть «целиком» (Z_LOW 1/3 → 1/9), не мельче
     2 % натурального (Z_REAL_LOW 5 % → 2 %: иначе у большого снимка экрана 5K, вписанного в 24 %, предел вставал на 1/5).
     От «целиком» до упора — 10 шагов «−» ×1,25. Мельче не берём: 1/9 на окне 1440 — картинка ~140 px. */
  const Z_MIN = 1, Z_MAX = 6, Z_REAL_MAX = 4, Z_HARD = 12, Z_UP = 3, Z_LOW = 1 / 9, Z_REAL_LOW = 0.02;
  const zMaxOf = (fitW, nat, areaW) => {
    if (!(fitW > 0 && nat > 0)) return Z_MAX * Z_UP;
    const fill = areaW > 0 ? areaW / fitW : 0, one = nat / fitW;
    return Z_UP * Math.max(Math.min(Z_HARD, Math.max(Z_MAX, Z_REAL_MAX * one)), Math.max(fill, one) * 1.25 ** 2);
  };
  const zMinOf = (fitW, nat) => Math.min(Z_MIN, Math.max(Z_LOW, fitW > 0 && nat > 0 ? (Z_REAL_LOW * nat) / fitW : 0));
  // Подпись и состояния «− 100% +» (общие у просмотра поля и просмотрщика чата): fitW — ширина при «вписать целиком»,
  // nat — натуральная ширина; не знаем (картинка грузится) — «…». «−» тусклый на нижнем пределе (zMinOf), «+» — на верхнем.
  // Атрибуты — только при перемене: главный MutationObserver слушает aria-label, и запись того же значения крутила
  // update() каждый кадр, пока открыт просмотрщик чата (ревью).
  const setAttr = (el, k, v) => { if (el.getAttribute(k) !== v) el.setAttribute(k, v); };
  const setDis = (b, on) => { if (b.disabled !== on) b.disabled = on; };
  function zoomUi(bar, z, fitW, nat, areaW) {
    const real = fitW > 0 && nat > 0 ? Math.round((fitW * z * 100) / nat) : 0;
    const txt = real ? D.pct(real) : '…';
    const fit = Math.abs(z - Z_MIN) < 1e-3;
    if (bar.label.textContent !== txt) bar.label.textContent = txt;
    setAttr(bar.label, 'aria-label', fit ? D.t(`Масштаб ${real || '…'}\u00a0% — вписано целиком`, `Zoom ${real || '…'}% — fit to screen`) : D.t(`Масштаб ${real || '…'}\u00a0% — вписать целиком`, `Zoom ${real || '…'}% — click to fit`));
    setAttr(bar.label, 'title', fit ? D.t('Вписано целиком', 'Fit to screen') : D.t('Вписать целиком (0)', 'Fit to screen (0)'));
    setDis(bar.out, z <= zMinOf(fitW, nat) + 1e-3);
    setDis(bar.inn, z >= zMaxOf(fitW, nat, areaW) - 1e-3);
  }
  /* шаг «+» /
     «−» знает свободную область. fill — во сколько раз растянуть картинку, чтобы она заняла область по ширине. «+» из
     «вписать целиком» (и между ним и fill) — сразу fill, дальше ×1,25 с остановкой на настоящих 100 % (one — z, где
     пиксель в пиксель); «−» зеркально: шагами до fill, из fill — сразу «целиком». Картинка и так во всю ширину
     (fill < 1,05) — обычный шаг ×1,25 от «целиком». */
  const Z_STEP = 1.25;
  // Ниже «целиком» (r24-masshtab) — те же шаги ×1,25 до zmin; по пути через «целиком» шаг встаёт ровно на него.
  function zoomStep(z, dir, fill, one, zmax, zmin = Z_MIN) {
    const e = 0.01;
    fill = Math.min(fill || 0, zmax); // zMaxOf и так не меньше fill — страховка
    const wide = fill >= 1.05;
    let to;
    if (dir > 0) {
      if (wide && z > Z_MIN - e && z < fill - e) return fill;
      to = z * Z_STEP;
      if (one > z + e && one < to * 1.12) to = one; // по пути (или чуть дальше шага) — ровно 100 %
      if (z < Z_MIN - e && (to > Z_MIN || (to !== one && to * 1.12 > Z_MIN))) to = Z_MIN;
      return Math.min(to, zmax);
    }
    if (z <= zmin + e) return zmin;
    if (wide && z > Z_MIN + e && z <= fill + e) return Z_MIN;
    to = z / Z_STEP;
    if (one < z - e && one > to / 1.12) to = one;
    if (z > Z_MIN + e && (to < Z_MIN || (to !== one && to < Z_MIN * 1.12))) to = Z_MIN;
    if (wide && z > fill + e && to < fill) to = fill;
    return Math.max(to, zmin);
  }
  /* ⌥ / ⌘ + колесо: во сколько раз изменить масштаб за одно событие колеса. Щелчок колеса мыши
     (~100 px) — ×1,22, тачпад — мелкими долями; строки и страницы — в пиксели. */
  const wheelK = (e) => {
    let d = e.deltaY || e.deltaX;
    if (e.deltaMode === 1) d *= 33;
    else if (e.deltaMode === 2) d *= innerHeight;
    return Math.exp(-Math.max(-150, Math.min(150, d)) * 0.002);
  };
  /* Стрелки: приближено — стрелка двигает картинку (Shift — крупнее), плавно, как прокрутка страницы. ← → листают,
     только когда в ту сторону двигать уже некуда, и только новым нажатием: зажатая стрелка у края не перелистывает.
     Не приближено — стрелки как были. lim(s) → { mx, my } — предел сдвига; pan(dx, dy) — сдвиг как колесом. Ответ:
     'pan' / 'edge' — нажатие наше (гасим), null — не наше (листать, как раньше). */
  const PAN_KEY = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const PAN_STEP = 90, PAN_BIG = 360;
  const panRoom = (s, m, d) => (d[0] > 0 ? s.px > -m.mx + 0.5 : d[0] < 0 ? s.px < m.mx - 0.5 : d[1] > 0 ? s.py > -m.my + 0.5 : s.py < m.my - 0.5);
  function arrowPan(e, s, lim, pan) {
    const d = PAN_KEY[e.key];
    if (!d || !s) return null;
    // Идёт штрих (кнопка зажата на холсте) — стрелка ничего не двигает и не листает: линия прыгала бы (требование 5).
    if (D.annot.stroking) { panStop(s); return 'edge'; }
    if (!(s.z > Z_MIN + 1e-3)) return null;
    if (!panRoom(s, lim(s), d)) return d[0] && !e.repeat ? null : 'edge';
    const kp = s.kpan || (s.kpan = { x: 0, y: 0, raf: 0 });
    const step = e.shiftKey ? PAN_BIG : PAN_STEP;
    kp.x += d[0] * step;
    kp.y += d[1] * step;
    if (!kp.raf) {
      const tick = () => {
        if (s.kpan !== kp) return;
        if (D.annot.stroking) return panStop(s);
        const mx = Math.abs(kp.x) < 1 ? kp.x : kp.x * 0.3, my = Math.abs(kp.y) < 1 ? kp.y : kp.y * 0.3;
        const px = s.px, py = s.py;
        if (pan(mx, my) === false) return panStop(s);
        kp.x = s.px === px ? 0 : kp.x - mx; // упёрлись в край — остаток по этой оси не копим
        kp.y = s.py === py ? 0 : kp.y - my;
        if (Math.abs(kp.x) < 0.5 && Math.abs(kp.y) < 0.5) return panStop(s);
        kp.raf = requestAnimationFrame(tick);
      };
      kp.raf = requestAnimationFrame(tick);
    }
    return 'pan';
  }
  function panStop(s) {
    if (!s?.kpan) return;
    cancelAnimationFrame(s.kpan.raf);
    s.kpan = null;
  }
  /* Плавно («плавное увеличение»): кнопки и клавиши ведут масштаб к цели по кадрам (~180 мс, замедление к
     концу, как открытие просмотра). Каждый кадр — честный zoomTo/lbzTo: холст редактора и обрезка сдвига верны и
     посреди хода. Новый шаг во время хода считается от его цели и идёт от текущего масштаба. set(z) вернул false
     (просмотр закрыт, сменился) — ход кончается, картинку больше не трогаем. Щипок, сдвиг, листание, смена режима,
     сброс и закрытие ход отменяют (zoomStop). */
  const Z_TWEEN = 180;
  function zoomTween(s, to, set) {
    zoomStop(s);
    const from = s.z, t0 = performance.now(), tw = { raf: 0, to };
    s.tw = tw;
    const frame = (now) => {
      if (s.tw !== tw) return;
      const t = Math.min(1, Math.max(0, (now - t0) / Z_TWEEN));
      const z = t >= 1 ? to : from * (to / from) ** (1 - (1 - t) ** 3); // по степени: на глаз растёт равномерно
      if (set(z) === false || t >= 1) { if (s.tw === tw) s.tw = null; return; }
      tw.raf = requestAnimationFrame(frame);
    };
    tw.raf = requestAnimationFrame(frame);
  }
  function zoomStop(s) {
    if (!s?.tw) return;
    cancelAnimationFrame(s.tw.raf);
    s.tw = null;
  }
  /* «− 100% +» берёт цвет по яркости того, что под ним. Сетка точек над блоком: в картинке —
     пиксель её уменьшенной копии (холст 256 px, одна на картинку и адрес), вне картинки — фон окна. Средняя яркость
     светлая — знаки тёмные (data-eo-on="light", CSS 33), тёмная — белые; между 0,5 и 0,6 цвет не дёргается.
     Не mix-blend-mode: difference на сером и цветном даёт серое и кислотное, а тут всегда чёрный или белый. */
  const lumaCache = new WeakMap();
  function imgLuma(im) {
    const src = im.currentSrc || im.src;
    const c = lumaCache.get(im);
    if (c && c.src === src) return c;
    if (!im.complete || !im.naturalWidth) {
      im.addEventListener('load', zoomToneSoon, { once: true });
      return null;
    }
    const k = Math.min(1, 256 / Math.max(im.naturalWidth, im.naturalHeight));
    const w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
    let v = { src, w: 0 };
    try {
      const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
      g.drawImage(im, 0, 0, w, h);
      v = { src, w, h, d: g.getImageData(0, 0, w, h).data };
    } catch { /* чужой домен — холст не читается: считаем фоном */ }
    lumaCache.set(im, v);
    return v;
  }
  const cssLuma = (col, dflt) => {
    const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?/.exec(col || '');
    if (!m) return dflt;
    const a = m[4] == null ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4];
    return a * (0.299 * m[1] + 0.587 * m[2] + 0.114 * m[3]) / 255 + (1 - a) * dflt;
  };
  function zoomTone(box, im, bgL, r = box?.isConnected && box.getBoundingClientRect()) {
    if (!box?.isConnected || !r?.width) return;
    const q = im?.isConnected ? im.getBoundingClientRect() : null;
    const c = q && q.width > 4 && q.height > 4 && q.right > r.left && q.left < r.right && q.bottom > r.top && q.top < r.bottom ? imgLuma(im) : null;
    if (q && c === null && im && !im.complete) return; // картинка грузится — решим после load
    let sum = 0, n = 0;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 12; i++) {
      const x = r.left + (i + 0.5) * r.width / 12, y = r.top + (j + 0.5) * r.height / 3;
      let L = bgL;
      if (c?.w && x >= q.left && x < q.right && y >= q.top && y < q.bottom) {
        const o = (Math.min(c.h - 1, ((y - q.top) / q.height * c.h) | 0) * c.w + Math.min(c.w - 1, ((x - q.left) / q.width * c.w) | 0)) * 4;
        const a = c.d[o + 3] / 255;
        L = a * (0.299 * c.d[o] + 0.587 * c.d[o + 1] + 0.114 * c.d[o + 2]) / 255 + (1 - a) * bgL;
      }
      sum += L; n++;
    }
    const avg = sum / n, was = box.getAttribute('data-eo-on');
    const on = avg > 0.6 ? 'light' : avg < 0.5 ? 'dark' : was || (avg > 0.55 ? 'light' : 'dark');
    if (on !== was) box.setAttribute('data-eo-on', on);
  }
  function zoomToneNow() {
    const s = D.viewer.sess;
    if (s?.overlay?.isConnected && s.zoomOut) {
      const im = s.cur === s.edIdx && s.ed?.isConnected ? D.viewer.realImg(s.ed) : s.imgs?.[s.cur];
      zoomTone(s.zoomOut.parentElement, im, html.getAttribute('data-eo-vw-tone') === 'light' ? 0.95 : 0.1);
    }
    if (D.viewer.lbz?.dlg.isConnected) {
      const back = D.viewer.lbz.dlg.closest('[data-eo-lb-back]') || D.viewer.lbz.dlg.querySelector('[data-eo-lb-back]') || D.viewer.lbz.dlg;
      const im = D.viewer.lbz.img?.isConnected ? D.viewer.lbz.img : D.viewer.lbCur(D.viewer.lbz.dlg), bgL = cssLuma(getComputedStyle(back).backgroundColor, 0.1);
      zoomTone(D.viewer.lbz.box, im, bgL);
      // Ряд ✕ теперь без своей тёмной полосы (CSS 33) — его кнопки так же: по яркости под ними (место — от первой до последней).
      const bar = D.viewer.lbz.dlg.querySelector('[data-eo-lb-bar]');
      const rs = bar ? [...bar.querySelectorAll('button')].map((b) => b.getBoundingClientRect()).filter((q) => q.width) : [];
      if (rs.length) {
        const left = Math.min(...rs.map((q) => q.left)), top = Math.min(...rs.map((q) => q.top));
        const right = Math.max(...rs.map((q) => q.right)), bottom = Math.max(...rs.map((q) => q.bottom));
        zoomTone(bar, im, bgL, { left, top, right, bottom, width: right - left, height: bottom - top });
      }
    }
  }
  // Кадр — сразу (сдвиг, щипок), и ещё раз после перелёта слайда и появления (~260 мс).
  let toneRaf = 0, toneT = 0;
  function zoomToneSoon() {
    cancelAnimationFrame(toneRaf);
    toneRaf = requestAnimationFrame(zoomToneNow);
    clearTimeout(toneT);
    toneT = setTimeout(zoomToneNow, 320);
  }
  const zoomBox = (ed) => {
    const im = D.viewer.realImg(ed);
    let el = im?.parentElement;
    while (el && el !== ed && !el.querySelector('canvas')) el = el.parentElement;
    return el && el !== ed ? el : im;
  };
  function zoomUnbox(box, im) {
    for (const k of ['width', 'height', 'max-width', 'max-height']) im.style.removeProperty(k);
    box.style.removeProperty('translate');
    box.removeAttribute('data-eo-zoomed');
  }
  function zoomApply(s, anim) {
    const box = s.ed?.isConnected ? zoomBox(s.ed) : null;
    const im = s.ed?.isConnected ? D.viewer.realImg(s.ed) : null;
    const on = s.cur === s.edIdx && (s.z !== 1 || s.px || s.py) && !!s.base;
    /* Не CSS scale: редактор claude.ai переводит курсор в точки холста по его размеру без масштаба — линия ложилась
       в 1,25 раза дальше от края. Поэтому меняем настоящий размер картинки (холст растягивается с ней), а сдвиг —
       translate у обёртки: он на расчёт не влияет. */
    if (box && im) {
      if (on) {
        for (const [k, v] of [['width', `${s.base.w * s.z}px`], ['height', `${s.base.h * s.z}px`], ['max-width', 'none'], ['max-height', 'none']]) im.style.setProperty(k, v, 'important');
        // Окно редактора прижимает картинку к верху, а не к середине: где она встала без сдвига — меряем и сдвигаем
        // так, чтобы середина была на месте (плюс сдвиг пальцами).
        const r = box.getBoundingClientRect();
        // Свой сдвиг помним сами (s.tx/s.ty): разбирать box.style.translate нельзя — при Y = 0 браузер пишет одно
        // значение («12px»), Y терялся, получался NaN, строку с NaN браузер отбрасывал, и картинка замирала (ревью).
        const tx = box.hasAttribute('data-eo-zoomed') ? s.tx || 0 : 0, ty = box.hasAttribute('data-eo-zoomed') ? s.ty || 0 : 0;
        const nx = r.left + r.width / 2 - tx, ny = r.top + r.height / 2 - ty;
        s.tx = s.base.cx + s.px - nx; s.ty = s.base.cy + s.py - ny;
        box.style.translate = `${s.tx}px ${s.ty}px`;
        box.setAttribute('data-eo-zoomed', '');
      } else if (box.hasAttribute('data-eo-zoomed')) {
        zoomUnbox(box, im);
        s.tx = s.ty = 0;
        // Вернулись к «целиком» — база заново по месту картинки без масштаба (ревью: после ресайза при приближении
        // старая база давала неверную подпись и скачок масштаба на следующем щелчке колеса).
        s.boxZoomed = false;
        if (D.viewer.sess === s && s.cur === s.edIdx && !s.switching) D.viewer.layoutViewer(false);
      }
    }
    s.boxZoomed = !!box && on;
    if (s.cur !== s.edIdx) D.viewer.layoutViewer(!!anim);
    zoomUiVw(s);
    s.overlay.toggleAttribute('data-zoomed', s.z !== 1);
    D.viewer.numVw();
    zoomToneSoon();
  }
  /* Натуральная ширина текущей картинки: у картинки редактора — его картинка (полный размер), у копии ленты —
     сама копия. Ширина области — окно редактора; после отправки редактора нет — сама лента. */
  const vwNat = (s) => (s.cur === s.edIdx && s.ed?.isConnected ? D.viewer.realImg(s.ed)?.naturalWidth : 0) || s.imgs?.[s.cur]?.naturalWidth || 0;
  const vwAreaW = (s) => s.ed?.getBoundingClientRect().width || s.overlay?.getBoundingClientRect().width || innerWidth;
  // Ширина для «вписать по ширине» — как maxW в layoutViewer (поля раскладки vwInsets).
  const vwFillW = (s) => { const p = D.viewer.vwPad(); return Math.max(1, vwAreaW(s) - p.l - p.r); };
  const vwMax = (s) => zMaxOf(s.base?.w || 0, vwNat(s), vwFillW(s));
  const vwMin = (s) => zMinOf(s.base?.w || 0, vwNat(s));
  function zoomUiVw(s) {
    if (!s?.zoomLabel) return;
    zoomUi({ label: s.zoomLabel, out: s.zoomOut, inn: s.zoomIn }, s.z, s.base?.w || 0, vwNat(s), vwFillW(s));
  }
  // Предел сдвига: картинка не уходит краем внутрь области (поля раскладки vwInsets: полосы панели рисования и
  // ‹ «1 из 3» ›, у края 16 px).
  function zoomLim(s) {
    const b = s.base;
    const p = D.viewer.vwPad(), W = Math.max(1, vwAreaW(s) - p.l - p.r), H = Math.max(1, innerHeight - (html.classList.contains('eo-vw-up') ? parseFloat(html.style.getPropertyValue('--eo-vw-bottom')) || 0 : 0) - p.t - p.b); // поля раскладки (vwInsets); «над полем» — без низа
    return { mx: Math.max(0, (b.w * s.z - W) / 2), my: Math.max(0, (b.h * s.z - H) / 2) };
  }
  function clampPan(s) {
    const { mx, my } = zoomLim(s);
    s.px = Math.max(-mx, Math.min(mx, s.px));
    s.py = Math.max(-my, Math.min(my, s.py));
  }
  // Точка экрана (ax, ay) остаётся под пальцами/курсором; без точки — середина видимой картинки.
  function zoomTo(z, ax, ay, anim, tween) {
    const s = D.viewer.sess;
    if (!s?.overlay || !s.base || s.switching || D.annot.stroking) return false;
    if (!tween) zoomStop(s);
    z = Math.max(vwMin(s), Math.min(vwMax(s), z));
    // Шаг колеса или щипка бывает меньше 2 %. Округление каждого события до 1 не давало выйти из «целиком».
    const b = s.base, k = z / s.z;
    if (ax == null) { ax = b.cx + s.px; ay = b.cy + s.py; }
    s.px = ax - b.cx - (ax - b.cx - s.px) * k;
    s.py = ay - b.cy - (ay - b.cy - s.py) * k;
    s.z = z;
    if (z === 1) s.px = s.py = 0;
    clampPan(s);
    zoomApply(s, anim);
  }
  // Шаг кнопок и клавиш «+» / «−»: область — как в layoutViewer (поля 1rem, сверху панель, снизу «1 из 3»).
  function zoomBy(dir) {
    const s = D.viewer.sess;
    if (!s?.overlay || !s.base || s.switching) return;
    const aw = vwFillW(s);
    const nat = vwNat(s), zmax = vwMax(s);
    const zmin = vwMin(s);
    const to = Math.max(zmin, Math.min(zmax, zoomStep(s.tw ? s.tw.to : s.z, dir, aw / s.base.w, nat ? nat / s.base.w : 0, zmax, zmin)));
    zoomTween(s, to, (z) => D.viewer.sess === s && s.overlay?.isConnected && zoomTo(z, null, null, false, true) !== false);
  }
  function zoomPan(dx, dy) {
    const s = D.viewer.sess;
    if (!s?.base) return false;
    zoomStop(s);
    s.px -= dx;
    s.py -= dy;
    clampPan(s);
    zoomApply(s, false);
  }
  function zoomReset(s) {
    zoomStop(s);
    panStop(s);
    if (!s || (s.z === 1 && !s.px && !s.py)) return;
    s.z = 1; s.px = s.py = 0;
    zoomApply(s, false);
  }
  addEventListener('keydown', (e) => {
    const s = D.viewer.sess;
    if (!s?.overlay || !e.isTrusted || e.altKey || e.isComposing || e.defaultPrevented) return;
    const t = e.target;
    const typing = t?.closest?.(D.SEL.field);
    const mod = e.metaKey || e.ctrlKey;
    if (!mod && typing) return;
    const k = e.key;
    let act = null;
    if (k === '+' || k === '=') act = () => zoomBy(1);
    else if (k === '-' || k === '_') act = () => zoomBy(-1);
    else if (k === '0') act = () => zoomTo(1, null, null, true);
    if (!act) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!D.annot.stroking) act();
  }, { capture: true, signal });
  Object.defineProperties(D.viewer, Object.getOwnPropertyDescriptors({
    zoomReset, Z_MIN, zMaxOf, zMinOf, zoomUi, zoomStep, wheelK, PAN_KEY, arrowPan, panStop, zoomTween, zoomStop, zoomToneSoon,
    zoomBox, zoomUnbox, zoomApply, vwMax, vwMin, zoomUiVw, zoomLim, clampPan, zoomTo, zoomBy, zoomPan,
  }));
})();
