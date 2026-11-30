import test from "node:test";
import assert from "node:assert/strict";
import { parseLessonVocabulary } from "../src/modules/lessons/lessonVocabulary.js";
import lessonService from "../src/modules/lessons/lesson.service.js";
import lessonRepository from "../src/modules/lessons/lesson.repository.js";
import courseRepository from "../src/modules/courses/course.repository.js";

const word = { id: "word-1", lao: "ບ້ານເກີດ", vietnamese: "Quê quán", phonetic: "Bạn cợt" };

test("vocabulary: giữ thứ tự và dấu tiếng Lào khi chuẩn hóa 20 từ", () => {
    const input = Array.from({ length: 20 }, (_, index) => ({ ...word, id: `word-${index}`, vietnamese: ` Từ ${index} `, extra: "ignored" }));
    const result = parseLessonVocabulary(JSON.stringify(input));
    assert.equal(result.length, 20);
    assert.deepEqual(result.map((entry) => entry.vietnamese), input.map((entry) => entry.vietnamese.trim()));
    assert.equal(result[0].lao, word.lao);
    assert.equal("extra" in result[0], false);
});

test("vocabulary: cho phép xóa hết và bỏ trống phiên âm", () => {
    assert.deepEqual(parseLessonVocabulary([]), []);
    const result = parseLessonVocabulary([{ lao: word.lao, vietnamese: word.vietnamese }]);
    assert.equal(result[0].phonetic, "");
    assert.ok(result[0].id);
});

test("vocabulary: từ chối dữ liệu hỏng, thiếu trường, quá dài và trùng ID", () => {
    for (const input of [undefined, null, {}, "bad-json", [null], [{ ...word, lao: " " }], [{ ...word, vietnamese: 42 }], [{ ...word, phonetic: "a".repeat(301) }], [word, word], Array(201).fill(word)]) {
        assert.throws(() => parseLessonVocabulary(input), (error) => error.statusCode === 400);
    }
});

test("vocabulary: chỉ chủ khóa học được sửa và chỉ cập nhật trường từ vựng", async (t) => {
    t.mock.method(lessonRepository, "findById", async () => ({ id: "lesson", courseId: "course" }));
    t.mock.method(courseRepository, "findById", async () => ({ teacherId: "owner", isDelete: false }));
    const update = t.mock.method(lessonRepository, "update", async (id, data) => ({ id, ...data }));
    await assert.rejects(lessonService.updateVocabulary({ lessonId: "lesson", teacherId: "other", vocabulary: [word] }), (error) => error.statusCode === 403);
    assert.equal(update.mock.callCount(), 0);
    await assert.rejects(lessonService.updateVocabulary({ lessonId: "lesson", teacherId: "owner" }), (error) => error.statusCode === 400);
    assert.equal(update.mock.callCount(), 0);
    const saved = await lessonService.updateVocabulary({ lessonId: "lesson", teacherId: "owner", vocabulary: [word] });
    assert.deepEqual(saved.vocabulary, [word]);
    assert.deepEqual(Object.keys(update.mock.calls[0].arguments[1]), ["vocabulary"]);
});

test("vocabulary: không sửa bài đã bị xóa hoặc không tồn tại", async (t) => {
    t.mock.method(lessonRepository, "findById", async () => null);
    await assert.rejects(lessonService.updateVocabulary({ lessonId: "missing", teacherId: "owner", vocabulary: [] }), (error) => error.statusCode === 404);
});

test("vocabulary: API chi tiết ẩn từ vựng khi khóa đóng với học sinh", async (t) => {
    t.mock.method(lessonRepository, "findById", async () => ({ id: "lesson", courseId: "course", isFree: true, vocabulary: [word] }));
    t.mock.method(courseRepository, "findById", async () => ({ id: "course", teacherId: "owner", status: false, isDelete: false }));
    const student = await lessonService.getLessonById({ lessonId: "lesson", userId: "student", role: "STUDENT" });
    assert.deepEqual(student.vocabulary, []);
    const owner = await lessonService.getLessonById({ lessonId: "lesson", userId: "owner", role: "TEACHER" });
    assert.deepEqual(owner.vocabulary, [word]);
});
