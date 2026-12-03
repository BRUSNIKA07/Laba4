import type Database from 'better-sqlite3';
import type { Outcome, SaveInput } from './validate';

export type UserRow = { id: number; nickname: string; password_hash: string };

export type Profile = {
  id: number;
  nickname: string;
  createdAt: string;
  stats: {
    campaignsStarted: number;
    winsRadio: number;
    winsAutonomy: number;
    defeats: number;
    nightsSurvived: number;
    bestNight: number;
    playtimeSeconds: number;
  };
};

type SaveMeta = {
  slot: number;
  title: string;
  playersCount: number;
  dayNumber: number;
  phase: string;
  playtimeSeconds: number;
  updatedAt: string;
};

export type SaveFull = SaveMeta & { stateVersion: number; state: unknown };

export function isUniqueViolation(err: unknown): boolean {
  return err instanceof Error && /UNIQUE constraint failed/.test(err.message);
}

const now = (): string => new Date().toISOString();

const SAVE_META_COLUMNS = `slot, title,
  players_count    AS playersCount,
  day_number       AS dayNumber,
  phase,
  playtime_seconds AS playtimeSeconds,
  updated_at       AS updatedAt`;

// Все запросы к базе в одном месте. better-sqlite3 синхронный: await не нужен. 
export function createRepo(db: Database.Database) {
  const q = {
    insertUser: db.prepare('INSERT INTO users (nickname, password_hash) VALUES (?, ?)'),
    findUser: db.prepare('SELECT id, nickname, password_hash FROM users WHERE nickname = ?'),
    touchLogin: db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?'),
    profile: db.prepare(
      `SELECT u.id, u.nickname, u.created_at AS createdAt,
              s.campaigns_started AS campaignsStarted, s.wins_radio AS winsRadio,
              s.wins_autonomy AS winsAutonomy, s.defeats AS defeats,
              s.nights_survived AS nightsSurvived, s.best_night AS bestNight,
              s.playtime_seconds AS playtimeSeconds
         FROM users u JOIN user_stats s ON s.user_id = u.id
        WHERE u.id = ?`,
    ),
    listSaves: db.prepare(`SELECT ${SAVE_META_COLUMNS} FROM saves WHERE user_id = ? ORDER BY slot`),
    getSave: db.prepare(
      `SELECT ${SAVE_META_COLUMNS}, state_version AS stateVersion, state
         FROM saves WHERE user_id = ? AND slot = ?`,
    ),
    upsertSave: db.prepare(
      `INSERT INTO saves (user_id, slot, title, players_count, day_number, phase,
                          playtime_seconds, state_version, state, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (user_id, slot) DO UPDATE SET
           title            = excluded.title,
           players_count    = excluded.players_count,
           day_number       = excluded.day_number,
           phase            = excluded.phase,
           playtime_seconds = excluded.playtime_seconds,
           state_version    = excluded.state_version,
           state            = excluded.state,
           updated_at       = excluded.updated_at`,
    ),
    deleteSave: db.prepare('DELETE FROM saves WHERE user_id = ? AND slot = ?'),
    campaignStarted: db.prepare(
      'UPDATE user_stats SET campaigns_started = campaigns_started + 1, updated_at = ? WHERE user_id = ?',
    ),
    campaignFinished: db.prepare(
      `UPDATE user_stats SET
           wins_radio      = wins_radio + ?,
           wins_autonomy   = wins_autonomy + ?,
           defeats         = defeats + ?,
           nights_survived = nights_survived + ?,
           best_night      = max(best_night, ?),
           updated_at      = ?
        WHERE user_id = ?`,
    ),
    addPlaytime: db.prepare(
      'UPDATE user_stats SET playtime_seconds = playtime_seconds + ?, updated_at = ? WHERE user_id = ?',
    ),
    ping: db.prepare('SELECT 1 AS ok'),
  };

  return {
    ping(): boolean {
      return q.ping.get() !== undefined;
    },

// Бросает ошибку, если ник занят — проверяйте isUniqueViolation(err). 
    createUser(nickname: string, passwordHash: string): { id: number; nickname: string } {
      const result = q.insertUser.run(nickname, passwordHash);
      return { id: Number(result.lastInsertRowid), nickname };
    },

    findUser(nickname: string): UserRow | undefined {
      return q.findUser.get(nickname) as UserRow | undefined;
    },

    touchLogin(userId: number): void {
      q.touchLogin.run(now(), userId);
    },

    getProfile(userId: number): Profile | undefined {
      const r = q.profile.get(userId) as
        | (Omit<Profile, 'stats'> & Profile['stats'])
        | undefined;
      if (!r) return undefined;
      return {
        id: r.id,
        nickname: r.nickname,
        createdAt: r.createdAt,
        stats: {
          campaignsStarted: r.campaignsStarted,
          winsRadio: r.winsRadio,
          winsAutonomy: r.winsAutonomy,
          defeats: r.defeats,
          nightsSurvived: r.nightsSurvived,
          bestNight: r.bestNight,
          playtimeSeconds: r.playtimeSeconds,
        },
      };
    },

    listSaves(userId: number): SaveMeta[] {
      return q.listSaves.all(userId) as SaveMeta[];
    },

    getSave(userId: number, slot: number): SaveFull | undefined {
      const r = q.getSave.get(userId, slot) as (SaveMeta & { stateVersion: number; state: string }) | undefined;
      return r ? { ...r, state: JSON.parse(r.state) } : undefined;
    },

// Создаёт сохранение или перезаписывает слот. 
    saveToSlot(userId: number, slot: number, s: SaveInput): { slot: number; updatedAt: string } {
      const updatedAt = now();
      q.upsertSave.run(
        userId, slot, s.title, s.playersCount, s.dayNumber, s.phase,
        s.playtimeSeconds, s.stateVersion, JSON.stringify(s.state), updatedAt,
      );
      return { slot, updatedAt };
    },

    deleteSave(userId: number, slot: number): boolean {
      return q.deleteSave.run(userId, slot).changes > 0;
    },

    campaignStarted(userId: number): void {
      q.campaignStarted.run(now(), userId);
    },

    campaignFinished(userId: number, outcome: Outcome, nights: number): void {
      q.campaignFinished.run(
        outcome === 'victory_radio' ? 1 : 0,
        outcome === 'victory_autonomy' ? 1 : 0,
        outcome === 'defeat' ? 1 : 0,
        nights, nights, now(), userId,
      );
    },

    addPlaytime(userId: number, seconds: number): void {
      q.addPlaytime.run(seconds, now(), userId);
    },
  };
}

export type Repo = ReturnType<typeof createRepo>;