# BeautyBook - Frontend
Клиентская часть веб-приложения BeautyBook для управления личной коллекцией косметических средств и контроля сроков годности.
## Технологии
- React
- JavaScript
- Vite
- CSS
- ESLint
## Требования
- Node.js
- npm
## Установка
Перейдите в директорию frontend:
```bash
cd frontend
```
Установите зависимости:
```bash
npm install
```
## Настройка окружения
Создайте файл .env на основе .env.example и укажите адрес backend API:
```env
VITE_API_URL=http://localhost:3000
```
## Запуск в режиме разработки
```bash
npm run dev
```
После запуска приложение будет доступно по адресу, указанному в терминале (по умолчанию http://localhost:5173).
## Сборка проекта
```bash
npm run build
```
## Проверка кода
```bash
npm run lint
```
## Предварительный запуск production-сборки
```bash
npm run preview
```
## Структура проекта
```text
frontend/
├── public/
├── src/
│   ├── api/
│   ├── assets/
│   ├── components/
│   ├── pages/
│   ├── styles/
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── .env.example
├── index.html
├── package.json
├── vite.config.js
└── README.md
```