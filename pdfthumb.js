// pdfthumb.js — первые листы PDF картинками под карточкой в ленте: скрытая рамка страницы расширения рисует их pdf.js.
// Подробно: листы PDF под карточкой в ленте (content.js, раздел 56). Скрытая рамка страницы расширения:
// берёт копию файла с claude.ai (с куками), рисует первые 4 листа pdf.js и отдаёт картинки (webp) в порт hvRead.
// pdf.js — pdfjs-dist 6.5.438 (Apache-2.0, lib/pdfjs/LICENSE), без wasm: картинки JBIG2/JPEG2000 в сканах могут
// не нарисоваться. intent 'print' обязателен: с 'display' в невидимой рамке render() ждёт requestAnimationFrame вечно.
// Опоры: — (D.* нет: страница расширения); lib/pdfjs (pdf.min.mjs, воркер), фон — 'darhanio:read-check' (nonce),
//   fetch копии файла с claude.ai с куками.
// Зовут: feat/pdf.js — рамкой pdfthumb.html через D.hv.hvRead: сообщение { darhanio: 'pdf-thumb', id, url, w } с nonce
//   и портом.
// Отдаёт: в порт — { id, n, pages } (webp) или { id, error }; родителю — 'pdf-thumb-ready'.
// Почему так:
//   - claude.ai листов не отдаёт (/preview — 404, /thumbnail — один первый лист), просмотрщик PDF Chrome картинки
//     наружу не даёт (feat/pdf.js, раздел 56) — рисует страница расширения в скрытой рамке.
//   - один воркер pdf.js на все файлы: getDocument без worker заводил свой на каждый файл, и он оставался жить.
// Камни:
//   - intent 'print' обязателен: с 'display' в невидимой рамке render() ждёт requestAnimationFrame вечно.
//   - адрес — только копия файла claude.ai (COPY), сообщение — только от claude.ai-родителя и с nonce, который
//     подтвердил фон: иначе чужая страница рисовала бы любые адреса с куками.
//   - больше 40 МБ — 'big', не рисуем; холст и данные листа отпускаем сразу.
// Проверка: юнит bezopasnost (адрес, nonce); на стенде — PDF в ленте, листы под карточкой.
import * as pdfjs from './lib/pdfjs/pdf.min.mjs';

pdfjs.GlobalWorkerOptions.workerSrc = './lib/pdfjs/pdf.worker.min.mjs';
const COPY = /^https:\/\/claude\.ai\/api\/organizations\/[\w-]+\/files\/[\w-]+\/contents(?=[?#]|$)/;
const MAX = 40 * 1024 * 1024; // больше — не рисуем ('big'), плашка остаётся как есть
// Один воркер pdf.js на все файлы: getDocument без worker заводит свой на каждый файл, и он оставался жить в рамке.
let worker = null;
addEventListener('message', async (e) => {
  const d = e.data;
  if (e.origin !== 'https://claude.ai' || e.source !== parent || d?.darhanio !== 'pdf-thumb') return;
  const port = e.ports[0];
  if (!port || typeof d.nonce !== 'string') return;
  let task = null;
  try {
    if (typeof d.url !== 'string' || !COPY.test(d.url)) throw new Error('bad url');
    if (await chrome.runtime.sendMessage({ type: 'darhanio:read-check', nonce: d.nonce }) !== true) return;
    const r = await fetch(d.url, { credentials: 'include' });
    if (!r.ok) throw new Error(`http ${r.status}`);
    if (Number(r.headers.get('content-length')) > MAX) throw new Error('big');
    const buf = await r.arrayBuffer();
    if (buf.byteLength > MAX) throw new Error('big');
    if (!worker || worker.destroyed) worker = new pdfjs.PDFWorker();
    task = pdfjs.getDocument({ data: buf, worker, verbosity: pdfjs.VerbosityLevel.ERRORS });
    const doc = await task.promise;
    const pages = [];
    const w = Math.min(800, Math.max(100, Number(d.w) || 400));
    for (let i = 1; i <= Math.min(4, doc.numPages); i += 1) {
      const page = await doc.getPage(i);
      const v0 = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: w / v0.width });
      const c = document.createElement('canvas');
      c.width = Math.round(vp.width);
      c.height = Math.round(vp.height);
      await page.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: vp, intent: 'print' }).promise;
      pages.push({ blob: await new Promise((res) => c.toBlob(res, 'image/webp', 0.9)), w: c.width, h: c.height });
      // Нарисованное отпускаем сразу, не ждём сборки мусора: холст (~1 МБ на лист) и данные листа в pdf.js.
      c.width = c.height = 0;
      page.cleanup();
    }
    port.postMessage({ id: d.id, n: doc.numPages, pages });
  } catch (err) {
    port.postMessage({ id: d.id, error: String(err?.message || err) });
  } finally {
    // Документ закрываем и на пути с ошибкой; общий воркер (передан снаружи) destroy() не гасит.
    if (task) await task.destroy().catch(() => {});
  }
});
parent.postMessage({ darhanio: 'pdf-thumb-ready' }, 'https://claude.ai');
