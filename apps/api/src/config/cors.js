import env from './env.js';

const defaultOrigins = [
    'https://stady.io.vn',
    'http://stady.io.vn',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
];

const allowedOrigins =
    env.CORS_ORIGINS.length > 0
        ? env.CORS_ORIGINS
        : defaultOrigins;

// Cùng một host là cùng origin với ứng dụng, kể cả khi reverse proxy
// báo sai scheme (http/https) tới Express.
const isSameHost = (origin, req) => {
    try {
        return new URL(origin).host === req.get('host');
    } catch {
        return false;
    }
};

// Request không kèm Origin (curl, server-to-server) không phải CORS.
export const isOriginAllowed = (origin, req) => {
    if (!origin) {
        return true;
    }

    return isSameHost(origin, req) || allowedOrigins.includes(origin);
};

export default allowedOrigins;
