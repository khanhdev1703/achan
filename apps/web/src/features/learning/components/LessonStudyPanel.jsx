import { CheckCircle2, Circle, Clock3 } from "lucide-react";
import formatDuration from "@/lib/format/formatDuration.js";

const LessonStudyPanel = ({
  lesson,
  videoWatched,
  videoProgressPercent,
  quizPassed,
}) => (
  <section
    aria-label="Thông tin bài học"
    className="learning-panel min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-card sm:p-5"
  >
    <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold">
      <span className="rounded-xl bg-[var(--brand-soft)] px-2.5 py-1.5 tabular-nums text-[var(--brand-text)]">
        Bài {String(lesson.order ?? 1).padStart(2, "0")}
      </span>
      {lesson.duration != null && (
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-2)] px-2.5 py-1.5 text-[var(--muted)]">
          <Clock3 size={14} aria-hidden="true" />
          {formatDuration(lesson.duration)}
        </span>
      )}
      <span
        role={lesson.isCompleted ? "img" : undefined}
        aria-label={lesson.isCompleted ? "Đã hoàn thành" : undefined}
        title={lesson.isCompleted ? "Đã hoàn thành" : undefined}
        className={`inline-flex items-center justify-center rounded-full ${lesson.isCompleted ? "h-8 w-8 bg-[var(--success-soft)] text-[var(--success)]" : "px-2.5 py-1.5 bg-[var(--brand-tint)] text-[var(--brand-text)]"}`}
      >
        {lesson.isCompleted ? <CheckCircle2 size={17} aria-hidden="true" /> : "Đang học"}
      </span>
    </div>
    <h2 className="mt-3 break-words text-[18px] font-bold leading-7 tracking-tight text-[var(--ink)] sm:text-[21px]">
      {lesson.title}
    </h2>
    <p className="mt-2 whitespace-pre-line break-words text-[14px] leading-7 text-[var(--muted)]">
      {lesson.description || "Chưa có mô tả cho bài học này."}
    </p>

    {!lesson.isCompleted && lesson.quiz?.requiresPassForCompletion && (
      <div className="mt-4 space-y-2 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3 text-[13px] leading-6 text-[var(--ink-2)]">
        <p className="font-semibold text-[var(--ink)]">
          Điều kiện hoàn thành bài
        </p>
        {lesson.video && (
          <p className="flex items-start gap-2">
            {videoWatched ? (
              <CheckCircle2
                size={16}
                aria-hidden="true"
                className="mt-1 shrink-0 text-[var(--success)]"
              />
            ) : (
              <Circle size={16} aria-hidden="true" className="mt-1 shrink-0" />
            )}
            <span>
              Xem ít nhất 90% video
              {!videoWatched && videoProgressPercent > 0
                ? ` (đã xem ${videoProgressPercent}%)`
                : ""}
            </span>
          </p>
        )}
        <p className="flex items-start gap-2">
          {quizPassed ? (
            <CheckCircle2
              size={16}
              aria-hidden="true"
              className="mt-1 shrink-0 text-[var(--success)]"
            />
          ) : (
            <Circle size={16} aria-hidden="true" className="mt-1 shrink-0" />
          )}
          <span>Đạt bài ôn tập (tối thiểu {lesson.quiz.passingScore}%)</span>
        </p>
      </div>
    )}
  </section>
);

export default LessonStudyPanel;
