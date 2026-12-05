import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createBackup, digestFile, isWithin } from "./backup.js";
import { supportsWebBackup } from "./writeGate.js";
import AppError from "../utils/appError.js";

const exec = promisify(execFile);
const ID = /^[a-f0-9]{24}$/;
const ACTIVE = new Set(["waiting", "creating", "packing"]);
const LIMIT = 3;
const tool = async (command, args) => {
    try { await exec(command, args, { windowsHide: true, maxBuffer: 256 * 1024 }); }
    catch { throw new AppError(`Không chạy được ${command}. Kiểm tra công cụ và dung lượng ổ đĩa trên máy chủ.`, 400); }
};
const publicJob = (job) => Object.fromEntries([
    "id", "status", "stage", "createdAt", "completedAt", "createdBy", "filename", "bytes", "sha256", "fileCount", "recordCount", "error",
].filter((key) => job[key] !== undefined).map((key) => [key, job[key]]));

export async function checkBackupSpace(apiRoot, databaseBytes = 0) {
    const size = async (directory) => {
        let bytes = 0;
        for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
            const file = path.join(directory, entry.name);
            if (entry.isSymbolicLink()) throw new AppError("Học liệu chứa liên kết không được hỗ trợ. Kiểm tra thư mục uploads trên máy chủ.", 400);
            if (entry.isDirectory()) bytes += await size(file);
            else if (entry.isFile()) bytes += (await fs.lstat(file)).size;
            else throw new AppError("Học liệu chứa tệp đặc biệt không được hỗ trợ.", 400);
        }
        return bytes;
    };
    const mediaBytes = await size(path.join(apiRoot, "uploads"));
    const disk = await fs.statfs(path.join(apiRoot, "backups/admin"));
    const required = 2 * (mediaBytes + databaseBytes) + 512 * 1024 ** 2;
    if (disk.bavail * disk.bsize < required) throw new AppError("Ổ đĩa chưa đủ chỗ để tạo bản sao lưu. Tải về và xóa bản cũ hoặc bổ sung dung lượng rồi thử lại.", 400);
}

