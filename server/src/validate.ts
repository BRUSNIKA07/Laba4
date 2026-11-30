import { HttpError } from './http';

// Эти правила должны совпадать с ограничениями в db/schema.sql.
export const MAX_SLOT = 5; // saves_slot_range
const NICKNAME_RE = /^[A-Za-z0-9_-]{3,24}$/; // users_nickname_format
const PASSWORD_MIN_CHARS = 8;
const PASSWORD_MAX_BYTES = 72; // bcrypt учитывает только первые 72 байта пароля

export type Phase = 'day' | 'night';
export type Outcome = 'victory_radio' | 'victory_autonomy' | 'defeat';

export interface SaveInput {
  title: string;
  playersCount: 1 | 2 | 4;
  dayNumber: number;
  phase: Phase;
  playtimeSeconds: number;
  stateVersion: number;
  state: Record<string, unknown>;
}

function asObject(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function int(value: unknown, name: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new HttpError(400, `${name}: целое число от ${min} до ${max}`);
  }
  return value;
}

// Вход: проверяем только тип. Правила ника и пароля при входе не раскрываем. 
export function parseLogin(raw: unknown): { nickname: string; password: string } {
  const { nickname, password } = asObject(raw);
  if (typeof nickname !== 'string' || typeof password !== 'string') {
    throw new HttpError(400, 'Нужны поля nickname и password (строки)');
  }
  return { nickname, password };
}

export function parseRegistration(raw: unknown): { nickname: string; password: string } {
  const { nickname, password } = parseLogin(raw);
  if (!NICKNAME_RE.test(nickname)) {
    throw new HttpError(400, 'Ник: 3–24 символа — латиница, цифры, _ и -');
  }
  if (password.length < PASSWORD_MIN_CHARS) {
    throw new HttpError(400, `Пароль: минимум ${PASSWORD_MIN_CHARS} символов`);
  }
  if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) {
    throw new HttpError(400, `Пароль слишком длинный (максимум ${PASSWORD_MAX_BYTES} байта)`);
  }
  return { nickname, password };
}

export function parseSlot(raw: unknown): number {
  const slot = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isInteger(slot) || slot < 1 || slot > MAX_SLOT) {
    throw new HttpError(400, `Слот: целое число от 1 до ${MAX_SLOT}`);
  }
  return slot;
}

export function parseSaveBody(raw: unknown): SaveInput {
  const body = asObject(raw);
  const { playersCount, phase, state } = body;
  const rawTitle = body.title;

  if (playersCount !== 1 && playersCount !== 2 && playersCount !== 4) {
    throw new HttpError(400, 'playersCount: 1, 2 или 4');
  }
  if (phase !== 'day' && phase !== 'night') {
    throw new HttpError(400, "phase: 'day' или 'night'");
  }
  if (typeof state !== 'object' || state === null || Array.isArray(state)) {
    throw new HttpError(400, 'state: JSON-объект с состоянием игры');
  }

  const title =
    typeof rawTitle === 'string' && rawTitle.trim() !== '' ? rawTitle.trim().slice(0, 60) : 'Кампания';

  return {
    title,
    playersCount,
    dayNumber: int(body.dayNumber, 'dayNumber', 1, 1_000_000),
    phase,
    playtimeSeconds: int(body.playtimeSeconds ?? 0, 'playtimeSeconds', 0, 1_000_000_000),
    stateVersion: int(body.stateVersion ?? 1, 'stateVersion', 1, 32_767),
    state: state as Record<string, unknown>,
  };
}

export function parseFinished(raw: unknown): { outcome: Outcome; nights: number } {
  const body = asObject(raw);
  const { outcome } = body;
  if (outcome !== 'victory_radio' && outcome !== 'victory_autonomy' && outcome !== 'defeat') {
    throw new HttpError(400, "outcome: 'victory_radio', 'victory_autonomy' или 'defeat'");
  }
  return { outcome, nights: int(body.nights, 'nights', 0, 1_000_000) };
}

export function parsePlaytime(raw: unknown): number {
  return int(asObject(raw).seconds, 'seconds', 0, 86_400);
}