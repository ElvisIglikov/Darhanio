// Darhanio: копия HTML-файла из чата — страница-песочница (manifest "sandbox", CSP — умолчание Chrome):
// встроенные скрипты страницы идут (в viewer.html, под CSP расширения, они молчали); скрипты по https-адресу — нет
// (правила магазина: удалённого кода нет). Начало — пустое (opaque): к claude.ai и расширению
// доступа нет. Текст присылает viewer.js сообщением { darhanio: 'hv-copy', text, z }; масштаб, печать — так же.
(() => {
  // Открывает только viewer.html из пакета. У самой песочницы origin — null.
  const ext = `chrome-extension://${location.host}`;
  const zoom = (z) => { document.documentElement.style.zoom = z && z !== 1 ? String(z) : ''; };
  const cmd = (e) => {
    if (e.source !== parent || e.origin !== ext) return;
    const d = e.data || {};
    if (d.darhanio === 'hv-zoom') zoom(Number(d.z) || 1);
    else if (d.darhanio === 'hv-print') print();
  };
  addEventListener('message', function first(e) {
    if (e.source !== parent || e.origin !== ext || e.data?.darhanio !== 'hv-copy') return;
    /* простой текст (?t=1: .txt, .log, .csv, .json) — как есть, строками: разметкой HTML он слипался в абзац,
       а «<…» пропадали тегами (и скрипты из текста шли бы). */
    const plain = new URLSearchParams(location.search).get('t') === '1';
    // document.open снимает все обработчики окна — свои ставим заново после записи.
    document.open();
    document.write(plain ? '<!DOCTYPE html><meta charset="utf-8"><body style="margin:0"></body>' : String(e.data.text ?? ''));
    document.close();
    if (plain) {
      const pre = document.createElement('pre');
      pre.style.cssText = 'margin:0;padding:16px;white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.5 ui-monospace,Menlo,monospace';
      pre.textContent = String(e.data.text ?? '');
      document.body.append(pre);
    }
    zoom(Number(e.data.z) || 1);
    addEventListener('message', cmd);
    addEventListener('keydown', (k) => { if (k.key === 'Escape') parent.postMessage({ darhanio: 'hv-esc' }, ext); });
    // Shift+↓ — ленту чата на дно, как в hvframe.js: полям копии клавиша не доходит.
    addEventListener('keydown', (k) => {
      if (k.key !== 'ArrowDown' || !k.shiftKey || k.metaKey || k.ctrlKey || k.altKey || k.isComposing || !k.isTrusted) return;
      k.preventDefault();
      k.stopPropagation();
      if (!k.repeat) parent.postMessage({ darhanio: 'hv-down' }, ext);
    }, true);
    parent.postMessage({ darhanio: 'hv-copy-ok' }, ext);
  });
  parent.postMessage({ darhanio: 'hv-copy-ready' }, ext);
})();
