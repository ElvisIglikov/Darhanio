// vidfile.js — ролик этого Мака для ленты: скрытая рамка читает файл по file:// и отдаёт странице Blob.
// Зовёт feat/video-feed.js (раздел 45б; r6-video). Скрытая рамка страницы расширения:
// читает файл по file:// (XMLHttpRequest — fetch файлы не читает, как viewer.js) и отдаёт странице Blob. Странице
// claude.ai file:// не открыть (запрет Chrome и CSP), а Blob, переданный postMessage, у неё — свой адрес blob:,
// с ним <video> играет, рисует кадр-превью и качает с именем. claude.ai такие файлы большими не отдаёт (скрин 45).
// Принимаем только file:// с расширением ролика (.mp4 .mov .m4v .webm): иначе страницу можно было бы заставить
// прочесть любой файл Мака. Ответ — только в порт запроса, подтверждённого скриптом расширения (hvRead).
// Опоры: — (D.* нет: страница расширения); фон — 'darhanio:read-check' (nonce), XMLHttpRequest по file://,
//   chrome.extension.isAllowedFileSchemeAccess.
// Зовут: feat/video-feed.js — скрытой рамкой vidfile.html через D.hv.hvRead: { darhanio: 'vid-file', url } с nonce и
//   портом.
// Отдаёт: в порт — Blob ролика или { error: bad | ext | noaccess | missing | big }; родителю — 'vid-file-ready'.
// Почему так: странице claude.ai file:// не открыть (запрет Chrome и CSP), а Blob, переданный postMessage, получает у
//   неё свой адрес blob: — с ним <video> играет, рисует кадр и качает с именем.
// Камни:
//   - только file:// с расширением ролика (.mp4 .mov .m4v .webm), только от claude.ai-родителя и с nonce, который
//     подтвердил фон: иначе страницу можно было бы заставить прочесть любой файл Мака.
//   - fetch файлы не читает — XMLHttpRequest; file:// отвечает статусом 0, пустой ответ — файла нет (или нет доступа).
//   - больше 4 ГБ — 'big', чтение обрывается.
// Проверка: юнит bezopasnost (адрес, nonce); tools/test/zones/prosmotr/video-lenta.js (ролик в ленте).
(() => {
  const VID = /^file:\/\/\/[^?#]+\.(?:mp4|mov|m4v|webm)$/i;
  const MAX = 4 * 1024 * 1024 * 1024; // больше 4 ГБ — не читаем: Blob такого размера Chrome держит с трудом
  const PAGE = 'https://claude.ai';
  let access = null; // «Разрешить доступ к URL файлов» у Darhanio: true | false | null (не знаем)
  try { chrome.extension.isAllowedFileSchemeAccess((ok) => { access = !!ok; }); } catch { access = false; }
  addEventListener('message', async (e) => {
    const d = e.data;
    if (e.origin !== PAGE || e.source !== parent || d?.darhanio !== 'vid-file' || typeof d.nonce !== 'string') return;
    const port = e.ports[0];
    if (!port) return;
    if (typeof d.url !== 'string' || !VID.test(d.url)) return port.postMessage({ error: 'bad' });
    try {
      if (await chrome.runtime.sendMessage({ type: 'darhanio:read-check', nonce: d.nonce }) !== true) return;
    } catch { return port.postMessage({ error: 'ext' }); }
    if (access === false) return port.postMessage({ error: 'noaccess' });
    const x = new XMLHttpRequest();
    x.open('GET', d.url);
    x.responseType = 'blob';
    x.onprogress = (p) => { if (p.total > MAX || p.loaded > MAX) { x.abort(); port.postMessage({ error: 'big' }); } };
    x.onload = () => {
      const b = x.response;
      // file:// отвечает статусом 0; пустой ответ — файла нет (или нет доступа, если его не узнали заранее).
      if (!b?.size) return port.postMessage({ error: access === false ? 'noaccess' : 'missing' });
      port.postMessage(b.size > MAX ? { error: 'big' } : b);
    };
    x.onerror = () => port.postMessage({ error: access === false ? 'noaccess' : 'missing' });
    x.send();
  });
  parent.postMessage({ darhanio: 'vid-file-ready' }, PAGE);
})();
