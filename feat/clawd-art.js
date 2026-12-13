// feat/clawd-art.js — рисунок Clawd: кадры анимаций, размер и роли кадров (только данные, без логики).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: —.
// Зовут: feat/limits-sys.js ×2.
// Отдаёт D.clawd: art, work.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - рисунок — в одном месте: заменить Clawd своим персонажем — заменить этот файл (art — кадры, work — роли кадров
//     для знаков работы); остальной код размеров и номеров кадров не знает, берёт их отсюда через feat/limits-sys.js
//     (шапка окошка лимитов) и D.limits.clawdWork (feat/clawd-work.js).
//   - кадры — из приложения Claude; идут и в пакет магазина. Пустой art (sprites: []) —
//     Clawd нигде не ставится: шапка окошка лимитов без него, знаки работы остаются родными (в окошке контекста его нет с).
// Камни:
//   - блок между clawd-moves:begin и clawd-moves:end пишет генератор — руками не
//     править; раньше блок лежал в feat/limits-sys.js.
// Проверка: и сборка разработчика, и пакет магазина — Clawd в окошке лимитов и на месте знаков работы в ленте, в окошке
//   контекста его нет (П-низ-06, docs/povedenie/nizhnyaya.md), без ошибок в консоли.
(() => {
  const D = globalThis.Darhanio;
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
  // Clawd за работой — на месте знаков работы в ленте (feat/clawd-work.js): роли кадров того же рисунка. Заменить
  // рисунок — CLAWD_ART выше и этот список: размеров и номеров кадров в коде больше нигде нет. mid — ряд середины
  // тела (им рисунок встаёт на середину строки текста). Взмах — кадр look, где вместо опущенной руки (arm) поднятая:
  // прямо (up) и наклонённая наружу (side), по beat кадров, swings раз, потом hold кадров look; рука своя.
  const CLAWD_WORK = {
    sprite: 0, mid: 15, in: '0-16', back: '4-16', type: '17-19', out: '35-42', still: 18, look: 42,
    wave: { arm: 'M23 11h4v4h-4z', up: 'M23 11h2v3h-2zM25 6h2v7h-2z', side: 'M23 11h2v3h-2zM25 9h2v4h-2zM27 6h2v4h-2z', beat: 3, swings: 4, hold: 3 },
  };
  D.clawd = { art: CLAWD_ART, work: CLAWD_WORK };
})();
