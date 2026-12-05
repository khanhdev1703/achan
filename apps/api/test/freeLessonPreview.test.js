import test from "node:test";
import assert from "node:assert/strict";
import learningService from "../src/modules/learning/learning.service.js";
import learningRepository from "../src/modules/learning/learning.repository.js";
import quizService from "../src/modules/quizzes/quiz.service.js";
import quizRepository from "../src/modules/quizzes/quiz.repository.js";

const args = { lessonId: "free", courseId: "course", studentId: "student" };
const submissionId = "abcdef0123456789abcdef01";

const setup = (t, enrollment = null) => {
    const course = { id: "course", status: true, isDelete: false };
    const lesson = {
        id: "free", courseId: course.id, course, isFree: true,
        video: "/uploads/lessons/free.mp4", duration: 100,
        audio: "/uploads/listening/free.mp3", audioName: "Bài nghe.mp3",
        vocabulary: [{ id: "word", lao: "ດີ", vietnamese: "Tốt" }],
        documents: [{ id: "document" }], sentencePatterns: [{ id: "pattern" }],
        quiz: { id: "quiz", isPublished: true, passingScore: 70, _count: { questions: 1 } },
    };
    const quiz = {
        id: "quiz", lessonId: lesson.id, isPublished: true, passingScore: 70,
        questions: [{ id: "question", content: "Câu hỏi", order: 1, explanation: "Giải thích", options: [
            { id: "correct", content: "Đúng", isCorrect: true },
            { id: "wrong", content: "Sai", isCorrect: false },
        ] }],
    };
    t.mock.method(learningRepository, "findCourseById", async () => course);
    t.mock.method(learningRepository, "findLessonById", async () => lesson);
    t.mock.method(learningRepository, "findEnrollment", async () => enrollment);
    t.mock.method(learningRepository, "findLessonsByCourseId", async () => [lesson, {
        ...lesson, id: "paid", isFree: false, video: "/paid.mp4",
    }]);
    t.mock.method(quizRepository, "findByLessonId", async () => quiz);

    // Preview must not even read old learning history or touch write paths.
    const history = [
        [learningRepository, "findLessonProgress"],
        [learningRepository, "findLessonProgressByCourse"],
        [learningRepository, "findQuizAttemptScores"],
        [quizRepository, "findBestScore"],
        [quizRepository, "countSubmittedAttempts"],
        [quizRepository, "findAttemptById"],
    ].map(([object, key]) => t.mock.method(object, key, async () => {
        throw new Error(`Unexpected preview history read: ${key}`);
    }));
    const writes = [
        [learningRepository, "createLessonProgress"],
        [learningRepository, "updateLessonProgress"],
        [learningRepository, "recordStudyActivity"],
        [quizRepository, "createSubmittedAttempt"],
    ].map(([object, key]) => t.mock.method(object, key, async () => {
        throw new Error(`Unexpected preview write: ${key}`);
    }));
    return { course, lesson, quiz, history, writes };
};

for (const state of ["unregistered", "pending", "expired"]) {
    test(`free preview (${state}): full content and quiz results without saved history`, async (t) => {
        // Pending enrollment requests have no enrollment until approved.
        const enrollment = state === "expired" ? { expiresAt: new Date(0) } : null;
        const { lesson, history, writes } = setup(t, enrollment);
        const result = await learningService.getCourseForLearning(args);
        assert.equal(result.isPreview, true);
        assert.equal(result.enrollment, null);
        assert.equal(result.enrollmentExpired, state === "expired");
        const [free, paid] = result.lessons;
        assert.equal(free.isLocked, false);
        assert.equal(free.video, lesson.video);
        assert.equal(free.audio, lesson.audio);
        assert.equal(free.audioName, lesson.audioName);
        assert.deepEqual(free.vocabulary, lesson.vocabulary);
        assert.deepEqual(free.documents, lesson.documents);
        assert.deepEqual(free.sentencePatterns, lesson.sentencePatterns);
        assert.equal(free.isCompleted, false);
        assert.equal(free.quiz.bestScore, null);
        assert.equal(paid.isLocked, true);
        assert.equal(paid.video, null);
        assert.equal(paid.audio, null);
        assert.equal(paid.audioName, null);
        assert.deepEqual(paid.documents, []);
        assert.deepEqual(paid.vocabulary, []);
        assert.deepEqual(paid.sentencePatterns, []);

        assert.equal(await learningService.accessLesson(args), null);
        assert.equal(await learningService.addLessonTime({ ...args, seconds: 60 }), null);
        assert.equal(await learningService.updateVideoProgress({ ...args, positionSeconds: 95, durationSeconds: 100 }), null);
        assert.equal(await learningService.markReadingComplete(args), null);
        assert.equal(await learningService.refreshLessonCompletion(args), null);
        const progress = await learningService.getLessonProgress(args);
        assert.equal(progress.isCompleted, false);
        assert.equal(progress.lastAccessedAt, null);

        const opened = await quizService.getQuizForStudent(args);
        assert.equal(opened.bestScore, null);
        assert.equal(opened.attemptCount, 0);
        assert.equal(opened.quiz.questions[0].options[0].isCorrect, undefined);
        for (const [answers, score] of [
            [[{ questionId: "question", selectedOptionId: "correct" }], 100],
            [[{ questionId: "question", selectedOptionId: "wrong" }], 0],
            [[], 0],
        ]) {
            const graded = await quizService.submitAttempt({ ...args, submissionId, answers });
            assert.equal(graded.score, score);
            assert.equal(graded.answers[0].correctContent, "Đúng");
            assert.equal(graded.answers[0].explanation, "Giải thích");
            assert.equal(graded.lessonCompletion, null);
        }
        for (const method of [...history, ...writes]) assert.equal(method.mock.callCount(), 0);
    });
}

