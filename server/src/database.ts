import Database from 'better-sqlite3';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export function openDatabase(file: string): Database.Database {
    if (file !== ':memory') mkdirSync(dirname(file), { recursive: true});
    const db = new Database(file);
    db.exec('PRAGMA foreign_key = ON');
    db.exec('PRAGMA journal_mode = WAL');
    db.exec(readFileSync(fileURLToPath(new URL('../db/schema.sql', import.meta.url)), 'utf-8'));
    return db;
}