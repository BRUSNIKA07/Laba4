import type { NextFunction, Request, RequestHandler, Response } from 'express';

// error with HTTP
export class HttpError extends Error {
    readonly status: number;

    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

export function asyncHandler(fn: (req: Request, res: Response) => Promise<void>): RequestHandler {
    return (req: Request, res: Response, next: NextFunction) => {
        fn(req, res).catch(next);
    };
}