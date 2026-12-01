import dotenv from 'dotenv';
import path from 'node:path';

const target = process.env.TEST_ENV || 'qa';

if (!/^[a-zA-Z0-9_-]+$/.test(target)) {
    throw new Error('Invalid TEST_ENV');
}

dotenv.config({path: path.resolve('config', `${target}.env`)});

export const env = {
    baseURL: process.env.BASE_URL,
    email: process.env.TEST_EMAIL,
};