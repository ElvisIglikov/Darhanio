// feat/annot-mark.js — метка «Шаг» в редакторе картинок → в диктовку Dictator: «метка N на снимке M».
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.signal, feat/mic.js (D.mic.dictHave, D.mic.micMode), core/store.js (D.store.get),
//   feat/viewer-2.js (D.viewer.sess).
// Зовут: никто из модулей (слушатели, шаги цикла, D.onStart).
// Отдаёт D.annotMark: on.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - поставил цифру инструментом «Шаг» — зовём ссылку dictator://mark?n=N&shot=M (только два числа: свободный текст в
//     ссылке — чужая страница пишет в диктовку). Текст «[метка 1 на снимке 52]» составляет и ставит в идущую диктовку
//     сам Dictator, как метку снимка ⌥S; вне диктовки он молчит. Канал — тот же, что у кнопки микрофона
//     (dictator://toggle, kit/voice.js).
//   - номер метки — не свой счёт, а value фигуры из состояния редактора claude.ai (мостик fiber.js «darhanio:fiber-steps»):
//     замер 12.12 — после «Отменить» номер занимается заново, после удаления фигуры claude.ai перенумеровывает остальные;
//     value всегда равен нарисованной цифре.
//   - новая метка = после нажатия на холст фигур на одну больше, история на шаг длиннее, последняя — «Шаг». Перенос
//     фигуры, «Повторить», ⌘Z, другие инструменты — не метка, ссылки нет. Одно нажатие — не больше одной ссылки.
//   - только своя сборка с Dictator (DICT_HAVE; в пакете магазина его нет), режим микрофона «Dictator» и ключ
//     darhanio.dictMark = '1' — по умолчанию выключено: пока Dictator не знает команду mark, ссылка только выводит его
//     вперёд (окно Chrome «Открыть Dictator?», фокус уходит из редактора), а текста не даёт.
//   - идёт ли диктовка, со страницы не узнать (state.txt и уведомление Dictator странице не видны) — решает Dictator.
//   - номер снимка — только числом (плитка поля, data-eo-n); картинки чата «К7» не передаём.
// Камни:
//   - хук-ссылка { past, present, future } и поля kind/value фигуры — внутреннее claude.ai; не нашли — молчим.
//   - событие «Шаг» с придержанным нажатием (feat/annot.js) приходит на холст поддельным (isTrusted false) — его тоже
//     слушаем: ссылку зовёт только настоящая перемена фигур, а жест человека у вкладки уже есть.
// Проверка: живой стенд — plans/shots/r16-metka/r6-iso.js (a.click() подменён: headless на dictator:// встаёт);
//   макеты — tools/test/zones/prosmotr/.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;

  const KEY = 'darhanio.dictMark';
  const CV = '[data-image-annotator-popup] canvas';
  const on = () => {
    try { return !!D.mic?.dictHave && D.mic.micMode() === 'dictator' && D.store.get(KEY) === '1'; } catch { return false; }
  };
  // Фигуры редактора из React (fiber.js, мир страницы): { len, past, fut, kind, value } или null.
  function steps(cv) {
    cv.dispatchEvent(new CustomEvent('darhanio:fiber-steps', { bubbles: true }));
    const a = cv.getAttribute('data-eo-fiber-steps');
    cv.removeAttribute('data-eo-fiber-steps');
    if (!a) return null;
    const [len, past, fut, kind, value] = a.split(',');
    return { len: +len, past: +past, fut: +fut, kind, value: +value };
  }
  function shotNo() {
    const s = D.viewer.sess;
    const n = s ? (s.nums ? s.nums[s.cur] : s.els?.[s.cur]?.getAttribute('data-eo-n')) : '';
    return /^\d{1,5}$/.test(n || '') ? +n : 0;
  }
  let before = null; // { cv, st } — фигуры на нажатии
  function send(n, shot) {
    const a = document.createElement('a'); // как dictator://toggle (kit/voice.js): фокус остаётся в редакторе
    a.href = `dictator://mark?n=${n}&shot=${shot}`;
    a.click();
  }
  addEventListener('pointerdown', (e) => {
    before = null;
    if (e.button !== 0 || !on()) return;
    const cv = e.target.closest?.(CV);
    if (cv) before = { cv, st: steps(cv) };
  }, { capture: true, signal });
  addEventListener('pointerup', (e) => {
    const b = before;
    if (!b || e.target.closest?.(CV) !== b.cv) return;
    before = null;
    setTimeout(() => {
      if (!b.st || !b.cv.isConnected) return;
      const st = steps(b.cv);
      if (!st || st.kind !== 'step' || st.len !== b.st.len + 1 || st.past !== b.st.past + 1 || !(st.value >= 1 && st.value <= 99)) return;
      const shot = shotNo();
      if (shot) send(st.value, shot);
    }); // React меняет фигуры в обработчике нажатия — следующей задачей они уже новые
  }, { capture: true, signal });

  D.annotMark = {
    on,
  };
})();
