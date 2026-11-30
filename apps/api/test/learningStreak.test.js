import test from "node:test";
import assert from "node:assert/strict";

import repository from "../src/modules/learning/learning.repository.js";
import service from "../src/modules/learning/learning.service.js";
import quizRepository from "../src/modules/quizzes/quiz.repository.js";
import quizService from "../src/modules/quizzes/quiz.service.js";
import { prisma } from "../src/config/database.js";

const setup = (context, now = "2026-11-23T05:00:00Z") => {
  context.mock.timers.enable({ apis: ["Date"], now: new Date(now) });
  const days = new Set();
  let progress = null;
  const lesson = { id: "lesson-1", video: "/video.mp4", duration: 100 };

  context.mock.method(service, "assertLessonAccess", async () => ({ lesson }));
  context.mock.method(repository, "findLessonProgress", async () => progress);
  context.mock.method(repository, "createLessonProgress", async (data) => {
    progress = { createdAt: new Date(), completedAt: null, ...data };
    return progress;
  });
  context.mock.method(repository, "updateLessonProgress", async ({ data }) => {
    progress = { ...progress, ...data };
    return progress;
  });
  context.mock.method(repository, "findProgressForStats", async () => progress ? [progress] : []);
  context.mock.method(repository, "findQuizAttemptsForStats", async () => []);
  context.mock.method(repository, "findStudyDatesForStats", async () => [...days].map((dateKey) => ({ dateKey })));
  context.mock.method(repository, "recordStudyDates", async ({ dates }) => dates.forEach((date) => days.add(date)));
  context.mock.method(repository, "findPublishedQuizByLesson", async () => null);

  return {
    days,
    setProgress: (value) => { progress = value; },
    getProgress: () => progress,
    setTime: (value) => context.mock.timers.setTime(new Date(value).getTime()),
    summary: () => service.getMyProgress({ studentId: "student-1" }),
  };
};

test("học lại cùng bài ba ngày vẫn giữ đủ chuỗi ba ngày", async (context) => {
  const state = setup(context);
  const args = { studentId: "student-1", lessonId: "lesson-1" };
  await service.accessLesson(args);
  state.setTime("2026-11-24T05:00:00Z");
  await service.accessLesson(args);
  state.setTime("2026-11-25T05:00:00Z");
  await service.accessLesson(args);
  await service.accessLesson(args);

  assert.deepEqual([...state.days].sort(), ["2026-11-23", "2026-11-24", "2026-11-25"]);
  const summary = await state.summary();
  assert.equal(summary.currentStreak, 3);
  assert.equal(summary.weekActivity.filter((day) => day.studied).length, 3);
});

test("học liên tục qua nửa đêm Việt Nam được ghi vào cả hai ngày", async (context) => {
  const state = setup(context, "2026-11-23T16:59:00Z");
  const args = { studentId: "student-1", lessonId: "lesson-1" };
  await service.accessLesson(args);
  state.setTime("2026-11-23T17:01:00Z");
  await service.addLessonTime({ ...args, seconds: 30 });

  assert.equal(state.getProgress().lastAccessedAt.toISOString(), "2026-11-23T16:59:00.000Z");
  assert.equal((await state.summary()).currentStreak, 2);
  assert.deepEqual([...state.days].sort(), ["2026-11-23", "2026-11-24"]);
});

test("đồng bộ video sang ngày mới cũng duy trì chuỗi", async (context) => {
  const state = setup(context);
  const args = { studentId: "student-1", lessonId: "lesson-1" };
  await service.accessLesson(args);
  state.setTime("2026-11-24T05:00:00Z");
  await service.updateVideoProgress({ ...args, positionSeconds: 20, durationSeconds: 100 });

  assert.equal((await state.summary()).currentStreak, 2);
});

test("chỉ phục hồi các mốc lịch sử có bằng chứng, không tự lấp ngày bỏ học", async (context) => {
  const state = setup(context, "2026-11-25T05:00:00Z");
  state.setProgress({
    createdAt: new Date("2026-11-20T05:00:00Z"),
    lastAccessedAt: new Date("2026-11-22T05:00:00Z"),
    completedAt: new Date("2026-11-23T05:00:00Z"),
  });
  assert.equal((await state.summary()).currentStreak, 0);
  assert.deepEqual([...state.days].sort(), ["2026-11-20", "2026-11-22", "2026-11-23"]);
  state.setProgress(null);
  const summary = await state.summary();
  assert.equal(summary.weekActivity.find((day) => day.date === "2026-11-23").studied, true);
  assert.equal(summary.weekActivity.find((day) => day.date === "2026-11-24").studied, false);
});

