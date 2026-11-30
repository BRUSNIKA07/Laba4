import { Router } from 'express';
import { requireAuth } from './auth';
import { repo } from './db';
import { asyncHandler, HttpError } from './http';
import { parseSaveBody, parseSlot } from './validate';

export const savesRouter = Router();
savesRouter.use(requireAuth); // все маршруты ниже — только для вошедших игроков

// Список слотов (без тяжёлого поля state): GET /api/saves
savesRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json(repo.listSaves(res.locals.userId));
  }),
);

// Загрузить слот: GET /api/saves/:slot
savesRouter.get(
  '/:slot',
  asyncHandler(async (req, res) => {
    const save = repo.getSave(res.locals.userId, parseSlot(req.params.slot));
    if (!save) throw new HttpError(404, 'В этом слоте нет сохранения');
    res.json(save);
  }),
);

// Сохранить в слот (создаёт или перезаписывает): PUT /api/saves/:slot
savesRouter.put(
  '/:slot',
  asyncHandler(async (req, res) => {
    const slot = parseSlot(req.params.slot);
    res.json(repo.saveToSlot(res.locals.userId, slot, parseSaveBody(req.body)));
  }),
);

// Удалить слот: DELETE /api/saves/:slot
savesRouter.delete(
  '/:slot',
  asyncHandler(async (req, res) => {
    if (!repo.deleteSave(res.locals.userId, parseSlot(req.params.slot))) {
      throw new HttpError(404, 'В этом слоте нет сохранения');
    }
    res.status(204).end();
  }),
);