import { config } from './config';
import { openDatabase } from './database';
import { createRepo } from './repo';

export const db = openDatabase(config.dbFile);
export const repo = createRepo(db);