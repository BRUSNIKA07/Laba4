import { createServer } from 'node:http';
import express, { type NextFunction, type Request, type Response } from 'express'; 
import { authRouter } from './auth';
import { config } from './config';
import { repo } from './db';
import { asyncHandler, HttpError } from './http';
import { savesRouter } from './saves';
import { statsRouter } from './stats';

const app = express();
app.disable('x-powered-by');
app.use(express.json( { limit: '2mb' }));

// Проверка живой ли сервак
app.get(
    './api/health',
    asyncHandler(async (_req, res) => {
        res.json( {ok: repo.ping() });
    }),
);

app.use('/api/auth', authRouter);
app.use('/api/saves', savesRouter);
app.use('/api/stats', statsRouter);

app.use((_req: Request, _res: Response, next: NextFunction) => {
    next(new HttpError(404, 'Not Found'))
});

// Общий обработчик ошибок
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
        res.status(err.status).json({error : err.message});
        return;
    }
    const status = typeof err === 'object' && err !== null ? (err as { status?: unknown }).status : undefined;

    if (typeof status === 'number' && status >= 400 && status < 500) {
        res.status(status).json({ error: 'Incorrect Request'});
        return;
    }
    console.error(err);
    res.status(500).json ({ error: 'internal Server Out'});
});

async function main(): Promise<void> {
    console.log(`SQLite: DB open (${config.dbFile})`);

    const server = createServer(app);
    server.on('error', (err) => {
        console.error(`Не удалось запустить сервер на порту ${config.port}`, err.message);
        process.exit(1);
    });
    server.listen(config.port, () => {
        console.log(`API запущен: http://localhost:${config.port}`);
    });
}

void main();