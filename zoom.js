// zoom.js — свой масштаб у каждой вкладки claude.ai: помнит число вкладки и экрана и просит фон его поставить.
// Подробно: свой масштаб у каждой вкладки claude.ai..
// • Фон (background.js) переводит вкладку на масштаб «по вкладке» (Chrome по умолчанию — по сайту) и ставит
//   запомненное число. ⌘+/⌘−/⌘0, меню Chrome и кнопки-лупы после этого меняют только эту вкладку.
// • Chrome сбрасывает область при настоящей загрузке страницы — поэтому скрипт на document_start: помнит масштаб в
//   sessionStorage (у каждой вкладки свой, переживает перезагрузку и переходы, копируется в дубль вкладки).
// • Новая вкладка — последний масштаб на этом экране (localStorage по размеру экрана): вертикальный монитор и
//   горизонтальный помнятся отдельно. Нет ни того, ни другого — масштаб по умолчанию (def), а не масштаб сайта или
//   Chrome: новому человеку 130 %, прежнему — 100 %, как
//   было (r11-temy): своё число на экран пишет только смена масштаба (bg/life.js), у прежнего на 100 % его нет. Новый —
//   первый запуск (нет метки darhanio.mig и наших ключей: правило old из core/store.js, zoom.js идёт раньше него) или
//   метка darhanio.zoom.def — её новому пишет core/store.js (NEW_LOOK), чтобы и на другом экране было 130 %.
// Опоры: — (D.* нет: document_start, раньше core/ns.js); фон — 'darhanio:zoom-tab' (поставить масштаб вкладке);
//   sessionStorage и localStorage darhanio.zoom*, метка darhanio.zoom.def и правило «новый» (darhanio.mig) из
//   core/store.js.
// Зовут: Chrome по манифесту — content_scripts на claude.ai, document_start, первым; фон шлёт 'darhanio:zoom-keep'
//   (масштаб сменили — запомнить).
// Отдаёт: — (только сообщение фону и запись своего числа).
// Почему так:
//   - Chrome по умолчанию держит масштаб по сайту; фон переводит вкладку на масштаб «по вкладке» и ставит число,
//     которое прислал этот скрипт.
//   - Chrome сбрасывает область при настоящей загрузке — поэтому document_start и sessionStorage (переживает
//     перезагрузку и переходы); «Назад» из кэша страниц — pageshow, число снова.
// Камни:
//   - zoom.js идёт раньше core/store.js: «новый человек» считает сам по тем же ключам (нет darhanio.mig и наших
//     ключей, кроме zoom, wco- и reloaded) — правило менять в обоих местах.
//   - закрытое хранилище бросает уже при обращении к localStorage — чтение и запись под try.
//   - сообщение — только от своего фона (sender.id, без sender.tab).
// Проверка: юниты masshtab, store; tools/test/zones/levaya/ (umolch-novyj, pervyj-zapusk).
(() => {
  const KEY = 'darhanio.zoom', NEW_DEF = 1.3;
  const screenKey = () => `${KEY}.${screen.width}x${screen.height}`;
  const read = (store, k) => { try { return parseFloat(store.getItem(k)) || 0; } catch { return 0; } };
  // localStorage одной ссылкой; закрытое хранилище бросает уже при обращении — тогда null (чтение и запись — в try)
  const ls = (() => { try { return localStorage; } catch { return null; } })();
  const fresh = () => { try { return ls.getItem('darhanio.mig') == null && !Object.keys(ls).some((k) => k.startsWith('darhanio.') && !/^darhanio\.(zoom|wco-|reloaded)/.test(k)); } catch { return false; } };
  const def = () => read(ls, `${KEY}.def`) || (fresh() ? NEW_DEF : 1);
  const tell = () => {
    const z = read(sessionStorage, KEY) || read(ls, screenKey()) || def();
    try { chrome.runtime.sendMessage({ type: 'darhanio:zoom-tab', z }).catch(() => {}); } catch { /* расширение обновлено */ }
  };
  tell();
  addEventListener('pageshow', (e) => { if (e.persisted) tell(); }); // «Назад» из кэша страниц: Chrome сбросил область
  chrome.runtime.onMessage.addListener((msg, sender) => {
    if (sender.id !== chrome.runtime.id || sender.tab) return;
    if (msg?.type !== 'darhanio:zoom-keep' || !(msg.z > 0)) return;
    try { sessionStorage.setItem(KEY, msg.z); ls.setItem(screenKey(), msg.z); } catch { /* хранилище закрыто */ }
  });
})();
