import test from "node:test";
import assert from "node:assert/strict";
import quizService from "../src/modules/quizzes/quiz.service.js";
import quizRepository from "../src/modules/quizzes/quiz.repository.js";
import learningService from "../src/modules/learning/learning.service.js";
import { prisma } from "../src/config/database.js";

const submissionId = "abcdef0123456789abcdef01";
const submitArgs = { lessonId: "lesson", studentId: "student", submissionId };

const setup = (t, overrides = {}) => {
    const quiz = {
        id: "quiz", lessonId: "lesson", isPublished: true, passingScore: 60,
        questions: [1, 2, 3].map((number) => ({
            id: `q${number}`, order: number, content: `Question ${number}`, explanation: "Explanation",
            options: [
                { id: `correct${number}`, content: "Correct", isCorrect: true },
                { id: `wrong${number}`, content: "Wrong", isCorrect: false },
            ],
        })),
    };
    const attempt = {
        id: submissionId, studentId: "student", quizId: "quiz", submittedAt: new Date(),
        startedAt: new Date(), answers: [{ questionId: "q2", selectedOptionId: "correct2", isCorrect: true }],
        ...overrides,
    };
    t.mock.method(quizRepository, "findAttemptById", async () => Object.keys(overrides).length ? attempt : null);
    t.mock.method(quizRepository, "findByLessonId", async () => quiz);
    const access = t.mock.method(learningService, "assertLessonAccess", async () => ({}));
    const completion = t.mock.method(learningService, "refreshLessonCompletion", async () => ({ isCompleted: true }));
    t.mock.method(learningService, "recordStudyActivity", async () => ({}));
    const submit = t.mock.method(quizRepository, "createSubmittedAttempt", async (data) => ({ ...attempt, ...data }));
    return { quiz, attempt, access, completion, submit };
};

test("submit: chấm toàn bộ đáp án trong yêu cầu nộp và ghi nhận hoàn thành", async (t) => {
    const fixture = setup(t);
    const result = await quizService.submitAttempt({ ...submitArgs, answers: [
        { questionId: "q1", selectedOptionId: "correct1" },
        { questionId: "q2", selectedOptionId: "correct2" },
        { questionId: "q3", selectedOptionId: "wrong3", isCorrect: true },
    ] });
    assert.equal(result.score, 67);
    assert.equal(result.correctCount, 2);
    assert.equal(result.answers[2].isCorrect, false);
    assert.equal(result.answers[2].selectedContent, "Wrong");
    assert.equal(fixture.submit.mock.callCount(), 1);
    assert.equal(fixture.completion.mock.callCount(), 1);
    assert.equal(result.lessonCompletion.isCompleted, true);
});

test("submit: câu bỏ trống tính sai, không dùng đáp án nháp cũ trên server", async (t) => {
    const fixture = setup(t);
    const result = await quizService.submitAttempt({ ...submitArgs, answers: [
        { questionId: "q1", selectedOptionId: "correct1" },
    ] });
    assert.equal(result.score, 33);
    assert.equal(result.answers.length, 3);
    assert.equal(result.answers[1].selectedOptionId, null);
    assert.equal(result.answers[1].isCorrect, false);
    assert.equal(fixture.completion.mock.callCount(), 0);
});

test("submit: nộp không chọn câu nào vẫn lưu đủ câu để xem lại", async (t) => {
    setup(t);
    const result = await quizService.submitAttempt({ ...submitArgs, answers: [] });
    assert.equal(result.score, 0);
    assert.ok(result.answers.every((answer) => answer.selectedOptionId === null));
});

test("submit: từ chối payload thiếu, trùng câu, sai đề hoặc sai lựa chọn trước khi ghi", async (t) => {
    const fixture = setup(t);
    for (const answers of [undefined, {}, [null], [{ questionId: "other", selectedOptionId: "correct1" }], [{ questionId: "q1", selectedOptionId: "correct2" }], [{ questionId: "q1", selectedOptionId: "correct1" }, { questionId: "q1", selectedOptionId: "wrong1" }]]) {
        await assert.rejects(quizService.submitAttempt({ ...submitArgs, answers }), (error) => error.statusCode === 400);
    }
    assert.equal(fixture.submit.mock.callCount(), 0);
});

test("submit: bài mất quyền truy cập không tạo lượt làm", async (t) => {
    const fixture = setup(t);
    fixture.access.mock.mockImplementation(async () => { throw Object.assign(new Error("Expired"), { statusCode: 403 }); });
    await assert.rejects(quizService.submitAttempt({ ...submitArgs, answers: [] }), (error) => error.statusCode === 403);
    assert.equal(fixture.submit.mock.callCount(), 0);
});

test("submit: gửi lại lượt đã nộp trả kết quả cũ, không chấm hoặc ghi lại", async (t) => {
    const fixture = setup(t, { submittedAt: new Date(), score: 100, correctCount: 3, totalQuestions: 3 });
    const result = await quizService.submitAttempt({ ...submitArgs, answers: [] });
    assert.equal(result.score, 100);
    assert.equal(fixture.submit.mock.callCount(), 0);
});

test("submit: không ghi khi giáo viên đã ẩn đề", async (t) => {
    const fixture = setup(t);
    fixture.quiz.isPublished = false;
    await assert.rejects(quizService.submitAttempt({ ...submitArgs, answers: [] }), (error) => error.statusCode === 409);
    assert.equal(fixture.submit.mock.callCount(), 0);
});

