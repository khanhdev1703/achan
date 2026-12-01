import test from "node:test";
import assert from "node:assert/strict";

import repository from "../src/modules/learning/learning.repository.js";
import service from "../src/modules/learning/learning.service.js";
import quizRepository from "../src/modules/quizzes/quiz.repository.js";
import quizService from "../src/modules/quizzes/quiz.service.js";

const LESSON = { id: "lesson-1", video: "/video.mp4", duration: 100 };

const setup = (context, now = "2026-11-23T05:00:00Z") => {
  context.mock.timers.enable({ apis: ["Date"], now: new Date(now) });
  const days = new Map();
  let progress = null;

  context.mock.method(service, "assertLessonAccess", async () => ({ lesson: LESSON }));
  context.mock.method(repository, "findLessonProgress", async () => progress);
  context.mock.method(repository, "createLessonProgress", async (data) => {
    progress = {
      createdAt: new Date(),
      completedAt: null,
      lastAccessedAt: new Date(),
      videoPositionSeconds: 0,
      videoDurationSeconds: 0,
      ...data,
    };
    return progress;
  });
  context.mock.method(repository, "updateLessonProgress", async ({ data }) => {
    progress = { ...progress, ...data };
    return progress;
  });
  context.mock.method(repository, "findProgressForStats", async () => (progress ? [progress] : []));
  context.mock.method(repository, "findStudyActivitiesForStats", async () => [...days.values()]);
  context.mock.method(repository, "recordStudyActivity", async ({
    dateKey,
    studySeconds = 0,
    completedLessons = 0,
    quizSubmissions = 0,
  }) => {
    const row = days.get(dateKey) ?? {
      dateKey,
      studySeconds: 0,
      completedLessons: 0,
      quizSubmissions: 0,
    };
    row.studySeconds += studySeconds;
    row.completedLessons += completedLessons;
    row.quizSubmissions += quizSubmissions;
    days.set(dateKey, row);
    return row;
  });
  context.mock.method(repository, "findPublishedQuizByLesson", async () => null);

  return {
    days,
    setProgress: (value) => { progress = value; },
    getProgress: () => progress,
    setTime: (value) => context.mock.timers.setTime(new Date(value).getTime()),
    summary: () => service.getMyProgress({ studentId: "student-1" }),
  };
};

const args = { studentId: "student-1", lessonId: "lesson-1" };

test("chỉ mở bài mà chưa học thì không có ngày học", async (context) => {
  const state = setup(context);

  await service.accessLesson(args);

  assert.equal(state.days.size, 0);
  const summary = await state.summary();
  assert.equal(summary.currentStreak, 0);
  assert.equal(summary.weekActivity.every((day) => !day.studied), true);
});

test("mười lăm giây chưa tính, đủ sáu mươi giây mới tính một ngày", async (context) => {
  const state = setup(context);
  await service.accessLesson(args);

  await service.addLessonTime({ ...args, seconds: 15 });
  assert.equal((await state.summary()).currentStreak, 0);

  await service.addLessonTime({ ...args, seconds: 45 });
  assert.equal(state.days.get("2026-11-23").studySeconds, 60);
  assert.equal((await state.summary()).currentStreak, 1);
});

test("hai lần trong cùng ngày cộng dồn vào một dòng", async (context) => {
  const state = setup(context);
  await service.accessLesson(args);

  await service.addLessonTime({ ...args, seconds: 30 });
  await service.addLessonTime({ ...args, seconds: 30 });

  assert.deepEqual([...state.days.values()], [
    { dateKey: "2026-11-23", studySeconds: 60, completedLessons: 0, quizSubmissions: 0 },
  ]);
  assert.equal((await state.summary()).currentStreak, 1);
});

