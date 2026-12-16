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
//     (onUserScriptMessage); все вызовы идут обратно в документ (darhanio:mods-do), где feat/mods.js сверяет
//     номер запуска модуля до обращения к хранилищу или окну. Сон фона проверке не мешает.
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
//   chrome.runtime.sendMessage({ type: 'darhanio:mods-run', id: 'u-test', ru: true, nonce: crypto.randomUUID() }, (r) => r.ok || r.error);

const MODS_KEY = 'darhanio.mods';
const MODS_ID = /^u-[a-z0-9-]{1,21}$/;
const modsWorld = (id) => `m-${id}`;
// Тумблер выключен: chrome.userScripts нет вовсе (ещё ни разу не включали) или есть, но методы бросают «not available in
// this context» (выключили) — проба 11.12, Chrome for Testing 151. Включили — работает сразу, без перезапуска фона.
const modsUs = () => {
  if (typeof chrome.userScripts?.execute !== 'function') return false;
  try { chrome.userScripts.getScripts().catch(() => null); return true; } catch { return false; }
};

async function modsExec(sender, id, js) {
  await chrome.userScripts.configureWorld({ worldId: modsWorld(id), messaging: true });
  const target = { tabId: sender.tab.id, ...(sender.documentId ? { documentIds: [sender.documentId] } : { frameIds: [0] }) };
  const r = await chrome.userScripts.execute({ target, world: 'USER_SCRIPT', worldId: modsWorld(id), js, injectImmediately: true });
  return r?.[0]?.result;
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!fromChat(sender)) return;
  const t = msg?.type;
  if (t !== 'darhanio:mods-run' && t !== 'darhanio:mods-call' && t !== 'darhanio:mods-perm') return;
  if (t === 'darhanio:mods-perm') { // есть ли userScripts; open — карточка Darhanio, там тумблер «Разрешить пользовательские скрипты»
    if (!msg.open) { reply({ us: modsUs() }); return; }
    chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` }).then(() => reply({ us: modsUs() }), (e) => reply({ error: String(e?.message || e) }));
    return true;
  }
  if (typeof msg.id !== 'string' || !MODS_ID.test(msg.id) || !sender.tab?.id) return;
  if (!modsUs()) { reply({ error: 'nous' }); return; }
  (async () => {
    if (t === 'darhanio:mods-call') {
      const code = `globalThis.DarhanioExt?.__call?.(${JSON.stringify(String(msg.fn))}, ${JSON.stringify(msg.arg ?? null)}) ?? null`;
      return { ok: true, r: await modsExec(sender, msg.id, [{ code }]) };
    }
    if (typeof msg.nonce !== 'string' || !msg.nonce) return { error: 'off' };
    const state = await chrome.storage.local.get([MODS_KEY, 'darhanio.mods.off']);
    const all = state[MODS_KEY];
    const m = Array.isArray(all) ? all.find((x) => x?.id === msg.id) : null;
    if (state['darhanio.mods.off'] || !m?.on || typeof m.code !== 'string') return { error: 'off' };
    const boot = JSON.stringify({ id: m.id, ru: !!msg.ru, nonce: msg.nonce });
    const r = await modsExec(sender, m.id, [{ file: 'ext/most.js' }, { code: `DarhanioExt.__boot(${boot})` }, { code: m.code }, { code: 'DarhanioExt.__done()' }]);
    return r?.ok ? { ok: true } : r ? { error: r.err || 'no register', mod: true } : { error: 'no result' }; // mod — виноват код модуля
  })().then(reply, (e) => reply({ error: String(e?.message || e) }));
  return true;
});

// Мир модуля → фон → тот же документ. Идентификатор мира может отсутствовать, одного msg.id недостаточно.
chrome.runtime.onUserScriptMessage?.addListener((msg, sender, reply) => {
  // У userScripts origin и frameId необязательны. Неизвестную рамку не адресуем — только верхнюю, с проверкой номера запуска.
  if (sender.id !== chrome.runtime.id || sender.tab?.id == null || (sender.frameId ?? 0) !== 0) return;
  if (sender.origin != null ? sender.origin !== 'https://claude.ai' : !/^https:\/\/claude\.ai\//.test(sender.url || sender.tab.url || '')) return;
  if (msg?.type !== 'darhanio:mods-x' || typeof msg.id !== 'string' || !MODS_ID.test(msg.id) || typeof msg.nonce !== 'string' || !msg.nonce) return;
  if (sender.userScriptWorldId && sender.userScriptWorldId !== modsWorld(msg.id)) return; // чужой мир — не отвечаем
  const to = sender.documentId && sender.frameId === 0 ? { documentId: sender.documentId } : { frameId: 0 };
  chrome.tabs.sendMessage(sender.tab.id, { type: 'darhanio:mods-do', id: msg.id, nonce: msg.nonce, op: msg.op, arg: msg.arg ?? null }, to,
    (x) => reply(chrome.runtime.lastError ? { error: chrome.runtime.lastError.message } : x || { error: 'no answer' }));
  return true;
});
