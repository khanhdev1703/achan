import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, X } from "lucide-react";
import useTeacherRequestStore from "@/stores/teacherRequestStore.js";

export default function ReviewEnrollmentModal({ request, onClose }) {
    const dialogRef = useRef(null);
    const titleId = useId();
    const inputId = useId();
    const hintId = useId();
    const [months, setMonths] = useState(String(request.durationMonths));
    const review = useTeacherRequestStore((state) => state.review);
    const busy = useTeacherRequestStore((state) => state.reviewingIds.includes(request.id));
    const renewal = request.type === "RENEW";
    const unlimited = !renewal && request.durationMonths === 0 && months === "0";
    const options = [...new Set([1, 3, 6, 12, request.durationMonths])]
        .filter((value) => Number.isInteger(value) && value > 0)
        .sort((a, b) => a - b);

    useEffect(() => {
        const dialog = dialogRef.current;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        dialog.showModal();
        return () => {
            dialog.close();
            document.body.style.overflow = previousOverflow;
        };
    }, []);

    const close = () => {
        if (!busy) onClose();
    };
    const submit = async (event) => {
        event.preventDefault();
        if (busy) return;
        const result = await review(request, "APPROVED", Number(months));
        if (result) onClose();
    };

    return createPortal(
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            onCancel={(event) => {
                event.preventDefault();
                close();
            }}
            onClick={(event) => {
                if (event.target !== event.currentTarget) return;
                const rect = event.currentTarget.getBoundingClientRect();
                if (event.clientX < rect.left || event.clientX > rect.right ||
                    event.clientY < rect.top || event.clientY > rect.bottom) close();
            }}
            className="fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[calc(100dvh-2rem)] w-full max-w-[420px] overflow-hidden rounded-t-3xl border border-[var(--line)] bg-[var(--surface)] p-0 text-[var(--ink)] shadow-xl backdrop:bg-black/40 backdrop:backdrop-blur-[2px] sm:inset-0 sm:my-auto sm:rounded-3xl"
        >
            <form onSubmit={submit} className="flex max-h-[calc(100dvh-2rem)] flex-col">
                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-3">
                    <h2 id={titleId} className="flex min-w-0 items-center gap-2 text-base font-semibold">
                        <CalendarDays size={18} className="shrink-0 text-[var(--brand-text)]" />
                        Duyệt {renewal ? "gia hạn" : "đăng ký"}
                    </h2>
                    <button type="button" onClick={close} disabled={busy} aria-label="Đóng"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-2)] disabled:opacity-50">
                        <X size={18} />
                    </button>
                </div>
                <div className="min-h-0 overflow-y-auto px-4 py-4">
                    <div className="rounded-xl bg-[var(--surface-3)] px-3.5 py-3">
                        <p className="break-words text-sm font-semibold">{request.student?.name || "Học sinh"}</p>
                        <p className="mt-1 break-words text-sm text-[var(--muted)]">{request.course.title}</p>
                        <p className="mt-2 text-sm text-[var(--ink-2)]">
                            Thời hạn yêu cầu: {request.durationMonths === 0 ? "Không giới hạn" : `${request.durationMonths} tháng`}
                        </p>
                    </div>
                    <label htmlFor={inputId} className="mt-4 block text-sm font-medium">
                        {renewal ? "Số tháng gia hạn thêm" : "Số tháng được học"}
                    </label>
                    <div className="mt-2 grid grid-cols-4 gap-2">
                        {options.map((option) => (
                            <button key={option} type="button" disabled={busy}
                                aria-pressed={Number(months) === option}
                                onClick={() => setMonths(String(option))}
                                className={`min-h-11 rounded-xl border px-1 text-sm font-semibold disabled:opacity-50 ${Number(months) === option
                                    ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-text)]"
                                    : "border-[var(--line)] text-[var(--muted)] hover:bg-[var(--surface-3)]"}`}>
                                {option} tháng
                            </button>
                        ))}
                    </div>
                    {!renewal && request.durationMonths === 0 && (
                        <button type="button" disabled={busy} aria-pressed={unlimited} onClick={() => setMonths("0")}
                            className={`mt-2 min-h-11 w-full rounded-xl border px-3 text-sm font-medium disabled:opacity-50 ${unlimited ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-text)]" : "border-[var(--line)] text-[var(--muted)]"}`}>
                            Không giới hạn
                        </button>
                    )}
                    <div className="mt-3 flex items-center gap-3">
                        <input id={inputId} type="number" inputMode="numeric" min="1" step="1" required
                            value={unlimited ? "" : months} disabled={busy || unlimited}
                            onChange={(event) => setMonths(event.target.value)}
                            placeholder={unlimited ? "Không giới hạn" : "Nhập số tháng khác"}
                            aria-describedby={hintId}
                            className="min-h-11 min-w-0 flex-1 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-base outline-none focus:border-[var(--brand)] disabled:opacity-60" />
                        <span className="text-sm text-[var(--muted)]">tháng</span>
                    </div>
                    <p id={hintId} className="mt-3 text-sm leading-6 text-[var(--muted)]">
                        {unlimited ? "Học sinh được học không giới hạn thời gian." : renewal
                            ? "Thời hạn mới được cộng từ ngày hết hạn hiện tại; nếu đã hết hạn thì tính từ lúc duyệt."
                            : "Bạn có thể nhập số tháng bất kỳ. Thời hạn học được tính từ lúc duyệt."}
                    </p>
                </div>
                <div className="flex shrink-0 gap-2 border-t border-[var(--line)] px-4 py-3 pb-[calc(0.75rem_+_env(safe-area-inset-bottom))]">
                    <button type="button" onClick={close} disabled={busy}
                        className="min-h-11 flex-1 rounded-full border border-[var(--line)] text-sm font-medium text-[var(--muted)] disabled:opacity-50">
                        Hủy
                    </button>
                    <button type="submit" disabled={busy}
                        className="min-h-11 flex-[1.4] rounded-full bg-[var(--brand-solid)] text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-50">
                        {busy ? "Đang xử lý..." : "Xác nhận"}
                    </button>
                </div>
            </form>
        </dialog>,
        document.body,
    );
}
