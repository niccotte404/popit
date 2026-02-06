# PopIt

Аркадная мини-игра

## Стек

- **Backend**: Java 17, Netty, SQLite
- **Frontend**: ES6 Modules, Canvas API, Web Audio

## Быстрый старт

### Docker (рекомендуется)

```bash
docker-compose up --build
```

Открыть http://localhost:8080

### Maven

```bash
cd popit
mvn clean package -DskipTests
java -jar target/popit-server-1.0.0.jar ../popit-frontend
```


| Метод | Эндпоинт | Описание |
|-------|----------|----------|
| GET | /health | Health check |
| GET | /config | Конфиг игры |
| POST | /session | Создать сессию |
| POST | /events | Телеметрия |
| POST | /score | Отправить счёт |
| GET | /leaderboard | Топ игроков |

## Фичи

- Комбо-система (до ×3)
- Логарифмическая сложность
- Редкие скины (1% шанс, до ×10 очков)
- Серверный античит
- Синтезированные звуки