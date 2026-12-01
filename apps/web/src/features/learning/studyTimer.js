export const STUDY_IDLE_MS = 15000;

// Chỉ tính một giây học khi tab đang hiển thị và video đang phát,
// hoặc người học vừa có tương tác trong vòng 15 giây.
export const shouldCountStudySecond = ({
  tabVisible,
  videoPlaying,
  now,
  lastInteractionAt,
}) => {
  if (!tabVisible) return false;
  if (videoPlaying) return true;

  return Boolean(lastInteractionAt) && now - lastInteractionAt < STUDY_IDLE_MS;
};
