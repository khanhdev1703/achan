import AppError from "../utils/appError.js";
import { isWorker } from "node:cluster";

// The deployed PM2 setup runs one API process. Reject cluster mode rather than
// presenting a snapshot as consistent when other processes could keep writing.
export const supportsWebBackup = (environment = process.env) =>
    !isWorker && environment.exec_mode !== "cluster_mode" && Number(environment.instances || 1) === 1
    && Number(environment.NODE_APP_INSTANCE || 0) === 0;

export function createWriteGate({ timeoutMs = 30_000 } = {}) {
    let paused = false;
    let blockReads = false;
    let blockControl = false;
    const resume = () => { paused = false; blockReads = false; blockControl = false; };
    const active = new Set();
    return {
        get paused() { return paused; },
        lockForRecovery() { paused = true; blockReads = true; blockControl = true; },
        resumeRecovery: resume,
        middleware(req, res, next) {
            const backupRoute = /^\/api\/admin\/backups(?:\/|$)/.test(req.path);
            const api = req.path.startsWith("/api/");
            const media = req.path.startsWith("/uploads/");
            const read = ["GET", "HEAD", "OPTIONS"].includes(req.method);
            if ((!api && !(media && blockReads)) || (backupRoute && !blockControl) || (read && !blockReads)) return next();
            if (paused) {
                res.set("Retry-After", "15");
                return res.status(503).json({ success: false, code: "BACKUP_IN_PROGRESS", message: "Đang sao lưu dữ liệu. Vui lòng thử lại sau ít phút." });
            }
            const operation = {};
            active.add(operation);
            // An aborted response does not prove its controller stopped writing.
            // Keep it pending: a backup must time out rather than race that work.
            res.once("finish", () => active.delete(operation));
            next();
        },
        async pause(options = {}) {
            if (paused) throw new AppError("Đang có bản sao lưu được tạo.", 409);
            paused = true;
            blockReads = options.blockReads === true;
            blockControl = options.blockControl === true;
            const deadline = Date.now() + timeoutMs;
            try {
                while (active.size) {
                    if (Date.now() >= deadline) throw new AppError("Có thao tác chưa hoàn tất. Hãy đợi tải lên/lưu dữ liệu xong rồi thử lại; nếu vẫn lỗi, khởi động lại API.", 409);
                    await new Promise((resolve) => setTimeout(resolve, 25));
                }
                return resume;
            } catch (error) {
                resume();
                throw error;
            }
        },
    };
}

export const backupWriteGate = createWriteGate();
