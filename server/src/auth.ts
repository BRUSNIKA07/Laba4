import bcrypt from 'bcryptjs';
import { Router, type NextFunction, type Request, type Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from './config';
import { repo } from './db';
import { isUniqueViolation } from './repo';
import { asyncHandler, HttpError } from './http';
import { parseLogin, parseRegistration } from './validate';

const BCRYPT_ROUNDS = 12;

// Если ника нет, всё равно сравниваем пароль с «пустым» хэшем:
// по времени ответа нельзя угадать, существует ли такой ник.
const DUMMY_HASH = bcrypt.hashSync('no-such-user-password', BCRYPT_ROUNDS);

function signToken(userId: number, nickname: string): string {
  return jwt.sign({ nickname }, config.jwtSecret, {
    subject: String(userId),
    expiresIn: '7d',
    algorithm: 'HS256',
  });
}

//
//Пропускает дальше только запросы с действительным токеном
//(заголовок «Authorization: Bearer <токен>»). Id игрока кладёт в res.locals.userId.
 
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  let userId = NaN;
  try {
    if (scheme === 'Bearer' && token) {
      const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
      if (typeof payload !== 'string' && payload.sub) userId = Number(payload.sub);
    }
  } catch {
    // токен просрочен или подделан — ниже ответим 401
  }
  if (!Number.isInteger(userId)) {
    next(new HttpError(401, 'Нужно войти в аккаунт'));
    return;
  }
  res.locals.userId = userId;
  next();
}

export const authRouter = Router();

// Регистрация: POST /api/auth/register  { nickname, password }
authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { nickname, password } = parseRegistration(req.body);
    const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    try {
      const user = repo.createUser(nickname, hash);
      res.status(201).json({ token: signToken(user.id, user.nickname), user });
    } catch (err) {
      if (isUniqueViolation(err)) throw new HttpError(409, 'Этот ник уже занят');
      throw err;
    }
  }),
);

// Вход: POST /api/auth/login  { nickname, password }
authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { nickname, password } = parseLogin(req.body);
    const user = repo.findUser(nickname);
    const passwordOk = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !passwordOk) throw new HttpError(401, 'Неверный ник или пароль');

    repo.touchLogin(user.id);
    res.json({ token: signToken(user.id, user.nickname), user: { id: user.id, nickname: user.nickname } });
  }),
);

// Профиль со статистикой: GET /api/auth/me
authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (_req, res) => {
    const profile = repo.getProfile(res.locals.userId);
    if (!profile) throw new HttpError(404, 'Аккаунт не найден');
    res.json(profile);
  }),
);