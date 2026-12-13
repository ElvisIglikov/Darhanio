// feat/shot-dubl.js — тот же снимок в поле второй раз не кладём: плашка «Этот снимок уже вложен» у плиток поля.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL, D.early, D.motion, D.signal, D.t, kit/toast.js (D.ui.toast).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - r26-dubl
//     (снимок: плитки 198 и 199 в поле — одна и та же картинка).
//   - «в точности» — по содержимому: SHA-256 байтов картинки, не имя и не размер (у снимков из буфера имя одно —
//     image.png). Сверяем только с тем, что в поле сейчас: убрали плитку, отправили — её хеш забыт.
//   - ⌘V, перетаскивание и «+» → файл (настоящий выбор человека); в пачке дубли выпадают, остальное ложится как было.
//     Наши же вложения (attachFile: ⌘Z удалённого скрина, окна вместе, «из чата») — мимо: они не вставка человека.
//   - плашка — наша (D.ui.toast) 2 с над плиткой-оригиналом, плитка на миг обведена, как текущая в просмотре.
// Камни:
//   - решить «пустить или погасить» надо сразу, а хеш — асинхронный. Нет в поле картинки того же размера (или ещё не
//     посчитанной) — событие не трогаем вовсе. Есть — гасим, считаем хеш и не-дубли отдаём заново тем же событием
//     (как feat/ovf.js; оно снова проходит ovf и доходит до claude.ai и окон вместе), «+» — заменой списка файлов.
//   - хеш плитки — по её превью (blob:): claude.ai кладёт в превью сам файл (стенд 13.12: те же байты). Пропущенный
//     в поле снимок ждёт свою плитку HOLD мс (второй ⌘V подряд — раньше, чем плитка встала).
//   - один ⌘V при открытом просмотре поля приходит двумя событиями (feat/sync-prompt.js): второму — то же решение.
// Проверка: tools/test/unit/dubl-pole.test.js (карта хешей); стенд — plans/shots/r26-dubl/itog.md; docs/resheniya/fajly.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, signal } = D;
  D.SEL.add('pole', {
    dublTile: '.epitaxy-prompt [data-cds-composer-attachments-row] > [data-cds-attachment]', // плитка вложения в поле
    dublRow: '.epitaxy-prompt [data-cds-composer-attachments-row]', // ряд плиток поля
    dublImg: 'img', // превью плитки (blob:)
    dublPick: '.epitaxy-prompt input[type="file"]', // «+» → файл
    dublDrop: '.epitaxy-chat-panel', // куда бросают файлы (как feat/ovf.js)
    dublIn: '.epitaxy-prompt', // вставка в поле ввода
    dublOther: 'input, textarea, select, [contenteditable="true"], [contenteditable=""]', // чужое поле — его вставка
    dublEd: '.epitaxy-prompt [contenteditable="true"]', // редактор поля: цель вставки, если прежней нет
  });
  const HOLD = 15000;

  /* Карта хешей поля: ключ — адрес превью плитки (blob:…) или «wait:N» — снимок пропущен в поле, плитки ещё нет;
     значение — { size, hash, at }. Пока хеш считается — hash null; размер превью ещё не знаем — size −1 (такая запись
     годится в дубли любому размеру, решение ждёт хеша). */
  function hashMap(hold = HOLD) {
    const m = new Map();
    let n = 0;
    return {
      has: (k) => m.has(k),
      put(k, size, hash = null, at = m.get(k)?.at || 0) { m.set(k, { size, hash, at }); return k; },
      wait(size, hash, now) { return this.put(`wait:${++n}`, size, hash, now); },
      // В поле сейчас эти плитки (адреса): прочие адреса забыть; ждущий — пока его плитка не встала и не вышел срок.
      keep(keys, now) {
        const on = new Set();
        for (const [k, v] of m) if (keys.has(k) && v.hash) on.add(v.hash);
        for (const [k, v] of m) if (k.startsWith('wait:') ? now - v.at > hold || (v.hash && on.has(v.hash)) : !keys.has(k)) m.delete(k);
      },
      maybe: (size) => [...m.values()].some((v) => v.size === size || v.size === -1),
      find(hash) { for (const [k, v] of m) if (hash && v.hash === hash) return k; return null; },
      get size() { return m.size; },
    };
  }
  const map = hashMap();
  const busy = new Set();
  const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const sha = (blob) => blob.arrayBuffer().then((b) => crypto.subtle.digest('SHA-256', b)).then(hex);
  const track = (p) => { busy.add(p); p.finally(() => busy.delete(p)); return p; };
  const isShot = (f) => /^image\//.test(f.type);
  const tileSrc = (t) => {
    const img = t.getAttribute('data-cds') === 'MessageAttachmentsVideo' ? null : t.querySelector(SEL.dublImg);
    return img?.currentSrc || img?.src || '';
  };
  // Плитки поля → карта: новые превью считаем, ушедших забываем.
  function scan() {
    const keys = new Set();
    for (const t of document.querySelectorAll(SEL.dublTile)) {
      const src = tileSrc(t);
      if (!src) continue;
      keys.add(src);
      if (map.has(src)) continue;
      map.put(src, -1);
      // Плитку могли убрать, пока читали, — забытое не возвращаем; не прочлась — в дубли не годится (−2).
      track(fetch(src).then((r) => r.blob()).then(async (b) => { const h = await sha(b); if (map.has(src)) map.put(src, b.size, h); })
        .catch(() => { if (map.has(src)) map.put(src, -2); }));
    }
    map.keep(keys, Date.now());
  }
  document.addEventListener('load', (e) => { if (e.target.closest?.(SEL.dublTile)) scan(); }, { capture: true, signal });
  function remember(f) {
    const k = map.wait(f.size, null, Date.now());
    track(sha(f).then((h) => { if (map.has(k)) map.put(k, f.size, h); }, () => {}));
  }

  let last = { sig: '', at: -1e9, held: false };
  function take(e, kind) {
    if (e.eoDubl || signal.aborted) return;
    let files;
    if (kind === 'change') {
      if (!e.isTrusted || !e.target.matches?.(SEL.dublPick)) return;
      files = [...(e.target.files || [])];
    } else {
      const t = e.target;
      if (kind === 'drop' && !t.closest?.(SEL.dublDrop)) return;
      if (kind === 'paste' && !t.closest?.(SEL.dublIn) && t.closest?.(SEL.dublOther)) return;
      files = [...((kind === 'paste' ? e.clipboardData : e.dataTransfer)?.files || [])];
    }
    const shots = files.filter(isShot);
    if (!shots.length || !document.querySelector(SEL.prompt)) return;
    const sig = files.map((f) => `${f.name}:${f.size}:${f.type}`).join('|');
    if (sig === last.sig && e.timeStamp - last.at < 300) { if (last.held) hold(e, kind); return; }
    scan();
    const held = shots.some((f) => map.maybe(f.size));
    last = { sig, at: e.timeStamp, held };
    if (!held) { shots.forEach(remember); return; }
    hold(e, kind);
    decide(e, kind, files);
  }
  function hold(e, kind) {
    if (kind !== 'change') e.preventDefault();
    e.stopImmediatePropagation();
  }
  async function decide(e, kind, files) {
    const hs = await Promise.all(files.map((f) => (isShot(f) ? sha(f).catch(() => null) : null)));
    while (busy.size) await Promise.all([...busy]);
    if (signal.aborted) return;
    scan(); // плитку могли убрать, пока считали
    const keep = [], dup = [];
    files.forEach((f, i) => {
      const k = map.find(hs[i]);
      if (k) dup.push(k);
      else { keep.push(f); if (hs[i]) map.wait(f.size, hs[i], Date.now()); }
    });
    const dt = new DataTransfer();
    for (const f of keep) dt.items.add(f);
    const at = e.target.isConnected ? e.target : document.querySelector(SEL.dublEd);
    if (kind === 'change') {
      const input = e.target;
      input.files = dt.files;
      if (keep.length) { input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); }
      else input.value = '';
    } else if ((keep.length || kind === 'drop') && at) {
      // Все дубли — drop всё равно отдаём, пустым: только он гасит подсветку «Перетащите файлы сюда» claude.ai
      // (dragleave она не слушает — стенд 13.12: застряла рамкой на всю ленту).
      const ev = kind === 'paste' ? new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })
        : new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY });
      ev.eoDubl = true;
      at.dispatchEvent(ev);
    }
    if (dup.length) say(dup[0]);
  }
  // Плашка над плиткой-оригиналом (нет плитки — над рядом плиток), плитка на миг обведена.
  function say(k) {
    const tile = [...document.querySelectorAll(SEL.dublTile)].find((t) => tileSrc(t) === k);
    const near = tile || document.querySelector(SEL.dublRow);
    const t = D.ui.toast(D.t('Этот снимок уже вложен', 'Already attached'), 2000);
    if (!near) return;
    tile?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = near.getBoundingClientRect();
    t.classList.add('eo-toast-near');
    t.getAnimations().forEach((a) => a.cancel()); // появление toast() — снизу по центру, здесь своё
    const M = 8, w = t.offsetWidth, h = t.offsetHeight;
    // По центру над плиткой, но в пределах ряда плиток: у первой плитки плашка не свисает за край поля.
    const rowEl = document.querySelector(SEL.dublRow), cs = rowEl && getComputedStyle(rowEl);
    const row = rowEl?.getBoundingClientRect() || { left: M, right: innerWidth - M };
    const lo = Math.max(M, row.left + (parseFloat(cs?.paddingLeft) || 0)), hi = Math.min(innerWidth - M, row.right - (parseFloat(cs?.paddingRight) || 0)) - w;
    const x = Math.max(lo, Math.min(r.left + r.width / 2 - w / 2, hi));
    const y = r.top - M - h >= M ? r.top - M - h : Math.min(r.bottom + M, innerHeight - M - h);
    t.style.left = `${Math.round(x)}px`;
    t.style.top = `${Math.round(y)}px`;
    t.animate([{ opacity: 0, translate: '0 4px' }, { opacity: 1, translate: '0 0' }], { duration: D.motion(160).duration, easing: 'ease-out' });
    // Обводка — как у текущей плитки в просмотре; на картинке: у самой плитки её закрывает слой карточки (стенд 13.12).
    const ring = { outline: '2px solid var(--eo-media-ink)', outlineOffset: '-2px' };
    (tile?.querySelector(SEL.dublImg) || tile)?.animate([ring, { ...ring, offset: 0.7 }, { outline: '2px solid transparent', outlineOffset: '-2px' }], { duration: 1600, easing: 'ease-out' });
  }
  D.early('paste', (e) => take(e, 'paste'), 1080);
  D.early('drop', (e) => take(e, 'drop'), 1080);
  D.early('change', (e) => take(e, 'change'), 1080);
})();
