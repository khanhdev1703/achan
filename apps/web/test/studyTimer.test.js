import test from "node:test";
import assert from "node:assert/strict";

import {
  STUDY_IDLE_MS,
  shouldCountStudySecond,
} from "../src/features/learning/studyTimer.js";

const NOW = 1_000_000;

const state = (overrides = {}) => ({
  tabVisible: true,
  videoPlaying: false,
  now: NOW,
  lastInteractionAt: 0,
  ...overrides,
});

test("video đang phát được tính dù không có tương tác", () => {
  assert.equal(
    shouldCountStudySecond(
      state({ videoPlaying: true })
    ),
    true
  );
});

test("tab ẩn thì không tính dù video đang phát hoặc vừa tương tác", () => {
  assert.equal(
    shouldCountStudySecond(
      state({
        tabVisible: false,
        videoPlaying: true,
      })
    ),
    false
  );
  assert.equal(
    shouldCountStudySecond(
      state({
        tabVisible: false,
        lastInteractionAt: NOW - 1000,
      })
    ),
    false
  );
});

test("video dừng chỉ tính trong 15 giây kể từ tương tác cuối", () => {
  assert.equal(
    shouldCountStudySecond(
      state({
        lastInteractionAt: NOW - (STUDY_IDLE_MS - 1),
      })
    ),
    true
  );
  assert.equal(
    shouldCountStudySecond(
      state({
        lastInteractionAt: NOW - STUDY_IDLE_MS,
      })
    ),
    false
  );
});

test("chưa có tương tác nào thì video dừng không được tính", () => {
  assert.equal(
    shouldCountStudySecond(state()),
    false
  );
});
