import fs from "node:fs/promises";
import { existsSync, constants } from "node:fs";
import path from "node:path";
import os from "node:os";
import { randomBytes } from "node:crypto";
import { extractImportArchive, safeImportPath } from "./importArchive.js";
import { openImportDatabase } from "./importDatabase.js";
import { atomicJson, removeImportTree, importDiskSpace, writeImportChunk, assembleImport, copyImportMedia,
    IMPORT_CHUNK_BYTES, DEFAULT_IMPORT_BYTES, IMPORT_ID, verifyImportChunks } from "./importFiles.js";
import { databaseName, digestFile, isWithin } from "./backup.js";
import { supportsWebBackup } from "./writeGate.js";
import AppError from "../utils/appError.js";

const TERMINAL = new Set(["completed", "failed", "cancelled"]);
const unfinished = (job) => !TERMINAL.has(job.state) || (job.state === "failed" && job.staged);
const publicJob = (job) => job && Object.fromEntries(["id", "name", "size", "fingerprint", "state", "stage", "createdAt", "completedAt", "summary", "error", "previewToken"]
    .filter((key) => job[key] !== undefined).map((key) => [key, job[key]]));

export function createAdminImportService({ apiRoot, uri, gate, environment = process.env, maxBytes = DEFAULT_IMPORT_BYTES,
    connect = openImportDatabase, extract = extractImportArchive, checkpoint = async () => {}, beforeSwitch = async () => {} }) {
    const root = path.resolve(apiRoot, "backups/admin-imports");
    const uploads = path.resolve(apiRoot, "uploads");
    const journalFile = path.resolve(apiRoot, "backups/.active-import.json");
    const lockFile = path.resolve(apiRoot, "backups/admin/.job-lock.json");
    const jobs = new Map();
    let initialization;
    let running = Promise.resolve();
    let operation = false;
    let recoveryRequired = false;
    const folder = (id) => {
        if (!IMPORT_ID.test(id)) throw new AppError("Phiên import không hợp lệ.", 400);
        return path.join(root, id);
    };
    const mediaStage = (id) => path.join(uploads, `.achan-stage-${id}`);
    const mediaBefore = (id) => path.join(uploads, `.achan-before-${id}`);
    if (existsSync(journalFile)) { gate.lockForRecovery(); recoveryRequired = true; }
    const save = (job) => atomicJson(path.join(folder(job.id), "job.json"), job);
    const release = async (id) => {
        const owner = await fs.readFile(lockFile, "utf8").then(JSON.parse).catch(() => null);
        if (owner?.kind === "import" && owner.id === id && owner.pid === process.pid) await fs.unlink(lockFile);
    };
    const acquire = async (id) => {
        await fs.mkdir(path.dirname(lockFile), { recursive: true, mode: 0o700 });
        try { await fs.writeFile(lockFile, JSON.stringify({ host: os.hostname(), pid: process.pid, kind: "import", id }), { flag: "wx", mode: 0o600 }); }
        catch (error) {
            if (error.code !== "EEXIST") throw error;
            const owner = await fs.readFile(lockFile, "utf8").then(JSON.parse);
            if (owner.host === os.hostname() && owner.pid === process.pid && owner.kind === "import" && owner.id === id) return;
            if (owner.host === os.hostname() && Number.isInteger(owner.pid) && owner.pid > 0) {
                try { process.kill(owner.pid, 0); } catch (check) {
                    if (check.code === "ESRCH") { await fs.unlink(lockFile); return acquire(id); }
                }
            }
            throw new AppError("Đang có tác vụ backup/import khác. Hoàn tất hoặc hủy tác vụ đó trước.", 409);
        }
    };
    const withOperation = async (work) => {
        if (operation) throw new AppError("File đang được xử lý. Vui lòng thử lại.", 409);
        operation = true;
        try { return await work(); } finally { operation = false; }
    };
    const cleanStage = async (job) => {
        const engine = await connect(uri, job.id);
        try { await engine.cleanupStage(); } finally { await engine.close(); }
    };
    const rollbackMedia = async (journal) => {
        const previous = mediaBefore(journal.id);
        const stage = mediaStage(journal.id);
        const beforeEntries = await fs.readdir(previous).catch((error) => { if (error.code === "ENOENT") return []; throw error; });
        const stagedEntries = await fs.readdir(stage).catch((error) => { if (error.code === "ENOENT") return []; throw error; });
        for (const name of journal.incomingMedia) {
            // If the new entry is no longer staged, it may have been published.
            // Move it back before returning the original entry to its place.
            if (!stagedEntries.includes(name) && (beforeEntries.includes(name) || !journal.originalMedia.includes(name))) {
                const current = path.join(uploads, name);
                if (existsSync(current)) { await fs.mkdir(stage, { recursive: true, mode: 0o700 }); await fs.rename(current, path.join(stage, name)); }
            }
        }
        for (const name of beforeEntries) await fs.rename(path.join(previous, name), path.join(uploads, name));
    };
    const finishJournal = async (journal, engine) => {
        await engine.cleanupBefore();
        await engine.cleanupStage();
        await removeImportTree(uploads, mediaBefore(journal.id));
        await removeImportTree(uploads, mediaStage(journal.id));
        await fs.unlink(journalFile);
    };
    const recoverJournal = async () => {
        const journal = await fs.readFile(journalFile, "utf8").then(JSON.parse).catch((error) => { if (error.code === "ENOENT") return null; throw error; });
        if (!journal) return;
        gate.lockForRecovery();
        recoveryRequired = true;
        folder(journal.id);
        if (journal.database !== databaseName(uri) || !["switching", "committed"].includes(journal.phase)
            || !Array.isArray(journal.plan?.original) || !Array.isArray(journal.plan?.incoming)
            || [...journal.plan.original, ...journal.plan.incoming].some((name) => typeof name !== "string" || !name || name.length > 120 || name.startsWith("system.") || /^__achan_(?:stage|before)_/.test(name))
            || !Array.isArray(journal.originalMedia) || !Array.isArray(journal.incomingMedia)
            || [...journal.originalMedia, ...journal.incomingMedia].some((name) => !safeImportPath(name) || name.includes("/"))) throw new Error("Invalid import recovery journal");
        const engine = await connect(uri, journal.id);
        try {
            if (journal.phase !== "committed") { await engine.rollback(journal.plan); await rollbackMedia(journal); }
            const job = await fs.readFile(path.join(folder(journal.id), "job.json"), "utf8").then(JSON.parse);
            job.state = journal.phase === "committed" ? "completed" : "failed";
            job.stage = job.state === "completed" ? "Khôi phục hoàn tất" : "Đã hoàn tác về dữ liệu trước import";
            await save(job);
            await finishJournal(journal, engine);
            recoveryRequired = false;
            gate.resumeRecovery();
            await release(journal.id);
        } finally { await engine.close(); }
    };
    const initialize = () => initialization ||= (async () => {
        await fs.mkdir(root, { recursive: true, mode: 0o700 });
        await recoverJournal();
        for (const entry of await fs.readdir(root, { withFileTypes: true })) {
            if (!entry.isDirectory() || !IMPORT_ID.test(entry.name)) continue;
            const job = await fs.readFile(path.join(folder(entry.name), "job.json"), "utf8").then(JSON.parse).catch(() => null);
            if (!job || job.id !== entry.name || typeof job.ownerId !== "string") continue;
            if (["checking", "restoring"].includes(job.state)) {
                await acquire(job.id);
                await cleanStage(job);
                job.state = "failed"; job.error = "Tác vụ bị gián đoạn. Dữ liệu đang dùng chưa thay đổi; hãy hủy và tải lại file.";
                await save(job); await release(job.id);
            } else if (job.state === "ready") await acquire(job.id);
            jobs.set(job.id, job);
        }
    })();
    const owned = (id, actor) => {
        folder(id);
        const job = jobs.get(id);
        if (!job) throw new AppError("Không tìm thấy phiên import.", 404);
        if (job.ownerId !== actor.id) throw new AppError("Phiên import thuộc tài khoản Admin khác.", 403);
        return job;
    };
    const fail = async (job, error) => {
        job.state = recoveryRequired ? "recovery_required" : "failed";
        job.stage = recoveryRequired ? "Hệ thống đang được giữ ở chế độ bảo trì để bảo vệ dữ liệu" : "Import chưa hoàn tất; dữ liệu hiện tại được giữ nguyên";
        job.error = error instanceof AppError ? error.message : "Không hoàn tất import. Kiểm tra Database Tools, quyền MongoDB và dung lượng ổ đĩa; có thể hủy phiên rồi thử lại.";
        await save(job).catch(() => {});
        if (!recoveryRequired) {
            try {
                if (job.staged) { await cleanStage(job); job.staged = false; await save(job); }
                await release(job.id);
            } catch { /* Keep the operation lock until Cancel can clean staging. */ }
        }
    };
    const prepare = async (job) => {
        let engine;
        try {
            const archive = await assembleImport(folder(job.id), job);
            await importDiskSpace(folder(job.id), job.size * 2);
            const unpacked = await extract({ archive, directory: path.join(folder(job.id), "extracted"), apiRoot, maxBytes });
            job.manifest = unpacked.manifest;
            job.state = "checking"; job.stage = "Đang kiểm tra database và tài khoản Admin"; await save(job);
            engine = await connect(uri, job.id);
            job.staged = true; await save(job);
            const abort = new AbortController();
            let checking = false;
            const timer = setInterval(async () => {
                if (checking) return;
                checking = true;
                try { await importDiskSpace(folder(job.id), 0); } catch { abort.abort(); } finally { checking = false; }
            }, 1000);
            try { job.excludedAdmins = await engine.restore(unpacked.bundle, job.manifest, abort.signal); } finally { clearInterval(timer); }
            await engine.preserveAdmins(job.ownerId, job.excludedAdmins);
            await engine.validate();
            job.summary = { ...await engine.summary(), createdAt: job.manifest.createdAt,
                mediaFiles: job.manifest.files.filter((file) => file.path.startsWith("uploads/")).length,
                mediaBytes: job.manifest.files.filter((file) => file.path.startsWith("uploads/")).reduce((sum, file) => sum + file.bytes, 0),
                adminsExcluded: job.excludedAdmins.length };
            job.previewToken = randomBytes(24).toString("hex");
            job.state = "ready"; job.stage = "Đã kiểm tra. Chờ bạn xác nhận thay dữ liệu";
            await save(job);
        } catch (error) { await fail(job, error); }
        finally { await engine?.close(); }
    };
    const commit = async (job, actor) => {
        let resume;
        let engine;
        let journal;
        try {
            engine = await connect(uri, job.id);
            const mediaBytes = job.summary.mediaBytes;
            await importDiskSpace(uploads, mediaBytes);
            job.stage = "Đang chuẩn bị học liệu"; await save(job);
            const bundle = path.join(folder(job.id), "extracted/bundle");
            await copyImportMedia(bundle, mediaStage(job.id), job.manifest.files);
            for (const file of job.manifest.files.filter((entry) => entry.path.startsWith("uploads/"))) {
                const actual = await digestFile(path.join(mediaStage(job.id), ...file.path.slice(8).split("/")));
                if (actual.sha256 !== file.sha256 || actual.bytes !== file.bytes) throw new AppError("Học liệu tạm không khớp bản sao lưu.", 400);
            }
            resume = await gate.pause({ blockReads: true, blockControl: true });
            await beforeSwitch();
            const admins = await engine.preserveAdmins(job.ownerId, job.excludedAdmins);
            await engine.validate();
            // Keep local Admin avatars too, if a deployment stores them in uploads.
            for (const admin of admins) {
                if (typeof admin.avatar !== "string" || !admin.avatar.startsWith("/uploads/")) continue;
                const relative = admin.avatar.slice(9);
                if (!safeImportPath(relative)) throw new AppError("Đường dẫn ảnh Admin không hợp lệ.", 400);
                const original = path.join(uploads, ...relative.split("/"));
                const incoming = path.join(mediaStage(job.id), ...relative.split("/"));
                if (!isWithin(await fs.realpath(uploads), await fs.realpath(original))) throw new AppError("Ảnh Admin không nằm trong uploads.", 400);
                const digest = await digestFile(original);
                if (existsSync(incoming)) {
                    if ((await digestFile(incoming)).sha256 !== digest.sha256) throw new AppError("Ảnh Admin trùng tên với học liệu trong file. Không thay đổi dữ liệu.", 409);
                } else { await fs.mkdir(path.dirname(incoming), { recursive: true, mode: 0o700 }); await fs.copyFile(original, incoming, constants.COPYFILE_EXCL); }
            }
            job.summary.adminsKept = admins.length;
            await engine.stageAudit(actor, job);
            const plan = await engine.switchPlan();
            const originalMedia = (await fs.readdir(uploads)).filter((name) => name !== path.basename(mediaStage(job.id)));
            if (originalMedia.some((name) => name.startsWith(".achan-"))) throw new AppError("Còn học liệu tạm từ tác vụ trước. Kiểm tra máy chủ trước khi import.", 409);
            for (const name of originalMedia) if ((await fs.lstat(path.join(uploads, name))).isSymbolicLink()) throw new AppError("Thư mục uploads có liên kết không được hỗ trợ.", 400);
            journal = { id: job.id, database: engine.database, phase: "switching", plan, originalMedia, incomingMedia: await fs.readdir(mediaStage(job.id)) };
            job.stage = "Đang thay dữ liệu và giữ nguyên Admin"; await save(job);
            await atomicJson(journalFile, journal);
            recoveryRequired = true;
            await checkpoint("journal", journal);
            await engine.activate(plan);
            await checkpoint("database", journal);
            await fs.mkdir(mediaBefore(job.id), { mode: 0o700 });
            for (const name of originalMedia) await fs.rename(path.join(uploads, name), path.join(mediaBefore(job.id), name));
            for (const name of journal.incomingMedia) await fs.rename(path.join(mediaStage(job.id), name), path.join(uploads, name));
            await checkpoint("media", journal);
            journal.phase = "committed";
            await atomicJson(journalFile, journal);
            job.state = "completed"; job.stage = "Khôi phục hoàn tất. Các tài khoản Admin được giữ nguyên"; job.completedAt = new Date().toISOString();
            await save(job);
            await checkpoint("committed", journal);
            await finishJournal(journal, engine);
            recoveryRequired = false;
            job.staged = false;
            await release(job.id);
            await removeImportTree(folder(job.id), path.join(folder(job.id), "extracted"));
            await fs.unlink(path.join(folder(job.id), "input.tar")).catch(() => {});
        } catch (error) {
            if (journal && recoveryRequired) {
                try {
                    await recoverJournal();
                    if (journal.phase === "committed") {
                        Object.assign(job, await fs.readFile(path.join(folder(job.id), "job.json"), "utf8").then(JSON.parse));
                        return;
                    }
                }
                catch { gate.lockForRecovery(); resume = null; }
            }
            if (journal?.phase === "committed" && !recoveryRequired) {
                job.state = "completed"; job.stage = "Khôi phục hoàn tất";
                await save(job).catch(() => {}); await release(job.id);
                return;
            }
            if (!recoveryRequired) await removeImportTree(uploads, mediaStage(job.id));
            await fail(job, error).catch(() => { gate.lockForRecovery(); resume = null; recoveryRequired = true; });
        } finally {
            if (!recoveryRequired) resume?.();
            await engine?.close();
        }
    };
    return {
        initialize,
        async status(actor) {
            await initialize();
            const current = [...jobs.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            const busy = current.find(unfinished);
            const job = busy?.ownerId === actor.id ? busy : current.find((entry) => entry.ownerId === actor.id);
            const result = publicJob(job);
            if (result && job.state === "uploading") result.received = (await fs.readdir(folder(job.id))).filter((name) => /^chunk-\d+$/.test(name)).map((name) => Number(name.slice(6)));
            return { job: result ?? null, busy: !!busy && busy.ownerId !== actor.id, chunkSize: IMPORT_CHUNK_BYTES, maxBytes,
                unavailableReason: supportsWebBackup(environment) ? null : "Import cần API chạy một tiến trình và không có writer khác cùng ghi dữ liệu." };
        },
        async create(input, actor) {
            await initialize();
            return withOperation(async () => {
                if (!supportsWebBackup(environment)) throw new AppError("Import cần API chạy một tiến trình.", 400);
                const busy = [...jobs.values()].find(unfinished);
                if (busy) throw new AppError("Còn phiên import chưa hoàn tất. Tiếp tục hoặc hủy phiên đó trước.", 409);
                if (typeof input.name !== "string" || input.name.length > 255 || !/\.(?:tar|tar\.gz|tgz|taz)$/i.test(input.name)
                    || !Number.isSafeInteger(input.size) || input.size <= 0 || input.size > maxBytes || typeof input.fingerprint !== "string" || !input.fingerprint || input.fingerprint.length > 512) throw new AppError("Chọn bản sao lưu .tar/.tar.gz hợp lệ, tối đa 20 GB.", 400);
                await importDiskSpace(root, input.size * 2);
                const id = randomBytes(12).toString("hex");
                const job = { id, ownerId: actor.id, name: path.basename(input.name), size: input.size, fingerprint: input.fingerprint,
                    totalChunks: Math.ceil(input.size / IMPORT_CHUNK_BYTES), state: "uploading", stage: "Đang chờ tải file lên", createdAt: new Date().toISOString() };
                await fs.mkdir(folder(id), { mode: 0o700 }); await save(job); jobs.set(id, job);
                return { ...publicJob(job), received: [] };
            });
        },
        async chunk(id, index, buffer, actor) {
            await initialize();
            return withOperation(async () => {
                const job = owned(id, actor);
                if (job.state !== "uploading") throw new AppError("Phiên này không còn nhận phần tải lên.", 409);
                await writeImportChunk(folder(id), job, index, buffer);
                return { index };
            });
        },
        async prepare(id, actor) {
            await initialize();
            return withOperation(async () => {
                const job = owned(id, actor);
                if (["checking", "ready"].includes(job.state)) return publicJob(job);
                if (job.state !== "uploading") throw new AppError("Không thể kiểm tra phiên này. Hủy và tải lại file.", 409);
                await verifyImportChunks(folder(id), job);
                await acquire(id);
                job.state = "checking"; job.stage = "Đang ghép file và kiểm tra bản sao lưu"; await save(job);
                running = prepare(job);
                return publicJob(job);
            });
        },
        async confirm(id, input, actor) {
            await initialize();
            return withOperation(async () => {
                const job = owned(id, actor);
                if (job.state === "restoring" || job.state === "completed") return publicJob(job);
                if (job.state !== "ready" || input.confirm !== true || input.previewToken !== job.previewToken) throw new AppError("Cần kiểm tra file và xác nhận thay toàn bộ dữ liệu, giữ nguyên Admin.", 400);
                await acquire(id);
                job.state = "restoring"; job.stage = "Đang chuẩn bị khôi phục"; await save(job);
                running = commit(job, actor);
                return publicJob(job);
            });
        },
        async cancel(id, actor) {
            await initialize();
            return withOperation(async () => {
                const job = owned(id, actor);
                if (["checking", "restoring", "recovery_required"].includes(job.state)) throw new AppError("Đang xử lý dữ liệu. Vui lòng đợi tác vụ kết thúc.", 409);
                if (job.staged) await cleanStage(job);
                await release(id);
                await removeImportTree(root, folder(id)); jobs.delete(id);
            });
        },
        async settled() { await running; },
    };
}