test("ba ngày mỗi ngày sáu mươi giây giữ chuỗi ba ngày", async (context) => {
  const state = setup(context);
  await service.accessLesson(args);

  for (const day of ["2026-11-23", "2026-11-24", "2026-11-25"]) {
    state.setTime(`${day}T05:00:00Z`);
    await service.addLessonTime({ ...args, seconds: 60 });
  }

  const summary = await state.summary();
  assert.equal(summary.currentStreak, 3);
  assert.deepEqual(
    summary.weekActivity.filter((day) => day.studied).map((day) => day.date),
    ["2026-11-23", "2026-11-24", "2026-11-25"]
  );
});

test("hoàn thành bài được tính dù chưa đủ sáu mươi giây", async (context) => {
  const state = setup(context);
  await service.accessLesson(args);

  await service.updateVideoProgress({
    ...args,
    positionSeconds: 95,
    durationSeconds: 100,
  });

  assert.equal(state.getProgress().completedAt instanceof Date, true);
  assert.deepEqual([...state.days.values()], [
    { dateKey: "2026-11-23", studySeconds: 0, completedLessons: 1, quizSubmissions: 0 },
  ]);
  assert.equal((await state.summary()).currentStreak, 1);
});

test("hôm nay chưa học giữ chuỗi hôm qua, bỏ trọn một ngày thì về không", async (context) => {
  const state = setup(context);
  await service.accessLesson(args);
  await service.addLessonTime({ ...args, seconds: 60 });

  state.setTime("2026-11-24T05:00:00Z");
  assert.equal((await state.summary()).currentStreak, 1);

  state.setTime("2026-11-25T05:00:00Z");
  assert.equal((await state.summary()).currentStreak, 0);
});

test("progress cũ không tự sinh ngày học khi chỉ đọc tiến độ", async (context) => {
  const state = setup(context, "2026-11-25T05:00:00Z");
  state.setProgress({
    createdAt: new Date("2026-11-20T05:00:00Z"),
    lastAccessedAt: new Date("2026-11-24T05:00:00Z"),
    completedAt: null,
    videoPositionSeconds: 0,
    videoDurationSeconds: 100,
  });

  const summary = await state.summary();
  assert.equal(summary.currentStreak, 0);
  assert.equal(state.days.size, 0);
});

test("không ghi ngày tương lai và bỏ qua payload rỗng", async (context) => {
  const state = setup(context, "2026-11-25T05:00:00Z");

  await service.recordStudyActivity({
    studentId: "student-1",
    now: new Date("2026-11-27T05:00:00Z"),
    seconds: 60,
  });
  await service.recordStudyActivity({ studentId: "student-1", seconds: 0 });

  assert.equal(state.days.size, 0);
});

test("mở quiz không ghi ngày học, chỉ nộp mới ghi nhận", async (context) => {
  const state = setup(context, "2026-11-25T05:00:00Z");
  const quiz = {
    id: "quiz-1",
    isPublished: true,
    lessonId: "lesson-1",
    passingScore: 70,
    questions: [
      {
        id: "question-1",
        order: 1,
        content: "Q",
        options: [{ id: "option-1", isCorrect: true, content: "A" }],
      },
    ],
  };
  context.mock.method(quizRepository, "findByLessonId", async () => quiz);
  context.mock.method(quizRepository, "findAttemptById", async () => null);
  context.mock.method(quizRepository, "findBestScore", async () => null);
  context.mock.method(quizRepository, "countSubmittedAttempts", async () => 0);
  context.mock.method(quizRepository, "createSubmittedAttempt", async (data) => ({
    ...data,
    id: data.attemptId,
  }));
  context.mock.method(service, "refreshLessonCompletion", async () => null);

  await quizService.getQuizForStudent({ ...args, lessonId: "lesson-1" });
  assert.equal(state.days.size, 0);

  await quizService.submitAttempt({
    ...args,
    lessonId: "lesson-1",
    submissionId: "abcdef0123456789abcdef01",
    answers: [{ questionId: "question-1", selectedOptionId: "option-1" }],
  });

  assert.deepEqual([...state.days.values()], [
    { dateKey: "2026-11-25", studySeconds: 0, completedLessons: 0, quizSubmissions: 1 },
  ]);
  assert.equal((await state.summary()).currentStreak, 1);
});
