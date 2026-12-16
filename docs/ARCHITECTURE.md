# Архітектура Українці FFB

Сторінки в корені залишені для стабільних URL і PWA. `admin.html` — стартова FFBMap Studio. `index.html` — портал UKR FFB; `map.html` — публічна карта; `guide.html` — гайд; `editor.html` — точки і стрілки; `zones-editor.html` — території; `presets-editor.html` — бібліотека та конструктор.

- `data/`: `places.js`, `zones.geojson`, `arrows.geojson`, `presets.json`. `presets.json` містить власні шаблони; 17 стандартних шаблонів формуються з `categories.json` і `symbols.json`. У нових точках індивідуальне поле `appearance` є необов’язковим; старі записи читаються без міграції. `type` — категорія для фільтрації, `appearance` — незалежне оформлення. Шаблон копіюється в точку, не є живим посиланням: редагування пресета не змінює існуючі точки. Власні зображення зберігаються як PNG data URL у JSON (SVG растризується на 128×128).
- `core/`: конфігурація `config.js`, завантажувач `bootstrap.js`, спільні утиліти, побудова маркерів, валідатор, `storage.js` (чернетки), `navigation.js` (меню Studio), `i18n.js` (публічні переклади та встановлення), карта, зони, стрілки, встановлення та `platform.js` — адаптер Telegram.
- `editors/`: логіка Studio, точки, зони, пресети, спільні контроли маркерів.
- `assets/css/`: спільні стилі; `assets/pwa/`: іконки PWA. Ілюстрації порталу — в `assets/design/`; власні графічні маркери редакторів — у даних точок та пресетах.
- `docs/`: документація; `sw.js` та `manifest.webmanifest` — в корені для незмінного scope.

Налаштування `core/config.js`: назва, бренд, версія, поріг масштабу, стартовий вид, стандартний маркер та ключі чернеток. При додаванні публічних файлів змінюйте лише `core/public-files.js`: цей список використовують збірка та service worker. Відбиток кешу створюється автоматично. Номер продукту в `config.js` змінюйте лише для нового релізу. Публічний інтерфейс тримовний; Studio українською. Редактори не мають доступу на запис у GitHub.

`data/categories.json` — категорії з кольором і трьома назвами; `data/symbols.json` — бібліотека SVG path. `block` є основним значенням для текстового маркера корпусу; `appearance.text` синхронізується для сумісності зі старими даними. Невідома категорія переходить до «Інші місця».

`platform.js` перевіряє середовище запуску й завантажує офіційний Telegram SDK лише для Mini App. Адаптер не змінює дані або редактори. `app.js` використовує спільний механізм відображення GPS для браузерного watch і одноразового результату Telegram. У Telegram новий service worker не реєструється, а звичайна вебверсія зберігає PWA. Існуючий service worker може продовжувати діяти в тому самому контексті; HTML, JS та дані використовують мережевий пріоритет, а версійована графіка — кеш.


## Ієрархія територій

Поле `properties.level` у GeoJSON: 1 — місто, 2 — район, 3 — зона; відсутнє поле читається як 2. `FFBConfig.territoryZooms` задає пороги 10, 13, 15, 17. Вкладеність визначається геометрією: щонайменше 95% площі дочірньої території всередині батьківської, не ручними ID. Для окремих точок діє точне входження координат. Редактор має автоматичний показ і фільтр рівнів. Якщо немає батьківської території, об'єкт видимий на ширших масштабах. Видимість обчислює спільний `FFBZones.hierarchy`; редактор зберігає рівень і незмінні координати. Старі чернетки та імпорт GeoJSON підтримуються.

## Поточна оболонка

| Компонент | Відповідальність |
|---|---|
| `core/config.js` | Версія, конфігурація карти, посилання спільнот та версія ілюстрацій |
| `core/runtime.js` | Збереження мови, визначення PWA, одноразова відкладена реєстрація service worker |
| `core/design-data.js` | Чотири розділи, статті, переклади порталу, герої та поради |
| `core/design-app.js` | Компоненти оболонки, маршрути, події, відображення сторінок |
| `core/site.js` | Переклади інформаційних сторінок і шапки карти |
| `assets/css/design.css` | Публічна оболонка Design 03 |
| `assets/css/design-support.css` | Оформлення публічної карти; правові сторінки використовують design.css |
| `core/app.js` | Публічна Leaflet-карта, каталог, пошук, фільтри, GPS |
| `core/public-files.js` | Єдиний явний список публічних файлів |
| `build.mjs`, `sw.js` | Перевірена збірка, відбиток і кеш |

У браузері футер та пропозиція встановити застосунок доступні; у standalone/PWA футер замінюється вкладкою «Більше», пропозиція встановлення прихована. Карта зберігає атрибуцію постачальників даних. Власні ілюстрації кешуються за окремою версією, яка не змінюється при кожному випуску коду; у новому кеші повторно використовуються зображення з ідентичним версійованим URL.

### Порядок зміни

1. Зміни текстів або статей — `design-data.js`, збережіть статичний HTML-резерв, коли змінюються посилання.
2. Зміни Telegram-спільнот — `config.js` (і статичні резервні посилання, якщо є).
3. Зміни карти — через існуючі локальні редактори; файли даних не мігрувати без необхідності.
4. Нові публічні файли — додати до `public-files.js`; не включати внутрішні редактори та чернетки.
5. Зміни графіки — оновити `artworkVersion` та відповідні статичні URL попереднього завантаження й CSS.
6. Перед публікацією — `node tests/smoke.mjs`, `node build.mjs`, браузерна перевірка, перевірка трьох мов та PWA. Studio залишається неопублікованою.

Інформаційні сторінки `about.html`, `privacy.html`, `install.html` використовують спільну оболонку `design-app.js` / `design.css`. Їхні статичні тексти та якорі зберігаються в HTML, переклади оновлюються без перемальовування вмісту. `site.js` надає переклади інформаційних сторінок та адаптер шапки Leaflet-карти.

### Адаптивність публічних компонентів
Картки використовують `container-type: inline-size`, гнучкі Grid-треки та заголовки, масштабовані за шириною контейнера (`cqi`, з базовим розміром для старих браузерів). Довгі тексти мають переноситися, а не обрізатися. У `design-support.css` аналогічні обмеження застосовуються лише до текстового інтерфейсу карти, не до шарів Leaflet.

## v0.22.0 — production release contract

- `node build.mjs` is the release gate: smoke tests, exact browser/editor validators, portal content schema, local references and exact public allowlist. It writes to a staging directory and replaces `dist/` only after successful checks.
- `core/config.js` is the navigation source (routes, order and shared labels); `runtime.js` owns installation state and device detection. Portal and map are adapters of the same PWA state.
- The build fingerprints illustration bytes automatically, rewrites static image URLs and config, and creates a self-contained release worker with SHA-256 resource digests. Old controlled pages retain their cached release until all its clients close. A failed/mismatched install does not replace the active worker. External tiles and third-party pages are never cached by it. First uncontrolled page loads still use normal browser networking.
- `core/content-schema.js` and `tools/validate-data.mjs` are private build/editor code. `content-editor.html` and `editors/content-editor.*` are private. Article cards, tips and interface copy are edited through a separate protected local draft, and exported as the existing `core/design-data.js` format. Map backups stay four-file compatible. The build generates the static section/guide fallback from validated content.
- GitHub Actions verifies the same build. No new hosted API, database or credentials; Studio remains unpublished.
