// bg/icon.js — фон: значок Darhanio в панели Chrome — выбор варианта (меню правой кнопки по значку и «Оформление» на странице), версия в меню значка и в подсказке.
//
// Опоры: — (D.* в фоне нет; только chrome.*; часть грузит background.js через importScripts).
// Зовут: bg/sys.js — iconMenuMake() в onInstalled после removeAll; сообщения chrome.runtime: darhanio:icon-list,
//   darhanio:icon-set.
// Отдаёт: — (слушатели при загрузке; ICON_*, iconMenuMake, iconApply, bgRu — имена верхнего уровня фона; bgRu — язык claude.ai, зовёт и bg/monitor.js).
// Почему так:
//   - вариант значка выбирают там, где его видно: правой кнопкой по «D» в панели → «Значок ›» (chrome.contextMenus,
//     contexts ['action']) и «Оформление → Дополнительно → Значок расширения ›» на странице. Оба пишут
//     chrome.storage.local[ICON_KEY]; storage.onChanged ставит значок (chrome.action.setIcon) и галочку в меню.
//   - в меню значка сверху — неактивная строка «Darhanio 0.8.x» (версия), та же версия — подсказкой при наведении
//     (chrome.action.setTitle). Родные пункты Chrome (Удалить, Открепить, Настройки…) расширению не подвластны.
//   - пункты — checkbox, не radio: группы через разделители, а Chrome в каждой группе radio сам отмечает первый.
//   - щелчок по значку (у action без всплывающего окна) — вкладка claude.ai/code: уже открытая — на передний план.
// Камни:
//   - в меню значка Chrome показывает не больше 6 наших пунктов верхнего уровня: у нас 2 (версия, «Значок»).
//   - пункты создаются в onInstalled (bg/sys.js: removeAll → bmMenuMake, iconMenuMake) — без гонки с removeAll;
//     пропали — update с ошибкой создаёт заново.
//   - setIcon без tabId живёт до перезапуска Chrome — ставим при каждой загрузке фона (старт, установка, обновление).
// Проверка: стенд live/ — из service worker: chrome.action.getTitle({}), chrome.storage.local.get('darhanio-icon'),
//   нажатие пункта «Значок» нельзя (headless), значок — chrome.action.setIcon без ошибки; меню страницы — снимком.
// Образец вызова (со страницы):
//   chrome.runtime.sendMessage({ type: 'darhanio:icon-set', id: 'r1' });
//   chrome.runtime.sendMessage({ type: 'darhanio:icon-list' }).then((r) => r?.list); // [{ id, name, group, names: [ru, en], groups: [ru, en], src }]

// Варианты по группам (папки icons/var/<id>/ — icon16 и icon32): [id, имя по-русски, имя по-английски].
const ICON_GROUPS = [
  { ru: '', en: '', list: [['obychnyj', 'Обычный', 'Default']] },
  { ru: 'Дверь', en: 'Door', list: [
    ['r1', 'Arial Rounded', 'Arial Rounded'], ['r2', 'SF Rounded', 'SF Rounded'], ['r3', 'Avenir', 'Avenir'],
    ['r4', 'Futura', 'Futura'], ['r5', 'Verdana', 'Verdana'], ['r6', 'Силуэт с ручкой', 'Silhouette knob'],
    ['r7', 'Плашка', 'Tile'], ['dv2', 'Дверь с ручкой', 'Door with knob'], ['dv3', 'Дверь-рычаг', 'Lever door'],
    ['dv4', 'Мягкая засечка', 'Soft serif'], ['dv5', 'Дверь в квадрате', 'Door in square'], ['dv6', 'Монолиния-дверь', 'Monoline door'],
  ] },
  ...['gpt', 'gem'].map((p) => ({ ru: `Буква · ${p === 'gpt' ? 'ChatGPT' : 'Gemini'}`, en: `Letter · ${p === 'gpt' ? 'ChatGPT' : 'Gemini'}`,
    list: [['Гротеск', 'Grotesque'], ['Округлая', 'Rounded'], ['Брусковая', 'Slab'], ['Монолиния', 'Monoline'], ['Код', 'Code'],
      ['Коралловый квадрат', 'Coral square'], ['Графитовый квадрат', 'Graphite square'], ['Круг', 'Circle']]
      .map(([ru, en], i) => [`${p}${i + 1}`, `${ru} · ${p === 'gpt' ? 'GPT' : 'Gemini'}`, `${en} · ${p === 'gpt' ? 'GPT' : 'Gemini'}`]) })),
];
const ICON_VARS = ICON_GROUPS.flatMap((g) => g.list);
const ICON_KEY = 'darhanio-icon';
const ICON_DEF = 'obychnyj';
const ICON_MENU = 'darhanio-icon';
const ICON_VER = 'darhanio-ver';
// Язык меню значка — как у claude.ai: вкладка пишет darhanio.lang (kit/text.js); пока не писала — язык Chrome.
let bgLang = '';
const bgRu = () => /^ru(?:[-_]|$)/i.test(bgLang || chrome.i18n.getUILanguage());
const bgLangRead = chrome.storage.local.get('darhanio.lang').then((r) => { bgLang = r['darhanio.lang'] || ''; }, () => {});
const iconRu = bgRu;
const iconId = (v) => (ICON_VARS.some(([id]) => id === v) ? v : ICON_DEF);
const iconVer = () => `Darhanio ${chrome.runtime.getManifest().version}`;
const iconCur = () => chrome.storage.local.get(ICON_KEY).then((r) => iconId(r[ICON_KEY]), () => ICON_DEF);

