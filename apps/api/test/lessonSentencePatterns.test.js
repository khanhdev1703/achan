import test from "node:test";
import assert from "node:assert/strict";

import lessonSentencePatternService, {
    MAX_SENTENCE_PATTERNS,
} from "../src/modules/lessons/lessonSentencePattern.service.js";
import lessonSentencePatternRepository from "../src/modules/lessons/lessonSentencePattern.repository.js";
import lessonService from "../src/modules/lessons/lesson.service.js";
import lessonRepository from "../src/modules/lessons/lesson.repository.js";
import courseRepository from "../src/modules/courses/course.repository.js";
import storage from "../src/utils/storage/index.js";

const mockOwnedLesson = (t, { teacherId = "owner" } = {}) => {
    t.mock.method(lessonRepository, "findById", async () => ({
        id: "lesson",
        courseId: "course",
    }));
    t.mock.method(courseRepository, "findById", async () => ({
        id: "course",
        teacherId,
        isDelete: false,
    }));
};

const imageFile = (name) => ({
    originalname: name,
    mimetype: "image/png",
    buffer: Buffer.from("image"),
});

test("sentence patterns: từ chối khi không có ảnh", async (t) => {
    const upload = t.mock.method(storage, "upload", async () => {
        throw new Error("không được gọi");
    });

    await assert.rejects(
        lessonSentencePatternService.addSentencePatterns({
            lessonId: "lesson",
            teacherId: "owner",
            files: [],
        }),
        (error) => error.statusCode === 400
    );
    assert.equal(upload.mock.callCount(), 0);
});

test("sentence patterns: chỉ giáo viên sở hữu khóa học được thêm ảnh", async (t) => {
    mockOwnedLesson(t, { teacherId: "owner" });

    const upload = t.mock.method(storage, "upload", async () => {
        throw new Error("không được gọi");
    });

    await assert.rejects(
        lessonSentencePatternService.addSentencePatterns({
            lessonId: "lesson",
            teacherId: "other",
            files: [imageFile("a.png")],
        }),
        (error) => error.statusCode === 403
    );
    assert.equal(upload.mock.callCount(), 0);
});

test("sentence patterns: chặn vượt giới hạn ảnh mỗi bài", async (t) => {
    mockOwnedLesson(t);
    t.mock.method(
        lessonSentencePatternRepository,
        "countByLessonId",
        async () => MAX_SENTENCE_PATTERNS - 1
    );

    await assert.rejects(
        lessonSentencePatternService.addSentencePatterns({
            lessonId: "lesson",
            teacherId: "owner",
            files: [imageFile("a.png"), imageFile("b.png")],
        }),
        (error) => error.statusCode === 400
    );
});

test("sentence patterns: upload xong thì lưu đúng thứ tự và trả danh sách mới", async (t) => {
    mockOwnedLesson(t);

    const saved = [
        { id: "p1", lessonId: "lesson", url: "/uploads/sentence-patterns/1.png", order: 2 },
        { id: "p2", lessonId: "lesson", url: "/uploads/sentence-patterns/2.png", order: 3 },
    ];

    t.mock.method(lessonSentencePatternRepository, "countByLessonId", async () => 2);
    t.mock.method(lessonSentencePatternRepository, "findByLessonId", async () => saved);
    const upload = t.mock.method(storage, "upload", async (file) => ({
        url: `/uploads/sentence-patterns/${file.size ?? 0}${file.originalname}`,
    }));
    const createMany = t.mock.method(
        lessonSentencePatternRepository,
        "createMany",
        async () => []
    );

    const result = await lessonSentencePatternService.addSentencePatterns({
        lessonId: "lesson",
        teacherId: "owner",
        files: [imageFile("1.png"), imageFile("2.png")],
    });

    assert.deepEqual(result, saved);
    assert.equal(upload.mock.callCount(), 2);

    const entries = createMany.mock.calls[0].arguments[0];
    assert.deepEqual(entries.map((entry) => entry.order), [2, 3]);
    assert.deepEqual(entries.map((entry) => entry.name), ["1.png", "2.png"]);
    assert.ok(entries.every((entry) => entry.lessonId === "lesson"));
});