test("hôm nay chưa học giữ chuỗi hôm qua, bỏ trọn một ngày thì chuỗi về không", async (context) => {
  const state = setup(context);
  await service.accessLesson({ studentId: "student-1", lessonId: "lesson-1" });
  state.setTime("2026-11-24T05:00:00Z");
  assert.equal((await state.summary()).currentStreak, 1);
  state.setTime("2026-11-25T05:00:00Z");
  assert.equal((await state.summary()).currentStreak, 0);
});

test("bài không được phép truy cập không được ghi nhận ngày học", async (context) => {
  const state = setup(context);
  context.mock.method(service, "assertLessonAccess", async () => { throw new Error("Không có quyền"); });
  await assert.rejects(service.accessLesson({ studentId: "student-1", lessonId: "locked" }));
  assert.equal(state.days.size, 0);
});

test("không ghi ngày tương lai và không để số ngày vượt tuần bị cắt còn bảy", async (context) => {
  const state = setup(context, "2026-11-25T05:00:00Z");
  for (let day = 15; day <= 25; day += 1) state.days.add(`2026-11-${day}`);
  await service.recordStudyActivity({ studentId: "student-1", previousDates: ["2026-11-27T05:00:00Z", null, "invalid"] });
  assert.equal(state.days.has("2026-11-27"), false);
  assert.equal((await state.summary()).currentStreak, 11);
});

test("mở quiz không ghi ngày học, chỉ nộp mới ghi nhận", async (context) => {
  const state = setup(context, "2026-11-25T05:00:00Z");
  const quiz = { id: "quiz-1", isPublished: true, lessonId: "lesson-1", passingScore: 70, questions: [{ id: "question-1", order: 1, content: "Q", options: [{ id: "option-1", isCorrect: true, content: "A" }] }] };
  context.mock.method(quizRepository, "findByLessonId", async () => quiz);
  context.mock.method(quizRepository, "findAttemptById", async () => null);
  context.mock.method(quizRepository, "findBestScore", async () => null);
  context.mock.method(quizRepository, "countSubmittedAttempts", async () => 0);
  context.mock.method(quizRepository, "createSubmittedAttempt", async (data) => ({ ...data, id: data.attemptId }));
  context.mock.method(service, "refreshLessonCompletion", async () => null);
  await quizService.getQuizForStudent({ studentId: "student-1", lessonId: "lesson-1" });
  assert.equal(state.days.size, 0);
  await quizService.submitAttempt({ studentId: "student-1", lessonId: "lesson-1", submissionId: "abcdef0123456789abcdef01", answers: [{ questionId: "question-1", selectedOptionId: "option-1" }] });
  assert.deepEqual([...state.days], ["2026-11-25"]);
});

test("lỗi trùng khóa chỉ được bỏ qua khi đúng ngày học đã tồn tại", async (context) => {
  const conflict = Object.assign(new Error("duplicate key"), { code: "P2002" });
  let matchingDayExists = false;
  const delegate = prisma.studyActivity;
  const originals = { upsert: delegate.upsert, findUnique: delegate.findUnique };
  // Prisma delegates expose dynamic methods without function descriptors,
  // so restore these two overrides explicitly instead of mock.method().
  context.after(() => Object.assign(delegate, originals));
  delegate.upsert = async () => { throw conflict; };
  delegate.findUnique = async ({ where }) => {
    assert.deepEqual(where.studentId_dateKey, { studentId: "student-1", dateKey: "2026-11-25" });
    return matchingDayExists ? { id: "activity-1" } : null;
  };
  const input = { studentId: "student-1", dates: ["2026-11-25"] };
  await assert.rejects(repository.recordStudyDates(input), (error) => error === conflict);
  matchingDayExists = true;
  await assert.doesNotReject(repository.recordStudyDates(input));
});
