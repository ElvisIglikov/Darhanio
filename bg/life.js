// bg/life.js — фон: вкладки claude.ai при перезапуске и обновлении расширения (оживление, «Вышла версия»), масштаб вкладки и «Не засыпать».
//
// Опоры: — (D.* в фоне нет; только chrome.*; часть грузит background.js через importScripts).
// Зовут: никто — только сообщения chrome.runtime: darhanio:update-state, check-update, reload, zoom, zoom-tab, awake;
//   сама шлёт во вкладки darhanio:ping, update-ready, zoom-keep, awake-state.
// Отдаёт: — (reviveTabs, ZOOMS — имена верхнего уровня, другие части их не зовут).
// Почему так:
//   - распил-2 фона: что держит вкладку claude.ai живой при живом расширении — новая копия скрипта после
//     перезапуска, кнопка «Обновить», свой масштаб у вкладки, просьба не засыпать. Ищешь «после обновления вкладка
//     мёртвая», «масштаб прыгает во всех вкладках», «Мак уснул» — сюда.
//   - две соседние подсистемы исходного файла (оживление и обновление, масштаб и сон) — по отдельности мельче 150
//     строк; кусок исходного background.js целиком и по порядку: reviveTabs() при загрузке зовётся там же.
// Камни:
//   - wco.js в список оживления не добавлять (ловушка внутри, у reviveTabs): у него нет darhanio:stop.
//   - список файлов оживления — из манифеста (группа с core/ns.js); тестовый стенд ставит шпиона в этот files: [...]
//     (tools/test/lib/kopiya.js ищет его в bg/*.js) — вид строки 'zoom.js' первым не менять.
//   - ZOOMS — копия шагов: равенство с shared/consts.js и feat/uizoom.js держит tools/test/unit/masshtab.test.js.
//   - setZoom до setZoomSettings({ scope: 'per-tab' }) сменит масштаб всем вкладкам claude.ai.
// Проверка: node tools/test/unit/run.js (masshtab.test.js); прогон зон levaya (лупы), rezhimy («Не засыпать») под замком.
// Образец вызова (со страницы):
//   chrome.runtime.sendMessage({ type: 'darhanio:zoom', step: 1 }).then((r) => r?.zoom);

