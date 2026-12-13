// feat/ovf.js — больше 20 вложений — отправка частями; больше 30 МБ — путь файла в поле (69б).
// Пила (tools/pila) из content.js: «69. Больше 20 вложений — отправка частя…».
//
// Разделы: 69. Больше 20 вложений — отправка частями.
// Стили: css/65-files.css.
// Опоры: D.SEL, D.ru, D.signal, D.t, D.unit, feat/html.js (D.hv.hvCwd), feat/header.js (D.header.folderNow),
//   kit/toast.js (D.ui.toast), feat/glass.js (D.glass.promptInsert), feat/sync.js (D.sync.SYNC_ATT),
//   feat/tiles.js (D.tiles.domSid), feat/dock-4.js (D.dock.SEND_BTN).
// Зовут: core/ns.js ×2, feat/shot-dubl.js ×1.
// Отдаёт D.ovf: ovfTake, ovfSent, queued.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - больше 20 вложений — отправка частями: claude.ai
//     берёт в поле не больше 20, лишнее молча теряет.
//   - файл больше 30 МБ — путём в поле, без тоста claude.ai: такие claude.ai не берёт. Порог — 30 000 000
//     байт, чуть ниже: claude.ai считает в своих МБ.
// Камни:
//   - paste, drop и change перехватываются раньше claude.ai (первые слушатели, п. 2.3): окна вместе и claude.ai
//     должны видеть только то, что легло в поле — порядок слушателей не переставлять.
//   - все файлы большие — claude.ai своего drop не видит: подсветку «бросьте сюда» гасим сами.
// Проверка: tools/test/zones/fajly/ (bolshoj.js); подробно — docs/resheniya/fajly.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, signal } = D;

  /* ───────────── 69. Больше 20 вложений — отправка частями ─────────────
     claude.ai берёт в поле не больше 20 вложений, сверх — молча, плитки нет (раздел 57). Пачка, что не влезает
     (вставка, перетаскивание, выбор файлов), — первые до 20 в поле, остальные в свою очередь; очередь видна плитками
     справа в том же ряду поля (✕ на плитке — убрать файл из очереди). Отправил сообщение — следующие до 20 встают в поле сами и уходят
     отдельным сообщением без текста, как только загрузились; и так до конца очереди. Очередь — в памяти вкладки,
     другой чат (не тот, куда ушла первая часть) — сброс с тостом. */
  const OVF_MAX = 20;
  /* ── 69б. Файл больше 30 МБ — путь в поле ──
     claude.ai не берёт вложение больше 30 МБ (тост «превышает лимит в 30 МБ»). Перетаскивание, вставка и выбор файла
     идут сначала сюда: большой файл в поле не пускаем, а вставляем текстом его полный путь на Маке — Claude Code в
     сессии прочтёт с диска (видео .mov — так же). Пути у файла страница не знает (File без path) — ищет фон
     (background.js, 'darhanio:find-file') по имени и размеру в папке чата, Рабочем столе, Загрузках, Фильмах,
     Документах, Изображениях и их папках первого уровня. Не нашёл — имя и подсказка «путь: …», плашка — как взять
     путь (Finder, ⌥⌘C). Порог чуть ниже 30 МиБ: 30 000 000 байт — claude.ai считает в своих МБ. */
  const BIG_MAX = 30e6;
  const mb = (n, ru = D.ru()) => D.unit(Math.round(n / 1e6), ru ? 'МБ' : 'MB'); // ru — язык варианта пары D.t (r21-hvosty3)
  async function bigTake(list) {
    const panel = document.querySelector(SEL.prompt); // cwd — у колонки чата выше поля (fiber.js идёт вверх)
    let cwd = '';
    try { cwd = D.hv?.hvCwd?.(panel) || D.header?.folderNow?.()?.cwd || ''; } catch { cwd = ''; } // папки чата нет — ищем в доме
    const one = list.length === 1 ? D.t(`Файл «${list[0].name}» (${mb(list[0].size, true)})`, `File “${list[0].name}” (${mb(list[0].size, false)})`) : D.t(`Файлы (${list.length}) больше ${mb(30e6, true)}`, `Files (${list.length}) over ${mb(30e6, false)}`);
    D.ui.toast(D.t(`${one} — ищу путь на Маке…`, `${one} — looking for its path on the Mac…`), 2500);
    // Один запрос на всю пачку: фон проходит папки один раз и ищет все имена разом.
    let paths = [];
    try { paths = (await chrome.runtime.sendMessage({ type: 'darhanio:find-file', files: list.map((f) => ({ name: f.name, size: f.size })), cwd }))?.paths || []; } catch { paths = []; } // фон не ответил — путей нет
    if (signal.aborted) return;
    const lines = list.map((f, i) => paths[i] || D.t(`Файл «${f.name}» (${mb(f.size, true)}) — большой, путь: `, `File “${f.name}” (${mb(f.size, false)}) — large, path: `));
    const found = list.filter((f, i) => paths[i]).length;
    const ok = await D.glass?.promptInsert?.(lines.join('\n'));
    if (found === list.length) D.ui.toast(D.t(`${one} — ${ok ? 'в поле его путь: Claude прочтёт с диска' : 'путь не встал в поле'}`, `${one} — ${ok ? 'its path is in the message: Claude will read it from disk' : 'path wasn’t inserted'}`), 3500);
    else D.ui.toast(D.t(`${found ? `Путь нашёл у ${found} из ${list.length}` : `${one}: путь не нашёл`} — в Finder выделите файл, ⌥⌘C и вставьте сюда ⌘V`, `${found ? `Found paths for ${found} of ${list.length}` : `${one}: path not found`} — select the file in Finder, press ⌥⌘C and paste here ⌘V`), 6000);
  }
  const ovf = { files: [], sid: '', sentAt: 0, part: 0, parts: 0, busy: false, el: null, t: 0, tiles: new Map() };
  const ovfTiles = () => document.querySelectorAll(D.sync.SYNC_ATT).length;
  function ovfTake(e, kind) {
    if (e.eoOvf || signal.aborted) return;
    let files;
    if (kind === 'change') {
      if (!e.target.matches?.('.epitaxy-prompt input[type="file"]')) return;
      files = [...(e.target.files || [])];
    } else {
      const t = e.target;
      if (kind === 'drop' && !t.closest?.('.epitaxy-chat-panel')) return;
      if (kind === 'paste' && !t.closest?.('.epitaxy-prompt') && t.closest?.('input, textarea, select, [contenteditable="true"], [contenteditable=""]')) return;
      files = [...((kind === 'paste' ? e.clipboardData : e.dataTransfer)?.files || [])];
    }
    if (!files.length || !document.querySelector(SEL.prompt)) return;
    // Больше 30 МБ — путём, без тоста claude.ai (раздел 69б): большие уходят в bigTake, остальные — дальше как было.
    // Только настоящие действия человека (isTrusted): скрипт страницы не должен узнавать пути файлов дома (ревью).
    const big = e.isTrusted ? files.filter((f) => f.size > BIG_MAX) : [];
    if (big.length) {
      files = files.filter((f) => f.size <= BIG_MAX);
      bigTake(big);
      const rest = new DataTransfer();
      for (const f of files) rest.items.add(f);
      if (kind === 'change') {
        try { e.target.files = rest.files; } catch { e.stopImmediatePropagation(); e.target.value = ''; return; } // список не заменить — не пускаем ничего (большие ушли бы тостом лимита)
        if (!files.length) { e.stopImmediatePropagation(); e.target.value = ''; return; }
      } else {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!files.length) {
          // Все большие: claude.ai своего drop не увидит — гасим его подсветку «бросьте сюда» уходом перетаскивания.
          if (kind === 'drop') e.target.dispatchEvent(new DragEvent('dragleave', { dataTransfer: new DataTransfer(), bubbles: true, cancelable: true }));
          return;
        }
        // Остальные — заново тем же событием: его снова встретит ovfTake (больше 20 — очередь), потом claude.ai.
        const ev = kind === 'paste' ? new ClipboardEvent('paste', { clipboardData: rest, bubbles: true, cancelable: true })
          : new DragEvent('drop', { dataTransfer: rest, bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY });
        e.target.dispatchEvent(ev);
        return;
      }
    }
    const room = ovf.files.length ? 0 : Math.max(0, OVF_MAX - ovfTiles());
    if (files.length <= room) return;
    const keep = files.slice(0, room);
    ovf.files.push(...files.slice(room));
    ovf.sid = D.tiles.domSid();
    const dt = new DataTransfer();
    for (const f of keep) dt.items.add(f);
    if (kind === 'change') {
      try { e.target.files = dt.files; } catch {}
      if (!keep.length) { e.stopImmediatePropagation(); e.target.value = ''; }
    } else {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (keep.length) {
        const ev = kind === 'paste' ? new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })
          : new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY });
        ev.eoOvf = true;
        e.target.dispatchEvent(ev);
      }
    }
    ovfShow();
  }
  // Нажали «Отправить» (кнопка или Enter в поле) — с очередью: дальше части идут сами.
  function ovfSent() {
    if (!ovf.files.length || ovf.busy) return;
    ovf.sentAt = Date.now();
    ovf.part = 1;
    ovf.parts = 1 + Math.ceil(ovf.files.length / OVF_MAX);
    ovfShow();
  }
  const ovfEdEmpty = () => !(document.querySelector(`${SEL.prompt} [contenteditable="true"]`)?.textContent.trim());
  const ovfLoading = () => [...document.querySelectorAll(D.sync.SYNC_ATT)].some((t) => t.matches('[aria-busy="true"], [data-loading], [data-uploading]') || t.querySelector('[role="progressbar"], .animate-spin, [aria-busy="true"]'));
  const ovfSendBtn = () => [...document.querySelectorAll(D.dock.SEND_BTN)].find((b) => /отправ|send/i.test(b.getAttribute('aria-label') || '') || b.type === 'submit') || null;
  // Тот же чат? Первая часть ушла из «Новой сессии» — новый чат получает свой адрес (было 'new') — берём его.
  // WF1 09.12 (Г2 2.9): одна проверка на ovfTick и на ожидание части — раньше ожидание чат не сверяло.
  function ovfSameChat() {
    const sid = D.tiles.domSid();
    if (!sid || !ovf.sid || sid === ovf.sid) return true;
    if (ovf.sentAt && Date.now() - ovf.sentAt < 120000 && ovf.sid === 'new') { ovf.sid = sid; return true; }
    return false;
  }
  const ovfDropChat = (n) => { ovf.files = []; ovf.sentAt = 0; ovfShow(); D.ui.toast(D.t(`Очередь вложений (${n}) сброшена: другой чат`, `Attachment queue (${n}) cleared: different chat`), 3000); };
  async function ovfTick() {
    if (signal.aborted || ovf.busy) return;
    if (!ovf.files.length) { ovfShow(); return; }
    // Другой чат: первая часть ещё не ушла — сброс.
    if (!ovfSameChat()) { ovfDropChat(ovf.files.length); return; }
    if (!ovf.sentAt || ovfTiles() || !ovfEdEmpty()) { ovfShow(); return; }
    // Сообщение ушло (поле пустое) — следующая часть.
    ovf.busy = true;
    try {
      const batch = ovf.files.splice(0, OVF_MAX);
      ovf.part++;
      ovfShow();
      const input = document.querySelector('.epitaxy-prompt input[type="file"]');
      if (!input) throw new Error(D.t('нет поля', 'no message box'));
      const dt = new DataTransfer();
      for (const f of batch) dt.items.add(f);
      input.files = dt.files;
      const ev = new Event('change', { bubbles: true });
      ev.eoOvf = true;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(ev);
      const t0 = Date.now();
      // Ждём плитки и загрузку (до 2 мин), потом кнопку «Отправить».
      /* WF1 09.12 (Г2 2.9): на каждом круге сверяем чат — ушли в другой, пока часть грузилась: «Отправить» не жмём
         (ушло бы в чужой чат), очередь сбрасываем с плашкой. Истекли 2 мин — плашка, а не тишина. end — чем кончилось. */
      let end = 'time';
      while (Date.now() - t0 < 120000) {
        await new Promise((ok) => setTimeout(ok, 400));
        if (signal.aborted) { end = 'abort'; break; }
        if (!ovfSameChat()) { end = 'chat'; break; }
        const btn = ovfSendBtn();
        if (ovfTiles() >= batch.length && !ovfLoading() && btn && !btn.disabled && btn.getAttribute('aria-disabled') !== 'true') {
          await new Promise((ok) => setTimeout(ok, 500));
          if (signal.aborted) { end = 'abort'; break; }
          if (!ovfSameChat()) { end = 'chat'; break; } // полсекунды паузы — тоже успеть уйти в другой чат
          if (!ovfEdEmpty()) { end = 'typing'; break; } // человек начал писать — отправит сам, с текстом
          ovf.sentAt = Date.now();
          btn.click();
          end = 'sent';
          break;
        }
      }
      if (end === 'chat') ovfDropChat(ovf.files.length + batch.length); // часть в поле прежнего чата тоже не ушла
      else if (end === 'time') D.ui.toast(D.t(`Часть ${ovf.part} из ${ovf.parts} не отправилась за 2 мин — отправьте вручную`, `Part ${ovf.part} of ${ovf.parts} wasn’t sent within 2 min — send it manually`), 4000);
      else if (end !== 'abort' && !ovf.files.length) D.ui.toast(D.t(`Отправлено частями: ${ovf.part} из ${ovf.parts}`, `Sent in parts: ${ovf.part} of ${ovf.parts}`), 2500);
    } catch { D.ui.toast(D.t('Следующая часть не встала в поле — добавьте файлы вручную', 'Next part wasn’t added — attach the files manually'), 3000); ovf.files = []; }
    ovf.busy = false;
    ovfShow();
  }
  /* Очередь — плитками справа в ряду вложений поля: плашки «Лимит 20…» больше нет. Плитки — наши (без data-cds-attachment: их не
     считают ovfTiles, номера, раздел 57), того же размера, что родные (раздел 29), ✕ — убрать файл из очереди. Обёртка
     display: contents стоит последней в ряду: claude.ai дописал свою плитку после неё — переставляем. */
  const ovfRow = () => document.querySelector(D.sync.SYNC_ATT)?.parentElement
    || [...document.querySelectorAll('.epitaxy-prompt [data-cds-composer-attachments-row]')].find((r) => !r.querySelector('[data-cds-composer-attachments-row]')) || null;
  function ovfTile(f) {
    const t = document.createElement('div');
    t.className = 'eo-ovf-tile';
    t.title = f.name || D.t('Файл', 'File');
    const url = /^image\//.test(f.type) ? URL.createObjectURL(f) : '';
    const label = () => {
      const s = document.createElement('span');
      s.className = 'eo-ovf-name';
      s.textContent = (/\.([a-z0-9]{1,5})$/i.exec(f.name || '')?.[1] || D.t('файл', 'file')).toUpperCase();
      t.prepend(s);
    };
    if (url) {
      const img = document.createElement('img');
      img.alt = '';
      img.draggable = false;
      img.addEventListener('load', () => {
        const r = img.naturalWidth / img.naturalHeight;
        t.style.setProperty('--eo-ar', r > 1.9 || !r ? '1' : String(Math.max(0.2, Math.round(r * 1000) / 1000))); // как tileShapes
      }, { once: true });
      img.addEventListener('error', () => { img.remove(); label(); }, { once: true });
      img.src = url;
      t.append(img);
    } else label();
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'eo-ovf-x';
    x.title = D.t('Убрать из очереди', 'Remove from queue');
    x.setAttribute('aria-label', x.title);
    x.textContent = '✕';
    x.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const i = ovf.files.indexOf(f);
      if (i >= 0) ovf.files.splice(i, 1);
      ovfShow();
    });
    t.append(x);
    return { t, url };
  }
  function ovfShow() {
    const p = document.querySelector(SEL.prompt);
    const n = ovf.files.length;
    if (!n) { clearInterval(ovf.t); ovf.t = 0; ovf.sentAt = 0; }
    else if (p && !ovf.t) ovf.t = setInterval(ovfTick, 300);
    // Плитки ушедших из очереди (убрали ✕, встали в поле частью, сброс) — прочь.
    for (const [f, v] of ovf.tiles) if (!ovf.files.includes(f)) { v.t.remove(); if (v.url) URL.revokeObjectURL(v.url); ovf.tiles.delete(f); }
    const row = n && p ? ovfRow() : null;
    if (!row) { ovf.el?.remove(); return; }
    if (!ovf.el) { ovf.el = document.createElement('div'); ovf.el.className = 'eo-ovf'; }
    let prev = null;
    for (const f of ovf.files) {
      let v = ovf.tiles.get(f);
      if (!v) ovf.tiles.set(f, v = ovfTile(f));
      if (v.t.previousElementSibling !== prev || v.t.parentNode !== ovf.el) (prev ? prev.after(v.t) : ovf.el.prepend(v.t));
      prev = v.t;
    }
    if (ovf.el.parentNode !== row || row.lastElementChild !== ovf.el) row.append(ovf.el);
  }
  /* WF1 09.12 (Г2 2.9): очередь в памяти этой копии — новая её не получит; молча терять файлы нельзя, говорим плашкой.
     Ловушка: плашка переживает abort только потому, что kit/toast.js (раньше в манифесте) уже убрал свои .eo-toast до
     этого обработчика; новая копия своим первым toast() её уберёт (toast.js, начало toast()) — это допустимо. */
  signal.addEventListener('abort', () => {
    clearInterval(ovf.t); ovf.el?.remove(); for (const v of ovf.tiles.values()) if (v.url) URL.revokeObjectURL(v.url);
    if (ovf.files.length) D.ui.toast(D.t(`Вложения (${ovf.files.length}) не отправлены: Darhanio обновился`, `Attachments (${ovf.files.length}) not sent: Darhanio updated`), 4000);
  });
  D.ovf = {
    ovfTake, ovfSent,
    queued: () => ovf.files.slice(), // файлы в очереди — feat/shot-dubl.js сверяет повтор и с ними
  };
})();
