// feat/mods-okno.js — «Мои модули»: окно со списком модулей пользователя — включить и выключить, открыть, сохранить файл, удалить, установить из файла, «Без модулей».
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.on, D.signal, D.t, feat/mods.js (D.mods.off, D.mods.setOff, D.mods.setOn +7),
//   feat/ext.js (D.ext.EXT_LIST, D.ext.extRu, D.ext.extFloat +1),
//   feat/mods-chat.js (D.modsChat.confirm, D.modsChat.askClaude, D.modsChat.howUpdate),
//   feat/html.js (D.hv.HV_ICONS, D.hv.hvIcon), kit/download.js (D.download.save), feat/ext-api.js (D.ext.extOpen),
//   feat/html-win.js (D.hvw.extWins).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт: — (только действия при загрузке).
// Пишет в чужое: D.hv.HV_ICONS.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - вход — строка «Мои модули» в EXT_LIST (как калькулятор): сама встаёт в меню «…» и «Расширения» левой панели;
//     окно — тот же extFloat (кружки, перетаскивание, Esc, место помнится), строки — пункты меню .eo-ctx-item с
//     галочкой (включён — галочка), меню правой кнопкой и «⋯» — extMenu. Новый элемент — по образцу существующих.
//   - модуль, который выключился сам (ошибка, api не тот), виден здесь подписью красным — Darhanio при этом работает.
//   - нет chrome.userScripts (тумблер «Разрешить пользовательские скрипты» в карточке Darhanio выключен) — полоса
//     сверху с кнопкой «Открыть»: без неё человек не поймёт, почему модуль не открывается.
// Камни:
//   - регистрируемся в DarhanioExt v1 сами (register), файла ext/mods.js нет: extLoad находит заглушку и в фон не ходит.
//   - список перерисовывается по D.mods.onChange (правка в этой и в другой вкладке); фокус остаётся на той же строке.
// Проверка: сценарий стенда plans/shots/r6-moduli/zones/r6m/ (кадры окна «Мои модули» и меню строки).
// Образец вызова:
//   D.ext.extOpen('mods');
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const { EXT_LIST, extRu, extFloat, extMenu } = D.ext; // feat/ext.js
  const ID = 'mods';
  // Значок «Мои модули» — lucide «blocks» (лицензия ISC); пазл уже у «Моё расширение».
  D.hv.HV_ICONS.blocks = ['M15 3h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z', 'M10 21V8a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1H3'];
  if (!EXT_LIST.some((e) => e.id === ID)) EXT_LIST.push({ id: ID, ru: 'Мои модули', en: 'My modules', icon: 'blocks' });
  // r21-yazyk3: слова — парами D.t (шапка окна, «Меню», aria-label меняют язык общим переводом, kit/text.js); список —
  // заново по D.on('lang') (draw в openMods): имя модуля — m.ru / m.en, подпись «Включён» и полосы — на новом языке.
  const RU = { title: 'Мои модули', menu: 'Меню', on: 'Включён', off: 'Выключен', open: 'Открыть', save: 'Сохранить файл',
      del: 'Удалить', add: 'Установить из файла…', safe: 'Без модулей', safeOn: 'Все модули выключены', back: 'Включить', empty: 'Модулей нет. «⋯» → «Установить из файла…»',
      nous: 'Модули не запускаются: нужен тумблер «Разрешить пользовательские скрипты»', perm: 'Открыть',
      allOff: 'Выключены все', neu: 'Есть Darhanio новее', how: 'Как обновить', ask: 'Попросить Claude обновить' };
  const EN = { title: 'My modules', menu: 'Menu', on: 'On', off: 'Off', open: 'Open', save: 'Save file',
      del: 'Delete', add: 'Install from file…', safe: 'No modules', safeOn: 'All modules are off', back: 'Turn on', empty: 'No modules. “⋯” → “Install from file…”',
      nous: 'Modules can’t run: turn on “Allow user scripts”', perm: 'Open',
      allOff: 'All are off', neu: 'Newer Darhanio is out', how: 'How to update', ask: 'Ask Claude to update' };
  const T = () => Object.fromEntries(Object.keys(RU).map((k) => [k, D.t(RU[k], EN[k])]));
  let win = null, root = null, unsub = null, offLang = null;
  const name = (m) => (extRu() ? m.ru : m.en) || m.id;

  function pick() { // выбор файла: отмена (Esc в окне выбора) — ничего
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.js,text/javascript';
    inp.addEventListener('change', async () => { const f = inp.files?.[0]; if (f) D.modsChat.confirm(await f.text()); }); // окно «Установить модуль» — как из чата
    inp.click();
  }
  const save = (m) => D.download.save(new Blob([m.code], { type: 'text/javascript' }), { name: `${m.id}.darhanio.js` });
  function mainMenu(x, y) {
    const t = T();
    return extMenu(x, y, [
      { label: t.add, icon: 'folder', fn: pick },
      { sep: true },
      { label: t.safe, icon: 'off', checked: D.mods.off(), fn: () => D.mods.setOff(!D.mods.off()) },
      { sep: true },
      globalThis.DarhanioExt?.pinItem(ID),
    ].filter(Boolean));
  }
  function rowMenu(m, x, y) {
    const t = T();
    return extMenu(x, y, [
      { label: t.open, icon: 'open', disabled: !m.on || D.mods.off(), fn: () => D.ext.extOpen(m.id) },
      { label: t.on, checked: !!m.on, fn: () => D.mods.setOn(m.id, !m.on) }, // переключатель: галочка в слоте, не значок
      m.err && m.api <= D.mods.API && { label: t.ask, icon: 'edit', fn: () => D.modsChat.askClaude(m) },
      { label: t.save, icon: 'download', fn: () => save(m) },
      { sep: true },
      { label: t.del, icon: 'trash', fn: () => D.mods.remove(m.id) },
    ].filter(Boolean));
  }
  const bar = (text, btn, fn) => {
    const b = document.createElement('div');
    b.className = 'eo-mods-bar';
    const s = document.createElement('span');
    s.textContent = text;
    const k = document.createElement('button');
    k.type = 'button';
    k.className = 'eo-mods-bar-btn';
    k.textContent = btn;
    k.addEventListener('click', fn);
    b.append(s, k);
    return b;
  };
  function draw() {
    if (!root) return;
    const t = T(), keep = document.activeElement?.closest?.('[data-eo-mod]')?.dataset.eoMod;
    const rows = [];
    if (D.mods.us() === false) rows.push(bar(t.nous, t.perm, () => D.mods.perm()));
    if (D.mods.off()) rows.push(bar(t.safeOn, t.back, () => D.mods.setOff(false)));
    // Модулю нужен api выше нашего — «Есть Darhanio новее» со ссылкой на «Установить» в README.
    else if (D.mods.list().some((m) => m.api > D.mods.API)) rows.push(bar(t.neu, t.how, () => D.modsChat.howUpdate()));
    const all = D.mods.off();
    root.toggleAttribute('data-eo-mods-all-off', all);
    for (const m of D.mods.list()) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eo-ctx-item eo-mods-row';
      b.dataset.eoMod = m.id;
      b.setAttribute('role', 'menuitemcheckbox');
      b.setAttribute('aria-checked', String(!!m.on));
      const mark = D.hv.hvIcon('check', 16);
      mark.classList.add('eo-ctx-mark');
      const txt = document.createElement('span');
      txt.className = 'eo-mods-txt';
      const nm = document.createElement('span');
      nm.className = 'eo-mods-name';
      nm.textContent = name(m);
      nm.translate = false; // имя модуля задаёт автор — данные: смена языка его не переводит (kit/text.js, r21-yazyk2)
      const sub = document.createElement('span');
      sub.className = 'eo-mods-sub';
      // «Без модулей» — все строки приглушены, как выключенная, с подписью «Выключены все» (своё вкл/выкл строки цело).
      sub.textContent = all && m.on ? t.allOff : m.on ? t.on : m.err ? `${t.off}: ${m.err}` : t.off;
      if (!m.on && m.err) sub.classList.add('eo-mods-err', 'eo-ctx-del'); // красный — как «Удалить» в меню
      b.title = sub.textContent;
      txt.append(nm, sub);
      b.append(mark, D.hv.hvIcon(m.icon, 16), txt);
      b.addEventListener('click', () => D.mods.setOn(m.id, !m.on));
      b.addEventListener('contextmenu', (e) => { if (e.shiftKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); rowMenu(m, e.clientX, e.clientY); });
      b.addEventListener('keydown', (e) => {
        if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); D.mods.remove(m.id); }
        else if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) { e.preventDefault(); const r = b.getBoundingClientRect(); rowMenu(m, r.left + 24, r.bottom); }
      });
      rows.push(b);
      // Упал или устарел (не «нужен Darhanio новее») — кнопка под строкой: просьба Claude в поле ввода, файл — вложением.
      if (!m.on && m.err && m.api <= D.mods.API) {
        const k = document.createElement('button');
        k.type = 'button';
        k.className = 'eo-mods-bar-btn eo-mods-ask';
        k.dataset.eoModAsk = m.id;
        k.textContent = t.ask;
        k.addEventListener('click', () => D.modsChat.askClaude(m));
        rows.push(k);
      }
    }
    if (!D.mods.list().length) { const e = document.createElement('div'); e.className = 'eo-mods-empty'; e.textContent = t.empty; rows.push(e); }
    root.replaceChildren(...rows);
    if (keep) root.querySelector(`[data-eo-mod="${CSS.escape(keep)}"]`)?.focus({ preventScroll: true });
  }
  function openMods(opts = {}) {
    const old = D.hvw.extWins.get(ID);
    if (old) { old.api.raise(); return; }
    const t = T();
    win = extFloat({
      id: ID, title: t.title, lim: { w: 240, h: 160 },
      rect: { l: innerWidth - 320 - 24, t: Math.max(56, innerHeight - 300 - 96), w: 320, h: 300 },
      onClose: () => { unsub?.(); offLang?.(); unsub = null; offLang = null; win = null; root = null; },
      onMenu: (e) => { if (!e.target.closest('[data-eo-mod]')) mainMenu(e.clientX, e.clientY); },
      buttons: [{ id: 'mods-menu', icon: 'more', label: t.menu, menu: true, fn: (b) => { const r = b.getBoundingClientRect(); mainMenu(r.left, r.bottom + 4); } }],
    });
    root = document.createElement('div');
    root.className = 'eo-mods';
    root.setAttribute('role', 'group'); // не menu: открытое [role=menu] держит Esc окна (feat/html-win.js)
    root.setAttribute('aria-label', t.title);
    // ↑↓ — по строкам, по кругу (как в меню); остальные клавиши окна — окну, кроме Esc (им закрывается окно).
    root.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const all = [...root.querySelectorAll('.eo-mods-row, .eo-mods-ask')];
        if (!all.length) return;
        e.preventDefault();
        const i = all.indexOf(document.activeElement);
        all[(i + (e.key === 'ArrowDown' ? 1 : all.length - 1 + (i < 0 ? 1 : 0))) % all.length].focus({ preventScroll: true });
      }
    });
    win.box.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
    win.body.append(root);
    unsub = D.mods.onChange(draw);
    offLang = D.on('lang', draw);
    draw();
    D.mods.askUs().then(() => draw());
    if (!opts.restore) (root.querySelector('.eo-mods-row') || root.querySelector('.eo-mods-bar-btn'))?.focus({ preventScroll: true });
  }
  globalThis.DarhanioExt?.register(ID, { open: openMods });
  signal.addEventListener('abort', () => { unsub?.(); offLang?.(); });
})();
