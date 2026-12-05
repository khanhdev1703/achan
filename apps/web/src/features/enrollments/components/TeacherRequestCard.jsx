import { useState } from "react";
import { CalendarPlus, Check, CheckCircle2, Clock3, UserPlus, X } from "lucide-react";
import { Link } from "react-router-dom";
import useTeacherRequestStore from "@/stores/teacherRequestStore.js";
import convertToVNTime from "@/lib/format/convertTimeVN.js";
import UserAvatar from "@/components/ui/UserAvatar.jsx";
import ReviewEnrollmentModal from "./ReviewEnrollmentModal.jsx";

export default function TeacherRequestCard({ request, showCourse = true }) {
    const [reviewOpen, setReviewOpen] = useState(false);
    const review = useTeacherRequestStore((state) => state.review);
    const busy = useTeacherRequestStore((state) => state.reviewingIds.includes(request.id));
    const renewal = request.type === "RENEW";
    const name = request.student?.name || "Học sinh";
    const pending = request.status === "PENDING";
    const Icon = renewal ? CalendarPlus : UserPlus;
    return (
        <article
            aria-label={`Yêu cầu của ${name}`}
            className="min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-card sm:p-5"
        >
            <div className="flex items-start gap-3">
                <UserAvatar user={request.student} name={name} className="h-11 w-11 rounded-full text-sm" />
                <div className="min-w-0 flex-1">
                    <h3 className="break-words text-[15px] font-semibold leading-6 text-[var(--ink)]">
                        {name}
                    </h3>
                    <p className="break-all text-xs leading-5 text-[var(--muted)]">
                        {request.student?.studentCode || "Chưa có mã học sinh"}
                    </p>
                </div>
                {pending && (
                    <span className="hidden shrink-0 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent)] sm:inline-flex">
                        Chờ duyệt
                    </span>
                )}
            </div>
            {showCourse && (
                <Link
                    to={`/teacher/courses/${request.courseId}`}
                    className="mt-3 flex min-h-11 items-center break-words text-sm font-medium leading-6 text-[var(--brand-text)] hover:underline"
                >
                    {request.course.title}
                </Link>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium">
                <span
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 ${renewal ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "bg-[var(--brand-soft)] text-[var(--brand-text)]"}`}
                >
                    <Icon size={14} />
                    {renewal ? "Gia hạn" : "Đăng ký mới"}
                </span>
                <span className="text-[var(--ink-2)]">
                    {request.durationMonths
                        ? renewal
                            ? `Thêm ${request.durationMonths} tháng`
                            : `${request.durationMonths} tháng từ khi duyệt`
                        : "Không giới hạn thời gian"}
                </span>
            </div>
            <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-[var(--muted)]">
                <Clock3 size={13} className="mt-1 shrink-0" />
                {convertToVNTime(request.createdAt)}
            </p>
            {pending ? (
                <div className="mt-4 grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-2 border-t border-[var(--line)] pt-4 sm:gap-3">
                    <button
                        type="button"
                        disabled={busy}
                        aria-label={`Từ chối yêu cầu của ${name}`}
                        onClick={() => review(request, "REJECTED")}
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-[var(--line)] px-3 text-sm font-semibold text-[var(--muted)] transition hover:border-[var(--danger)]/30 hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] disabled:opacity-50"
                    >
                        <X size={16} />
                        Từ chối
                    </button>
                    <button
                        type="button"
                        disabled={busy}
                        aria-label={`Duyệt ${renewal ? "gia hạn" : "đăng ký"} của ${name}`}
                        onClick={() => setReviewOpen(true)}
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[var(--brand-solid)] px-3 text-sm font-semibold text-white transition hover:bg-[var(--brand-solid-hover)] disabled:opacity-50"
                    >
                        <Check size={16} />
                        {busy ? "Đang xử lý..." : renewal ? "Duyệt gia hạn" : "Duyệt đăng ký"}
                    </button>
                </div>
            ) : (
                <p
                    className={`mt-4 flex items-center gap-2 border-t border-[var(--line)] pt-3 text-sm font-medium ${request.status === "APPROVED" ? "text-[var(--success)]" : "text-[var(--muted)]"}`}
                >
                    {request.status === "APPROVED" ? <CheckCircle2 size={16} /> : <X size={16} />}
                    {request.status === "APPROVED" ? "Đã duyệt" : "Đã từ chối"}
                    {request.reviewedAt ? ` · ${convertToVNTime(request.reviewedAt)}` : ""}
                </p>
            )}
            {reviewOpen && pending && (
                <ReviewEnrollmentModal
                    key={`${request.id}:${request.updatedAt}`}
                    request={request}
                    onClose={() => setReviewOpen(false)}
                />
            )}
        </article>
    );
}
