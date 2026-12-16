// kit/drag.js — одна перестановка перетаскиванием для всех списков: порог, ось, метка места, отмена по Esc.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL, D.signal, kit/overlay.js (D.overlay.add, D.overlay.ESC_BUSY).
// Зовут: feat/html-tiles-view.js ×1.
// Отдаёт D.drag: reorder.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Образец вызова (числа — docs/STANDART.md, «Полосы чисел»: Esc перетаскивания — оверлей 2008):
//   const stop = D.drag.reorder(list, {
//     item: ':scope > .eo-row',          // что тянем (по умолчанию — дети list)
//     axis: 'y',                         // 'y' — столбик, 'x' — строка
//     handle: '.eo-grip',                // тянуть только за ручку; нет — за всю строку (кроме полей ввода)
//     threshold: 4,                      // px до начала: короче — обычный щелчок
//     lock: true,                        // первый сдвиг поперёк оси — не перестановка (жест хозяина: потянул вбок — окно)
//     mark: true,                        // линия места; false — только data-eo-drop="before|after" у соседа
//     onDrop: (from, to) => { rows.splice(to, 0, rows.splice(from, 1)[0]); render(); },
//     onCancel: (why) => {},             // 'esc' | 'none' (отпустили на месте) | 'lost' | 'stop'
//     onMove: (from, to, e) => {},       // живое движение: место сменилось во время перетаскивания (to — как в onDrop)
//   });
//   stop();                              // снять: слушатели прочь, идущее перетаскивание — отмена
//   // DOM механизм не двигает: место считает он, порядок меняет потребитель в onDrop (to — номер после вставки).
// Почему так:
//   - одна перестановка вместо трёх (план распила Р2.7): менеджер закладок (feat/bm-manager.js — HTML5 drag, метка
//     data-eo-drop before/after), «Настроить панель» (feat/nav-edit.js — указатель, порог 4 px, место по серединам
//     строк), строки левой панели (feat/nav-2.js). Написан рядом по их образцу; первый потребитель — номера списка
//     «Файлы чата» (feat/html-tiles-view.js); закладки переводит Р3.2, левую панель Р3.3.
//   - lock: у номеров «Файлы чата» то же нажатие вбок выносит файл в плавающее окно (D.hvw.hvTear) — решает
//     первый сдвиг дальше порога: вдоль оси — перестановка, поперёк — нажатие хозяина, без отмены и onCancel.
//   - указатель (pointer), не HTML5 drag: у HTML5 нет порога, своей Esc и метки поверх чужого списка, а картинка
//     перетаскивания у Chrome своя. Родной dragstart на время нажатия гасим: картинки и ссылки в строке не утащат её.
//   - Esc — через D.overlay (docs/STANDART.md, правило 10; — одно поведение у всех): закрывает то, что открыто
//     последним, и перетаскивание поверх меню отменяется первым; меню не закрывается тем же Esc. Фокус в поле D.overlay
//     пропускает — тогда гасим сами своим keydown на захвате, как жест окна (kit/win.js), иначе Esc ушёл бы claude.ai.
//   - место — по серединам строк на экране, без тянущейся (nav-edit): после последней, чья середина выше указателя.
//   - тянущаяся строка тусклая (0.4, как .eo-bmm-row[data-eo-drag]), щелчок после отпускания гасится: иначе строка
//     открылась бы, как от обычного щелчка.
// Камни:
//   - цвет и слой линии — var(--eo-drag-mark, var(--eo-accent, Highlight)) и var(--eo-z-drag, …): своих токенов
//     нет (css/00-tokens.css — r2-tokeny). Highlight — системный цвет выделения, литерала цвета нет.
//   - прокрутки у края нет: длинный список во время перетаскивания крутят колесом — место пересчитывается.
//   - список перерисовали посреди перетаскивания (тянущаяся строка ушла из DOM) — отмена 'lost'; отпускание потеряли
//     (движение без нажатой кнопки) — тоже 'lost', строку не ставим наугад.
//   - D.overlay ниже по манифесту (kit/overlay.js): зовётся только в начале перетаскивания, не при загрузке.
//   - две копии после автообновления: все слушатели — на D.signal, идущее перетаскивание отменяется ('stop').
//   - onMove — только когда место сменилось (и обратно на своё — to === from). Хозяин, что двигает строку сам (строки
//     левой панели), переносит саму тянущуюся строку, а не рисует список заново: ушла из DOM — отмена 'lost'. После
//     onCancel порядок возвращает он же; onDrop и onCancel зовутся как без onMove.
// Проверка: tools/test/kit/drag/ (перестановка вниз и вверх, по оси x, порог, ручка, Esc, Esc с фокусом в поле,
//   Esc поверх меню, щелчок после отпускания, stop()).
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const THRESHOLD = 4; // px — короче обычный щелчок (nav-order)
  const DIM = '0.4';
  const FIELD = D.SEL.field;
  const MARK_CSS = 'position:fixed;pointer-events:none;border-radius:1px;z-index:var(--eo-z-drag, 2147483600);background:var(--eo-drag-mark, var(--eo-accent, Highlight))';
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width || r.height ? r : null; };

  function reorder(box, o = {}) {
    if (!(box instanceof Element)) throw new TypeError('D.drag.reorder(container, { onDrop })');
    const x = o.axis === 'x';
    const th = Number.isFinite(o.threshold) ? o.threshold : THRESHOLD;
    const sel = o.item || ':scope > *';
    const ac = new AbortController();
    let g = null; // идущее нажатие или перетаскивание
    const call = (fn, ...a) => { try { fn?.(...a); } catch (err) { console.error('Darhanio: D.drag', err); } };

    // Место: номер вставки среди остальных строк и где рисовать линию.
    function place(pos, d = g) {
      let to = 0, prev = null;
      d.others.forEach((el, i) => { const r = vis(el); if (r && (x ? r.left + r.width / 2 : r.top + r.height / 2) < pos) { to = i + 1; prev = r; } });
      const nextEl = d.others.slice(to).find(vis);
      const next = nextEl && vis(nextEl);
      return { to, prev, next, nextEl, prevEl: to ? d.others[to - 1] : null };
    }
    function draw(p) {
      for (const el of g.marked) el.removeAttribute('data-eo-drop');
      g.marked = [];
      const at = p.prevEl && vis(p.prevEl) ? [p.prevEl, 'after'] : p.nextEl ? [p.nextEl, 'before'] : null;
      if (at) { at[0].setAttribute('data-eo-drop', at[1]); g.marked.push(at[0]); }
      if (!g.mark) return;
      const a = p.prev, b = p.next, ref = a || b || vis(g.el);
      const edge = a && b ? ((x ? a.right + b.left : a.bottom + b.top) / 2) : a ? (x ? a.right : a.bottom) : b ? (x ? b.left : b.top) : 0;
      const s = g.mark.style;
      if (x) Object.assign(s, { left: `${Math.round(edge - 1)}px`, top: `${Math.round(ref.top)}px`, width: '2px', height: `${Math.round(ref.height)}px` });
      else Object.assign(s, { left: `${Math.round(ref.left)}px`, top: `${Math.round(edge - 1)}px`, width: `${Math.round(ref.width)}px`, height: '2px' });
    }
    function begin() {
      g.on = true;
      g.all = [...box.querySelectorAll(sel)];
      g.from = g.all.indexOf(g.el);
      g.others = g.all.filter((el) => el !== g.el);
      g.marked = [];
      g.to = g.from; // последнее место для onMove
      g.op = [g.el.style.opacity, g.el.style.cursor];
      g.el.style.opacity = DIM;
      g.el.style.cursor = 'grabbing';
      g.el.setAttribute('data-eo-drag', '');
      try { g.el.setPointerCapture(g.id); } catch (err) { console.warn('Darhanio: D.drag — захват мыши', err); }
      getSelection()?.removeAllRanges();
      if (o.mark !== false) { g.mark = document.createElement('div'); g.mark.className = 'eo-drag-mark'; g.mark.style.cssText = MARK_CSS; document.body.append(g.mark); }
      // el — слой из ESC_BUSY, где лежит список (старое меню): Esc отменяет перетаскивание, а не закрывает слой (п. 5.7).
      const d = g;
      g.off = D.overlay.add({ id: 'drag', prio: 2008, el: () => d.el.closest(D.overlay.ESC_BUSY) || d.mark, close: () => finish('esc') });
      // Фокус в поле — D.overlay Esc пропускает: гасим сами (без поля сюда не доходит — D.overlay раньше).
      addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopImmediatePropagation();
        finish('esc');
      }, { capture: true, signal: g.ac.signal });
      addEventListener('selectstart', (e) => e.preventDefault(), { capture: true, signal: g.ac.signal });
    }
    // Конец нажатия: why — 'drop' (отпустили) или причина отмены.
    function finish(why, e) {
      const d = g;
      if (!d) return;
      g = null;
      d.ac.abort();
      if (!d.on) return;
      const p = why === 'drop' && d.el.isConnected ? place(x ? e.clientX : e.clientY, d) : null;
      d.off?.();
      d.mark?.remove();
      for (const el of d.marked) el.removeAttribute('data-eo-drop');
      [d.el.style.opacity, d.el.style.cursor] = d.op;
      d.el.removeAttribute('data-eo-drag');
      try { d.el.releasePointerCapture(d.id); } catch (err) { console.warn('Darhanio: D.drag — захват мыши', err); }
      // Щелчок после отпускания — не щелчок по строке.
      if (why === 'drop') {
        const k = new AbortController();
        addEventListener('click', (ev) => { ev.preventDefault(); ev.stopImmediatePropagation(); k.abort(); }, { capture: true, signal: k.signal });
        setTimeout(() => k.abort());
      }
      if (why === 'drop' && !d.el.isConnected) return call(o.onCancel, 'lost');
      if (p && p.to !== d.from) call(o.onDrop, d.from, p.to);
      else call(o.onCancel, why === 'drop' ? 'none' : why);
    }
    box.addEventListener('pointerdown', (e) => {
      if (g || e.button !== 0 || !e.isPrimary) return;
      // Строка — ближайший к цели предок из списка: closest(sel) не годится, «:scope» в нём — сама цель, а не list.
      const all = new Set(box.querySelectorAll(sel));
      let el = e.target instanceof Element ? e.target : null;
      while (el && el !== box && !all.has(el)) el = el.parentElement;
      if (!el || el === box) return;
      if (o.handle ? !e.target.closest(o.handle) || !el.contains(e.target.closest(o.handle)) : e.target.closest(FIELD)) return;
      g = { el, id: e.pointerId, x0: e.clientX, y0: e.clientY, on: false, ac: new AbortController(), mark: null };
      const sig = g.ac.signal;
      addEventListener('dragstart', (ev) => ev.preventDefault(), { capture: true, signal: sig });
      addEventListener('pointermove', (ev) => {
        if (!g || ev.pointerId !== g.id) return;
        if (ev.buttons === 0) return finish('lost'); // отпускание потеряли (вне окна, перехватил чужой слушатель)
        if (!g.on) {
          const along = Math.abs(x ? ev.clientX - g.x0 : ev.clientY - g.y0);
          if (!o.lock && along < th) return;
          if (o.lock) {
            // решает первый сдвиг дальше порога (больший из двух): поперёк оси — нажатие не наше, молча отпускаем.
            const across = Math.abs(x ? ev.clientY - g.y0 : ev.clientX - g.x0);
            if (Math.max(along, across) < th) return;
            if (across > along) return finish('none');
          }
          begin();
        }
        if (!g.el.isConnected) return finish('lost');
        const p = place(x ? ev.clientX : ev.clientY);
        draw(p);
        if (o.onMove && p.to !== g.to) { g.to = p.to; call(o.onMove, g.from, p.to, ev); }
      }, { capture: true, signal: sig });
      addEventListener('pointerup', (ev) => { if (g && ev.pointerId === g.id) finish('drop', ev); }, { capture: true, signal: sig });
      addEventListener('pointercancel', (ev) => { if (g && ev.pointerId === g.id) finish('lost'); }, { capture: true, signal: sig });
    }, { signal: ac.signal });
    const stop = () => { if (g) finish('stop'); ac.abort(); };
    signal.addEventListener('abort', stop, { signal: ac.signal });
    return stop;
  }
  D.drag = { reorder };
})();
