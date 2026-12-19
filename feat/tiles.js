// feat/tiles.js — плитки картинок поля ввода и номера скринов.
// Пила (tools/pila) из content.js: «15. Плитки картинок в поле ввода — по ф…».
//
// Разделы: 15. Плитки картинок в поле ввода — по форме картинки.
// Стили: css/07-tiles.css, css/24-tiles.css.
// Опоры: D.SEL, D.feedFresh, D.feedN, D.feedRows, D.signal, D.t, feat/sync.js (D.sync.syncName, D.sync.syncWantN),
//   core/loop.js (D.loop.schedule), kit/api.js (D.api.chatFile), feat/ovf.js (D.ovf.ovfRemove),
//   feat/context.js (D.context.sessionId), kit/toast.js (D.ui.toast), feat/viewer-6.js (D.viewer.attachFile),
//   kit/prompt.js (D.prompt.onSent), feat/viewer-2.js (D.viewer.sess), feat/file-nums.js (D.cn.scrollRowEnd).
// Зовут: feat/file-nums.js ×2, feat/viewer-6.js ×1, feat/viewer-8.js ×1, core/loop-2.js ×1, feat/ovf.js ×1,
//   feat/shot-dubl.js ×1, feat/sync.js ×1, feat/sync-prompt.js ×1, feat/pole-menu.js ×1.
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
     делает ширину = высота × --eo-ar. Узкие — не уже 0.2, широкие — не шире 4 (было: шире 1.9 — квадрат).
     было «не уже 0.4» — его
     узкий снимок полосы номеров (84×309, 0.27) стоял в плитке 48×120 с пустыми полосами по бокам. 0.2 — 24 px при
     высоте 120: номер скрина (18 px) ещё помещается.
     широкие больше 1.9 стояли квадратом — картинка
     полосой посередине, плитка вдвое-втрое выше картинки (на L и XL заметнее всего). Теперь по форме до 4:1 (XL — 640 px,
     ряд листается вбок); шире 4 — плитка 4:1, картинка вписана. */
  function tileShapes() {
    for (const img of document.querySelectorAll('.epitaxy-attachment-row [data-cds="MessageAttachmentsImage"] img')) {
      const tile = img.closest('[data-cds="MessageAttachmentsImage"]');
      // -2: картинка ещё грузится —
      // проход шёл мимо, а после загрузки его никто не звал; плитка, которую claude.ai взял от прежней картинки, оставалась
      // её формы. Не загружена — прежнюю форму снимаем и ждём load.
      if (!img.naturalWidth || !img.naturalHeight) {
        if (tile.dataset.eoAr && tile.dataset.eoArSrc !== img.currentSrc) { delete tile.dataset.eoAr; tile.style.removeProperty('--eo-ar'); }
        if (!img.eoArWait) { img.eoArWait = true; img.addEventListener('load', () => { img.eoArWait = false; tileShapes(); }, { once: true, signal }); }
        continue;
      }
      tile.dataset.eoArSrc = img.currentSrc;
      const r = img.naturalWidth / img.naturalHeight;
      const ar = String(Math.min(4, Math.max(0.2, Math.round(r * 1000) / 1000)));
      if ((tile.dataset.eoAr || '') === ar) continue;
      tile.dataset.eoAr = ar;
      tile.style.setProperty('--eo-ar', ar);
    }
  }
  /* ── Номера скринов ──
     Номер — свойство скрина, а не место в ряду: выдаётся плитке поля один раз (видео тоже), не занимается повторно
     (удалил 4-й — следующий 5-й), держится при возврате в сессию и после перезагрузки и переходит на плитки сообщения,
     когда скрины ушли в чат. Узнать скрин по содержимому нельзя (у плитки нет id файла, claude.ai пережимает
     большие картинки) — связываем по месту и порядку: в поле картинки всегда перед видео, сообщение — в порядке поля.
     Хранение — chrome.storage.local, ключ darhanio.shots.<сессия>:
     { v, next, draft: [[n, 'I'|'V', имя], …] (поле, порядок DOM), sent: { <data-turn-key>: [n, …] }, at }.
     pending — резерв первого сообщения с /code на 60 с: { nums: [[n, тип], …], next, at, key? }.
     Сессия — только из data-session-id у поля (меняется в том же шаге DOM, что плитки и лента; адрес — на 1,5–2,7 с
     раньше). Нет поля — проход пропускаем; поле без атрибута — /code, ключ 'new'. Номер рисует CSS 29 из data-eo-n,
     порядок в ряду — CSS order по номеру (порядок добавления, и после возврата тоже). */
  const SHOT_KEY = 'darhanio.shots.';
  const SHOT_WAIT = 60000; // ждём реплику после отправки
  // Поле основного чата: у бокового claude.ai (⌘;, .epitaxy-side-chat) своё .epitaxy-prompt — его плитки, сессия и правки
  // не наши; раньше окна чата в DOM — нумерация шла бы по его сессии.
  const SHOT_BOX = `.epitaxy-prompt:not(${SEL.sideChat} *)`, SHOT_TILE = `${SHOT_BOX} [data-cds-composer-attachments-row] > [data-cds-attachment]`;
  const shotStore = () => { try { return chrome.storage?.local || null; } catch { return null; } };
  const shotType = (t) => (t.getAttribute('data-cds') === 'MessageAttachmentsVideo' ? 'V' : 'I');
  const shotMem = new Map(); // копия записей в памяти: chrome.storage недоступен (старая копия скрипта) — живём на ней
  const shot = { sid: null, rec: null, fresh: false, loadedAt: 0, gone: null, carry: null, maxIdx: -1, pruned: false };
  function domSid() {
    const p = document.querySelector(SHOT_BOX);
    return p ? p.getAttribute('data-session-id') || 'new' : '';
  }
  function shotSave(sid = shot.sid, rec = shot.rec) {
    rec.at = Date.now();
    shotMem.set(sid, rec);
    try { shotStore()?.set({ [SHOT_KEY + sid]: rec }).catch(() => {}); } catch {}
  }
  function shotLoad(sid) {
    // до ответа storage можно уже уйти из C в B. Резерв остаётся у того ID, для которого начали чтение.
    const carry = shot.carry;
    shot.carry = null;
    const done = (r, read = false) => {
      if (shot.sid === sid && shot.rec) return;
      if (shot.sid !== sid && !carry) return;
      const ok = r && r.v === 1 && Array.isArray(r.draft) && r.sent;
      // Подтвердить отправку и убрать 'new' могло другое окно. При недоступном хранилище остаётся память.
      if (read && sid === 'new' && !r) shotMem.delete(sid);
      const saved = ok ? r : shotMem.get(sid);
      const rec = saved || { v: 1, next: 1, draft: [], sent: {}, at: 0 };
      // запись в памяти тоже означает возврат. Номера с /code ждут только первое сообщение новой сессии.
      if (!saved && carry && Date.now() - carry.at < SHOT_WAIT) {
        rec.pending = carry;
        shotSave(sid, rec);
      }
      if (shot.sid !== sid) return;
      shot.rec = rec;
      shot.fresh = true;
      shot.loadedAt = Date.now();
      D.loop.schedule();
    };
    let st = null;
    try { st = shotStore(); } catch {}
    if (!st) return done(null);
    try {
      st.get(SHOT_KEY + sid).then((o) => done(o?.[SHOT_KEY + sid], true), () => done(null));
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
      if (v.pending) shot.rec.pending = v.pending;
      else delete shot.rec.pending;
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
  let shotRedo = null;  // { n, at } — номер для плитки, которую вернул ⌘Z
  function shotUndoArm(tile) {
    if (!tile?.matches?.(SHOT_TILE)) return;
    const img = tile.querySelector('img');
    if (!img?.src || shotType(tile) !== 'I') return;
    const name = (tile.querySelector('[data-cds-attachment-remove]')?.getAttribute('aria-label') || '').replace(/^\S+\s+/, '').trim();
    // 0.8.457: картинку берём через D.api.chatFile — срок ожидания и понятная причина отказа (401/403/408/429).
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
    if (!shotUndo.length || !e.target.isContentEditable || !e.target.closest?.(SEL.promptEdAny) || !e.target.closest(SHOT_BOX)) return;
    const sid = domSid(); // после набора текста в этом чате ⌘Z принадлежит редактору; набор в боковом (⌘;) — не в нём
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
    if (a?.matches?.(D.SEL.field) && !a.closest(SHOT_BOX)) return; // чужое поле (и боковой чат) — его ⌘Z
    e.preventDefault();
    e.stopImmediatePropagation();
    shotUndo.splice(i, 1);
    u.file.then((f) => {
      if (signal.aborted) return;
      if (u.sid !== domSid() || u.sid !== (D.context.sessionId() || 'new')) return;
      if (!f) return D.ui.toast(D.t('Не удалось вернуть скрин. Прикрепите его заново', 'Couldn’t restore the screenshot. Attach it again'), 3500);
      shotRedo = u.n ? { n: u.n, at: Date.now() } : null;
      if (!D.viewer.attachFile(f)) {
        shotRedo = null;
        shotUndo.push(u);
        D.ui.toast(D.t('Скрин не вставился. Повторите отмену в поле ввода', 'Couldn’t attach the screenshot. Try undo in the message box again'), 3500);
      }
    });
  }, { capture: true, signal });
  //
  // Запоминаем номера и следующий номер до сброса /code, включая пропуски после удаления. Сам переход
  // в другой чат без отправки не даёт его первой реплике номера черновика, даже если число картинок совпало.
  D.prompt.onSent((e, how) => {
    // Option+Enter и превращаемый в него ⌘Enter — новая строка. Второй Enter в пустом поле не отменяет первый.
    if (how === 'enter' && (e.altKey || e.metaKey)) return;
    const r = shot.rec;
    if (!r?.draft.length || shot.sid !== domSid()) return;
    shot.carry = { nums: r.draft.map(([n, k]) => [n, k]), next: r.next, at: Date.now() };
  });
  const shotRowMemo = new WeakMap(); // строка ленты → { n, ums: [{ um, idx, items, key }] }
  const shotMatch = (g, items) => g.nums.length === items.length && g.nums.every(([, k], i) => k === shotType(items[i]));
  function shotFinishNew(p) {
    // Пока ждали реплику 0, на /code могли уже выдать номера следующему черновику.
    const old = (r) => r && (!r.draft.length || (r.at <= p.at && r.draft.length === p.nums.length &&
      r.draft.every(([n, k], i) => n === p.nums[i][0] && k === p.nums[i][1])));
    if (old(shotMem.get('new'))) shotMem.delete('new');
    const st = shotStore(), key = SHOT_KEY + 'new';
    try { st?.get(key).then((o) => old(o?.[key]) && st.remove(key)).catch(() => {}); } catch {}
  }
  function attachOrder() {
    const sid = domSid();
    if (!sid) return;
    if (sid !== shot.sid) {
      if (shot.sid !== 'new') shot.carry = null;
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
    // при первом проходе /code новая плитка уже может быть на месте, а в пустой записи остался старый next.
    if (first && sid === 'new' && !rec.draft.length && rec.next !== 1) { rec.next = 1; dirty = true; }
    // номера записей и реплики человека строки — до её перемены (feedFresh), не обход всей ленты на проход.
    const ums = [];
    for (const r of feedRows()) {
      let e = shotRowMemo.get(r);
      if (!feedFresh(r, e)) {
        e = { n: D.feedN, ums: [] };
        for (const um of r.querySelectorAll(SEL.userMsg)) {
          e.ums.push({ um, idx: +(um.closest(SEL.entryIdx)?.getAttribute('data-epitaxy-entry-index') ?? -1),
            items: [...um.querySelectorAll(SEL.msgAtt)], key: um.getAttribute('data-turn-key') });
        }
        shotRowMemo.set(r, e);
      }
      ums.push(...e.ums);
    }
    // резерв принадлежит ID чата, в том числе в другом окне и после возврата. Пустая реплика 0
    // ещё дорисовывается. Следующие строки ответа допустимы, вторая реплика человека означает старый чат.
    if (rec.pending) {
      const p = rec.pending;
      const msg = ums.find(({ idx }) => idx === 0);
      const textOnly = msg && !msg.items.length && msg.um.textContent.trim() && !msg.um.querySelector('[data-cds="MessageAttachments"]');
      // пока видна одна из двух картинок, держим резерв за этой репликой до исходного срока.
      // Лишний элемент или другой тип исключают перенос. Номера в ленте ставим только полному списку.
      const mismatch = msg?.items.some((item, i) => {
        const type = item.getAttribute('data-cds');
        const image = type === 'MessageAttachmentsImage' || (type === 'MessageAttachmentsItem' && item.getElementsByTagName('img').length);
        const kind = image ? 'I' : type === 'MessageAttachmentsVideo' ? 'V' : null;
        return kind !== p.nums[i]?.[1];
      });
      if (Date.now() - p.at >= SHOT_WAIT || ums.some(({ idx }) => idx > 0) || textOnly || mismatch ||
          (msg && p.key != null && p.key !== msg.key)) {
        delete rec.pending;
        dirty = true;
      } else if (msg?.items.length === p.nums.length) {
        rec.sent[msg.key] = p.nums.map(([n]) => n);
        rec.next = Math.max(rec.next, p.next);
        delete rec.pending;
        shotFinishNew(p);
        dirty = true;
      } else if (msg?.items.length && p.key == null) {
        p.key = msg.key;
        dirty = true;
      }
    }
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
      if (restored) {
        const f = free[shotType(t)], nm = D.sync.syncName(t);
        const i = nm ? f.findIndex((x) => x[1] === nm) : -1;
        // на пустом /code в prev может быть номер удалённого скрина. Одной позиции для возврата мало.
        if (i >= 0 || sid !== 'new' || rec.draft.length || t.hasAttribute('data-cds-attachment-restored')) {
          n = f.splice(Math.max(0, i), 1)[0]?.[0];
        }
      } else n = D.sync.syncWantN(t);
      // Вернули ⌘Z — прежний номер, если в поле его нет (в used он есть: удалённая плитка осталась в черновике
      // или prev записи — с used скрин вставал последним с новым номером).
      if (n === undefined && shotRedo && Date.now() - shotRedo.at < 15000 && !onField.has(shotRedo.n)) { n = shotRedo.n; onField.add(n); dirty = true; }
      shotRedo = null;
      if (n === undefined) { n = Math.max(rec.next, rec.pending?.next || 1); dirty = true; }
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
      if (snap.length) shot.carry = null; // после Enter состав изменился — прежние номера уже не относятся к отправке
      if (!snap.length && rec.draft.length) {
        // сразу после возврата тоже можно отправить. Без сигнала сохраняем защиту от перерисовки.
        if (sid !== 'new') {
          if (!first && (Date.now() - shot.loadedAt > 3000 || (shot.carry && Date.now() - shot.carry.at < SHOT_WAIT))) {
            shot.gone = { nums: rec.draft, maxIdx: shot.maxIdx, at: Date.now() };
          }
          shot.carry = null;
        }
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
    for (const { idx, items, key } of ums) {
      maxIdx = Math.max(maxIdx, idx);
      if (!items.length) continue;
      let nums = rec.sent[key];
      const g = shot.gone;
      // Без условия про индекс «удалил последнюю плитку» прилепило бы её номер к старому сообщению с тем же числом
      // картинок, а прокрутка вверх подсунула бы ещё одно.
      if (!nums && g && Date.now() - g.at < SHOT_WAIT && idx > g.maxIdx && shotMatch(g, items)) {
        nums = rec.sent[key] = g.nums.map(([n]) => n);
        // следующий номер новой сессии — после ушедших, иначе скрин №1 вышел бы второй раз.
        rec.next = Math.max(rec.next, ...nums.map((n) => n + 1));
        delete rec.prev;
        shot.gone = null;
        dirty = true;
      }
      items.forEach((it, i) => {
        const n = nums?.[i] != null ? String(nums[i]) : null;
        if (n === it.getAttribute('data-eo-n')) return;
        if (n) it.setAttribute('data-eo-n', n); else it.removeAttribute('data-eo-n');
      });
    }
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
