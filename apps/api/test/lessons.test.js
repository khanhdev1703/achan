import test from "node:test";
import assert from "node:assert/strict";
import lessonService from "../src/modules/lessons/lesson.service.js";
import lessonRepository from "../src/modules/lessons/lesson.repository.js";
import courseRepository from "../src/modules/courses/course.repository.js";
import notificationService from "../src/modules/notifications/notification.service.js";
import storage from "../src/utils/storage/index.js";
import videoUtils from "../src/utils/video.js";
import { prisma } from "../src/config/database.js";

const course = { id: "course", teacherId: "teacher", isDelete: false };
const input = { courseId: course.id, teacherId: course.teacherId, title: "  Bài đọc  ", isFree: "true" };

function setup(t) {
    t.mock.method(courseRepository, "findById", async () => course);
    t.mock.method(lessonRepository, "findMaxOrderByCourse", async () => ({ _max: { order: 2 } }));
    t.mock.method(lessonRepository, "create", async (data) => ({ id: "lesson", ...data }));
    t.mock.method(notificationService, "notifyLessonAdded", async () => {});
    t.mock.method(storage, "upload", async () => ({ url: "/uploads/lessons/video.mp4" }));
    t.mock.method(storage, "remove", async () => {});
    t.mock.method(videoUtils, "getVideoDuration", async () => 120);
}

test("creates a lesson without video and skips media processing", async (t) => {
    setup(t);
    const lesson = await lessonService.createLesson(input);
    assert.equal(lesson.video, null);
    assert.equal(lesson.duration, null);
    assert.equal(lesson.title, "Bài đọc");
    assert.equal(lesson.order, 3);
    assert.equal(lesson.isFree, true);
    assert.equal(storage.upload.mock.callCount(), 0);
    assert.equal(videoUtils.getVideoDuration.mock.callCount(), 0);
    assert.equal(notificationService.notifyLessonAdded.mock.callCount(), 1);
});

test("still uploads optional video and records its duration", async (t) => {
    setup(t);
    const video = { path: "video.mp4" };
    const lesson = await lessonService.createLesson({ ...input, video });
    assert.equal(lesson.video, "/uploads/lessons/video.mp4");
    assert.equal(lesson.duration, 120);
    assert.deepEqual(storage.upload.mock.calls[0].arguments, [video, "lessons"]);
});

test("rejects missing titles and other teachers before creating a lesson", async (t) => {
    setup(t);
    await assert.rejects(lessonService.createLesson({ ...input, title: " " }), { statusCode: 400 });
    await assert.rejects(lessonService.createLesson({ ...input, teacherId: "other" }), { statusCode: 403 });
    assert.equal(lessonRepository.create.mock.callCount(), 0);
});

test("deletion checks ownership and cleans files only after database success", async (t) => {
    setup(t);
    const lesson = { id: "lesson", courseId: course.id, video: "/video.mp4", audio: "/uploads/listening/audio.mp3", documents: [{ url: "/doc.pdf" }] };
    t.mock.method(lessonRepository, "findById", async () => lesson);
    t.mock.method(lessonRepository, "delete", async () => { throw new Error("database failure"); });
    await assert.rejects(lessonService.deleteLesson({ lessonId: lesson.id, teacherId: "other" }), { statusCode: 403 });
    assert.equal(lessonRepository.delete.mock.callCount(), 0);
    await assert.rejects(lessonService.deleteLesson({ lessonId: lesson.id, teacherId: "teacher" }), /database failure/);
    assert.equal(storage.remove.mock.callCount(), 0);
    lessonRepository.delete.mock.mockImplementation(async () => lesson);
    await lessonService.deleteLesson({ lessonId: lesson.id, teacherId: "teacher" });
    assert.deepEqual(storage.remove.mock.calls.map((call) => call.arguments[0]), ["/video.mp4", "/uploads/listening/audio.mp3", "/doc.pdf"]);
});

// Model foreign-key restrictions and transaction rollback using a private draft.
function deletionDatabase(t, { failReorder = false, hasQuiz = true } = {}) {
    let state = { answers: hasQuiz ? ["answer"] : [], attempts: hasQuiz ? ["attempt"] : [], options: hasQuiz ? ["option"] : [], questions: hasQuiz ? ["question"] : [], quiz: hasQuiz, documents: ["doc"], progresses: ["progress"], lessons: [{ id: "lesson", courseId: "course", order: 1 }, { id: "next", courseId: "course", order: 2 }] };
    const originalTransaction = prisma.$transaction;
    t.after(() => { prisma.$transaction = originalTransaction; });
    prisma.$transaction = async (action) => {
        const draft = structuredClone(state);
        const clear = (key, dependents = []) => ({ deleteMany: async () => {
            for (const dependent of dependents) assert.equal(draft[dependent].length, 0);
            draft[key] = [];
        } });
        const result = await action({
            quizAnswer: { deleteMany: async ({ where }) => { assert.deepEqual(where.attemptId.in, ["attempt"]); draft.answers = []; } },
            quizAttempt: { ...clear("attempts", ["answers"]), findMany: async () => [{ id: "attempt" }] },
            questionOption: { deleteMany: async ({ where }) => { assert.deepEqual(where.questionId.in, ["question"]); draft.options = []; } },
            question: { ...clear("questions", ["options"]), findMany: async () => [{ id: "question" }] },
            quiz: {
                findUnique: async () => draft.quiz ? { id: "quiz" } : null,
                delete: async () => { assert.equal(draft.attempts.length + draft.questions.length, 0); draft.quiz = false; },
            },
            lessonDocument: clear("documents"),
            lessonProgress: clear("progresses"),
            lesson: {
                findUniqueOrThrow: async () => draft.lessons[0],
                delete: async () => {
                    assert.equal(draft.documents.length + draft.progresses.length, 0);
                    assert.equal(draft.quiz, false);
                    return draft.lessons.shift();
                },
                updateMany: async ({ where, data }) => {
                    assert.deepEqual(where, { courseId: "course", order: { gt: 1 } });
                    assert.deepEqual(data, { order: { decrement: 1 } });
                    if (failReorder) throw new Error("reorder failure");
                    draft.lessons[0].order -= 1;
                },
            },
        });
        state = draft;
        return result;
    };
    return () => state;
}

test("deletes all lesson relations and reorders remaining lessons in one transaction", async (t) => {
    const state = deletionDatabase(t);
    await lessonRepository.delete("lesson");
    assert.deepEqual(state(), { answers: [], attempts: [], options: [], questions: [], quiz: false, documents: [], progresses: [], lessons: [{ id: "next", courseId: "course", order: 1 }] });
});

test("deletes lessons without quizzes", async (t) => {
    const state = deletionDatabase(t, { hasQuiz: false });
    await lessonRepository.delete("lesson");
    assert.equal(state().lessons.length, 1);
    assert.equal(state().documents.length, 0);
});

test("rolls back relations and lesson deletion if reordering fails", async (t) => {
    const state = deletionDatabase(t, { failReorder: true });
    const before = structuredClone(state());
    await assert.rejects(lessonRepository.delete("lesson"), /reorder failure/);
    assert.deepEqual(state(), before);
});
