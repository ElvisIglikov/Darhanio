// feat/ext-api.js — расширения: что видит модуль (globalThis.DarhanioExt, быстрая модель ask), загрузка ext/<id>.js через фон, «Моё расширение», кнопка «…» правой полосы.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL, D.on, D.signal, D.t, feat/ext.js (D.ext.EXT_LIST, D.ext.EXT_OPEN_KEY, D.ext.extRu +2),
//   kit/api.js (D.api.ask, D.api.FAST, D.api.warm +1), kit/toast.js (D.ui.toast, D.ui.undoToast),
//   feat/fonts.js (D.fonts.PANEL_FONTS, D.fonts.panelFontLoad),
//   feat/nav-order.js (D.navOrder.extPins, D.navOrder.extPinSet), feat/ext-dock.js (D.ext.wdockState, D.ext.wdockSet),
//   feat/glass.js (D.glass.promptInsert, D.glass.promptFallback), feat/nav-notes.js (D.navNotes.ver),
//   core/store.js (D.store.fail), feat/html.js (D.hv.hvIcon), feat/nav-own.js (D.navOrder.navOwnHas),
//   feat/mods.js (D.mods.load), feat/mods-chat.js (D.modsChat.doc).
// Зовут: feat/nav-own.js ×2, feat/nav-vidzhet.js ×2, feat/ext-dock.js ×1, feat/ext-wbar.js ×1, feat/mods.js ×1,
//   feat/mods-okno.js ×1, feat/nav-notes.js ×1.
// Отдаёт D.ext: extLoad, extOpen, extAddOwn, extMoreBtn.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - всё, через что модуль и человек входят в расширения: модуль получает DarhanioExt (float и menu — feat/ext.js,
//     ask — D.api), человек — строки левой панели (feat/nav-own.js: «Калькулятор», «Мои модули», «Моё
//     расширение»…; до 13.12 — пункты вверху меню «…» шапки). Загрузка extLoad — одна на модуль: её берут extOpen,
//     подъём окон после F5, панель над полем ввода (feat/ext-dock.js) и виджет слева (feat/nav-vidzhet.js).
//   - распил-2 (10.12): перенос строк 325–533 прежнего feat/ext.js; две строки зовут имена поздних частей
//     через D.ext в момент вызова (undock — D.ext.wdockState/wdockSet).
// Камни:
//   - модуль ext/<id>.js грузит фон (background.js, darhanio:ext) в мир этого скрипта (ISOLATED): странице claude.ai
//     DarhanioExt не виден; новая копия скрипта снимает DarhanioExt своим signal.
//   - «…» ищется только среди чужих кнопок .epitaxy-titlebar-end (extOwnInEnd): у <html> всегда есть классы
//     eo-*, поиск по всем предкам находил наши узлы вместо «…».
// Проверка: tools/test/zones/rasshireniya/svoe.js (договор DarhanioExt на макете svoe-rasshirenie); подробно —
//   docs/resheniya/rasshireniya.md.
// Образец вызова:
//   D.ext.extOpen('calc');                        // загрузить ext/calc.js (если ещё нет) и открыть окно
//   const calc = await X.need('calc');            // из модуля: другой модуль без окна (заметки считают калькулятором)
(() => {
  const D = globalThis.Darhanio;
  const { SEL, signal } = D;
  const { EXT_LIST, EXT_OPEN_KEY, extRu, extFloat, extMenu } = D.ext; // feat/ext.js
  /* ── Быстрая модель для расширений (ask) — общий вход D.api.ask (kit/api.js, Р2.6; переход Р3.10): служебный временный
     чат claude.ai (is_temporary, размышление выкл.), ответ потоком до message_stop. Чат — один на владельца (окно
     калькулятора), пока он открыт; каждый вопрос — новая ветка от корня, прошлые вопросы модель не видит; удаляет
     release (закрыли окно), уход со страницы и выключение копии — всё это теперь в kit/api.js. Тратит лимит подписки —
     модулям звать только когда сами не справились (калькулятор сначала разбирает выражение сам). Модель — самая быстрая
     из D.api.FAST, claude.ai её не принял — следующая, затем без поля model. Ответ модулю — { text, model, ms },
     при пределе длины ещё partial: true. Ошибка — Error с why. */
  const EXT_ASK_T = { headers: 12e3, idle: 15e3, total: 30e3 }; // прежние сроки окна калькулятора (у D.api по умолчанию дольше)
  async function extAsk(text, { system = '', owner = 'ext', signal: sg } = {}) {
    const stat = {};
    const out = await D.api.ask({ prompt: text, system, owner, signal: sg, model: D.api.FAST, stat, times: EXT_ASK_T });
    // ── dev:start (какая модель ответила и за сколько — для проверки на стенде)
    try { localStorage.setItem('darhanio.debug.extask', JSON.stringify({ model: stat.model || '', asked: stat.asked || '', ms: stat.ms })); } catch {}
    // ── dev:end
    const result = { text: out, model: stat.model || '', ms: stat.ms };
    if (stat.stop === 'max_tokens') result.partial = true;
    return result;
  }

  // ── API для модулей ──
  // Кнопки встроенных модулей. При запрете буфера прежнее содержимое могло попасть в следующую вставку.
  async function extCopy(text, message, ms) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      if (!signal.aborted) D.ui.toast(D.t('Не удалось скопировать. Проверьте доступ к буферу обмена', 'Couldn’t copy. Check clipboard access'), 3500);
      return;
    }
    if (!signal.aborted) D.ui.toast(message, ms);
  }
  const extMods = new Map(); // id → { open, close }
  // Заметки загружаются тем же способом, но их единственный вход — строка левой панели.
  // две версии — notes-a и notes-b, каждая из своей папки, первым — общий слой формата.
  // Старое имя 'notes' (extOpen, extLoad) ведёт в активную: darhanio.notes.ver, feat/nav-notes.js.
  const NOTES = ['notes-a', 'notes-b'];
  const notesFiles = (id) => ['ext/notes-format.js', ...['notes-draw', 'notes-files', 'notes'].map((f) => `ext/${id}/${f}.js`)];
  const moduleOf = (id) => NOTES.includes(id) ? { id, files: notesFiles(id) } : EXT_LIST.find((e) => e.id === id);
  const realId = (id) => (id === 'notes' ? `notes-${D.navNotes?.ver() || 'a'}` : id);
  const extStyles = new Map(); // путь → обещание: стиль стоит (или файл не прочёлся)
  globalThis.DarhanioExt = Object.freeze({
    version: 1,
    signal, // новая копия скрипта (автообновление) — модуль снимает всё своё
    ru: extRu,
    t: D.t, // r20-hvosty: слово на языке claude.ai, пара — в перевод уже стоящих подписей (kit/text.js): смена языка без F5
    onLang: (fn) => D.on('lang', fn), // r21-yazyk: claude.ai сменил язык (kit/text.js) → fn; отдаёт off. Календарь перерисовывает месяцы
    register(id, mod) { if (moduleOf(id) && typeof mod?.open === 'function') extMods.set(id, mod); },
    float: extFloat,
    menu: extMenu,
    ask: extAsk,
    warm: D.api.warm,
    release: D.api.release,
    toast: D.ui.toast,
    copyText: extCopy,
    storeFail: (k, e) => D.store.fail(k, e), // r17-hranenie: своя запись в chrome.storage не прошла (e) или прошла (null) — сторож
    undo: D.ui.undoToast, // плашка «Удалено · Отменить» с отсчётом 5 с (раздел 16) — как у закладок и окон HTML
    icon: D.hv.hvIcon,
    // Шрифты — те же, что в меню шрифтов Darhanio (PANEL_FONTS): «Как в чате» здесь — системный шрифт интерфейса.
    fonts: () => D.fonts.PANEL_FONTS.map((f) => (f.id === 'chat' ? { id: 'system', name: D.t('Системный', 'System'), css: 'var(--cds-font-sans, system-ui, sans-serif)' } : { id: f.id, name: f.name, css: f.css })),
    fontLoad: () => D.fonts.panelFontLoad(),
    need: extLoad, // другой модуль без окна: заметки берут разбор выражений у калькулятора
    // Пункт «Закрепить в панели слева» для меню модуля («чтобы я мог калькулятор закрепить… через ⋯»).
    // Модуль со своей строкой слева (Калькулятор, Календарь, Заметки, Мои модули) — null: строка и так на месте.
    pinItem: (id) => { if (D.navOrder.navOwnHas(id)) return null; const p = D.navOrder.extPins()[id] || ''; return { label: D.t('Закрепить в панели слева', 'Pin to left sidebar'), icon: 'pin', checked: p === 'left', fn: () => D.navOrder.extPinSet(id, p === 'left' ? '' : 'left') }; },
    // Панель над полем ввода (раздел 68б): модуль сам закрывает её своей кнопкой ×.
    undock: (id) => { if (D.ext.wdockState().id === id) D.ext.wdockSet(''); },
    // Стили модуля — <style> из файла пакета (как content.css): новая копия скрипта ставит свежие. Отдаёт обещание:
    // стиль стоит — заметки ставят корень версии после него, без вспышки неоформленной карточки.
    style(path) {
      if (extStyles.has(path)) return extStyles.get(path);
      const st = document.createElement('style');
      st.dataset.eoExtCss = path;
      const ready = fetch(chrome.runtime.getURL(path)).then((r) => r.text()).then((css) => {
        if (signal.aborted) return;
        document.querySelectorAll(`style[data-eo-ext-css="${CSS.escape(path)}"]`).forEach((x) => x !== st && x.remove());
        st.textContent = css;
        document.documentElement.append(st);
      }).catch(() => {});
      extStyles.set(path, ready);
      return ready;
    },
  });
  signal.addEventListener('abort', () => { if (globalThis.DarhanioExt?.signal === signal) delete globalThis.DarhanioExt; });

  // Модуль загружен (без окна): заметки считают строки калькулятором, панель над полем ввода зовёт dock (раздел 68б).
  // Одна загрузка на модуль — два вызова подряд не грузят файл дважды.
  const extLoading = new Map();
  function extLoad(id) {
    id = realId(id);
    const mod = moduleOf(id);
    if (!mod) return Promise.resolve(null);
    if (extMods.has(id)) return Promise.resolve(extMods.get(id));
    if (mod.user) return D.mods.load(id); // модуль пользователя — из хранилища, feat/mods.js
    if (!extLoading.has(id)) {
      extLoading.set(id, new Promise((done) => {
        try { chrome.runtime.sendMessage({ type: 'darhanio:ext', id, files: mod.files }, (x) => done(chrome.runtime.lastError ? { error: chrome.runtime.lastError.message } : x || {})); } catch (e) { done({ error: String(e?.message || e) }); }
      }).then((res) => {
        extLoading.delete(id);
        if (signal.aborted) return null;
        if (!extMods.has(id)) { D.ui.toast(D.t(`Не загрузилось: ${res?.error || 'нет файла'}`, `Failed to load: ${res?.error || 'no file'}`), 3500); return null; }
        return extMods.get(id);
      }));
    }
    return extLoading.get(id);
  }
  async function extOpen(id, opts = {}) {
    const m = await extLoad(id);
    m?.open(opts); // opts.restore — подняли после F5: фокус не забирать (человек печатает в чат)
  }
  // После F5 и автообновления — окна, что были открыты в этой вкладке.
  setTimeout(() => {
    if (signal.aborted) return;
    let l = [];
    try { l = JSON.parse(sessionStorage.getItem(EXT_OPEN_KEY) || '[]'); } catch {}
    if (Array.isArray(l)) for (const id of l) extOpen(id, { restore: true });
  }, 300);

  /* «Моё расширение» (бывш. «Добавить своё расширение»): в поле ввода — просьба к Claude сделать
     расширение по образцу калькулятора; человек дописывает в конце, что хочет (курсор там), и отправляет сам. Мы не
     отправляем. */
  // r6-moduli2: не форк, а модуль — один файл <имя>.darhanio.js по docs/X-API.md; ставится из чата (feat/mods-chat.js).
  const extOwnText = () => (extRu()
    ? `Сделай модуль Darhanio — своё окошко в меню «…» справа и в «Расширениях» левой панели, как калькулятор. Пришли один файл <имя>.darhanio.js целиком по контракту DarhanioExt api 2: ${D.modsChat.doc()} (там шапка darhanio-module, все вызовы, ограничения и пример модуля). Вид, меню правой кнопкой и клавиши — как у калькулятора. Я установлю его из чата: правая кнопка по файлу → «Установить модуль». Что хочу: `
    : `Build a Darhanio module: my own little window in the "…" menu on the right and under "Extensions" in the left sidebar, like the calculator. Send one whole file <name>.darhanio.js following the DarhanioExt api 2 contract: ${D.modsChat.doc()} (the darhanio-module header, every call, limits and a full sample module). Look, right-click menu and keys like the calculator. I will install it from the chat: right-click the file → "Install module". What I want: `);
  async function extAddOwn() {
    const ed = document.querySelector(`${SEL.prompt} [contenteditable="true"]`);
    if (/Сделай модуль Darhanio|Build a Darhanio module/.test(ed?.textContent || '')) { ed.focus(); return D.ui.toast(D.t('Просьба уже в поле ввода', 'Already in the message box')); }
    const text = extOwnText();
    if (await D.glass.promptInsert(text)) {
      D.ui.toast(D.t('Просьба в поле ввода. Допишите, что хочется, и отправьте', 'Request added. Add what you want and send'), 4200);
      document.querySelector('.eo-toast')?.setAttribute('data-eo-toast-dot', '');
      return;
    }
    return D.glass.promptFallback(text);
  }

  // ── Кнопка «…» правой полосы — кнопка меню в .epitaxy-titlebar-end (не наши .eo-*): рядом с ней кнопки виджетов (feat/ext-wbar.js). ──
  /* Пунктов расширений в её меню больше нет: строки левой панели (feat/nav-own.js) и виджет на месте заметок
     (feat/nav-vidzhet.js); прежние extMenuTarget и extMenuItems (вставка, стрелки, скрепка «в шапку») убраны. */
  /* (ответ 11 на вопросы 09.12: «чинить»): раньше «свой узел» искали closest('[class*="eo-"]') по всем предкам —
     а у <html> классы eo-dock, eo-tabline… есть всегда, и «…» не находилась никогда: пункты расширений всегда уходили
     в ⌄. Теперь своим считается только узел с классом eo-* от самой кнопки до .epitaxy-titlebar-end (наша кнопка или
     наша обёртка в полосе); предки выше полосы не в счёт. Сперва — кнопка с подписью «Ещё»/«More», потом любая с меню. */
  const extOwnInEnd = (b) => {
    for (let e = b; e; e = e.parentElement) {
      if ([...e.classList].some((c) => c.startsWith('eo-'))) return true;
      if (e.classList.contains('epitaxy-titlebar-end')) return false;
    }
    return false;
  };
  const extMoreBtn = (bar) => {
    const end = [...(bar?.querySelectorAll('.epitaxy-titlebar-end') || [])];
    const all = (sel) => end.flatMap((x) => [...x.querySelectorAll(sel)]).filter((b) => !extOwnInEnd(b));
    // Запасной поиск — последняя кнопка с меню в полосе («…» стоит правее «Поделиться» и «Панели активности»), не они сами.
    return all('button[aria-label^="Ещё"], button[aria-label^="More"]')[0]
      || all(':is([aria-haspopup="menu"], [aria-haspopup="true"]):not([aria-label^="Поделиться"], [aria-label^="Share"], [aria-label="Панель активности"], [aria-label="Activity panel"])').at(-1);
  };

  Object.defineProperties(D.ext, Object.getOwnPropertyDescriptors({
    extLoad, extOpen, extAddOwn, extMoreBtn,
  }));
})();