test("mở đề nhiều lần chỉ đọc, không tạo lượt làm hoặc ghi ngày học", async (t) => {
    const { quiz } = setup(t);
    t.mock.method(quizRepository, "findBestScore", async () => null);
    t.mock.method(quizRepository, "countSubmittedAttempts", async () => 0);
    for (let index = 0; index < 3; index += 1) {
        const result = await quizService.getQuizForStudent(submitArgs);
        assert.equal(result.quiz.id, quiz.id);
        assert.equal(result.attemptCount, 0);
        assert.equal(result.inProgressAttempt, undefined);
        assert.equal(result.quiz.questions[0].options[0].isCorrect, undefined);
    }
    assert.equal(quizRepository.createSubmittedAttempt.mock.callCount(), 0);
    assert.equal(learningService.recordStudyActivity.mock.callCount(), 0);
});

test("mở đề có Đảo: xáo thứ tự câu hỏi và đáp án, giữ nguyên nội dung", async (t) => {
    const { quiz } = setup(t);
    quiz.isShuffled = true;
    t.mock.method(quizRepository, "findBestScore", async () => null);
    t.mock.method(quizRepository, "countSubmittedAttempts", async () => 0);
    const random = t.mock.method(Math, "random", () => 0);

    const result = await quizService.getQuizForStudent(submitArgs);

    assert.deepEqual(
        result.quiz.questions.map((question) => question.id),
        ["q2", "q3", "q1"]
    );
    assert.deepEqual(
        result.quiz.questions[0].options.map((option) => option.id),
        ["wrong2", "correct2"]
    );
    assert.equal(
        result.quiz.questions[0].options[0].isCorrect,
        undefined
    );
    assert.ok(random.mock.callCount() > 0);
});

test("mở đề không Đảo: giữ nguyên thứ tự câu hỏi và đáp án", async (t) => {
    const { quiz } = setup(t);
    quiz.isShuffled = false;
    t.mock.method(quizRepository, "findBestScore", async () => null);
    t.mock.method(quizRepository, "countSubmittedAttempts", async () => 0);

    const result = await quizService.getQuizForStudent(submitArgs);

    assert.deepEqual(
        result.quiz.questions.map((question) => question.id),
        ["q1", "q2", "q3"]
    );
    assert.deepEqual(
        result.quiz.questions[0].options.map((option) => option.id),
        ["correct1", "wrong1"]
    );
});

test("submit: mã nộp thiếu hoặc sai không tạo lượt làm", async (t) => {
    const fixture = setup(t);
    for (const value of [undefined, null, "", "attempt", "g".repeat(24)]) {
        await assert.rejects(quizService.submitAttempt({ ...submitArgs, submissionId: value, answers: [] }), (error) => error.statusCode === 400);
    }
    assert.equal(fixture.submit.mock.callCount(), 0);
});

test("submit: không dùng lại mã của người khác, đề khác hoặc bản nháp cũ", async (t) => {
    const fixture = setup(t, { studentId: "other" });
    await assert.rejects(quizService.submitAttempt({ ...submitArgs, answers: [] }), (error) => error.statusCode === 403);
    fixture.attempt.studentId = "student";
    fixture.attempt.quizId = "other-quiz";
    await assert.rejects(quizService.submitAttempt({ ...submitArgs, answers: [] }), (error) => error.statusCode === 409);
    fixture.attempt.quizId = "quiz";
    fixture.attempt.submittedAt = null;
    await assert.rejects(quizService.submitAttempt({ ...submitArgs, answers: [] }), (error) => error.statusCode === 409);
    assert.equal(fixture.submit.mock.callCount(), 0);
});

test("repository: tạo lượt đã nộp cùng tất cả đáp án trong một nested write", async (t) => {
    const original = prisma.quizAttempt.create;
    t.after(() => { prisma.quizAttempt.create = original; });
    const answers = [{ questionId: "q1", isCorrect: true }];
    const submittedAt = new Date();
    prisma.quizAttempt.create = async ({ data }) => {
        assert.equal(data.id, submissionId);
        assert.equal(data.startedAt, submittedAt);
        assert.equal(data.submittedAt, submittedAt);
        assert.equal(data.score, 100);
        assert.deepEqual(data.answers, { create: answers });
        throw new Error("Write failed");
    };
    await assert.rejects(quizRepository.createSubmittedAttempt({ attemptId: submissionId, quizId: "quiz", studentId: "student", answers, submittedAt, score: 100 }), /Write failed/);
});

test("repository: hai yêu cầu cùng mã trả kết quả đã nộp, không ghi trùng", async (t) => {
    const original = prisma.quizAttempt.create;
    t.after(() => { prisma.quizAttempt.create = original; });
    prisma.quizAttempt.create = async () => { throw Object.assign(new Error("duplicate"), { code: "P2002" }); };
    const saved = { id: submissionId, studentId: "student", quizId: "quiz", score: 67, submittedAt: new Date(), answers: [] };
    t.mock.method(quizRepository, "findAttemptById", async () => saved);
    const args = { attemptId: submissionId, quizId: "quiz", studentId: "student", answers: [] };
    assert.equal((await quizRepository.createSubmittedAttempt(args)).score, 67);
    await assert.rejects(quizRepository.createSubmittedAttempt({ ...args, studentId: "other" }), (error) => error.code === "P2002");
});
