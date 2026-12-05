import { Router } from "express";
import { randomBytes, createHash } from "node:crypto";
import { getCookie } from "../utils/cookies.js";
import AppError from "../utils/appError.js";

const COOKIE = "achan_backup_download";
const TTL = 10 * 60 * 1000;
const tokenHash = (token) => createHash("sha256").update(token).digest("hex");

// A short-lived, path-scoped httpOnly cookie lets the browser stream a large
// download to disk without putting access tokens in URLs or building a Blob.
export function createBackupRouters({ service, auth, authorize, getActor }) {
    const tickets = new Map();
    const admin = Router();
    const download = Router();
    const handle = (work) => async (req, res, next) => {
        try { await work(req, res); } catch (error) { next(error); }
    };
    const prune = () => {
        for (const [key, ticket] of tickets) if (ticket.expiresAt <= Date.now()) tickets.delete(key);
    };
    admin.use(auth, authorize("ADMIN"));
    admin.use((req, res, next) => { res.set("Cache-Control", "no-store, private"); next(); });
    admin.get("/", handle(async (req, res) => res.json({ success: true, data: await service.list() })));
    admin.post("/", handle(async (req, res) => {
        const actor = await getActor(req.user.id);
        res.status(202).json({ success: true, data: await service.start(actor) });
    }));
    admin.delete("/:id", handle(async (req, res) => {
        await service.remove(req.params.id, await getActor(req.user.id));
        for (const [key, ticket] of tickets) if (ticket.backupId === req.params.id) tickets.delete(key);
        res.json({ success: true, data: null });
    }));
    admin.post("/:id/download-ticket", handle(async (req, res) => {
        const { job } = await service.archive(req.params.id);
        const actor = await getActor(req.user.id);
        prune();
        if (tickets.size >= 128) throw new AppError("Đang có nhiều lượt tải. Vui lòng thử lại sau.", 429);
        const token = randomBytes(32).toString("hex");
        tickets.set(tokenHash(token), { backupId: job.id, userId: actor.id, credentialVersion: actor.credentialVersion ?? null, expiresAt: Date.now() + TTL });
        res.cookie(COOKIE, token, { httpOnly: true, secure: req.secure, sameSite: req.secure ? "none" : "lax", maxAge: TTL,
            path: `/api/admin/backups/${job.id}/download` });
        res.json({ success: true, data: { filename: job.filename } });
    }));
    download.get("/:id/download", handle(async (req, res) => {
        prune();
        let raw;
        try { raw = getCookie(req.headers.cookie, COOKIE); } catch { /* Bad cookie. */ }
        const ticket = typeof raw === "string" && /^[a-f0-9]{64}$/.test(raw) && tickets.get(tokenHash(raw));
        if (!ticket || ticket.backupId !== req.params.id) throw new AppError("Lượt tải đã hết hạn. Vui lòng bấm Tải về trong Admin.", 401);
        const actor = await getActor(ticket.userId);
        if ((actor.credentialVersion ?? null) !== ticket.credentialVersion) throw new AppError("Phiên tải không còn hiệu lực.", 401);
        const done = service.beginDownload(req.params.id);
        try {
            const { file, job } = await service.archive(req.params.id);
            res.set({ "Cache-Control": "no-store, private", "X-Content-Type-Options": "nosniff" });
            res.once("close", done);
            res.once("finish", done);
            res.download(file, job.filename, (error) => {
                done();
                if (error && !res.headersSent) res.status(500).end();
            });
        } catch (error) { done(); throw error; }
    }));
    return { admin, download };
}
