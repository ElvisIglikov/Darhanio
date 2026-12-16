// feat/shot-dubl.js — тот же файл в поле второй раз не кладём: плашка «Этот снимок (файл) уже вложен» у плиток поля.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL, D.early, D.motion, D.signal, D.t, kit/prompt.js (D.prompt.box, D.prompt.aimed),
//   feat/tiles.js (D.tiles.domSid), feat/ovf.js (D.ovf.queued), kit/toast.js (D.ui.toast).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - r26-dubl
//     (снимок: плитки 198 и 199 в поле — одна и та же картинка).
//   - r40-dubl Модуль потерял откат 0.8.466 (к 0.8.385; ночь — ветка noch-1213), вернули. И дыра ночной версии:
//     второй ⌘V раньше 300 мс (стенд: два ⌘V через 250 мс — две плитки) принимался за то же событие и шёл мимо.
//   - «в точности» — по содержимому: SHA-256 байтов, не имя и не размер (у снимков из буфера имя одно — image.png).
//     Сверяем с тем, что в поле сейчас, и с очередью feat/ovf.js: убрали плитку, отправили — её хеш забыт.
//   - любой файл, любым путём человека: ⌘V, перетаскивание, «+» → файл; в пачке дубли (и копии внутри неё) выпадают,
//     остальное ложится как было. Наши же вложения (attachFile: ⌘Z удалённого скрина, окна вместе, «из чата», части
//     очереди feat/ovf.js) — мимо: недоверенный change.
//   - плашка — наша (D.ui.toast) 2 с над плиткой-оригиналом, плитка на миг обведена, как текущая в просмотре.
//   - r41-vlozhen-lozhno: «уже вложен» — только когда такая же плитка стоит в этом поле сейчас (или файл в очереди ovf). Копия
//     внутри той же пачки — выпадает молча: снимок Dictatorik лежит в буфере и файлом, и картинкой PNG тех же байтов,
//     Chrome отдаёт вставке оба — плашка шла на каждый такой ⌘V в пустое поле. Ждущий, чья плитка не встала за TILE мс,
//     — не оригинал. Все файлы — дубли: строки буфера (путь снимка) полю не отдаём.
// Камни:
//   - решить «пустить или погасить» надо сразу, а хеш — асинхронный. Нет в поле, в очереди и в самой пачке файла того
//     же размера (или ещё не посчитанного) — событие не трогаем вовсе. Есть — гасим, считаем хеш и не-дубли отдаём
//     заново тем же событием (со строками буфера: текст и HTML пункта «Вставить»; без файлов — без строк), «+» —
//     заменой списка файлов.
//   - перехват раньше очереди feat/ovf.js (D.early 1002 до её 1003 в core/ns.js): иначе при 20 вложениях очередь забирала
//     повтор раньше проверки и вкладывала его следующим сообщением. Больше LIM (путь файла, раздел 69б) — не читаем.
//   - смена чата, пока считался хеш: вставку не отдаём в чужое поле — отменяем с плашкой; память поля — по чату.
//   - запись пропущенного файла привязана к плитке-экземпляру (первая новая плитка с его именем, не из очереди);
//     ушла плитка — запись снята. Плитка-превью без записи (восстановленная, из другого окна) — хеш её превью
//     (claude.ai кладёт в превью сам файл, стенд 13.12). Не встала за HOLD мс — запись снята.
//   - читаем по одному файлу (пачка 20 × 30 МБ разом — 600 МБ), хеш файла помним (memo) и второй раз не читаем.
//   - пересылка того же события (ovf, окна вместе, перенос броска в поле feat/dock-5.js) несёт те же объекты File:
//     решение по ним уже принято (seen). Новый ⌘V — новые File, даже через 30 мс: его сверяем по байтам.
//   - один ⌘V при открытом просмотре поля приходит двумя событиями с одним timeStamp (стенд 13.12): второму — то же
//     решение. Окно — SAME мс, не 300: два ⌘V человека (и автоповтор клавиши) не ближе.
//   -: поле у каждого чата своё — основного и бокового claude.ai (⌘;, .epitaxy-prompt вне окна чата): память,
//     сверка, вставка заново и плашка — в поле того чата, куда вставили (D.prompt.aimed). Было одно на все поля: снимок
//     из основного поля не пускался в боковой («уже вложен»), бросок на ленту бокового шёл мимо проверки, а пачку без
//     прежней цели отдавали первому полю страницы.
// Проверка: tools/test/unit/dubl-pole.test.js (память поля и решение); стенд — plans/shots/r40-dubl/;
//   docs/resheniya/fajly.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, signal } = D;
  D.SEL.add('pole', {
    dublTile: '.epitaxy-prompt [data-cds-composer-attachments-row] > [data-cds-attachment]', // плитка вложения в поле
    dublRow: '.epitaxy-prompt [data-cds-composer-attachments-row]', // ряд плиток поля
    dublImg: 'img', // превью плитки (blob:)
    dublPick: 'input[type="file"]', // «+» → файл (в поле чата, D.prompt.box)
    dublEd: '[contenteditable="true"]', // редактор поля (в поле чата): цель вставки, если прежней нет
  });
  const HOLD = 15000;
  const SAME = 20;
  const POLL = 300; // мс между взглядами на ряд, пока ждущий не встретил свою плитку
  const TILE = 3000; // мс с вставки: не встала за них плитка — файла в поле нет, повтор не дубль (r41-vlozhen-lozhno)
  const LIM = 30e6; // как BIG_MAX в feat/ovf.js: больше — путём, в поле не ляжет
  const isShot = (f) => /^image\//.test(f.type);

  /* Память поля одного чата: записи { file, size, name, hash, tile, src, at }.
     Пропущенный файл (wait) — file задан, tile пуст, пока не встала его плитка: первая новая плитка с тем же именем, файл
     не в очереди. Плитка-превью без записи — file пуст, size −1, пока не прочли превью (годится в дубли любому размеру;
     решение ждёт хеша), −2 — не прочлось. Запись с плиткой живёт, пока эта плитка в поле; без плитки — HOLD мс. */
  function fieldMap(hold = HOLD) {
    let list = [], sid = null;
    return {
      get size() { return list.length; },
      all: () => list,
      wait(f, now) { const x = { file: f, size: f.size, name: f.name, hash: null, tile: null, src: '', at: now }; list.push(x); return x; },
      // Хеш записи готов: плитка — это и есть ждущий с тем же хешем (встала под другим именем), второй записи не нужно.
      hashed(x, h) {
        if (!list.includes(x) || !h) return;
        x.hash = h;
        const twin = list.find((y) => y !== x && y.hash === h && !!y.tile !== !!x.tile);
        if (twin) list = list.filter((y) => y !== (x.tile ? twin : x));
      },
      // Плитки поля сейчас ({ el, name, src }): ушедшие снять, новые привязать к ждущим; отдаёт новые записи превью.
      sync(tiles, now, cur, queued = []) {
        if (sid !== null && cur !== sid) list = []; // другой чат — другое поле
        sid = cur;
        const on = new Map(tiles.map((t) => [t.el, t]));
        list = list.filter((x) => (x.tile ? on.has(x.tile) : now - x.at <= hold));
        const fresh = [];
        for (const x of list) { // правка скрина: у плитки новый адрес превью — читаем заново
          const t = x.tile && on.get(x.tile);
          if (t && x.src && t.src && t.src !== x.src) { Object.assign(x, { file: null, src: t.src, size: -1, hash: null }); fresh.push(x); }
        }
        const bound = new Set(list.map((x) => x.tile).filter(Boolean));
        for (const t of tiles) {
          if (bound.has(t.el)) continue;
          const x = list.find((y) => !y.tile && y.file && y.name === t.name && !queued.includes(y.file));
          if (x) { x.tile = t.el; x.src = t.src; continue; }
          if (!t.src) continue;
          const y = { file: null, size: -1, name: t.name, hash: null, tile: t.el, src: t.src, at: now };
          list.push(y);
          fresh.push(y);
        }
        return fresh;
      },
      waiting: () => list.some((x) => !x.tile),
      maybe: (size) => list.some((x) => x.size === size || x.size === -1),
      // С тем же хешем — сперва запись с плиткой: она и есть «лежит в поле».
      find: (h) => (h && (list.find((x) => x.hash === h && x.tile) || list.find((x) => x.hash === h))) || null,
      drop: (x) => { list = list.filter((y) => y !== x); },
    };
  }

  /* Решение по пачке, без DOM: env — { tiles, sid, queued, now, hash(file), hashSrc(src) → { size, hash }, poll, sleep(ms) }.
     judge(files, timeStamp) — сразу: 'pass' (не трогать), 'hold' (гасить и ждать sort) или 'held' (то же событие ещё раз,
     решение уже в пути — только гасить); sort(files) — после хеша:
     { keep, dup: [{ x, file }] }, x — запись-оригинал с плиткой в поле сейчас, 'queue' (в очереди ovf) или 'batch'
     (копия в той же пачке: в поле её нет, плашки нет). */
  function dubl(env, map = fieldMap()) {
    const seen = new WeakMap(); // File → 'pass' | 'hold'
    const memo = new WeakMap(); // File → Promise<хеш | null>
    const busy = new Set();
    let chain = Promise.resolve();
    const one = (fn) => { const p = chain.then(fn); chain = p.catch(() => {}); return p; }; // чтения по одному
    const track = (p) => { busy.add(p); p.finally(() => busy.delete(p)); return p; };
    const hashOf = (f) => {
      if (f.size > LIM) return Promise.resolve(null);
      if (!memo.has(f)) memo.set(f, one(() => env.hash(f)).catch(() => null));
      return memo.get(f);
    };
    function scan() {
      for (const x of map.sync(env.tiles(), env.now(), env.sid(), env.queued())) {
        const src = x.src;
        track(one(() => env.hashSrc(src)).then((r) => { if (x.src !== src) return; x.size = r.size; map.hashed(x, r.size > LIM ? null : r.hash); }, () => { if (x.src === src) x.size = -2; }));
      }
    }
    function remember(files) {
      for (const f of files) { const x = map.wait(f, env.now()); track(hashOf(f).then((h) => map.hashed(x, h))); }
      if (files.length) env.poll?.();
    }
    let last = { sig: '', at: -1e9, held: false };
    function judge(files, t) {
      if (files.every((f) => seen.has(f))) return files.some((f) => seen.get(f) === 'hold') ? 'held' : 'pass';
      const sig = files.map((f) => `${f.name}:${f.size}:${f.type}:${f.lastModified}`).join('|');
      if (sig === last.sig && Math.abs(t - last.at) < SAME) return last.held ? 'held' : 'pass';
      scan();
      const q = env.queued(), sizes = new Set();
      let held = false;
      for (const f of files) {
        if (f.size > LIM) continue;
        if (sizes.has(f.size) || map.maybe(f.size) || q.some((g) => g.size === f.size)) held = true;
        sizes.add(f.size);
      }
      last = { sig, at: t, held };
      for (const f of files) seen.set(f, held ? 'hold' : 'pass');
      if (!held) remember(files);
      return held ? 'hold' : 'pass';
    }
    // Оригинал в поле — только плитка, что стоит в этом поле сейчас (r41-vlozhen-lozhno). Ждущий без плитки (второй ⌘V раньше, чем встала первая) — ждём её до TILE мс
    // с его вставки; не встала (вставку не взяли, плитку убрали или отправили раньше взгляда) — запись снята, не дубль.
    async function live(h) {
      for (;;) {
        while (busy.size) await Promise.all([...busy]);
        scan(); // плитку могли убрать, пока считали
        if (busy.size) continue; // новая плитка — сперва её превью
        const x = map.find(h);
        if (!x || x.tile) return x;
        if (env.now() - x.at >= TILE) { map.drop(x); return null; }
        await env.sleep(POLL);
      }
    }
    async function sort(files) {
      const hs = [];
      for (const f of files) hs.push(await hashOf(f));
      const sizes = new Set(files.map((f) => f.size)), qh = new Set();
      for (const g of env.queued()) if (sizes.has(g.size)) qh.add(await hashOf(g));
      const keep = [], dup = [], mine = new Set();
      for (let i = 0; i < files.length; i++) {
        const f = files[i], h = hs[i];
        const x = h && ((mine.has(h) && 'batch') || (await live(h)) || (qh.has(h) && 'queue'));
        if (x) { dup.push({ x, file: !isShot(f) }); continue; }
        keep.push(f);
        seen.set(f, 'pass');
        if (h) mine.add(h);
      }
      remember(keep);
      return { keep, dup };
    }
    return { judge, sort, scan, map };
  }

  const sha = (blob) => blob.arrayBuffer().then((b) => crypto.subtle.digest('SHA-256', b)).then((buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join(''));
  const tileSrc = (t) => {
    const img = t.getAttribute('data-cds') === 'MessageAttachmentsVideo' ? null : t.querySelector(SEL.dublImg);
    return img?.currentSrc || img?.src || '';
  };
  const tileName = (t) => (t.innerText || '').trim().split('\n')[0].trim();
  /* Что отдать полю после проверки: { fire, str } — слать ли событие заново и какие строки буфера в нём. Строки — только с
     файлами: claude.ai, когда во вставке есть файл, кладёт файл, а текст (у снимка Dictatorik — путь к нему) не берёт;
     все файлы — дубли, и текста нет (r41-vlozhen-lozhno). Бросок — всегда, пустым: только он гасит подсветку
     «Перетащите файлы сюда» claude.ai (dragleave она не слушает — стенд 13.12: застряла рамкой на всю ленту). */
  function resend(kind, keep, str) {
    return { fire: keep.length > 0 || kind === 'drop', str: keep.length ? str : [] };
  }
  // О чём сказать плашкой: первый дубль, чей оригинал в поле (плитка или очередь ovf); копия внутри той же пачки — молча:
  // в поле её нет (у снимка Dictatorik в буфере и файл, и его же картинка — Chrome отдаёт вставке оба).
  const shown = (dup) => dup.find((d) => d.x !== 'batch') || null;
  // Поле чата ('main' | 'side', D.prompt.box) и его опора: плитки, ряд, редактор, «+». Боковой чат — свой у каждого чата.
  const inBox = (chat, sel) => [...(D.prompt.box(chat)?.querySelectorAll(sel) || [])];
  const sidOf = (chat) => (chat === 'side' ? `side:${D.tiles.domSid()}` : D.tiles.domSid());
  function watch(chat) {
    let pollT = 0;
    const core = dubl({
      tiles: () => inBox(chat, SEL.dublTile).map((el) => ({ el, name: tileName(el), src: tileSrc(el) })),
      sid: () => sidOf(chat),
      queued: () => (chat === 'main' && D.ovf?.queued?.()) || [], // очередь сверх 20 — только у основного (feat/ovf.js)
      now: () => Date.now(),
      hash: sha,
      hashSrc: (src) => fetch(src).then((r) => r.blob()).then(async (b) => ({ size: b.size, hash: b.size > LIM ? null : await sha(b) })),
      sleep: (ms) => new Promise((ok) => setTimeout(ok, ms)),
      // Ждущие плитку: смотрим ряд, пока не привяжутся (иначе плитку, убранную до следующей вставки, не узнать) — не дольше HOLD.
      poll() {
        if (pollT) return;
        const tick = () => { pollT = 0; if (signal.aborted) return; core.scan(); if (core.map.waiting()) pollT = setTimeout(tick, POLL); };
        pollT = setTimeout(tick, POLL);
      },
    });
    signal.addEventListener('abort', () => clearTimeout(pollT));
    return core;
  }
  const cores = { main: watch('main'), side: watch('side') };
  document.addEventListener('load', (e) => {
    const t = e.target.closest?.(SEL.dublTile);
    if (t) cores[t.closest(SEL.sideChat) ? 'side' : 'main'].scan();
  }, { capture: true, signal });

  function take(e, kind) {
    if (e.eoDubl || signal.aborted) return;
    let files;
    const chat = D.prompt.aimed(e.target, kind); // 'main' | 'side' — поле какого чата
    if (!chat) return; // чужое поле (заметки, наши окна) — не наше (r40-zametki-dubl)
    if (kind === 'change') {
      if (!e.isTrusted) return;
      files = [...(e.target.files || [])];
    } else {
      files = [...((kind === 'paste' ? e.clipboardData : e.dataTransfer)?.files || [])];
    }
    if (!files.length || !D.prompt.box(chat)) return;
    const how = cores[chat].judge(files, e.timeStamp);
    if (how === 'pass') return;
    if (kind !== 'change') e.preventDefault();
    e.stopImmediatePropagation();
    if (how === 'held') return;
    // Строки буфера (текст, HTML пункта «Вставить») — только пока событие идёт: снять до первого await.
    const box = kind === 'paste' ? e.clipboardData : e.dataTransfer;
    const str = kind === 'change' ? [] : [...(box?.types || [])].filter((ty) => ty !== 'Files').map((ty) => [ty, box.getData(ty)]);
    decide(e, kind, files, str, chat, sidOf(chat));
  }
  async function decide(e, kind, files, str, chat, sid) {
    const { keep, dup } = await cores[chat].sort(files);
    if (signal.aborted) return;
    if (sidOf(chat) !== sid) { // чат сменился, пока считали: в чужое поле не кладём
      if (kind === 'change' && e.target.isConnected) e.target.value = '';
      D.ui.toast(D.t('Вставка отменена: открыт другой чат', 'Paste cancelled: another chat is open'), 3000);
      return;
    }
    const out = resend(kind, keep, str);
    const dt = new DataTransfer();
    for (const f of keep) dt.items.add(f);
    for (const [ty, v] of out.str) dt.setData(ty, v);
    if (kind === 'change') {
      const input = e.target.isConnected ? e.target : inBox(chat, SEL.dublPick)[0];
      if (input) {
        input.files = dt.files;
        if (keep.length) {
          const ev = new Event('change', { bubbles: true });
          ev.eoHuman = true; // выбрал человек: большие — путём (раздел 69б, feat/ovf.js)
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(ev);
        } else input.value = '';
      }
    } else {
      const at = e.target.isConnected ? e.target : inBox(chat, SEL.dublEd)[0]; // поле того же чата, не первое на странице
      if (at && out.fire) {
        const ev = kind === 'paste' ? new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })
          : new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY });
        ev.eoDubl = true; // эту пачку уже проверили
        ev.eoHuman = e.isTrusted || !!e.eoHuman; // действие человека: большие — путём (раздел 69б, feat/ovf.js)
        at.dispatchEvent(ev);
      }
    }
    const d = shown(dup);
    if (d) say(d.x, d.file, chat);
  }
  // Плашка над плиткой-оригиналом (нет плитки — над рядом плиток поля этого чата), плитка на миг обведена.
  function say(x, file, chat) {
    const tile = x?.tile?.isConnected ? x.tile : null;
    const rowEl = inBox(chat, SEL.dublRow)[0], near = tile || rowEl;
    const t = D.ui.toast(file ? D.t('Этот файл уже вложен', 'Already attached') : D.t('Этот снимок уже вложен', 'Already attached'), 2000);
    if (!near) return;
    tile?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = near.getBoundingClientRect();
    t.classList.add('eo-toast-near');
    t.getAnimations().forEach((a) => a.cancel()); // появление toast() — снизу по центру, здесь своё
    const M = 8, w = t.offsetWidth, h = t.offsetHeight;
    // По центру над плиткой, но в пределах ряда плиток: у первой плитки плашка не свисает за край поля.
    const cs = rowEl && getComputedStyle(rowEl);
    const row = rowEl?.getBoundingClientRect() || { left: M, right: innerWidth - M };
    const lo = Math.max(M, row.left + (parseFloat(cs?.paddingLeft) || 0)), hi = Math.min(innerWidth - M, row.right - (parseFloat(cs?.paddingRight) || 0)) - w;
    const left = Math.max(lo, Math.min(r.left + r.width / 2 - w / 2, hi));
    const y = r.top - M - h >= M ? r.top - M - h : Math.min(r.bottom + M, innerHeight - M - h);
    t.style.left = `${Math.round(left)}px`;
    t.style.top = `${Math.round(y)}px`;
    t.animate([{ opacity: 0, translate: '0 4px' }, { opacity: 1, translate: '0 0' }], { duration: D.motion(160).duration, easing: 'ease-out' });
    // Обводка — как у текущей плитки в просмотре; на картинке: у самой плитки её закрывает слой карточки (стенд 13.12).
    const ring = { outline: '2px solid var(--eo-media-ink)', outlineOffset: '-2px' };
    (tile?.querySelector(SEL.dublImg) || tile)?.animate([ring, { ...ring, offset: 0.7 }, { outline: '2px solid transparent', outlineOffset: '-2px' }], { duration: 1600, easing: 'ease-out' });
  }
  // 1002 — вне полосы зоны (1050…): раньше очереди feat/ovf.js (1003, core/ns.js), иначе при 20 вложениях она забирает
  // повтор раньше проверки и вкладывает его следующим сообщением (ревью r40-dubl).
  D.early('paste', (e) => take(e, 'paste'), 1002);
  D.early('drop', (e) => take(e, 'drop'), 1002);
  D.early('change', (e) => take(e, 'change'), 1002);
})();