// Оживление вкладок: после перезагрузки расширения (кнопка сторожа, обновление из магазина, автообновление
// разработчика) скрипт в открытых вкладках claude.ai отключён от расширения — подключаем новую копию сами, без
// перезагрузки вкладки (вложения в поле ввода не пропадают); старая копия выключается сама (darhanio:stop).
// Только своими файлами из пакета (scripting.executeScript). Живая копия отвечает на ping — её не трогаем; вкладку,
// которая ещё грузится, подхватит манифест. Зовём при каждом старте фоновой части и из onInstalled: у распакованного
// перезагрузка даёт onInstalled, у установленного из магазина перезагрузка без смены версии — только старт.
// Ловушка (WF1 09.12): wco.js сюда не добавлять. Его копия во вкладке — единственная, с первой загрузки страницы; у него
// нет ни darhanio:stop, ни signal — старая копия не выключится, и каждое оживление добавит ещё один набор его слушателей.
// вкладку, которая в этот миг не complete (грузится хоть одна её рамка или идёт переход) или выгружена, прежде
// пропускали навсегда — копия в ней так и оставалась отключённой («Code» вместо «N% week», правое меню молчит). Теперь
// её id — в reviveLater; станет complete (выгруженная — после возврата на неё: Chrome её перезагрузит) — пингуем
// через REVIVE_LATER_MS (скрипт из манифеста успевает встать к document_idle) и оживляем, если копии нет.
// Слушатели onUpdated / onRemoved — только пока список не пуст (laterAdd / laterDel): у Chrome tabs.onUpdated фильтров нет
// (addListener с фильтром бросает «This event does not support filters» и ронял весь bg/life.js — лупы масштаба, обновления;
// стенд, Chrome 151), а постоянный слушатель будил бы фон от вкладок любых сайтов. Фон уснул — список пропал и так; при
// новом старте вкладки соберёт reviveTabs.
// Гонки (ревью): все не-complete из снимка — в reviveLater сразу, до первого await (иначе вкладка успевала стать
// complete, пока ждём ping соседних, событие проходило мимо и она навсегда оставалась в списке); laterAdd после постановки
// слушателя перепроверяет вкладку — уже complete, оживляем без события. Таймер reviveLaterTab смотрит, в списке ли ещё
// вкладка; одну вкладку два reviveTab разом не оживляют (reviveBusy) — иначе две копии скрипта.
let reviving = null;
const reviveLater = new Set();
const reviveBusy = new Set();
const REVIVE_LATER_MS = 1500;
const tabReady = (t) => t.status === 'complete' && !t.discarded;
async function reviveTab(tab) {
  if (!tabReady(tab)) { laterAdd(tab.id); return; }
  laterDel(tab.id);
  if (reviveBusy.has(tab.id)) return;
  reviveBusy.add(tab.id);
  try {
    const alive = await chrome.tabs.sendMessage(tab.id, { type: 'darhanio:ping' }, { frameId: 0 }).then((r) => !!r?.ok, () => false);
    if (alive) return;
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['zoom.js', ...chrome.runtime.getManifest().content_scripts.find((c) => c.js?.includes('core/ns.js')).js] });
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['fiber.js'], world: 'MAIN' });
  } catch (e) { console.warn('Darhanio: оживление вкладки', tab.id, e?.message || e); /* вкладка недоступна — подхватит при загрузке */ } finally { reviveBusy.delete(tab.id); }
}
function reviveTabs() {
  reviving ||= (async () => {
    const tabs = await chrome.tabs.query({ url: 'https://claude.ai/*' });
    for (const tab of tabs) if (!tabReady(tab)) laterAdd(tab.id);
    for (const tab of tabs) if (tabReady(tab)) await reviveTab(tab);
  })().catch(() => {}).finally(() => { reviving = null; });
  return reviving;
}
function reviveLaterTab(tabId, info) {
  if (info.status !== 'complete' || !reviveLater.has(tabId)) return;
  setTimeout(() => {
    if (!reviveLater.has(tabId)) return; // за паузу оживили или закрыли
    chrome.tabs.get(tabId).then((t) => (/^https:\/\/claude\.ai\//.test(t.url || '') ? reviveTab(t) : laterDel(tabId)),
      () => laterDel(tabId)).catch(() => {});
  }, REVIVE_LATER_MS);
}
function laterAdd(id) {
  reviveLater.add(id);
  if (!chrome.tabs.onUpdated.hasListener(reviveLaterTab)) { chrome.tabs.onUpdated.addListener(reviveLaterTab); chrome.tabs.onRemoved.addListener(laterDel); }
  // complete мог наступить до слушателя — событие уже прошло
  chrome.tabs.get(id).then((t) => { if (tabReady(t)) reviveLaterTab(id, { status: 'complete' }); }, () => laterDel(id)).catch(() => {});
}
function laterDel(id) {
  reviveLater.delete(id);
  if (!reviveLater.size && chrome.tabs.onUpdated.hasListener(reviveLaterTab)) { chrome.tabs.onUpdated.removeListener(reviveLaterTab); chrome.tabs.onRemoved.removeListener(laterDel); }
}
reviveTabs();
chrome.runtime.onInstalled.addListener(() => reviveTabs());

// Обновления (автообновление — r12-obnovlenie). Новую версию скачивает только Chrome из магазина: код — только из
// пакета, удалённый код MV3 запрещает. Магазин спрашиваем сами (requestUpdateCheck) при старте фоновой части и раз в час —
// сам Chrome проверяет лишь раз в несколько часов. Скачал (onUpdateAvailable) — перезапуск в спокойный момент: ни в одной
// вкладке claude.ai Claude не отвечает. Пока отвечает — вкладкам окошко сторожа «Вышла версия X» с кнопкой «Обновить», фон
// смотрит снова каждые 15 с. Вкладки после перезапуска оживит reviveTabs. Таймер — setInterval и метка в storage.local
// (переживает перезапуск — после него магазин сразу не дёргаем): права alarms в пакете магазина нет (его снимает build-store.sh).
const STORE = 'update_url' in chrome.runtime.getManifest();
let updReady = ''; // версия, которую Chrome уже скачал и ждёт перезапуска
let applyWhenReady = false; // человек нажал «Обновить», а версия ещё качается — перезапуститься, как скачается
const reloadSoon = () => setTimeout(() => chrome.runtime.reload(), 150); // ответ вкладке успевает уйти
const tellTabs = (msg) => chrome.tabs.query({ url: 'https://claude.ai/*' })
  .then((tabs) => tabs.forEach((t) => chrome.tabs.sendMessage(t.id, msg, { frameId: 0 }).catch(() => {})), () => {});
// Claude отвечает хоть в одной вкладке: поток ответа, кнопка «Стоп» (как LIVE и STOP в folds.js) или идущий ход сессии
// Code (строка работы внизу ленты). Страницу смотрим
// сами (scripting), а не спрашиваем копию скрипта во вкладке — она может быть старой или не отвечать.
const BUSY_SEL = '[data-is-streaming="true"],[data-testid="code-prompt-stop"],[data-testid="chat-input-stop"],[data-testid="code-working-line"][data-turn-working="true"]';
async function claudeBusy() {
  const tabs = await chrome.tabs.query({ url: 'https://claude.ai/*' }).catch(() => []);
  for (const tab of tabs) {
    if (tab.discarded) continue;
    const r = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: (sel) => !!document.querySelector(sel), args: [BUSY_SEL] }).catch(() => null);
    if (r?.[0]?.result) return true;
  }
  return false;
}
const QUIET_EVERY = 15 * 1000; // пока Claude отвечает — смотреть снова
let quietT = 0, quietTold = false;
async function reloadWhenQuiet() {
  clearTimeout(quietT);
  if (!(await claudeBusy())) { chrome.runtime.reload(); return; }
  if (!quietTold) { quietTold = true; tellTabs({ type: 'darhanio:update-ready', version: updReady }); }
  quietT = setTimeout(reloadWhenQuiet, QUIET_EVERY); // вызовы chrome.* продлевают жизнь фоновой части; уснёт — Chrome поставит версию сам
}
const UPD_EVERY = 60 * 60 * 1000;
async function checkStoreHourly() {
  if (!STORE || updReady) return;
  const { 'darhanio.updChecked': last = 0 } = await chrome.storage.local.get('darhanio.updChecked').catch(() => ({}));
  if (Math.abs(Date.now() - last) < UPD_EVERY) return;
  await chrome.storage.local.set({ 'darhanio.updChecked': Date.now() }).catch(() => {});
  chrome.runtime.requestUpdateCheck().catch(() => {}); // update_available → скачает → onUpdateAvailable
}
checkStoreHourly();
setInterval(checkStoreHourly, UPD_EVERY);
chrome.runtime.onUpdateAvailable.addListener((d) => {
  updReady = d?.version || 'новая';
  if (applyWhenReady) { chrome.runtime.reload(); return; }
  reloadWhenQuiet();
});
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  // Вкладка открылась после события — спрашивает сама.
  if (msg?.type === 'darhanio:update-state') { reply({ version: updReady }); return; }
  // «Проверить обновления» в меню тем (content.js): спросить магазин сейчас, а не ждать плановой проверки Chrome.
  // update_available — магазин сообщил о версии, но она ещё качается: перезапуск — когда скачается (onUpdateAvailable).
  if (msg?.type === 'darhanio:check-update') {
    if (updReady) { reply({ status: 'ready', version: updReady }); reloadSoon(); return; } // уже скачана — ставим
    chrome.runtime.requestUpdateCheck().then((r) => {
      if (r?.status === 'update_available') applyWhenReady = true;
      reply({ status: r?.status, version: r?.version });
    }, () => reply({ status: 'error' }));
    return true;
  }
  // Кнопка сторожа «Обновить расширение» / «Обновить» (content.js): перезапуск расширения, вкладки оживит reviveTabs.
  // Из магазина — сперва спросить, нет ли новой версии: есть — перезапуск, когда скачается.
  if (msg?.type === 'darhanio:reload') {
    if (!STORE || updReady) { reply({ status: 'reload', version: updReady }); reloadSoon(); return; }
    chrome.runtime.requestUpdateCheck().then((r) => {
      if (r?.status === 'update_available' && !updReady) { applyWhenReady = true; reply({ status: r.status, version: r.version }); return; }
      reply({ status: 'reload' }); reloadSoon();
    }, () => { reply({ status: 'reload' }); reloadSoon(); });
    return true;
  }
});

