// Darhanio: копия HTML-файла из чата — страница-песочница (manifest "sandbox", CSP — умолчание Chrome):
// встроенные скрипты страницы идут (в viewer.html, под CSP расширения, они молчали); скрипты по https-адресу — нет
// (правила магазина: удалённого кода нет). Начало — пустое (opaque): к claude.ai и расширению
// доступа нет. Текст присылает viewer.js сообщением { darhanio: 'hv-copy', text, z }; масштаб, печать — так же.
(() => {
  const zoom = (z) => { document.documentElement.style.zoom = z && z !== 1 ? String(z) : ''; };
  const cmd = (e) => {
    if (e.source !== parent) return;
    const d = e.data || {};
    if (d.darhanio === 'hv-zoom') zoom(Number(d.z) || 1);
    else if (d.darhanio === 'hv-print') print();
  };
  /* щелчок по кадру видео — play/pause, когда рамке не дали fullscreen (внутри claude.ai); копия hvframe.js, смысл
     и проверки — там. Ставим после document.open (он снимает обработчики окна). */
  const vidTap = () => {
    const VID_BAR = 72;
    let vidWas = null;
    addEventListener('click', (e) => { vidWas = e.target instanceof HTMLVideoElement ? e.target.paused : null; }, true);
    addEventListener('click', (e) => {
      const v = e.target;
      const was = vidWas;
      vidWas = null;
      if (was === null || document.fullscreenEnabled || !e.isTrusted || !e.detail || e.button !== 0 || e.defaultPrevented) return;
      if (!(v instanceof HTMLVideoElement) || !v.controls || e.offsetY > v.clientHeight - VID_BAR) return;
      requestAnimationFrame(() => setTimeout(() => { if (v.paused === was) { if (was) v.play().catch(() => {}); else v.pause(); } }));
    });
  };
  addEventListener('message', function first(e) {
    if (e.source !== parent || e.data?.darhanio !== 'hv-copy') return;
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
    addEventListener('keydown', (k) => { if (k.key === 'Escape') parent.postMessage({ darhanio: 'hv-esc' }, '*'); });
    // Shift+↓ — ленту чата на дно, как в hvframe.js: полям копии клавиша не доходит.
    addEventListener('keydown', (k) => {
      if (k.key !== 'ArrowDown' || !k.shiftKey || k.metaKey || k.ctrlKey || k.altKey || k.isComposing || !k.isTrusted) return;
      k.preventDefault();
      k.stopPropagation();
      if (!k.repeat) parent.postMessage({ darhanio: 'hv-down' }, '*');
    }, true);
    // Двойная «/» («.» в русской) за 300 мс вне полей копии — то же 'hv-down' (как hvframe.js).
    let slashT = -1;
    const SLASH_FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'; // поля, где печатают (как D.SEL.field)
    addEventListener('keydown', (k) => {
      // Мёртвая клавиша и набор IME (key 'Dead', 'Process') — не знак, пару сбрасывают; поле в Shadow DOM — по composedPath.
      const ok = k.code === 'Slash' && k.key.length === 1 && !k.shiftKey && !k.metaKey && !k.ctrlKey && !k.altKey && !k.isComposing && !k.repeat && k.isTrusted
        && document.designMode !== 'on' && !k.composedPath()[0]?.closest?.(SLASH_FIELD);
      const t = slashT;
      slashT = ok && (t < 0 || k.timeStamp - t > 300) ? k.timeStamp : -1;
      if (!ok || t < 0 || k.timeStamp - t > 300) return;
      k.preventDefault();
      k.stopPropagation();
      parent.postMessage({ darhanio: 'hv-down' }, '*');
    }, true);
    vidTap();
    parent.postMessage({ darhanio: 'hv-copy-ok' }, '*');
  });
  parent.postMessage({ darhanio: 'hv-copy-ready' }, '*');
})();
