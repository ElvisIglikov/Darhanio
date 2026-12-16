// feat/select-2.js — выделение файлов: вид — плашки «Скачать все · Выбрать» над группами, многоточие подписи, панель выделения.
// Пила (tools/pila) из content.js: «63. Выделение файлов и пакетное сохране…». Часть 2 из 3 (распил-2, 10.12): выбор —
// feat/select.js выше по манифесту, сохранение и журнал — feat/select-3.js ниже.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/65-files.css.
// Опоры: D.SEL, D.motion, D.signal, D.t, feat/select.js (D.select.sel, D.select.selList, D.select.selSet +4),
//   feat/select-3.js (D.select.selZip, D.select.selOne, D.select.selShare +1),
//   feat/sync.js (D.sync.SYNC_SCROLLER, D.sync.SYNC_ROW), feat/html.js (D.hv.hvIcon), feat/bookmarks.js (D.bm.bmBox),
//   core/loop.js (D.loop.chatSlot).
// Зовут: feat/select.js ×2, feat/select-3.js ×2.
// Отдаёт D.select: selPlace, selCap, selLayer.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от выбора (распил-2): здесь только где и как стоят плашки групп и панель, жалобы «плашка на
//     картинке», «подпись налезла», «панель не по центру», «кнопки не входят» ищутся тут. Что выбрано, берём у
//     feat/select.js (D.select.sel, selList, selSet, selEnter, selExit, selPicked, selContOf); кнопки сохранения зовут
//     feat/select-3.js (D.select.selZip, selOne, selShare, selCopy).
//   - плашка группы — в строке подписи над рядом (круг 3): круг 1 закрывал подпись, круг 2 — картинки.
//     Подпись под плашку не лезет — многоточие за SEL_CAP_GAP (selCapLine); подписи нет — своя строка data-eo-gtop
//     (ставит selSync в feat/select.js, место ищет selCap отсюда).
//   - под открытым просмотром файла или окном HTML плашку не показываем.
//   - имя -2, а не «select-view»: дописывать зону D.select (selPlace зовут выбор и сохранение) может только часть
//     <файл>-N.js ниже по манифесту (tools/check/imena.js, п. 1); selCool, selZip и др. чужие файлы берут из D.select.
//   - файл — сразу за feat/select.js: уборка подписей по abort ставится в прежнем порядке.
// Камни:
//   - слой .eo-sel-ui — fixed в body, вне ленты: узлов внутрь React не ставим; место пересчитываем на прокрутке и
//     размере окна (selReplace в feat/select.js) и каждый проход selSync.
//   - скрытая плашка — размер 0: показываем до замера (кадр ещё не нарисован).
//   - стили плашек, панели и многоточия (.eo-selg, .eo-selbar, data-eo-gcap) — css/65-files.css, раздел 63 (генератор
//     пишет их только у feat/select.js).
// Проверка: tools/test/zones/fajly/ (gruppy.js, nomer-krug.js); подробно — docs/resheniya/fajly.md.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL, D.signal, feat/select.js (D.select.sel, D.select.selSet, D.select.selZip +4),
//   feat/select-3.js (D.select.selOne, D.select.selShare, D.select.selCopy),
//   feat/sync.js (D.sync.SYNC_SCROLLER, D.sync.SYNC_ROW), feat/html.js (D.hv.hvIcon), feat/bookmarks.js (D.bm.bmBox).
// Зовут: feat/select.js ×2, feat/select-3.js ×2.
// Отдаёт D.select: selPlace, selCap, selLayer.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
(() => {
  const D = globalThis.Darhanio;
  const { SEL, signal } = D;
  const sel = D.select.sel; // общее состояние выбора — feat/select.js

  // Слой: полоски над группами и панель выделения (fixed, вне ленты).
  let selLayer = null;
  function selLayerEl() {
    if (selLayer?.isConnected) return selLayer;
    selLayer = document.createElement('div');
    selLayer.className = 'eo-sel-ui';
    document.body.append(selLayer);
    return selLayer;
  }
  function selBtn(text, title, run, icon) {
    const b = document.createElement('button');
    b.type = 'button';
    b.tabIndex = -1;
    if (icon) b.append(D.hv.hvIcon(icon, 14));
    if (text) { const sp = document.createElement('span'); sp.textContent = text; b.append(sp); }
    if (title) b.title = title;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); run(e); });
    return b;
  }
  function selPlace() {
    if (signal.aborted) return;
    // Группы на экране.
    const groups = new Map();
    for (const it of D.select.selList) {
      if (it.na || !it.el.isConnected) continue;
      let g = groups.get(it.group);
      if (!g) groups.set(it.group, (g = []));
      g.push(it);
    }
    /* круг 2: рамка ленты и рамки HTML-окон — только когда есть что ставить (выбор, качаю, наведение на группу):
       без них проход шёл по документу на каждом кадре (lenta-4000 ~1,7 мс), а плашек в обычном кадре нет. */
    const need = sel.on || !!sel.busy || [...groups].some(([g, items]) => items.length >= 2 && sel.hotG === g);
    const s = need ? document.querySelector(D.sync.SYNC_SCROLLER) : null;
    const box = s ? D.bm.bmBox(s) : null;
    // Панель выделения — первой: полоски групп под ней не прячутся.
    const bar = selBar(box);
    if (box && bar) box.t = Math.max(box.t, bar.getBoundingClientRect().bottom + 2);
    let hvRects = null;
    const hvR = () => (hvRects ||= [...document.querySelectorAll('.eo-hv, .eo-hvw')].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height));
    const keep = new Set(), caps = new Map(); // подпись → её строки (selCapLine): многоточие перед плашкой
    for (const [g, items] of groups) {
      if (!box || items.length < 2 || !(sel.on || sel.hotG === g || sel.busy?.g === g)) continue;
      let l = Infinity, t = Infinity, b = -Infinity, rr = -Infinity;
      for (const it of items) { const r = it.el.getBoundingClientRect(); if (r.width) { l = Math.min(l, r.left); t = Math.min(t, r.top); b = Math.max(b, r.bottom); rr = Math.max(rr, r.right); } }
      if (l === Infinity || b < box.t || t > box.b) continue;
      const n = items.length, nOn = items.filter((x) => sel.map.has(x.key)).length;
      const sig = sel.on ? `on${n}:${nOn}` : sel.busy?.g === g ? `busy${sel.busy.done}/${sel.busy.total}` : `off${n}`;
      let p = selLayerEl().querySelector(`:scope > .eo-selg[data-g="${CSS.escape(g)}"]`);
      if (!p) { p = document.createElement('div'); p.className = 'eo-selg'; p.dataset.g = g; selLayerEl().append(p); }
      if (p.eoSig !== sig) {
        p.eoSig = sig;
        p.replaceChildren();
        if (sel.on) {
          const all = nOn === n;
          p.append(selBtn(all ? D.t(`Снять все (${n})`, `Deselect all (${n})`) : D.t(`Выбрать все (${n})`, `Select all (${n})`), all ? D.t('Снять выбор с этой группы', 'Deselect this group') : D.t('Выбрать все файлы этой группы', 'Select all files in this group'), () => {
            for (const x of D.select.selList) if (x.group === g && !x.na) D.select.selSet(x.el, !all);
          }, all ? null : 'check'));
        } else if (sel.busy?.g === g) {
          p.append(selBtn(D.t(`Качаю ${sel.busy.done}/${sel.busy.total}`, `Downloading ${sel.busy.done}/${sel.busy.total}`), D.t('Отменить (Esc)', 'Cancel (Esc)'), () => sel.busy?.ac.abort(), 'close'));
        } else {
          p.append(
            selBtn(D.t(`Скачать все (${n})`, `Download all (${n})`), D.t('Скачать все файлы группы одним ZIP-архивом', 'Download the whole group as one ZIP'), () => D.select.selZip(D.select.selList.filter((x) => x.group === g && !x.na).map(({ el, ...x }) => x), g), 'download'),
            selBtn(D.t('Выбрать', 'Select'), D.t('Выбрать файлы — нажатием по карточкам; долгое нажатие тоже включает выбор', 'Select files by clicking cards; a long press also starts selecting'), () => { D.select.selEnter(); sel.hotG = g; selPlace(); }, 'check'),
          );
        }
      }
      keep.add(p);
      if (p.hidden) p.hidden = false; // скрытая — размер 0: мерим показанной (кадр ещё не нарисован)
      /* круг 3. Круг 1 — над группой по правому краю колонки текста: закрывала
         подпись; круг 2 (17:09) — в верхней полосе карточек: закрывала картинки. Теперь у всех групп (картинки, ролики,
         файлы) — в строке подписи (абзац или заголовок прямо над рядом, selCap): по высоте — посередине её последней
         строки, правый край — правый край группы (у файлов — с нашей ↓). Подпись под плашку не лезет: пока плашка видна,
         последняя строка кончается многоточием за SEL_CAP_GAP до неё (selCapLine; строк столько же — лента не прыгает).
         Подписи нет (у скринов человека — всегда: его текст под ними) — у ряда своя строка сверху (data-eo-gtop, selSync).
         Строка ушла под шапку — плашки нет: на картинки она не ложится никогда. Места мало — одни значки; и так не
         входит — не показываем (выбрать — пунктом меню карточки или долгим нажатием). */
      const cont = D.select.selContOf.get(items[0].el);
      const cap = items[0].um ? null : selCap(items[0].el);
      let right = rr;
      for (const d of cont?.querySelectorAll('.eo-dl') || []) { const r = d.getBoundingClientRect(); if (r.width) right = Math.max(right, r.right); }
      right = Math.min(right, box.r - 4);
      const cr = cap?.getBoundingClientRect();
      const left = Math.max(box.l + 4, cr ? Math.min(l, cr.left) : l);
      p.toggleAttribute('data-compact', false);
      let pr = p.getBoundingClientRect();
      // Последняя строка подписи под многоточием уже половины подписи — тоже одни значки (узкая колонка: подпись важнее).
      const squeezed = () => cap && right - pr.width - SEL_CAP_GAP - cr.left < cr.width / 2 && selCapLine(cap, cr, right - pr.width).r > 0;
      if (pr.width > right - left || squeezed()) { p.toggleAttribute('data-compact', true); pr = p.getBoundingClientRect(); }
      if (pr.width > right - left) { p.hidden = true; continue; }
      const x = right - pr.width;
      let top, m = null;
      if (cap) {
        m = selCapLine(cap, cr, x);
        top = Math.min(cr.top + (m.lt + m.lb - pr.height) / 2, t - pr.height - 4);
      } else {
        const ct = cont.getBoundingClientRect().top;
        top = t - ct >= pr.height + 4 ? ct + (t - ct - pr.height) / 2 : t - pr.height - 4;
      }
      if (top < box.t + 2 || top + pr.height > box.b) { p.hidden = true; continue; }
      // под открытым просмотром файла или его окном плашку не показывать — она стояла бы поверх файла.
      if (hvR().some((r) => x < r.right && x + pr.width > r.left && top < r.bottom && top + pr.height > r.top)) { p.hidden = true; continue; }
      if (m?.r) caps.set(cap, m);
      const lx = `${Math.round(x)}px`;
      const ty = `${Math.round(top)}px`;
      if (p.style.left !== lx) p.style.left = lx;
      if (p.style.top !== ty) p.style.top = ty;
    }
    for (const p of selLayer?.querySelectorAll(':scope > .eo-selg') || []) if (!keep.has(p)) p.remove();
    for (const [c, m] of caps) {
      for (const [k, v] of [['n', String(m.n)], ['r', `${m.r}px`], ['t', `${Math.floor(m.lt)}px`], ['h', `${Math.ceil(m.lb)}px`]]) {
        if (c.style.getPropertyValue(`--eo-gcap-${k}`) !== v) c.style.setProperty(`--eo-gcap-${k}`, v);
      }
      if (!c.hasAttribute('data-eo-gcap')) c.setAttribute('data-eo-gcap', '');
    }
    for (const c of selCapsOn) if (!caps.has(c)) selCapOff(c);
    selCapsOn = new Set(caps.keys());
  }
  /* Подпись группы Claude (круг 3) — абзац или заголовок прямо над первой карточкой: последний блок соседа
     выше (карточка первая в ряду или обёртке — сосед ряда, но не выше сообщения). */
  const SEL_CAP = 'p, h1, h2, h3, h4, h5, h6';
  function selCap(el) {
    let n = el;
    while (!n.previousElementSibling && n.parentElement && !n.parentElement.matches(`${D.sync.SYNC_ROW}, ${SEL.msgRow}, ${SEL.msg}`)) n = n.parentElement;
    let c = n.previousElementSibling;
    while (c && !c.matches(SEL_CAP) && c.lastElementChild) c = c.lastElementChild;
    return c?.matches(SEL_CAP) ? c : null;
  }
  /* Строки подписи без многоточия: верх и низ последней строки (от верха подписи), их число и правый край последней.
     Край заходит за SEL_CAP_GAP до плашки — r: ширина обтекания справа в последней строке, чтобы она кончилась
     многоточием перед плашкой. При той же ширине шрифт и межстрочный тоже меняют переносы и высоту последней строки. */
  const SEL_CAP_GAP = 12;
  const selCapMemo = new WeakMap();
  let selCapsOn = new Set();
  function selCapLine(cap, cr, x) {
    const s = getComputedStyle(cap);
    const key = `${Math.round(cr.width)}:${Math.round(x - cr.left)}:${cap.textContent.length}:${s.fontFamily}:${s.fontSize}:${s.lineHeight}`;
    let m = selCapMemo.get(cap);
    if (m?.key === key) return m;
    const on = cap.hasAttribute('data-eo-gcap');
    if (on) cap.removeAttribute('data-eo-gcap');
    const rg = document.createRange();
    rg.selectNodeContents(cap);
    const rs = [...rg.getClientRects()].filter((r) => r.width && r.height).sort((a, b) => a.top - b.top);
    let n = 0, lt = 0, lb = cr.height + cr.top, lr = 0;
    for (const r of rs) {
      if (!n || r.top >= (lt + lb) / 2) { n++; lt = r.top; lb = r.bottom; lr = r.right; }
      else { lt = Math.min(lt, r.top); lb = Math.max(lb, r.bottom); lr = Math.max(lr, r.right); }
    }
    if (on) cap.setAttribute('data-eo-gcap', '');
    m = { key, n, lt: n ? lt - cr.top : 0, lb: lb - cr.top, r: n && lr + SEL_CAP_GAP > x ? Math.ceil(cr.right - x + SEL_CAP_GAP) : 0 };
    selCapMemo.set(cap, m);
    return m;
  }
  function selCapOff(c) {
    c.removeAttribute('data-eo-gcap');
    for (const k of 'nrth') c.style.removeProperty(`--eo-gcap-${k}`);
    if (!c.style.length) c.removeAttribute('style');
  }
  signal.addEventListener('abort', () => {
    for (const c of selCapsOn) selCapOff(c);
    document.querySelectorAll('[data-eo-gtop]').forEach((e) => e.removeAttribute('data-eo-gtop'));
  });
  // Панель выделения — сверху по центру колонки чата, под шапкой (снизу — поле ввода).
  function selBar(box) {
    const want = sel.on || (sel.busy && !sel.busy.g);
    let bar = selLayer?.querySelector(':scope > .eo-selbar');
    if (!want) { bar?.remove(); return null; }
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'eo-selbar';
      bar.setAttribute('role', 'toolbar');
      selLayerEl().append(bar);
      bar.animate([{ opacity: 0, translate: '-50% -6px' }, { opacity: 1, translate: '-50% 0' }], { duration: D.motion(140).duration, easing: 'ease-out' });
    }
    const n = sel.map.size;
    const sig = sel.busy ? `b${sel.busy.done}/${sel.busy.total}` : `n${n}`;
    if (bar.eoSig !== sig) {
      bar.eoSig = sig;
      bar.replaceChildren();
      const lab = document.createElement('span');
      lab.className = 'eo-selbar-n';
      if (sel.busy) {
        lab.textContent = D.t(`Качаю ${sel.busy.done}/${sel.busy.total}`, `Downloading ${sel.busy.done}/${sel.busy.total}`);
        bar.append(lab, selBtn(D.t('Отменить', 'Cancel'), D.t('Отменить (Esc)', 'Cancel (Esc)'), () => sel.busy?.ac.abort(), 'close'));
      } else {
        lab.textContent = n ? D.t(`Выбрано: ${n}`, `Selected: ${n}`) : D.t('Выберите файлы', 'Select files');
        const bs = [
          selBtn('ZIP', D.t('Скачать выбранное одним ZIP-архивом', 'Download selected as one ZIP'), () => D.select.selZip(D.select.selPicked()), 'download'),
          selBtn(D.t('По одной', 'One by one'), D.t('Скачать каждый файл отдельно', 'Download each file separately'), () => D.select.selOne(D.select.selPicked()), 'download'),
          selBtn(D.t('Поделиться', 'Share'), D.t('Telegram, WhatsApp и другие — окно «Поделиться»', 'Telegram, WhatsApp and more — the Share sheet'), () => D.select.selShare(D.select.selPicked()), 'share'),
        ];
        for (const b of bs) b.disabled = !n;
        // «Копировать» — всегда на месте (кнопки не прыгают под мышью), доступна при одном файле.
        const cp = selBtn('', n === 1 ? D.t('Копировать картинку в буфер', 'Copy image') : D.t('Копировать — выберите один файл', 'Copy — select one file'), () => D.select.selCopy(D.select.selPicked()[0]), 'copy');
        cp.disabled = n !== 1;
        cp.setAttribute('aria-label', D.t('Копировать', 'Copy'));
        const all = selBtn(D.t('Все', 'All'), D.t('Выбрать все файлы, что сейчас в ленте (⌘A)', 'Select all files loaded in the chat (⌘A)'), () => { for (const x of D.select.selList) if (!x.na) D.select.selSet(x.el, true); }, 'check');
        const x = selBtn('', D.t('Снять выбор (Esc)', 'Deselect (Esc)'), D.select.selExit, 'close');
        x.className = 'eo-selbar-x';
        x.setAttribute('aria-label', D.t('Снять выбор', 'Deselect'));
        bar.append(lab, ...bs, cp, all, x);
      }
      bar.eoMax = 0;
    }
    // Шире колонки чата — только значки (подписи — в подсказках).
    const maxW = Math.round((box ? box.r - box.l : innerWidth) - 16);
    if (bar.eoMax !== maxW) {
      bar.eoMax = maxW;
      bar.removeAttribute('data-compact');
      if (bar.offsetWidth > maxW) bar.setAttribute('data-compact', '');
    }
    // Над лентой: шапка чата бывает в правой панели (раздел 1) — верх берём у видимой части ленты (bmBox).
    const panel = (D.loop.chatSlot()?.[1] || document.querySelector('.epitaxy-chat-panel'))?.getBoundingClientRect(); // видимая колонка
    const cx = box ? (box.l + box.r) / 2 : panel?.width ? panel.left + panel.width / 2 : innerWidth / 2;
    const top = (box ? box.t : panel?.top || 0) + 8;
    const lx = `${Math.round(cx)}px`, ty = `${Math.round(top)}px`;
    if (bar.style.left !== lx) bar.style.left = lx;
    if (bar.style.top !== ty) bar.style.top = ty;
    return bar;
  }
  Object.defineProperties(D.select, Object.getOwnPropertyDescriptors({
    selPlace, selCap, get selLayer() { return selLayer; },
  }));
})();
