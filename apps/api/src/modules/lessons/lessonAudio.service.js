import ffmpeg from "fluent-ffmpeg";
import ffprobe from "ffprobe-static";
import lessonRepository from "./lesson.repository.js";
import courseRepository from "../courses/course.repository.js";
import storage from "../../utils/storage/index.js";
import decodeFilename from "../../utils/decodeFilename.js";
import AppError from "../../utils/appError.js";

ffmpeg.setFfprobePath(ffprobe.path);

export const inspectMp3 = (filePath) => new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (error, metadata) => {
        const streams = metadata?.streams ?? [];
        if (error || !streams.some((stream) => stream.codec_type === "audio" && stream.codec_name === "mp3") ||
            streams.some((stream) => stream.codec_type === "audio" && stream.codec_name !== "mp3") ||
            !metadata?.format?.format_name?.split(",").includes("mp3")) {
            reject(new AppError("File không phải âm thanh MP3 hợp lệ.", 400));
            return;
        }
        resolve();
    });
});

const removeFile = async (url) => {
    if (!url) return;
    try { await storage.remove(url); }
    catch (error) { console.error("Không thể xóa file luyện nghe:", error); }
};

const lessonAudioService = {
    inspectMp3,

    async save({ lessonId, teacherId, file, remove = false }) {
        const lesson = await lessonRepository.findById(lessonId);
        const course = lesson && await courseRepository.findById(lesson.courseId);
        if (!course || course.isDelete) throw new AppError("Không tìm thấy bài học.", 404);
        if (course.teacherId !== teacherId) throw new AppError("Bạn không có quyền sửa file nghe của bài học này.", 403);
        if (!remove && !file) throw new AppError("Vui lòng chọn một file MP3.", 400);

        let uploaded;
        let data;
        try {
            if (!remove) {
                await lessonAudioService.inspectMp3(file.path);
                uploaded = await storage.upload(file, "listening");
            }
            data = {
                audio: uploaded?.url ?? null,
                audioName: remove ? null : decodeFilename(file.originalname),
            };
            const result = await lessonRepository.replaceAudio(lessonId, lesson.audio, data);
            if (result.count !== 1) {
                throw new AppError("File nghe vừa thay đổi. Vui lòng tải lại bài học và thử lại.", 409);
            }
        } catch (error) {
            await removeFile(uploaded?.url);
            throw error;
        }
        await removeFile(lesson.audio);
        return { id: lessonId, ...data };
    },
};

export default lessonAudioService;
