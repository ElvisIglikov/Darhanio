// Darhanio: свой масштаб у каждой вкладки claude.ai..
// • Фон (background.js) переводит вкладку на масштаб «по вкладке» (Chrome по умолчанию — по сайту) и ставит
//   запомненное число. ⌘+/⌘−/⌘0, меню Chrome и кнопки-лупы после этого меняют только эту вкладку.
// • Chrome сбрасывает область при настоящей загрузке страницы — поэтому скрипт на document_start: помнит масштаб в
//   sessionStorage (у каждой вкладки свой, переживает перезагрузку и переходы, копируется в дубль вкладки).
// • Новая вкладка — последний масштаб на этом экране (localStorage по размеру экрана): вертикальный монитор и
//   горизонтальный помнятся отдельно. Нет ни того, ни другого — 100 % (масштаб по умолчанию, r11-temy), а не масштаб
//   сайта или Chrome.
(() => {
  const KEY = 'darhanio.zoom';
  const screenKey = () => `${KEY}.${screen.width}x${screen.height}`;
  const read = (store, k) => { try { return parseFloat(store.getItem(k)) || 0; } catch { return 0; } };
  const tell = () => {
    const z = read(sessionStorage, KEY) || read(localStorage, screenKey()) || 1;
    try { chrome.runtime.sendMessage({ type: 'darhanio:zoom-tab', z }).catch(() => {}); } catch { /* расширение обновлено */ }
  };
  tell();
  addEventListener('pageshow', (e) => { if (e.persisted) tell(); }); // «Назад» из кэша страниц: Chrome сбросил область
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type !== 'darhanio:zoom-keep' || !(msg.z > 0)) return;
    try { sessionStorage.setItem(KEY, msg.z); localStorage.setItem(screenKey(), msg.z); } catch { /* хранилище закрыто */ }
  });
})();
