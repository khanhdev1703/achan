import test from "node:test";
import assert from "node:assert/strict";
import enrollmentService from "../src/modules/enrollments/enrollment.service.js";
import enrollmentRepository from "../src/modules/enrollments/enrollment.repository.js";
import courseRepository from "../src/modules/courses/course.repository.js";
import learningRepository from "../src/modules/learning/learning.repository.js";

const courseId = "000000000000000000000001";
const enrollmentId = "000000000000000000000002";
const teacherId = "owner";
const studentId = "learner";

test("only the course owner can inspect an enrollment belonging to that course", async (t) => {
    t.mock.method(courseRepository, "findById", async () => ({ teacherId }));
    const findEnrollment = t.mock.method(enrollmentRepository, "findById", async () => ({
        courseId: "000000000000000000000003",
        studentId,
    }));
    const readProgress = t.mock.method(enrollmentRepository, "findLessonProgress");

    await assert.rejects(
        enrollmentService.getEnrollmentsByCourse({ courseId, teacherId: "another", includeProgress: true }),
        { statusCode: 403 },
    );
    await assert.rejects(
        enrollmentService.getStudentProgress({ courseId, enrollmentId, teacherId: "another" }),
        { statusCode: 403 },
    );
    assert.equal(findEnrollment.mock.callCount(), 0);
    await assert.rejects(
        enrollmentService.getStudentProgress({ courseId, enrollmentId, teacherId }),
        { statusCode: 404 },
    );
    assert.equal(readProgress.mock.callCount(), 0);
});

test("course summaries keep each learner's activity separate and do not complete an empty course", async (t) => {
    t.mock.method(courseRepository, "findById", async () => ({ teacherId }));
    t.mock.method(enrollmentRepository, "findByCourseId", async () => [
        { studentId },
        { studentId: "new-learner" },
    ]);
    const lastStudiedAt = new Date("2026-12-02T04:00:00Z");
    const lessonQuery = t.mock.method(learningRepository, "findLessonsByCourseIds", async () => [
        { id: "l1" }, { id: "l2" },
    ]);
    t.mock.method(enrollmentRepository, "findLessonProgress", async ({ studentIds, lessonIds }) => {
        assert.deepEqual(studentIds, [studentId, "new-learner"]);
        if (!lessonIds.length) return [];
        assert.deepEqual(lessonIds, ["l1", "l2"]);
        return [
            { studentId, lessonId: "l1", completedAt: lastStudiedAt, lastAccessedAt: lastStudiedAt },
            { studentId, lessonId: "l2", completedAt: null, lastAccessedAt: new Date("2026-11-30T04:00:00Z") },
        ];
    });
    const list = () => enrollmentService.getEnrollmentsByCourse({ courseId, teacherId, includeProgress: true });
    const [learner, newLearner] = await list();
    assert.deepEqual(learner.progress, {
        totalLessons: 2, completedLessons: 1, lastStudiedAt, isComplete: false,
    });
    assert.deepEqual(newLearner.progress, {
        totalLessons: 2, completedLessons: 0, lastStudiedAt: null, isComplete: false,
    });
    lessonQuery.mock.mockImplementation(async () => []);
    assert.equal((await list())[0].progress.isComplete, false);
});

test("expired enrollments retain visible progress, with quiz scores separate from certificate issuance", async (t) => {
    t.mock.method(courseRepository, "findById", async () => ({ teacherId }));
    t.mock.method(enrollmentRepository, "findById", async () => ({
        courseId, studentId, expiresAt: new Date("2026-11-01T00:00:00Z"),
    }));
    const lesson = (id, isPublished) => ({
        id,
        title: id,
        quiz: { id: `quiz-${id}`, title: id, isPublished, _count: { questions: 2 } },
    });
    t.mock.method(enrollmentRepository, "findLessonsWithQuizzes", async () => [
        lesson("submitted", true), lesson("pending", true), lesson("hidden", false), lesson("archived-score", false),
    ]);
    t.mock.method(enrollmentRepository, "findLessonProgress", async () => []);
    t.mock.method(learningRepository, "findQuizAttemptScores", async (input) => {
        assert.deepEqual(input, {
            studentId,
            quizIds: ["quiz-submitted", "quiz-pending", "quiz-hidden", "quiz-archived-score"],
        });
        return [
            { quizId: "quiz-submitted", score: 0 },
            { quizId: "quiz-archived-score", score: 85 },
            { quizId: "quiz-archived-score", score: 60 },
        ];
    });
    const issuedAt = new Date("2026-10-31T00:00:00Z");
    t.mock.method(learningRepository, "findCertificate", async () => ({ issuedAt }));

    const details = await enrollmentService.getStudentProgress({ courseId, enrollmentId, teacherId });
    assert.equal(details.certificateIssuedAt, issuedAt);
    assert.equal(details.progress.isComplete, false);
    assert.deepEqual(details.lessons.map(({ quiz }) => quiz), [
        { title: "submitted", submitted: true, bestScore: 0 },
        { title: "pending", submitted: false, bestScore: null },
        null,
        { title: "archived-score", submitted: true, bestScore: 85 },
    ]);
});
