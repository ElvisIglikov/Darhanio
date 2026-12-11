// core/css.js — подключение стилей: файлы css/ из манифеста — одним <style id="darhanio-css">.
// Пила (tools/pila) из content.js: «вход».
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.signal, core/loop.js (D.loop.stepErr).
// Зовут: feat/viewer-2.js ×1.
// Отдаёт D.css: cssReady.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - стили подключаем сами одним <style id="darhanio-css">: стили, которые вставляет Chrome, после перезагрузки
//     расширения не убираются и копились; при автообновлении новая копия заменяет старую.
//   - файл не пришёл — allSettled (WF1 09.12): при оживлении старые стили целые — их не трогаем; при первой загрузке
//     ставим что пришло.
// Камни:
//   - список — css/ из web_accessible_resources манифеста: новый файл без строки в манифесте не подключится, порядок
//     манифеста — порядок каскада.
//   - ошибку сторожу — только через D.loop.stepErr: прямой D.wd из core — нарушение слоёв (check.js, п. 3).
// Проверка: снимки любой зоны (tools/test/zones/); подробно — docs/RESHENIYA.md, «Две копии скрипта».
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;

  // Стили подключаем сами одним <style id="darhanio-css">: при автообновлении новая версия заменяет старую.
  // (Стили, которые Chrome вставляет сам, после перезагрузки расширения не убираются и копились.)
  const cssFiles = chrome.runtime.getManifest().web_accessible_resources.flatMap((w) => w.resources).filter((f) => f.startsWith('css/'));
  /* WF1 09.12: файл не пришёл (r.ok — нет, сеть) — раньше Promise.all падал целиком, а пустой .catch молчал: при
     оживлении страница жила без стилей новой копии, при первой загрузке — без стилей вовсе, и никто не знал почему.
     Теперь allSettled: при оживлении (старый style уже есть) старый не трогаем — он целый, неполный новый хуже;
     при первой загрузке ставим что пришло — неполные стили лучше никаких. Имя файла — в консоль и сторожу; сторож
     (feat/watchdog.js) и цикл грузятся позже этого файла — к ответу fetch они обычно уже есть, нет — только консоль. */
  const cssReady = Promise.allSettled(cssFiles.map((f) => fetch(chrome.runtime.getURL(f)).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.text();
  })))
    .then((res) => {
      if (signal.aborted) return;
      const bad = cssFiles.filter((f, i) => res[i].status !== 'fulfilled');
      const old = document.getElementById('darhanio-css');
      if (bad.length) {
        const err = new Error(`стили не загрузились: ${cssFiles.map((f, i) => res[i].status === 'fulfilled' ? '' : `${f} (${res[i].reason?.message || res[i].reason})`).filter(Boolean).join(', ')}`);
        // Сторожу — через stepErr цикла (core/loop.js; он и пишет в консоль): прямой D.wd из core — нарушение слоёв
        // (check.js, п. 3), а запись мимо stepErr ближайший чистый кадр снял бы до показа.
        if (D.loop?.stepErr) D.loop.stepErr(`стили (${bad.join(', ')})`, err);
        else console.error('Darhanio:', err.message);
        if (old) return; // оживление: старые стили целые — оставляем их
      }
      old?.remove();
      const st = document.createElement('style');
      st.id = 'darhanio-css';
      st.textContent = res.map((x) => (x.status === 'fulfilled' ? x.value : '')).join('');
      document.documentElement.append(st);
    });
  D.css = {
    cssReady,
  };
})();
