import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search, Plus, X, ArrowLeft } from "lucide-react";
import enrollmentApi from "@/features/enrollments/api.js";
import UserAvatar from "@/components/ui/UserAvatar.jsx";
import appToast from "@/lib/toast.js";

export default function AddStudentForm({ courseId, courseDurationMonths, onAdded }) {
    const [open, setOpen] = useState(false);
    const dialogRef = useRef(null);
    const titleId = useId();
    useEffect(() => {
        if (!open) return;
        const dialog = dialogRef.current;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        dialog.showModal();
        return () => {
            dialog.close();
            document.body.style.overflow = previousOverflow;
        };
    }, [open]);
    const [selected, setSelected] = useState(null);
    const [months, setMonths] = useState(String(courseDurationMonths > 0 ? courseDurationMonths : 3));
    const [query, setQuery] = useState("");
    const [results, setResults] = useState(null);
    const [error, setError] = useState("");
    const [searching, setSearching] = useState(false);
    const [adding, setAdding] = useState(null);
    useEffect(() => {
        if (open) dialogRef.current?.querySelector("input")?.focus();
    }, [open, selected]);
    const trapFocus = (event) => {
        if (event.key !== "Tab") return;
        const elements = [...dialogRef.current.querySelectorAll("button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]")];
        const first = elements[0];
        const last = elements[elements.length - 1];
        if (!first) { event.preventDefault(); return; }
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    };
    const search = async (event) => {
        event.preventDefault();
        if (searching || adding) return;
        setSearching(true);
        setError("");
        setResults(null);
        try {
            const response = await enrollmentApi.searchStudents(courseId, query.trim());
            setResults(response.data || []);
        } catch (err) {
            setError(err?.response?.data?.message || "Không tìm được học sinh. Vui lòng thử lại.");
        } finally { setSearching(false); }
    };
    const close = () => {
        if (searching || adding) return;
        setOpen(false);
        setSelected(null);
        setResults(null);
        setQuery("");
        setError("");
    };
    const add = async (event) => {
        event.preventDefault();
        const student = selected;
        const durationMonths = Number(months);
        if (!student || !Number.isSafeInteger(durationMonths) || durationMonths < 1) {
            setError("Vui lòng nhập số tháng nguyên lớn hơn 0.");
            return;
        }
        if (adding) return;
        setAdding(student.id);
        setError("");
        try {
            const response = await enrollmentApi.addStudent(courseId, student.id, durationMonths);
            onAdded(response.data);
            setOpen(false);
            setSelected(null);
            setResults(null);
            setQuery("");
            appToast.success(`Đã thêm ${student.name} vào khóa học.`);
        } catch (err) {
            setError(err?.response?.data?.message || "Không thêm được học sinh. Vui lòng thử lại.");
        } finally { setAdding(null); }
    };
    const inputClass = "min-h-11 w-full min-w-0 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-base text-[var(--ink)] outline-none focus:border-[var(--brand)]";
    return (
        <div className="shrink-0">
            <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--brand-solid)] px-3 py-2 text-sm font-semibold text-white sm:px-3">
                <Plus size={18} aria-hidden="true" />
                Thêm
            </button>
            {open && createPortal(
                <dialog
                    ref={dialogRef}
                    aria-labelledby={titleId}
                    onKeyDown={trapFocus}
                    onCancel={(event) => { event.preventDefault(); close(); }}
                    onClick={(event) => { if (event.target === event.currentTarget) close(); }}
                    className="fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-0 text-[var(--ink)] shadow-2xl backdrop:bg-black/45 backdrop:backdrop-blur-[2px]"
                >
                    <section aria-label="Thêm học sinh" className="p-4 sm:p-5">
                        <div className="sticky -top-4 z-10 -mx-4 -mt-4 flex items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--surface)] px-4 py-2 sm:-top-5 sm:-mx-5 sm:-mt-5 sm:px-5">
                            <h3 id={titleId} className="text-base font-semibold text-[var(--ink)]">{selected ? "Chọn thời hạn học" : "Tìm học sinh"}</h3>
                            <button type="button" onClick={close} disabled={searching || Boolean(adding)} aria-label="Đóng thêm học sinh" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-2)] disabled:opacity-50"><X size={19} /></button>
                        </div>
                        {!selected ? <>
                            <form onSubmit={search} className="mt-3 flex flex-col gap-2 sm:flex-row">
                                <input aria-label="Tên hoặc mã học sinh cần thêm" value={query} onChange={(event) => { setQuery(event.target.value); setResults(null); setError(""); }} placeholder="Nhập tên hoặc mã học sinh" minLength={2} maxLength={100} required disabled={searching} className={`${inputClass} flex-1`} />
                                <button type="submit" disabled={searching || query.trim().length < 2} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white disabled:opacity-50"><Search size={17} />{searching ? "Đang tìm..." : "Tìm học sinh"}</button>
                            </form>
                            {results && <div aria-live="polite" className="mt-3">
                                {!results.length ? <p className="text-sm leading-6 text-[var(--muted)]">Không tìm thấy học sinh. Hãy kiểm tra tên hoặc mã của tài khoản đã đăng ký.</p> : <>
                                    <p className="mb-2 text-xs leading-5 text-[var(--muted)]">Đối chiếu mã học sinh để tránh chọn nhầm người trùng tên.{results.length === 20 ? " Nhập cụ thể hơn để thu hẹp kết quả." : ""}</p>
                                    <ul className="max-h-80 space-y-2 overflow-y-auto">
                                        {results.map((student) => <li key={student.id} className="flex items-center gap-3 rounded-xl bg-[var(--surface-2)] p-3">
                                            <UserAvatar user={student} className="h-11 w-11 shrink-0 rounded-full text-sm" />
                                            <div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold text-[var(--ink)]">{student.name}</p><p className="mt-1 break-all text-xs text-[var(--muted)]">{student.studentCode || "Chưa có mã học sinh"}</p></div>
                                            <button type="button" onClick={() => { setSelected(student); setError(""); }} aria-label={`Chọn ${student.name} ${student.studentCode || ""}`} className="min-h-11 shrink-0 rounded-xl bg-[var(--brand-soft)] px-3 text-sm font-semibold text-[var(--brand-text)]">Chọn</button>
                                        </li>)}
                                    </ul>
                                </>}
                            </div>}
                        </> : <form onSubmit={add} className="mt-3 space-y-4">
                            <div className="flex items-center gap-3 rounded-xl bg-[var(--surface-2)] p-3">
                                <UserAvatar user={selected} className="h-11 w-11 shrink-0 rounded-full text-sm" />
                                <div className="min-w-0"><p className="break-words text-sm font-semibold text-[var(--ink)]">{selected.name}</p><p className="mt-1 break-all text-xs text-[var(--muted)]">{selected.studentCode || "Chưa có mã học sinh"}</p></div>
                            </div>
                            <label className="block text-sm font-medium text-[var(--ink)]">
                                Số tháng học
                                <input type="number" inputMode="numeric" min="1" step="1" required value={months} onChange={(event) => setMonths(event.target.value)} disabled={Boolean(adding)} className={`${inputClass} mt-2`} />
                            </label>
                            <p className="text-xs leading-5 text-[var(--muted)]">Thời hạn được tính từ ngày thêm học sinh vào khóa học.</p>
                            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                                <button type="button" onClick={() => { setSelected(null); setError(""); }} disabled={Boolean(adding)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--line)] px-4 text-sm text-[var(--muted)] disabled:opacity-50"><ArrowLeft size={16} />Chọn lại học sinh</button>
                                <button type="submit" disabled={Boolean(adding)} className="min-h-11 rounded-xl bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white disabled:opacity-50">{adding ? "Đang thêm..." : "Thêm vào khóa học"}</button>
                            </div>
                        </form>}
                        {error && <p role="alert" className="mt-3 text-sm leading-6 text-[var(--danger)]">{error}</p>}
                    </section>
                </dialog>,
                document.body,
            )}
        </div>
    );
}
