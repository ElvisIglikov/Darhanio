// vidfile.js — ролик этого Мака для ленты: скрытая рамка читает файл по file:// и отдаёт странице Blob.
// Зовёт feat/video-feed.js (раздел 45б; r6-video). Скрытая рамка страницы расширения:
// читает файл по file:// (XMLHttpRequest — fetch файлы не читает, как viewer.js) и отдаёт странице Blob. Странице
// claude.ai file:// не открыть (запрет Chrome и CSP), а Blob, переданный postMessage, у неё — свой адрес blob:,
// с ним <video> играет, рисует кадр-превью и качает с именем. claude.ai такие файлы большими не отдаёт (скрин 45).
// Принимаем только file:// с расширением ролика (.mp4 .mov .m4v .webm): иначе страницу можно было бы заставить
// прочесть любой файл Мака. Ответ: { darhanio: 'vid-file', id, blob, size } или { id, error: 'noaccess' | 'missing' |
// 'big' | 'bad' }.
(() => {
  const VID = /^file:\/\/\/[^?#]+\.(?:mp4|mov|m4v|webm)$/i;
  const MAX = 4 * 1024 * 1024 * 1024; // больше 4 ГБ — не читаем: Blob такого размера Chrome держит с трудом
  const PAGE = 'https://claude.ai';
  let access = null; // «Разрешить доступ к URL файлов» у Darhanio: true | false | null (не знаем)
  try { chrome.extension.isAllowedFileSchemeAccess((ok) => { access = !!ok; }); } catch { access = false; }
  const answer = (id, x) => parent.postMessage({ darhanio: 'vid-file', id, ...x }, PAGE);
  addEventListener('message', (e) => {
    const d = e.data;
    if (e.origin !== PAGE || e.source !== parent || d?.darhanio !== 'vid-file' || !d.id) return;
    if (typeof d.url !== 'string' || !VID.test(d.url)) return answer(d.id, { error: 'bad' });
    if (access === false) return answer(d.id, { error: 'noaccess' });
    const x = new XMLHttpRequest();
    x.open('GET', d.url);
    x.responseType = 'blob';
    x.onprogress = (p) => { if (p.total > MAX) { x.abort(); answer(d.id, { error: 'big' }); } };
    x.onload = () => {
      const b = x.response;
      // file:// отвечает статусом 0; пустой ответ — файла нет (или нет доступа, если его не узнали заранее).
      if (!b?.size) return answer(d.id, { error: access === false ? 'noaccess' : 'missing' });
      answer(d.id, { blob: b, size: b.size });
    };
    x.onerror = () => answer(d.id, { error: access === false ? 'noaccess' : 'missing' });
    x.send();
  });
  parent.postMessage({ darhanio: 'vid-file-ready' }, PAGE);
})();
