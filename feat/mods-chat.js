// feat/mods-chat.js — модуль из чата: «Установить модуль» у файла *.darhanio.js (меню карточки, просмотр файла), окно перед установкой, «Попросить Claude обновить».
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL, D.on, D.signal, D.t, feat/mods.js (D.mods.parse, D.mods.list, D.mods.API +1),
//   feat/glass.js (D.glass.REPO, D.glass.promptInsert, D.glass.promptFallback),
//   feat/ext.js (D.ext.extRu, D.ext.extFloat), feat/html.js (D.hv.hvIcon, D.hv.HV_COPY),
//   kit/prompt.js (D.prompt.field, D.prompt.attach), kit/toast.js (D.ui.toast), feat/html-win.js (D.hvw.extWins),
//   kit/api.js (D.api.chatFile), kit/menu-inject.js (D.menu.inject), feat/html-panel.js (D.hv.hv).
// Зовут: feat/mods-okno.js ×3, feat/html-panel.js ×1, feat/html-menu.js ×1, feat/ext-api.js ×1.
// Отдаёт D.modsChat: confirm, fromUrl, menuItems, viewSync, askClaude, howUpdate, doc.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - главный путь установки — из чата (план plans/moduli-polzovatelya.md, пачка 3): Claude присылает один файл
//     <имя>.darhanio.js (контракт — docs/X-API.md), человек ставит его, не сохраняя на диск. Карточку такого файла
//     берёт наш просмотр копией текстом (feat/html.js byCopy): правая кнопка — наше меню файла (feat/html-menu.js),
//     «Установить модуль» в нём первым, под чертой; в шапке просмотра — кнопка «Установить модуль». Родное меню
//     карточки (если claude.ai покажет его) — тот же пункт сверху через D.menu.inject.
//   - перед установкой — окно: имя, версия, api и что модуль сможет. Код из чата чужой, пока человек его не принял;
//     тот же id — «Обновить до vX» (было → стало). Модулю нужен api выше нашего — кнопка установки выключена, в окне
//     «Есть Darhanio новее» со ссылкой, как обновить.
//   - «Попросить Claude обновить» (у модуля, что выключился сам) — по образцу «Мой цвет» (feat/themes-svoy.js
//     svoyPrompt): просьба в поле ввода, файл модуля — вложением, отправляет человек.
// Камни:
//   - файл карточки берём fetch с claude.ai (/files/<id>/contents) — запрос со страницы, куки те же; в просмотре текст
//     уже есть (hv.copyText) — второй раз не качаем.
//   - окно подтверждения — extFloat с id 'mods-install' (не в EXT_LIST): после F5 не поднимается (extLoad его не знает).
//   - для проверок, не мёртвое: D.modsChat.fromUrl — его читает только юнит; модули не читают — не убирать.
// Проверка: сценарий стенда plans/shots/r6-moduli2/zones/r6m/ (kartochka.js — меню карточки, просмотр, окно).
// Образец вызова:
//   D.modsChat.confirm(code);     // окно «Установить модуль» по коду с шапкой darhanio-module
//   D.modsChat.askClaude(m);      // просьба в поле ввода: обнови модуль m (из D.mods.list())
(() => {
  const D = globalThis.Darhanio;
  const { SEL, signal } = D;
  const { extRu, extFloat } = D.ext; // feat/ext.js
  const WIN = 'mods-install';
  const FILE = /\.darhanio\.js$/i;
  const doc = () => `https://${D.glass.REPO}/blob/main/docs/X-API.md`;
  const T = () => ({
    install: D.t('Установить модуль', 'Install module'), update: D.t('Обновить модуль', 'Update module'),
    go: D.t('Установить', 'Install'), cancel: D.t('Отмена', 'Cancel'),
    upTo: (v) => (v ? D.t(`Обновить до v${v}`, `Update to v${v}`) : D.t('Обновить', 'Update')),
    was: (a, b) => D.t(`Сейчас ${a ? `v${a}` : 'без версии'} → станет ${b ? `v${b}` : 'без версии'}`, `Now ${a ? `v${a}` : 'no version'} → will be ${b ? `v${b}` : 'no version'}`),
    can: D.t('Модуль сможет:', 'The module can:'),
    list: [
      D.t('показывать своё окно, меню и плашки Darhanio', 'show its window, menus and notifications in Darhanio'),
      D.t('видеть и менять страницу claude.ai — чаты и поле ввода', 'see and change the claude.ai page, including chats and the message box'),
      D.t('отправлять запросы с claude.ai от вашего имени', 'send requests from claude.ai on your behalf'),
      D.t('хранить свои данные в Darhanio', 'store its own data in Darhanio'),
    ],
    not: D.t('Не сможет: настройки Chrome, другие вкладки, файлы компьютера.', 'It can’t access Chrome settings, other tabs or files on your computer.'),
    neu: (a) => D.t(`Есть Darhanio новее: модулю нужен api ${a}`, `Update Darhanio: this module requires API ${a}`),
    how: D.t('Как обновить', 'How to update'), net: D.t('Файл модуля не скачался', 'Could not download the module file'),
    asked: D.t('Просьба уже в поле ввода', 'Already in the message box'),
    put: D.t('Просьба в поле ввода. Перед отправкой проверьте вложение', 'Request added. Check the attachment before sending'),
    manual: D.t('Модуль не прикрепился. В его меню выберите «Сохранить файл» и прикрепите файл вручную.', 'Couldn’t attach the module. Choose “Save file” in its menu and attach the file manually.'),
  });

  function howUpdate() { window.open(`https://${D.glass.REPO}#${extRu() ? 'установить' : 'install'}`, '_blank', 'noopener'); }

  // Окно перед установкой. Отмена, Esc, кружок — ничего не ставим.
  function confirm(code) {
    const p = D.mods.parse(code);
    if (p.error) { D.ui.toast(p.error, 3500); return null; }
    const m = p.mod, t = T(), was = D.mods.list().find((x) => x.id === m.id), neu = m.api > D.mods.API;
    D.hvw.extWins.get(WIN)?.close();
    const W = 380, H = 330;
    const w = extFloat({ id: WIN, title: was ? t.update : t.install, noMax: true, lim: { w: 320, h: 260 }, onClose: () => offLang(),
      rect: { l: Math.round((innerWidth - W) / 2), t: Math.max(56, Math.round((innerHeight - H) / 2)), w: W, h: H } });
    const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
    const root = el('div', 'eo-modi');
    const head = el('div', 'eo-modi-head');
    const txt = el('div');
    const name = el('div', 'eo-modi-name', extRu() ? m.ru : m.en);
    name.translate = false; // имя модуля задаёт автор
    const offLang = D.on('lang', () => { name.textContent = extRu() ? m.ru : m.en; });
    txt.append(name, el('div', 'eo-modi-sub', [m.ver && `v${m.ver}`, `api ${m.api || '—'}`, m.id].filter(Boolean).join(' · ')));
    head.append(D.hv.hvIcon(m.icon, 24), txt);
    root.append(head);
    if (was) root.append(el('div', 'eo-modi-sub', t.was(was.ver, m.ver)));
    if (neu) {
      const b = el('div', 'eo-mods-bar');
      const k = el('button', 'eo-mods-bar-btn', t.how);
      k.type = 'button';
      k.addEventListener('click', howUpdate);
      b.append(el('span', '', t.neu(m.api)), k);
      root.append(b);
    }
    const ul = el('ul', 'eo-modi-can');
    for (const s of t.list) ul.append(el('li', '', s));
    root.append(el('div', '', t.can), ul, el('div', 'eo-modi-not', t.not));
    const btns = el('div', 'eo-modi-btns');
    const no = el('button', 'eo-mods-bar-btn', t.cancel);
    const go = el('button', 'eo-mods-bar-btn eo-modi-go', was ? t.upTo(m.ver) : t.go);
    no.type = go.type = 'button';
    go.disabled = neu;
    no.addEventListener('click', () => w.close());
    // DOM окна общий со страницей. Синтетический щелчок не подтверждает установку кода.
    go.addEventListener('click', async (e) => { if (!e.isTrusted || neu || go.disabled) return; go.disabled = true; w.close(); await D.mods.install(code); });
    btns.append(no, go);
    root.append(btns);
    w.body.append(root);
    // Высота — по содержимому (обновление и «Есть Darhanio новее» — длиннее): кнопки всегда видны без прокрутки.
    const need = Math.ceil(root.scrollHeight + w.head.offsetHeight + 2);
    if (need > w.box.offsetHeight) w.size(W, Math.min(innerHeight - 16, need));
    w.box.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); }); // клавиши окна — не claude.ai (как «Мои модули»)
    (neu ? no : go).focus({ preventScroll: true });
    return w;
  }

  // Файл из чата: адрес копии на claude.ai → текст → окно.
  async function fromUrl(url) {
    if (!D.hv.HV_COPY.test(url)) return D.ui.toast(T().net, 3500);
    // 0.8.457: срок ожидания и причина отказа (401/403/408/429) — из D.api.chatFile.
    let code;
    try { code = await D.api.chatFile(url); }
    catch (e) {
      if (!signal.aborted) D.ui.toast(e?.why ? `${T().net} — ${e.why}` : T().net, 4500);
      return;
    }
    if (!signal.aborted) confirm(code);
  }
  const cardFile = (src) => {
    const card = src?.closest?.(SEL.fileCard);
    const a = src?.closest?.(SEL.dlA) || card?.querySelector(SEL.dlA);
    const name = a?.getAttribute('download') || '';
    return FILE.test(name) && D.hv.HV_COPY.test(a.href) ? { url: a.href, name } : null;
  };
  D.menu.inject.add({
    id: 'mods-card', menu: 'card', prio: 1, // после «Скачать» ролика (0)
    match: (c) => cardFile(c.src),
    items: (ctx) => [{ id: 'mod-install', icon: D.hv.hvIcon('blocks', 16), label: T().install, run: () => fromUrl(ctx.url) }],
  });

  // Меню файла (правая кнопка по карточке — feat/html-menu.js; карточку *.darhanio.js забирает просмотр копией).
  const isMod = (f) => FILE.test(f?.dlName || f?.name || '');
  function fromFound(f) {
    const h = D.hv.hv;
    if (h?.found === f && typeof h.copyText === 'string') confirm(h.copyText); else if (f?.dl) fromUrl(f.dl); else D.ui.toast(T().net, 3500);
  }
  const menuItems = (f) => (isMod(f) ? [{ id: 'mod-install', icon: D.hv.hvIcon('blocks', 16), label: T().install, run: () => fromFound(f) }, { sep: true }] : []);

  // Просмотр файла (feat/html-panel.js, файл открылся): у *.darhanio.js — кнопка «Установить модуль» в шапке.
  function viewSync(hv) {
    const tools = hv?.bar?.querySelector('.eo-hv-tools');
    if (!tools) return;
    let b = tools.querySelector('[data-eo-hv="mod-install"]');
    const f = hv.found;
    if (!isMod(f)) { b?.remove(); return; }
    if (b) return;
    const label = T().install;
    b = document.createElement('button');
    b.type = 'button';
    b.className = 'eo-hv-btn';
    b.dataset.eoHv = 'mod-install';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.append(D.hv.hvIcon('blocks', 18));
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      fromFound(D.hv.hv?.found);
    });
    tools.insertBefore(b, tools.querySelector('[data-eo-hv="more"]'));
  }

  // «Попросить Claude обновить»: просьба в поле ввода (в конец, черновик цел), файл модуля — вложением.
  async function askClaude(m) {
    const file = `${m.id}.darhanio.js`;
    const ed = D.prompt.field();
    if (ed?.textContent.includes(file)) { ed.focus(); D.ui.toast(T().asked); return; }
    const text = extRu()
      ? `Модуль Darhanio «${m.ru}» (${file}) выключился: ${m.err || 'ошибка'}. Поправь его по контракту DarhanioExt api ${D.mods.API} — ${doc()} — и пришли один файл ${file} целиком: первой строкой шапка darhanio-module с тем же id, "api":${D.mods.API} и новой "version". Что ещё: `
      : `My Darhanio module "${m.en}" (${file}) was turned off: ${m.err || 'error'}. Fix it against the DarhanioExt api ${D.mods.API} contract — ${doc()} — and send one whole file ${file}: the darhanio-module header first, same id, "api":${D.mods.API} and a new "version". Also: `;
    const attached = ed && D.prompt.attach(new Blob([m.code], { type: 'text/javascript' }), file);
    if (await D.glass.promptInsert(text)) {
      if (!attached) return D.ui.toast(T().manual, 7000);
      D.ui.toast(T().put, 4200);
      document.querySelector('.eo-toast')?.setAttribute('data-eo-toast-dot', '');
      return;
    }
    return D.glass.promptFallback(text, attached ? D.t('Проверьте вложение перед отправкой.', 'Check the attachment before sending.') : T().manual);
  }

  D.modsChat = { confirm, fromUrl, menuItems, viewSync, askClaude, howUpdate, doc };
})();