// Пункты меню значка: версия (неактивная) и «Значок ›» с вариантами; у выбранного — галочка.
function iconMenuMake() {
  const no = () => void chrome.runtime.lastError;
  Promise.all([iconCur(), bgLangRead]).then(([cur]) => {
    const ru = iconRu();
    chrome.contextMenus.create({ id: ICON_VER, title: iconVer(), contexts: ['action'], enabled: false }, no);
    chrome.contextMenus.create({ id: ICON_MENU, title: ru ? 'Значок' : 'Icon', contexts: ['action'] }, no);
    ICON_GROUPS.forEach((g, gi) => {
      if (gi) chrome.contextMenus.create({ id: `${ICON_MENU}:sep${gi}`, type: 'separator', parentId: ICON_MENU, contexts: ['action'] }, no);
      for (const [id, nRu, nEn] of g.list) {
        chrome.contextMenus.create({ id: `${ICON_MENU}:${id}`, parentId: ICON_MENU, type: 'checkbox', checked: id === cur,
          title: ru ? nRu : nEn, contexts: ['action'] }, no);
      }
    });
  });
}

// Значок, подсказка с версией и галочка в меню; меню пропало — создать заново.
function iconApply(v) {
  const id = iconId(v);
  chrome.action.setIcon({ path: { 16: `icons/var/${id}/icon16.png`, 32: `icons/var/${id}/icon32.png` } }).catch(() => {});
  chrome.action.setTitle({ title: iconVer() }).catch(() => {});
  chrome.contextMenus.update(ICON_VER, { title: iconVer() }, () => {
    if (chrome.runtime.lastError) return iconMenuMake();
    for (const [x] of ICON_VARS) chrome.contextMenus.update(`${ICON_MENU}:${x}`, { checked: x === id }, () => void chrome.runtime.lastError);
  });
}

const iconSet = (v) => { const id = iconId(v); chrome.storage.local.set({ [ICON_KEY]: id }).catch(() => {}); iconApply(id); };
iconCur().then(iconApply);
chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && ch[ICON_KEY]) iconApply(ch[ICON_KEY].newValue); });
chrome.contextMenus.onClicked.addListener((info) => {
  const m = String(info.menuItemId).match(/^darhanio-icon:(\w+)$/);
  if (m) iconSet(m[1]);
});
chrome.action.onClicked.addListener(() => {
  chrome.tabs.query({ url: 'https://claude.ai/code*' }).then((tabs) => {
    const t = tabs.find((x) => x.active) || tabs[0];
    if (!t) return chrome.tabs.create({ url: 'https://claude.ai/code' });
    chrome.tabs.update(t.id, { active: true });
    chrome.windows.update(t.windowId, { focused: true });
  }).catch(() => {});
});

// Страница: список вариантов с миниатюрой (data: — у расширения нет web_accessible_resources) и выбор.
const iconSrc = {};
const iconB64 = (id) => iconSrc[id] || (iconSrc[id] = fetch(chrome.runtime.getURL(`icons/var/${id}/icon32.png`))
  .then((r) => r.arrayBuffer()).then((b) => `data:image/png;base64,${btoa(String.fromCharCode(...new Uint8Array(b)))}`));
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  if (msg?.type === 'darhanio:icon-set') { iconSet(msg.id); reply({ ok: true }); return; }
  if (msg?.type !== 'darhanio:icon-list') return;
  const en = msg.lang === 'en';
  Promise.all([iconCur(), ...ICON_VARS.map(([id]) => iconB64(id))]).then(([cur, ...src]) => {
    let i = 0;
    const list = ICON_GROUPS.flatMap((g) => g.list.map(([id, nRu, nEn]) => ({ id, name: en ? nEn : nRu, group: en ? g.en : g.ru, names: [nRu, nEn], groups: [g.ru, g.en], src: src[i++] })));
    reply({ ok: true, cur, list });
  }).catch(() => reply({ ok: false }));
  return true;
});

// Сменился язык claude.ai — подписи меню значка на новом языке («Второй экран» — bg/monitor.js).
chrome.storage.onChanged.addListener((ch, area) => {
  if (area !== 'local' || !ch['darhanio.lang']) return;
  bgLang = ch['darhanio.lang'].newValue || '';
  const ru = bgRu(), no = () => void chrome.runtime.lastError;
  chrome.contextMenus.update(ICON_MENU, { title: ru ? 'Значок' : 'Icon' }, no);
  for (const [id, nRu, nEn] of ICON_VARS) chrome.contextMenus.update(`${ICON_MENU}:${id}`, { title: ru ? nRu : nEn }, no);
});
