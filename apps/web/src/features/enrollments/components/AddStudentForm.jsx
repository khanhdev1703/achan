import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search, Plus, X, Check, Clock3, UserPlus } from "lucide-react";
import enrollmentApi from "@/features/enrollments/api.js";
import ApproveStudentDialog from "@/features/enrollments/components/ApproveStudentDialog.jsx";
import UserAvatar from "@/components/ui/UserAvatar.jsx";
import appToast from "@/lib/toast.js";
import convertToVNTime from "@/lib/format/convertTimeVN.js";

export default function AddStudentForm({ courseId, courseDurationMonths, onAdded }) {
    const [searchRequest, setSearchRequest] = useState(null);
    const open = searchRequest !== null;
    const dialogRef = useRef(null);
    const triggerRef = useRef(null);
    const titleRef = useRef(null);
    const approveTriggerRef = useRef(null);
    const titleId = useId();
    useLayoutEffect(() => {
        if (!open) return;
        const dialog = dialogRef.current;
        const trigger = triggerRef.current;
        const origin = trigger.getBoundingClientRect();
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        dialog.showModal();
        titleRef.current?.focus({ preventScroll: true });

        let expansion;
        let contentReveal;
        if (window.matchMedia("(width < 48rem) and (prefers-reduced-motion: no-preference)").matches) {
            const frame = dialog.getBoundingClientRect();
            const top = Math.max(0, origin.top - frame.top);
            const right = Math.max(0, frame.right - origin.right);
            const bottom = Math.max(0, frame.bottom - origin.bottom);
            const left = Math.max(0, origin.left - frame.left);
            expansion = dialog.animate([
                {
                    clipPath: `inset(${top}px ${right}px ${bottom}px ${left}px round ${origin.height / 2}px)`,
                    backgroundColor: getComputedStyle(trigger).backgroundColor,
                },
                { clipPath: "inset(0px round 0px)", backgroundColor: getComputedStyle(dialog).backgroundColor },
            ], { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
            contentReveal = dialog.firstElementChild.animate([{ opacity: 0 }, { opacity: 1 }], {
                delay: 55,
                duration: 210,
                fill: "backwards",
                easing: "ease-out",
            });
        }

        return () => {
            expansion?.cancel();
            contentReveal?.cancel();
            dialog.close();
            document.body.style.overflow = previousOverflow;
        };
    }, [open]);
    const [selected, setSelected] = useState(null);
    const [query, setQuery] = useState("");
    const [searchResponse, setSearchResponse] = useState(null);
    const keyword = query.trim();
    const matchesQuery = searchRequest?.keyword === keyword;
    const response = matchesQuery && searchResponse?.request === searchRequest ? searchResponse : null;
    const searching = matchesQuery && !response;
    const results = response?.students;

    useEffect(() => {
        if (!searchRequest) return;
        const controller = new AbortController();
        const { signal } = controller;
        const load = async () => {
            try {
                const result = await enrollmentApi.searchStudents(courseId, searchRequest.keyword, signal);
                if (!signal.aborted) {
                    setSearchResponse({ request: searchRequest, students: result.data || [] });
                }
            } catch (err) {
                if (!signal.aborted) {
                    setSearchResponse({
                        request: searchRequest,
                        error: err?.response?.data?.message || "Không tải được danh sách học sinh. Vui lòng thử lại.",
                    });
                }
            }
        };
        load();
        return () => controller.abort();
    }, [courseId, searchRequest]);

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
    const search = (event) => {
        event.preventDefault();
        if (searching || keyword.length < 2) return;
        setSearchRequest({ keyword });
    };
    const updateQuery = (event) => {
        const value = event.target.value;
        setQuery(value);
        if (!value.trim() && searchRequest?.keyword) {
            setSearchRequest({ keyword: "" });
        }
    };
    const chooseStudent = (student, trigger) => {
        approveTriggerRef.current = trigger;
        setSelected(student);
    };
    const closeApproval = () => {
        setSelected(null);
        const trigger = approveTriggerRef.current;
        const focusTarget = trigger?.isConnected ? trigger : titleRef.current;
        focusTarget?.focus({ preventScroll: true });
    };
    const resetForm = () => {
        dialogRef.current?.close();
        triggerRef.current?.focus({ preventScroll: true });
        setSelected(null);
        setQuery("");
        setSearchRequest(null);
        setSearchResponse(null);
    };
    const handleApproved = (enrollment, student) => {
        onAdded(enrollment);
        resetForm();
        appToast.success(`Đã thêm ${student.name} vào khóa học.`);
    };
    const inputClass = "min-h-11 w-full min-w-0 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-base text-[var(--ink)] outline-none focus:border-[var(--brand)]";
    return (
        <div className="shrink-0">
            <button ref={triggerRef} type="button" aria-label="Thêm học viên" aria-haspopup="dialog" onClick={() => setSearchRequest({ keyword: "" })} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[var(--brand-solid)] px-3 py-2 text-sm font-semibold text-white">
                <Plus size={18} aria-hidden="true" />
                Thêm
            </button>
            {open && createPortal(
                <dialog
                    ref={dialogRef}
                    aria-labelledby={titleId}
                    onKeyDown={trapFocus}
                    onCancel={(event) => { event.preventDefault(); resetForm(); }}
                    onClick={(event) => { if (event.target === event.currentTarget) resetForm(); }}
                    className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-[var(--surface)] p-0 text-[var(--ink)] backdrop:bg-transparent md:m-auto md:h-fit md:w-[calc(100%-1.5rem)] md:max-w-lg md:rounded-2xl md:border md:border-[var(--line)] md:shadow-2xl md:backdrop:bg-black/45 md:backdrop:backdrop-blur-[2px]"
                >
                    <section className="flex h-full flex-col pt-[env(safe-area-inset-top)] md:h-auto md:max-h-[calc(100dvh-1.5rem-2px)] md:pt-0">
                        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-2 sm:px-5">
                            <h3 ref={titleRef} id={titleId} tabIndex={-1} className="text-lg font-semibold text-[var(--ink)] outline-none">Danh sách đăng ký</h3>
                            <button type="button" onClick={resetForm} aria-label="Đóng thêm học sinh" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-2)]"><X size={19} aria-hidden="true" /></button>
                        </div>
                        <div className="flex min-h-0 flex-1 flex-col md:max-h-[29rem]">
                            <form onSubmit={search} className="flex shrink-0 gap-2 border-b border-[var(--line)] px-4 py-3 sm:px-5">
                                <input aria-label="Tên hoặc mã học sinh cần thêm" value={query} onChange={updateQuery} placeholder="Nhập tên hoặc mã học sinh" minLength={2} maxLength={100} required className={`${inputClass} flex-1`} />
                                <button type="submit" aria-label={searching && keyword ? "Đang tìm học sinh" : "Tìm học sinh"} disabled={searching || keyword.length < 2} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--brand-solid)] px-3 text-sm font-semibold text-white disabled:opacity-50">
                                    <Search size={17} aria-hidden="true" />{searching && keyword ? "Đang tìm" : "Tìm"}
                                </button>
                            </form>
                            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[var(--surface-3)] px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-5 md:pb-5">
                                {searching && <p role="status" className="text-sm text-[var(--muted)]">{keyword ? "Đang tìm học sinh..." : "Đang tải danh sách học sinh..."}</p>}
                                {response?.error && (
                                    <div className="flex flex-wrap items-center justify-between gap-x-3">
                                        <p role="alert" className="text-sm leading-6 text-[var(--danger)]">{response.error}</p>
                                        <button type="button" onClick={() => setSearchRequest({ keyword })} className="min-h-11 px-2 text-sm font-semibold text-[var(--brand-text)]">Thử lại</button>
                                    </div>
                                )}
                                {results && (!results.length ? (
                                    <p role="status" className="text-sm leading-6 text-[var(--muted)]">
                                        {keyword ? "Không tìm thấy học sinh. Hãy kiểm tra tên hoặc mã của tài khoản đã đăng ký." : "Chưa có học sinh nào."}
                                    </p>
                                ) : <>
                                    <p role="status" className="mb-3 text-sm leading-5 text-[var(--muted)]">
                                        {keyword ? `${results.length} kết quả` : `${results.length} học viên`}
                                        {keyword && results.length === 20 ? ". Nhập từ khóa cụ thể hơn để thu hẹp kết quả." : ""}
                                    </p>
                                    <ul role="list" aria-label={keyword ? "Kết quả tìm học sinh" : "Tất cả học sinh"} className="space-y-2.5">
                                        {results.map((student) => (
                                            <li key={student.id} className="min-w-0 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3">
                                                <div className="flex items-center gap-2.5">
                                                    <UserAvatar user={student} className="h-10 w-10 rounded-full text-sm" />
                                                    <div className="min-w-0 flex-1">
                                                        <h4 className="break-words text-[15px] font-semibold leading-6">{student.name}</h4>
                                                        <p className="break-words text-xs leading-5 text-[var(--muted)]">{student.studentCode ? `Mã học viên ${student.studentCode}` : "Chưa có mã học viên"}</p>
                                                    </div>
                                                </div>
                                                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg bg-[var(--surface-3)] px-2.5 py-1.5 text-xs font-medium">
                                                    {student.enrollmentStatus === "EXPIRED" ? (
                                                        <span className="leading-5 text-[var(--danger)]">Đã hết hạn</span>
                                                    ) : student.enrollmentStatus === "ACTIVE" ? (
                                                        <span className="flex items-center gap-1.5 leading-5 text-[var(--muted)]"><Check size={14} aria-hidden="true" />Đã có trong khóa</span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1.5 leading-5 text-[var(--brand-text)]">
                                                            <UserPlus size={14} aria-hidden="true" />Đăng ký mới
                                                        </span>
                                                    )}
                                                    {student.createdAt && (
                                                        <time dateTime={student.createdAt} title="Ngày đăng ký tài khoản" className="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap text-right leading-5 text-[var(--muted)] tabular-nums">
                                                            <Clock3 size={14} aria-hidden="true" />
                                                            <span className="sr-only">Đăng ký tài khoản lúc </span>
                                                            {convertToVNTime(student.createdAt)}
                                                        </time>
                                                    )}
                                                </div>
                                                {!student.enrollmentStatus && (
                                                    <button type="button" aria-haspopup="dialog" onClick={(event) => chooseStudent(student, event.currentTarget)} aria-label={`Duyệt đăng ký của ${student.name} ${student.studentCode || ""}`} className="mt-2 ml-auto flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--brand-solid-hover)]">
                                                        <Check size={16} aria-hidden="true" />Duyệt đăng ký
                                                    </button>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                </>)}
                            </div>
                        </div>
                    </section>
                </dialog>,
                document.body,
            )}
            {selected && createPortal(
                <ApproveStudentDialog
                    student={selected}
                    courseId={courseId}
                    courseDurationMonths={courseDurationMonths}
                    onClose={closeApproval}
                    onApproved={handleApproved}
                    onConflict={() => setSearchRequest({ keyword })}
                />,
                document.body,
            )}
        </div>
    );
}
