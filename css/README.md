# css/ — стили

Стили бывшего `content.css`, файлами по зонам. `core/css.js` склеивает их в один `<style id="darhanio-css">` в порядке манифеста (`web_accessible_resources`): порядок файлов = порядок каскада, номер в имени — место. Номера шапок CSS (`/* ── 56. …`) — свои, с номерами разделов `content.js` не совпадают; код фичи — в столбце «Код (JS)».

Где что во всём расширении — `docs/README.md`; старое место в `content.js` → новый файл — `docs/KARTA.md`. Шапка каждого файла: что делает, разделы, стили, опоры, кто зовёт, что отдаёт.

<!-- karta-papok: начало (пишет tools/karta-papok.js — руками не править) -->

Файлов: 72. Порядок строк — порядок загрузки.

| Файл | Зона | Разделы | Код (JS) |
|---|---|---|---|
| `00-tokens.css` | tokens | — (токены, заглушка) | — |
| `01-feed.css` | feed | 1. Липкое сообщение пользователя: не закрепляем под шап… | `feat/feed.js`, `feat/feed-2.js`, `feat/feed-3.js` |
| `02-dock.css` | dock | 2. Шапка и поле ввода в правой боковой панели; 3. Поле ввода: текст на всю ширину, кнопки строкой под… | `feat/dock.js`, `feat/dock-2.js`, `feat/dock-3.js`, `feat/dock-4.js`, `feat/dock-5.js`, `feat/dock-6.js` |
| `03-cols.css` | cols | 3б. поле ввода под лентой — рамка по краям колонки сооб… | `kit/cols.js` |
| `04-dock.css` | dock | 4. Высокое поле ввода, когда в панели только меню «Изме… | `feat/dock.js`, `feat/dock-2.js`, `feat/dock-3.js`, `feat/dock-4.js`, `feat/dock-5.js`, `feat/dock-6.js`, `feat/dock-tablet.js` |
| `05-nav.css` | nav | 5. Левое меню: приглушённые цвета и шрифт поменьше | `feat/nav.js`, `feat/nav-2.js` |
| `06-context.css` | context | 6. Кнопка с числом токенов внизу (её создаёт content.js) | `feat/context.js`, `feat/context-2.js` |
| `07-tiles.css` | tiles | 7. Поле ввода в панели: скриншоты по левому краю текста… | `feat/tiles.js` |
| `08-nav.css` | nav | 8. Значки статуса у сессий в левом меню (ноутбук, облак… | `feat/nav.js`, `feat/nav-2.js` |
| `09-limits.css` | limits | 9. Слева вверху «5% week» вместо «Code» | `feat/limits.js`, `feat/limits-days.js`, `feat/limits-pop.js` |
| `10-dock.css` | dock | 11. «Панель активности» открыта, но спрятана (её держит…; 11а. Узкое окно: чат главный, боковая панель не встаёт…; 11б. Узкое окно: панель поверх чата — кнопка, ⌘. или пр…; 12. Правая сторона такая же спокойная, как левое меню; 21. Строка «Opus 5.5 · High · 153 тыс. · Auto» без мног…; 13. Подсказка «⌘⏎ — поставить в очередь» неверна (Cmd+E… | `feat/dock.js`, `feat/dock-2.js`, `feat/dock-3.js`, `feat/dock-4.js`, `feat/dock-5.js`, `feat/dock-6.js`, `feat/dock-tablet.js` |
| `11-header.css` | header | 14. Шапка в правой панели: название всегда у левого края | `feat/header.js`, `feat/header-2.js`, `feat/header-3.js`, `feat/header-4.js` |
| `12-dock.css` | dock | 15. Строка «Opus 5.5 · Высокий · … · Авто» под полем вв… | `feat/dock.js`, `feat/dock-2.js`, `feat/dock-3.js`, `feat/dock-4.js`, `feat/dock-5.js`, `feat/dock-6.js` |
| `13-context.css` | context | 16. Число токенов: цвет по размеру контекста | `feat/context.js`, `feat/context-2.js` |
| `14-annot.css` | annot | 17. Редактор скриншотов: фигуры отдельными кнопками (co… | `feat/annot.js`, `feat/dock.js`, `feat/annot-panel.js` |
| `15-header.css` | header | 18. Шапка в правой панели без своей тёмной подложки | `feat/header.js`, `feat/header-2.js`, `feat/header-3.js`, `feat/header-4.js` |
| `16-dock.css` | dock | 19. Поле ввода — обычного цвета claude.ai | `feat/dock.js`, `feat/dock-2.js`, `feat/dock-3.js`, `feat/dock-4.js`, `feat/dock-5.js`, `feat/dock-6.js` |
| `17-limits.css` | limits | 20. Кольцо недельного лимита — у правого края строки (а… | `feat/limits.js` |
| `18-context.css` | context | 22. Кольцо — заполнение контекста (рисует content.js по… | `feat/context.js`, `feat/context-2.js` |
| `19-header.css` | header | 23. Кнопки шапки — во второй строке правой панели, назв…; 24. Без полосы под названием сессии | `feat/header.js`, `feat/header-2.js`, `feat/header-3.js`, `feat/header-4.js` |
| `20-feed.css` | feed | 25. Лёгкие тёмные фейды сверху и снизу ленты ответов | `feat/feed.js`, `feat/feed-2.js`, `feat/feed-3.js` |
| `21-nav.css` | nav | 26. Левое меню: значки сессий (монитор, облако, ⚠) — вм… | `feat/nav.js`, `feat/nav-2.js` |
| `22-feed.css` | feed | 27. Полосы прокрутки — тонкие и тихие, как в ChatGPT | `feat/feed.js`, `feat/feed-2.js`, `feat/feed-3.js` |
| `23-themes.css` | themes | 28. Один фон на всё окно, области разделены тонкими лин… | `feat/themes.js`, `feat/themes-2.js` |
| `24-tiles.css` | tiles | 29. Плитки картинок в поле ввода — по форме картинки | `feat/tiles.js`, `feat/feed-2.js`, `feat/feed-3.js` |
| `25-menu.css` | menu | — (токены, заглушка) | `kit/menu.js`, `feat/viewer.js`, `kit/menu-context.js`, `kit/menu-inject.js`, `feat/viewer-5.js`, `feat/viewer-8.js`, `kit/menu-keys.js` |
| `26-files.css` | files | — (токены, заглушка) | `feat/files.js` |
| `27-themes.css` | themes | 30. Кнопка «Темы» на месте «Панели активности» (content… | `feat/themes.js`, `feat/themes-2.js`, `feat/theme-menu.js`, `feat/themes-menu.js` |
| `28-header.css` | header | 31. Название сессии в две строки вместо многоточия | `feat/header.js`, `feat/header-2.js`, `feat/header-3.js`, `feat/header-4.js`, `feat/dock.js` |
| `29-dock.css` | dock | 32. Подсказка «Спросить Claude» в пустом поле | `feat/dock.js`, `feat/dock-2.js`, `feat/dock-3.js`, `feat/dock-4.js`, `feat/dock-5.js`, `feat/dock-6.js`, `feat/dock-tablet.js` |
| `30-viewer.css` | viewer | 33. Картинки поля ввода: просмотр = редактор с лентой | `feat/viewer.js`, `feat/viewer-2.js`, `feat/viewer-3.js`, `feat/viewer-4.js`, `feat/viewer-5.js`, `feat/viewer-6.js`, `feat/viewer-7.js`, `feat/viewer-8.js` |
| `31-themes.css` | themes | 34. Темы (content.js, раздел 18) | `feat/themes.js`, `feat/themes-2.js`, `feat/themes-svoy.js`, `feat/themes-cveta.js`, `feat/themes-more.js`, `feat/themes-menu.js` |
| `32-dock.css` | dock | 35. Кнопка «Скрыть / Показать боковую панель» слева вве… | `feat/dock.js`, `feat/dock-2.js`, `feat/dock-3.js`, `feat/dock-4.js`, `feat/dock-5.js`, `feat/dock-6.js` |
| `33-themes.css` | themes | 36. Одно выделение везде — цветом пузыря сообщения; 36б. Блок кода в Светлой теме | `feat/themes.js`, `feat/themes-2.js` |
| `34-dock.css` | dock | 37. «Запуск сессии» — лента и поле во всю ширину | `feat/dock.js`, `feat/dock-2.js`, `feat/dock-3.js`, `feat/dock-4.js`, `feat/dock-5.js`, `feat/dock-6.js` |
| `35-context.css` | context | 38. Светлая тема: число токенов и кольцо | `feat/context.js`, `feat/context-2.js` |
| `36-watchdog.css` | watchdog | 39. Сторож: точка внизу слева — красная, если что-то сл… | `feat/watchdog.js` |
| `37-nav.css` | nav | 40. «Открыть в новой вкладке» в меню «⋯» у чата (conten… | `feat/nav.js`, `feat/nav-2.js`, `feat/nav-newtab.js` |
| `38-toast.css` | toast | 41. Короткая подсказка внизу по центру («Картинка скопи… | `kit/toast.js`, `feat/viewer.js`, `feat/viewer-8.js` |
| `39-html.css` | html | 42. Просмотр HTML рядом с чатом; 42б. Превью HTML в ленте и у плиток, плавающие окна | `feat/html.js`, `feat/html-2.js`, `feat/html-3.js`, `feat/bookmarks.js`, `feat/html-panel.js`, `feat/html-tiles-view.js`, `feat/html-menu.js`, `feat/html-win.js`, `feat/html-monitor.js`, `feat/bookmarks-3.js`, `feat/bookmarks-4.js`, `feat/bookmarks-5.js` |
| `40-header.css` | header | 43. Папка проекта у названия чата | `feat/header.js`, `feat/header-2.js`, `feat/header-3.js`, `feat/header-4.js` |
| `41-themes.css` | themes | 43б. Шрифт и размер текста правой панели | `feat/themes.js`, `feat/themes-2.js`, `feat/themes-cveta.js`, `feat/themes-more.js`, `feat/themes-menu.js` |
| `42-nav.css` | nav | 20б. Меню чата в списке слева | `feat/nav.js`, `feat/nav-2.js`, `feat/nav-newtab.js` |
| `43-files.css` | files | 44. Карточка «Создано N файлов / Посмотреть изменения»… | `feat/files.js` |
| `44-viewer.css` | viewer | 45. Плеер видео из ленты и поля ввода; 45б. Ролик плашкой файла — превью под рядом, плеер на м… | `feat/viewer.js`, `feat/viewer-2.js`, `feat/viewer-3.js`, `feat/viewer-4.js`, `feat/viewer-5.js`, `feat/viewer-6.js`, `feat/viewer-7.js`, `feat/viewer-8.js`, `feat/video.js`, `feat/video-feed.js` |
| `45-nav.css` | nav | 46. ⌘+ / ⌘− под значком левой панели, когда меню свёрну…; 46б. меню свёрнуто (/code) — полоса слева (кнопка панел…; 46в. Снимок 293: кнопка панели с числом недели — на; 46г. слой выше не помогает полосе | `feat/nav.js`, `feat/nav-2.js`, `feat/uizoom.js`, `feat/dock-2.js`, `feat/uizoom-2.js` |
| `46-rec.css` | rec | 47. Запись экрана правее «⌄»: копия «+» — её вид, разме… | `feat/rec.js` |
| `47-modes.css` | modes | 48. «Не засыпать»: переключатель в меню 🎨; включено —… | `feat/modes.js`, `feat/modes-2.js` |
| `48-dock.css` | dock | 50. Кнопка «стоп» без круга — только квадрат цветом сос… | `feat/dock.js`, `feat/dock-2.js`, `feat/dock-3.js`, `feat/dock-4.js`, `feat/dock-5.js`, `feat/dock-6.js` |
| `49-feed.css` | feed | 51. Полные пути в ответах — кликабельные | `feat/feed.js`, `feat/feed-2.js`, `feat/feed-3.js`, `feat/modes.js` |
| `50-nav.css` | nav | 52. Левая панель | `feat/nav.js`, `feat/nav-2.js`, `feat/nav-edit.js` |
| `51-improve.css` | improve | 55. «Улучшать мои тексты»: сообщение ушло как есть, в л… | `feat/improve.js`, `feat/improve-2.js` |
| `52-fullview.css` | fullview | 53. Полный просмотр ответа — полоски 1 и 7 и кнопки пан… | `feat/fullview.js`, `feat/limits-pop.js`, `feat/bookmarks.js` |
| `53-dock.css` | dock | 54. Планшет: одна строка, вложения; content.js, раздел… | `feat/dock.js`, `feat/dock-2.js`, `feat/dock-3.js`, `feat/dock-4.js`, `feat/dock-5.js`, `feat/dock-6.js`, `feat/dock-tablet.js` |
| `54-files.css` | files | 56. PDF в ленте — листы под карточкой; 56б. Картинка плашкой файла — превью под ней | `feat/files.js`, `feat/pdf.js`, `feat/imgf.js` |
| `55-sync.css` | sync | 57. «Связать окна чата», бывш. «Окна вместе»: переключа… | `feat/sync.js` |
| `56-limits.css` | limits | 53. Окошко лимитов по наведению на «N% week» | `feat/limits.js`, `feat/limits-pop.js`, `feat/fullview.js`, `feat/limits-sys.js` |
| `57-themes.css` | themes | 60. Панели Darhanio — приглушённые до наведения | `feat/themes.js`, `feat/themes-2.js` |
| `58-context.css` | context | 6б. Виджет контекста по нажатию на число и кольцо | `feat/context.js`, `feat/context-2.js` |
| `59-bookmarks.css` | bookmarks | 62. Закладки в ленте: значок-ленточка напротив места —… | `feat/bookmarks.js`, `feat/bookmarks-2.js`, `feat/bookmarks-3.js`, `feat/bookmarks-4.js`, `feat/bookmarks-5.js` |
| `60-header.css` | header | 63. Окно-приложение без полосы заголовка: Chrome скрыл… | `feat/header.js`, `feat/header-2.js`, `feat/header-3.js`, `feat/header-4.js` |
| `61-themes.css` | themes | 65. Шрифты. Шрифт claude.ai — | `feat/themes.js`, `feat/themes-2.js`, `feat/themes-svoy.js`, `feat/themes-cveta.js`, `feat/themes-more.js`, `feat/themes-menu.js`, `feat/themes-first.js` |
| `62-bookmarks.css` | bookmarks | 66. «Закладки» в левой панели и менеджер закладок | `feat/bookmarks.js`, `feat/bookmarks-2.js`, `feat/bookmarks-3.js`, `feat/bookmarks-4.js`, `feat/bookmarks-5.js`, `feat/bm-manager.js` |
| `63-chatday.css` | chatday | 67. Карточка «Продолжить» на новой сессии | `feat/chatday.js` |
| `64-ext.css` | ext | — (токены, заглушка) | `feat/ext.js`, `feat/ext-2.js` |
| `65-files.css` | files | 63. Выделение файлов и пакетное сохранение; 69. Больше 20 вложений — отправка частями | `feat/files.js`, `feat/select.js`, `feat/ovf.js`, `feat/select-2.js`, `feat/select-3.js` |
| `66-nav.css` | nav | 70. Левая панель: «Оформление», «Расширения», порядок с… | `feat/nav.js`, `feat/nav-2.js`, `feat/nav-order.js`, `feat/nav-newtab.js`, `feat/nav-own.js`, `feat/nav-notes.js`, `feat/nav-vidzhet.js`, `feat/nav-edit.js` |
| `67-ext.css` | ext | — (токены, заглушка) | `feat/ext.js`, `feat/ext-2.js`, `feat/ext-dock.js`, `feat/ext-wbar.js` |
| `68-dock.css` | dock | 71. Линия правой панели — как у левой. Панель скрыта —… | `feat/dock.js`, `feat/dock-2.js`, `feat/dock-3.js`, `feat/dock-4.js`, `feat/dock-5.js`, `feat/dock-6.js` |
| `69-win.css` | win | — (токены, заглушка) | `kit/win.js` |
| `70-feed.css` | feed | — (токены, заглушка) | `feat/feed.js`, `feat/feed-2.js`, `feat/feed-3.js`, `feat/feed-align.js`, `feat/feed-links.js`, `feat/feed-polya.js` |
| `71-ochered.css` | ochered | — (токены, заглушка) | `feat/ochered.js` |

<!-- karta-papok: конец -->
