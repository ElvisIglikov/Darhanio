// feat/tiles.js — плитки картинок поля ввода и номера скринов.
// Пила (tools/pila) из content.js: «15. Плитки картинок в поле ввода — по ф…».
//
// Разделы: 15. Плитки картинок в поле ввода — по форме картинки.
// Стили: css/07-tiles.css, css/24-tiles.css.
// Опоры: D.SEL, D.feedFresh, D.feedN, D.feedRows, D.signal, D.t, feat/sync.js (D.sync.syncName, D.sync.syncWantN),
//   core/loop.js (D.loop.schedule), kit/api.js (D.api.chatFile), feat/ovf.js (D.ovf.ovfRemove),
//   feat/context.js (D.context.sessionId), kit/toast.js (D.ui.toast), feat/viewer-6.js (D.viewer.attachFile),
//   feat/viewer-2.js (D.viewer.sess), feat/file-nums.js (D.cn.scrollRowEnd).
// Зовут: feat/file-nums.js ×2, feat/viewer-6.js ×1, feat/viewer-8.js ×1, core/loop-2.js ×1, feat/ovf.js ×1,
//   feat/sync.js ×1, feat/sync-prompt.js ×1, feat/pole-menu.js ×1.
// Отдаёт D.tiles: tileShapes, shotStore, domSid, shotUndoArm, attachOrder, shotNum.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - плитка — по форме картинки, а не квадрат 120×120 claude.ai: у снимка с телефона не пусто по бокам; растяжение
//     по горизонтали ограничено.
//   - номер скрина закреплён навсегда, занятый не переиспользуется:
//     по номеру ссылаются на снимок в тексте, повтор путает ссылки.
//   - ⌘Z после удаления возвращает скрин с прежним номером.
// Камни:
//   - у плитки нет id файла, а claude.ai пережимает картинку — узнать скрин по содержимому нельзя: номер — из записи
//     сессии (darhanio.shots.*), у плитки без номера — из записи, иначе следующий.
//   - плитки поля — TILE; номер уходит вместе с файлом и в другие окна (feat/sync.js).
// Проверка: tools/test/zones/prosmotr/, tools/test/zones/fajly/pole.js; подробно — docs/resheniya/prosmotr.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, feedFresh, feedRows, signal } = D;

  /* ───────────── 15. Плитки картинок в поле ввода — по форме картинки ─────────────
     claude.ai рисует каждую картинку в квадрате 120×120, вписывая её внутрь: у снимка с телефона пусто слева и справа,
     у снимка экрана ноутбука — сверху и снизу. Ставим плитке --eo-ar (ширина/высота картинки), CSS (раздел 29)
     делает ширину = высота × --eo-ar. Очень широкие (больше 1.9) оставляем квадратом, узкие — не уже 0.2.
     было «не уже 0.4» — его
     узкий снимок полосы номеров (84×309, 0.27) стоял в плитке 48×120 с пустыми полосами по бокам. 0.2 — 24 px при
     высоте 120: номер скрина (18 px) ещё помещается. */
  function tileShapes() {
    for (const img of document.querySelectorAll('.epitaxy-attachment-row [data-cds="MessageAttachmentsImage"] img')) {
      const tile = img.closest('[data-cds="MessageAttachmentsImage"]');
      if (!img.naturalWidth || !img.naturalHeight) continue;
      const r = img.naturalWidth / img.naturalHeight;
      const ar = r > 1.9 ? '' : String(Math.max(0.2, Math.round(r * 1000) / 1000));
      if ((tile.dataset.eoAr || '') === ar) continue;
      if (ar) { tile.dataset.eoAr = ar; tile.style.setProperty('--eo-ar', ar); }
      else { delete tile.dataset.eoAr; tile.style.removeProperty('--eo-ar'); }
    }
  }
  /* ── Номера скринов ──
     Номер — свойство скрина, а не место в ряду: выдаётся плитке поля один раз (видео тоже), не занимается повторно
     (удалил 4-й — следующий 5-й), держится между сессиями и после перезагрузки и переходит на плитки сообщения,
     когда скрины ушли в чат. Узнать скрин по содержимому нельзя (у плитки нет id файла, claude.ai пережимает
     большие картинки) — связываем по месту и порядку: в поле картинки всегда перед видео, сообщение — в порядке поля.
     Хранение — chrome.storage.local, ключ darhanio.shots.<сессия>:
     { v, next, draft: [[n, 'I'|'V', имя], …] (поле, порядок DOM), sent: { <data-turn-key>: [n, …] }, at }.
     Сессия — только из data-session-id у поля (меняется в том же шаге DOM, что плитки и лента; адрес — на 1,5–2,7 с
     раньше). Нет поля — проход пропускаем; поле без атрибута — /code, ключ 'new'. Номер рисует CSS 29 из data-eo-n,
     порядок в ряду — CSS order по номеру (порядок добавления, и после возврата тоже). */
  const SHOT_KEY = 'darhanio.shots.';
  const SHOT_TILE = '.epitaxy-prompt [data-cds-composer-attachments-row] > [data-cds-attachment]';
  const shotStore = () => { try { return chrome.storage?.local || null; } catch { return null; } };
  const shotType = (t) => (t.getAttribute('data-cds') === 'MessageAttachmentsVideo' ? 'V' : 'I');
  const shotMem = new Map(); // копия записей в памяти: chrome.storage недоступен (старая копия скрипта) — живём на ней
  const shot = { sid: null, rec: null, fresh: false, loadedAt: 0, gone: null, carry: null, maxIdx: -1, pruned: false };
  function domSid() {
    const p = document.querySelector('.epitaxy-prompt');
    return p ? p.getAttribute('data-session-id') || 'new' : '';
  }
  function shotSave(sid = shot.sid, rec = shot.rec) {
    rec.at = Date.now();
    shotMem.set(sid, rec);
    try { shotStore()?.set({ [SHOT_KEY + sid]: rec }).catch(() => {}); } catch {}
  }
  function shotLoad(sid) {
    const done = (r) => {
      if (shot.sid !== sid || shot.rec) return;
      const ok = r && r.v === 1 && Array.isArray(r.draft) && r.sent;
      shot.rec = ok ? r : shotMem.get(sid) || { v: 1, next: 1, draft: [], sent: {}, at: 0 };
      // Отправили с /code: у новой сессии записи ещё нет — номера уходящих плиток ждут её первое сообщение.
      if (!ok && shot.carry) shot.gone = { ...shot.carry, at: Date.now() };
      shot.carry = null;
      shot.fresh = true;
      shot.loadedAt = Date.now();
      D.loop.schedule();
    };
    let st = null;
    try { st = shotStore(); } catch {}
    if (!st) return done(null);
    try {
      st.get(SHOT_KEY + sid).then((o) => done(o?.[SHOT_KEY + sid]), () => done(null));
      // Один раз за жизнь страницы: записей больше 400 — самые старые долой.
      if (!shot.pruned) {
        shot.pruned = true;
        st.get(null).then((all) => {
          const ks = Object.keys(all).filter((k) => k.startsWith(SHOT_KEY)).sort((a, b) => (all[a]?.at || 0) - (all[b]?.at || 0));
          if (ks.length > 400) st.remove(ks.slice(0, ks.length - 400)).catch(() => {});
        }, () => {});
      }
    } catch { done(null); }
  }
  // Та же сессия в другой вкладке: номер дальше — больший, сообщения — объединить.
  try {
    const onCh = (ch, area) => {
      const v = area === 'local' && shot.rec && ch[SHOT_KEY + shot.sid]?.newValue;
      if (!v || v === shot.rec) return;
      shot.rec.next = Math.max(shot.rec.next, v.next || 1);
      shot.rec.sent = { ...(v.sent || {}), ...shot.rec.sent };
      D.loop.schedule();
    };
    chrome.storage.onChanged.addListener(onCh);
    signal.addEventListener('abort', () => { try { chrome.storage.onChanged.removeListener(onCh); } catch {} });
  } catch {}
  /* крестик у картинки в поле (и «Удалить» в нашем меню плитки) —
     картинку забираем себе в память страницы (до 10 последних, 10 мин), ⌘Z возвращает последнюю в поле родным полем
     выбора файла (attachFile) с прежним номером — значит, и на прежнее место (порядок в ряду — по номеру). После
     удаления печатали в поле — ⌘Z тексту, как обычно. Видео не возвращаем. */
  const shotUndo = [];  // { sid, n, file: Promise<File|null>, at }
  const shotRedo = [];  // { n, name, at } — между двумя ⌘Z плитки могут ещё не появиться
  function shotUndoArm(tile) {
    if (!tile?.matches?.(SHOT_TILE)) return;
    const img = tile.querySelector('img');
    if (!img?.src || shotType(tile) !== 'I') return;
    const name = (tile.querySelector('[data-cds-attachment-remove]')?.getAttribute('aria-label') || '').replace(/^\S+\s+/, '').trim();
    const file = D.api.chatFile(img.currentSrc || img.src, { image: true })
      .then((b) => new File([b], /\.\w{2,5}$/.test(name) ? name : 'image.png', { type: b.type || 'image/png' })).catch(() => null);
    shotUndo.push({ sid: domSid(), n: +tile.dataset.eoN || 0, file, at: Date.now() });
    if (shotUndo.length > 10) shotUndo.shift();
  }
  addEventListener('click', (e) => {
    const tile = e.target.closest?.('[data-cds-attachment-remove]')?.closest(SHOT_TILE);
    if (!tile) return;
    D.ovf?.ovfRemove(); // и крестик из меню плитки, пока ряд ещё на месте
    if (e.isTrusted) shotUndoArm(tile);
  }, { capture: true, signal });
  addEventListener('input', (e) => {
    if (!shotUndo.length || !e.target.isContentEditable || !e.target.closest?.(SEL.promptEdAny)) return;
    const sid = domSid(); // после набора текста в этом чате ⌘Z принадлежит редактору
    for (let i = shotUndo.length - 1; i >= 0; i--) if (shotUndo[i].sid === sid) shotUndo.splice(i, 1);
  }, { capture: true, signal });
  addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.code !== 'KeyZ' || e.isComposing || e.defaultPrevented) return;
    const sid = domSid();
    if (!sid || sid !== (D.context.sessionId() || 'new')) return;
    const i = shotUndo.findLastIndex((x) => x.sid === sid);
    const u = shotUndo[i];
    if (!u || Date.now() - u.at > 10 * 60e3) return;
    const a = document.activeElement;
    if (a?.matches?.('input, textarea, [contenteditable]:not([contenteditable="false"])') && !a.closest('.epitaxy-prompt')) return; // чужое поле — его ⌘Z
    e.preventDefault();
    e.stopImmediatePropagation();
    shotUndo.splice(i, 1);
    u.file.then((f) => {
      if (signal.aborted) return;
      if (u.sid !== domSid() || u.sid !== (D.context.sessionId() || 'new')) return;
      if (!f) return D.ui.toast(D.t('Не удалось вернуть скрин. Прикрепите его заново', 'Couldn’t restore the screenshot. Attach it again'), 3500);
      shotRedo.push({ n: u.n, name: f.name, at: Date.now() });
      if (!D.viewer.attachFile(f)) {
        shotRedo.pop();
        shotUndo.push(u);
        D.ui.toast(D.t('Скрин не вставился. Повторите отмену в поле ввода', 'Couldn’t attach the screenshot. Try undo in the message box again'), 3500);
      }
    });
  }, { capture: true, signal });
  const shotRowMemo = new WeakMap(); // строка ленты → { n, top: её наибольший номер записи, ums: [{ idx, items, key }] }
  function attachOrder() {
    const sid = domSid();
    if (!sid) return;
    if (sid !== shot.sid) {
      shotRedo.length = 0;
      // Ушли с /code отправкой: номера плиток поля (или только что ушедших) — к первому сообщению новой сессии.
      const was = shot.sid === 'new' ? shot.rec : null;
      const g = was && shot.gone && Date.now() - shot.gone.at < 60000 ? shot.gone.nums : null;
      const nums = was?.draft.length ? was.draft : g;
      shot.carry = nums?.length ? { nums, maxIdx: -1, next: was.next, from: 'new' } : null;
      Object.assign(shot, { sid, rec: null, gone: null, maxIdx: -1 });
      // Плитки поля уже от новой сессии: номера им выдаст её запись.
      for (const t of document.querySelectorAll(`${SHOT_TILE}[data-eo-n]`)) t.removeAttribute('data-eo-n');
      shotLoad(sid);
      if (!shot.rec) return;
    }
    const rec = shot.rec;
    if (!rec) return;
    const first = shot.fresh;
    shot.fresh = false;
    let dirty = false;
    // Поле: у плитки без номера — номер из записи (вернулись в сессию, перезагрузка), иначе следующий.
    const list = [...document.querySelectorAll(SHOT_TILE)];
    const used = new Set(list.map((t) => t.dataset.eoN).filter(Boolean).map(Number));
    const onField = new Set(used); // номера плиток, что в поле сейчас (used ниже пополнят номера черновика и prev)
    const free = { I: [], V: [] };
    // prev — номера поля до того, как оно опустело: при загрузке claude.ai бывает убирает плитки и ставит заново.
    for (const [n, k, nm] of [...rec.draft, ...(rec.prev || [])]) if (!used.has(n)) { used.add(n); free[k]?.push([n, nm]); }
    for (const t of list) {
      if (t.dataset.eoN) { rec.next = Math.max(rec.next, +t.dataset.eoN + 1); continue; } // номер мог прийти из другого окна
      const restored = first || t.hasAttribute('data-cds-attachment-restored');
      // Картинка из другого окна того же чата (раздел 57) — её номер, а не свой: счётчик один на чат (07.12).
      // Поднятой — свой номер по имени файла: порядок плиток у окон бывает разный (картинку из другого окна или
      // правленую claude.ai ставит в конец), а запись номеров одна на чат.
      let n;
      if (restored) { const f = free[shotType(t)]; const nm = D.sync.syncName(t); n = f.splice(Math.max(0, nm ? f.findIndex((x) => x[1] === nm) : 0), 1)[0]?.[0]; }
      else n = D.sync.syncWantN(t);
      // Вернули ⌘Z — прежний номер, если в поле его нет (в used он есть: удалённая плитка осталась в черновике
      // или prev записи — с used скрин вставал последним с новым номером).
      if (n === undefined && shotRedo.length && !restored && shotType(t) === 'I') {
        while (shotRedo.length && Date.now() - shotRedo[0].at >= 15000) shotRedo.shift();
        const name = D.sync.syncName(t);
        const i = /\.\w{2,5}$/.test(name) ? shotRedo.findIndex((x) => x.name === name) : 0;
        const redo = i >= 0 && shotRedo.splice(i, 1)[0];
        if (redo?.n && !onField.has(redo.n)) { n = redo.n; dirty = true; }
      }
      if (n === undefined) { n = rec.next++; dirty = true; }
      onField.add(n);
      if (!restored && rec.prev) delete rec.prev;
      rec.next = Math.max(rec.next, n + 1);
      t.setAttribute('data-eo-n', String(n));
      t.style.order = String(n);
      // Вставил скриншот — ряд сам доезжает до конца, где он встал. Восстановленные после
      // перезагрузки не трогаем. Ширина плитки меняется, когда картинка догрузится, — доезжаем ещё раз.
      // Во время просмотра ряд держит по центру текущую картинку (раздел 16, markTile), а не новую.
      if (!restored && !D.viewer.sess) D.cn.scrollRowEnd(t);
    }
    const snap = list.map((t) => [+t.dataset.eoN, shotType(t), D.sync.syncName(t)]);
    if (JSON.stringify(snap) !== JSON.stringify(rec.draft)) {
      // Поле опустело — скрины, скорее всего, ушли в чат: ждём сообщение новее всех виденных.
      // Сразу после входа в сессию поле и лента ещё дорисовываются — тогда это не отправка.
      if (!snap.length && rec.draft.length) {
        if (!first && Date.now() - shot.loadedAt > 3000) shot.gone = { nums: rec.draft, maxIdx: shot.maxIdx, at: Date.now() };
        rec.prev = rec.draft;
      }
      rec.draft = snap;
      dirty = true;
    }
    /* счёт и так свой у
       каждой сессии (запись по data-session-id), но черновик /code ('new') — один на все новые сессии, и его счётчик
       не сбрасывался: удалил скрины или ушёл в старую сессию — запись оставалась с next = 173, и новая сессия с /code
       продолжала с 173 (carry.next). Поле /code пустое — следующая новая сессия начинается с 1. */
    if (shot.sid === 'new' && !snap.length && rec.next !== 1) { rec.next = 1; dirty = true; }
    // Лента: номера плиткам сообщений. Лента виртуальная — ставим на каждом проходе.
    let maxIdx = shot.maxIdx;
    // Номера черновика /code ждёт только свежая сессия: при отправке с /code в ленте одна запись с индексом 0.
    // Лента длиннее — человек просто ушёл с /code в старую сессию, черновик 'new' остаётся при /code.
    // номера записей и реплики человека строки — до её перемены (feedFresh), не обход всей ленты на проход.
    let topIdx = -1;
    const ums = [];
    for (const r of feedRows()) {
      let e = shotRowMemo.get(r);
      if (!feedFresh(r, e)) {
        e = { n: D.feedN, top: Math.max(-1, ...[...r.querySelectorAll(SEL.entryIdx)].map((el) => +el.getAttribute('data-epitaxy-entry-index') || 0)), ums: [] };
        for (const um of r.querySelectorAll(SEL.userMsg)) {
          e.ums.push({ idx: +(um.closest('[data-epitaxy-entry-index]')?.getAttribute('data-epitaxy-entry-index') ?? -1),
            items: [...um.querySelectorAll(SEL.msgAtt)], key: um.getAttribute('data-turn-key') });
        }
        shotRowMemo.set(r, e);
      }
      topIdx = Math.max(topIdx, e.top);
      ums.push(...e.ums);
    }
    for (const { idx, items, key } of ums) {
      maxIdx = Math.max(maxIdx, idx);
      if (!items.length) continue;
      let nums = rec.sent[key];
      const g = shot.gone;
      // Без условия про индекс «удалил последнюю плитку» прилепило бы её номер к старому сообщению с тем же числом
      // картинок, а прокрутка вверх подсунула бы ещё одно.
      if (!nums && g && Date.now() - g.at < 60000 && idx > g.maxIdx && (g.from !== 'new' || (idx === 0 && topIdx <= 2)) &&
          g.nums.length === items.length &&
          g.nums.every(([, k], i) => k === shotType(items[i]))) {
        nums = rec.sent[key] = g.nums.map(([n]) => n);
        // счётчик черновика /code сбрасывается в 1, как только поле пустое, — и при отправке тоже, раньше смены
        // сессии (g.next тогда 1). Следующий номер новой сессии — после ушедших, иначе скрин №1 вышел бы второй раз.
        rec.next = Math.max(rec.next, ...nums.map((n) => n + 1));
        delete rec.prev;
        if (g.from === 'new') {
          rec.next = Math.max(rec.next, g.next || 1);
          shotMem.delete('new');
          try { shotStore()?.remove(SHOT_KEY + 'new').catch(() => {}); } catch {}
        }
        shot.gone = null;
        dirty = true;
      }
      items.forEach((it, i) => {
        const n = nums?.[i] != null ? String(nums[i]) : null;
        if (n === it.getAttribute('data-eo-n')) return;
        if (n) it.setAttribute('data-eo-n', n); else it.removeAttribute('data-eo-n');
      });
    }
    if (shot.gone?.from === 'new' && topIdx > 2) shot.gone = null;
    shot.maxIdx = maxIdx;
    if (dirty) shotSave();
  }
  // Номер, присланный другим окном (раздел 57): поставить плитке и не выдавать его повторно.
  function shotNum(t, n) {
    if (!(n > 0) || t.dataset.eoN === String(n)) return;
    t.setAttribute('data-eo-n', String(n));
    t.style.order = String(n);
    if (shot.rec) shot.rec.next = Math.max(shot.rec.next, n + 1);
    D.loop.schedule();
  }
  D.tiles = {
    tileShapes, shotStore, domSid, shotUndoArm, attachOrder, shotNum,
  };
})();
