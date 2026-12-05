import { Router, raw } from "express";
import { IMPORT_CHUNK_BYTES } from "./importFiles.js";

export function createImportRouter({ service, auth, authorize, getActor, authLimiter = (req, res, next) => next(), limiter = (req, res, next) => next() }) {
    const router = Router();
    router.use(authLimiter, auth, authorize("ADMIN"), limiter);
    router.use((req, res, next) => { res.set("Cache-Control", "no-store, private"); next(); });
    const handle = (work, status = 200) => async (req, res, next) => {
        try { res.status(status).json({ success: true, data: await work(req, await getActor(req.user.id)) }); }
        catch (error) { next(error); }
    };
    router.get("/", handle((req, actor) => service.status(actor)));
    router.post("/", handle((req, actor) => service.create(req.body || {}, actor), 201));
    router.put("/:id/chunks/:index", raw({ type: "application/octet-stream", limit: IMPORT_CHUNK_BYTES }),
        handle((req, actor) => service.chunk(req.params.id, /^\d+$/.test(req.params.index) ? Number(req.params.index) : NaN, req.body, actor)));
    router.post("/:id/prepare", handle((req, actor) => service.prepare(req.params.id, actor), 202));
    router.post("/:id/confirm", handle((req, actor) => service.confirm(req.params.id, req.body || {}, actor), 202));
    router.delete("/:id", handle((req, actor) => service.cancel(req.params.id, actor)));
    return router;
}
