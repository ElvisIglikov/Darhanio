// ext/notes-a/notes-draw.js — версия A: правка одного снимка в штатном редакторе, результат в том же пункте заметки.
// Опоры: DarhanioExt, viewer и annot из feat/nav-notes.js, сохранение через ext/notes-a/notes-files.js.
// Зовут: ext/notes-a/notes-files.js после открытия общей галереи.
// Отдаёт: DarhanioNoteDrawA — привязка панели инструментов к открытой галерее заметки.
// Почему так: штатный editFromChat отправляет картинку в черновик. Редактор claude.ai привязан
//   к плитке поля, поэтому открываем его на временном прозрачном PNG нужного размера. Снимок
//   виден только под холстом, штрихи и исходные пиксели совмещаем локально при сохранении.
// Камни: правим по id из открытой галереи, не по позиции, имени или текущей заметке. Временная
//   плитка имеет уникальное имя. Убираем только её, в том числе при отказе редактора.
// Проверка: node tools/test/unit/run.js zametki-vlozheniya
// Образец вызова: DarhanioNoteDrawA({ viewer, early, editor, save, signal })
(() => {
  const X = globalThis.DarhanioExt;
  const png = (canvas) => new Promise((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error('PNG')), 'image/png'));
  const surface = (img) => {
    if (!img.naturalWidth || !img.naturalHeight) throw new Error('image');
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    return c;
  };
  // Координаты редактора в пикселях экрана, файл в исходном разрешении, в том числе при зуме.
  async function render(img, base, ed, sel) {
    const c = surface(img), ctx = c.getContext('2d'), rect = base.getBoundingClientRect();
    if (!rect.width || !rect.height) throw new Error('bounds');
    const x = c.width / rect.width, y = c.height / rect.height;
    ctx.drawImage(img, 0, 0);
    let layers = 0;
    for (const layer of ed.getElementsByTagName('canvas')) {
      if (layer.closest(sel.noteOtherLayer) || !layer.width || !layer.height) continue;
      const r = layer.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      ctx.drawImage(layer, (r.left - rect.left) * x, (r.top - rect.top) * y, r.width * x, r.height * y);
      layers++;
    }
    if (!layers) throw new Error('no canvas');
    return png(c);
  }
  const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  const failed = () => X.toast(X.t('Не удалось открыть редактор снимка', 'Could not open image editor'), 3000);
  let busy = false;
  globalThis.DarhanioNoteDrawA = ({ viewer, early, editor, save, signal }) => {
    const gallery = viewer.sess, sel = editor?.sel;
    if (!gallery?.chat) return;
    // У чистого профиля пока нет сохранённой копии панели. Карандаш открывает тот же редактор.
    let tools = gallery.bar;
    if (!tools) {
      tools = document.createElement('button');
      tools.type = 'button';
      tools.className = 'eo-vw-close eo-notes-draw';
      tools.title = X.t('Рисовать', 'Draw');
      tools.setAttribute('aria-label', tools.title);
      tools.append(X.icon('edit', 18));
      gallery.ctrl.prepend(tools);
    }
    // Захват до обработчика копии панели (barClone). Даже при ошибке не передавать файл в editFromChat.
    tools.addEventListener('click', (e) => {
      const b = e.target.closest(sel?.noteTool || 'button');
      if (!b || b.disabled) return;
      stop(e);
      if (busy || signal.aborted || viewer.sess !== gallery) return;
      const img = gallery.feeds[gallery.cur], id = img?.closest('.eo-ovf-tile')?.dataset.noteFile;
      if (!id || !sel?.noteSheets || !viewer.attachFile) return failed();
      busy = true;
      launch(img, id, b === tools ? '' : b.getAttribute('aria-label') || b.textContent.trim());
    }, { capture: true });

    async function launch(img, id, tool) {
      const ac = new AbortController(), life = ac.signal;
      const list = () => [...document.querySelectorAll(sel.noteSheets)];
      const remove = (t) => t?.querySelector(sel.noteRemoveSheet);
      const name = `darhanio-${crypto.randomUUID()}.png`;
      const named = () => list().find((t) => remove(t)?.getAttribute('aria-label')?.includes(name));
      const input = sel.promptFileAny && document.querySelector(sel.promptFileAny);
      const previousFiles = input?.files;
      let sheet, anonymous, session, ed, base, observer, pending, saving = false;
      function cleanup() {
        if (life.aborted) return;
        ac.abort();
        observer?.disconnect();
        if (session && viewer.sess === session) viewer.endSession(false);
        // При перерисовке поля React мог заменить узел. Не трогать соседние вложения и более поздний выбор файла.
        const own = named() || (anonymous && sheet?.isConnected && sheet);
        if (own) remove(own)?.click();
        const queue = editor.sync?.syncSt?.expect;
        const i = pending ? queue?.indexOf(pending) : -1;
        if (i >= 0) queue.splice(i, 1);
        if (previousFiles && input.files?.[0]?.name === name) input.files = previousFiles;
        busy = false;
      }
      const close = () => ed?.querySelector(sel.noteClose)?.click();
      async function finish() {
        if (saving || life.aborted) return;
        saving = true;
        try {
          if (viewer.drawn(ed)) {
            await save(id, await render(img, base, ed, sel));
            // Рисунок уже в базе. Закрыть без штатного сохранения в плитку поля.
            ed.querySelector(sel.noteClear)?.click();
            await Promise.resolve();
          }
          close();
          cleanup();
        } catch {
          // При нехватке места исходный снимок остаётся в заметке, холст открыт для новой попытки.
          X.toast(X.t('Не удалось сохранить рисунок в заметке', 'Could not save drawing to note'), 3500);
          if (signal.aborted) { close(); cleanup(); }
          saving = false;
        }
      }
      try {
        const blank = new File([await png(surface(img))], name, { type: 'image/png' });
        if (signal.aborted || gallery !== viewer.sess || img !== gallery.feeds[gallery.cur]) return cleanup();
        const before = new Set(list());
        if (before.size >= 20 || document.querySelector('.eo-ovf .eo-ovf-tile') || viewer.editorEl()) { cleanup(); return failed(); }
        // Пока редактор владеет подложкой, она не должна уйти в сообщение вместе с черновиком.
        early('keydown', (e) => {
          if (e.key === 'Enter' && (e.target.closest?.(sel.prompt) || e.target.closest?.(sel.promptEdAny))) return stop(e);
          if (e.key !== 'Escape' || !ed || session.gal?.open || e.isComposing || e.target.closest?.(sel.noteEditText)
            || document.querySelector(sel.noteMenuOpen)) return;
          stop(e);
          finish();
        }, 1002, { signal: life });
        early('click', (e) => {
          if (e.target.closest?.(sel.promptSend)) return stop(e);
          if (!ed?.contains(e.target)) return;
          const btn = e.target.closest?.(sel.noteTool);
          if (!btn || (btn !== viewer.saveBtn(ed) && btn !== session.ctrl.querySelector('.eo-vw-close:not(.eo-vw-mode, .eo-vw-share)'))) return;
          stop(e);
          finish();
        }, 1002, { signal: life });
        if (!viewer.attachFile(blank)) { cleanup(); return failed(); }
        // «Окна вместе»: syncGrab уже видел change. Оставить только место в очереди (h: null,
        // как у обычного файла), иначе syncTiles разошлёт прозрачную плитку соседним окнам.
        pending = editor.sync?.syncSt?.expect?.find((v) => v.mine && v.name === name);
        if (pending) pending.h = null;
        // Синхронно добавленная плитка принадлежит этому вызову. При асинхронном появлении нужна метка имени.
        const added = list().filter((t) => !before.has(t));
        anonymous = added.length === 1 && /^(Удалить|Remove)?$/.test(remove(added[0])?.getAttribute('aria-label') || '');
        sheet = anonymous ? added[0] : await viewer.until(named, 8000);
        if (!sheet || !await viewer.until(() => remove(sheet))) { cleanup(); return failed(); }
        // Прячем как просмотр чата (css/30-viewer.css): не display:none — у claude.ai картинка плитки loading="lazy",
        // в скрытом узле она не грузится, complete не наступает, и редактор не открывался (живой прогон int-D 13.12).
        sheet.setAttribute('data-eo-pending', '');
        // При возврате из кэша страницы редактор не должен остаться поверх уже убранной плитки.
        addEventListener('pagehide', () => { close(); cleanup(); }, { once: true, signal: life });
        const link = await viewer.until(() => sheet.querySelector(sel.noteSheetImage)?.complete && sheet.querySelector(sel.noteOpenSheet), 8000);
        if (life.aborted || signal.aborted || gallery !== viewer.sess || img !== gallery.feeds[gallery.cur]) return cleanup();
        if (!link?.isConnected || viewer.editorEl()) { cleanup(); return failed(); }
        viewer.endSession(false);
        viewer.startSession(viewer.tiles().indexOf(sheet));
        session = viewer.sess;
        // Отдельная лента на один кадр. Штатный syncLane не должен подменить её файлами черновика.
        // ownTool: свежий редактор не ставит свой «Шаг» поверх выбранного в панели (feat/annot.js, как sess.fromChat).
        Object.assign(session, { kept: true, cur: 0, edIdx: 0, els: [], srcs: [img.src], nums: [''], ownTool: !!tool });
        link.click();
        const popup = await viewer.until(() => viewer.editorEl()?.getElementsByTagName('canvas')[0] && viewer.editorEl(), 5000);
        base = popup && viewer.realImg(popup);
        if (!base || viewer.sess !== session || (base.src && list().some((t) => t !== sheet && t.querySelector(sel.noteSheetImage)?.src === base.src))) {
          cleanup(); return failed();
        }
        ed = session.ed = popup;
        if (signal.aborted) { close(); return cleanup(); }
        base.style.content = `url("${img.src}")`;
        const overlay = viewer.buildOverlay(session);
        base.closest(sel.noteImageBox)?.after(overlay);
        if (!overlay.isConnected) ed.prepend(overlay);
        viewer.relayout();
        observer = new MutationObserver(() => {
          if (!ed.isConnected) cleanup();
          else if (viewer.sess !== session) finish();
        });
        observer.observe(document.body, { childList: true, subtree: true });
        signal.addEventListener('abort', finish, { once: true, signal: life });
        if (!tool) return;
        await viewer.until(() => ed.hasAttribute('data-eo-tb') || life.aborted, 2500);
        if (life.aborted) return;
        const btn = [...ed.getElementsByTagName('button')].find((b) => b.getAttribute('aria-label') === tool || b.textContent.trim() === tool);
        if (btn && btn.getAttribute('aria-pressed') !== 'true') {
          if (btn.hasAttribute('aria-haspopup')) editor.annot.press(btn); else btn.click();
        }
        // Выбранный инструмент виден выбранным, как в editFromChat (feat/viewer-6.js).
        document.documentElement.classList.remove('eo-ann-fresh');
      } catch { close(); cleanup(); failed(); }
    }
  };
})();
