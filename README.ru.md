# Umbot Flow

[English](README.md) | **Русский**

Визуальный редактор для создания чат-ботов на базе фреймворка [umbot](https://github.com/max36895/umbot). Бот
собирается из блоков на холсте: команды, шаги, условия, действия и ответы соединяются рёбрами, а редактор генерирует
JSON-конфигурацию, из которой CLI разворачивает готовый TypeScript-проект бота.

> **[Попробовать интерактивное демо](https://flow.maxim-m.ru/app?demo=quiz)**
> Запустите викторину в предпросмотре чата, измените сценарий и экспортируйте его в JSON для генерации редактируемого TypeScript-бота. Для предпросмотра не нужны регистрация и API-ключи.

[Редактор](https://flow.maxim-m.ru/app) · [Сайт](https://flow.maxim-m.ru/) ·
[Документация](https://flow.maxim-m.ru/docs/) ·
[Фреймворк umbot](https://github.com/max36895/umbot) ·
[Примеры](https://github.com/max36895/umbot/tree/master/examples)

[![Лицензия: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

![Редактор Umbot Flow: палитра блоков слева, холст сценария в центре и тулбар сверху](public/docs/img/quick-start-overview.png)

Umbot Flow бесплатен и распространяется под лицензией MIT: без регистрации, лимитов сообщений и привязки к вендору.
Редактор — статическое веб-приложение, которое работает в браузере, а сгенерированный бот запускается на вашем сервере
или VPS.

## Возможности

- **Визуальный холст** на React Flow: drag-and-drop блоков, соединения, миникарта, снап к сетке, мультивыделение и
  групповое удаление (Shift+клик + Delete).
- **7 типов блоков**: Command (реакция на слова-триггеры), Step (ожидание ответа пользователя с сохранением в
  переменную), Condition (ветвление по переменной), Action (установка переменных, случайные числа, HTTP-запросы),
  Response (показ текста), Start/End, а также служебные Welcome / Help / Fallback.
- **Семь платформ из одного сценария**: Telegram, Яндекс Алиса, VK, Маруся, MAX, Viber и SmartApp (Сбер).
- **Панель свойств** (закрепляемая или плавающая) с подсказками, пресетами переменных, редакторами кнопок и карточек (
  single/list/gallery).
- **Превью чата** — симуляция бота, сгенерированного CLI: один ввод — одно сообщение бота, ожидание на шагах, кнопки как
  ввод, условия, переменные, имитация HTTP-запросов, панель отладки переменных.
- **Валидация** на двух уровнях: JSON Schema (AJV) + графовые проверки (дубли имён, висячие рёбра, незаполненные
  условия, осиротевшие блоки). Ошибки подсвечиваются на блоках, в панели свойств и в статус-баре.
- **Экспорт**: JSON-файл с именем проекта (копирование/скачивание и готовая CLI-команда) и PNG-снимок холста.
- **Undo/Redo** (Ctrl+Z / Ctrl+Shift+Z) со схлопыванием быстрого ввода текста в один шаг истории.
- **Автосохранение** в localStorage + список недавних проектов.
- **Горячие клавиши**: Ctrl+K — палитра команд, Ctrl+N — новый проект, Ctrl+C/X/V — копирование блоков, Ctrl+D —
  дублирование, Ctrl+E — экспорт.
- **Локализация**: русский и английский, переключение без перезагрузки интерфейса.

## Быстрый старт

### Сгенерировать бота из flow.json

1. Откройте [редактор](https://flow.maxim-m.ru/app) (или запустите локально, см. ниже), соберите схему и нажмите
   «Проверить и экспортировать». Скачайте JSON-файл и скопируйте CLI-команду из диалога: имя файла в ней совпадает со
   скачанным.
2. Выполните команду в папке со скачанным файлом. Например, для файла `flow.json`:

```bash
npx umbot create from-flow flow.json --output ./my-bot
cd my-bot
npm install
npm run build
npm start
```

CLI umbot требует Node.js 20.20.2 или новее; сгенерированному проекту нужен Node.js 24 или новее (`engines` в
`package.json`). Токены платформ укажите в `./my-bot/.env` и следуйте `README.md`, сгенерированному внутри проекта.

CLI создаёт читаемый TypeScript-проект:

```
my-bot/
├── src/
│   ├── index.ts       # настройка бота, команды, шаги, условия и ответы
│   └── utils.ts       # сгенерированные хелперы: setText, isEqual, fetchWithTimeout, env, ...
├── package.json       # зависимость umbot, Node.js >= 24, скрипты build и start
├── tsconfig.json      # строгий TypeScript, модули Node16, вывод в ./dist
├── scripts/bundle.js  # сборка одним файлом через esbuild для быстрого старта
├── .env               # токены платформ и секреты (исключён из git)
└── README.md          # инструкции по подключению платформ и запуску
```

Короткий фрагмент сгенерированного `src/index.ts` (демо-сценарий с приветствием, шагом и условием):

```ts
import { Bot, BotController, FALLBACK_COMMAND, WELCOME_INTENT_NAME, WELCOME_INTENT_SLOTS } from 'umbot';
import { setText } from './utils';
import { TelegramAdapter } from 'umbot/plugins';
import { FileAdapter } from 'umbot/plugins';

const bot = new Bot();
bot.setAppMode('strict_prod');

bot.setAppConfig({
    env: './.env',
    isLocalStorage: true,
});

bot.use(new TelegramAdapter());

bot.use(new FileAdapter());

bot.setPlatformParams({
    welcome_text: 'Привет! Я демо-бот. Как тебя зовут?',
    help_text: 'Извините, я вас не понял.',
    empty_text: 'Извините, я вас не понял.',
    intents: [],
});
```

Полные примеры сгенерированных проектов — в репозитории umbot:
[examples](https://github.com/max36895/umbot/tree/master/examples).

### Запустить редактор локально

```bash
npm install
npm run dev        # dev-сервер на http://localhost:3001
```

Страницы: `/` — лендинг, `/app` — React-редактор (`http://localhost:3001/app`), `/compare/` — посадочная со сравнением.

## Сборка и проверки

```bash
npm run build      # tsc + vite build (в dist/)
npm run test       # vitest: юнит- и компонентные тесты (утилиты, сторы, компоненты)
npm run lint       # eslint (flat config)
npm run prettier   # форматирование
```

## На телефоне

На экранах уже 768 px панель блоков изначально закрыта, независимо от сохранённых настроек десктопа.
Откройте её кнопкой «Блоки» и нажмите на тип блока, чтобы добавить его на холст. Панель закроется после добавления.
Свойства выбранного блока открываются поверх холста; закройте окно, чтобы продолжить работу со схемой.
Для больших схем удобнее компьютер: на нём доступны перетаскивание блоков и горячие клавиши.

## Технологии

| Слой      | Технология                              |
| --------- | --------------------------------------- |
| UI        | React 18 + TypeScript (strict)          |
| Холст     | React Flow 12 (@xyflow/react)           |
| Состояние | Zustand                                 |
| Стили     | Tailwind CSS                            |
| Сборка    | Vite (vendor-чанки: react, xyflow, ajv) |
| Валидация | AJV + JSON Schema                       |
| Тесты     | Vitest + Testing Library (jsdom)        |
| Линтер    | ESLint 9 (flat config) + Prettier       |

## Структура проекта

```
src/
├── i18n/                  # Переводы (ru.ts, en.ts) + реактивные хуки
├── types/                 # Типы узлов, рёбер, операторов
├── schemas/               # JSON Schema для flow.json
├── store/
│   ├── flowStore.ts       # Граф (узлы/рёбра/метаданные), undo/redo, автосохранение
│   └── uiStore.ts         # Выделение, модалки, локаль, настройки панелей
├── components/
│   ├── Canvas/            # Холст, контекстное меню, рендереры узлов и рёбер
│   ├── Sidebar/           # Палитра блоков (drag-and-drop + клик)
│   ├── Properties/        # Панель свойств и редакторы полей
│   ├── Preview/           # Симулятор чата
│   ├── Toolbar/           # Тулбар, экспорт, недавние проекты
│   ├── StatusBar/         # Статус-бар с ошибками валидации
│   ├── Palette/           # Палитра команд (Ctrl+K)
│   ├── Settings/          # Настройки бота (тексты, БД, токены)
│   ├── Help/              # Справка
│   └── ui/                # Общие компоненты (модалки, иконки, пикеры)
├── utils/
│   ├── validator.ts       # Schema + графовая валидация + правила CLI
│   ├── previewEngine.ts   # Симуляция бота для превью (семантика CLI umbot)
│   ├── templateGenerator.ts # Устаревший генератор TS-кода (приложением не используется)
│   ├── safeMath.ts        # Безопасный парсер арифметики (замена eval)
│   └── identifiers.ts     # Проверка имён идентификаторов
└── __tests__/             # Модульные и компонентные тесты
```

## Формат flow.json

Документ описывает бота декларативно:

```json
{
    "schemaVersion": "1.0",
    "name": "my-bot",
    "version": "1.0.0",
    "platforms": ["telegram"],
    "nodes": [
        {
            "type": "command",
            "id": "greet",
            "name": "greet",
            "slots": ["привет"],
            "response": { "text": "Привет!" }
        },
        { "type": "end", "id": "end_1" }
    ],
    "edges": [{ "from": "greet", "to": "end_1", "type": "next" }],
    "welcome": { "text": "Здравствуйте!" },
    "fallback": { "text": "Не понял запрос." }
}
```

Типы рёбер: `next`, `branch_true`, `branch_false`, `slot_match`. Полная схема — в `src/schemas/flow.schema.json`;
подробнее — в [документации формата JSON](https://flow.maxim-m.ru/docs/json-format/).

## Ссылки

- Сайт: [Русский](https://flow.maxim-m.ru/) · [English](https://flow.maxim-m.ru/en/)
- Документация: [Русский](https://flow.maxim-m.ru/docs/) · [English](https://flow.maxim-m.ru/docs/en/)
- Редактор: [flow.maxim-m.ru/app](https://flow.maxim-m.ru/app)
- Фреймворк umbot: [github.com/max36895/umbot](https://github.com/max36895/umbot) ·
  [npm](https://www.npmjs.com/package/umbot)
- История изменений: [CHANGELOG.md](CHANGELOG.md)

## Лицензия

[MIT](LICENSE) © Maxim-M