// ⌘+/⌘− под значком левой панели (content.js, раздел 46): масштаб вкладки теми же шагами, что у Chrome.
// step: +1 / −1 / 0 (только спросить). Ответ — { zoom, min, max }. Права не нужны: tabs.getZoom/setZoom без «tabs».
const ZOOMS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5];
// Сброс (пункт меню масштаба, r20-masshtab; ⌘0) — к масштабу человека по умолчанию def (новому 130 %), иначе 100 %.
const zoomReset = (def) => (def >= ZOOMS[0] && def <= ZOOMS[ZOOMS.length - 1] ? def : 1);
// Очередь по вкладке: запрос ждёт предыдущий и читает getZoom уже после его setZoom — иначе «+» и «−» подряд
// оба читают 1 и побеждает последний (0.9), а два быстрых «+» дают один шаг. Восстановление из zoom.js
// идёт в той же очереди — иначе первый шаг лупы читает масштаб до восстановления.
const zoomQueue = new Map();
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  const init = msg?.type === 'darhanio:zoom-tab';
  if (!init && msg?.type !== 'darhanio:zoom') return;
  const id = sender.tab.id;
  const prev = zoomQueue.get(id) || Promise.resolve();
  const job = prev.then(async () => {
    if (init) {
      await chrome.tabs.setZoomSettings(id, { scope: 'per-tab' });
      if (msg.z >= ZOOMS[0] && msg.z <= ZOOMS[ZOOMS.length - 1]) await chrome.tabs.setZoom(id, msg.z);
      return;
    }
    const z = await chrome.tabs.getZoom(id);
    let i = ZOOMS.findIndex((x) => x > z - 0.005);
    if (i < 0) i = ZOOMS.length - 1;
    const near = Math.abs(ZOOMS[i] - z) < 0.005;
    let next = z;
    if (msg.step > 0) next = ZOOMS[Math.min(ZOOMS.length - 1, near ? i + 1 : i)];
    if (msg.step < 0) next = ZOOMS[Math.max(0, i - 1)];
    if (msg.step === 'reset') next = zoomReset(msg.def);
    // Лупы слева вверху — шаг 5 % («сильно резко работают»), от 25 до 500 %.
    if (msg.fine && msg.step) {
      const k = z * 20;
      next = Math.round(Math.max(ZOOMS[0], Math.min(ZOOMS[ZOOMS.length - 1], (msg.step > 0 ? Math.floor(k + 1e-3) + 1 : Math.ceil(k - 1e-3) - 1) / 20)) * 100) / 100;
    }
    // лупа могла сработать раньше, чем zoom.js включил свой масштаб у вкладки, — иначе setZoom сменит масштаб сайта во всех вкладках.
    if (next !== z) { await chrome.tabs.setZoomSettings(id, { scope: 'per-tab' }); await chrome.tabs.setZoom(id, next); }
    // def — стандартный масштаб Chrome: полоса слева при свёрнутом меню держит его (content.js раздел 6).
    const def = (await chrome.tabs.getZoomSettings(id).catch(() => null))?.defaultZoomFactor || 1;
    reply({ zoom: next, min: next <= ZOOMS[0], max: next >= ZOOMS[ZOOMS.length - 1], def });
  }).catch(() => { if (!init) reply({}); });
  zoomQueue.set(id, job);
  job.then(() => { if (zoomQueue.get(id) === job) zoomQueue.delete(id); });
  if (!init) return true;
});

