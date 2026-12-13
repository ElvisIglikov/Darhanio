// kit/prompt.js — поле ввода claude.ai для своих кнопок: положить текст (D.prompt.insert) или файл (D.prompt.attach), узнать, что сообщение отправили (D.prompt.onSent) (Р2.6).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL, D.early, D.signal.
// Зовут: feat/file-nums.js ×2, feat/glass.js ×2, feat/mods-chat.js ×2, feat/folds-ans.js ×2, feat/viewer-6.js ×1,
//   feat/chatday.js ×1.
// Отдаёт D.prompt: field, insert, attach, onSent.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - одна вставка вместо трёх копий (feat/file-nums.js cnInsert, feat/glass.js promptInsert, folds.js ansPut; план
//     распила, п. 3.6): обычный ввод execCommand('insertText') — его снимает ⌘Z, как набранное руками; не лёг —
//     событием paste (claude.ai разбирает его не сразу, поэтому ждём 80 мс).
//     Ничего не отправляем: отправляет человек. Существующих потребителей Р2.6 не переводит — переходят зоны в
//     волне 3.
//   - фокус в поле — с preventScroll: вставка не сдвигает ленту (полигон, «лента на месте»).
//   - gap — разделитель перед вставкой. Пробел — только если перед местом вставки в том же абзаце текст не на пробеле;
//     gap с перевода строки — если абзац до места вставки не пуст и не кончается переводом строки (пробел его не
//     отменяет): номер «К73» дописывается через пробел, промт «Свой» — через пустую строку, в пустое поле — без разделителя.
//   - файл — как выбранный человеком в родном поле выбора файла (input[type=file] + input и change): так его видят и
//     claude.ai, и наши перехваты вложений (feat/ovf.js — очередь сверх 20, feat/sync.js — «Окна вместе»).
//   - «отправили» — одно определение (план распила, п. 3.3): Enter без Shift и без набора IME в самом поле или
//     нажатие кнопки «Отправить» (D.SEL.promptSend = feat/dock-4.js SEND_BTN), как ovfSent в core/ns.js (1004–1005); слушаем ранним перехватом
//     D.early 1009 — до claude.ai, который по Enter очищает поле.
// Камни:
//   - хрупкое в claude.ai: опоры — D.SEL.prompt* (кладёт этот файл): поле — ProseMirror `[contenteditable="true"]` в
//     D.SEL.prompt (на /code без открытой сессии — в первой .epitaxy-prompt), поле файлов — `input[type="file"]` в нём
//     же; пропажу видит сторож (feat/watchdog.js, строка «поле для файлов»). Кнопка «Отправить» — подписи «Отправ» /
//     «Send»; её копия — feat/dock-4.js SEND_BTN: поменялась подпись — править обе, пока зона не перешла.
//   - ProseMirror сам переставляет курсор при фокусе: место вставки (at) выставляем после focus, иначе текст ляжет в
//     начало поля.
//   - onSent срабатывает и на Enter в пустом поле (claude.ai тогда ничего не шлёт), как прежний ovfSent: пустое поле
//     проверяет потребитель. Enter на кнопке внутри .epitaxy-prompt (например «+») — не отправка,
//     Enter на «Отправить» — одна отправка по click, не две. Порядок с ovfSent: он 1004–1005,
//     onSent — 1009, оба до всех слушателей страницы.
//   - insert отвечает true по изменению текста поля: вставка того же текста поверх (at: 'replace') — тоже true.
//     Отказ DOM — false, чтобы кнопка могла предложить буфер. attach подтверждает передачу полю, не загрузку на сервер.
//   - onSent не смотрит isTrusted и клавиши-модификаторы: программный btn.click() (автоотправка очереди вложений,
//     feat/ovf.js) — тоже 'button', Alt+Enter и ⌘/Ctrl+Enter — тоже 'enter'. Потребителю приходит событие e: только
//     руками — проверить e.isTrusted, без модификаторов — e.altKey, e.metaKey, e.ctrlKey. «Отправили» сейчас в четырёх
//     местах, у каждого своё (поведение старых не трогаем):
//       место                            Enter где              isTrusted  ⌘/Ctrl+Enter  Alt+Enter  кнопка
//       ovfSent (core/ns.js, 1004–1005)  только в поле          не смотрит да            да         D.dock.SEND_BTN + ovfSendBtn
//       onSent (здесь, 1009)             только в поле          не смотрит да            да         D.SEL.promptSend
//       daySend (feat/chatday.js)        в .epitaxy-prompt      только да  нет           нет        D.dock.SEND_BTN
//       sentArm (feat/sync.js)           в .epitaxy-prompt      только да  да            нет        D.dock.SEND_BTN
//     Переход зоны на onSent: прежнее поведение зоны держит фильтр в её fn (chatday — e.isTrusted и без модификаторов,
//     sync — e.isTrusted и без Alt, ovf — как есть, ей своя автоотправка нужна). Enter на кнопке внутри
//     .epitaxy-prompt (chatday, sync — считают) onSent не видит: если зоне он нужен — сказать в отчёте, не
//     расширять onSent молча.
// Проверка: tools/test/kit/pole-api/ (вставка: курсор, конец, замена, абзац, лента на месте; файл; Enter, Shift+Enter,
//   кнопка).
// Образец вызова:
//   if (!await D.prompt.insert(`${num}`, { gap: ' ' })) D.ui.toast(D.t('Нет поля ввода', 'No input field'), 1600);
//   await D.prompt.insert(text, { at: 'end', gap: '\n\n' });     // в конец, черновик не трогаем
//   await D.prompt.insert(line, { at: paragraphEl });            // заменить абзац поля (узел внутри поля)
//   D.prompt.attach(blob, 'Рисунок.png');                        // false — файл не добавился
//   const off = D.prompt.onSent((e, how) => { if (e.isTrusted) ... });  // how: 'enter' | 'button'; off() — снять
//   D.prompt.field()                                             // поле (ProseMirror) или null
(() => {
  const D = globalThis.Darhanio;
  const { signal, SEL } = D;
  SEL.add('prompt', {
    promptEd: `${SEL.prompt} [contenteditable="true"]`,
    promptEdAny: '.epitaxy-prompt [contenteditable="true"]',
    promptFile: `${SEL.prompt} input[type="file"]`,
    promptFileAny: '.epitaxy-prompt input[type="file"]',
    promptBlock: 'p, li, pre, blockquote, h1, h2, h3, h4, h5, h6', // абзацы ProseMirror
    // кнопка «Отправить» — та же опора, что feat/dock-4.js SEND_BTN (kit/ не зовёт feat/; зона перейдёт на эту в волне 3)
    promptSend: '.epitaxy-prompt button[aria-label*="Отправ"], .epitaxy-prompt button[aria-label*="Send"], .epitaxy-prompt button[type="submit"]',
  });
  // Поле открытого чата; на /code без сессии чат-панели нет — первое поле страницы.
  const field = () => document.querySelector(SEL.promptEd) ?? document.querySelector(SEL.promptEdAny);
  const fileInput = () => document.querySelector(SEL.promptFile) ?? document.querySelector(SEL.promptFileAny);
  const pause = (ms) => new Promise((done) => setTimeout(done, ms));

  // Место вставки: 'caret' — курсор в поле (нет — конец), 'end' — конец, 'replace' — всё поле, узел внутри поля — он.
  function place(ed, at) {
    const r = document.createRange();
    const sel = getSelection();
    if (at === 'replace') r.selectNodeContents(ed);
    else if (at instanceof Node && at !== ed && ed.contains(at)) r.selectNodeContents(at);
    else if (at === 'caret' && sel.rangeCount && ed.contains(sel.getRangeAt(0).startContainer)) return sel.getRangeAt(0).cloneRange();
    else { r.selectNodeContents(ed); r.collapse(false); }
    return r;
  }
  // Знак перед местом вставки в том же абзаце ('' — абзац пуст до этого места).
  function before(ed, r) {
    const n = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
    const blk = n?.closest?.(SEL.promptBlock);
    const p = document.createRange();
    p.setStart(blk && ed.contains(blk) ? blk : ed, 0);
    p.setEnd(r.startContainer, r.startOffset);
    return p.toString().slice(-1);
  }
  async function insert(text, { at = 'caret', gap = '' } = {}) {
    const ed = field();
    if (!ed || typeof text !== 'string' || !text) return false;
    try {
      ed.focus({ preventScroll: true });
      const r = place(ed, at);
      const prev = r.collapsed && gap ? before(ed, r) : '';
      // gap с перевода строки не нужен в пустом абзаце или сразу после перевода строки, пробел — после любого пробела.
      const need = gap.startsWith('\n') ? prev && prev !== '\n' : prev && !/\s/.test(prev);
      const full = (need ? gap : '') + text;
      const sel = getSelection();
      sel.removeAllRanges(); sel.addRange(r);
      const was = ed.textContent;
      const ok = () => ed.isConnected && !signal.aborted && (ed.textContent !== was || (at === 'replace' && ed.textContent === text));
      try { document.execCommand('insertText', false, full); } catch { /* остаётся paste */ }
      if (ok()) return true;
      if (!ed.isConnected || signal.aborted) return false;
      const d = new DataTransfer();
      d.setData('text/plain', full);
      ed.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }));
      await pause(80);
      // Пока ждали, человек мог сам что-то набрать. Переносы абзацев в textContent не сохраняются.
      const flat = (s) => s.replace(/\s/g, '');
      return ok() && flat(ed.textContent).includes(flat(text));
    } catch { return false; }
  }

  // Blob без имени — «image.png» / «file.pdf» по типу (как «Окна вместе» в feat/sync.js).
  const named = (b, name) => {
    if (b instanceof File && !name) return b;
    const [major, sub] = String(b.type || '').split('/');
    const ext = (sub || 'bin').replace(/\+.*$|^x-/g, '').replace(/^jpeg$/, 'jpg');
    return new File([b], name || b.name || `${major === 'image' ? 'image' : 'file'}.${ext}`, { type: b.type });
  };
  // Файл (или список) — в поле ввода; name — только у одного файла.
  function attach(what, name) {
    const list = (Array.isArray(what) ? what : [what]).filter((b) => b instanceof Blob);
    const input = fileInput();
    if (!input || input.disabled || !list.length) return false;
    try {
      const dt = new DataTransfer();
      for (const b of list) dt.items.add(named(b, list.length === 1 ? name : ''));
      input.files = dt.files;
      if (input.files?.length !== list.length) return false;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    } catch { return false; }
  }

  const sent = new Set();
  const fire = (e, how) => { for (const fn of [...sent]) { try { fn(e, how); } catch (err) { reportError(err); } } };
  D.early('keydown', (e) => {
    if (sent.size && e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.closest?.(SEL.promptEdAny)) fire(e, 'enter');
  }, 1009);
  D.early('click', (e) => { if (sent.size && e.target.closest?.(SEL.promptSend)) fire(e, 'button'); }, 1009);
  function onSent(fn, { signal: own } = {}) {
    if (typeof fn !== 'function') throw new TypeError('D.prompt.onSent(fn)');
    if (own?.aborted || signal.aborted) return () => {};
    sent.add(fn);
    const off = () => {
      sent.delete(fn);
      own?.removeEventListener('abort', off);
      signal.removeEventListener('abort', off);
    };
    own?.addEventListener('abort', off, { once: true });
    signal.addEventListener('abort', off, { once: true });
    return off;
  }

  D.prompt = { field, insert, attach, onSent };
})();
