import test from "node:test";
import assert from "node:assert/strict";
import {
  PLAYBACK_RATES,
  clampVideoTime,
  formatVideoTime,
  getBufferedEnd,
  getTimeAtRatio,
  stepPlaybackRate,
} from "../src/components/ui/video/videoPlayerHelpers.js";

test("video seek: giữ thời gian hợp lệ khi tua quá đầu/cuối hoặc metadata chưa có", () => {
  assert.equal(clampVideoTime(-10, 200), 0);
  assert.equal(clampVideoTime(250, 200), 200);
  assert.equal(clampVideoTime(10.5, 200), 10.5);
  assert.equal(clampVideoTime(NaN, 200), 0);
  assert.equal(clampVideoTime(100, Infinity), 0);
  assert.equal(clampVideoTime(100, 0), 0);
});

test("video clock: hỗ trợ video dài, giá trị chưa tải và số âm", () => {
  assert.equal(formatVideoTime(59.99), "0:59");
  assert.equal(formatVideoTime(3661), "1:01:01");
  assert.equal(formatVideoTime(NaN), "0:00");
  assert.equal(formatVideoTime(Infinity), "0:00");
  assert.equal(formatVideoTime(-5), "0:00");
});

test("video buffering: không vẽ phần đã tải qua khoảng trống chưa tải", () => {
  const ranges = { length: 2, start: index => [0, 80][index], end: index => [25, 100][index] };
  assert.equal(getBufferedEnd(ranges, 10), 25);
  assert.equal(getBufferedEnd(ranges, 60), 0);
  assert.equal(getBufferedEnd(ranges, 90), 100);
  assert.equal(getBufferedEnd({ length: 0 }, 0), 0);
});

test("video hover: đổi vị trí con trỏ trên thanh tua thành mốc thời gian", () => {
  assert.equal(getTimeAtRatio(0, 200), 0);
  assert.equal(getTimeAtRatio(0.5, 200), 100);
  assert.equal(getTimeAtRatio(1, 200), 200);
  assert.equal(getTimeAtRatio(-0.5, 200), 0);
  assert.equal(getTimeAtRatio(2, 200), 200);
  assert.equal(getTimeAtRatio(0.5, 0), 0);
  assert.equal(getTimeAtRatio(NaN, 200), 0);
});

test("video speed: tăng/giảm tốc độ theo đúng danh sách và dừng ở hai đầu", () => {
  assert.equal(stepPlaybackRate(1, 1), 1.25);
  assert.equal(stepPlaybackRate(1, -1), 0.75);
  assert.equal(stepPlaybackRate(0.25, -1), 0.25);
  assert.equal(stepPlaybackRate(2, 1), 2);
  assert.equal(stepPlaybackRate(1.1, 1), 1.25);
  assert.equal(PLAYBACK_RATES[0], 0.25);
  assert.equal(PLAYBACK_RATES.at(-1), 2);
});
