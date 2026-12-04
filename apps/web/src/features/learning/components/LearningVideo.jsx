import { useEffect, useRef, useState } from "react";
import { CirclePlay } from "lucide-react";
import getUrl from "@/lib/getUrl.js";
import VideoPlayer from "@/components/ui/video/VideoPlayer.jsx";
import { formatVideoTime } from "@/components/ui/video/videoPlayerHelpers.js";

const PROGRESS_KEY_PREFIX = "achan-lesson-time:";

const readSavedTime = (lessonId) => {
  try {
    const value = Number(
      localStorage.getItem(`${PROGRESS_KEY_PREFIX}${lessonId}`)
    );

    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
};

const saveTime = (lessonId, seconds) => {
  try {
    const value = Math.floor(seconds);

    if (value > 0) {
      localStorage.setItem(
        `${PROGRESS_KEY_PREFIX}${lessonId}`,
        String(value)
      );
    }
  } catch {
    // Trình duyệt chặn localStorage: bỏ qua, không ảnh hưởng việc học.
  }
};

const clearSavedTime = (lessonId) => {
  try {
    localStorage.removeItem(
      `${PROGRESS_KEY_PREFIX}${lessonId}`
    );
  } catch {
    // Không có gì để dọn nếu localStorage bị chặn.
  }
};


const LessonVideo = ({ lesson, poster, onProgress, previousLesson, nextLesson, onSelectLesson, persistProgress = true }) => {
  const lastSavedRef = useRef(0);
  const lastReportedRef = useRef(0);
  const completedReportRef = useRef(false);
  const resumeTimerRef = useRef(null);
  const [resume, setResume] = useState(null);
  const [aspect, setAspect] = useState(16 / 9);

  useEffect(() => () => clearTimeout(resumeTimerRef.current), []);

  const reportProgress = (video) => {
    if (!onProgress || !Number.isFinite(video.currentTime) || !Number.isFinite(video.duration) || video.duration <= 0) return;
    onProgress({ positionSeconds: Math.floor(video.currentTime), durationSeconds: Math.floor(video.duration) });
  };

  const handleLoadedMetadata = (event) => {
    const video = event.currentTarget;
    if (video.videoWidth > 0 && video.videoHeight > 0) setAspect(Math.min(16 / 9, video.videoWidth / video.videoHeight));
    const serverTime = Number(lesson.videoPositionSeconds);
    const savedTime = !persistProgress ? 0 : Number.isFinite(serverTime) && serverTime > 0 ? serverTime : readSavedTime(lesson.id);
    if (savedTime > 0 && Number.isFinite(video.duration) && savedTime < video.duration - 3) {
      video.currentTime = savedTime;
      if (savedTime >= 5) {
        setResume(Math.floor(savedTime));
        clearTimeout(resumeTimerRef.current);
        resumeTimerRef.current = setTimeout(() => setResume(null), 4000);
      }
    }
  };

  const handleTimeUpdate = (event) => {
    const video = event.currentTarget;
    if (!Number.isFinite(video.currentTime)) return;
    const currentTime = Math.floor(video.currentTime);
    if (currentTime - lastSavedRef.current >= 5) {
      lastSavedRef.current = currentTime;
      if (persistProgress) saveTime(lesson.id, currentTime);
    }
    const reachedEnd = Number.isFinite(video.duration) && video.duration > 0 && video.currentTime >= video.duration * 0.9;
    if (currentTime - lastReportedRef.current >= 15 || (!completedReportRef.current && reachedEnd)) {
      lastReportedRef.current = currentTime;
      if (reachedEnd) completedReportRef.current = true;
      reportProgress(video);
    }
  };

  return (
    <section aria-label="Video bài học" className="learning-panel learning-video-panel overflow-hidden rounded-2xl border border-[var(--line)] bg-black shadow-card">
      <VideoPlayer
        src={getUrl(lesson.video)} poster={poster ? getUrl(poster) : undefined}
        title={lesson.title || "Video bài học"} className="learning-video-stage"
        style={{ "--learning-video-aspect": aspect }}
        notice={resume !== null ? 'Đã tiếp tục từ ' + formatVideoTime(resume) : undefined}
        previousTitle={previousLesson?.title} nextTitle={nextLesson?.title}
        onPrevious={previousLesson && onSelectLesson ? () => onSelectLesson(previousLesson) : undefined}
        onNext={nextLesson && onSelectLesson ? () => onSelectLesson(nextLesson) : undefined}
        onLoadedMetadata={handleLoadedMetadata} onTimeUpdate={handleTimeUpdate}
        onPause={(event) => {
          const video = event.currentTarget;
          if (persistProgress && !video.ended && Number.isFinite(video.currentTime)) saveTime(lesson.id, video.currentTime);
          reportProgress(video);
        }}
        onSeeked={(event) => {
          const video = event.currentTarget;
          lastSavedRef.current = Math.floor(video.currentTime);
          lastReportedRef.current = Math.floor(video.currentTime);
          completedReportRef.current = video.duration > 0 && video.currentTime >= video.duration * 0.9;
          reportProgress(video);
        }}
        onEnded={(event) => { if (persistProgress) clearSavedTime(lesson.id); reportProgress(event.currentTarget); }}
      />
    </section>
  );
};

const LearningVideo = (props) => {
  if (!props.lesson) {
    return <section className="flex aspect-video w-full items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-sm">
      <div className="text-center"><CirclePlay size={36} strokeWidth={1.5} className="mx-auto mb-3 text-gray-300" />
        <p className="text-sm font-medium text-[var(--muted)]">Chưa có bài học để hiển thị.</p></div>
    </section>;
  }
  if (!props.lesson.video) return null;
  return <LessonVideo key={props.lesson.id} {...props} />;
};
export default LearningVideo;
