import path from "node:path";
import { prisma } from "../config/database.js";
import env from "../config/env.js";
import auth from "../middlewares/auth.js";
import authorize from "../middlewares/authorize.js";
import AppError from "../utils/appError.js";
import { backupWriteGate } from "./writeGate.js";
import { createAdminBackupService, checkBackupSpace } from "./adminBackup.js";
import { createBackupRouters } from "./adminBackup.routes.js";

export const getActor = async (id) => {
    const actor = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, role: true, isDelete: true, credentialVersion: true } });
    if (!actor || actor.role !== "ADMIN" || actor.isDelete) throw new AppError("Chỉ quản trị viên đang hoạt động được dùng sao lưu.", 403);
    return actor;
};
const audit = async (actor, job, action) => prisma.adminAuditLog.create({ data: {
    actorId: actor.id, actorName: actor.name, entity: "backup", entityId: job.id, entityName: job.filename,
    action, reason: action === "BACKUP_CREATE" ? "Tạo bản sao lưu toàn bộ dữ liệu" : "Xóa bản sao lưu đã lưu trên máy chủ",
} });

const apiRoot = path.resolve();
const preflight = async () => {
    const stats = await prisma.$runCommandRaw({ dbStats: 1, scale: 1 });
    const number = (value) => Number(value?.$numberLong ?? value ?? 0);
    const databaseBytes = Math.max(number(stats.dataSize), number(stats.storageSize)) + number(stats.indexSize);
    if (!Number.isFinite(databaseBytes) || databaseBytes < 0) throw new AppError("Không ước tính được dung lượng database. Kiểm tra quyền truy cập MongoDB.", 400);
    await checkBackupSpace(apiRoot, databaseBytes);
};
export const adminBackupService = createAdminBackupService({ apiRoot, uri: env.DATABASE_URL, gate: backupWriteGate, audit, preflight });
export const adminBackupRouters = createBackupRouters({ service: adminBackupService, auth, authorize, getActor });
