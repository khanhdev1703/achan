import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarPlus, Trash2, X } from "lucide-react";
import UserAvatar from "@/components/ui/UserAvatar.jsx";
import enrollmentApi from "@/features/enrollments/api.js";
import convertToVNTime from "@/lib/format/convertTimeVN.js";
import formatDate from "@/lib/format/formatDate.js";

function ProgressDetails({ details, enrollment }) {
    const { progress, certificateIssuedAt, lessons } = details;
    const { enrolledAt, expiresAt } = enrollment;
    const unlimited = new Date(expiresAt).getUTCFullYear() >= 9999;
    return (
        <>
            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
                <div>
                    <dt className="text-sm text-[var(--muted)]">Ngày tham gia</dt>
                    <dd className="mt-1 text-sm font-semibold">{formatDate(enrolledAt)}</dd>
                </div>
                <div>
                    <dt className="text-sm text-[var(--muted)]">Hạn học</dt>
                    <dd className="mt-1 text-sm font-semibold">
                        {unlimited
                            ? "Không giới hạn"
                            : <time dateTime={expiresAt}>{convertToVNTime(expiresAt)}</time>}
                    </dd>
                </div>
                <div>
                    <dt className="text-sm text-[var(--muted)]">Tiến độ khóa học</dt>
                    <dd className="mt-1 text-sm font-semibold">
                        {progress.totalLessons ? (
                            <>
                                {progress.completedLessons}/{progress.totalLessons} bài hoàn thành
                                {progress.isComplete && (
                                    <span className="block text-[var(--success)]">Đã hoàn thành khóa</span>
                                )}
                            </>
                        ) : "Khóa chưa có bài học"}
                    </dd>
                </div>
                <div>
                    <dt className="text-sm text-[var(--muted)]">Chứng nhận</dt>
                    <dd className="mt-1 text-sm font-semibold">
                        {certificateIssuedAt
                            ? `Đã cấp ngày ${formatDate(certificateIssuedAt)}`
                            : "Chưa cấp"}
                    </dd>
                </div>
            </dl>
            {lessons.length > 0 && (
                <section className="mt-5">
                    <h3 className="mb-2 text-base font-semibold">Bài học và quiz</h3>
                    <ol className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-[var(--surface)]">
                        {lessons.map((lesson) => (
                            <li key={lesson.id} className="space-y-2 p-4">
                                <h4 className="wrap-anywhere text-sm font-semibold leading-6">{lesson.title}</h4>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                                    <span className={lesson.completedAt ? "font-medium text-[var(--success)]" : "text-[var(--muted)]"}>
                                        {lesson.completedAt ? "Đã hoàn thành" : "Chưa hoàn thành"}
                                    </span>
                                    <span className="text-[var(--muted)]">
                                        {lesson.lastAccessedAt
                                            ? `Mở gần nhất ${formatDate(lesson.lastAccessedAt)}`
                                            : "Chưa mở bài"}
                                    </span>
                                </div>
                                {lesson.quiz && (
                                    <div className="rounded-lg bg-[var(--surface-2)] px-3 py-2 text-sm leading-6">
                                        <p className="wrap-anywhere font-medium">Quiz · {lesson.quiz.title}</p>
                                        <p className="text-[var(--muted)]">
                                            {lesson.quiz.submitted ? "Đã nộp" : "Chưa nộp"}
                                            {lesson.quiz.bestScore !== null && ` · Điểm cao nhất ${lesson.quiz.bestScore}%`}
                                        </p>
                                    </div>
                                )}
                            </li>
                        ))}
                    </ol>
                </section>
            )}
        </>
    );
}

export default function StudentProgressDialog({ courseId, enrollment, onClose, onRenew, onRemove }) {
    const dialogRef = useRef(null);
    const titleId = useId();
    const [details, setDetails] = useState(null);
    const [error, setError] = useState("");
    const [retry, setRetry] = useState(0);
    const student = enrollment.student;
    const enrollmentId = enrollment.id;
    const unlimited = new Date(enrollment.expiresAt).getUTCFullYear() >= 9999;
    const close = (next = onClose) => {
        dialogRef.current.close();
        next();
    };

    useEffect(() => {
        const dialog = dialogRef.current;
        const previousOverflow = document.body.style.overflow;
        dialog.showModal();
        document.body.style.overflow = "hidden";
        return () => {
            dialog.close();
            document.body.style.overflow = previousOverflow;
        };
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        enrollmentApi.getStudentProgress(courseId, enrollmentId, controller.signal)
            .then(({ data }) => {
                if (!controller.signal.aborted) setDetails(data);
            })
            .catch((err) => {
                if (!controller.signal.aborted) {
                    setError(err?.response?.data?.message || "Không tải được tiến độ học viên.");
                }
            });
        return () => controller.abort();
    }, [courseId, enrollmentId, retry]);

    return createPortal(
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            onCancel={(event) => {
                event.preventDefault();
                close();
            }}
            className="fixed inset-0 m-auto h-dvh max-h-none w-full max-w-none overflow-hidden bg-[var(--bg)] p-0 text-[var(--ink)] backdrop:bg-black/50 sm:h-[min(48rem,calc(100dvh-2rem))] sm:max-w-xl sm:rounded-2xl"
        >
            <div className="flex h-full min-w-0 flex-col">
                <header className="flex shrink-0 items-center gap-3 border-b border-[var(--line)] bg-[var(--surface)] p-4 pt-[max(1rem,env(safe-area-inset-top))]">
                    <UserAvatar user={student} className="size-11 rounded-full text-sm" />
                    <div className="min-w-0 flex-1">
                        <h2 id={titleId} className="wrap-anywhere text-base font-semibold">{student?.name || "Học viên"}</h2>
                        {student?.studentCode && (
                            <p className="wrap-anywhere text-sm text-[var(--muted)]">{student.studentCode}</p>
                        )}
                        {student?.email && (
                            <p className="wrap-anywhere text-sm text-[var(--muted)]">{student.email}</p>
                        )}
                    </div>
                    <button
                        type="button"
                        aria-label="Đóng chi tiết học viên"
                        onClick={() => close()}
                        className="grid size-11 shrink-0 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-2)]"
                    >
                        <X size={21} />
                    </button>
                </header>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                    <div className="mb-4 flex flex-wrap gap-2">
                        {!unlimited && (
                            <button
                                type="button"
                                onClick={() => close(onRenew)}
                                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--brand-soft)] px-3 text-sm font-semibold text-[var(--brand-text)]"
                            >
                                <CalendarPlus size={16} aria-hidden="true" />
                                Gia hạn
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => close(onRemove)}
                            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--line)] px-3 text-sm font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                        >
                            <Trash2 size={16} aria-hidden="true" />
                            Gỡ khỏi khóa
                        </button>
                    </div>
                    {error ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--danger-soft)] px-3 text-sm text-[var(--danger)]">
                            <p role="alert">{error}</p>
                            <button
                                type="button"
                                className="min-h-11 rounded-lg px-3 font-semibold"
                                onClick={() => {
                                    setError("");
                                    setRetry((value) => value + 1);
                                }}
                            >
                                Thử lại
                            </button>
                        </div>
                    ) : details ? (
                        <ProgressDetails details={details} enrollment={enrollment} />
                    ) : (
                        <p role="status" className="py-8 text-center text-sm text-[var(--muted)]">
                            Đang tải tiến độ học viên...
                        </p>
                    )}
                </div>
            </div>
        </dialog>,
        document.body,
    );
}
