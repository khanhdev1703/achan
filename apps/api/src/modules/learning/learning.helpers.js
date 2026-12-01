// src/modules/learning/learning.helpers.js

import { randomBytes } from "node:crypto";

const STUDY_TIME_ZONE = "Asia/Ho_Chi_Minh";

const studyDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: STUDY_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const toTime = (value) => {
  const time = value ? new Date(value).getTime() : 0;

  return Number.isFinite(time) ? time : 0;
};

const isCompletedCourse = ({ course }) =>
  (course?.totalLessons ?? 0) > 0 &&
  (course?.completedLessons ?? 0) >= course.totalLessons;

export const sortByRecentStudy = (courses = []) =>
  [...courses].sort((a, b) => {
    const completedDiff =
      Number(isCompletedCourse(a)) - Number(isCompletedCourse(b));

    if (completedDiff !== 0) return completedDiff;

    const studiedDiff =
      toTime(b.lastStudiedAt) - toTime(a.lastStudiedAt);

    if (studiedDiff !== 0) return studiedDiff;

    return toTime(b.enrolledAt) - toTime(a.enrolledAt);
  });

export const buildCertificateCode = () =>
  `ACHAN-${randomBytes(4).toString("hex").toUpperCase()}`;

export const getCourseCompletionDate = (progresses = []) =>
  progresses.reduce((latest, progress) => {
    if (!progress.completedAt) return latest;
    if (!latest) return progress.completedAt;

    return progress.completedAt > latest
      ? progress.completedAt
      : latest;
  }, null);

export const getStudyDateKey = (value) => {
  if (value === null || value === undefined) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  const parts = studyDateFormatter.formatToParts(date);
  const part = (type) =>
    parts.find((item) => item.type === type)?.value;

  return `${part("year")}-${part("month")}-${part("day")}`;
};

export const shiftDateKey = (key, days) => {
  const [year, month, day] = (key || "")
    .split("-")
    .map(Number);

  if (!year || !month || !day) return null;

  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
};

export const getWeekStartKey = (key) => {
  const [year, month, day] = (key || "")
    .split("-")
    .map(Number);

  if (!year || !month || !day) return null;

  const weekday = new Date(
    Date.UTC(year, month - 1, day)
  ).getUTCDay();

  return shiftDateKey(key, -((weekday + 6) % 7));
};

export const getWeekDateKeys = (key) => {
  const startKey = getWeekStartKey(key);

  if (!startKey) return [];

  return Array.from({ length: 7 }, (_, index) =>
    shiftDateKey(startKey, index)
  );
};

export const STREAK_MIN_STUDY_SECONDS = 60;

// Một ngày chỉ được tính khi có bằng chứng học thật: hoàn thành bài,
// nộp quiz, hoặc tích luỹ đủ số giây học tối thiểu.
export const qualifiesStudyDay = (activity) => {
  if (!activity) return false;

  const {
    studySeconds = 0,
    completedLessons = 0,
    quizSubmissions = 0,
  } = activity;

  return (
    studySeconds >= STREAK_MIN_STUDY_SECONDS ||
    completedLessons > 0 ||
    quizSubmissions > 0
  );
};

export const getCurrentStudyStreak = (activityKeys = [], todayKey) => {
  if (!todayKey) return 0;

  const activityDays = new Set(activityKeys);
  // Today's study can still extend a streak that ended yesterday.
  let date = activityDays.has(todayKey)
    ? todayKey
    : shiftDateKey(todayKey, -1);
  let streak = 0;

  while (date && activityDays.has(date)) {
    streak += 1;
    date = shiftDateKey(date, -1);
  }

  return streak;
};
