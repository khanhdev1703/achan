import storage from "../../utils/storage/index.js";
import decodeFilename from "../../utils/decodeFilename.js";
import lessonRepository from "./lesson.repository.js";
import courseRepository from "../courses/course.repository.js";
import lessonSentencePatternRepository from "./lessonSentencePattern.repository.js";

export const MAX_SENTENCE_PATTERNS = 30;

const fail = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const requireOwnedLesson = async (lessonId, teacherId) => {
    const lesson = await lessonRepository.findById(lessonId);
    const course =
        lesson &&
        (await courseRepository.findById(lesson.courseId));

    if (!course || course.isDelete) {
        throw fail("Không tìm thấy bài học.", 404);
    }

    if (course.teacherId !== teacherId) {
        throw fail(
            "Bạn không có quyền sửa mẫu câu của bài học này.",
            403
        );
    }

    return lesson;
};

// Thứ tự mới phải là hoán vị đầy đủ của các ảnh đang có.
const parseOrderIds = (input, existingIds) => {
    if (!Array.isArray(input) || input.length !== existingIds.length) {
        throw fail("Thứ tự ảnh mẫu câu không hợp lệ.", 400);
    }

    const ids = input.map((id) => (typeof id === "string" ? id.trim() : ""));

    if (new Set(ids).size !== ids.length) {
        throw fail("Thứ tự ảnh mẫu câu không hợp lệ.", 400);
    }

    const knownIds = new Set(existingIds);

    if (ids.some((id) => !knownIds.has(id))) {
        throw fail("Thứ tự ảnh mẫu câu không hợp lệ.", 400);
    }

    return ids;
};

const removeFiles = async (urls) => {
    for (const url of urls) {
        try {
            await storage.remove(url);
        } catch (error) {
            console.error(
                "Không thể xóa ảnh mẫu câu:",
                error
            );
        }
    }
};

const lessonSentencePatternService = {
    async addSentencePatterns({
        lessonId,
        teacherId,
        files,
    }) {
        if (!Array.isArray(files) || files.length === 0) {
            throw fail("Vui lòng chọn ảnh mẫu câu.", 400);
        }

        await requireOwnedLesson(lessonId, teacherId);

        const existingCount =
            await lessonSentencePatternRepository.countByLessonId(
                lessonId
            );

        if (
            existingCount + files.length >
            MAX_SENTENCE_PATTERNS
        ) {
            throw fail(
                `Mỗi bài hỗ trợ tối đa ${MAX_SENTENCE_PATTERNS} ảnh mẫu câu.`,
                400
            );
        }

        const uploaded = [];

        try {
            for (const file of files) {
                const item = await storage.upload(
                    file,
                    "sentence-patterns"
                );

                uploaded.push({
                    url: item.url,
                    name: decodeFilename(file.originalname),
                });
            }

            await lessonSentencePatternRepository.createMany(
                uploaded.map((item, index) => ({
                    lessonId,
                    name: item.name,
                    url: item.url,
                    order: existingCount + index,
                }))
            );
        } catch (error) {
            await removeFiles(uploaded.map((item) => item.url));
            throw error;
        }

        return lessonSentencePatternRepository.findByLessonId(
            lessonId
        );
    },

    async deleteSentencePattern({
        lessonId,
        teacherId,
        patternId,
    }) {
        await requireOwnedLesson(lessonId, teacherId);

        const pattern =
            await lessonSentencePatternRepository.findById(
                patternId
            );

        if (!pattern || pattern.lessonId !== lessonId) {
            throw fail("Không tìm thấy ảnh mẫu câu.", 404);
        }

        await lessonSentencePatternRepository.deleteById(
            patternId
        );
        await removeFiles([pattern.url]);

        return lessonSentencePatternRepository.findByLessonId(
            lessonId
        );
    },

    async reorderSentencePatterns({
        lessonId,
        teacherId,
        ids,
    }) {
        await requireOwnedLesson(lessonId, teacherId);

        const existing =
            await lessonSentencePatternRepository.findByLessonId(
                lessonId
            );

        const orderedIds = parseOrderIds(
            ids,
            existing.map((pattern) => pattern.id)
        );

        await lessonSentencePatternRepository.updateOrders(
            orderedIds.map((id, index) => ({
                id,
                order: index,
            }))
        );

        return lessonSentencePatternRepository.findByLessonId(
            lessonId
        );
    },
};

export default lessonSentencePatternService;
