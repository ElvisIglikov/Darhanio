// feat/ext-api.js — расширения: что видит модуль (globalThis.DarhanioExt, быстрая модель ask), загрузка ext/<id>.js через фон, «Моё расширение» и пункты в меню «…».
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/64-ext.css.
// Опоры: D.SEL, D.el, D.menu, D.on, D.signal, D.t, feat/ext.js (D.ext.EXT_LIST, D.ext.EXT_OPEN_KEY, D.ext.extRu +2),
//   kit/api.js (D.api.ask, D.api.FAST, D.api.warm +1),
//   feat/ext-dock.js (D.ext.wdockState, D.ext.wdockSet, D.ext.WBAR), kit/toast.js (D.ui.toast, D.ui.undoToast),
//   feat/fonts.js (D.fonts.PANEL_FONTS, D.fonts.panelFontLoad),
//   feat/nav-order.js (D.navOrder.extPins, D.navOrder.extPinSet), core/store.js (D.store.fail),
//   feat/html.js (D.hv.hvIcon), feat/mods.js (D.mods.load), feat/mods-chat.js (D.modsChat.doc),
//   feat/glass.js (D.glass.promptInsert), feat/ext-wbar.js (D.ext.wbarPinBtn).
// Зовут: feat/nav-own.js ×2, core/loop-2.js ×1, feat/ext-dock.js ×1, feat/ext-wbar.js ×1, feat/mods.js ×1,
//   feat/mods-okno.js ×1, feat/nav-notes.js ×1.
// Отдаёт D.ext: extLoad, extOpen, extAddOwn, extMoreBtn, extMenuItems.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - всё, через что модуль и человек входят в расширения: модуль получает DarhanioExt (float и menu — feat/ext.js,
//     ask — D.api), человек — пункты «Калькулятор»… и «Моё расширение» вверху меню «…» шапки (extMenuItems, его зовёт
//     цикл core/loop-2.js). Загрузка extLoad — одна на модуль: её берут extOpen, подъём окон после F5 и панель над
//     полем ввода (feat/ext-dock.js). Пункты «…» отдельно — около 100 строк (мельче 150): это тот же вход (extOpen).
//   - распил-2 (10.12): перенос строк 325–533 прежнего feat/ext.js; две строки зовут имена поздних частей
//     через D.ext в момент вызова (undock — D.ext.wdockState/wdockSet; скрепка в пункте — D.ext.WBAR, D.ext.wbarPinBtn).
// Камни:
//   - модуль ext/<id>.js грузит фон (background.js, darhanio:ext) в мир этого скрипта (ISOLATED): странице claude.ai
//     DarhanioExt не виден; новая копия скрипта снимает DarhanioExt своим signal.
//   - «…» ищется только среди чужих кнопок .epitaxy-titlebar-end (extOwnInEnd): у <html> всегда есть классы
//     eo-*, поиск по всем предкам уводил пункты в ⌄. Нет «…» — пункты в меню ⌄ сессии, под пунктами chevMenuItems.
// Проверка: tools/test/zones/rasshireniya/svoe.js (договор DarhanioExt на макете svoe-rasshirenie), vidzhety.js
//   (скрепка в пункте «…»); подробно — docs/resheniya/rasshireniya.md.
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
     из D.api.FAST, claude.ai её не принял — следующая, затем без поля model. Ответ модулю — прежней формы
     { text, model, ms }, ошибка — Error с why (DarhanioExt не меняется). */
  const EXT_ASK_T = { headers: 12e3, idle: 15e3, total: 30e3 }; // прежние сроки окна калькулятора (у D.api по умолчанию дольше)
  async function extAsk(text, { system = '', owner = 'ext', signal: sg } = {}) {
    const stat = {};
    const out = await D.api.ask({ prompt: text, system, owner, signal: sg, model: D.api.FAST, stat, times: EXT_ASK_T });
    // ── dev:start (какая модель ответила и за сколько — для проверки на стенде)
    try { localStorage.setItem('darhanio.debug.extask', JSON.stringify({ model: stat.model || '', asked: stat.asked || '', ms: stat.ms })); } catch {}
    // ── dev:end
    return { text: out, model: stat.model || '', ms: stat.ms };
  }

  // ── API для модулей ──
  const extMods = new Map(); // id → { open, close }
  const extStyles = new Map(); // путь → <style>
  globalThis.DarhanioExt = Object.freeze({
    version: 1,
    signal, // новая копия скрипта (автообновление) — модуль снимает всё своё
    ru: extRu,
    t: D.t, // r20-hvosty: слово на языке claude.ai, пара — в перевод уже стоящих подписей (kit/text.js): смена языка без F5
    onLang: (fn) => D.on('lang', fn), // r21-yazyk: claude.ai сменил язык (kit/text.js) → fn; отдаёт off. Календарь перерисовывает месяцы
    register(id, mod) { if (EXT_LIST.some((e) => e.id === id) && typeof mod?.open === 'function') extMods.set(id, mod); },
    float: extFloat,
    menu: extMenu,
    ask: extAsk,
    warm: D.api.warm,
    release: D.api.release,
    toast: D.ui.toast,
    storeFail: (k, e) => D.store.fail(k, e), // r17-hranenie: своя запись в chrome.storage не прошла (e) или прошла (null) — сторож
    undo: D.ui.undoToast, // плашка «Удалено · Отменить» с отсчётом 5 с (раздел 16) — как у закладок и окон HTML
    icon: D.hv.hvIcon,
    // Шрифты — те же, что в меню шрифтов Darhanio (PANEL_FONTS): «Как в чате» здесь — системный шрифт интерфейса.
    fonts: () => D.fonts.PANEL_FONTS.map((f) => (f.id === 'chat' ? { id: 'system', name: extRu() ? 'Системный' : 'System', css: 'var(--cds-font-sans, system-ui, sans-serif)' } : { id: f.id, name: f.name, css: f.css })),
    fontLoad: () => D.fonts.panelFontLoad(),
    need: extLoad, // другой модуль без окна: заметки берут разбор выражений у калькулятора
    // Пункт «Закрепить в панели слева» для меню модуля («чтобы я мог калькулятор закрепить… через ⋯»).
    pinItem: (id) => { const p = D.navOrder.extPins()[id] || ''; return { label: extRu() ? 'Закрепить в панели слева' : 'Pin to sidebar', icon: 'pin', checked: p === 'left', fn: () => D.navOrder.extPinSet(id, p === 'left' ? '' : 'left') }; },
    // Панель над полем ввода (раздел 68б): модуль сам закрывает её своей кнопкой ×.
    undock: (id) => { if (D.ext.wdockState().id === id) D.ext.wdockSet(''); },
    // Стили модуля — <style> из файла пакета (как content.css): новая копия скрипта ставит свежие.
    style(path) {
      if (extStyles.has(path)) return;
      const st = document.createElement('style');
      st.dataset.eoExtCss = path;
      extStyles.set(path, st);
      fetch(chrome.runtime.getURL(path)).then((r) => r.text()).then((css) => {
        if (signal.aborted) return;
        document.querySelectorAll(`style[data-eo-ext-css="${CSS.escape(path)}"]`).forEach((x) => x !== st && x.remove());
        st.textContent = css;
        document.documentElement.append(st);
      }).catch(() => {});
    },
  });
  signal.addEventListener('abort', () => { if (globalThis.DarhanioExt?.signal === signal) delete globalThis.DarhanioExt; });

  // Модуль загружен (без окна): заметки считают строки калькулятором, панель над полем ввода зовёт dock (раздел 68б).
  // Одна загрузка на модуль — два вызова подряд не грузят файл дважды.
  const extLoading = new Map();
  function extLoad(id) {
    if (!EXT_LIST.some((e) => e.id === id)) return Promise.resolve(null);
    if (extMods.has(id)) return Promise.resolve(extMods.get(id));
    if (EXT_LIST.find((e) => e.id === id).user) return D.mods.load(id); // модуль пользователя — из хранилища, feat/mods.js
    if (!extLoading.has(id)) {
      extLoading.set(id, new Promise((done) => {
        try { chrome.runtime.sendMessage({ type: 'darhanio:ext', id, files: EXT_LIST.find((e) => e.id === id).files }, (x) => done(chrome.runtime.lastError ? { error: chrome.runtime.lastError.message } : x || {})); } catch (e) { done({ error: String(e?.message || e) }); }
      }).then((res) => {
        extLoading.delete(id);
        if (signal.aborted) return null;
        if (!extMods.has(id)) { D.ui.toast(extRu() ? `Не загрузилось: ${res?.error || 'нет файла'}` : `Failed to load: ${res?.error || 'no file'}`, 3500); return null; }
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
    if (/Сделай модуль Darhanio|Build a Darhanio module/.test(ed?.textContent || '')) { ed.focus(); return D.ui.toast(extRu() ? 'Просьба уже в поле ввода' : 'Already in the message box'); }
    const text = extOwnText();
    if (await D.glass.promptInsert(text)) {
      D.ui.toast(extRu() ? 'Просьба в поле ввода. Допишите, что хочется, и отправьте' : 'Request added. Say what you want and send', 4200);
      document.querySelector('.eo-toast')?.setAttribute('data-eo-toast-dot', '');
      return;
    }
    try { await navigator.clipboard.writeText(text); D.ui.toast(extRu() ? 'Просьба скопирована — вставьте в поле ввода ⌘V' : 'Copied: paste into the message box ⌘V', 4000); }
    catch { D.ui.toast(extRu() ? 'Не получилось вставить просьбу: поле ввода не найдено' : 'Message box not found', 4000); }
  }

  // ── Пункты в меню «…» ──
  // Кнопка «…» правой полосы — кнопка меню в .epitaxy-titlebar-end (не наши .eo-*). Её нет — меню ⌄ сессии.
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
  function extMenuTarget(trig) {
    const bar = trig?.closest('.epitaxy-titlebar');
    if (!bar) return false;
    const more = extMoreBtn(bar);
    if (more) return trig === more || more.contains(trig) || trig.contains(more);
    return D.menu.inject.isChev(trig);
  }
  function extMenuItems() {
    for (const menu of document.querySelectorAll('[role="menu"]')) {
      if (menu.closest('.eo-ctx, .eo-pf-sub') || menu.querySelector(':scope [data-eo-ext-item]')) continue;
      const lid = menu.getAttribute('aria-labelledby');
      const trig = lid && document.getElementById(lid);
      if (!extMenuTarget(trig)) continue;
      const natives = [...menu.querySelectorAll('[role="menuitem"]')].filter((x) => !x.matches('[data-eo-chev-item], [data-eo-ext-item]'));
      const tpl = natives.find((x) => !x.hasAttribute('aria-haspopup')) || natives[0];
      if (!tpl) continue;
      const ru = extRu();
      const mk = (label, icon, fn) => {
        const item = tpl.cloneNode(true);
        for (const a of ['id', 'data-highlighted', 'aria-disabled', 'data-disabled', 'aria-describedby', 'aria-keyshortcuts', 'data-cds-shortcut', 'aria-haspopup', 'aria-expanded', 'data-state', 'aria-checked', 'data-eo-rare']) item.removeAttribute(a); // шаблоном мог стать спрятанный пункт
        item.setAttribute('data-eo-ext-item', '');
        item.tabIndex = -1;
        item.querySelectorAll('kbd, [data-cds-shortcut-cap]').forEach((k) => k.remove());
        const old = item.querySelector('svg, [data-cds="Icon"]');
        const sz = Math.round(tpl.querySelector('svg, [data-cds="Icon"]')?.getBoundingClientRect().width || 16) || 16;
        const svg = D.hv.hvIcon(icon, sz);
        svg.classList.add('eo-ext-ico');
        if (old) old.replaceWith(svg);
        const texts = [];
        const walk = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) if (walk.currentNode.nodeValue.trim()) texts.push(walk.currentNode);
        if (texts.length) { texts[0].nodeValue = label; texts.slice(1).forEach((t) => (t.nodeValue = '')); } else item.append(label);
        if (!old) item.prepend(D.el('span', { class: 'eo-mi-icon', 'aria-hidden': 'true' }, svg)); // место 20 px, как у D.menu.inject: подписи наших пунктов в одну линию
        item.addEventListener('pointerenter', () => { item.setAttribute('data-highlighted', ''); item.focus({ preventScroll: true }); });
        item.addEventListener('pointerleave', () => item.removeAttribute('data-highlighted'));
        item.addEventListener('focus', () => item.setAttribute('data-highlighted', ''));
        item.addEventListener('blur', () => item.removeAttribute('data-highlighted'));
        item.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
          setTimeout(fn, 60); // меню закрылось и вернуло фокус — тогда окно или вставка в поле
        });
        for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) item.addEventListener(t, (e) => e.stopPropagation());
        return item;
      };
      const items = EXT_LIST.map((x) => {
        const item = mk(ru ? x.ru : x.en, x.icon, () => extOpen(x.id));
        if (D.ext.WBAR.some((w) => w.id === x.id)) item.append(D.ext.wbarPinBtn(x.id));
        return item;
      });
      items.push(mk(ru ? 'Моё расширение' : 'My extension', 'puzzle', extAddOwn));
      const d = D.menu.inject.sep(menu);
      d.setAttribute('data-eo-ext-item', '');
      // Свои пункты — сверху меню, под чертой родные (правило Darhanio: наши пункты в системных меню — сверху; решение
      // 08.12, — и «Калькулятор» с «Добавить своё расширение»). Есть пункты ⌄ (chevMenuItems) — сразу под ними.
      const chevSep = [...menu.querySelectorAll('[data-eo-chev-item][role="separator"]')].at(-1);
      const first = [...menu.querySelectorAll('[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="separator"]')].find((x) => !x.matches('[data-eo-chev-item], [data-eo-ext-item]'));
      if (chevSep) chevSep.after(...items, d);
      else if (first) first.before(...items, d);
      else menu.append(...items);
      /* Стрелки: родные пункты знает только claude.ai — с последнего родного ↓ ведём на наши, с наших ↑↓ — сами
         (по кругу, как у claude.ai), Enter и пробел — нажатие. */
      menu.addEventListener('keydown', (e) => {
        const all = [...menu.querySelectorAll('[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]')].filter((x) => x.getClientRects().length && x.getAttribute('aria-disabled') !== 'true');
        const cur = document.activeElement?.closest?.('[role^="menuitem"]');
        const i = all.indexOf(cur);
        const ours = cur?.hasAttribute('data-eo-ext-item');
        if ((e.key === 'Enter' || e.key === ' ') && ours) { e.preventDefault(); e.stopPropagation(); cur.click(); return; }
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        const next = all[(i + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length];
        if (!ours && !next?.hasAttribute('data-eo-ext-item')) return; // между родными — как было
        e.preventDefault();
        e.stopPropagation();
        cur?.removeAttribute('data-highlighted');
        next?.focus({ preventScroll: true });
      }, { capture: true });
    }
  }
  signal.addEventListener('abort', () => document.querySelectorAll('[data-eo-ext-item]').forEach((x) => x.remove()));

  Object.defineProperties(D.ext, Object.getOwnPropertyDescriptors({
    extLoad, extOpen, extAddOwn, extMoreBtn, extMenuItems,
  }));
})();
