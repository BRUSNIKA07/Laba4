import { Router } from 'express';
import { requireAuth } from './auth';
import { repo } from './db';
import { asyncHandler } from './http';
import { parseFinished, parsePlaytime } from './validate';

export const statsRouter = Router();
statsRouter.use(requireAuth);

// Игрок начал новую кампанию: POST /api/stats/campaign-started
statsRouter.post(
  '/campaign-started',
  asyncHandler(async (_req, res) => {
    repo.campaignStarted(res.locals.userId);
    res.status(204).end();
  }),
);

// Кампания завершена: POST /api/stats/campaign-finished  { outcome, nights }
// outcome: 'victory_radio' | 'victory_autonomy' | 'defeat'; nights — сколько ночей пережито.
statsRouter.post(
  '/campaign-finished',
  asyncHandler(async (req, res) => {
    const { outcome, nights } = parseFinished(req.body);
    repo.campaignFinished(res.locals.userId, outcome, nights);
    res.status(204).end();
  }),
);

// Конец игровой сессии: POST /api/stats/playtime  { seconds }
statsRouter.post(
  '/playtime',
  asyncHandler(async (req, res) => {
    repo.addPlaytime(res.locals.userId, parsePlaytime(req.body));
    res.status(204).end();
  }),
);