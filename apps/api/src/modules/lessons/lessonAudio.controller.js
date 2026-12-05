import fs from "node:fs/promises";
import lessonAudioService from "./lessonAudio.service.js";

const save = async (req, res, next) => {
    try {
        const data = await lessonAudioService.save({
            lessonId: req.params.id,
            teacherId: req.user.id,
            file: req.file,
            remove: req.method === "DELETE",
        });
        res.json({ success: true, message: "Đã cập nhật file luyện nghe.", data });
    } catch (error) {
        next(error);
    } finally {
        if (req.file?.path) {
            await fs.unlink(req.file.path).catch((error) => {
                if (error.code !== "ENOENT") console.error("Không thể xóa file MP3 tạm:", error);
            });
        }
    }
};

export default { save };
