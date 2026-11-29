-- Last Outpost: схема SQLite. Сервер применяет этот файл сам при каждом запуске
-- (везде IF NOT EXISTS), так что вручную ничего запускать не нужно.
-- Время хранится текстом в формате ISO 8601 (UTC), JSON — текстом.

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    -- Ник уникален без учёта регистра («Ivan» и «ivan» — один ник).
    -- 3–24 символа: латиница, цифры, «_» и «-» (ник вводится в консоли, пробелов нет).
    nickname TEXT NOT NULL COLLATE NOCASE UNIQUE
                CHECK (length(nickname) BETWEEN 3 AND 24
                        AND nickname NOT GLOB '*[^A-Za-z0-9_-]*'),
    -- Только хэш пароля (bcrypt). Сам пароль не хранится нигде.
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    last_login_at TEXT
);

-- Статистика игрока: одна строка на аккаунт.
CREATE TABLE IF NOT EXISTS user_stats (
    user_id INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    campaigns_started INTEGER NOT NULL DEFAULT 0 CHECK (campaigns_started >= 0),  -- начато кампаний
    wins_radio INTEGER NOT NULL DEFAULT 0 CHECK (wins_radio >= 0),         -- победы: «Связь и помощь»
    wins_autonomy INTEGER NOT NULL DEFAULT 0 CHECK (wins_autonomy >= 0),      -- победы: «Автономность»
    defeats INTEGER NOT NULL DEFAULT 0 CHECK (defeats >= 0),            -- поражения
    nights_survived INTEGER NOT NULL DEFAULT 0 CHECK (nights_survived >= 0),    -- пережито ночей
    best_night INTEGER NOT NULL DEFAULT 0 CHECK (best_night >= 0),         -- рекорд
    playtime_seconds INTEGER NOT NULL DEFAULT 0 CHECK (playtime_seconds >= 0),   -- время в игре
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Строка статистики создаётся автоматически вместе с аккаунтом.
CREATE TRIGGER IF NOT EXISTS users_create_stats AFTER INSERT ON users
BEGIN
    INSERT INTO user_stats (user_id) VALUES (NEW.id);
END;

-- Сохранения кампании (слоты). Принадлежат аккаунту, который их создал.
-- Игроки, роли, ресурсы, постройки, противники — всё лежит внутри state (JSON).
CREATE TABLE IF NOT EXISTS saves (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    slot INTEGER NOT NULL CHECK (slot BETWEEN 1 AND 5),          -- число слотов можно изменить
    title TEXT NOT NULL DEFAULT 'Кампания',
    players_count INTEGER NOT NULL CHECK (players_count IN (1, 2, 4)),    -- режим игры
    day_number INTEGER NOT NULL DEFAULT 1 CHECK (day_number >= 1),
    phase TEXT NOT NULL DEFAULT 'day' CHECK (phase IN ('day', 'night')),
    playtime_seconds INTEGER NOT NULL DEFAULT 0 CHECK (playtime_seconds >= 0),
    state_version INTEGER NOT NULL DEFAULT 1,                             -- версия формата state
    state TEXT NOT NULL CHECK (json_valid(state) AND json_type(state) = 'object'),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (user_id, slot)
);