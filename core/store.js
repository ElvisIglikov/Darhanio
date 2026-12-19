// core/store.js — настройки расширения: опись всех ключей darhanio.* (D.KEYS), чтение и запись по описи (D.store.get, set, del) и список панелей вида вкладки.
// Пила (tools/pila) из content.js: «18. Темы». Часть 1 из 2: порядок действий при загрузке (п. 2.3).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.KEYS, feat/dock.js (D.dock.KEY, D.dock.SIDE_KEY, D.dock.DROP_KEY +1),
//   core/store-2.js (D.store.lookGet, D.store.lookSet), feat/viewer.js (D.viewer.MODE_KEY),
//   core/loop.js (D.loop.schedule).
// Зовут: feat/themes-first.js ×3, kit/text.js ×2, kit/win.js ×2, feat/uizoom.js ×2, feat/annot.js ×2,
//   feat/improve.js ×2, feat/file-nums.js ×2, feat/viewer-2.js ×2, core/store-2.js ×2, feat/html-2.js ×2,
//   feat/fonts.js ×2, feat/uizoom-2.js ×2, feat/mic.js ×2, feat/modes-2.js ×2, feat/fullview.js ×2, feat/sync.js ×2,
//   feat/pole-menu.js ×2, feat/feed-align.js ×2, feat/feed-polya.js ×2, feat/select-3.js ×2, feat/ext-2.js ×2,
//   feat/mods.js ×2, feat/nav-notes.js ×2, feat/nav-vidzhet.js ×2, feat/annot-mark.js ×1, feat/themes.js ×1,
//   feat/themes-2.js ×1, feat/watchdog.js ×1, feat/ext-api.js ×1.
// Отдаёт D.store: LOOK_PANELS, get, set, del, lookBase, restoreCopy, fail, failedKeys.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - опись (Р2.2): где живёт каждый ключ и входит ли он в тему — одним списком, а не строками по тридцати
//     файлам. Поля: where — 'local' (localStorage, все вкладки), 'session' (sessionStorage, своя вкладка), 'ext'
//     (chrome.storage.local; нет его — localStorage), copy: 'local' — ещё и копия в localStorage; look — ключ идёт
//     через слой вида D.store.lookGet/lookSet ('tab' — снимок вкладки, 'shared' — общий для всех вкладок,
//     core/store-2.js); theme — входит в тему (меню «Оформление»: тема, фон, тона областей, надпись лимита). Ключ,
//     кончающийся точкой, — приставка (ключ на чат, на окно, на экран).
//   - опись — затравка: зона объявляет свои ключи у себя (D.KEYS.add), совпадение с затравкой проверяет
//     tools/check.js (п. 6). Новый ключ — только D.KEYS.add в своём файле, в затравку не дописывать: п. 6 принимает
//     и объявление, а затравку уберут, когда все зоны объявят свои (после Р4.1 жива; шаг 8). Список «что
//     сохраняет тема» пока —
//     LOOK_THEME в feat/themes.js (ключ темы — и туда); собрать его из theme: true — отдельная задача (Р3.7).
//   - данные пользователя не трогаем: ключи и значения те же, опись их только описывает; D.store.get/set/del пишут
//     туда же, куда писали прежние места (lookGet, lookSet, localStorage, sessionStorage).
// Камни:
//   - D.KEYS (add, find) — в core/sel.js: зоны выше этого файла объявляют ключи при загрузке; затравка вливается здесь.
//     D.store.get/set/del появляются здесь, а файл в манифесте ниже feat/dock.js, feat/limits.js и других: файлу выше
//     звать их можно только при работе (в обработчике, в D.onStart), не при загрузке.
//   - D.store.get ключа 'ext' отвечает Promise (chrome.storage асинхронный); 'local' и 'session' — строкой сразу.
//   - 'ext' хранит значение как есть, запасной путь (localStorage) — str(значения) и читает обратно значение: строку,
//     которая сама JSON (darhanio.vwStars), запасной путь отдаст разобранной — такие ключи читать с { json: true }.
//   - ключ вне описи: ошибка в консоль один раз, читается и пишется как 'local'.
// Проверка: tools/test/unit/store.test.js (слои хранилища), tools/test/kit/yadro/.
(() => {
  const D = globalThis.Darhanio;
  /*
     панели — тем же слоем вкладки. Ключи просмотра HTML и плашки папки объявлены ниже (разделы 42, 43) — здесь строкой.
     Замеры раскладки (darhanio.dock, darhanio.wmCx) — не здесь: они свои у окна через sessionStorage, без перекличек. */
  const LOOK_PANELS = [D.dock.KEY, D.dock.SIDE_KEY, D.dock.DROP_KEY, D.dock.LOW_KEY, D.viewer.MODE_KEY, 'darhanio.hv.mode', 'darhanio.hv.w', 'darhanio.hv.zoom', 'darhanio.vwGal'];
  // Опись ключей darhanio.* (затравка Р2.2): по файлам, где ключ объявлен.
  const L = { where: 'local' }, S = { where: 'session' }, X = { where: 'ext' }, XL = { where: 'ext', copy: 'local' };
  const TAB = { where: 'local', look: 'tab' }, SHARED = { where: 'local', look: 'shared' }, THEME = { where: 'local', look: 'tab', theme: true };
  const SEED = {
    // core/store-2.js — слой вида вкладки
    'darhanio.look': S, 'darhanio.look.all': L, 'darhanio.look.push': L, 'darhanio.look.ping': L, 'darhanio.look.chat.': L,
    'darhanio.tab.': L,
    // feat/themes.js, feat/themes-2.js — тема, тона областей; старые метки переезда (darhanio.fon* — живые фоны до r6-fony)
    'darhanio.theme': THEME, 'darhanio.fon': L, 'darhanio.fon.glass': L, 'darhanio.fon.glass.chat': L,
    'darhanio.fon.speed': L, 'darhanio.custom-active': THEME, 'darhanio.color.left': THEME,
    'darhanio.color.chat': THEME, 'darhanio.color.right': THEME, 'darhanio.color.input': THEME, 'darhanio.match': L, 'darhanio.custom-themes': XL,
    'darhanio.viewer-look': SHARED, 'darhanio.color.migrated': L, 'darhanio.color.v092': L, 'darhanio.right-dark': L,
    'darhanio.input-color': L,
    // kit/text.js — язык claude.ai для фона (меню значка Chrome)
    'darhanio.lang': X,
    // feat/limits.js — надпись лимита (в теме), неделя, свёртка, маскот
    'darhanio.wm.text': THEME, 'darhanio.wm.custom': THEME, 'darhanio.wm.font': THEME, 'darhanio.wm.size': THEME, 'darhanio.wm.pct': THEME, 'darhanio.week': L,
    'darhanio.limFold': L, 'darhanio.sysDenied': L, 'darhanio.clawdMove': L, 'darhanio.mascot': L, 'darhanio.wmCx': S,
    // feat/dock.js — поле ввода сбоку или снизу, высота
    'darhanio.layout': TAB, 'darhanio.sideHidden': TAB, 'darhanio.promptDrop': TAB, 'darhanio.promptLowH': TAB,
    'darhanio.dock': S,
    // feat/viewer.js, feat/viewer-2.js, feat/annot.js — просмотр картинок, редактор
    'darhanio.viewMode': TAB, 'darhanio.vwGal': TAB, 'darhanio.vwLayout': SHARED, 'darhanio.vwStars': XL,
    'darhanio.reloaded': S, 'darhanio.annBar': L, 'darhanio.annGhost': L, 'darhanio.annTool': L, 'darhanio.annShapes': L,
    // feat/html.js, feat/html-2.js, feat/html-win.js — HTML рядом с чатом, окна HTML
    'darhanio.hv.mode': TAB, 'darhanio.hv.w': TAB, 'darhanio.hv.zoom': TAB, 'darhanio.hv.tiles': L,
    'darhanio.hv.tiles.off': L, 'darhanio.hv.cols': L, 'darhanio.hv.pvmode': L, 'darhanio.hv.wins': S,
    'darhanio.hv.allmin': S, 'darhanio.hv.lay': S,
    // feat/header.js, feat/fonts.js — шапка, шрифты
    'darhanio.folder.pos': SHARED, 'darhanio.title.off': SHARED, 'darhanio.folders': L, 'darhanio.panel.font': SHARED,
    'darhanio.panel.size': SHARED, 'darhanio.font.': L, 'darhanio.title.def': L,
    // feat/bookmarks.js, feat/bm-manager.js — закладки
    'darhanio.bm': L, 'darhanio.bmChats': L, 'darhanio.bmNext': S, 'darhanio.bmView': L, 'darhanio.bmPos2': L,
    // feat/nav.js, feat/nav-order.js — левая панель
    'darhanio.navShown': L, 'darhanio.nav.layout': L, 'darhanio.ext.pins': L,
    // feat/ext.js, ext/*.js — расширения Darhanio, их окна (darhanio.ext.<id>.rect) и настройки
    // Заметки — в chrome.storage.local (dnote:<id>, dnotes.cur/init/file — ext/notes-a|b/notes.js, bg/disk.js);
    // darhanio.notes и darhanio.notes.cur — прежнее место, ext/notes-a|b/notes.js переносят и удаляют.
    'darhanio.ext.open': S, 'darhanio.ext.': L, 'darhanio.wdock': L, 'darhanio.wbar.pins': L, 'darhanio.notes': L,
    'darhanio.notes.cur': L, 'darhanio.notes.set': L, 'darhanio.calendar': L, 'darhanio.calc': L, 'darhanio.calc.hist': L,
    // feat/tiles.js, feat/file-nums.js, feat/select.js — номера скринов и файлов, журнал скачиваний
    'darhanio.shots.': X, 'darhanio.cfiles.': X, 'darhanio.num': L, 'darhanio.dl': X,
    // feat/context.js — контекст чата, автосжатие
    'darhanio.ctx.': L, 'darhanio.autoCompact': L,
    // feat/improve.js — «Улучшать мои тексты»
    'darhanio.improve': L, 'darhanio.improve.min': L, 'darhanio.improved': X, 'darhanio.tab': S,
    // feat/feed-2.js — волны ленты
    'darhanio.waves.off': L, 'darhanio.waves.color': L, 'darhanio.waves.alpha': L, 'darhanio.waves.hue': L,
    // feat/modes.js, feat/fullview.js, feat/sync.js, feat/chatday.js, feat/mic.js, feat/rec.js, feat/annot-mark.js
    'darhanio.manualHint': L, 'darhanio.awake': L, 'darhanio.full': S, 'darhanio.pmin': S, 'darhanio.sync': S,
    'darhanio.lastChat': L, 'darhanio.continue.off': L, 'darhanio.chatDay': L, 'darhanio.mic': L, 'darhanio.rec': L,
    'darhanio.dictMark': L,
    // feat/watchdog.js, отладочные записи (feat/dock-4.js, feat/ext.js, feat/improve.js)
    'darhanio.health': L,
    // ── dev:start (отладочные ключи; их записи — тоже в dev-блоках, в сборку для магазина не идут — tools/build-store.sh)
    'darhanio.debug.chat': L, 'darhanio.debug.nav': L, 'darhanio.debug.extask': L, 'darhanio.debug.improve': L,
    // ── dev:end
    // zoom.js (масштаб вкладки; на экран — darhanio.zoom.<ширина>x<высота>), wco.js (манифест окна приложения)
    'darhanio.zoom': S, 'darhanio.zoom.': L, 'darhanio.wco-manifest': L,
    // Не ключ хранилища: darhanio.sync.v2.<чат> — имя BroadcastChannel «Окна вместе» (feat/sync.js).
  };
  // Затравка — в опись D.KEYS (core/sel.js). Ключ, уже объявленный зоной выше по манифесту, остаётся её; расхождение
  // с затравкой — ошибка в консоль.
  const { KEYS } = D;
  for (const [k, d] of Object.entries(SEED)) {
    const old = Object.hasOwn(KEYS, k) ? KEYS[k] : null;
    if (!old) KEYS[k] = { ...d };
    else if (old.where !== d.where || old.look !== d.look) console.error(`Darhanio: D.KEYS — ${k} зона ${old.zone} объявила ${old.where}${old.look ? '/' + old.look : ''}, в затравке ${d.where}${d.look ? '/' + d.look : ''}`);
    else KEYS[k] = { ...d, ...old };
  }
  const warned = new Set();
  const descOf = (k) => {
    const d = KEYS.find(k);
    if (!d && !warned.has(k)) { warned.add(k); console.error(`Darhanio: D.store — ключа ${k} нет в описи (D.KEYS.add)`); }
    return d || L;
  };
  const extStore = () => { try { return chrome.storage?.local || null; } catch { return null; } };
  // chrome.storage может бросить сразу (Extension context invalidated — старая копия после автообновления): как без него.
  const extCall = (f) => { const st = extStore(); if (!st) return null; try { return f(st); } catch { return null; } };
  const area = (d) => (d.where === 'session' ? sessionStorage : localStorage);
  const str = (v) => (typeof v === 'string' ? v : JSON.stringify(v));
  const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };
  // Ключ 'ext' в localStorage (запасной путь, копия) лежит str(значения): читаем обратно значение, не строку.
  const unstr = (s) => { if (typeof s !== 'string') return s ?? null; try { return JSON.parse(s); } catch { return s; } };
  const read = (st, k, out) => { try { return out(st.getItem(k)); } catch { return null; } };
  // хранилище закрыто или полно — false, вызывающий решает, что сказать
  const put = (st, k, v) => { try { if (v == null) st.removeItem(k); else st.setItem(k, str(v)); return true; } catch { return false; } };
  const moving = new Map(); // только ключи в пути из localStorage: чтение и запись этого ключа ждут переноса
  const unmoved = new Map(); // при отказе по квоте прежняя копия остаётся источником до успешной записи
  // Чтение: строка (или null) сразу; ключ 'ext' — Promise. { json: true } — строку разобрать как JSON (битое — null).
  // strict для истории: после сбоя чтения нельзя записывать поверх неизвестного списка.
  const get = (k, { json = false, strict = false } = {}) => {
    const d = descOf(k);
    const out = (s) => (json && typeof s === 'string' ? parse(s) : s ?? null);
    if (d.look) return out(D.store.lookGet(k));
    if (d.where === 'ext') {
      if (moving.has(k)) return moving.get(k).then(() => get(k, { json, strict }));
      const fromLocal = () => read(localStorage, k, (s) => out(unstr(s)));
      const p = extCall((st) => st.get(k));
      if (!p) return strict ? Promise.reject(new Error('chrome.storage.local unavailable')) : Promise.resolve(fromLocal());
      return (strict ? p : p.catch(() => null)).then((o) => {
        const v = o?.[k];
        return v == null && (d.copy === 'local' || unmoved.has(k)) ? fromLocal() : out(v);
      });
    }
    return read(area(d), k, out);
  };
  // Запись: v == null — удалить; не строка — JSON. Ключ 'ext' — Promise; остальные — true, если записалось.
  // 'ext' с copy: 'local' — ещё и копия в localStorage (её читают синхронно при загрузке, feat/themes-2.js, feat/viewer.js).
  const set = (k, v) => {
    const d = descOf(k);
    if (d.look) return D.store.lookSet(k, v == null ? null : str(v));
    if (d.where === 'ext') {
      if (moving.has(k)) return moving.get(k).then(() => set(k, v));
      const copied = d.copy === 'local' ? put(localStorage, k, v) : null;
      const p = extCall((st) => (v == null ? st.remove(k) : st.set({ [k]: v })).then(() => {
        if (unmoved.has(k)) {
          if (raw(k) === unmoved.get(k)) put(localStorage, k, null);
          unmoved.delete(k);
        }
        return fail(k, null);
      }, (e) => fail(k, e)));
      if (p) return p;
      return Promise.resolve(copied ?? put(localStorage, k, v)); // без chrome.storage — как прежние места
    }
    return put(area(d), k, v);
  };
  const del = (k) => set(k, null);
  /* r17-hranenie: chrome.storage.local — 10 МБ на всё расширение; переполнился — запись молча не проходила
     (у человека пропал текст заметки). Отказ по квоте не глотаем: ключ — в список несохранённого, ошибка — в консоль,
     сторож (feat/watchdog.js) показывает точку «что-то слетело» со строкой «не сохраняется». Та же запись прошла —
     ключ из списка вон. Отказ старой копии скрипта (Extension context invalidated) — не переполнение: молча, как было.
     Модули со своей записью (ext/notes-a|b/notes.js) зовут то же через DarhanioExt.storeFail. Ответ — записалось ли. */
  const failed = new Set();
  const fail = (k, e) => {
    if (!e) { if (failed.delete(k)) D.loop?.schedule(); return true; } // кадр цикла — сторож перерисует точку сразу
    if (!/quota/i.test(String(e?.message || e))) return false;
    if (!failed.has(k)) { console.error(`Darhanio: не сохранилось — в chrome.storage.local нет места (${k})`, e); failed.add(k); D.loop?.schedule(); }
    return false;
  };
  /* r7-laba: «Разбирать мои сообщения» у новых вкл, остальное — NEW_LOOK ниже.
     Прежним людям — как было: два окна вкл (разбор им ставили выкл до 16.12 — метка '5' ниже). Прежний — тот, у кого
     уже есть наши ключи (кроме ранних zoom.js и wco.js, и тех, что файлы выше пишут при
     загрузке). Решаем один раз — метка darhanio.mig. */
  D.KEYS.add('yadro', { 'darhanio.mig': { where: 'local' } });
  D.KEYS.add('temy', { 'darhanio.lab.sync': { where: 'local' } }); // feat/sync.js
  D.KEYS.add('temy', { 'darhanio.temy.first': { where: 'local' } }); // feat/themes-first.js: 'ask' — предложить тему, 'done' — показали
  D.KEYS.add('rasshireniya', { 'darhanio.lab.calc': { where: 'local' }, 'darhanio.lab.calendar': { where: 'local' } }); // feat/ext-2.js
  /* r12: новый человек получает вид автора — тема по умолчанию (feat/themes.js DEFAULT_THEME, с «Аврора»), папка проекта сверху, название
     чата скрыто, вид просмотрщика, две колонки плиток HTML, «Лаборатория»: калькулятор, календарь,
     окна вместе. Только ключи, где вид автора не совпадает с умолчанием кода; размеры окон и панелей — свои у каждого
     экрана, их нет. Ключи вида (папка, название, просмотрщик) — общий слой: localStorage как есть (core/store-2.js).
     Не записываем «Сверху» за человека:
     без выбора расположение панели рисования задаёт VW_DEF (feat/viewer.js). */
  const NEW_LOOK = {
    'darhanio.folder.pos': 'top', 'darhanio.title.off': '1', 'darhanio.hv.cols': '2',
    'darhanio.viewer-look': '{"tone":"dark","dim":59,"blur":24,"shadow":100}',
    'darhanio.lab.calc': '1', 'darhanio.lab.calendar': '1', 'darhanio.lab.sync': '1',
    // масштаб 130 % новому — на любом экране (zoom.js читает метку). Прежним — как было.
    'darhanio.zoom.def': '1.3',
    'darhanio.chatDay': '1', // имя нового чата по дате — вкл (прежним — метка mig 4 ниже)
  };
  const raw = (k) => read(localStorage, k, (x) => x); // get() при загрузке нельзя: его ветка вида — core/store-2.js
  const mig = raw('darhanio.mig');
  const all = mig == null ? read(localStorage, '', () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))) || [] : [];
  const old = mig != null || all.some((k) => k.startsWith('darhanio.') && !/^darhanio\.(zoom|wco-|reloaded)/.test(k));
  if (mig == null) {
    if (old && raw('darhanio.lab.sync') == null) put(localStorage, 'darhanio.lab.sync', '1');
    if (!old) { // r11-temy: новому — окно выбора темы (feat/themes-first.js) и вид автора (NEW_LOOK)
      put(localStorage, 'darhanio.temy.first', 'ask');
      for (const [k, v] of Object.entries(NEW_LOOK)) put(localStorage, k, v);
    }
  }
  /* с 12.12 NEW_LOOK
     писал новому раскладку просмотра «панель сверху» — не его выбор. Снимаем — будет умолчание, справа: новый (метка
     darhanio.temy.first), ровно та строка и нет копии в chrome.storage (выбор из меню её пишет, vwSave в feat/viewer.js). */
  const VW_NEW_TOP = '{"draw":"top","ctrl":"tr","zoom":"bl","nav":"br"}';
  if (raw('darhanio.temy.first') != null && raw('darhanio.vwLayout') === VW_NEW_TOP) {
    extCall((st) => st.get('darhanio.vwLayout').then((o) => o?.['darhanio.vwLayout'] == null && raw('darhanio.vwLayout') === VW_NEW_TOP
      && put(localStorage, 'darhanio.vwLayout', null), () => false));
  }
  /* r7-magazin2 (решение 5, 11.12): «Калькулятор» и «Календарь» — в «Лабораторию»: у прежних (есть метка '1' или наши
     ключи) — вкл, как было; у новых тоже вкл — NEW_LOOK выше (r12). Метка '2' — решено. */
  if (!(+mig >= 2)) {
    for (const k of ['darhanio.lab.calc', 'darhanio.lab.calendar']) if (old && raw(k) == null) put(localStorage, k, '1');
    put(localStorage, 'darhanio.mig', '2');
  }
  /* r40-zametki-dubl: прежний
     автопоказ при свёртке «Недавних» сам записывал darhanio.nav.notes='1'. Флажок теперь по умолчанию снят, но эта «1»
     открыла бы заметки без кнопки. Один раз (метка '3') снимаем «1» у всех: кнопкой ли открыты, по ключам не различить
     (и при снятом флажке: свёртка могла записать «1» до снятия) — кнопка «Заметки» откроет снова. */
  if (!(+mig >= 3)) {
    if (raw('darhanio.nav.notes') === '1') put(localStorage, 'darhanio.nav.notes', null);
    put(localStorage, 'darhanio.mig', '3');
  }
  /* имя
     нового чата по дате (feat/chatday.js) было по умолчанию выкл — у человека так и не включилось. Теперь вкл: новому —
     NEW_LOOK, прежним один раз (метка '4') — у кого ключа нет; выключить — «Лаборатория» → «Называть новый чат датой»
     (выкл = ключа нет, после метки больше не включаем). */
  if (!(+mig >= 4)) {
    if (raw('darhanio.chatDay') == null) put(localStorage, 'darhanio.chatDay', '1');
    put(localStorage, 'darhanio.mig', '4');
  }
  /* 16.12: один раз (метка '5') прежним — то, что новый получает сразу.
     – «Разбирать мои сообщения»: '0' прежним молча ставил r7-laba (11.12), не они сами. Свой «Выкл» (меню, «Не сейчас» в
       окне согласия) пишет тот же '0' в тот же ключ, их не различить — '0' снимаем у всех: пустой ключ — вкл, как у нового
       (магазинная сборка при первом длинном сообщении спросит согласие, feat/improve.js).
     – вид автора (NEW_LOOK) — где ключа нет: папка сверху, название чата скрыто, две колонки плиток, вид просмотрщика.
       Свой выбор папки, колонок и вида — ключ со значением, его не трогаем; «название показывать» и сброс вида
       просмотрщика ключ удаляют — не различить, получат вид автора. «Лаборатория» и имя по дате здесь не трогаем: прежним
       их уже включили метки 1, 2 и 4, нет ключа — значит, выключил сам. Масштаб 130 % прежним не пишем: «прежнему — 100 %»
       (r11-temy, zoom.js) держит и зона levaya/umolch-novyj — менять вместе, отдельным решением.
     Сменил после метки — так и остаётся. */
  const LOOK_OLD = ['darhanio.folder.pos', 'darhanio.title.off', 'darhanio.hv.cols', 'darhanio.viewer-look'];
  if (!(+mig >= 5)) {
    if (raw('darhanio.improve') === '0') put(localStorage, 'darhanio.improve', null);
    if (old) for (const k of LOOK_OLD) if (raw(k) == null) put(localStorage, k, NEW_LOOK[k]);
    put(localStorage, 'darhanio.mig', '5');
  }
  // После очистки данных сайта NEW_LOOK уже занял место вида просмотрщика. Копия из расширения важнее
  // стартового значения, но не прежнего выбора и не правки, сделанной за время чтения chrome.storage.
  const restoreCopy = (k, copy) => {
    const value = typeof copy === 'string' && parse(copy);
    if (!value || typeof value !== 'object') return false;
    const initial = old ? null : NEW_LOOK[k] ?? null;
    return raw(k) === initial && put(localStorage, k, copy);
  };
  /* r6-fony: живые фоны убраны. Зачем
     миграция: у кого был выбран живой фон (darhanio.fon), тот после обновления видел бы тему, лежавшую под фоном (часто
     «Чёрную»), — молча, без подсказки, ставим тему по умолчанию, как «По умолчанию» (ключ темы пуст → DEFAULT_THEME), и
     убираем ключи фона: общий слой, записи чатов, снимок вкладки. Здесь, а не в зоне тем: файл выше core/store-2.js —
     снимок вкладки чистим до того, как слой вида его прочтёт. Без метки «сделано»: нет ключей фона — ничего не пишем. */
  const FON_OLD = ['darhanio.fon', 'darhanio.fon.glass', 'darhanio.fon.glass.chat', 'darhanio.fon.speed'];
  const fonOff = (v) => { // v — слой вида { ключ: значение }; true — что-то убрали
    if (!v || typeof v !== 'object' || !FON_OLD.some((k) => k in v)) return false;
    if (v[FON_OLD[0]]) Object.assign(v, { 'darhanio.theme': null, 'darhanio.custom-active': null });
    for (const k of FON_OLD) delete v[k];
    return true;
  };
  try {
    const tema = localStorage.getItem(FON_OLD[0]) ? ['darhanio.theme', 'darhanio.custom-active'] : [];
    for (const k of [...FON_OLD, ...tema]) localStorage.removeItem(k);
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i), s = k?.startsWith('darhanio.look.chat.') ? localStorage.getItem(k) : null;
      const r = s?.includes('darhanio.fon') ? parse(s) : null;
      if (fonOff(r?.v)) localStorage.setItem(k, JSON.stringify(r));
    }
    const tab = parse(sessionStorage.getItem('darhanio.look'));
    if (fonOff(tab?.v)) sessionStorage.setItem('darhanio.look', JSON.stringify(tab));
  } catch {}
  /* r6-moduli: сборка для магазина до r6-moduli была без права storage — ключи 'ext' писались в localStorage (запасной
     путь; darhanio.improved — feat/improve.js). Теперь право есть, и chrome.storage пуст: без переноса записи пропали
     бы. Переносим один раз (в chrome.storage — только если там пусто) и убираем из localStorage. Приставки (darhanio.shots.
     и др.) без права жили только в памяти, переносить нечего; 'ext' с copy: 'local' и так читает localStorage (get). */
  for (const [k, d] of Object.entries(SEED)) {
    const s = d === X && !k.endsWith('.') ? read(localStorage, k, (x) => x) : null;
    if (s == null) continue;
    unmoved.set(k, s);
    const p = extCall((st) => st.get(k).then(async (o) => {
      // Если в Chrome уже есть часть истории, feat/improve.js объединит записи по id и времени правки.
      if (k === 'darhanio.improved' && o?.[k] != null) return;
      if (o?.[k] == null) await st.set({ [k]: unstr(s) });
      if (raw(k) === s) put(localStorage, k, null);
      unmoved.delete(k);
    }).catch((e) => fail(k, e)));
    if (p) moving.set(k, p.finally(() => moving.delete(k)));
  }
  // Общий слой вида (core/store-2.js) — вид новой вкладки: ключ как есть в localStorage. Пишет выбор первого открытия
  // (feat/themes-first.js); выбор в меню идёт снимком вкладки (lookPut).
  const lookBase = (k, v) => put(localStorage, k, v);
  D.store = {
    LOOK_PANELS, get, set, del, lookBase, restoreCopy, fail, failedKeys: () => failed,
  };
})();
