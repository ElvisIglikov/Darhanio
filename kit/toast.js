// kit/toast.js — плашка и плашка с отменой.
// Пила (tools/pila) из content.js: «16. Картинки поля ввода: просмотр = ред…».
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/38-toast.css.
// Опоры: D.motion, D.signal, D.t.
// Зовут: feat/folds-paint.js ×3, feat/html-tiles-view.js ×2, feat/bookmarks.js ×2, feat/ext-api.js ×2,
//   feat/mods.js ×2, feat/nav-edit.js ×2, kit/win.js ×1, feat/context.js ×1, feat/limits.js ×1, feat/uizoom.js ×1,
//   feat/improve.js ×1, feat/tiles.js ×1, feat/file-nums.js ×1, feat/viewer-2.js ×1, feat/viewer-6.js ×1,
//   feat/viewer-7.js ×1, feat/viewer-8.js ×1, feat/theme-menu.js ×1, feat/themes.js ×1, feat/themes-2.js ×1,
//   feat/glass.js ×1, feat/themes-svoy.js ×1, feat/themes-menu.js ×1, feat/nav-pryzhok.js ×1, feat/html-panel.js ×1,
//   feat/html-menu.js ×1, feat/html-2.js ×1, feat/html-win.js ×1, feat/html-monitor.js ×1, feat/header-3.js ×1,
//   feat/modes.js ×1, feat/imgf.js ×1, feat/rec.js ×1, feat/mic.js ×1, feat/ovf.js ×1, feat/shot-dubl.js ×1,
//   feat/files.js ×1, feat/attach-menu.js ×1, feat/pole-menu.js ×1, feat/video-feed.js ×1, feat/feed-3.js ×1,
//   feat/feed-polya.js ×1, feat/bookmarks-2.js ×1, feat/bookmarks-5.js ×1, feat/chatday.js ×1, feat/ext.js ×1,
//   feat/select.js ×1, feat/select-3.js ×1, feat/mods-chat.js ×1, feat/nav-order.js ×1, feat/nav-notes.js ×1,
//   feat/folds-ans.js ×1.
// Отдаёт D.ui: toast, undoToast, tipFocus, tipMove, tipOf.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - на экране одна плашка: новая сменяет прежнюю (toast снимает .eo-toast), сообщения не копятся стопкой.
//   - undoToast — «Удалено · Отменить» с отсчётом секунд и тающей полоской (5 с): удаление сразу, отмена
//     возвращает; новая плашка сменяет прежнюю, прежнее удаление остаётся. near — место удалённого: плашка рядом, на
//     его уровне, не за краем окна (у закладок справа она вставала далеко внизу по центру).
//   - имена старые — D.ui.toast и D.ui.undoToast; D.toast и D.undo из docs/ARCHITECTURE.md §5 ещё не введены.
// Камни:
//   - near (DOMRect) снимать до удаления: у снятого со страницы элемента прямоугольник нулевой.
//   - при выгрузке расширения (signal) этот файл убирает не только плашки, но и завесы .eo-chat-veil, .eo-switch-veil.
// Проверка: tools/test/zones/zakladki/zakladki.js (плашка «Удалено» у закладки: место, отмена),
//   tools/test/zones/zakladki/prevyu.js (нажатие на плитку плашку не ставит).
// Образец вызова:
//   D.ui.toast('Скопировано', 1500);
//   D.ui.undoToast('Удалено', () => put(back), 5, el.getBoundingClientRect());   // rect — до удаления el
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  function toast(text, ms = 2200) {
    document.querySelector('.eo-toast')?.remove();
    const t = document.createElement('div');
    t.className = 'eo-toast';
    t.textContent = text;
    document.body.append(t);
    t.animate([{ opacity: 0, translate: '-50% 6px' }, { opacity: 1, translate: '-50% 0' }], { duration: D.motion(160).duration, easing: 'ease-out' });
    setTimeout(() => t.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D.motion(250).duration, fill: 'forwards' }).finished.then(() => t.remove(), () => t.remove()), ms);
    return t;
  }
  /* плашка «Удалено · Отменить» с отсчётом секунд и тающей полоской; «Отменить» — вернуть. Новая
     плашка сменяет прежнюю — прежнее удаление остаётся.
     near — место удалённого (DOMRect, снять до удаления): плашка рядом, слева на его уровне (места нет — справа), не за
     краем окна. */
  function undoToast(text, undo, sec = 5, near = null, btn = '') { // btn — своя подпись кнопки («Вернуть»), иначе «Отменить»
    const t = toast(text, sec * 1000);
    t.classList.add('eo-toast-undo');
    t.style.setProperty('--eo-undo-s', `${sec}s`);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'eo-undo-btn';
    b.textContent = btn || D.t('Отменить', 'Undo');
    const n = document.createElement('span');
    n.className = 'eo-undo-n';
    n.textContent = sec;
    t.append(b, n);
    if (near) {
      t.classList.add('eo-toast-near');
      t.getAnimations().forEach((a) => a.cancel()); // появление toast() — снизу по центру, здесь своё
      const M = 8, w = t.offsetWidth, h = t.offsetHeight;
      let x = near.left - M - w;
      if (x < M) x = near.right + M + w <= innerWidth - M ? near.right + M : M;
      x = Math.max(M, Math.min(x, innerWidth - M - w));
      const y = Math.max(M, Math.min(near.top + near.height / 2 - h / 2, innerHeight - M - h));
      t.style.left = `${Math.round(x)}px`;
      t.style.top = `${Math.round(y)}px`;
      t.animate([{ opacity: 0, translate: '6px 0' }, { opacity: 1, translate: '0 0' }], { duration: D.motion(160).duration, easing: 'ease-out' });
    }
    let left = sec;
    const iv = setInterval(() => { left -= 1; if (!t.isConnected || left <= 0) clearInterval(iv); else n.textContent = left; }, 1000);
    for (const ev of ['pointerdown', 'mousedown']) b.addEventListener(ev, (e) => e.stopPropagation());
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      clearInterval(iv);
      t.remove();
      undo();
    });
    return t;
  }
  /* Подсказка наших кнопок — вид и место родной claude.ai (тёмная плашка под кнопкой, по центру, зазор 5 px, через
     ~0,3 с; от подсказки к подсказке — сразу). Системная `title` Chrome — другого вида, через ~1 с: у кнопки вместо
     title — data-eo-tip. Занято снизу (поле ввода, кнопка) — сверху, затем слева, затем справа от кнопки (колонка луп
     и «Файлы чата»: снизу и сверху кнопки, слева меню — подсказка ложилась на номер, r19-znachki2). role="tooltip" не
     ставим: feat/fullview.js двигает родные подсказки по этому признаку. */
  const TIP_HIT = 'a, button, [role="tab"], [role="button"], input, textarea, [contenteditable="true"]';
  let tipEl = null, tipOwn = null, tipBy = null, tipT = 0, tipOff = 0; // tipBy — чья подсказка открыта сейчас
  function tipHide() {
    clearTimeout(tipT);
    if (tipEl) tipOff = performance.now();
    tipEl?.remove();
    tipEl = tipBy = null;
  }
  /* Место подсказки: первое по порядку (снизу, сверху, слева, справа), где она в окне и ни на что не ложится. Свободного
     нет — где закрывает меньше всего соседей, и никогда на свой выпадающий список (own: его кнопки — номера).:
     у «Файлов чата» сверху лупа, слева меню, справа окно HTML или кнопка ленты — подсказка вставала под кнопку прямо
     на первый номер списка. a — прямоугольник кнопки, w × h — подсказки, near — [{ q: прямоугольник, own }], vw × vh — окно. */
  function tipPlace(a, w, h, near, vw, vh) {
    const cl = (x) => Math.max(4, Math.min(x, vw - w - 4)); // у края окна — сдвиг вдоль края, как у родной
    const cx = a.left + a.width / 2;
    const spots = [[cl(cx - w / 2), a.bottom + 5], [cl(cx - w / 2), a.top - 5 - h], [a.left - 5 - w, a.top + (a.height - h) / 2],
      [a.right + 5, a.top + (a.height - h) / 2]];
    const inWin = ([x, y]) => x >= 4 && y >= 4 && x + w <= vw - 4 && y + h <= vh - 4;
    const cover = ([x, y]) => near.reduce((s, { q, own }) => s + (own ? 1e6 : 1)
      * Math.max(0, Math.min(q.right, x + w) - Math.max(q.left, x)) * Math.max(0, Math.min(q.bottom, y + h) - Math.max(q.top, y)), 0);
    return spots.filter(inWin).map((p) => [p, cover(p)]).sort((p, q) => p[1] - q[1])[0]?.[0] || spots[0];
  }
  function tipShow(own) {
    const text = own.getAttribute('data-eo-tip');
    const a = own.getBoundingClientRect();
    if (!text || !own.isConnected || !a.width) return;
    tipEl = document.createElement('div');
    tipEl.className = 'eo-tip';
    tipEl.textContent = text;
    document.body.append(tipEl);
    tipBy = own;
    tipSet(own, a);
  }
  // Место открытой подсказки — от кнопки (tipShow; tipMove — хозяин сдвинулся, а подсказка та же: без нового появления)
  function tipSet(own, a) {
    // спрятанное (visibility: hidden, opacity: 0 — свёрнутый список номеров, превью номера в запасе) место не занимает;
    // кроме своего выпадающего (aria-controls — список номеров «Файлов чата»): выедет через миг под подсказку (r21-hvosty2)
    const pop = own.hasAttribute('aria-controls') ? document.getElementById(own.getAttribute('aria-controls')) : null;
    const near = [...document.querySelectorAll(TIP_HIT)].filter((e) => !e.contains(own) && !own.contains(e))
      .filter((e) => pop?.contains(e) || e.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
      .map((e) => ({ q: e.getBoundingClientRect(), own: !!pop?.contains(e) })).filter(({ q }) => q.width && q.height);
    const [x, y] = tipPlace(a, tipEl.offsetWidth, tipEl.offsetHeight, near, innerWidth, innerHeight);
    tipEl.style.left = `${Math.round(x)}px`;
    tipEl.style.top = `${Math.round(y)}px`;
  }
  // Та же подсказка по фокусу с клавиатуры (свёртки: обрезанная подпись плашки, feat/folds-paint.js); гаснет на blur.
  // под мышью — она и хозяин указателя: уход мыши гасит подсказку, как у обычной (folds-paint автопоказ, Astra 6, важно 1)
  function tipMove(own) { const a = tipBy === own && tipEl && own.isConnected ? own.getBoundingClientRect() : null; if (a?.width) tipSet(own, a); }
  function tipFocus(own) { tipHide(); if (!own) return; if (own.matches(':hover')) tipOwn = own; tipShow(own); }
  addEventListener('pointerover', (e) => {
    const own = e.target instanceof Element ? e.target.closest('[data-eo-tip]') : null;
    if (own === tipOwn) return;
    tipHide();
    tipOwn = own; // после нажатия — без подсказки, пока мышь на кнопке (как у родной)
    if (!own || e.pointerType === 'touch') return;
    tipT = setTimeout(() => tipShow(own), performance.now() - tipOff < 400 ? 0 : 300);
  }, { capture: true, signal });
  addEventListener('pointerout', (e) => { if (!e.relatedTarget) { tipHide(); tipOwn = null; } }, { capture: true, signal });
  for (const t of ['pointerdown', 'keydown', 'wheel', 'blur']) addEventListener(t, tipHide, { capture: true, signal });
  signal.addEventListener('abort', () => document.querySelectorAll('.eo-toast, .eo-tip, .eo-chat-veil, .eo-switch-veil').forEach((x) => x.remove()));
  D.ui = {
    toast, undoToast, tipFocus, tipMove, tipOf: () => tipBy,
  };
})();