test("free preview: paid lessons and closed/deleted courses cannot be studied or submitted", async (t) => {
    const { lesson, course, writes } = setup(t);
    const calls = [
        () => learningService.accessLesson(args),
        () => learningService.addLessonTime({ ...args, seconds: 60 }),
        () => learningService.updateVideoProgress(args),
        () => learningService.markReadingComplete(args),
        () => learningService.getLessonProgress(args),
        () => quizService.getQuizForStudent(args),
        () => quizService.submitAttempt({ ...args, submissionId, answers: [] }),
    ];
    for (const state of ["paid", "closed", "deleted"]) {
        lesson.isFree = state !== "paid";
        course.status = state !== "closed";
        course.isDelete = state === "deleted";
        for (const call of calls) await assert.rejects(call(), error => [403, 404].includes(error.statusCode));
    }
    for (const method of writes) assert.equal(method.mock.callCount(), 0);
});

test("free preview: unpublished quizzes and invalid answers are rejected without writes", async (t) => {
    const { quiz, writes } = setup(t);
    for (const answers of [undefined, [{ questionId: "other", selectedOptionId: "correct" }], [
        { questionId: "question", selectedOptionId: "correct" },
        { questionId: "question", selectedOptionId: "wrong" },
    ]]) {
        await assert.rejects(quizService.submitAttempt({ ...args, submissionId, answers }), error => error.statusCode === 400);
    }
    quiz.isPublished = false;
    await assert.rejects(quizService.getQuizForStudent(args), error => error.statusCode === 404);
    await assert.rejects(quizService.submitAttempt({ ...args, submissionId, answers: [] }), error => error.statusCode === 409);
    for (const method of writes) assert.equal(method.mock.callCount(), 0);
});

test("active enrollment retains saved progress and quiz submissions for free lessons", async (t) => {
    setup(t, { expiresAt: new Date(Date.now() + 86400000) });
    const access = await learningService.assertLessonAccess(args);
    assert.equal(access.isPreview, false);
    learningRepository.findLessonProgress.mock.mockImplementation(async () => null);
    learningRepository.createLessonProgress.mock.mockImplementation(async data => data);
    await learningService.accessLesson(args);
    assert.equal(learningRepository.createLessonProgress.mock.callCount(), 1);
    quizRepository.findAttemptById.mock.mockImplementation(async () => null);
    quizRepository.createSubmittedAttempt.mock.mockImplementation(async data => ({ ...data, id: submissionId }));
    learningRepository.recordStudyActivity.mock.mockImplementation(async () => ({}));
    const completion = t.mock.method(learningService, "refreshLessonCompletion", async () => null);
    await quizService.submitAttempt({ ...args, submissionId, answers: [{ questionId: "question", selectedOptionId: "correct" }] });
    assert.equal(quizRepository.createSubmittedAttempt.mock.callCount(), 1);
    assert.equal(learningRepository.recordStudyActivity.mock.callCount(), 1);
    assert.equal(completion.mock.callCount(), 1);
});
