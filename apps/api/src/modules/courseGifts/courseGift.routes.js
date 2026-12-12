import { constants } from "node:fs";
import { copyFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { Router } from "express";
import auth from "../../middlewares/auth.js";
import authorize from "../../middlewares/authorize.js";
import { giftUpload } from "../../middlewares/upload.js";
import AppError from "../../utils/appError.js";
import courseGifts, { validateGift } from "./courseGift.service.js";

const router = Router();
const giftDirectory = path.resolve("uploads", "course-gifts");
const parseFile = giftUpload.single("file");
const data = (res, value, status = 200) => res.status(status).json({ success: true, data: value });
const storedPath = (key) => typeof key === "string" && /^[a-f0-9-]{36}$/i.test(key)
    ? path.join(giftDirectory, key)
    : null;
const removeFile = async (filename) => {
    if (filename) await rm(filename, { force: true }).catch(console.error);
};

router.use(auth, (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    next();
});

router.get("/courses/:courseId/preview", authorize("STUDENT"), async (req, res) =>
    data(res, await courseGifts.preview(req.params.courseId)));

router.get("/courses/:courseId/received", authorize("STUDENT"), async (req, res) =>
    data(res, await courseGifts.received(req.params.courseId, req.user.id)));

router.get("/courses/:courseId/manage", authorize("TEACHER"), async (req, res) =>
    data(res, await courseGifts.manage(req.params.courseId, req.user.id)));

async function assertOwner(req, res, next) {
    await courseGifts.assertOwner(req.params.courseId, req.user.id);
    next();
}

function readUpload(req, res, next) {
    parseFile(req, res, (error) => {
        if (!error) return next();
        return next(new AppError(
            error.code === "LIMIT_FILE_SIZE" ? "Tệp quà tặng tối đa 20 MB." : "Không thể đọc tệp quà tặng.",
            400,
        ));
    });
}

async function saveUpload(req, save, options) {
    let uploadedPath;
    let result;
    try {
        const input = validateGift({ ...req.body, file: req.file }, options);
        if (req.file) {
            await mkdir(giftDirectory, { recursive: true });
            const destination = storedPath(input.payload.key);
            await copyFile(req.file.path, destination, constants.COPYFILE_EXCL);
            uploadedPath = destination;
        }
        result = await save(input);
        return result;
    } finally {
        await Promise.all([
            removeFile(req.file?.path),
            removeFile(!result || result.created === false ? uploadedPath : storedPath(result.discardedKey)),
        ]);
    }
}

router.post("/courses/:courseId/manage", authorize("TEACHER"), assertOwner, readUpload, async (req, res) => {
    const result = await saveUpload(req, (input) => courseGifts.publish(req.params.courseId, req.user.id, input));
    return data(res, result.gift, result.created ? 201 : 200);
});

router.patch("/courses/:courseId/manage/:giftId", authorize("TEACHER"), assertOwner, readUpload, async (req, res) => {
    const { courseId, giftId } = req.params;
    const result = await saveUpload(req, (input) => courseGifts.update(courseId, giftId, req.user.id, input), { editing: true });
    return data(res, result.gift);
});

router.delete("/courses/:courseId/manage/:giftId", authorize("TEACHER"), async (req, res) => {
    const { courseId, giftId } = req.params;
    const key = await courseGifts.remove(courseId, giftId, req.user.id);
    await removeFile(storedPath(key));
    return res.status(204).end();
});

router.patch("/courses/:courseId/manage/:giftId/stop", authorize("TEACHER"), async (req, res) => {
    await courseGifts.stop(req.params.courseId, req.params.giftId, req.user.id);
    return res.status(204).end();
});

router.get("/:giftId/download", authorize("STUDENT"), async (req, res, next) => {
    const { key, filename } = await courseGifts.file(req.params.giftId, req.user.id);
    const filePath = storedPath(key);
    if (!filePath) {
        throw new AppError("Không tìm thấy tệp quà tặng.", 404);
    }
    res.download(filePath, filename, {
        headers: { "Content-Type": "application/octet-stream", "Cache-Control": "private, no-store" },
    }, (error) => {
        if (!error) return;
        next(error.statusCode === 404 && !res.headersSent
            ? new AppError("Không tìm thấy tệp quà tặng.", 404)
            : error);
    });
});

export default router;
