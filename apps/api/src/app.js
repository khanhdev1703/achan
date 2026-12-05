import express from 'express';
import path from 'path';
import morgan from 'morgan';
import helmet from 'helmet';
import cors from 'cors';

import { isOriginAllowed } from './config/cors.js';

import routes from './routes/index.js';
import notFound from './middlewares/notFound.js';
import { globalLimiter } from './middlewares/rateLimiter.js';
import errorMiddleware from './middlewares/errorMiddleware.js';
import mediaAuth from './middlewares/mediaAuth.js';
import lessonVideoUploadRoutes from './modules/lessons/lessonVideoUpload.js';
import AppError from './utils/appError.js';
import { backupWriteGate } from './backup/writeGate.js';
import { adminImportRouter, adminImportService } from './backup/adminImport.instance.js';

const app = express();

// ==========================================
// Security
// ==========================================

app.use(
    helmet({
        crossOriginResourcePolicy: {
            policy: "cross-origin",
        },
    })
);

app.set("trust proxy", 1);

// ==========================================
// CORS
// ==========================================

app.use(
    cors((req, callback) => {
        const origin = req.get('origin');

        if (!isOriginAllowed(origin, req)) {
            return callback(
                new AppError('Origin không được phép truy cập API.', 403)
            );
        }

        return callback(null, {
            // Phản chiếu origin của request; không dùng '*' khi có credentials.
            origin: true,
            credentials: true,
            exposedHeaders: ["Retry-After"],
        });
    })
);

// ==========================================
// Logger
// ==========================================

// Thời điểm request theo giờ Việt Nam (morgan :date[iso] mặc định là UTC)
morgan.token('localdate', () =>
    new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
);

app.use(
    morgan(':localdate :method :url :status :response-time[3] ms - :res[content-length]', {
        // Không log request tĩnh của học liệu
        skip: (req) => req.path.startsWith('/uploads'),
    })
);

// ==========================================
// Body parser
// ==========================================

app.use(async (req, res, next) => {
    try { await adminImportService.initialize(); next(); }
    catch { res.status(503).json({ success: false, message: 'Đang bảo vệ dữ liệu sau tác vụ import bị gián đoạn. Kiểm tra kết nối MongoDB và khởi động lại API để hoàn tác.' }); }
});
app.use(backupWriteGate.middleware);
app.use(express.json());
app.use(
    express.urlencoded({
        extended: true,
    })
);

// ==========================================
// Static files
// ==========================================

const uploadsDir = path.join(process.cwd(), 'uploads');

app.use('/uploads/listening', mediaAuth, express.static(path.join(uploadsDir, 'listening')));

// Ảnh khóa học: công khai để landing/card dùng trực tiếp
app.use(
    '/uploads/courses',
    express.static(
        path.join(uploadsDir, 'courses')
    )
);

// Học liệu: chỉ người đã đăng nhập mới tải được
app.use(
    '/uploads/lessons',
    mediaAuth,
    express.static(
        path.join(uploadsDir, 'lessons')
    )
);

app.use(
    '/uploads/documents',
    mediaAuth,
    express.static(
        path.join(uploadsDir, 'documents')
    )
);

app.use(
    '/uploads/sentence-patterns',
    mediaAuth,
    express.static(
        path.join(uploadsDir, 'sentence-patterns')
    )
);

// ==========================================
// Rate limit
// ==========================================

app.use('/api/lessons/video-uploads', lessonVideoUploadRoutes);
app.use('/api/admin/backups/imports', adminImportRouter);
app.use(globalLimiter);

// ==========================================
// Routes
// ==========================================

app.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "API is healthy",
    });
});

app.use('/api', routes);

// ==========================================
// 404
// ==========================================

app.use(notFound);

// ==========================================
// Error handler
// ==========================================

app.use(errorMiddleware);

export default app;