export function createAdminBackupService({ apiRoot, uri, gate, audit = async () => {}, snapshot = createBackup,
    run = tool, environment = process.env, maxBackups = LIMIT, preflight = async () => {} } = {}) {
    const root = path.resolve(apiRoot, "backups/admin");
    const lock = path.join(root, ".job-lock.json");
    const jobs = new Map();
    const downloads = new Map();
    let initialization;
    let running = null;
    let activeId = null;
    let starting = false;
    let readiness;
    let externalLock = false;
    const jobPath = (id) => {
        if (!ID.test(id)) throw new AppError("Bản sao lưu không hợp lệ.", 400);
        return path.join(root, id);
    };
    const save = async (job) => {
        const file = path.join(jobPath(job.id), "job.json");
        await fs.writeFile(`${file}.tmp`, JSON.stringify(publicJob(job)), { mode: 0o600 });
        await fs.rename(`${file}.tmp`, file);
    };
    const initialize = () => initialization ||= (async () => {
        await fs.mkdir(root, { recursive: true, mode: 0o700 });
        // The job lock survives an API restart. Only remove a lock whose owner
        // is demonstrably gone on this host; never steal another live job.
        try {
            const owner = JSON.parse(await fs.readFile(lock, "utf8"));
            if (owner.host === os.hostname() && Number.isInteger(owner.pid) && owner.pid > 0) {
                try { process.kill(owner.pid, 0); }
                catch (error) { if (error.code === "ESRCH") await fs.unlink(lock); }
            }
        } catch (error) { if (error.code !== "ENOENT") throw new AppError("Không đọc được khóa sao lưu. Kiểm tra máy chủ trước khi thử lại.", 400); }
        externalLock = await fs.lstat(lock).then(() => true, (error) => { if (error.code === "ENOENT") return false; throw error; });
        for (const entry of await fs.readdir(root, { withFileTypes: true })) {
            if (!entry.isDirectory() || !ID.test(entry.name)) continue;
            try {
                const job = JSON.parse(await fs.readFile(path.join(jobPath(entry.name), "job.json"), "utf8"));
                if (job.id !== entry.name || ![...ACTIVE, "ready", "failed"].includes(job.status)) continue;
                if (ACTIVE.has(job.status) && !externalLock) {
                    job.status = "failed";
                    job.error = "Sao lưu bị gián đoạn khi máy chủ khởi động lại. Hãy tạo bản mới.";
                    job.stage = "Chưa hoàn tất";
                    await save(job);
                }
                jobs.set(job.id, publicJob(job));
            } catch { /* A partial directory cannot be offered for download. */ }
        }
    })();
    const checkTools = async () => {
        if (!supportsWebBackup(environment)) return "Sao lưu trên giao diện cần API chạy một tiến trình. Hãy dùng công cụ sao lưu trên máy chủ với cấu hình hiện tại.";
        if (readiness?.until > Date.now()) return readiness.reason;
        let reason = null;
        try {
            await run("mongodump", ["--version"]);
            await run("tar", ["--version"]);
        } catch { reason = "Máy chủ cần MongoDB Database Tools (mongodump) và tar để tạo bản sao lưu. Xem hướng dẫn cài đặt cho Ubuntu."; }
        readiness = { until: Date.now() + 30_000, reason };
        return reason;
    };
    const find = (id) => {
        jobPath(id);
        const job = jobs.get(id);
        if (!job) throw new AppError("Không tìm thấy bản sao lưu.", 404);
        return job;
    };
    const removeTree = async (directory) => {
        const actualRoot = await fs.realpath(root);
        const actual = await fs.realpath(directory);
        if (actual === actualRoot || !isWithin(actualRoot, actual) || (await fs.lstat(directory)).isSymbolicLink()) throw new Error("Unsafe backup directory");
        await fs.rm(directory, { recursive: true, force: false });
    };
    const execute = async (job) => {
        let resume;
        try {
            resume = await gate.pause();
            job.status = "creating";
            job.stage = "Đang sao lưu database và học liệu";
            await save(job);
            const bundle = path.join(jobPath(job.id), "bundle");
            const manifest = await snapshot({ apiRoot, uri, output: bundle, offline: true });
            resume();
            resume = null;
            job.status = "packing";
            job.stage = "Đang đóng gói file tải về; hệ thống đã mở lại cập nhật";
            job.fileCount = manifest.files.length;
            job.recordCount = manifest.collections.reduce((sum, entry) => sum + entry.count, 0);
            await save(job);
            const archive = path.join(jobPath(job.id), "backup.tar");
            await run("tar", ["-cf", `${archive}.part`, "-C", jobPath(job.id), "bundle"]);
            await fs.chmod(`${archive}.part`, 0o600);
            const digest = await digestFile(`${archive}.part`);
            if (!digest.bytes) throw new Error("Empty archive");
            await fs.rename(`${archive}.part`, archive);
            await removeTree(bundle);
            Object.assign(job, digest, { status: "ready", stage: "Sẵn sàng tải về", completedAt: new Date().toISOString() });
            await save(job);
        } catch (error) {
            resume?.();
            resume = null;
            job.status = "failed";
            job.stage = "Chưa hoàn tất";
            job.error = error instanceof AppError ? error.message : "Không hoàn tất sao lưu. Kiểm tra kết nối MongoDB, quyền đọc học liệu và dung lượng ổ đĩa rồi tạo bản mới.";
            // Remove only derivatives of this failed job, freeing disk space
            // without touching sources or previously completed backups.
            await removeTree(path.join(jobPath(job.id), "bundle")).catch(() => {});
            for (const file of ["backup.tar.part", "backup.tar"]) {
                await fs.unlink(path.join(jobPath(job.id), file)).catch(() => {});
            }
            await save(job).catch(() => {});
        } finally {
            resume?.();
            activeId = null;
            await fs.unlink(lock).catch(() => {});
        }
    };
    return {
        async list() {
            await initialize();
            if (externalLock && !await fs.lstat(lock).then(() => true, (error) => { if (error.code === "ENOENT") return false; throw error; })) externalLock = false;
            const unavailableReason = externalLock ? "Máy chủ còn một tác vụ sao lưu đang chạy hoặc bị gián đoạn. Kiểm tra tác vụ trước khi tạo thêm." : await checkTools();
            return { backups: [...jobs.values()].map(publicJob).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), activeId,
                paused: gate.paused, unavailableReason, limit: maxBackups, canCreate: !unavailableReason && !starting && !activeId && jobs.size < maxBackups };
        },
        async start(actor) {
            await initialize();
            if (starting || activeId) throw new AppError("Đang tạo bản sao lưu. Vui lòng đợi hoàn tất.", 409);
            starting = true;
            let ownsLock = false;
            let job;
            try {
                if (externalLock) throw new AppError("Máy chủ còn một tác vụ sao lưu đang chạy hoặc bị gián đoạn. Kiểm tra tác vụ trước khi tạo thêm.", 409);
                const reason = await checkTools();
                if (reason) throw new AppError(reason, 400);
                if (jobs.size >= maxBackups) throw new AppError(`Đã lưu ${maxBackups} bản sao lưu. Tải về và xóa một bản cũ trước khi tạo thêm.`, 409);
                await preflight();
                try {
                    await fs.writeFile(lock, JSON.stringify({ pid: process.pid, host: os.hostname() }), { flag: "wx", mode: 0o600 });
                    ownsLock = true;
                } catch (error) {
                    if (error.code === "EEXIST") throw new AppError("Máy chủ còn một tác vụ sao lưu đang chạy hoặc bị gián đoạn. Kiểm tra tác vụ trước khi tạo thêm.", 409);
                    throw error;
                }
                const id = randomBytes(12).toString("hex");
                const createdAt = new Date().toISOString();
                job = { id, status: "waiting", stage: "Đang chờ thao tác hiện tại hoàn tất", createdAt, createdBy: actor.name,
                    filename: `achan-backup-${createdAt.replace(/[:.]/g, "-")}.tar` };
                await fs.mkdir(jobPath(id), { mode: 0o700 });
                await audit(actor, job, "BACKUP_CREATE");
                await save(job);
                jobs.set(id, job);
                activeId = id;
                running = execute(job);
                return publicJob(job);
            } catch (error) {
                if (ownsLock) await fs.unlink(lock).catch(() => {});
                if (job) await removeTree(jobPath(job.id)).catch(() => {});
                throw error;
            } finally { starting = false; }
        },
        async archive(id) {
            await initialize();
            const job = find(id);
            if (job.status !== "ready") throw new AppError("Bản sao lưu chưa sẵn sàng để tải.", 409);
            const file = path.join(jobPath(id), "backup.tar");
            const stat = await fs.lstat(file).catch(() => null);
            if (!stat?.isFile() || stat.isSymbolicLink() || stat.size !== job.bytes) throw new AppError("File sao lưu không còn đầy đủ. Hãy tạo bản mới.", 409);
            return { file, job: publicJob(job) };
        },
        beginDownload(id) {
            downloads.set(id, (downloads.get(id) || 0) + 1);
            let finished = false;
            return () => {
                if (!finished) {
                    const remaining = Math.max(0, (downloads.get(id) || 1) - 1);
                    if (remaining) downloads.set(id, remaining); else downloads.delete(id);
                }
                finished = true;
            };
        },
        async remove(id, actor) {
            await initialize();
            const job = find(id);
            if (externalLock || ACTIVE.has(job.status) || starting || activeId || gate.paused || downloads.get(id)) throw new AppError("Đang tạo hoặc tải bản sao lưu. Vui lòng thử lại sau.", 409);
            starting = true;
            try {
                await audit(actor, job, "BACKUP_DELETE");
                await removeTree(jobPath(id));
                jobs.delete(id);
            } finally { starting = false; }
        },
        async settled() { await running; },
    };
}
