import 'dotenv/config';

function required(name : string) : string {
    const value = process.env[name];
    if (!value) {
        throw new Error(`Нк задана переменная ${name}. Скопируйте .env.exmpl в .env  и заполните его.`);
    }
    return value;
}

export const config = {
    port: Number(process.env.PORT) || 3000,
    dbFile: process.env.DB_FILE || './data/last_outpost.db',
    jwtSecret : required('JWT_SECRET'),
};