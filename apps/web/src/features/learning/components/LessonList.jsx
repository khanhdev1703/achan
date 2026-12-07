import {
    BookOpen,
    Check,
    ChevronRight,
    LockKeyhole,
} from "lucide-react";

import formatDuration from "@/lib/format/formatDuration.js";

const LessonList = ({
    lessons = [],
    selectedLessonId,
    onSelectLesson,
    busy = false,
    showProgress = true,
}) => {
    if (lessons.length === 0) {
        return (
            <div className="px-4 py-10 text-center">
                <BookOpen
                    size={28}
                    strokeWidth={1.5}
                    className="mx-auto text-gray-300"
                />

                <p className="mt-2 text-[13px] text-[var(--faint)]">
                    Khóa học chưa có bài học.
                </p>
            </div>
        );
    }

    return (
        <div
            aria-busy={busy}
            className={[
                "divide-y divide-[var(--line)]",
                busy
                    ? "pointer-events-none opacity-60"
                    : "",
            ].join(" ")}
        >
            {lessons.map((lesson) => {
                const isSelected =
                    selectedLessonId === lesson.id;

                const isCompleted = showProgress && lesson.isCompleted;

                // Bài không miễn phí chỉ mở khi đã
                // đăng ký khóa học (API trả isLocked).
                const isLocked = Boolean(lesson.isLocked);

                const isDisabled = isSelected || isLocked;

                return (
                    <button
                        key={lesson.id}
                        type="button"
                        disabled={isDisabled || busy}
                        title={isLocked ? "Bài học đang khóa. Liên hệ 0367 239 717 để học toàn bộ." : undefined}
                        aria-current={
                            isSelected ? "true" : undefined
                        }
                        onClick={() => onSelectLesson(lesson)}
                        className={[
                            "flex min-h-[52px] w-full items-center gap-2.5",
                            "border-l-[3px] px-3.5 py-2.5 text-left transition",
                            isSelected
                                ? "cursor-default border-l-[var(--brand-solid)] bg-[var(--brand-soft)]"
                                : "border-l-transparent hover:bg-[var(--surface-2)]",
                            isLocked
                                ? "cursor-not-allowed"
                                : "",
                        ].join(" ")}
                    >
                        {/* Số thứ tự / trạng thái */}
                        <span
                            className={[
                                "flex h-7 w-7 shrink-0 items-center justify-center",
                                "rounded-full text-[12px] font-semibold tabular-nums",
                                isCompleted
                                    ? "bg-[var(--success-soft)] text-[var(--success)]"
                                    : isSelected
                                        ? "bg-[var(--brand-solid)] text-[var(--on-brand)]"
                                        : "bg-[var(--surface-2)] text-[var(--muted)]",
                            ].join(" ")}
                        >
                            {isCompleted ? (
                                <Check
                                    size={15}
                                    strokeWidth={2.5}
                                    role="img"
                                    aria-label="Đã hoàn thành"
                                />
                            ) : isLocked ? (
                                <LockKeyhole size={14} />
                            ) : (
                                String(
                                    lesson.order ?? ""
                                ).padStart(2, "0")
                            )}
                        </span>

                        {/* Nội dung */}
                        <span className="min-w-0 flex-1">
                            <span
                                className={[
                                    "block line-clamp-2 text-[13px] font-semibold leading-[18px]",
                                    isSelected
                                        ? "text-[var(--brand-text)]"
                                        : isLocked
                                            ? "text-[var(--muted)]"
                                            : "text-[var(--ink)]",
                                ].join(" ")}
                            >
                                {lesson.title}
                            </span>

                            <span className="mt-0.5 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[12px] leading-5">
                                {lesson.duration != null && (
                                    <span className={isCompleted ? "text-[var(--success)]" : "text-[var(--muted)]"}>
                                        {formatDuration(
                                            lesson.duration
                                        )}
                                    </span>
                                )}

                                {isSelected && <span className="font-medium text-[var(--brand-text)]">· Đang xem</span>}


                            </span>
                        </span>

                        {/* Mũi tên */}
                        {!isLocked && (
                            <ChevronRight
                                size={15}
                                className="shrink-0 text-[var(--muted)]"
                            />
                        )}
                    </button>
                );
            })}
        </div>
    );
};

export default LessonList;
