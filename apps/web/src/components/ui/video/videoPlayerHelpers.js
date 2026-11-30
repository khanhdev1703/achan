export const PLAYBACK_RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

export const clampVideoTime = (value, duration) => {
  const end = Number.isFinite(duration) && duration > 0 ? duration : 0;
  return Number.isFinite(value) ? Math.min(end, Math.max(0, value)) : 0;
};

export const formatVideoTime = (value) => {
  const seconds = Math.floor(Number.isFinite(value) ? Math.max(0, value) : 0);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = String(seconds % 60).padStart(2, "0");
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${remainder}`
    : `${minutes}:${remainder}`;
};

export const getBufferedEnd = (ranges, time) => {
  for (let index = 0; index < ranges.length; index += 1) {
    if (ranges.start(index) <= time && ranges.end(index) >= time) {
      return ranges.end(index);
    }
  }
  return 0;
};

export const getTimeAtRatio = (ratio, duration) => {
  const end = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const clamped = Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0;
  return clampVideoTime(clamped * end, end);
};

export const stepPlaybackRate = (rate, direction) => {
  const index = PLAYBACK_RATES.indexOf(rate);
  const current = index >= 0 ? index : PLAYBACK_RATES.indexOf(1);
  const next = Math.min(
    PLAYBACK_RATES.length - 1,
    Math.max(0, current + (direction < 0 ? -1 : 1)),
  );
  return PLAYBACK_RATES[next];
};
