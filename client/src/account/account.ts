import { computed, reactive } from 'vue';

export interface Stats {
  campaignsStarted: number;
  winsRadio: number;
  winsAutonomy: number;
  defeats: number;
  nightsSurvived: number;
  bestNight: number;
  playtimeSeconds: number;
}

export interface Profile {
  id: number;
  nickname: string;
  createdAt: string;
  stats: Stats;
}

export interface LeaderRow {
  nickname: string;
  wins: number;
  defeats: number;
  bestNight: number;
  nightsSurvived: number;
  playtimeSeconds: number;
}

export type LeaderSort = 'bestNight' | 'wins' | 'nights';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// ---------- Токен: хранится в браузере, чтобы после перезагрузки не входить заново ----------
const TOKEN_KEY = 'last-outpost-token';

function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // приватный режим браузера: токен просто не запомнится
  }
}

const state = reactive<{ token: string | null; profile: Profile | null }>({
  token: readToken(),
  profile: null,
});

function clearSession(): void {
  state.token = null;
  state.profile = null;
  writeToken(null);
}

// ---------- Запросы к серверу ----------
/** Запрос к API. Пригодится и для сохранений: api('/saves', { auth: true }). */
export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.auth && state.token) headers.Authorization = `Bearer ${state.token}`;

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Сервер недоступен. Запущен ли он (npm run dev в папке server)?');
  }

  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // пришёл не JSON (например, страница Vite, если нет прокси)
  }

  if (!res.ok) {
    if (res.status === 401 && options.auth) clearSession(); // токен просрочен или неверен
    const serverMessage =
      typeof data === 'object' && data !== null && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : null;
    throw new ApiError(
      res.status,
      serverMessage ?? `Нет ответа от API (код ${res.status}). Проверьте прокси /api в vite.config.ts.`,
    );
  }
  if (text && data === null) {
    throw new ApiError(res.status, 'API вернул не JSON. Проверьте прокси /api в vite.config.ts.');
  }
  return data as T;
}

async function refreshProfile(): Promise<void> {
  if (!state.token) {
    state.profile = null;
    return;
  }
  state.profile = await api<Profile>('/auth/me', { auth: true });
}

async function authenticate(path: '/auth/login' | '/auth/register', nickname: string, password: string): Promise<void> {
  const { token } = await api<{ token: string }>(path, { method: 'POST', body: { nickname, password } });
  state.token = token;
  writeToken(token);
  await refreshProfile();
}

// ---------- Что используют компоненты ----------
export function useAccount() {
  return {
    profile: computed(() => state.profile),
    isLoggedIn: computed(() => state.token !== null && state.profile !== null),
    token: computed(() => state.token),

    /** Вызывается один раз при старте: если токен сохранён, подтягивает профиль. */
    async init(): Promise<void> {
      if (!state.token || state.profile) return;
      try {
        await refreshProfile();
      } catch {
        // сервер недоступен — остаёмся «не вошедшими», попробуем при следующем открытии окна
      }
    },
    login: (nickname: string, password: string) => authenticate('/auth/login', nickname, password),
    register: (nickname: string, password: string) => authenticate('/auth/register', nickname, password),
    logout: clearSession,
    refreshProfile,
    fetchLeaderboard: (sort: LeaderSort) => api<LeaderRow[]>(`/leaderboard?sort=${sort}`),
  };
}

export function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h} ч ${String(m).padStart(2, '0')} мин` : `${m} мин`;
}