// bg/mods.js — фон: модули пользователя — код модуля из хранилища в его мир chrome.userScripts и мост вызовов мира модуля во вкладку.
//
// Опоры: — (D.* в фоне нет; только chrome.*; часть грузит background.js через importScripts).
// Зовут: никто — только сообщения: darhanio:mods-run, mods-call, mods-perm (страница), darhanio:mods-x (мир модуля,
//   chrome.runtime.onUserScriptMessage); во вкладку шлёт darhanio:mods-do (кто что — shared/consts.js).
// Отдаёт: — (слушатели при загрузке).
// Почему так:
//   - модуль пользователя (r6-moduli, план plans/moduli-polzovatelya.md) живёт не в пакете, а в chrome.storage.local
//     (ключ darhanio.mods, пишет feat/mods.js): обновление Darhanio его не трогает. Код-строку MV3 разрешает выполнить
//     только chrome.userScripts — eval и new Function запрещены CSP. Мир у каждого модуля свой (m-<id>): модули не видят
//     друг друга, мир расширения (D, DarhanioExt v1) и страницу claude.ai; DOM у всех общий.
//   - мост ext/most.js кладём первым в тот же мир: он даёт модулю DarhanioExt v2. Его вызовы приходят сюда
//     (onUserScriptMessage); хранилище модуля (store) отвечаем сами, окно, меню и плашку — во вкладку (darhanio:mods-do,
//     feat/mods.js рисует тем же extFloat и extMenu, что у калькулятора).
//   - вызов модуля со страницы (открыть, закрыли окно, пункт меню, стоп) — darhanio:mods-call: строка кода в тот же мир;
//     аргумент — JSON (выражение JS), своих строк кода из данных не собираем.
// Камни:
//   - chrome.userScripts есть, только когда человек включил «Разрешить пользовательские скрипты» в карточке Darhanio
//     (chrome://extensions, Chrome 138+): нет — ответ { error: 'nous' }, страница подсказывает, где включить.
//     execute — Chrome 135+, worldId — 133+ (стенд — Chrome for Testing 151, проверено 11.12).
//   - ответ mods-run с mod: true — виноват код модуля (страница его выключает); без mod — сбой Chrome или фона
//     (модуль не трогаем, только плашка).
//   - ошибка в коде модуля не рвёт выполнение: следующий источник (DarhanioExt.__done) идёт всё равно, ошибку ловит
//     слушатель error в мире модуля (ext/most.js) — проба 11.12.
//   - мир модуля живёт, пока жив документ вкладки: после F5 его нет — страница грузит модуль заново (mods-run).
// Проверка: сценарий стенда plans/shots/r6-moduli/zones/r6m/ (установить, открыть, меню, закрыть, выключить, удалить,
//   «Без модулей», модуль с ошибкой); node tools/test/unit/run.js consts.
// Образец вызова (со страницы):
//   chrome.runtime.sendMessage({ type: 'darhanio:mods-run', id: 'u-test', ru: true }, (r) => r.ok || r.error);

const MODS_KEY = 'darhanio.mods';
const MODS_ID = /^u-[a-z0-9-]{1,21}$/;
const modsWorld = (id) => `m-${id}`;
// Тумблер выключен: chrome.userScripts нет вовсе (ещё ни разу не включали) или есть, но методы бросают «not available in
// this context» (выключили) — проба 11.12, Chrome for Testing 151. Включили — работает сразу, без перезапуска фона.
const modsUs = () => {
  if (typeof chrome.userScripts?.execute !== 'function') return false;
  try { chrome.userScripts.getScripts().catch(() => null); return true; } catch { return false; }
};

async function modsExec(tabId, frame, id, js) {
  await chrome.userScripts.configureWorld({ worldId: modsWorld(id), messaging: true });
  const r = await chrome.userScripts.execute({ target: { tabId, frameIds: [frame] }, world: 'USER_SCRIPT', worldId: modsWorld(id), js, injectImmediately: true });
  return r?.[0]?.result;
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const t = msg?.type;
  if (t !== 'darhanio:mods-run' && t !== 'darhanio:mods-call' && t !== 'darhanio:mods-perm') return;
  if (t === 'darhanio:mods-perm') { // есть ли userScripts; open — карточка Darhanio, там тумблер «Разрешить пользовательские скрипты»
    if (!msg.open) { reply({ us: modsUs() }); return; }
    chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` }).then(() => reply({ us: modsUs() }), (e) => reply({ error: String(e?.message || e) }));
    return true;
  }
  if (typeof msg.id !== 'string' || !MODS_ID.test(msg.id) || !sender.tab?.id) return;
  if (!modsUs()) { reply({ error: 'nous' }); return; }
  const tab = sender.tab.id, frame = sender.frameId ?? 0;
  (async () => {
    if (t === 'darhanio:mods-call') {
      const code = `globalThis.DarhanioExt?.__call?.(${JSON.stringify(String(msg.fn))}, ${JSON.stringify(msg.arg ?? null)}) ?? null`;
      return { ok: true, r: await modsExec(tab, frame, msg.id, [{ code }]) };
    }
    const all = (await chrome.storage.local.get(MODS_KEY))[MODS_KEY];
    const m = Array.isArray(all) ? all.find((x) => x?.id === msg.id) : null;
    if (!m?.on || typeof m.code !== 'string') return { error: 'off' };
    const boot = JSON.stringify({ id: m.id, ru: !!msg.ru });
    const r = await modsExec(tab, frame, m.id, [{ file: 'ext/most.js' }, { code: `DarhanioExt.__boot(${boot})` }, { code: m.code }, { code: 'DarhanioExt.__done()' }]);
    return r?.ok ? { ok: true } : r ? { error: r.err || 'no register', mod: true } : { error: 'no result' }; // mod — виноват код модуля
  })().then(reply, (e) => reply({ error: String(e?.message || e) }));
  return true;
});

// Мир модуля → фон: store — здесь (ключ darhanio.mod.<id>.<имя>), остальное — во вкладку, откуда пришло.
chrome.runtime.onUserScriptMessage?.addListener((msg, sender, reply) => {
  if (msg?.type !== 'darhanio:mods-x' || typeof msg.id !== 'string' || !MODS_ID.test(msg.id) || !sender.tab?.id) return;
  if (sender.userScriptWorldId && sender.userScriptWorldId !== modsWorld(msg.id)) return; // чужой мир — не отвечаем
  if (msg.op === 'store-get' || msg.op === 'store-set') {
    const k = msg.op === 'store-get' ? msg.arg : msg.arg?.k;
    if (typeof k !== 'string' || !k || k.length > 64) { reply({ error: 'bad key' }); return; }
    const key = `darhanio.mod.${msg.id}.${k}`;
    (msg.op === 'store-get' ? chrome.storage.local.get(key).then((v) => ({ ok: true, r: v[key] ?? null }))
      : chrome.storage.local.set({ [key]: msg.arg.v ?? null }).then(() => ({ ok: true })))
      .then(reply, (e) => reply({ error: String(e?.message || e) }));
    return true;
  }
  chrome.tabs.sendMessage(sender.tab.id, { type: 'darhanio:mods-do', id: msg.id, op: msg.op, arg: msg.arg ?? null }, { frameId: sender.frameId ?? 0 },
    (x) => reply(chrome.runtime.lastError ? { error: chrome.runtime.lastError.message } : x || { error: 'no answer' }));
  return true;
});
