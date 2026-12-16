// feat/sync-prompt.js — окна вместе: поле ввода во всех окнах — текст, «отправлено», картинки и номера скринов.
// Распил-2 (10.12) из feat/sync.js (раздел 57): часть 3 из 3, порядок действий при загрузке (п. 2.3) — за прокруткой.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL, D.signal, feat/sync.js (D.sync.SYNC_ATT, D.sync.syncSt, D.sync.syncBc +7),
//   feat/dock-4.js (D.dock.promptHasContent, D.dock.SEND_BTN),
//   feat/viewer-6.js (D.viewer.isLightbox, D.viewer.attachFile), kit/prompt.js (D.prompt.aimed),
//   feat/viewer-2.js (D.viewer.sess), feat/tiles.js (D.tiles.shotNum).
// Зовут: feat/sync.js ×14.
// Отдаёт D.syncPrompt: draftBridge, draftSend, draftRecv, sentRecv, syncNums, syncAdopt, injectFile, attAsk, editRecv,
//   attsRecv, syncDraft, syncWantN, syncName, syncTiles.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - текст, отправка и картинки — одно поле claude.ai: отправка очищает и текст, и плитки (sentRecv), правка скрина и
//     новое окно трогают и очередь плиток, и номера. Вместе — чтобы «что в поле у другого окна» читалось одним файлом.
//   - текст — через мостик fiber.js (darhanio:draft), картинки — настоящим вложением (D.viewer.attachFile): claude.ai
//     загружает файл в каждом окне сам. Шаги цикла syncDraft и syncTiles core/loop.js зовёт как D.sync.* —
//     пересылкой из feat/sync.js.
// Камни:
//   - claude.ai берёт в поле не больше 20 вложений, сверх — молча: место в очереди — только до 20 (syncRoom).
//   - ⌘V при открытом просмотре поля должен дойти во второе окно — просмотр перехватывает клавиши; один ⌘V
//     приходит двумя событиями — второе в 300 мс не берём.
//   - claude.ai успел поднять ту же картинку в новом окне (черновик) — пометить, не грузить второй раз (syncAdopt).
//   - метка плитки data-eo-sync и номер data-eo-n читают и чужие зоны (feat/tiles.js: D.sync.syncWantN, syncName —
//     та же пересылка).
// Проверка: tools/test/zones/okna/; подробно — docs/resheniya/okna.md.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const SYNC_IMG = '[data-cds="MessageAttachmentsImage"]';
  const SYNC_EMPTY = JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] });
  let injecting = false; // своя вставка чужого файла — её change не зеркалим
  // Плитка-картинка: data-cds стоит на самой плитке (div[data-cds="MessageAttachmentsImage"][data-cds-attachment]), запас —
  // внутри неё; помеченная data-eo-sync — всегда картинка (метку получают только image/*).
  const syncIsImg = (t) => t.matches(SYNC_IMG) || !!t.querySelector(SYNC_IMG) || t.hasAttribute('data-eo-sync');
  const syncImgTiles = () => [...document.querySelectorAll(D.sync.SYNC_ATT)].filter(syncIsImg);

  /* Текст поля. Мостик fiber.js отдаёт документ редактора и ставит чужой; сравниваем строкой JSON. Чужой документ
     совпал с нашим — редактор не трогаем (курсор не прыгает, эха нет). */
  function draftBridge(ed, set) {
    if (set) ed.setAttribute('data-eo-draft-set', set);
    ed.dispatchEvent(new CustomEvent('darhanio:draft', { bubbles: true }));
    const raw = ed.getAttribute('data-eo-draft');
    ed.removeAttribute('data-eo-draft');
    ed.removeAttribute('data-eo-draft-set');
    if (!raw) return null; // мостика нет (старая копия fiber.js до перезагрузки страницы) — текст не связываем
    try { return JSON.parse(raw); } catch { return null; }
  }
  function syncDraft() {
    const st = D.sync.syncSt;
    if (!D.sync.syncBc || !st || !D.sync.syncOn() || !D.sync.syncHere()) return;
    const ed = D.sync.syncEd();
    if (!ed) return;
    const now = performance.now();
    if (!st.edSeen) { st.edSeen = true; st.quietUntil = now + 3000; }
    if (st.needApply) draftApply();
    const sig = ed.innerHTML;
    if (sig !== st.edSig) {
      const first = st.edSig == null;
      st.edSig = sig;
      const r = draftBridge(ed);
      if (!r?.doc) return;
      const doc = JSON.stringify(r.doc);
      if (doc !== st.lastDoc) {
        st.lastDoc = doc;
        // Первое чтение — черновик claude.ai. Ввод во время загрузки отправим по окончании паузы.
        // В тишину — только жест: фокус есть и у нового окна, где claude.ai сам поднял черновик.
        const human = (D.sync.lastHuman > 0 && now - D.sync.lastHuman < 1500) || (now >= st.quietUntil && document.hasFocus());
        st.pendingDoc = !first && human && st.join?.kind !== 'enable' ? doc : null;
        if (now < st.quietUntil && st.pendingDoc) {
          clearTimeout(st.sendT);
          st.sendT = setTimeout(() => { st.sendT = 0; if (st === D.sync.syncSt) syncDraft(); }, st.quietUntil - now);
        }
      }
    }
    if (!st.pendingDoc || st.join || now < st.quietUntil) return;
    const pending = st.pendingDoc;
    st.pendingDoc = null;
    if (pending !== st.lastDoc) return;
    clearTimeout(st.sendT);
    st.sendT = setTimeout(() => { st.sendT = 0; if (st === D.sync.syncSt && D.sync.syncHere()) draftSend(st.lastDoc); }, 120);
  }
  function draftSend(doc) {
    const st = D.sync.syncSt;
    st.dr = { rev: Math.max(st.dr.rev, st.seenRev) + 1, from: D.sync.SYNC_WIN, doc };
    D.sync.syncPost({ t: 'draft', rev: st.dr.rev, doc });
  }
  function draftRecv(d) {
    const st = D.sync.syncSt;
    if (!d || typeof d.doc !== 'string' || !Number.isFinite(d.rev) || d.rev <= st.sentRev) return;
    st.seenRev = Math.max(st.seenRev, d.rev);
    if (!D.sync.syncNewer(d, st.dr)) return;
    st.dr = { rev: d.rev, from: d.from, doc: d.doc };
    draftApply();
  }
  function draftApply() {
    const st = D.sync.syncSt;
    if (!D.sync.syncOn() || !D.sync.syncHere()) return; // пока ждали IME, могли сменить чат
    if (st.sendT) return; // здесь пишут прямо сейчас — своя правка уйдёт следом с большим rev
    const ed = D.sync.syncEd();
    if (!ed) { st.needApply = true; return; }
    st.needApply = false;
    if (!st.dr.doc || st.dr.doc === st.lastDoc) return;
    const r = draftBridge(ed, st.dr.doc);
    clearTimeout(st.applyT);
    if (r?.busy) { // идёт набор через IME; выключение синхрона гасит повтор (feat/sync.js, syncChanged)
      st.applyT = setTimeout(() => !signal.aborted && st === D.sync.syncSt && D.sync.syncOn() && draftApply(), 300);
      return;
    }
    if (r?.doc) st.lastDoc = JSON.stringify(r.doc);
  }

  /* Отправлено: настоящий Enter (и Cmd/Ctrl+Enter) в поле или щелчок по кнопке отправки — и за 1,5 с поле опустело.
     Только смотрим: отправку не нажимаем, Enter не перехватываем. Только основной чат: отправка из бокового чата
     claude.ai (⌘;) — не «отправлено» второму окну (D.prompt.aimed). */
  function sentArm() {
    if (!D.sync.syncBc || !D.sync.syncOn() || !D.sync.syncHere() || !D.dock.promptHasContent()) return;
    const st = D.sync.syncSt;
    const t0 = performance.now();
    const tick = () => {
      if (st !== D.sync.syncSt || !D.sync.syncOn() || !D.sync.syncHere()) return;
      if (!D.dock.promptHasContent()) {
        const rev = Math.max(st.dr.rev, st.seenRev) + 1;
        sentRecv({ rev, from: D.sync.SYNC_WIN });
        return D.sync.syncPost({ t: 'sent', rev });
      }
      if (performance.now() - t0 < 1500) st.sentT = setTimeout(tick, 100);
    };
    clearTimeout(st.sentT);
    st.sentT = setTimeout(tick, 100);
  }
  addEventListener('keydown', (e) => {
    if (e.isTrusted && e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.isComposing && e.target.isContentEditable && e.target.closest?.('.epitaxy-prompt') && D.prompt.aimed(e.target) === 'main') sentArm();
  }, { capture: true, signal });
  addEventListener('click', (e) => {
    const b = e.isTrusted && e.target.closest?.(D.dock.SEND_BTN);
    if (b && !/стоп|останов|stop/i.test(b.getAttribute('aria-label') || '') && !/^(code-prompt|chat-input)-stop$/.test(b.getAttribute('data-testid')) && D.prompt.aimed(e.target) === 'main') sentArm();
  }, { capture: true, signal });
  function sentRecv(m = {}) {
    const st = D.sync.syncSt;
    // Ответ третьего окна может прийти после очистки, в том числе при первом подключении.
    const rev = Number.isFinite(m.rev) ? m.rev : 0;
    if (rev && (rev <= st.sentRev || rev < st.dr.rev || rev < st.seenRev)) return;
    st.sentRev = st.seenRev = Math.max(rev, st.seenRev, st.dr.rev); // у прежних копий sent без rev
    st.dr = { rev: st.sentRev, from: m.from || st.dr.from, doc: SYNC_EMPTY };
    clearTimeout(st.joinT);
    clearTimeout(st.sentT);
    st.join = null;
    st.needApply = false;
    clearTimeout(st.sendT);
    st.sendT = 0;
    st.pendingDoc = null;
    // Поля ещё нет — отложенные картинки отправленного сообщения не должны попасть в следующее.
    for (const x of st.injectQ.splice(0)) st.files.delete(x.h);
    if (st.unbound) {
      st.unbound = null;
      st.expect = st.expect.filter((x) => !x.tile);
    }
    for (const x of st.expect) if (x.h && !x.mine) {
      st.files.delete(x.h);
      x.cancelled = true;
      x.file = null;
    }
    st.joinAtts = null;
    st.joinWant.clear();
    if (m.from === D.sync.SYNC_WIN) { st.lastDoc = SYNC_EMPTY; return; } // у отправителя поле уже пустое
    st.lastDoc = '';
    draftApply(); // редактор может появиться позже самой оболочки поля
    for (const t of syncImgTiles()) {
      if (!st.seen.has(t) && !t.hasAttribute('data-cds-attachment-restored')) {
        // Плитка уже видна, но syncTiles ещё не связал её с ожиданием. Не удалять по нему следующую.
        const name = syncName(t);
        const i = st.expect.findIndex((x) => x.cancelled && name && x.name === name);
        if (i >= 0) st.expect.splice(i, 1);
        st.seen.add(t);
      }
      tileRemove(t); // только картинки: видео и файлы у каждого окна свои
    }
  }

  /* Картинки. Файл берём на подъёме, до claude.ai: вставка, перетаскивание, поле выбора файла (и вложение «из чата» —
     раздел 16, его change синтетический). Плитка появилась — метка data-eo-sync и файл в другие окна (att), затем
     список плиток (atts). Не появилась за 8 с (claude.ai файл не взял) — не шлём. */
  const syncRid = () => Math.random().toString(36).slice(2, 12);
  /* (лишние копии во втором окне после вставок одинаковых картинок): claude.ai берёт в поле не больше 20 вложений,
     сверх — молча, плитки нет. Место в очереди такого файла висело 8 с, и следующую плитку — чаще файл от соседнего окна,
     имя у скринов одно, image.png, — очередь отдавала ему: чужая плитка становилась «своей» под новой меткой и уходила
     соседям ещё раз (у них — копия или пропажа). Файлам сверх 20 места в очереди нет, чужой файл сверх 20 не кладём. */
  const SYNC_MAX = 20;
  function syncRoom() {
    // Плитка, что уже встала, но очередь её ещё не разобрала (syncTiles), — то же место, что её запись в очереди;
    // плитка, которую мы только что убрали (правка скрина: старая уходит, новая встаёт), места уже не занимает.
    const tiles = [...document.querySelectorAll(D.sync.SYNC_ATT)].filter((t) => !D.sync.syncSt?.removing.has(t.getAttribute('data-eo-sync')));
    const fresh = tiles.filter((t) => !D.sync.syncSt?.seen.has(t) && !t.hasAttribute('data-cds-attachment-restored')).length;
    return SYNC_MAX - tiles.length - Math.max(0, (D.sync.syncSt?.expect.filter((x) => !x.cancelled).length || 0) - fresh);
  }
  function syncGrab(files) {
    if (injecting || !D.sync.syncBc || !D.sync.syncSt || !D.sync.syncOn() || !files?.length || !D.sync.syncHere()) return;
    const at = performance.now();
    // Место в очереди — у каждого файла пачки (плитки встают по порядку); не картинка — пустое место, не шлём.
    for (const f of files.slice(0, Math.max(0, syncRoom()))) D.sync.syncSt.expect.push(f.type.startsWith('image/') && f.size <= 20e6 ? { h: syncRid(), file: f, name: f.name, mine: true, at } : { h: null, name: f.name, at });
  }
  // ⌘V, когда фокус не в поле (открыт просмотр поля, нажата кнопка), claude.ai всё равно кладёт картинку в поле
  // (проверено на стенде: цель — кнопка, плитка встала), а сюда вставка не попадала — во втором окне картинки не было.
  // Не берём вставку в другое поле и при открытом просмотрщике ленты: там картинку кладёт раздел 16 (attachFile), её
  // ловит change ниже — второе место в очереди отдало бы чужую плитку.
  // (ревью Astra zametki-dubl2): свой просмотр «Открыть» (D.viewer.sess.chat, без родного диалога) берёт вставку
  // так же (feat/viewer-7.js, условие то же): без него здесь была вторая запись в очереди, и плитка следующего снимка с
  // тем же именем image.png забирала её — второе окно получало прошлый снимок.
  function syncPaste(e) {
    const t = e.target;
    if (D.prompt.aimed(t, 'paste') !== 'main') return; // другое поле (и пункт заметки, r40-zametki-dubl), боковой чат
    if (!t.closest(D.SEL.promptBox) && (D.viewer.sess?.chat || [...document.querySelectorAll('[role="dialog"]')].some(D.viewer.isLightbox))) return;
    // При открытом просмотре поля один ⌘V приходит двумя событиями (в поле и в окно просмотра, стенд 08.12) — одна
    // картинка, одно место в очереди: тот же набор файлов в пределах 300 мс не берём.
    const files = [...(e.clipboardData?.files || [])];
    const sig = files.map((f) => `${f.name}:${f.size}:${f.type}`).join('|');
    if (sig && sig === pasteSig && e.timeStamp - pasteAt < 300) return;
    pasteSig = sig;
    pasteAt = e.timeStamp;
    syncGrab(files);
  }
  addEventListener('paste', syncPaste, { capture: true, signal });
  let pasteSig = '', pasteAt = -1e9;
  // Бросок на свободное место колонки (шапка) учтён здесь и пересылается в поле (feat/dock-5.js) с меткой eoSynced — второй
  // раз не учитываем: две записи на плитку отдали бы соседям прежний снимок под номером следующего (ревью pole-fajly3, Б3).
  // Бросок снаружи колонки (правая панель, левое меню) здесь не учтён — его пересылка учитывается как обычный бросок.
  // Боковой чат claude.ai (⌘) — не поле окон вместе: его вложения соседям не шлём.
  addEventListener('drop', (e) => {
    if (e.eoSynced || D.prompt.aimed(e.target, 'drop') !== 'main') return;
    e.eoSynced = true;
    syncGrab([...(e.dataTransfer?.files || [])]);
  }, { capture: true, signal });
  addEventListener('change', (e) => { if (D.prompt.aimed(e.target, 'change') === 'main') syncGrab([...(e.target.files || [])]); }, { capture: true, signal });
  function injectFile(h, file, n) {
    const st = D.sync.syncSt;
    const f = file instanceof File ? file : new File([file], 'image.png', { type: file.type || 'image/png' });
    st.files.set(h, f);
    if (!document.querySelector('.epitaxy-prompt input[type="file"]')) { st.injectQ.push({ h, file: f, n }); return; } // поля ещё нет
    if (syncRoom() <= 0) { st.files.delete(h); console.debug('Darhanio: окна вместе — в поле уже 20 вложений, файл соседа не кладу', h); return; }
    st.expect.push({ h, file: f, name: f.name, mine: false, n, at: performance.now() });
    injecting = true;
    try {
      if (!D.viewer.attachFile(f)) { st.expect.pop(); st.files.delete(h); }
    } finally { injecting = false; }
  }
  function tileRemove(t) {
    const h = t.getAttribute('data-eo-sync');
    if (h) D.sync.syncSt.removing.add(h);
    const b = t.querySelector('[data-cds-attachment-remove]');
    if (b) b.click(); else console.debug('Darhanio: окна вместе — у плитки нет кнопки удаления');
  }
  function attsRecv(m) {
    const st = D.sync.syncSt;
    st.attsSeen = Math.max(st.attsSeen, m.rev || 0);
    // Окно ещё поднимает черновик (новое) — список ждёт attsJoin: иначе запросило бы картинки, что claude.ai вот-вот поднимет.
    if (st.joinAtts || performance.now() < st.quietUntil + SYNC_RESTORE) { if (D.sync.syncNewer(m, st.joinAtts)) st.joinAtts = m; return; }
    if (!D.sync.syncNewer(m, { rev: st.attsRev, from: st.attsFrom })) return;
    st.attsRev = m.rev;
    st.attsFrom = m.from;
    const list = new Set(m.list || []);
    for (const t of document.querySelectorAll(`${D.sync.SYNC_ATT}[data-eo-sync]`)) if (!list.has(t.getAttribute('data-eo-sync'))) tileRemove(t);
    for (const h of list) if (!st.files.has(h) && !st.known.includes(h)) D.sync.syncPost({ t: 'att?', h });
    syncNumsSet(m.list, m.nums);
  }
  // Файл по запросу (att?): свой или — у плитки, поднятой claude.ai из черновика, — из её картинки.
  async function attAsk(h) {
    const st = D.sync.syncSt;
    let f = st.files.get(h);
    const t = document.querySelector(`${D.sync.SYNC_ATT}[data-eo-sync="${CSS.escape(h || '')}"]`);
    const src = !f && t?.querySelector('img')?.src;
    if (src) {
      try { const b = await fetch(src).then((r) => r.blob()); f = new File([b], syncName(t) || 'image.png', { type: b.type || 'image/png' }); } catch {}
      if (!f || st !== D.sync.syncSt || !t.isConnected || t.getAttribute('data-eo-sync') !== h) return;
      st.files.set(h, f);
    }
    if (f && st === D.sync.syncSt) D.sync.syncPost({ t: 'att', h, file: f, n: syncNums([h])[0] });
  }
  // Номера скринов — с файлами (раздел 15, счётчик один на чат): h → номер у плитки этого окна (нет — 0).
  function syncNums(hs) {
    const by = new Map([...document.querySelectorAll(`${D.sync.SYNC_ATT}[data-eo-sync]`)].map((t) => [t.getAttribute('data-eo-sync'), +t.dataset.eoN || 0]));
    return hs.map((h) => by.get(h) || 0);
  }
  function syncNumsSet(hs, nums) {
    if (!Array.isArray(hs) || !Array.isArray(nums)) return;
    for (const t of document.querySelectorAll(`${D.sync.SYNC_ATT}[data-eo-sync]`)) {
      const i = hs.indexOf(t.getAttribute('data-eo-sync'));
      if (i >= 0) D.tiles.shotNum(t, nums[i]);
    }
  }
  // Номер для плитки, которая сейчас встанет от другого окна (attachOrder, раздел 15): та же очередь, что в syncTiles.
  function syncWantN(t) {
    const st = D.sync.syncSt;
    if (!st?.expect.length || !D.sync.syncHere() || !D.sync.syncOn()) return undefined;
    const nm = syncName(t);
    const e = st.expect[Math.max(0, nm ? st.expect.findIndex((x) => x.name === nm) : 0)];
    return e && !e.cancelled && !e.mine && e.n > 0 ? e.n : undefined;
  }
  /* Правка скрина: «Сохранить» редактора claude.ai меняет картинку той же плитки (новый blob:, плитка та же). Здесь
     после жеста человека — новый файл под новым h и с тем же номером остальным окнам (edit); там старая плитка уходит,
     новая встаёт на её место (порядок в ряду — по номеру). */
  async function editSend(t, h, src) {
    const st = D.sync.syncSt;
    let blob = null;
    try { blob = await fetch(src).then((r) => r.blob()); } catch (err) { console.debug('Darhanio: окна вместе — правка скрина не прочиталась', err); }
    if (!blob || st !== D.sync.syncSt || !D.sync.syncHere() || !t.isConnected || t.getAttribute('data-eo-sync') !== h || (t.querySelector('img')?.src || '') !== src) return;
    const file = new File([blob], syncName(t) || 'image.png', { type: blob.type || 'image/png' });
    const h2 = syncRid();
    t.setAttribute('data-eo-sync', h2);
    st.files.delete(h);
    st.files.set(h2, file);
    st.known = st.known.map((x) => (x === h ? h2 : x));
    D.sync.syncPost({ t: 'edit', h, h2, file, n: +t.dataset.eoN || 0 });
  }
  function editRecv(m) {
    const st = D.sync.syncSt;
    if (!m.h2 || !(m.file instanceof Blob) || st.files.has(m.h2)) return;
    const old = document.querySelector(`${D.sync.SYNC_ATT}[data-eo-sync="${CSS.escape(m.h || '')}"]`);
    if (old) tileRemove(old);
    injectFile(m.h2, m.file, m.n);
  }
  // Новое окно (3 с после появления поля): claude.ai поднимает свой черновик с вложениями (data-cds-attachment-restored)
  // позже текста — плиток нет, пока не вышел срок SYNC_RESTORE, ждём их. Столько же своих, сколько у остальных, —
  // пометить по порядку, ничего не грузить. Плиток так и нет — попросить файлы (att?); пришедший файл, чья плитка уже
  // поднялась (то же имя), не грузить — пометить её (syncAdopt). Иначе не трогать.
  const SYNC_RESTORE = 5000;
  const syncName = (t) => (t.querySelector('[data-cds-attachment-remove]')?.getAttribute('aria-label') || '').replace(/^\S+\s+/, '');
  function attsJoin(m, now) {
    const st = D.sync.syncSt;
    st.attsRev = m.rev;
    st.attsFrom = m.from;
    const list = m.list || [];
    if (!list.length) return;
    const free = syncImgTiles().filter((t) => !t.hasAttribute('data-eo-sync'));
    if (!document.querySelector(D.sync.SYNC_ATT)) {
      if (now < st.quietUntil + SYNC_RESTORE) { st.joinAtts = m; return; } // ещё ждём черновик claude.ai — следующий круг
      st.joinUntil = now + 15000;
      for (const h of list) if (!st.files.has(h)) { st.joinWant.set(h, ''); D.sync.syncPost({ t: 'att?', h }); }
    } else if (free.length < list.length && now < st.quietUntil + SYNC_RESTORE) st.joinAtts = m; // черновик поднят не весь
    else if (free.length && Array.isArray(m.nums) && free.every((t) => m.nums.includes(+t.dataset.eoN))) {
      // Номер один на чат — свои плитки узнаём по номеру; недостающие у остальных просим (att?).
      for (const t of free) t.setAttribute('data-eo-sync', list[m.nums.indexOf(+t.dataset.eoN)]);
      st.joinUntil = now + 15000;
      for (const h of list) if (!st.files.has(h) && !document.querySelector(`${D.sync.SYNC_ATT}[data-eo-sync="${CSS.escape(h)}"]`)) { st.joinWant.set(h, ''); D.sync.syncPost({ t: 'att?', h }); }
    } else if (free.length === list.length) { free.forEach((t, i) => t.setAttribute('data-eo-sync', list[i])); syncNumsSet(list, m.nums); }
    else console.debug('Darhanio: окна вместе — плитки нового окна не совпали с другими окнами, картинки не трогаю', free.length, list.length);
  }
  // Файл, запрошенный новым окном: claude.ai успел поднять ту же картинку из черновика — пометить её, не грузить.
  function syncAdopt(h, file, n) {
    const st = D.sync.syncSt;
    if (!st.joinWant.has(h)) return false;
    st.joinWant.set(h, file.name || '');
    const t = file.name && syncImgTiles().find((x) => !x.hasAttribute('data-eo-sync') && syncName(x) === file.name);
    if (!t) return false;
    t.setAttribute('data-eo-sync', h);
    D.tiles.shotNum(t, n);
    st.files.set(h, file);
    st.joinWant.delete(h);
    return true;
  }
  function syncTiles() {
    const st = D.sync.syncSt;
    if (!st || !D.sync.syncHere() || !D.sync.syncOn()) return;
    const now = performance.now();
    while (st.expect.length && now - st.expect[0].at > 8000) {
      const e = st.expect.shift();
      if (e.h && !e.mine && !e.cancelled) st.files.delete(e.h); // плитка не встала — не держать файл до закрытия чата
    }
    if (st.injectQ.length && D.sync.syncOn() && document.querySelector('.epitaxy-prompt input[type="file"]')) for (const x of st.injectQ.splice(0)) injectFile(x.h, x.file, x.n);
    const tiles = [...document.querySelectorAll(D.sync.SYNC_ATT)];
    let mine = false;
    if (st.joinWant.size && now > st.joinUntil) st.joinWant.clear();
    for (const t of tiles) {
      if (st.seen.has(t)) continue;
      st.seen.add(t);
      const nm = syncName(t);
      // Поднятая claude.ai из черновика — не наша вставка и не вставка человека: в очередь не берём. Поднялась уже после
      // того, как новое окно загрузило ту же картинку от соседей, — это двойник: убрать (помеченная остаётся).
      if (t.hasAttribute('data-cds-attachment-restored')) {
        if (nm && syncIsImg(t) && [...st.joinWant.values()].includes(nm)) t.querySelector('[data-cds-attachment-remove]')?.click();
        continue;
      }
      // Плитка — к файлу по имени (кнопка удаления «Remove имя.png»): claude.ai отклонил один файл пачки — его место в
      // очереди не съедает плитку следующего. Имени не видно или оно не нашлось — по порядку, как встают плитки.
      const late = st.expect.find((x) => x.cancelled && (!nm || x.name === nm));
      let i = st.expect.findIndex((x) => !x.cancelled && (nm ? x.name === nm : !x.tile || x.tile === t));
      if (late && i >= 0 && syncIsImg(t)) {
        // У двух image.png не угадываем метку и не жмём крестик. Сам новый File известен из действия человека.
        const x = st.expect[i];
        if (x.mine && !x.tile) {
          st.files.set(x.h, x.file);
          D.sync.syncPost({ t: 'att', h: x.h, file: x.file, n: 0 });
          mine = true;
          // Только для списка atts. Метка на самой плитке позволила бы соседу удалить чужой скрин.
          (st.unbound ||= new WeakMap()).set(t, x.h);
        }
        // При разных именах подпись в следующем кадре ещё может указать точную плитку.
        const same = st.expect.filter((p) => p.cancelled && p.name === x.name);
        if (!nm && !same.length) { x.tile = t; st.seen.delete(t); continue; }
        for (const p of same) { p.h = null; if (x.mine) p.shared = x.h; }
        if (x.h && !x.mine) st.files.delete(x.h);
        st.expect.splice(i, 1);
        continue;
      }
      if (i < 0 && late && nm) {
        if (late.shared && st.files.has(late.shared)) st.unbound?.set(t, late.shared);
        i = st.expect.indexOf(late);
      }
      if (i < 0 && st.expect.some((x) => x.cancelled)) continue;
      if (i < 0) i = st.expect.findIndex((x) => !x.cancelled && !x.tile);
      const e = i < 0 ? null : st.expect.splice(i, 1)[0];
      if (!e?.h) continue;
      if (e.cancelled) { if (syncIsImg(t)) tileRemove(t); continue; }
      t.setAttribute('data-eo-sync', e.h);
      st.files.set(e.h, e.file);
      if (!e.mine) D.tiles.shotNum(t, e.n); // attachOrder мог успеть раньше, без rec — поправить
      if (e.mine) {
        if (e.tile) st.unbound?.delete(e.tile);
        if (!e.tile) D.sync.syncPost({ t: 'att', h: e.h, file: e.file, n: +t.dataset.eoN || 0 });
        mine = true;
      }
      if (st.joinWant.has(e.h)) st.joinWant.set(e.h, nm || e.name || '');
    }
    // Черновик, поднятый claude.ai сразу во всех окнах (Chrome открыл окна разом), никто не пометил: метка — по номеру
    // (он один на чат), у всех окон одна и та же; дальше удаление и правка такой плитки идут во все окна.
    if (!st.join && !st.joinAtts && !st.joinWant.size && now > st.quietUntil + SYNC_RESTORE && D.sync.syncOn()) {
      for (const t of tiles) if (!t.hasAttribute('data-eo-sync') && t.hasAttribute('data-cds-attachment-restored') && t.dataset.eoN && syncIsImg(t)) t.setAttribute('data-eo-sync', 'n' + t.dataset.eoN);
    }
    // Картинка плитки сменилась после жеста человека здесь — «Сохранить» в редакторе: правку — остальным.
    for (const t of tiles) {
      const h = t.getAttribute('data-eo-sync');
      const src = t.querySelector('img')?.src || '';
      const was = st.srcs.get(t);
      st.srcs.set(t, src);
      if (h && was && src && was !== src && D.sync.syncOn() && now - D.sync.lastHuman < 10000) editSend(t, h, src);
    }
    const cur = tiles.map((t) => t.getAttribute('data-eo-sync')).filter(Boolean);
    if (st.unbound) for (const t of tiles) {
      const h = st.unbound.get(t);
      if (h && !cur.includes(h)) cur.push(h);
    }
    let gone = false;
    for (const h of st.known) {
      if (cur.includes(h)) continue;
      st.files.delete(h);
      if (!st.removing.delete(h)) gone = true; // убрал человек здесь (или claude.ai после отправки) — сказать остальным
    }
    st.known = cur;
    if ((mine || gone) && D.sync.syncBc && D.sync.syncOn()) {
      st.attsRev = Math.max(st.attsRev, st.attsSeen) + 1;
      st.attsFrom = D.sync.SYNC_WIN;
      D.sync.syncPost({ t: 'atts', rev: st.attsRev, list: cur, nums: syncNums(cur) });
    }
    if (st.joinAtts && !st.join && now > st.quietUntil) { const j = st.joinAtts; st.joinAtts = null; if (D.sync.syncOn()) attsJoin(j, now); }
  }
  D.syncPrompt = {
    draftBridge, draftSend, draftRecv, sentRecv, syncNums, syncAdopt, injectFile, attAsk, editRecv, attsRecv, syncDraft,
    syncWantN, syncName, syncTiles,
  };
})();
