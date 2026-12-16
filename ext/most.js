// ext/most.js — мост модуля пользователя: DarhanioExt v2 в мире модуля (chrome.userScripts, мир m-<id>).
// Опоры: — (D.* нет: мир модуля m-<id>, мир расширения ему не виден); фон — 'darhanio:mods-x' с nonce (bg/mods.js →
//   feat/mods.js рисует окно и меню тем же extFloat/extMenu); DOM страницы общий.
// Зовут: bg/mods.js — chrome.userScripts кладёт файл в мир модуля первым, затем __boot, код модуля, __done; __call и
//   __stop — тоже фон.
// Отдаёт: globalThis.DarhanioExt v2 (api: 2) — signal, ru, register, float, menu, toast, store, style; служебные
//   __boot, __done, __stop, __call.
// Почему так: модуль пользователя живёт в chrome.storage.local (обновление Darhanio его не трогает) и выполняется в
//   своём мире chrome.userScripts; мост даёт ему тот же вид окон и меню, что у калькулятора, без доступа к D.
// Камни: см. блок ниже — повторная загрузка гасит прежний мост (__stop); ошибку верхнего уровня ловит слушатель error
//   (preventDefault — без «Uncaught», человек видит подпись в «Мои модули»); контракт v2 только расширяем.
// Проверка: автотеста моста нет (юнит moduli-bezopasnost — фон bg/mods.js, сценарий rasshireniya/svoe.js — вид) — на
//   стенде: свой модуль из «Мои модули» открывает окно и меню; контракт — plans/moduli-polzovatelya.md.
/* Зачем: модуль пользователя живёт в chrome.storage.local, а не в пакете (обновление Darhanio его не трогает), и
   выполняется в своём мире chrome.userScripts — мир расширения (D, DarhanioExt v1 калькулятора) ему не виден. Этот файл
   фон кладёт в мир первым (bg/mods.js): он даёт модулю DarhanioExt v2 и передаёт вызовы на страницу сообщениями
   (darhanio:mods-x → фон → feat/mods.js). Окно и меню рисует Darhanio тем же extFloat/extMenu — вид, Esc и правая
   кнопка как у калькулятора; DOM общий, поэтому окно мост находит в документе и отдаёт модулю как есть.

   Контракт v2 (только добавляем; убрать — только в v3; подробно — plans/moduli-polzovatelya.md, «Контракт X-API»):
     api: 2; signal — модуль выключили, удалили или загрузили заново: снять всё своё;
     ru() → true/false; register(id, { open(opts) }) — id из шапки модуля;
     float({ title, rect: { l, t, w, h }, lim: { w, h }, noMax, onClose, onMenu }) → Promise<{ box, body, head, close,
       setTitle, size(w, h) }> — onMenu даёт кнопку «⋯» в шапке и меню правой кнопкой по окну;
     menu(x, y, [{ label, icon, checked, disabled, fn } | { sep: true } | { head: 'текст' }]);
     toast(text, ms); store.get(k) / store.set(k, v) — данные модуля (удаляются вместе с ним); style(css) — свои стили.
   Шапка модуля — первая строка: / * darhanio-module {"id":"u-…","ru":"…","en":"…","icon":"…","api":2} * / (без пробелов в / * и * /).

   Камни: файл выполняется заново при каждой загрузке модуля в тот же мир — прежний мост гасим (__stop), иначе два
   набора слушателей. Ошибку верхнего уровня кода модуля ловит слушатель error ниже: выполнение следующего источника
   (__done) Chrome не прерывает (проба 11.12). */
