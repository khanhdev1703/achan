import test from "node:test";
import assert from "node:assert/strict";

import {
    buildCertificateCode,
    getCourseCompletionDate,
    getCurrentStudyStreak,
    getLessonStudySeconds,
    getStudyDateKey,
    getWeekDateKeys,
    getWeekStartKey,
    shiftDateKey,
    sortByRecentStudy,
} from "../src/modules/learning/learning.helpers.js";

test("khóa học xếp theo lần học gần nhất, khóa chưa học xuống cuối", () => {
    const sorted = sortByRecentStudy([
        {
            id: "never-studied-new",
            enrolledAt: "2026-03-01T00:00:00.000Z",
            lastStudiedAt: null,
        },
        {
            id: "studied-old",
            enrolledAt: "2026-01-01T00:00:00.000Z",
            lastStudiedAt: "2026-02-01T00:00:00.000Z",
        },
        {
            id: "never-studied-old",
            enrolledAt: "2026-01-15T00:00:00.000Z",
            lastStudiedAt: null,
        },
        {
            id: "studied-recent",
            enrolledAt: "2026-02-01T00:00:00.000Z",
            lastStudiedAt: "2026-03-05T00:00:00.000Z",
        },
    ]);

    assert.deepEqual(
        sorted.map((item) => item.id),
        [
            "studied-recent",
            "studied-old",
            "never-studied-new",
            "never-studied-old",
        ]
    );
});

test("khóa đã hoàn thành xuống sau dù vừa học lại gần nhất", () => {
    const courses = [
        {
            id: "completed-recent",
            lastStudiedAt: "2026-03-06T00:00:00.000Z",
            course: { totalLessons: 5, completedLessons: 5 },
        },
        {
            id: "not-started",
            lastStudiedAt: null,
            enrolledAt: "2026-03-01T00:00:00.000Z",
            course: { totalLessons: 5, completedLessons: 0 },
        },
        {
            id: "in-progress-old",
            lastStudiedAt: "2026-03-01T00:00:00.000Z",
            course: { totalLessons: 5, completedLessons: 2 },
        },
        {
            id: "completed-old",
            lastStudiedAt: "2026-02-01T00:00:00.000Z",
            course: { totalLessons: 5, completedLessons: 5 },
        },
        {
            id: "in-progress-recent",
            lastStudiedAt: "2026-03-05T00:00:00.000Z",
            course: { totalLessons: 5, completedLessons: 4 },
        },
    ];
    const originalOrder = courses.map(({ id }) => id);

    assert.deepEqual(sortByRecentStudy(courses).map(({ id }) => id), [
        "in-progress-recent",
        "in-progress-old",
        "not-started",
        "completed-recent",
        "completed-old",
    ]);
    assert.deepEqual(courses.map(({ id }) => id), originalOrder);
});

test("khóa chưa có bài học không bị coi là đã hoàn thành", () => {
    const courses = [
        { id: "completed", course: { totalLessons: 1, completedLessons: 1 } },
        { id: "empty", course: { totalLessons: 0, completedLessons: 0 } },
    ];

    assert.deepEqual(sortByRecentStudy(courses).map(({ id }) => id), [
        "empty", "completed",
    ]);
});

test("ngày hoàn thành khóa học là lần hoàn thành muộn nhất", () => {
    const completedAt = getCourseCompletionDate([
        { completedAt: new Date("2026-03-01T10:00:00.000Z") },
        { completedAt: null },
        { completedAt: new Date("2026-03-05T09:30:00.000Z") },
        { completedAt: new Date("2026-03-03T08:00:00.000Z") },
    ]);

    assert.equal(
        completedAt.toISOString(),
        "2026-03-05T09:30:00.000Z"
    );
});

test("chưa hoàn thành bài nào thì chưa có ngày hoàn thành", () => {
    assert.equal(
        getCourseCompletionDate([
            { completedAt: null },
            { completedAt: null },
        ]),
        null
    );

    assert.equal(getCourseCompletionDate(), null);
});

test("mã chứng nhận có tiền tố ACHAN và 8 ký tự hex", () => {
    const code = buildCertificateCode();

    assert.match(code, /^ACHAN-[0-9A-F]{8}$/);
    assert.notEqual(code, buildCertificateCode());
});

