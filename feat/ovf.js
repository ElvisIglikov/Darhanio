// feat/ovf.js — больше 20 вложений — отправка частями; больше 30 МБ — путь файла в поле (69б).
// Пила (tools/pila) из content.js: «69. Больше 20 вложений — отправка частя…».
//
// Разделы: 69. Больше 20 вложений — отправка частями.
// Стили: css/65-files.css.
// Опоры: D.SEL, D.on, D.ru, D.shown, D.signal, D.t, D.unit, feat/html.js (D.hv.hvCwd, D.hv.HV_ERR),
//   kit/prompt.js (D.prompt.box, D.prompt.aimed), feat/fullview.js (D.fullview.pmin, D.fullview.setPmin),
//   feat/tiles.js (D.tiles.domSid), kit/toast.js (D.ui.toast), feat/header.js (D.header.folderNow),
//   feat/context.js (D.context.sessionId), feat/glass.js (D.glass.promptInsert), feat/sync.js (D.sync.SYNC_ATT),
//   feat/dock-4.js (D.dock.SEND_BTN).
// Зовут: core/ns.js ×2, feat/tiles.js ×1, feat/shot-dubl.js ×1.
// Отдаёт D.ovf: ovfTake, ovfSent, ovfRemove, queued.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - больше 20 вложений — отправка частями: claude.ai
//     берёт в поле не больше 20, лишнее молча теряет.
//   - файл больше 30 МБ — путём в поле, без тоста claude.ai: такие claude.ai не берёт. Порог — 30 000 000
//     байт, чуть ниже: claude.ai считает в своих МБ. Исключение — снимок из буфера (r-d-input): на диске его
//     может не быть, в поле кладём уменьшенную копию; снимок с путём рядом (Finder, Диктатор) — только файлом.
// Камни:
//   - paste, drop и change перехватываются раньше claude.ai (первые слушатели, п. 2.3): окна вместе и claude.ai
//     должны видеть только то, что легло в поле — порядок слушателей не переставлять.
//   - все файлы большие или очередь — drop claude.ai отдаём пустым: иначе его подсветка «бросьте сюда» застревает.
//   - за полсекунды до щелчка «Отправить» может стать «Стоп» на том же узле с type="submit".
//   - боковой чат claude.ai (⌘;, своё поле .epitaxy-prompt): большой файл — путём в его поле; очереди сверх 20 у
//     него нет (части отправляет «Отправить» основного) — лишнее решает claude.ai. Плитки и поле очереди — только
//     основного (D.prompt.box()): плитки бокового в счёт 20 не идут.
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
  /* r-d-input (перенос 0.8.445 после отката 0.8.466): Finder и Диктатор могут дать один снимок сразу файлом и
     путём. Без файла ничего с диска не читаем. Подпись к картинке, ссылку на сайт и фрагмент документа оставляем редактору. */
  const hasImage = (files) => files.some((f) => f.size && f.type.startsWith('image/'));
  function shotPaths(data, files) {
    if (!hasImage(files)) return false;
    const text = data.getData('text/plain').trim() || data.getData('text/uri-list').replace(/^#.*$/gm, '').trim();
    if (!text) return false;
    return text.split(/[\r\n]+/).every((line) => {
      let path = line.trim().replace(/^(['"])(.*)\1$/, '$2').replace(/\\ /g, ' ');
      if (/^file:\/\//i.test(path)) {
        try { path = decodeURIComponent(new URL(path).pathname); } catch { return false; }
      }
      // Одно имя («снимок.png») может быть подписью, даже если совпало с именем файла.
      return /^(?:\/(?!\/)|~\/|[a-z]:[\\/])/i.test(path) && /\.(png|jpe?g|webp|gif|tiff?|heic|bmp|avif)$/i.test(path);
    });
  }
  const bigShot = (f) => f.size > BIG_MAX && /^image\/(png|jpeg|webp)$/.test(f.type);
  async function smallShot(file) {
    const img = await createImageBitmap(file);
    try {
      // 4,5 Мп даже в RGBA — 18 МБ, с запасом под лимит «Окон вместе» (20 МБ).
      const k = Math.min(1, Math.sqrt(4.5e6 / (img.width * img.height)));
      const c = new OffscreenCanvas(Math.max(1, Math.floor(img.width * k)), Math.max(1, Math.floor(img.height * k)));
      const ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const blob = await c.convertToBlob({ type: 'image/png' });
      if (!blob.size || blob.size > BIG_MAX) throw new Error('PNG');
      return new File([blob], (file.name || 'image').replace(/\.\w+$/, '') + '.png', { type: blob.type });
    } finally { img.close(); }
  }
  // Повторную вставку файлов снова встретит ovfTake (лимит 20), затем «Окна вместе» и claude.ai.
  async function pasteFiles(target, files, caption) {
    const sid = D.tiles.domSid();
    const dt = new DataTransfer();
    // У большого снимка бывает и обычная подпись. Буфер читается только до первого await.
    if (caption) for (const type of ['text/plain', 'text/html', 'text/uri-list']) {
      const value = caption.getData(type);
      if (value) dt.setData(type, value);
    }
    for (const f of files) {
      if (!bigShot(f)) { dt.items.add(f); continue; }
      try { dt.items.add(await smallShot(f)); }
      catch { if (!signal.aborted) D.ui.toast(D.t('Не удалось уменьшить снимок', 'Could not resize screenshot'), 3000); }
      if (signal.aborted || !target.isConnected || sid !== D.tiles.domSid()) return;
    }
    if (dt.files.length) target.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }
  async function bigTake(list, chat) {
    const panel = document.querySelector(SEL.prompt); // cwd — у колонки чата выше поля (fiber.js идёт вверх)
    const sid = D.tiles.domSid(), path = location.pathname;
    let cwd = '';
    try { cwd = D.hv?.hvCwd?.(panel) || D.header?.folderNow?.()?.cwd || ''; } catch { cwd = ''; } // папки чата нет — ищем в доме
    const single = list.length === 1;
    const [ru, en] = single
      ? [`Файл «${list[0].name}» (${mb(list[0].size, true)})`, `File “${list[0].name}” (${mb(list[0].size, false)})`]
      : [`Файлы (${list.length}) больше ${mb(BIG_MAX, true)}`, `Files (${list.length}) over ${mb(BIG_MAX, false)}`];
    D.ui.toast(D.t(`${ru} — ищу ${single ? 'путь' : 'пути'} на Маке…`, `${en} — looking for ${single ? 'its path' : 'paths'} on the Mac…`), 2500);
    // Один запрос на всю пачку: фон проходит папки один раз и ищет все имена разом.
    let res;
    try { res = await chrome.runtime.sendMessage({ type: 'darhanio:find-file', files: list.map((f) => ({ name: f.name, size: f.size })), cwd }); }
    catch { res = null; }
    if (signal.aborted) return;
    if (D.tiles.domSid() !== sid || sid !== (D.context.sessionId() || 'new') || path !== location.pathname) return D.ui.toast(D.t('Чат сменился. Добавьте файл заново в нужном чате', 'Chat changed. Add the file again in the intended chat'), 4500);
    const paths = res?.paths || [];
    const lines = list.map((f, i) => paths[i] || D.t(`Файл «${f.name}» (${mb(f.size, true)}) — большой, путь: `, `File “${f.name}” (${mb(f.size, false)}) — large, path: `));
    const found = list.filter((f, i) => paths[i]).length;
    const ok = await D.glass?.promptInsert?.(lines.join('\n'), chat); // в поле того чата, куда бросили
    if (signal.aborted) return;
    if (ok && found === list.length) {
      const [resultRu, resultEn] = single
        ? ['в поле его путь: Claude прочтёт с диска', 'its path is in the message: Claude will read it from disk']
        : ['пути в поле: Claude прочтёт файлы с диска', 'paths added, Claude will read the files from disk'];
      return D.ui.toast(D.t(`${ru} — ${resultRu}`, `${en} — ${resultEn}`), 3500);
    }
    if (res?.error === 'noaccess') return D.ui.toast(D.hv.HV_ERR.noaccess, 7000);
    // Причина и совет — одной парой D.t: склейка двух строк не переводится при смене языка (astra/lokal-1213).
    let why;
    if (!ok) why = single ? ['Не удалось вставить путь.', 'Couldn’t insert the path.'] : ['Не удалось вставить пути.', 'Couldn’t insert the paths.'];
    else if (!res || res.error) why = ['Поиск пути не сработал.', 'Path lookup failed.'];
    else if (found) why = [`Нашёл пути для ${found} из ${list.length}.`, `Found paths for ${found} of ${list.length} files.`];
    else why = [`${ru}: ${single ? 'путь не нашёл' : 'пути не нашёл'}.`, `${en}: ${single ? 'path' : 'paths'} not found.`];
    D.ui.toast(D.t(`${why[0]} В Finder выделите файл, нажмите ⌥⌘C и вставьте путь сюда ⌘V`, `${why[1]} Select the file in Finder, press ⌥⌘C and paste the path here with ⌘V`), 7000);
  }
  const ovf = { files: [], sid: '', first: null, sentAt: 0, part: 0, parts: 0, busy: null, manual: false, fill: null, seen: false, el: null, t: 0, tiles: new Map() };
  const ovfAtt = (sel = D.sync.SYNC_ATT) => [...(D.prompt.box()?.querySelectorAll(sel) || [])]; // в поле основного чата
  const ovfTiles = () => ovfAtt().length;
  // Через выбор файлов на стенде из 20 TXT за одно change легли только первые пять.
  // Документы передаём по пять, следующую пятёрку — когда предыдущая уже в поле.
  const OVF_PICK = 5;
  const ovfStep = (files, room) => room > OVF_PICK && files.slice(0, room).some((f) => !/^image\//.test(f.type)) ? OVF_PICK : room;
  function ovfPut(input, files) {
    if (!input || input.disabled) throw new Error('File input');
    const dt = new DataTransfer();
    for (const f of files) dt.items.add(f);
    input.files = dt.files;
    if (input.files?.length !== files.length) throw new Error('FileList');
    const ev = new Event('change', { bubbles: true });
    ev.eoOvf = true;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(ev);
  }
  // Если поле отказалось принять следующую пятёрку, не теряем её и не запускаем досылку
  // в обход пропуска. Сверяемся и при ранней отправке, до следующего прохода таймера.
  function ovfPauseFill() {
    const { want, pending } = ovf.fill;
    const missing = Math.max(0, want - ovfTiles());
    if (pending && missing) ovf.files.unshift(...pending.slice(-missing));
    ovf.fill = null;
    ovf.manual = true;
    D.ui.toast(D.t('Проверьте вложения перед отправкой вручную', 'Check attachments before sending manually'), 5000);
    ovfShow();
  }
  // Убрали последнюю родную плитку до отправки — исчез и ряд для очереди. Проверяем также
  // до следующей вставки: она может обогнать таймер. До появления первых плиток ноль штатный.
  function ovfRemove() {
    if (!ovf.files.length && !ovf.busy) return;
    // Даже если все крестики нажаты до первого тика или Enter не очистил поле.
    ovf.seen = true;
    ovf.sentAt = 0;
    ovf.first = ovf.fill = null;
    ovf.manual = true;
    if (ovf.busy) { ovf.busy.changed = true; ovf.busy.manual = false; }
  }
  function ovfCheckClear() {
    if (!ovf.files.length || ovf.busy || ovf.sentAt) return;
    if (ovfTiles()) { ovf.seen = true; return; }
    if (!ovf.seen) return;
    const n = ovf.files.length;
    ovf.files = [];
    ovfShow();
    D.ui.toast(D.t(`Вложения удалены. Очередь очищена (${n})`, `Attachments removed. Queue cleared (${n})`), 3000);
  }
  function ovfTake(e, kind) {
    if (e.eoOvf || signal.aborted) return;
    let files;
    const to = D.prompt.aimed(e.target, kind); // 'main' | 'side'
    if (!to) return; // вставка в чужое поле (пункт заметки) — не в очередь (r40-zametki-dubl)
    if (kind === 'change') {
      files = [...(e.target.files || [])];
    } else {
      files = [...((kind === 'paste' ? e.clipboardData : e.dataTransfer)?.files || [])];
    }
    if (!files.length) return;
    const inChat = D.prompt.box(to);
    // Если на /code ещё нет панели чата, только исправляем вставку снимка.
    if (!inChat && !(kind === 'paste' && e.target.closest?.(SEL.promptEdAny))) return;
    // Новый выбор мог обогнать проверку чата по таймеру. Не приписывать старые файлы новому чату.
    if (to === 'main' && inChat && (ovf.files.length || ovf.busy) && !ovfSameChat()) ovfDropChat(ovf.files.length + (ovf.busy?.length || 0));
    if (to === 'main' && inChat) ovfCheckClear();
    // Больше 30 МБ — путём, без тоста claude.ai (раздел 69б): большие уходят в bigTake, остальные — дальше как было.
    // Только настоящие действия человека (isTrusted): скрипт страницы не должен узнавать пути файлов дома (ревью).
    // eoHuman — бросок человека вне поля, переброшенный в поле (feat/dock-5.js, п.3); свойство нашего мира, страница его не видит и не ставит.
    // r-d-input: большой снимок из буфера — не путём, а уменьшенной копией (pasteFiles).
    const big = e.isTrusted || e.eoHuman ? files.filter((f) => f.size > BIG_MAX && !(kind === 'paste' && bigShot(f))) : [];
    if (kind === 'paste') {
      const own = files.filter((f) => !big.includes(f)), path = shotPaths(e.clipboardData, own);
      if (path || big.length || own.some(bigShot)) {
        if (big.length) bigTake(big, to);
        e.preventDefault();
        e.stopImmediatePropagation();
        pasteFiles(e.target, own, path || big.length ? null : e.clipboardData);
        return;
      }
    }
    if (!inChat) return; // на /code до создания чата нет панели и её очереди
    // После F5 вернулись не все плитки. Явная вставка нового снимка не должна ждать прежнего числа.
    if (kind === 'paste' && to === 'main' && D.fullview?.pmin && hasImage(files)) D.fullview.setPmin(false);
    if (big.length) {
      files = files.filter((f) => f.size <= BIG_MAX);
      bigTake(big, to);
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
        // Остальные — заново тем же событием: его снова встретит ovfTake (больше 20 — очередь), потом claude.ai. Вставка
        // с большими файлами сюда не доходит — её разбирает pasteFiles выше.
        const ev = new DragEvent('drop', { dataTransfer: rest, bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY });
        e.target.dispatchEvent(ev);
        return;
      }
    }
    if (to === 'side') return; // очередь — у основного чата
    // После остановки можно вручную дополнить текущую часть, даже если за ней есть ещё файлы.
    const count = ovfTiles();
    const room = ovf.files.length && (!ovf.manual || ovf.fill) ? 0 : Math.max(0, OVF_MAX - count);
    if (ovf.busy && room) ovf.busy.changed = true;
    const take = kind === 'change' ? ovfStep(files, Math.min(room, files.length)) : room;
    if (files.length <= take) return;
    const keep = files.slice(0, take);
    if (take < Math.min(room, files.length)) ovf.fill = { want: count + take, at: Date.now() };
    ovf.files.push(...files.slice(take));
    if (!ovf.first) ovf.sid = D.tiles.domSid();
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
  // Нажали «Отправить» (кнопка или Enter в поле, e — их событие с core/ns.js) — с очередью: дальше части идут сами.
  // Отправка из бокового чата claude.ai (⌘;, его поле — тоже .epitaxy-prompt) — не основного: очередь ждёт.
  function ovfSent(e, btn) {
    if ((!ovf.busy && !ovf.files.length) || !e?.isTrusted || e.defaultPrevented) return;
    // «Стоп» тоже бывает submit. Проверяем и первую часть, иначе простое удаление плиток запустит очередь.
    // Кнопка — только «Отправить» основного поля (ovfSendBtn), Enter — только в поле основного чата.
    if (e.type === 'click') {
      if (!btn || btn !== ovfSendBtn()) return;
    } else if (!e.target.isContentEditable || e.altKey || D.prompt.aimed(e.target) !== 'main') return;
    if (ovf.busy) {
      if (ovfTiles()) ovf.busy.manual = true; // ручную отправку подтвердит очистка поля
      return;
    }
    if (ovf.fill && ovfTiles() !== ovf.fill.want) { ovfPauseFill(); return; }
    if ((ovf.manual || ovf.seen) && !ovfTiles()) return;
    ovf.manual = false;
    ovf.fill = null;
    if (ovf.sid === 'new') {
      if (ovf.first || D.tiles.domSid() !== 'new' || location.pathname !== '/code') return;
      const known = new Set(Array.from(document.links, (a) => a.pathname?.match(/^\/code\/(session_[\w-]+)/)?.[1]).filter(Boolean));
      ovf.first = { prompt: document.querySelector(SEL.prompt), known, sid: '' };
    }
    ovf.sentAt = Date.now();
    ovf.part = 1;
    ovf.parts = 1 + Math.ceil(ovf.files.length / OVF_MAX);
    ovfShow();
  }
  const ovfEdEmpty = () => document.querySelector(SEL.promptEd)?.textContent.trim() === '';
  const ovfLoading = () => ovfAtt().some((t) => t.matches('[aria-busy="true"], [data-loading], [data-uploading]') || t.querySelector('[role="progressbar"], .animate-spin, [aria-busy="true"]'));
  // «Отправить» основного поля: у бокового чата claude.ai (⌘;) своя такая же — части очереди в него не уходят.
  function ovfSendBtn() {
    const p = D.prompt.box();
    if (!p) return null;
    // У автонажатия должен быть ровно один видимый адресат. Подпись может содержать уточнение или сочетание клавиш.
    const buttons = [...p.querySelectorAll(D.dock.SEND_BTN)].filter((b) => {
      const label = b.getAttribute('aria-label') || '';
      return /^\s*(отправ|send)/i.test(label) && !/отзыв|feedback|поддержк|support/i.test(label)
        && !b.matches(SEL.promptBusy) && !b.matches(SEL.promptStop) && D.shown(b); // main: «Стоп» по data-testid — в promptStop
    });
    const btn = buttons.length === 1 ? buttons[0] : null;
    return btn && !btn.disabled && btn.getAttribute('aria-disabled') !== 'true' ? btn : null;
  }
  // Тот же чат? Первая часть ушла из «Новой сессии» — новый чат получает свой адрес (было 'new') — берём его.
  // WF1 09.12 (Г2 2.9): одна проверка на ovfTick и на ожидание части — раньше ожидание чат не сверяло.
  function ovfSameChat() {
    const sid = D.tiles.domSid(), path = D.context.sessionId(), first = ovf.first;
    if (!first) return (!sid || sid === ovf.sid) && (path || 'new') === ovf.sid;
    // Адрес и data-session-id приходят не одновременно. Ждём один новый ID у того же поля.
    if (!first.prompt || document.querySelector(SEL.prompt) !== first.prompt || Date.now() - ovf.sentAt >= 120000) return false;
    if (location.pathname !== (path ? '/code/' + path : '/code')) return false;
    for (const id of [path, sid]) {
      if (!id || id === 'new') continue;
      if (first.known.has(id) || (first.sid && first.sid !== id)) return false;
      first.sid = id;
    }
    if (path && path === sid) { ovf.sid = sid; ovf.first = null; }
    return true;
  }
  function ovfDropChat(n) {
    const fresh = ovf.sid === 'new' && ovf.sentAt;
    ovf.files = []; ovf.busy = null; ovf.sentAt = 0; ovfShow();
    if (fresh) D.ui.toast(D.t(`Новый чат — добавьте оставшиеся файлы (${n}) вручную`, `New chat — add the remaining files (${n}) manually`), 4000);
    else D.ui.toast(D.t(`Очередь вложений (${n}) сброшена: другой чат`, `Attachment queue (${n}) cleared: different chat`), 3000);
  }
  async function ovfTick() {
    if (signal.aborted || ovf.busy) return;
    if (!ovf.files.length) { ovfShow(); return; }
    if (!ovf.first && !D.tiles.domSid()) return; // поле существующего чата временно снято со страницы
    if (!ovfSameChat()) { ovfDropChat(ovf.files.length); return; }
    ovfCheckClear();
    if (!ovf.files.length) return;
    if (!ovf.fill && (!ovf.sentAt || ovf.first || ovfTiles() || !ovfEdEmpty())) { ovfShow(); return; }
    // При замене поля бывают сразу два input. Ждём один доступный, как и после временного отключения.
    const inputs = document.querySelectorAll(SEL.promptFile);
    const input = inputs.length === 1 ? inputs[0] : null;
    if (ovf.fill) {
      const count = ovfTiles();
      if (count === OVF_MAX) ovf.fill = null;
      else if (Date.now() - ovf.fill.at >= 120000) { ovfPauseFill(); return; }
      else if (input && !input.disabled && count === ovf.fill.want && !ovfLoading()) {
        const next = ovf.files.slice(0, Math.min(OVF_PICK, OVF_MAX - count));
        try { ovfPut(input, next); }
        catch { ovfPauseFill(); return; }
        ovf.files.splice(0, next.length);
        ovf.fill = { want: count + next.length, at: Date.now(), pending: next };
      }
      ovfShow();
      return;
    }
    if ((!input || input.disabled) && Date.now() - ovf.sentAt < 120000) return;
    const total = Math.min(ovf.files.length, OVF_MAX);
    const batch = ovf.files.splice(0, ovfStep(ovf.files, total));
    ovf.busy = batch; // ожидание в другом чате отличаем по ссылке
    try {
      ovf.part++;
      ovfShow();
      ovfPut(input, batch);
      const t0 = Date.now();
      // Ждём плитки и загрузку (до 2 мин), потом кнопку «Отправить».
      /* WF1 09.12 (Г2 2.9): на каждом круге сверяем чат — ушли в другой, пока часть грузилась: «Отправить» не жмём
         (ушло бы в чужой чат), очередь сбрасываем с плашкой. Истекли 2 мин — плашка, а не тишина. end — чем кончилось. */
      let end = 'time';
      const ready = () => ovfTiles() === batch.length && !ovfLoading();
      while (Date.now() - t0 < 120000) {
        await new Promise((ok) => setTimeout(ok, 400));
        if (signal.aborted || ovf.busy !== batch) return;
        if (!ovfSameChat()) { end = 'chat'; break; }
        if (batch.manual) {
          if (!D.tiles.domSid() || ovfTiles() || !ovfEdEmpty()) continue;
          ovf.sentAt = Date.now();
          end = 'sent';
          break;
        }
        if (batch.changed) { end = 'changed'; break; }
        if (!ovfEdEmpty()) { end = 'typing'; break; }
        if (batch.length < total && ovf.files.length && ready()) {
          const inputs = document.querySelectorAll(SEL.promptFile);
          if (inputs.length !== 1 || inputs[0].disabled) continue;
          const next = ovf.files.splice(0, Math.min(OVF_PICK, total - batch.length));
          batch.push(...next);
          ovfPut(inputs[0], next);
          ovfShow();
          continue;
        }
        const btn = ovfSendBtn();
        if (btn && ready()) {
          const tiles = [...document.querySelectorAll(D.sync.SYNC_ATT)];
          await new Promise((ok) => setTimeout(ok, 500));
          if (signal.aborted || ovf.busy !== batch) return;
          if (!ovfSameChat()) { end = 'chat'; break; } // полсекунды паузы — тоже успеть уйти в другой чат
          if (batch.manual) continue;
          if (!ovfEdEmpty()) { end = 'typing'; break; } // человек начал писать — отправит сам, с текстом
          const now = document.querySelectorAll(D.sync.SYNC_ATT);
          if (batch.changed || now.length !== tiles.length || tiles.some((t, i) => t !== now[i])) { end = 'changed'; break; }
          if (btn !== ovfSendBtn() || !ready()) continue;
          ovf.sentAt = Date.now();
          btn.click();
          end = 'sent';
          break;
        }
      }
      if (end !== 'sent') ovf.sentAt = 0;
      if (end === 'chat') ovfDropChat(ovf.files.length + batch.length); // часть в поле прежнего чата тоже не ушла
      else if (end !== 'sent') {
        ovf.manual = true;
        if (end === 'time') D.ui.toast(D.t(`Часть ${ovf.part} из ${ovf.parts} — за 2 мин не дождались готовности. Проверьте чат и вложения перед отправкой вручную`, `Part ${ovf.part} of ${ovf.parts} timed out after 2 min. Check the chat and attachments before sending manually`), 5000);
        else D.ui.toast(D.t('Проверьте поле ввода и отправьте эту часть вручную', 'Check the message box and send this part manually'), 3500);
      } else if (!ovf.files.length) D.ui.toast(D.t(`Отправляю часть ${ovf.part} из ${ovf.parts}`, `Sending part ${ovf.part} of ${ovf.parts}`), 2500);
    } catch {
      const n = batch.length + ovf.files.length;
      ovf.files = [];
      D.ui.toast(D.t(`Очередь сброшена. Проверьте последние вложения (${n}) и добавьте недостающие вручную`,
        `Queue cleared. Check the last ${n} attachments and add any missing files manually`), 5500);
    }
    ovf.busy = null;
    ovfShow();
  }
  /* Очередь — плитками справа в ряду вложений поля: плашки «Лимит 20…» больше нет. Плитки — наши (без data-cds-attachment: их не
     считают ovfTiles, номера, раздел 57), того же размера, что родные (раздел 29), ✕ — убрать файл из очереди. Обёртка
     display: contents стоит последней в ряду: claude.ai дописал свою плитку после неё — переставляем. */
  const ovfRow = () => ovfAtt()[0]?.parentElement
    || ovfAtt('[data-cds-composer-attachments-row]').find((r) => !r.querySelector('[data-cds-composer-attachments-row]')) || null;
  function ovfTile(f) {
    const t = document.createElement('div');
    t.className = 'eo-ovf-tile';
    t.translate = false; // имя в title и расширение — данные, даже у «Поиск» и «a.file»
    const url = /^image\//.test(f.type) ? URL.createObjectURL(f) : '';
    const ext = /\.([a-z0-9]{1,5})$/i.exec(f.name || '')?.[1].toUpperCase();
    const x = document.createElement('button');
    let s;
    const lang = () => {
      t.title = f.name || D.t('Файл', 'File');
      if (s) s.textContent = ext || D.t('ФАЙЛ', 'FILE');
      x.title = D.t('Убрать из очереди', 'Remove from queue');
      x.setAttribute('aria-label', x.title);
    };
    const label = () => {
      s = document.createElement('span');
      s.className = 'eo-ovf-name';
      t.prepend(s);
    };
    if (url) {
      const img = document.createElement('img');
      img.alt = '';
      img.draggable = false;
      img.addEventListener('load', () => {
        const r = img.naturalWidth / img.naturalHeight;
        t.style.setProperty('--eo-ar', !r ? '1' : String(Math.min(4, Math.max(0.2, Math.round(r * 1000) / 1000)))); // как tileShapes (до 4:1)
      }, { once: true });
      img.addEventListener('error', () => { img.remove(); label(); lang(); }, { once: true });
      img.src = url;
      t.append(img);
    } else label();
    x.type = 'button';
    x.className = 'eo-ovf-x';
    lang();
    x.textContent = '✕';
    x.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const i = ovf.files.indexOf(f);
      if (i >= 0) ovf.files.splice(i, 1);
      ovfShow();
    });
    t.append(x);
    return { t, url, lang };
  }
  D.on('lang', () => { for (const v of ovf.tiles.values()) v.lang(); });
  function ovfShow() {
    const p = document.querySelector(SEL.prompt);
    const n = ovf.files.length;
    if (!n) { clearInterval(ovf.t); ovf.t = 0; ovf.sentAt = 0; ovf.manual = false; ovf.fill = ovf.first = null; ovf.seen = false; }
    else if (p && !ovf.t) ovf.t = setInterval(ovfTick, 300);
    // Плитки ушедших из очереди (убрали ✕, встали в поле частью, сброс) — прочь.
    for (const [f, v] of ovf.tiles) if (!ovf.files.includes(f)) { v.t.remove(); if (v.url) URL.revokeObjectURL(v.url); ovf.tiles.delete(f); }
    if (n && ovfTiles()) ovf.seen = true;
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
    ovfTake, ovfSent, ovfRemove,
    queued: () => ovf.files.slice(), // файлы в очереди — feat/shot-dubl.js сверяет повтор и с ними
  };
})();