(() => {
  try { globalThis.DarhanioExt?.__stop?.(); } catch (e) { console.warn('Darhanio: прежний мост модуля', e); }
  const ac = new AbortController();
  const sig = ac.signal;
  let boot = { id: '', ru: false }, mod = null, err = '', onClose = null, onMenu = null, fns = [];
  const fail = (e) => { if (!err) err = String(e?.message || e || 'ошибка').slice(0, 300); };
  // preventDefault — без «Uncaught» в консоли страницы: ошибку человек видит подписью в «Мои модули».
  addEventListener('error', (e) => { fail(e.error || e.message); e.preventDefault(); }, { signal: sig });
  addEventListener('unhandledrejection', (e) => { fail(e.reason); e.preventDefault(); }, { signal: sig });
  const send = (op, arg) => chrome.runtime.sendMessage({ type: 'darhanio:mods-x', id: boot.id, nonce: boot.nonce, op, arg })
    .then((r) => { if (r?.error) throw new Error(r.error); return r?.r; });
  const item = (it) => {
    if (it?.sep) return { sep: true };
    if (it?.head) return { head: String(it.head) };
    return { label: String(it?.label ?? ''), icon: typeof it?.icon === 'string' ? it.icon : '', checked: typeof it?.checked === 'boolean' ? it.checked : null,
      disabled: !!it?.disabled, n: fns.push(typeof it?.fn === 'function' ? it.fn : null) - 1 };
  };
  const css = () => document.querySelectorAll(`[data-eo-mods-css="${CSS.escape(boot.id)}"]`);
  const safe = (fn, ...a) => { try { const r = fn?.(...a); return typeof r?.then === 'function' ? r.then(null, fail) : r; } catch (e) { fail(e); return null; } };
  globalThis.DarhanioExt = Object.freeze({
    api: 2,
    signal: sig,
    ru: () => boot.ru,
    register(id, m) {
      if (id !== boot.id) { fail(`register: id «${id}» не совпадает с шапкой «${boot.id}»`); return false; }
      if (typeof m?.open !== 'function') { fail('register: нет open'); return false; }
      mod = m;
      return true;
    },
    async float(o = {}) {
      onClose = typeof o.onClose === 'function' ? o.onClose : null;
      onMenu = typeof o.onMenu === 'function' ? o.onMenu : null;
      await send('float', { title: String(o.title || boot.id), rect: o.rect || null, lim: o.lim || null, noMax: !!o.noMax, menu: !!onMenu });
      const box = document.querySelector(`.eo-xw[data-eo-ext="${CSS.escape(boot.id)}"]`);
      if (!box) throw new Error('float: окна нет');
      return { box, body: box.querySelector('.eo-xw-body'), head: box.querySelector('.eo-hvw-head'),
        close: () => send('close'), setTitle: (t) => send('title', String(t)), size: (w, h) => send('size', [+w || 0, +h || 0]) };
    },
    menu(x, y, items) { fns = []; return send('menu', { x: +x || 0, y: +y || 0, items: (Array.isArray(items) ? items : []).map(item) }); },
    toast: (text, ms) => send('toast', { text: String(text), ms: +ms || 2200 }),
    store: Object.freeze({ get: (k) => send('store-get', String(k)), set: (k, v) => send('store-set', { k: String(k), v }) }),
    style(text) {
      const st = css()[0] || document.createElement('style');
      st.dataset.eoModsCss = boot.id;
      st.textContent = String(text);
      if (!st.isConnected) document.documentElement.append(st);
    },
    // ── служебное: зовёт фон (bg/mods.js), модулю не нужно ──
    __boot(b) { if (!boot.id) boot = { id: String(b?.id || ''), ru: !!b?.ru, nonce: b?.nonce }; },
    __done() { return mod && !err ? { ok: true } : { ok: false, err: err || 'модуль не вызвал register' }; },
    __stop() { ac.abort(); css().forEach((x) => x.remove()); },
    async __call(fn, arg) {
      if (sig.aborted) return { err: 'stopped' };
      err = '';
      if (fn === 'open') { if (!mod) return { err: 'нет модуля' }; await safe(() => mod.open(arg || {})); }
      else if (fn === 'closed') safe(onClose, arg);
      else if (fn === 'menu') safe(onMenu, { clientX: +arg?.x || 0, clientY: +arg?.y || 0, preventDefault() {}, stopPropagation() {} });
      else if (fn === 'pick') safe(fns[+arg]);
      else if (fn === 'stop') this.__stop();
      return err ? { err } : { ok: true };
    },
  });
})();
