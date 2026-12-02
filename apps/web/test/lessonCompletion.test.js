import test from "node:test";
import assert from "node:assert/strict";

import { mergeLessonCompletion } from "../src/features/learning/lessonCompletion.js";

const lesson = () => ({
    id: "lesson-1",
    title: "Bài 1",
    isCompleted: false,
    completedAt: null,
    videoPositionSeconds: 0,
    videoDurationSeconds: 0,
});

const completion = (overrides = {}) => ({
    isCompleted: false,
    completedAt: null,
    videoPositionSeconds: 0,
    videoDurationSeconds: 0,
    ...overrides,
});

test("giữ nguyên object khi trạng thái hoàn thành không đổi", () => {
    const current = lesson();

    assert.equal(mergeLessonCompletion(current, completion()), current);
});

test("trả object mới khi bài học vừa hoàn thành", () => {
    const current = lesson();
    const merged = mergeLessonCompletion(
        current,
        completion({ isCompleted: true, completedAt: "2026-01-02T00:00:00.000Z" })
    );

    assert.notEqual(merged, current);
    assert.equal(merged.isCompleted, true);
    assert.equal(merged.completedAt, "2026-01-02T00:00:00.000Z");
    assert.equal(merged.title, "Bài 1");
});

test("giữ vị trí video cũ khi server không trả giá trị", () => {
    const current = lesson();
    current.videoPositionSeconds = 42;
    current.videoDurationSeconds = 100;

    const merged = mergeLessonCompletion(
        current,
        completion({
            videoPositionSeconds: undefined,
            videoDurationSeconds: undefined,
        })
    );

    assert.equal(merged, current);
    assert.equal(merged.videoPositionSeconds, 42);
});

test("vị trí 0 do server trả về được giữ đúng", () => {
    const current = lesson();
    current.videoPositionSeconds = 42;

    const merged = mergeLessonCompletion(current, completion());

    assert.equal(merged.videoPositionSeconds, 0);
});

test("cập nhật vị trí video khi server trả giá trị mới", () => {
    const current = lesson();
    const merged = mergeLessonCompletion(
        current,
        completion({ videoPositionSeconds: 90, videoDurationSeconds: 100 })
    );

    assert.notEqual(merged, current);
    assert.equal(merged.videoPositionSeconds, 90);
    assert.equal(merged.videoDurationSeconds, 100);
});
