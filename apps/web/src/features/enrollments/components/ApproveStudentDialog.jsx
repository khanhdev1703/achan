import { useId, useLayoutEffect, useRef, useState } from "react";
import { CalendarDays, X } from "lucide-react";
import UserAvatar from "@/components/ui/UserAvatar.jsx";
import enrollmentApi from "@/features/enrollments/api.js";
import { getExpectedEnrollmentExpiry } from "@/features/enrollments/enrollmentExpiry.js";

const monthOptions = [1, 3, 6, 12];
const vietnamDate = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
});

export default function ApproveStudentDialog({ student, courseId, courseDurationMonths, onClose, onApproved, onConflict }) {
    const dialogRef = useRef(null);
    const titleRef = useRef(null);
    const titleId = useId();
    const inputId = useId();
    const previewId = useId();
    const [months, setMonths] = useState(() => String(courseDurationMonths > 0 ? courseDurationMonths : 3));
    const [approvalDate, setApprovalDate] = useState(() => new Date());
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const expiresAt = getExpectedEnrollmentExpiry(approvalDate, Number(months));

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        dialog.showModal();
        titleRef.current?.focus({ preventScroll: true });
        return () => dialog.close();
    }, []);

    const selectMonths = (value) => {
        setMonths(value);
        setApprovalDate(new Date());
        setError("");
    };
    const close = () => {
        if (submitting) return;
        dialogRef.current?.close();
        onClose();
    };
    const submit = async (event) => {
        event.preventDefault();
        if (submitting) return;

        const now = new Date();
        const durationMonths = Number(months);
        setApprovalDate(now);
        if (!getExpectedEnrollmentExpiry(now, durationMonths)) {
            setError(Number.isSafeInteger(durationMonths) && durationMonths > 0
                ? "Thời hạn khóa học quá lớn."
                : "Vui lòng nhập số tháng nguyên lớn hơn 0.");
            return;
        }
        setSubmitting(true);
        setError("");
        try {
            const response = await enrollmentApi.addStudent(courseId, student.id, durationMonths);
            dialogRef.current?.close();
            onApproved(response.data, student);
        } catch (err) {
            if (err?.response?.status === 409) onConflict();
            setError(err?.response?.data?.message || "Không thêm được học sinh. Vui lòng thử lại.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            onCancel={(event) => { event.preventDefault(); close(); }}
            onClick={(event) => { if (event.target === event.currentTarget) close(); }}
            className="fixed inset-0 m-auto h-fit max-h-none w-[calc(100%-1.5rem)] max-w-[400px] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-0 text-[var(--ink)] shadow-2xl backdrop:bg-black/45"
        >
            <form onSubmit={submit} noValidate className="flex max-h-[calc(100dvh-1.5rem-2px)] flex-col">
                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-1.5 [@media(max-height:420px)]:py-1">
                    <h3 ref={titleRef} id={titleId} tabIndex={-1} className="text-base font-semibold outline-none">Duyệt đăng ký</h3>
                    <button type="button" onClick={close} disabled={submitting} aria-label="Đóng duyệt đăng ký" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-2)] disabled:opacity-50">
                        <X size={19} aria-hidden="true" />
                    </button>
                </div>

                <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain p-4 [@media(max-height:420px)]:space-y-2 [@media(max-height:420px)]:py-2">
                    <div className="flex items-center gap-2.5">
                        <UserAvatar user={student} className="h-10 w-10 rounded-full text-sm" />
                        <div className="min-w-0">
                            <p className="break-words text-sm font-semibold">{student.name}</p>
                            <p className="break-all text-xs leading-5 text-[var(--muted)]">{student.studentCode || "Chưa có mã học sinh"}</p>
                        </div>
                    </div>
                    <div>
                        <label htmlFor={inputId} className="block text-sm font-medium">Số tháng học</label>
                        <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                            {monthOptions.map((option) => (
                                <button key={option} type="button" disabled={submitting} aria-pressed={Number(months) === option} onClick={() => selectMonths(String(option))}
                                    className="min-h-11 rounded-lg border border-[var(--line)] px-1 text-sm font-medium text-[var(--muted)] aria-pressed:border-[var(--brand)] aria-pressed:bg-[var(--brand-soft)] aria-pressed:text-[var(--brand-text)] disabled:opacity-50">
                                    {option} tháng
                                </button>
                            ))}
                        </div>
                        <input id={inputId} type="number" inputMode="numeric" min="1" step="1" required value={months}
                            onChange={(event) => selectMonths(event.target.value)} disabled={submitting} aria-describedby={previewId}
                            className="mt-1.5 min-h-11 w-full min-w-0 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-base outline-none focus:border-[var(--brand)] disabled:opacity-50" />
                    </div>
                </div>

                <div className="shrink-0 border-t border-[var(--line)] px-4 py-2.5 [@media(max-height:420px)]:py-1.5">
                    <p id={previewId} role="status" className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg bg-[var(--surface-2)] px-3 py-2 text-sm">
                        <span className="flex items-center gap-1.5 text-[var(--muted)]"><CalendarDays size={16} aria-hidden="true" />Hết hạn dự kiến</span>
                        {expiresAt ? <time dateTime={expiresAt.toISOString()} className="font-semibold tabular-nums">{vietnamDate.format(expiresAt)}</time> : <span>—</span>}
                    </p>
                    {error && <p role="alert" className="mb-2 text-sm leading-5 text-[var(--danger)]">{error}</p>}
                    <div className="grid grid-cols-2 gap-2">
                        <button type="button" onClick={close} disabled={submitting} className="min-h-11 rounded-full border border-[var(--line)] px-2 text-sm font-medium text-[var(--muted)] disabled:opacity-50">Hủy</button>
                        <button type="submit" disabled={submitting} className="min-h-11 rounded-full bg-[var(--brand-solid)] px-2 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-50">
                            {submitting ? "Đang duyệt..." : "Xác nhận duyệt"}
                        </button>
                    </div>
                </div>
            </form>
        </dialog>
    );
}