// Любая смена масштаба вкладки «по вкладке» (⌘±, ⌘0, меню Chrome, кнопки-лупы) — вкладка запоминает число.
// Сброс области при загрузке (per-origin), эхо setZoomSettings и шум чужим вкладкам (old === new) не запоминаем.
chrome.tabs.onZoomChange.addListener((info) => {
  if (info.zoomSettings?.scope !== 'per-tab' || info.oldZoomFactor === info.newZoomFactor) return;
  chrome.tabs.sendMessage(info.tabId, { type: 'darhanio:zoom-keep', z: info.newZoomFactor }, { frameId: 0 }).catch(() => {});
});

// «Не засыпать» (feat/modes.js, раздел 48): Мак и экран не засыпают, пока открыт Chrome. Уровень 'display'
// (в pmset — NoDisplaySleepAssertion): шире 'system' — экран не гаснет, а пока он не погас, macOS сама не даёт уснуть.
// Просьба живёт, пока расширение загружено (сон service worker её не снимает), а перезапуск Chrome или расширения её
// снимает. r20-son:
// флаг — ещё и в chrome.storage.local (AWAKE_BG), фон просит заново сам при каждом своём старте (onStartup Chrome,
// перезагрузка расширения) — без открытой вкладки claude.ai.
// Закрытую крышку не держит никто (macOS усыпляет по крышке мимо утверждений) — так и в подсказке.
// r20-son2: флаг фона — единственный источник правды. Вкладка при загрузке спрашивает ({} → { on }), переключатель
// пишет ({ on }), фон рассылает состояние всем вкладкам claude.ai (darhanio:awake-state): две вкладки — один вид, а
// очищенные данные сайта не прячут включённое. { old: true } — флаг прежних версий из localStorage вкладки: переносится
// один раз, если у фона флага нет. Всё по очереди (awakeDo): старт фона, переключатель и вопрос не обгоняют друг друга.
const AWAKE_BG = 'darhanio.awake.bg';
let awakeQ = Promise.resolve();
const awakeDo = (f) => { const p = awakeQ.then(f); awakeQ = p.catch(() => {}); return p; };
const awakeSet = (on) => { if (on) chrome.power.requestKeepAwake('display'); else chrome.power.releaseKeepAwake(); };
const awakeGet = () => chrome.storage.local.get(AWAKE_BG).then((r) => r[AWAKE_BG]);
const awakeRestore = () => awakeDo(async () => { if (await awakeGet()) awakeSet(true); }).catch(() => {});
awakeRestore();
chrome.runtime.onStartup.addListener(awakeRestore); // своя причина разбудить фон при старте Chrome
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  if (msg?.type !== 'darhanio:awake') return;
  awakeDo(async () => {
    const was = await awakeGet();
    const on = typeof msg.on === 'boolean' ? msg.on : (was ?? !!msg.old);
    if (typeof msg.on === 'boolean' || on !== !!was) {
      awakeSet(on);
      try { await chrome.storage.local.set({ [AWAKE_BG]: on }); }
      catch (e) { awakeSet(!!was); throw e; } // вкладка при отказе тоже вернёт прежнее состояние
      await tellTabs({ type: 'darhanio:awake-state', on });
    }
    reply({ ok: true, on });
  }).catch(() => reply({ ok: false }));
  return true;
});