test("sentence patterns: upload lỗi giữa chừng thì xoá ảnh đã tải", async (t) => {
    mockOwnedLesson(t);
    t.mock.method(lessonSentencePatternRepository, "countByLessonId", async () => 0);

    let call = 0;
    t.mock.method(storage, "upload", async () => {
        call += 1;
        if (call === 1) {
            return { url: "/uploads/sentence-patterns/first.png" };
        }
        throw new Error("upload lỗi");
    });
    const remove = t.mock.method(storage, "remove", async () => {});

    await assert.rejects(
        lessonSentencePatternService.addSentencePatterns({
            lessonId: "lesson",
            teacherId: "owner",
            files: [imageFile("a.png"), imageFile("b.png")],
        }),
        /upload lỗi/
    );

    assert.deepEqual(remove.mock.calls[0].arguments, [
        "/uploads/sentence-patterns/first.png",
    ]);
});

test("sentence patterns: xoá ảnh của bài khác bị chặn", async (t) => {
    mockOwnedLesson(t);
    t.mock.method(
        lessonSentencePatternRepository,
        "findById",
        async () => ({ id: "p1", lessonId: "other-lesson", url: "/x.png" })
    );
    const remove = t.mock.method(storage, "remove", async () => {});

    await assert.rejects(
        lessonSentencePatternService.deleteSentencePattern({
            lessonId: "lesson",
            teacherId: "owner",
            patternId: "p1",
        }),
        (error) => error.statusCode === 404
    );
    assert.equal(remove.mock.callCount(), 0);
});

test("sentence patterns: xoá ảnh đúng bài thì xoá file và trả danh sách còn lại", async (t) => {
    mockOwnedLesson(t);
    t.mock.method(
        lessonSentencePatternRepository,
        "findById",
        async () => ({ id: "p1", lessonId: "lesson", url: "/uploads/sentence-patterns/1.png" })
    );
    const deleteById = t.mock.method(
        lessonSentencePatternRepository,
        "deleteById",
        async () => ({})
    );
    const remove = t.mock.method(storage, "remove", async () => {});
    const remaining = [{ id: "p2", lessonId: "lesson", url: "/2.png", order: 1 }];
    t.mock.method(lessonSentencePatternRepository, "findByLessonId", async () => remaining);

    const result = await lessonSentencePatternService.deleteSentencePattern({
        lessonId: "lesson",
        teacherId: "owner",
        patternId: "p1",
    });

    assert.deepEqual(result, remaining);
    assert.equal(deleteById.mock.callCount(), 1);
    assert.deepEqual(remove.mock.calls[0].arguments, ["/uploads/sentence-patterns/1.png"]);
});

test("sentence patterns: thứ tự phải là hoán vị đầy đủ của ảnh hiện có", async (t) => {
    mockOwnedLesson(t);
    t.mock.method(
        lessonSentencePatternRepository,
        "findByLessonId",
        async () => [{ id: "p1" }, { id: "p2" }]
    );
    const updateOrders = t.mock.method(
        lessonSentencePatternRepository,
        "updateOrders",
        async () => []
    );

    for (const ids of [["p1"], ["p1", "p1"], ["p1", "p9"], null]) {
        await assert.rejects(
            lessonSentencePatternService.reorderSentencePatterns({
                lessonId: "lesson",
                teacherId: "owner",
                ids,
            }),
            (error) => error.statusCode === 400
        );
    }
    assert.equal(updateOrders.mock.callCount(), 0);

    await lessonSentencePatternService.reorderSentencePatterns({
        lessonId: "lesson",
        teacherId: "owner",
        ids: ["p2", "p1"],
    });

    assert.deepEqual(updateOrders.mock.calls[0].arguments[0], [
        { id: "p2", order: 0 },
        { id: "p1", order: 1 },
    ]);
});

test("sentence patterns: API chi tiết ẩn mẫu câu khi học sinh không có quyền", async (t) => {
    const pattern = { id: "p1", url: "/uploads/sentence-patterns/1.png" };

    t.mock.method(lessonRepository, "findById", async () => ({
        id: "lesson",
        courseId: "course",
        isFree: true,
        vocabulary: [],
        sentencePatterns: [pattern],
    }));
    t.mock.method(courseRepository, "findById", async () => ({
        id: "course",
        teacherId: "owner",
        status: false,
        isDelete: false,
    }));

    const student = await lessonService.getLessonById({
        lessonId: "lesson",
        userId: "student",
        role: "STUDENT",
    });
    assert.deepEqual(student.sentencePatterns, []);

    const owner = await lessonService.getLessonById({
        lessonId: "lesson",
        userId: "owner",
        role: "TEACHER",
    });
    assert.deepEqual(owner.sentencePatterns, [pattern]);
});
