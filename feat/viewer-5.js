// feat/viewer-5.js — управление просмотром поля: панель вида, «− 100% +», листание, сохранить и закрыть, клавиши.
// Распил-2 из feat/viewer-2.js: часть зоны D.viewer (что в какой части — шапка feat/viewer-2.js).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/25-menu.css, css/30-viewer.css, css/44-viewer.css.
// Опоры: D.SEL, D.html, D.pct, D.signal, D.t, D.unit,
//   feat/viewer-2.js (D.viewer.sess, D.viewer.drawn, D.viewer.endSession +6),
//   feat/viewer.js (D.viewer.SLIDERS, D.viewer.SLIDE_MS, D.viewer.applyViewMode +3),
//   feat/viewer-3.js (D.viewer.layoutViewer, D.viewer.relayout, D.viewer.vwBarEl +3),
//   feat/themes-2.js (D.themes.setViewerLook, D.themes.LOOK_PRESETS, D.themes.LOOK_MAX +2),
//   feat/viewer-4.js (D.viewer.zoomReset, D.viewer.PAN_KEY, D.viewer.arrowPan +2),
//   feat/annot.js (D.annot.q, D.annot.press), feat/themes.js (D.themes.CUSTOM_ACTIVE),
//   feat/fullview.js (D.fullview.turnBusy), feat/viewer-7.js (D.viewer.lbz), core/loop.js (D.loop.schedule),
//   kit/overlay.js (D.overlay.add).
// Зовут: feat/viewer-3.js ×6, feat/viewer-7.js ×2, feat/viewer.js ×1, feat/viewer-2.js ×1, feat/themes-2.js ×1,
//   feat/watchdog.js ×1.
// Отдаёт D.viewer: lookFill, goViewer, saveBtn, closeViewer, zoomBar, lookBlock, showReal, switchTo.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно: всё, что делает человек в открытом просмотре — значок настроек и панель вида, листание
//     (goViewer, switchTo), закрытие с рисунком (сохраняем сами, без «Удалить аннотации?»), щелчок мимо, Esc, ← →.
//     «Не листается, не сохранилось, панель вида не закрывается» — здесь.
//   - панель вида и кнопки «− 100% +» — один код у просмотра поля и просмотрщика чата: вид хранится в
//     darhanio.viewer-look, lookBlock зовёт и lightboxZoom (viewer-7).
//   - ↓ не листает и не закрывает (03.12 18:51): стрелка вниз — прокрутка.
// Камни:
//   - панель вида — внутри ленты, внутри окна редактора: иначе Base UI счёл бы нажатие щелчком мимо и закрыл редактор.
//   - щелчок мимо при несохранённом рисунке ловим на всех pointerdown…click (outsideHit, lookHit): claude.ai закрывает
//     на одном из них — пропущенный шаг закрывал без сохранения.
//   - switchTo переоткрывает редактор с другой картинкой: сверху на это время копии ленты и панели, иначе мигает.
// Проверка: tools/test/zones/prosmotr/; подробно — docs/resheniya/prosmotr.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal } = D;
  D.SEL.add('prosmotr', { vwOpenMenu: '[role="menu"][data-open], [role="listbox"][data-open], .eo-ctx' });
  /* ── Блок настроек просмотра ──
     тот же блок и в просмотрщике картинок чата (lightboxZoom, s = lbz), вид один — darhanio.viewer-look.
     Значок слева внизу (ось «−» и линия «1 из 3», CSS 33) → панель: пресеты и ползунки затемнения, размытия фона и тени
     под картинкой. Меняется сразу, хранится в darhanio.viewer-look и в своих темах (раздел тем, viewerLook). Панель —
     внутри ленты (внутри окна редактора): иначе Base UI счёл бы нажатие щелчком мимо. Esc, щелчок мимо и повторное
     нажатие значка её закрывают; при листании и переоткрытии редактора (switchTo) она остаётся открытой. */
  // − 100% + — один код у просмотра поля и просмотрщика чата; by(±1) — шаг, fit() — вписать (100 %).
  function zoomBar(by, fit) {
    const box = document.createElement('div');
    box.className = 'eo-vw-zoom';
    const zb = (label, txt, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eo-vw-arrow eo-vw-zbtn';
      b.setAttribute('aria-label', label);
      b.textContent = txt;
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
      return b;
    };
    const out = zb(D.t('Отдалить', 'Zoom out'), '−', () => by(-1));
    const label = zb(D.t('Масштаб 100\u00a0% — вписать', 'Zoom 100% — fit'), D.pct(100), fit);
    label.classList.add('eo-vw-zlabel');
    const inn = zb(D.t('Приблизить', 'Zoom in'), '+', () => by(1));
    box.append(out, label, inn);
    for (const ev of ['pointerdown', 'mousedown']) box.addEventListener(ev, (e) => e.stopPropagation());
    return { box, out, label, inn };
  }
  const LOOK_ROWS = [
    { k: 'dim', get name() { return D.t('Затемнение', 'Dim'); }, get unit() { return D.pct(''); } }, // знак процента по языку: « %» / «%»
    { k: 'blur', get name() { return D.t('Размытие', 'Blur'); }, get unit() { return D.unit('', D.t('пкс', 'px')); } }, // единица по языку, как МБ (D.unit)
    { k: 'shadow', get name() { return D.t('Тень', 'Shadow'); }, unit: '' },
  ];
  function lookBlock(s) {
    const box = document.createElement('div');
    box.className = 'eo-vw-set';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'eo-vw-arrow eo-vw-zbtn';
    btn.setAttribute('aria-label', D.t('Настройки просмотра', 'Viewer settings'));
    btn.title = D.t('Настройки просмотра', 'Viewer settings');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = D.viewer.SLIDERS;
    btn.addEventListener('click', (e) => { e.stopPropagation(); lookToggle(s, !box.hasAttribute('data-open'), false, box); });
    const panel = document.createElement('div');
    panel.className = 'eo-vw-set-panel';
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', D.t('Вид просмотра', 'Viewer look'));
    panel.hidden = true;
    const presets = document.createElement('div');
    presets.className = 'eo-vw-presets';
    presets.setAttribute('role', 'radiogroup'); // не aria-pressed: его в окне редактора красит CSS выбранного инструмента
    presets.setAttribute('aria-label', D.t('Готовый вид', 'Presets'));
    const set = (v) => {
      D.themes.setViewerLook(v, { [D.themes.CUSTOM_ACTIVE]: null }); // как при смене цвета области: своя тема уже не та
      lookFill(box);
    };
    for (const p of D.themes.LOOK_PRESETS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eo-vw-preset';
      b.setAttribute('role', 'radio');
      b.dataset.preset = p.id;
      b.textContent = p.name;
      b.addEventListener('click', (e) => { e.stopPropagation(); set(p); if (e.detail) btn.focus({ preventScroll: true }); });
      presets.append(b);
    }
    panel.append(presets);
    for (const r of LOOK_ROWS) {
      const row = document.createElement('label');
      row.className = 'eo-vw-row';
      const nm = document.createElement('span');
      nm.textContent = r.name;
      const out = document.createElement('output');
      const inp = document.createElement('input');
      inp.type = 'range';
      inp.min = '0';
      inp.max = String(D.themes.LOOK_MAX[r.k]);
      inp.step = '1';
      inp.dataset.k = r.k;
      inp.setAttribute('aria-label', r.name);
      inp.addEventListener('input', () => set({ ...D.themes.viewerLook(), [r.k]: +inp.value }));
      // Двойной щелчок — как было по умолчанию; отпустил мышь — клавиши (листание, + − 0, Esc) снова просмотру.
      inp.addEventListener('dblclick', (e) => { e.preventDefault(); set({ ...D.themes.viewerLook(), [r.k]: D.themes.LOOK_DEFAULT[r.k] }); btn.focus({ preventScroll: true }); });
      inp.addEventListener('click', (e) => { if (e.detail) btn.focus({ preventScroll: true }); });
      row.append(nm, out, inp);
      panel.append(row);
    }
    box.append(panel, btn);
    lookFill(box);
    if (s.lookOpen) lookToggle(s, true, false, box, true); // восстановление после switchTo — без появления, иначе мигает
    return box;
  }
  // Значения на панели — из хранилища. Атрибут value тоже: копия ленты (switchTo, cloneNode) берёт его, а не value.
  function lookFill(box) {
    const v = D.themes.viewerLook();
    for (const inp of box.querySelectorAll('input[data-k]')) {
      const x = String(v[inp.dataset.k]);
      if (inp.value !== x) inp.value = x;
      inp.setAttribute('value', x);
      const out = inp.parentElement.querySelector('output');
      out.textContent = x + LOOK_ROWS.find((r) => r.k === inp.dataset.k).unit;
    }
    for (const b of box.querySelectorAll('.eo-vw-preset')) {
      const p = D.themes.LOOK_PRESETS.find((x) => x.id === b.dataset.preset);
      b.setAttribute('aria-checked', String(['tone', 'dim', 'blur', 'shadow'].every((k) => p[k] === v[k])));
    }
  }
  function lookToggle(s, open, focus = false, box = s?.overlay?.querySelector('.eo-vw-set'), quiet = false) {
    if (!box) return;
    if (s) s.lookOpen = open;
    box.toggleAttribute('data-open', open);
    box.toggleAttribute('data-quiet', quiet); // появление панели — только на нажатие значка
    box.querySelector('.eo-vw-set-panel').hidden = !open;
    const btn = box.querySelector(':scope > button');
    btn.setAttribute('aria-expanded', String(open));
    if (open) lookFill(box);
    if (focus || (!open && box.contains(document.activeElement))) btn.focus({ preventScroll: true });
  }

  // По центру настоящая картинка редактора (наша копия прозрачная) или наша копия (картинка редактора спрятана).
  function showReal(on) {
    const s = D.viewer.sess;
    if (!s.ed) return; // просмотр после отправки: только наши копии
    s.ed.toggleAttribute('data-eo-away', !on);
    s.imgs[s.edIdx]?.classList.toggle('eo-vw-hidden', on);
  }
  function goViewer(i) {
    const s = D.viewer.sess;
    if (!s?.overlay || s.switching || i < 0 || i >= s.imgs.length || i === s.cur) return;
    if (D.viewer.drawn(s.ed)) return saveThenGo(i); // нарисовал — сначала сохраняем, рисунок не пропадёт
    D.viewer.zoomReset(s);
    showReal(false); // уезжаем — вместо картинки редактора её копия на том же месте
    s.cur = i;
    D.viewer.layoutViewer(true);
    const token = ++s.token;
    if (i === s.edIdx) setTimeout(() => { if (D.viewer.sess === s && s.token === token && s.cur === s.edIdx) showReal(true); }, D.viewer.SLIDE_MS + 20);
  }
  addEventListener('resize', () => (D.viewer.sess?.ed ? D.viewer.relayout() : (D.viewer.applyViewMode(), D.viewer.sess?.kept && D.viewer.layoutViewer(false))), { signal });

  /* Нарисовано, а человек закрывает (✕, щелчок мимо) или листает — нажимаем «Сохранить» сами (наше нажатие
     не isTrusted, поэтому раздел выше не переоткрывает редактор): claude.ai сохраняет и закрывает окно, без вопроса
     «Удалить аннотации?». */
  const saveBtn = (ed) => ed?.querySelector('[data-eo-save]');
  function saveAndClose() {
    const s = D.viewer.sess;
    const b = saveBtn(s?.ed);
    if (!s || s.switching || !D.viewer.drawn(s.ed) || !b) return false;
    b.click();
    return true;
  }
  // Закрыть просмотр: ✕ сверху, жест вниз. Нарисовано — «Сохранить» (claude.ai сохраняет и закрывает сам), иначе
  // «Закрыть» самого редактора; дальше всё как при щелчке мимо (closeMo → endSession).
  function closeViewer() {
    const s = D.viewer.sess;
    if (s?.kept) return D.viewer.endSession();
    if (!s?.ed?.isConnected || s.switching) return;
    if (saveAndClose()) return;
    const own = D.annot.q(s.ed, ['Закрыть', 'Close']);
    if (own) {
      // Чистую копию из ленты можно снять сразу. Позднее удаление после второго Esc вернуло бы фокус полю.
      if (s.fromChat && !D.viewer.drawn(s.ed)) s.discard = true;
      own.click();
    } else {
      // Esc на document закрывает редактор, но «остановить ответ» claude.ai слушает его дальше (document без захвата или
      // window): при идущем ходе — последний слушатель захвата document гасит Esc после слушателей claude.ai.
      if (D.fullview.turnBusy()) document.addEventListener('keydown', (e) => e.stopImmediatePropagation(), { capture: true, once: true });
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
    }
  }
  async function saveThenGo(i) {
    const s = D.viewer.sess;
    const b = saveBtn(s?.ed);
    if (!b || s.edIdx < 0) return;
    const p = switchTo(s.edIdx, null, true); // снимок рисунка берётся сразу, до нажатия
    b.click();
    // Без нового редактора goViewer снова увидит тот же рисунок и зациклит сохранение.
    if ((await p) && D.viewer.sess === s) goViewer(Math.min(i, s.imgs.length - 1));
  }
  // После прокрутки часть ряда скрыта за краем панели.
  // Для обоих щелчков мимо берём видимые границы, иначе скрытые инструменты перекрывают фон.
  const hitBar = (s) => D.viewer.vwBarEl(s) || D.viewer.toolbarRow(s.ed);
  // Щелчок мимо картинки и панели при несохранённом рисунке = сохранить и закрыть.
  let outsideHit = false;
  function isOutside(e) {
    const s = D.viewer.sess;
    if (!s?.ed?.isConnected || s.switching || !D.viewer.drawn(s.ed)) return false;
    const t = e.target;
    if (!t?.closest || t.closest('.eo-viewer button, .eo-vw-set, .eo-vw-gal, .eo-vw-nav, .eo-vw-cmp2, [role="menu"], [role="listbox"], [data-side]')) return false;
    if (html.classList.contains('eo-vw-left') && t.closest(SEL.panel)) return false;
    if (html.classList.contains('eo-vw-up') && t.closest(D.SEL.prompt)) return false;
    if (!(t === s.ed || s.ed.contains(t) || t.closest('[data-base-ui-inert]'))) return false;
    const inRect = (el) => { const r = el?.getBoundingClientRect(); return r && r.width && e.clientX >= r.left - 4 && e.clientX <= r.right + 4 && e.clientY >= r.top - 4 && e.clientY <= r.bottom + 4; };
    return !inRect(D.viewer.realImg(s.ed)) && !inRect(hitBar(s)) && ![...s.ed.querySelectorAll('canvas')].some(inRect);
  }
  /* Открыта панель вида: щелчок мимо неё её закрывает. По пустому месту — только её (просмотр остаётся, цепочку
     нажатия гасим); по кнопке, инструменту, картинке — нажатие проходит дальше. */
  let lookHit = false;
  // Открытая панель вида: просмотра поля (sess) или просмотрщика чата (lbz).
  const lookOpenBox = () => (D.viewer.sess ? D.viewer.sess.overlay?.querySelector('.eo-vw-set[data-open]')
    : D.viewer.lbz?.set?.isConnected && D.viewer.lbz.set.hasAttribute('data-open') ? D.viewer.lbz.set : null);
  function lookMiss(e) {
    const s = D.viewer.sess || D.viewer.lbz;
    const box = lookOpenBox();
    const t = e.target;
    // ‹ › «N из M» — листание, как ← →: панель остаётся, чтобы сравнивать вид на разных скринах.
    if (!box || !t?.closest || box.contains(t) || t.closest('.eo-vw-nav, .eo-vw-gal, [data-eo-lb-nav]')) return false;
    lookToggle(s, false, false, box);
    if (t.closest(`button, a, canvas, [role="menu"], [role="listbox"], [data-side], ${D.SEL.field}`)) return false;
    if (html.classList.contains('eo-vw-left') && t.closest(SEL.panel)) return false;
    if (html.classList.contains('eo-vw-up') && t.closest(D.SEL.prompt)) return false;
    if (!D.viewer.sess) return !t.closest('img, .eo-lb-tools') && !(html.classList.contains('eo-lb-left') && t.closest(SEL.panel)); // чат: мимо — только панель; картинку claude.ai приближает сама
    const inRect = (el) => { const r = el?.getBoundingClientRect(); return r && r.width && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
    return !(s.ed && (inRect(D.viewer.realImg(s.ed)) || inRect(hitBar(s))));
  }
  for (const ev of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
    addEventListener(ev, (e) => {
      if (!e.isTrusted) return;
      if (ev === 'pointerdown') lookHit = lookMiss(e);
      if (!lookHit) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (ev === 'click') lookHit = false;
    }, { capture: true, signal });
  }
  for (const ev of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
    addEventListener(ev, (e) => {
      if (!e.isTrusted) return;
      if (ev === 'pointerdown') outsideHit = isOutside(e);
      if (!outsideHit) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (ev === 'click') { outsideHit = false; saveAndClose(); }
    }, { capture: true, signal });
  }

  // Переоткрыть редактор с картинкой i и нажать в нём инструмент label. Сверху на это время — копии ленты и панели.
  // saving: человек нажал «Сохранить» — claude.ai сохраняет рисунок и сам закрывает редактор, а мы открываем его снова
  // с той же картинкой.
  async function switchTo(i, label, saving = false) {
    const s = D.viewer.sess;
    const link = D.viewer.tiles()[i]?.querySelector(SEL.cardLink);
    const close = D.annot.q(s.ed, ['Закрыть', 'Close']);
    const bar = D.viewer.toolbarRow(s.ed);
    if (!link || (!close && !saving) || !bar) return;
    /* после «Сохранить» (label пуст) инструмент не назван — берём нажатый в старом редакторе (наша фигура,
       Ручка или Текст), ничего не нажато — «Шаг» (①). Без этого новый редактор оставался «свежим»: все инструменты
       серые, хотя рисовать можно («он, видишь, какой серенький?»). */
    if (!label) {
      const tools = [...s.ed.querySelectorAll('.eo-shape'), D.annot.q(s.ed, ['Ручка', 'Pen']), D.annot.q(s.ed, ['Текст', 'Text'])].filter(Boolean);
      const was = tools.find((x) => x.getAttribute('aria-pressed') === 'true')
        || tools.find((x) => /^(Шаг|Step)$/.test(x.getAttribute('aria-label') || ''));
      label = was?.getAttribute('aria-label') || null;
    }
    D.viewer.zoomReset(s);
    s.switching = true;
    const veil = document.createElement('div');
    veil.className = 'eo-switch-veil';
    const lane = s.overlay.cloneNode(true);
    veil.append(lane);
    const ghost = lane.querySelectorAll('.eo-vw-img')[i];
    // Обёртка — пустая копия той, в которой живёт редактор (.cds-root с data-mode…): без неё у копии панели нет цветов.
    const root = s.ed.parentElement?.classList.contains('cds-root') ? s.ed.parentElement.cloneNode(false) : document.createElement('div');
    /* копия — вся панель (подложка EditorToolbar) в обёртке .eo-chat-veil-bar, как у завесы из чата: на ней те же
       правила, что у редактора (разделители, нажатая, скрытые «Сохранить» и ✕). Копия одной строки была без подложки и
       разделителей, с «Сохранить ✕» — на время листания панель менялась и вставала со сдвигом на 4–8 px. */
    const tbEl = D.viewer.vwBarEl(s) || bar;
    const barTop = tbEl.scrollTop;
    veil.append(root);
    // После «Сохранить» у копии ленты картинка ещё без рисунка — кладём поверх снимок холстов редактора.
    if (saving) {
      for (const c of s.ed.querySelectorAll('canvas')) {
        const r = D.viewer.rectOf(c);
        if (!r.width || !r.height) continue;
        const cc = document.createElement('canvas');
        cc.width = c.width; cc.height = c.height;
        try { cc.getContext('2d').drawImage(c, 0, 0); } catch { continue; }
        D.viewer.fixedAt(cc, r);
        veil.append(cc);
      }
    }
    document.body.append(veil);
    // Положение и прокрутку переносим в уже подключённую копию.
    D.viewer.vwBarCopy(root, tbEl);
    s.barObserver?.disconnect();
    s.watchedBar = null;
    html.classList.add('eo-switching');
    try {
      if (!saving) close.click();
      if (!(await D.viewer.until(() => !s.ed.isConnected))) {
        s.closeAfterSwitch = false; // старому редактору уже отправили «Закрыть» или «Сохранить», второй раз не нажимаем
        return;
      }
      const link2 = saving ? await D.viewer.until(() => D.viewer.tiles()[i]?.querySelector(SEL.cardLink)) : link; // плитка после сохранения новая
      if (!link2 || D.viewer.sess !== s) return;
      link2.click();
      let ed = null;
      let last = '';
      await D.viewer.until(() => {
        ed = D.viewer.editorEl();
        const im = D.viewer.realImg(ed);
        if (!im?.complete || !im.getBoundingClientRect().width || !ed.hasAttribute('data-eo-tb')) return false; // панель собрана (feat/annot.js) — до неё прозрачна, завеса держит прежнюю
        const key = Object.values(D.viewer.rectOf(im)).map(Math.round).join() + '|' + Object.values(D.viewer.rectOf(D.viewer.toolbarRow(ed))).map(Math.round).join();
        const same = key === last;
        last = key;
        return same;
      }, 2500);
      if (D.viewer.sess !== s || !ed) return;
      s.edTile = D.viewer.tiles()[i] || null;
      D.viewer.attachOverlay(ed);
      s.edIdx = s.cur = i;
      D.viewer.layoutViewer(false);
      const real = D.viewer.realImg(ed);
      if (real && ghost) {
        const a = D.viewer.rectOf(ghost);
        const b = D.viewer.rectOf(real);
        if (Math.abs(a.left - b.left) + Math.abs(a.top - b.top) + Math.abs(a.width - b.width) + Math.abs(a.height - b.height) > 1) {
          ghost.style.transformOrigin = '0 0';
          const t0 = getComputedStyle(ghost).transform;
          await ghost.animate([{ transform: t0 }, { transform: `translate(${b.left}px, ${b.top}px) scale(${b.width / a.width}, ${b.height / a.height})` }],
            { duration: 180, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)', fill: 'forwards' }).finished.catch(() => {});
        }
      }
      const btn = !label ? null : ed.querySelector(`button[aria-label="${CSS.escape(label)}"]`) || [...ed.querySelectorAll('button')].find((x) => x.textContent.trim() === label);
      // Инструменты переключаются: редактор помнит последний выбранный, и если он тот же — второе нажатие его бы сняло.
      if (btn && btn.getAttribute('aria-pressed') !== 'true') (btn.getAttribute('aria-haspopup') ? D.annot.press(btn) : btn.click());
      D.viewer.vwBarRestore(ed, barTop);
      html.classList.remove('eo-ann-fresh'); // переоткрыт в той же сессии — не «свежий»: выбранный инструмент виден сразу (раздел 9)
      return !s.closeAfterSwitch;
    } finally {
      veil.remove();
      html.classList.remove('eo-switching');
      s.switching = false;
      if (D.viewer.sess === s && !s.ed?.isConnected) D.loop.schedule();
      else if (D.viewer.sess === s && s.closeAfterSwitch) { s.closeAfterSwitch = false; closeViewer(); }
    }
  }

  // Esc при несохранённом рисунке — тоже сохранить и закрыть, без «Удалить аннотации?».
  // Один Esc — один слой: панель вида → сравнение → галерея → просмотр. Без рисунка тоже закрываем через ✕, чтобы Esc не
  // дошёл до «остановить ответ». Разбор Esc — общий, D.overlay (kit/overlay.js, E5; шаг 8а: раньше свой
  // слушатель E7): слой 'field' группы 'viewer' открыт, пока есть лента просмотра (sess.overlay) или открыта панель вида
  // (просмотра поля или просмотрщика чата, lbz). С меню, плеером, окнами решает порядок открытия: меню поверх просмотра
  // закрывается первым. el — затемнение, лента, панель вида и редактор claude.ai (диалог; при переключении их два): он
  // свой, Esc из него — просмотру. Из поля ввода Esc не наш, кроме полей панели вида (field). Удержание Esc (repeat) — без
  // действия: иначе второе «Сохранить» и галерея с просмотром одним нажатием.
  signal.addEventListener('abort', D.overlay.add({
    id: 'field', group: 'viewer', prio: 2011,
    isOpen: () => !!(D.viewer.sess?.overlay || lookOpenBox()),
    el: () => {
      const s = D.viewer.sess;
      return [s?.dim, s?.keep, s?.overlay, lookOpenBox(), ...(s ? document.querySelectorAll('[data-image-annotator-popup]') : [])];
    },
    field: (t) => !!lookOpenBox()?.contains(t),
    close: (why, e) => {
      if (why !== 'esc') return closeViewer(); // открылся другой просмотрщик (closeOthers)
      if (e?.repeat) return;
      const s = D.viewer.sess, box = lookOpenBox();
      if (box) return lookToggle(s || D.viewer.lbz, false, true, box);
      if (s.gal?.open) {
        if (!D.viewer.cmpOff(s)) D.viewer.galToggle(false);
      } else if (s.switching) s.closeAfterSwitch = true;
      else closeViewer();
    },
  }));

  /* ← → листают просмотр поля (приближено — сперва двигают картинку). ↓ больше не закрывает; закрыть — жест двумя пальцами вниз, Esc, ✕, щелчок
     мимо. Фокус в поле ввода (режим «слева», человек печатает), в тексте на картинке, на ползунке или открыто меню —
     стрелки принадлежат им. */
  addEventListener('keydown', (e) => {
    if (!D.viewer.PAN_KEY[e.key]) return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    if (e.target.closest?.(`${D.SEL.field}, [role="slider"], [role="menu"], [role="listbox"]`)) return;
    if (document.querySelector(SEL.vwOpenMenu)) return;
    if (!D.viewer.sess?.overlay) return;
    // Приближено — стрелки двигают картинку (arrowPan); листаем, только когда в ту сторону двигать некуда.
    if (D.viewer.arrowPan(e, D.viewer.sess, D.viewer.zoomLim, D.viewer.zoomPan)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (e.shiftKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    goViewer(D.viewer.sess.cur + (e.key === 'ArrowRight' ? 1 : -1));
  }, { capture: true, signal });
  Object.defineProperties(D.viewer, Object.getOwnPropertyDescriptors({
    lookFill, goViewer, saveBtn, closeViewer, zoomBar, lookBlock, showReal, switchTo,
  }));
})();