test("ngày học tính theo múi giờ Việt Nam", () => {
    assert.equal(
        getStudyDateKey(
            new Date("2026-11-24T18:30:00.000Z")
        ),
        "2026-11-25"
    );

    assert.equal(
        getStudyDateKey(
            new Date("2026-11-24T16:59:00.000Z")
        ),
        "2026-11-24"
    );

    assert.equal(getStudyDateKey(null), null);
    assert.equal(getStudyDateKey(undefined), null);
});

test("dịch ngày qua ranh giới tháng", () => {
    assert.equal(
        shiftDateKey("2026-03-01", -1),
        "2026-02-28"
    );

    assert.equal(
        shiftDateKey("2026-12-31", 1),
        "2027-01-01"
    );
});

test("tuần bắt đầu từ thứ Hai", () => {
    assert.equal(
        getWeekStartKey("2026-11-24"),
        "2026-11-23"
    );

    assert.equal(
        getWeekStartKey("2026-11-23"),
        "2026-11-23"
    );

    assert.equal(
        getWeekStartKey("2026-11-29"),
        "2026-11-23"
    );
});

test("tuần trả đủ 7 ngày từ thứ Hai tới Chủ nhật", () => {
    assert.deepEqual(getWeekDateKeys("2026-11-24"), [
        "2026-11-23",
        "2026-11-24",
        "2026-11-25",
        "2026-11-26",
        "2026-11-27",
        "2026-11-28",
        "2026-11-29",
    ]);
});

test("chuỗi học nối qua tuần và tháng, không đếm trùng một ngày", () => {
    const days = [
        "2026-10-29", "2026-10-30", "2026-10-31",
        "2026-11-01", "2026-11-02", "2026-11-03",
        "2026-11-04", "2026-11-05", "2026-11-06",
        "2026-11-06", "2026-11-07",
    ];

    assert.equal(getCurrentStudyStreak(days, "2026-11-07"), 10);
});

test("hôm nay chưa học vẫn giữ chuỗi từ hôm qua đến hết ngày", () => {
    assert.equal(
        getCurrentStudyStreak(new Set(["2026-12-30", "2026-12-31"]), "2027-01-01"),
        2
    );
});

test("ngày bỏ học ngắt chuỗi, ngày tương lai không được tính", () => {
    assert.equal(
        getCurrentStudyStreak(["2026-11-22", "2026-11-24", "2026-11-25", "2026-11-26"], "2026-11-25"),
        2
    );
    assert.equal(getCurrentStudyStreak(["2026-11-23"], "2026-11-25"), 0);
    assert.equal(getCurrentStudyStreak([], "2026-11-25"), 0);
    assert.equal(getCurrentStudyStreak(["2026-11-25"], null), 0);
});

test("chuỗi ngày học dùng ngày địa phương Việt Nam đã chuẩn hóa", () => {
    const activityDays = [
        getStudyDateKey("2026-11-23T18:00:00Z"),
        getStudyDateKey("2026-11-24T18:00:00Z"),
    ];

    assert.equal(
        getCurrentStudyStreak(activityDays, getStudyDateKey("2026-11-24T18:30:00Z")),
        2
    );
});

test("thời gian học ưu tiên số đo thực tế, chưa có thì lấy mốc video", () => {
    const base = {
        completedAt: new Date("2026-11-24T00:00:00.000Z"),
        timeSpentSeconds: 0,
        videoDurationSeconds: 240,
        videoPositionSeconds: 220,
    };

    assert.equal(getLessonStudySeconds(base), 240);

    assert.equal(
        getLessonStudySeconds({
            ...base,
            completedAt: null,
            videoPositionSeconds: 120,
        }),
        120
    );

    assert.equal(
        getLessonStudySeconds({
            ...base,
            timeSpentSeconds: 300,
        }),
        300
    );

    assert.equal(getLessonStudySeconds(null), 0);

    assert.equal(
        getLessonStudySeconds({
            completedAt: null,
            timeSpentSeconds: 0,
            videoDurationSeconds: 0,
            videoPositionSeconds: 0,
        }),
        0
    );
});
