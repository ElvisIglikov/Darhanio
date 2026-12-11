// feat/limits-sys.js — шапка окошка лимитов (Clawd) и блоки системы под плитками: процессор, оперативка.
//
// Разделы: 53б. Шапка окошка и блоки системы.
// Стили: css/56-limits.css.
// Опоры: D.pct, D.ru, D.signal, D.t, feat/limits-pop.js (D.limits.lim, D.limits.LIM_RIGHT, D.limits.limTickT +3),
//   feat/context.js (D.context.ctxPop, D.context.ctxSync, D.context.ctxClose),
//   feat/limits-days.js (D.limits.mascotCalm).
// Зовут: feat/limits-pop.js ×9, feat/context.js ×7.
// Отдаёт D.limits: CLAWD_SVG, clawdDraw, clawdNext, clawdStop, sys, sysT, limHead, popOpen, popIdle, sysPoll, sysHtml.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - распил-2 (10.12): раздел 53б прежнего limits.js (строки 871–1203) без правок, кроме обращений к окошку
//     (lim, limSync, limClose, LIM_RIGHT, sysAskOpen, limTickT — через D.limits: окошко — feat/limits-pop.js, ниже по
//     манифесту). Своё у файла — то, что окошко берёт у Мака и: опрос chrome.system.* через background.js,
//     графики за 3 ч, приём итога «Разрешить» (sysperm.js), анимации Clawd; плитки лимитов здесь не рисуются.
//   - файл выше feat/limits-pop.js: плитки (раздел 53) при загрузке ничего не делают, и окошко целиком встало ниже, а
//     слушатель message и таймеры — в прежнем порядке.
//   - стили блоков и Clawd (.eo-sys*, .eo-clawd) — в css/56-limits.css вместе с окошком: генератор связей их здесь не
//     видит (раздел CSS один на 53 и 53б).
//   - popOpen / popIdle — общие таймеры окошка лимитов и виджета контекста (feat/context*.js, раздел 6б): тик, опрос,
//     Clawd живут, пока открыто хоть одно.
//   - блок «clawd-moves» сгенерирован tools/clawd_moves.py — после распила-2 его место здесь:
//     `python3 -I tools/clawd_moves.py --js <Darhanio>/extension/feat/limits-sys.js`; руками не править.
// Камни:
//   - скрипту страницы спрашивать chrome.system.* нельзя: «Разрешить» — страница расширения sysperm.html в рамке, итог
//     приходит сообщением { darhanioSys } (shared/consts.js, SYS); отказ помним (darhanio.sysDenied).
//   - расширение перезагружено — chrome.runtime.sendMessage бросает: опрос молча стоит (вкладка старая).
// Проверка: tools/test/zones/limity/ (окошко лимитов открытым), unit: node tools/test/unit/run.js consts.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const { mascotCalm } = D.limits; // feat/limits-days.js
  /* ───────────── 53б. Шапка окошка и блоки системы ─────────────
     Шапка: Clawd — анимации из Lottie Claude, 12 к/с, при каждом открытии и по нажатию — другая, таймер
     только пока окошко открыто, «уменьшить движение» — стоит; рядом на Маке. Под плитками — блоки, процессор и
     оперативка — chrome.system.* после «Разрешить» (кнопка — страница расширения sysperm.html в рамке: скрипту страницы
     спрашивать Chrome нельзя); температура, видеокарта, диск — только (127.0.0.1:47615, background.js), он
     есть — все пять блоков берём у него, те же числа, что в трее. Отказ помним (darhanio.sysDenied) — другая подпись. */
  const KLODTRAY_URL = 'https://github.com/ElvisIglikov/KlodTray/releases/latest/download/KlodTray.dmg'; // страница скачивания для людей; пусто — ссылки пока нет: предложение без неё
  const SYS_DENIED_KEY = 'darhanio.sysDenied';
  const SYS_POLL_MS = 2000;
  const SYS_SPAN = 3 * 36e5; // окно графиков — 3 ч
  const SYS_GAP = 150e3; // пропуск больше — разрыв линии
  const onMac = /Mac/i.test(navigator.userAgentData?.platform || navigator.platform || '');
  // clawd-moves:begin
  // Сгенерировано tools/clawd_moves.py. Из Claude 18.35363.2, ion-dist.asar: Lottie Clawd-Laptop, Clawd-CrabWalking, Clawd-Stretching, Clawd-Snooze; сетка 50 → клетки 37×23.
  // Спрайт: [число кадров, [[цвет, путь в клетках, кадры, где видна], …]] — снизу вверх. Руками не править.
  const CLAWD_ART = {
    fps: 12, w: 37, h: 23, colors: ["#8b8b8b", "#be684d", "#d87656", "#000000"],
    sprites: [
      [43, [ // Clawd-Laptop
        [0, "M25 12h2v1h-2zM26 13h2v1h-2zM27 14h3v1h-3zM29 15h2v3h-2zM24 17h5v1h-5z", "36"],
        [0, "M34 13h1v2h-1zM33 14h1v2h-1zM32 15h1v2h-1zM31 16h1v2h-1zM30 17h1v2h-1zM28 18h2v1h-2z", "35"],
        [0, "M35 17h1v2h-1zM34 18h1v2h-1zM33 19h1v2h-1zM32 20h1v2h-1zM31 21h1v2h-1zM29 22h2v1h-2z", "33-34"],
        [0, "M35 16h1v2h-1zM34 17h1v2h-1zM33 18h1v2h-1zM32 19h1v2h-1zM31 20h1v2h-1zM26 21h5v1h-5z", "15,17,20,23,26,29,32"],
        [0, "M35 19h2v1h-2zM33 20h2v1h-2zM31 21h2v1h-2zM26 22h6v1h-6z", "14"],
        [0, "M35 17h1v2h-1zM34 18h1v2h-1zM33 19h1v2h-1zM32 20h1v2h-1zM31 21h1v2h-1zM26 22h5v1h-5z", "13,16,18-19,21-22,24-25,27-28,30-31"],
        [0, "M33 10h2v4h-2zM32 11h1v4h-1zM35 11h1v2h-1zM31 12h1v4h-1zM25 14h6v2h-6zM33 14h1v1h-1z", "12"],
        [0, "M29 0h1v6h-1zM24 5h5v1h-5z", "10-11"],
        [0, "M24 4h2v2h-2zM26 5h2v2h-2zM28 6h3v3h-3zM24 8h4v1h-4z", "9"],
        [1, "M7 7h2v5h-2zM9 11h2v1h-2zM10 12h1v5h-1zM7 16h3v1h-3zM7 17h2v6h-2z", "36"],
        [1, "M8 8h4v11h-4zM24 9h1v7h-1zM25 13h1v3h-1zM26 14h1v2h-1zM27 15h1v1h-1zM9 19h2v3h-2zM8 21h1v2h-1zM9 22h1v1h-1z", "35"],
        [1, "M9 9h4v11h-4zM25 14h4v2h-4zM28 16h1v3h-1zM9 20h2v2h-2zM8 21h1v2h-1zM9 22h1v1h-1z", "19,22,25,28,31,34"],
        [1, "M9 9h4v11h-4zM25 19h4v3h-4zM9 20h2v2h-2zM8 21h1v2h-1zM9 22h1v1h-1z", "18,21,24,27,30,33"],
        [1, "M9 9h4v11h-4zM28 16h1v4h-1zM25 19h3v1h-3zM9 20h2v2h-2zM8 21h1v2h-1zM9 22h1v1h-1z", "17,20,23,26,29,32"],
        [1, "M9 8h4v11h-4zM25 9h1v7h-1zM26 13h1v3h-1zM27 14h1v2h-1zM28 15h1v1h-1zM9 19h2v3h-2zM8 21h1v2h-1zM9 22h1v1h-1z", "16"],
        [1, "M8 6h2v13h-2zM8 19h1v4h-1z", "15"],
        [2, "M7 7h16v2h-16zM7 9h2v14h-2zM11 9h8v10h-8zM21 9h2v14h-2zM9 11h2v8h-2zM19 11h2v8h-2zM3 12h4v4h-4zM23 12h4v4h-4zM11 19h2v4h-2zM17 19h2v4h-2z", "40"],
        [2, "M7 8h16v4h-16zM3 10h4v4h-4zM7 12h2v11h-2zM11 12h8v8h-8zM21 12h2v11h-2zM9 14h2v6h-2zM19 14h2v6h-2zM23 15h2v4h-2zM11 20h2v3h-2zM17 20h2v3h-2z", "39"],
        [2, "M7 8h16v4h-16zM3 10h4v4h-4zM7 12h2v11h-2zM11 12h8v8h-8zM21 12h2v11h-2zM9 14h2v6h-2zM19 14h2v6h-2zM23 15h3v3h-3zM23 18h2v1h-2zM11 20h2v3h-2zM17 20h2v3h-2z", "37-38"],
        [2, "M9 7h14v3h-14zM9 10h2v1h-2zM13 10h8v9h-8zM5 12h5v4h-5zM11 12h2v11h-2zM21 12h4v5h-4zM25 13h1v4h-1zM26 14h1v3h-1zM27 15h2v2h-2zM9 17h2v2h-2zM21 17h3v1h-3zM21 18h2v5h-2zM17 19h2v4h-2z", "36"],
        [2, "M12 8h12v3h-12zM25 10h2v3h-2zM12 11h2v8h-2zM16 11h6v8h-6zM27 11h1v4h-1zM26 13h1v1h-1zM14 14h2v5h-2zM22 14h2v6h-2zM24 16h2v6h-2zM26 17h2v5h-2zM13 19h2v3h-2zM19 19h2v3h-2zM28 19h1v3h-1zM23 20h1v3h-1zM12 21h1v2h-1zM18 21h1v2h-1zM22 21h1v2h-1zM13 22h1v1h-1zM19 22h1v1h-1z", "35"],
        [2, "M13 9h12v3h-12zM13 12h2v10h-2zM17 12h6v8h-6zM15 14h2v6h-2zM23 14h2v8h-2zM25 16h3v7h-3zM28 19h1v4h-1zM19 20h2v2h-2zM12 21h1v2h-1zM18 21h1v2h-1zM22 21h1v2h-1zM13 22h1v1h-1zM19 22h1v1h-1zM23 22h1v1h-1z", "34"],
        [2, "M13 9h12v3h-12zM13 12h2v10h-2zM17 12h6v8h-6zM15 14h2v6h-2zM23 14h5v4h-5zM23 18h2v4h-2zM19 20h2v2h-2zM12 21h1v2h-1zM18 21h1v2h-1zM22 21h1v2h-1zM13 22h1v1h-1zM19 22h1v1h-1zM23 22h1v1h-1zM25 22h4v1h-4z", "33"],
        [2, "M13 9h12v3h-12zM13 12h2v10h-2zM17 12h6v8h-6zM15 14h2v6h-2zM23 14h2v8h-2zM25 16h3v5h-3zM19 20h2v2h-2zM12 21h1v2h-1zM18 21h1v2h-1zM22 21h1v2h-1zM13 22h1v1h-1zM19 22h1v1h-1zM23 22h1v1h-1z", "19,22,25,28,31"],
        [2, "M13 9h12v3h-12zM13 12h2v10h-2zM17 12h6v8h-6zM15 14h2v6h-2zM23 14h5v4h-5zM23 18h2v4h-2zM19 20h2v2h-2zM12 21h1v2h-1zM18 21h1v2h-1zM22 21h1v2h-1zM13 22h1v1h-1zM19 22h1v1h-1zM23 22h1v1h-1z", "18,21,24,27,30"],
        [2, "M13 9h12v3h-12zM13 12h2v10h-2zM17 12h6v8h-6zM15 14h2v6h-2zM23 14h2v8h-2zM25 15h3v4h-3zM19 20h2v2h-2zM12 21h1v2h-1zM18 21h1v2h-1zM22 21h1v2h-1zM13 22h1v1h-1zM19 22h1v1h-1zM23 22h1v1h-1z", "17,20,23,26,29,32"],
        [2, "M13 8h12v3h-12zM26 10h2v3h-2zM13 11h2v11h-2zM17 11h6v8h-6zM28 11h1v4h-1zM27 13h1v1h-1zM15 14h2v5h-2zM23 14h2v8h-2zM25 17h4v5h-4zM19 19h2v3h-2zM12 21h1v2h-1zM18 21h1v2h-1zM22 21h1v2h-1zM13 22h1v1h-1zM19 22h1v1h-1zM23 22h1v1h-1z", "16"],
        [2, "M11 3h4v7h-4zM21 3h4v6h-4zM10 5h1v14h-1zM25 5h1v4h-1zM15 6h6v13h-6zM21 9h3v1h-3zM13 10h2v9h-2zM23 10h1v13h-1zM11 12h2v7h-2zM21 12h2v7h-2zM9 19h1v4h-1zM12 19h2v4h-2zM18 19h2v4h-2zM22 19h1v4h-1z", "15"],
        [2, "M7 7h16v3h-16zM3 10h6v4h-6zM11 10h8v9h-8zM21 10h2v13h-2zM23 11h4v4h-4zM9 12h2v7h-2zM19 12h2v7h-2zM7 14h2v9h-2zM11 19h2v4h-2zM17 19h2v4h-2z", "14"],
        [2, "M7 7h16v3h-16zM7 10h2v13h-2zM11 10h8v9h-8zM21 10h2v13h-2zM3 12h4v4h-4zM9 12h2v7h-2zM19 12h2v7h-2zM23 16h4v4h-4zM11 19h2v4h-2zM17 19h2v4h-2z", "13"],
        [2, "M7 7h16v3h-16zM7 10h2v13h-2zM11 10h8v9h-8zM21 10h2v13h-2zM3 11h4v4h-4zM9 12h2v7h-2zM19 12h2v7h-2zM23 12h2v7h-2zM25 13h1v1h-1zM25 16h2v3h-2zM11 19h2v4h-2zM17 19h2v4h-2z", "12"],
        [2, "M23 6h4v4h-4zM7 7h16v2h-16zM7 9h2v14h-2zM11 9h8v10h-8zM21 9h2v14h-2zM9 11h2v8h-2zM19 11h2v8h-2zM3 12h4v4h-4zM11 19h2v4h-2zM17 19h2v4h-2z", "10-11"],
        [2, "M7 7h16v2h-16zM7 9h2v14h-2zM11 9h8v10h-8zM21 9h6v4h-6zM9 11h2v8h-2zM19 11h2v8h-2zM3 12h4v4h-4zM21 13h5v1h-5zM21 14h4v1h-4zM21 15h2v8h-2zM11 19h2v4h-2zM17 19h2v4h-2z", "9"],
        [2, "M7 8h16v4h-16zM3 10h4v4h-4zM7 12h12v1h-12zM21 12h2v11h-2zM7 13h2v10h-2zM12 13h7v7h-7zM9 14h3v6h-3zM19 14h2v6h-2zM23 15h3v3h-3zM23 18h2v1h-2zM11 20h2v3h-2zM17 20h2v3h-2z", "5,7-8"],
        [2, "M7 8h16v4h-16zM3 10h4v4h-4zM7 12h12v1h-12zM21 12h2v11h-2zM7 13h2v10h-2zM12 13h7v7h-7zM9 14h3v6h-3zM19 14h2v6h-2zM23 14h3v3h-3zM23 17h2v1h-2zM11 20h2v3h-2zM17 20h2v3h-2z", "4,6"],
        [2, "M7 7h16v2h-16zM7 9h2v14h-2zM11 9h8v10h-8zM21 9h2v14h-2zM3 11h4v4h-4zM9 11h2v8h-2zM19 11h2v8h-2zM23 11h4v4h-4zM11 19h2v4h-2zM17 19h2v4h-2z", "0-3,41-42"],
        [3, "M9 12h2v2h-2zM19 12h2v2h-2z", "37-39"],
        [3, "M14 11h2v3h-2zM22 11h2v3h-2z", "35"],
        [3, "M15 12h2v2h-2zM23 12h2v2h-2z", "17-34"],
        [3, "M15 11h2v3h-2zM23 11h2v3h-2z", "16"],
        [3, "M11 10h2v2h-2zM21 10h2v2h-2z", "15,36"],
        [3, "M9 10h2v2h-2zM19 10h2v2h-2z", "12-14"],
        [3, "M19 12h2v2h-2zM9 13h3v1h-3z", "4-8"],
        [3, "M9 9h2v2h-2zM19 9h2v2h-2z", "0-3,9-11,40-42"],
      ]],
      [20, [ // Clawd-CrabWalking
        [2, "M7 11h16v4h-16zM10 7h13v2h-13zM10 9h2v2h-2zM10 15h13v4h-13zM11 19h2v4h-2zM14 9h7v2h-7zM18 19h2v4h-2zM21 19h2v4h-2zM24 11h2v4h-2z", "7,15"],
        [2, "M7 6h1v1h-1zM7 10h16v4h-16zM10 6h13v2h-13zM10 8h2v2h-2zM10 14h13v4h-13zM10 18h3v1h-3zM10 19h2v4h-2zM14 8h7v2h-7zM17 18h3v1h-3zM18 19h2v2h-2zM21 18h2v1h-2zM22 19h2v4h-2zM24 10h2v4h-2z", "5,13"],
        [2, "M7 11h16v4h-16zM7 22h1v1h-1zM10 7h13v2h-13zM10 9h2v2h-2zM10 15h13v4h-13zM11 19h2v3h-2zM14 9h7v2h-7zM17 19h2v4h-2zM22 19h2v3h-2zM23 18h1v1h-1zM24 11h2v4h-2z", "4,12"],
        [2, "M7 11h16v4h-16zM10 7h13v2h-13zM10 9h2v2h-2zM10 15h13v3h-13zM10 18h4v1h-4zM11 19h2v4h-2zM14 9h7v2h-7zM17 18h6v1h-6zM18 19h2v4h-2zM21 19h2v4h-2zM24 11h2v4h-2z", "3,11"],
        [2, "M7 10h16v4h-16zM10 6h13v2h-13zM10 8h2v2h-2zM10 14h13v4h-13zM10 18h3v1h-3zM10 19h2v3h-2zM14 8h7v2h-7zM18 18h3v1h-3zM19 19h2v4h-2zM22 18h2v4h-2zM23 17h1v1h-1zM24 10h2v4h-2z", "2,6,10,14"],
        [2, "M7 10h16v4h-16zM10 6h13v2h-13zM10 8h2v2h-2zM10 14h13v4h-13zM10 18h3v1h-3zM10 19h2v4h-2zM14 8h7v2h-7zM17 18h3v1h-3zM18 19h2v2h-2zM21 18h2v2h-2zM22 20h2v3h-2zM23 19h1v1h-1zM24 10h2v4h-2z", "1,9"],
        [2, "M7 11h16v4h-16zM10 7h13v2h-13zM10 9h2v2h-2zM10 15h13v4h-13zM11 19h2v3h-2zM14 9h7v2h-7zM17 19h2v4h-2zM22 19h2v3h-2zM23 18h1v1h-1zM24 11h2v4h-2z", "0,8"],
        [2, "M3 11h24v4h-24zM7 7h16v2h-16zM7 9h2v2h-2zM7 15h16v4h-16zM7 19h2v4h-2zM11 9h8v2h-8zM11 19h2v4h-2zM17 19h2v4h-2zM21 9h2v2h-2zM21 19h2v4h-2z", "16-19"],
        [1, "M4 10h3v4h-3zM6 19h2v4h-2zM7 6h3v4h-3zM7 14h3v4h-3zM7 18h2v1h-2zM23 10h1v4h-1z", "6,14"],
        [1, "M4 10h3v4h-3zM6 18h3v2h-3zM6 20h2v2h-2zM7 7h3v3h-3zM7 14h3v4h-3zM8 6h2v1h-2zM23 10h1v4h-1z", "5,13"],
        [1, "M4 11h3v4h-3zM7 7h3v4h-3zM7 15h3v4h-3zM7 19h2v3h-2zM8 22h1v1h-1zM23 11h1v4h-1z", "4,12"],
        [1, "M4 11h3v4h-3zM6 18h4v1h-4zM6 19h2v3h-2zM7 7h3v4h-3zM7 15h3v3h-3zM23 11h1v4h-1z", "3,7,11,15"],
        [1, "M4 10h3v4h-3zM6 19h3v1h-3zM6 20h2v3h-2zM7 6h3v4h-3zM7 14h3v4h-3zM7 18h2v1h-2zM23 10h1v4h-1z", "2,10"],
        [1, "M4 10h3v4h-3zM6 18h3v2h-3zM6 20h2v2h-2zM7 6h3v4h-3zM7 14h3v4h-3zM23 10h1v4h-1z", "1,9"],
        [1, "M4 11h3v4h-3zM7 7h3v4h-3zM7 15h3v4h-3zM7 19h2v4h-2zM23 11h1v4h-1z", "0,8"],
        [3, "M12 8h2v2h-2zM21 8h2v2h-2z", "1-2,5-6,9-10,13-14"],
        [3, "M12 9h2v2h-2zM21 9h2v2h-2z", "0,3-4,7-8,11-12,15"],
        [3, "M9 9h2v2h-2zM19 9h2v2h-2z", "16-19"],
      ]],
      [72, [ // Clawd-Stretching
        [3, "M9 8h2v2h-2zM19 9h2v2h-2z", "64"],
        [3, "M19 8h2v2h-2zM9 9h2v2h-2z", "63"],
        [3, "M12 10h2v2h-2zM22 12h2v2h-2z", "55-56,59-60"],
        [3, "M12 9h2v2h-2zM22 11h2v2h-2z", "53-54,57-58,61-62"],
        [3, "M10 9h2v2h-2zM20 10h2v2h-2z", "52"],
        [3, "M16 10h2v2h-2zM6 12h2v2h-2z", "40-41,44-45"],
        [3, "M16 9h2v2h-2zM6 11h2v2h-2z", "38-39,42-43,46-47"],
        [3, "M18 9h2v2h-2zM8 10h2v2h-2z", "37,48-49"],
        [3, "M4 9h2v2h-2zM14 9h2v2h-2z", "23-25,28-30"],
        [3, "M5 9h2v2h-2zM15 9h2v2h-2z", "21-22,26-27,31-32"],
        [3, "M7 8h2v2h-2zM17 9h2v2h-2z", "19-20,33-34"],
        [3, "M14 9h2v2h-2zM24 9h2v2h-2z", "5-7,10-12"],
        [3, "M13 9h2v2h-2zM23 9h2v2h-2z", "3-4,8-9,13-14"],
        [3, "M21 8h2v2h-2zM11 9h2v2h-2z", "1-2,15-16"],
        [3, "M9 9h2v2h-2zM19 9h2v2h-2z", "0,17-18,35-36,50-51,65-71"],
        [1, "M11 6h4v1h-4zM22 18h1v3h-1zM22 21h2v1h-2z", "55-56,59-60"],
        [1, "M10 6h4v1h-4zM22 17h1v2h-1z", "53-54,57-58,61-62"],
        [1, "M15 6h4v1h-4zM7 18h1v3h-1zM6 21h2v1h-2z", "44-45"],
        [1, "M15 6h4v1h-4zM7 17h1v4h-1zM6 21h2v1h-2z", "40-41"],
        [1, "M16 6h4v1h-4zM7 17h1v2h-1z", "38-39,42-43,46-47"],
        [1, "M18 8h2v4h-2zM3 10h1v4h-1zM22 12h2v4h-2zM18 16h2v4h-2zM19 20h2v1h-2zM20 21h2v1h-2zM21 22h2v1h-2z", "23-25,28-30"],
        [1, "M19 8h2v4h-2zM4 10h1v4h-1zM23 12h2v4h-2zM19 16h2v4h-2zM20 20h2v1h-2zM21 21h2v1h-2zM22 22h1v1h-1z", "21-22,26-27,31-32"],
        [1, "M5 9h1v4h-1zM21 8h1v4h-1zM21 16h1v6h-1zM22 21h1v2h-1zM25 12h1v4h-1z", "19-20,33-34"],
        [1, "M8 8h2v4h-2zM24 9h1v4h-1zM4 12h2v4h-2zM8 16h2v5h-2zM7 21h2v1h-2zM7 22h1v1h-1z", "15-16"],
        [1, "M10 8h2v4h-2zM26 10h1v4h-1zM6 12h2v4h-2zM10 16h1v1h-1zM10 17h2v3h-2zM9 20h2v1h-2zM8 21h2v1h-2zM7 22h2v1h-2z", "10-12"],
        [1, "M10 8h2v4h-2zM26 10h1v4h-1zM6 12h2v4h-2zM10 16h2v4h-2zM9 20h2v1h-2zM8 21h2v1h-2zM7 22h2v1h-2z", "5-7"],
        [1, "M9 8h2v4h-2zM25 10h1v4h-1zM5 12h2v4h-2zM9 16h2v4h-2zM8 20h2v1h-2zM7 21h2v1h-2zM7 22h1v1h-1z", "3-4,8-9,13-14"],
        [1, "M8 8h1v4h-1zM24 9h1v4h-1zM4 12h1v4h-1zM8 16h1v5h-1zM7 21h1v2h-1z", "1-2"],
        [2, "M7 11h16v7h-16zM11 7h8v4h-8zM3 11h24v3h-24zM21 7h2v16h-2zM7 6h2v14h-2zM17 7h2v16h-2zM7 6h8v2h-8zM3 10h16v1h-16zM11 6h2v14h-2zM11 7h12v2h-12zM7 11h20v4h-20zM15 11h8v8h-8zM6 19h2v2h-2zM10 19h2v2h-2z", "64"],
        [2, "M7 11h16v7h-16zM11 7h8v4h-8zM3 11h24v3h-24zM21 6h2v14h-2zM7 7h2v14h-2zM14 6h9v2h-9zM11 7h2v14h-2zM11 10h16v1h-16zM6 20h2v3h-2zM10 20h2v3h-2zM17 6h2v14h-2zM7 7h12v2h-12zM3 11h20v4h-20zM22 18h2v3h-2zM7 11h7v8h-7zM18 19h2v2h-2z", "63"],
        [2, "M9 12h13v7h-13zM14 8h10v4h-10zM24 11h2v11h-2zM11 7h10v3h-10zM8 14h18v4h-18zM7 17h2v4h-2zM11 7h1v16h-1zM18 20h2v3h-2zM6 20h2v3h-2zM11 3h4v3h-4zM10 8h2v4h-2zM17 7h2v14h-2zM23 14h3v7h-3zM10 20h2v3h-2zM21 8h1v13h-1zM14 9h11v2h-11zM11 12h2v9h-2zM22 22h2v1h-2z", "55-56,59-60"],
        [2, "M10 11h12v8h-12zM14 8h11v3h-11zM24 10h2v11h-2zM10 7h11v2h-11zM9 13h17v4h-17zM7 17h2v4h-2zM11 7h1v16h-1zM18 20h2v3h-2zM8 14h14v5h-14zM6 20h2v3h-2zM10 3h4v3h-4zM23 17h4v2h-4zM21 19h2v2h-2zM22 21h2v2h-2zM17 7h2v14h-2zM10 20h2v3h-2zM10 7h2v4h-2zM11 11h2v10h-2zM24 17h3v4h-3zM9 12h13v1h-13z", "53-54,57-58,61-62"],
        [2, "M7 12h16v7h-16zM12 8h8v4h-8zM4 7h6v4h-6zM22 8h2v9h-2zM24 14h3v4h-3zM4 7h12v2h-12zM7 7h2v14h-2zM10 20h2v3h-2zM18 20h2v3h-2zM22 20h2v3h-2zM6 20h2v3h-2zM12 8h12v2h-12zM11 11h2v10h-2zM17 8h2v13h-2zM21 12h2v9h-2zM7 11h13v1h-13zM7 13h18v1h-18z", "52"],
        [2, "M8 12h13v7h-13zM6 8h10v4h-10zM4 11h2v11h-2zM9 7h10v3h-10zM4 14h18v4h-18zM21 17h2v4h-2zM18 7h1v16h-1zM10 20h2v3h-2zM22 20h2v3h-2zM15 3h4v3h-4zM18 8h2v4h-2zM11 7h2v14h-2zM4 14h3v7h-3zM18 20h2v3h-2zM8 8h1v13h-1zM5 9h11v2h-11zM17 12h2v9h-2zM6 22h2v1h-2z", "44-45"],
        [2, "M8 12h13v7h-13zM6 8h10v4h-10zM4 11h2v11h-2zM9 7h10v3h-10zM4 14h18v3h-18zM21 17h2v4h-2zM18 7h1v16h-1zM10 20h2v3h-2zM22 20h2v3h-2zM15 3h4v3h-4zM18 8h2v4h-2zM4 14h3v7h-3zM11 7h2v14h-2zM18 20h2v3h-2zM8 8h1v13h-1zM5 9h11v2h-11zM17 12h2v9h-2zM6 22h2v1h-2z", "40-41"],
        [2, "M8 11h12v8h-12zM5 8h11v3h-11zM4 10h2v11h-2zM9 7h11v2h-11zM4 13h17v4h-17zM21 17h2v4h-2zM18 7h1v16h-1zM10 20h2v3h-2zM8 14h14v5h-14zM22 20h2v3h-2zM16 3h4v3h-4zM3 17h4v2h-4zM7 19h2v2h-2zM6 21h2v2h-2zM11 7h2v14h-2zM18 20h2v3h-2zM18 7h2v4h-2zM17 11h2v10h-2zM3 17h3v4h-3zM8 12h13v1h-13z", "38-39,42-43,46-47"],
        [2, "M7 12h16v7h-16zM10 8h8v4h-8zM20 7h6v4h-6zM6 8h2v9h-2zM3 14h3v4h-3zM14 7h12v2h-12zM21 7h2v14h-2zM6 20h2v3h-2zM10 20h2v3h-2zM18 20h2v3h-2zM22 20h2v3h-2zM6 8h12v2h-12zM17 11h2v10h-2zM11 8h2v13h-2zM7 12h2v9h-2zM10 11h13v1h-13zM5 13h18v1h-18z", "37,48-49"],
        [2, "M4 11h14v9h-14zM6 7h8v4h-8zM4 12h18v4h-18zM0 10h3v4h-3zM2 18h2v5h-2zM4 7h12v2h-12zM7 7h2v16h-2zM16 8h2v3h-2zM14 11h2v11h-2zM16 21h1v2h-1zM6 7h3v14h-3zM13 7h1v14h-1zM18 20h1v1h-1zM19 21h1v1h-1zM16 22h2v1h-2z", "23-25,28-30"],
        [2, "M5 11h14v9h-14zM7 7h8v4h-8zM5 12h18v4h-18zM1 10h3v4h-3zM5 7h12v2h-12zM7 7h2v16h-2zM17 8h2v3h-2zM15 11h2v11h-2zM3 19h2v2h-2zM2 21h2v2h-2zM16 21h2v2h-2zM7 7h3v14h-3zM14 7h1v14h-1zM4 18h15v1h-15zM19 20h1v1h-1zM20 21h1v1h-1zM21 22h1v1h-1z", "21-22,26-27,31-32"],
        [2, "M6 11h15v8h-15zM9 7h8v4h-8zM6 12h19v4h-19zM2 9h3v4h-3zM6 6h8v2h-8zM19 8h2v12h-2zM6 10h2v12h-2zM10 6h2v16h-2zM15 7h2v15h-2zM14 11h7v9h-7zM11 21h2v2h-2zM16 21h2v2h-2zM6 6h1v4h-1zM9 7h9v2h-9zM20 8h1v14h-1zM6 20h3v2h-3zM9 8h12v1h-12zM6 10h11v1h-11zM21 22h1v1h-1z", "19-20,33-34"],
        [2, "M10 11h14v8h-14zM13 7h8v4h-8zM6 12h18v4h-18zM25 9h3v4h-3zM16 6h8v2h-8zM22 10h2v12h-2zM18 6h2v16h-2zM13 7h2v15h-2zM10 8h1v12h-1zM10 11h6v9h-6zM12 21h2v2h-2zM17 21h2v2h-2zM23 6h1v4h-1zM12 7h9v2h-9zM21 20h3v2h-3zM10 8h11v1h-11zM13 10h11v1h-11zM9 21h1v1h-1zM8 22h1v1h-1z", "15-16"],
        [2, "M12 11h14v9h-14zM16 7h8v4h-8zM8 12h18v4h-18zM27 10h3v4h-3zM26 18h2v5h-2zM14 7h12v2h-12zM21 7h2v16h-2zM12 8h2v3h-2zM14 11h2v11h-2zM13 21h1v2h-1zM16 7h1v14h-1zM21 7h3v14h-3zM11 12h15v5h-15zM11 20h1v1h-1zM10 21h1v1h-1zM12 22h2v1h-2z", "10-12"],
        [2, "M12 11h14v9h-14zM16 7h8v4h-8zM8 12h18v4h-18zM27 10h3v4h-3zM26 18h2v5h-2zM14 7h12v2h-12zM21 7h2v16h-2zM12 8h2v3h-2zM14 11h2v11h-2zM13 21h1v2h-1zM16 7h1v14h-1zM21 7h3v14h-3zM11 20h1v1h-1zM10 21h1v1h-1zM12 22h2v1h-2z", "5-7"],
        [2, "M11 11h14v9h-14zM15 7h8v4h-8zM7 12h18v4h-18zM26 10h3v4h-3zM13 7h12v2h-12zM21 7h2v16h-2zM11 8h2v3h-2zM13 11h2v11h-2zM25 19h2v2h-2zM26 21h2v2h-2zM12 21h2v2h-2zM15 7h1v14h-1zM20 7h3v14h-3zM11 18h15v1h-15zM10 20h1v1h-1zM9 21h1v1h-1zM8 22h1v1h-1z", "3-4,8-9,13-14"],
        [2, "M9 11h15v8h-15zM13 7h8v4h-8zM5 12h19v4h-19zM25 9h3v4h-3zM16 6h8v2h-8zM9 8h2v12h-2zM22 10h2v12h-2zM18 6h2v16h-2zM13 7h2v15h-2zM9 11h7v9h-7zM12 21h2v2h-2zM17 21h2v2h-2zM23 6h1v4h-1zM12 7h9v2h-9zM9 8h1v14h-1zM21 20h3v2h-3zM8 21h1v2h-1zM9 8h12v1h-12zM13 10h11v1h-11z", "1-2"],
        [2, "M7 11h16v8h-16zM7 7h16v2h-16zM3 11h24v4h-24zM11 7h8v4h-8zM7 7h2v16h-2zM21 7h2v16h-2zM11 7h2v16h-2zM17 7h2v16h-2z", "0,17-18,35-36,50-51,65-71"],
      ]],
      [55, [ // Clawd-Snooze
        [0, "M11 0h4v1h-4zM18 0h4v1h-4zM25 0h4v1h-4zM13 1h2v1h-2zM20 1h2v1h-2zM27 1h2v1h-2zM12 2h2v1h-2zM19 2h2v1h-2zM26 2h2v1h-2zM11 3h2v1h-2zM18 3h2v1h-2zM25 3h2v1h-2zM11 4h4v1h-4zM18 4h4v1h-4zM25 4h4v1h-4z", "20-24,35-39,50-54"],
        [0, "M11 0h4v1h-4zM18 0h4v1h-4zM13 1h2v1h-2zM20 1h2v1h-2zM12 2h2v1h-2zM19 2h2v1h-2zM11 3h2v1h-2zM18 3h2v1h-2zM11 4h4v1h-4zM18 4h4v1h-4z", "15-19,30-34,45-49"],
        [0, "M11 0h4v1h-4zM13 1h2v1h-2zM12 2h2v1h-2zM11 3h2v1h-2zM11 4h4v1h-4z", "10-14,25-29,40-44"],
        [1, "M7 20h2v1h-2zM11 20h2v1h-2zM17 20h2v1h-2zM21 20h2v1h-2z", "21-26,38-43"],
        [1, "M7 21h2v1h-2zM11 21h2v1h-2zM17 21h2v1h-2zM21 21h2v1h-2z", "8-20,27-37,44-54"],
        [1, "M17 20h2v1h-2zM21 20h2v1h-2zM7 21h2v1h-2zM11 21h2v1h-2z", "6-7"],
        [1, "M7 20h2v1h-2z", "4-5"],
        [2, "M7 8h16v6h-16zM7 16h16v3h-16zM12 8h7v12h-7zM22 14h5v4h-5zM14 7h9v1h-9zM3 14h6v4h-6zM7 16h12v4h-12zM11 21h2v2h-2zM17 21h2v2h-2zM21 21h2v2h-2zM21 16h2v4h-2zM7 21h2v2h-2zM20 7h1v8h-1zM10 8h1v7h-1z", "21-26,38-43"],
        [2, "M7 9h16v6h-16zM7 17h16v3h-16zM12 9h7v12h-7zM22 15h5v4h-5zM14 8h9v1h-9zM3 15h6v4h-6zM7 17h12v4h-12zM21 17h2v4h-2zM11 22h2v1h-2zM17 22h2v1h-2zM21 22h2v1h-2zM20 8h1v8h-1zM10 9h1v7h-1zM7 22h2v1h-2z", "10-20,27-37,44-54"],
        [2, "M12 9h7v12h-7zM7 9h16v5h-16zM7 16h16v4h-16zM22 14h5v4h-5zM14 8h9v1h-9zM3 15h6v4h-6zM7 16h12v5h-12zM21 16h2v5h-2zM11 22h2v1h-2zM17 22h2v1h-2zM21 22h2v1h-2zM20 8h1v7h-1zM7 9h2v6h-2zM10 9h1v6h-1zM7 22h2v1h-2z", "8-9"],
        [2, "M13 8h10v1h-10zM7 9h16v4h-16zM7 13h2v1h-2zM11 13h8v1h-8zM21 13h6v1h-6zM3 14h24v3h-24zM3 17h20v1h-20zM7 18h16v2h-16zM7 20h9v1h-9zM17 21h2v2h-2zM21 21h2v2h-2zM7 22h2v1h-2zM11 22h2v1h-2z", "6-7"],
        [2, "M7 11h16v8h-16zM11 7h12v3h-12zM3 12h24v4h-24zM11 7h2v16h-2zM17 7h2v16h-2zM21 7h2v16h-2zM7 8h16v2h-16zM11 7h8v4h-8zM7 11h7v9h-7zM7 21h2v2h-2zM7 8h2v3h-2z", "4-5"],
        [2, "M7 11h16v8h-16zM11 7h8v4h-8zM21 7h2v16h-2zM3 11h24v4h-24zM7 7h16v2h-16zM11 7h2v16h-2zM17 7h2v16h-2zM7 7h2v16h-2z", "0-3"],
        [3, "M9 15h1v1h-1zM11 15h1v1h-1zM19 15h1v1h-1zM21 15h1v1h-1zM9 16h3v1h-3zM19 16h3v1h-3z", "10-20,27-37,44-54"],
        [3, "M9 14h1v1h-1zM11 14h1v1h-1zM19 14h1v1h-1zM21 14h1v1h-1zM9 15h3v1h-3zM19 15h3v1h-3z", "8-9,21-26,38-43"],
        [3, "M9 13h2v1h-2zM19 13h2v1h-2z", "6-7"],
        [3, "M9 10h2v1h-2zM19 10h2v1h-2z", "4-5"],
        [3, "M9 9h2v2h-2zM19 9h2v2h-2z", "0-3"],
      ]],
    ],
    moves: [
      { id: "type", title: "Печатает", sprite: 0, frames: "17-31", still: 17 },
      { id: "laptop", title: "Достаёт ноутбук", sprite: 0, frames: "0-42", still: 20 },
      { id: "walk", title: "Ходит боком", sprite: 1, frames: "0-19", still: 1 },
      { id: "stretch", title: "Потягивается", sprite: 2, frames: "0-35", still: 23 },
      { id: "reach", title: "Тянется вверх", sprite: 2, frames: "36-71", still: 38 },
      { id: "sleep", title: "Засыпает", sprite: 3, frames: "0-54", still: 22 },
    ],
  };
  // clawd-moves:end
  // Clawd в шапке — анимации из Lottie Claude, при
  // каждом открытии окошка — случайная, не та же, что в прошлый раз (darhanio.clawdMove), нажатие на Clawd — другая;
  // 12 к/с, таймер — только пока окошко открыто; «уменьшить движение» — неподвижный кадр анимации.
  const CLAWD_KEY = 'darhanio.clawdMove';
  const CLAWD_SVG = () => `<svg class="eo-clawd" viewBox="0 0 ${CLAWD_ART.w} ${CLAWD_ART.h}" width="${CLAWD_ART.w}" height="${CLAWD_ART.h}"`
    + ` shape-rendering="crispEdges"><title>${D.t('Clawd — нажми, будет другая анимация', 'Clawd — click for another move')}</title><g></g></svg>`;
  const clawdRange = (spec) => spec.split(',').flatMap((part) => {
    const [a, b = a] = part.split('-').map(Number);
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  });
  const clawdSprites = CLAWD_ART.sprites.map(([, groups]) => groups.map(([c, d, f]) => [CLAWD_ART.colors[c], d, new Set(clawdRange(f))]));
  const clawdHtml = new Map(); // «спрайт|кадр» → пути
  let clawdMove = null;
  let clawdStart = 0;
  let clawdTimer = 0;
  function clawdFrame(sprite, f) {
    const key = `${sprite}|${f}`;
    if (!clawdHtml.has(key)) clawdHtml.set(key, clawdSprites[sprite].filter((g) => g[2].has(f)).map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join(''));
    return key;
  }
  function clawdDraw() {
    if (!clawdMove) return;
    const frames = clawdMove.seq;
    const f = mascotCalm() ? clawdMove.still : frames[Math.floor((Date.now() - clawdStart) * CLAWD_ART.fps / 1000) % frames.length];
    const key = clawdFrame(clawdMove.sprite, f);
    // Окошко лимитов и виджет контекста (раздел 6б) могут быть открыты разом — кадр один на оба.
    for (const g of [D.limits.lim, D.context.ctxPop].map((el) => el?.querySelector('.eo-clawd > g'))) {
      if (g && g.dataset.f !== key) { g.innerHTML = clawdHtml.get(key); g.dataset.f = key; }
    }
  }
  function clawdStop() { clearInterval(clawdTimer); clawdTimer = 0; }
  function clawdNext() {
    let last = '';
    try { last = localStorage.getItem(CLAWD_KEY) || ''; } catch {}
    const others = CLAWD_ART.moves.filter((m) => m.id !== last);
    const m = others[Math.floor(Math.random() * others.length)] || CLAWD_ART.moves[0];
    try { localStorage.setItem(CLAWD_KEY, m.id); } catch {}
    clawdMove = { ...m, seq: m.seq || clawdRange(m.frames) };
    clawdStart = Date.now();
    clawdStop();
    if (!mascotCalm()) clawdTimer = setInterval(clawdDraw, 1000 / CLAWD_ART.fps);
    clawdDraw();
  }
  const sys = { granted: null, kt: null, cpu: [], mem: [], prev: null }; // cpu: [t, %], mem: [t, занято, всего] — из Chrome
  let sysT = 0;
  const extOrigin = () => { try { return new URL(chrome.runtime.getURL('')).origin; } catch { return ''; } };
  const ktOffer = (text) => ( KLODTRAY_URL ? D.t(`<a class="eo-lim-kt" href="${KLODTRAY_URL}" target="_blank" rel="noopener">${text} · поставить${D.limits.LIM_RIGHT}</a>`, `<a class="eo-lim-kt" href="${KLODTRAY_URL}" target="_blank" rel="noopener">${text} · install${D.limits.LIM_RIGHT}</a>`)
      : D.t(`<span class="eo-lim-kt" title="Ссылки на скачивание пока нет">${text}</span>`, `<span class="eo-lim-kt" title="No download link yet">${text}</span>`));
  function limHead() {
    const v = String(sys.kt?.version || '').replace(/[^\w.\- ]/g, '').slice(0, 20);
    // польза — первой, коротко.
    // надписи «Лимиты всегда на виду — » нет — предлагаем в блоке системы.
    return CLAWD_SVG() + (sys.kt ? `<span class="eo-lim-kt">KlodTray ${v}</span>` : '');
  }
  function sysKeep(list, item) {
    list.push(item);
    while (list.length && list[0][0] < item[0] - SYS_SPAN) list.shift();
  }
  // Таймеры общие у окошка лимитов и виджета контекста (раздел 6б): живут, пока открыто хоть одно.
  const popOpen = () => !!(D.limits.lim || D.context.ctxPop);
  function popIdle() {
    if (popOpen()) return;
    clearTimeout(D.limits.limTickT);
    clearTimeout(sysT);
    clawdStop();
  }
  function sysPoll() {
    clearTimeout(sysT);
    if (!popOpen()) return;
    let ask;
    try { ask = chrome.runtime.sendMessage({ type: 'darhanio:sys' }); } catch { return; } // расширение перезагружено — вкладка старая
    ask.then((r) => {
      if (!popOpen() || !r) return;
      sys.granted = !!r.granted;
      sys.kt = r.kt || null;
      const now = Date.now();
      if (r.cpu) {
        const p = sys.prev, dt = p ? r.cpu.total - p.total : 0;
        if (dt > 0) sysKeep(sys.cpu, [now, Math.max(0, Math.min(100, 100 * (1 - (r.cpu.idle - p.idle) / dt)))]);
        sys.prev = r.cpu;
      }
      if (r.mem?.capacity > 0) sysKeep(sys.mem, [now, Math.max(0, r.mem.capacity - r.mem.available), r.mem.capacity]);
      D.limits.limSync();
      D.context.ctxSync();
    }, () => {}).finally(() => { if (popOpen()) sysT = setTimeout(sysPoll, SYS_POLL_MS); });
  }
  // Итог кнопки «Разрешить» (sysperm.js) и Esc в её рамке.
  addEventListener('message', (e) => {
    const v = e.data?.darhanioSys;
    if (typeof v !== 'string' || !popOpen() || e.origin !== extOrigin()) return;
    if (v === 'esc') { D.limits.limClose(); D.context.ctxClose(); return; }
    try { if (v === 'granted') localStorage.removeItem(SYS_DENIED_KEY); else localStorage.setItem(SYS_DENIED_KEY, '1'); } catch {}
    D.limits.limSync();
    D.context.ctxSync();
    sysPoll();
  }, { signal });
  const sysTone = (h) => (h >= 2 ? '#d9695f' : h === 1 ? '#efc65c' : 'var(--cds-text-accent, #a98bfa)'); // как полосы лимитов
  // Линия за окно: pts — [время, доля 0…1]; точек меньше двух — пустое место той же ширины.
  function sysSpark(pts, tone) {
    if (pts.length < 2) return '<span class="eo-sys-g"></span>';
    const t0 = pts[0][0], span = Math.max(1, pts[pts.length - 1][0] - t0);
    let d = '', prev = null;
    for (const [t, y] of pts) {
      d += `${prev != null && t - prev <= SYS_GAP ? 'L' : 'M'}${((t - t0) / span * 100).toFixed(2)} ${(15 - Math.max(0, Math.min(1, y)) * 14).toFixed(2)}`;
      prev = t;
    }
    return `<span class="eo-sys-g"><svg viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" stroke="${tone}"/></svg></span>`;
  }
  // Строка блока: подпись — в общей колонке (самое длинное имя), линия — от одной x до одной x, число — в колонке
  // «100 %»; длинное значение («занято 22.1 из 36 ГБ») — целиком, уступает линия.
  const sysRow = (name, value, spark, tip) => (value.length > 8
    ? `<div class="eo-sys-r" title="${tip}"><span class="eo-sys-l">${name}</span><span class="eo-sys-x">${spark}<span class="eo-sys-v">${value}</span></span></div>`
    : `<div class="eo-sys-r" title="${tip}"><span class="eo-sys-l">${name}</span>${spark}<span class="eo-sys-v">${value}</span></div>`);
  // Оперативка — десятые ГиБ через запятую (русский интерфейс): «22,1», «36».
  const sysGiB = (b) => { const t = Math.round(b / 1073741824 * 10); return t % 10 ? `${Math.floor(t / 10)}${D.t(',', '.')}${t % 10}` : `${t / 10}`; };
  // Диск — (DiskSpace.gb, 1 ГБ = 10⁹ байт): от 1000 ГБ — «1,5 ТБ», от 10 — целыми, меньше — «4,2 ГБ»; запятая — 
  function sysDisk(b) {
    const v = Math.max(0, b) / 1e9;
    if (Math.round(v) >= 1000) { const t = Math.round(v / 100); return D.t(`${Math.floor(t / 10)},${t % 10} ТБ`, `${Math.floor(t / 10)}.${t % 10} TB`); }
    if (v >= 10) return D.t(`${Math.round(v)} ГБ`, `${Math.round(v)} GB`);
    const t = Math.round(v * 10);
    return D.t(`${Math.floor(t / 10)},${t % 10} ГБ`, `${Math.floor(t / 10)}.${t % 10} GB`);
  }
  const ktTime = (at) => (Number(at) + 978307200) * 1000; // время в файлах — секунды от 01.01.2001
  const pctHealth = (p) => (p >= 90 ? 2 : p >= 70 ? 1 : 0); // MacLoad.health
  function sysHtml() {
    if (sys.granted === null) return ''; // первый ответ ещё не пришёл — без мигания
    if (!sys.granted) {
      let denied = false;
      try { denied = !!localStorage.getItem(SYS_DENIED_KEY); } catch {}
      const src = (() => { try { return chrome.runtime.getURL(`sysperm.html?lang=${D.ru() ? 'ru' : 'en'}`); } catch { return ''; } })();
      // сперва ссылка «Показать процессор и оперативку»; нажатие — (на Маке) и запасное «Разрешить»
      // (Chrome видит только процессор и оперативку). Отказ Chrome — сразу «Разрешить снова».
      if (!denied && !D.limits.sysAskOpen) return D.t('<button type="button" class="eo-sys-show">Показать процессор и оперативку</button>', '<button type="button" class="eo-sys-show">Show CPU and memory</button>');
      const text = denied ? D.t('Chrome не дал доступ. Можно разрешить снова.', 'Chrome denied access. You can allow it again.') : onMac ? D.t('Или только в Chrome', 'Or in Chrome only') : D.t('Процессор и оперативка', 'CPU and memory');
      return (!denied && onMac ? `<div class="eo-sys-note eo-sys-kt">${ktOffer(D.t('Температура, видеокарта, диск — в KlodTray', 'Temperature, GPU, disk — in KlodTray'))}</div>` : '')
        + `<div class="eo-sys-ask${denied ? ' eo-sys-denied' : ''}"><span>${text}</span>`
        + (src ? D.t(`<iframe class="eo-sys-btn" src="${src}" title="Разрешить"></iframe>`, `<iframe class="eo-sys-btn" src="${src}" title="Allow"></iframe>`) : '') + '</div>';
    }
    const rows = [];
    const kt = sys.kt;
    if (kt) {
      const pick = (list, f) => (Array.isArray(list) ? list : []).map((x) => [ktTime(x?.at), f(x)]).filter(([t, v]) => Number.isFinite(t) && v != null && Number.isFinite(v));
      const temp = (x) => x.chipMax ?? x.chipAverage ?? x.battery;
      const tl = pick(kt.temperature, temp), tLast = Array.isArray(kt.temperature) ? kt.temperature[kt.temperature.length - 1] : null;
      if (tl.length) rows.push(sysRow(D.t('Температура', 'Temperature'), `${Math.round(tl[tl.length - 1][1])}°`, sysSpark(tl.map(([t, v]) => [t, (v - 20) / 80]), sysTone(tLast?.state ?? 0)), D.t('Температура процессора', 'CPU temperature')));
      for (const [key, name] of [['cpu', D.t('Процессор', 'CPU')], ['gpu', D.t('Видеокарта', 'GPU')]]) {
        const l = pick(kt.load, (x) => x[key]);
        if (!l.length) continue;
        const v = l[l.length - 1][1];
        rows.push(sysRow(name, D.pct(Math.round(v)), sysSpark(l.map(([t, p]) => [t, p / 100]), sysTone(pctHealth(v))), name));
      }
      const ml = (Array.isArray(kt.memory) ? kt.memory : []).filter((x) => x?.used > 0 && x?.total > 0);
      const mLast = ml[ml.length - 1];
      if (mLast) rows.push(sysRow(D.t('Оперативка', 'Memory'), D.t(`занято ${sysGiB(mLast.used)} из ${sysGiB(mLast.total)} ГБ`, `${sysGiB(mLast.used)} of ${sysGiB(mLast.total)} GB used`), sysSpark(ml.map((x) => [ktTime(x.at), x.used / x.total]), sysTone(mLast.level >= 4 ? 2 : mLast.level === 2 ? 1 : 0)), D.t('Оперативная память', 'Memory')));
      if (kt.disk?.total > 0) rows.push(sysRow(D.t('Диск', 'Disk'), D.t(`свободно ${sysDisk(kt.disk.free)}`, `${sysDisk(kt.disk.free)} free`), '<span class="eo-sys-g"></span>', D.t('Свободно на диске', 'Free disk space')));
      return rows.join('');
    }
    const c = sys.cpu[sys.cpu.length - 1];
    rows.push(sysRow(D.t('Процессор', 'CPU'), c ? D.pct(Math.round(c[1])) : '—', sysSpark(sys.cpu.map(([t, p]) => [t, p / 100]), sysTone(c ? pctHealth(c[1]) : 0)), D.t('Загрузка процессора', 'CPU load')));
    const m = sys.mem[sys.mem.length - 1];
    rows.push(sysRow(D.t('Оперативка', 'Memory'), m ? D.t(`занято ${sysGiB(m[1])} из ${sysGiB(m[2])} ГБ`, `${sysGiB(m[1])} of ${sysGiB(m[2])} GB used`) : '—', sysSpark(sys.mem.map(([t, u, a]) => [t, u / a]), sysTone(m ? (m[1] / m[2] >= 0.9 ? 2 : m[1] / m[2] >= 0.8 ? 1 : 0) : 0)), D.t('Оперативная память', 'Memory')));
    rows.push(`<div class="eo-sys-note">${onMac ? ktOffer(D.t('Температура, видеокарта, диск — в KlodTray', 'Temperature, GPU, disk — in KlodTray')) : D.t('Температуру, видеокарту и диск браузер не видит.', 'The browser can’t see temperature, GPU or disk.')}</div>`);
    return rows.join('');
  }
  Object.defineProperties(D.limits, Object.getOwnPropertyDescriptors({
    get CLAWD_SVG() { return CLAWD_SVG(); }, clawdDraw, clawdNext, clawdStop, sys, get sysT() { return sysT; }, limHead, popOpen, popIdle, sysPoll,
    sysHtml,
  }));
})();
