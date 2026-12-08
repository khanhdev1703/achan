import AddStudentForm from "@/features/enrollments/components/AddStudentForm.jsx";
import UserAvatar from "@/components/ui/UserAvatar.jsx";
import { useEffect, useRef, useState } from "react";
import { CalendarDays, CalendarPlus, ChevronRight, Clock, Ellipsis, Filter, RefreshCw, Search, Trash2, Users } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import enrollmentApi from "@/features/enrollments/api.js";
import RemoveStudentModal from "@/features/enrollments/components/RemoveStudentModal.jsx";
import RenewEnrollmentModal from "@/features/enrollments/components/RenewEnrollmentModal.jsx";
import StudentProgressDialog from "@/features/enrollments/components/StudentProgressDialog.jsx";
import convertToVNTime from "@/lib/format/convertTimeVN.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;
const FILTER_DAYS = 7;
const vietnamDay = (time) => Math.floor((time + VIETNAM_OFFSET_MS) / DAY_MS);
const matchesSearch = (student, search) =>
    `${student?.name || ""} ${student?.studentCode || ""} ${student?.email || ""}`
        .toLocaleLowerCase("vi")
        .includes(search.trim().toLocaleLowerCase("vi"));

function getAccessStatus(expiresAt, now) {
    const expiry = new Date(expiresAt);
    if (+expiry <= now) return "EXPIRED";
    if (expiry.getUTCFullYear() >= 9999) return "UNLIMITED";
    if (+expiry - now <= FILTER_DAYS * DAY_MS) return "EXPIRING";
    return "ACTIVE";
}

function matchesProgress(progress, filter, now) {
    if (filter === "NOT_STARTED") return !progress.lastStudiedAt;
    if (filter === "INACTIVE") {
        return Boolean(progress.lastStudiedAt && vietnamDay(now) - vietnamDay(Date.parse(progress.lastStudiedAt)) >= FILTER_DAYS);
    }
    if (filter === "COMPLETE") return progress.isComplete;
    return true;
}

function getLastStudiedLabel(lastStudiedAt, now) {
    if (!lastStudiedAt) return "Chưa mở bài";
    const days = vietnamDay(now) - vietnamDay(Date.parse(lastStudiedAt));
    if (days <= 0) return "Hôm nay";
    if (days === 1) return "Hôm qua";
    return `${days} ngày trước`;
}

function getAccessLabel(expiresAt, now, access, short = false) {
    if (access === "EXPIRED") return "Đã hết hạn";
    if (access === "UNLIMITED") return "Không giới hạn";
    const expiry = Date.parse(expiresAt);
    if (vietnamDay(expiry) === vietnamDay(now)) return "Hết hạn hôm nay";
    const remaining = `${Math.ceil((expiry - now) / DAY_MS)} ngày`;
    return short ? remaining : `Còn ${remaining}`;
}

function StudentProgressMeter({ progress, name }) {
    const { totalLessons, completedLessons, isComplete } = progress;
    if (totalLessons === 0) {
        return <span className="text-sm text-[var(--muted)]">Chưa có bài học</span>;
    }
    const percentage = isComplete ? 100 : Math.min(99, Math.round(100 * completedLessons / totalLessons));
    return (
        <div className="flex min-w-0 items-center gap-2.5">
            <div
                role="progressbar"
                aria-label={`Tiến độ của ${name}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percentage}
                aria-valuetext={`${completedLessons} trên ${totalLessons} bài hoàn thành (${percentage}%)`}
                className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--line)]"
            >
                <div className="h-full rounded-full bg-[var(--success)]" style={{ width: `${percentage}%` }} />
            </div>
            <span aria-hidden="true" className="min-w-[3ch] shrink-0 text-right text-sm font-bold tabular-nums text-[var(--success)]">
                {percentage}%
            </span>
        </div>
    );
}

function StudentRowActions({ name, unlimited, openUp, onRenew, onRemove }) {
    const [open, setOpen] = useState(false);
    const container = useRef(null);
    const trigger = useRef(null);

    useEffect(() => {
        if (!open) return;
        const closeOutside = (event) => {
            if (!container.current?.contains(event.target)) setOpen(false);
        };
        const closeOnEscape = (event) => {
            if (event.key !== "Escape") return;
            setOpen(false);
            trigger.current?.focus();
        };
        document.addEventListener("pointerdown", closeOutside);
        document.addEventListener("keydown", closeOnEscape);
        return () => {
            document.removeEventListener("pointerdown", closeOutside);
            document.removeEventListener("keydown", closeOnEscape);
        };
    }, [open]);

    const selectAction = (action) => {
        setOpen(false);
        trigger.current?.focus();
        action();
    };
    return (
        <div
            ref={container}
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
            }}
            className="relative flex shrink-0 justify-center"
        >
            <button
                ref={trigger}
                type="button"
                aria-label={`Thao tác với ${name}`}
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className="grid size-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-2)] aria-expanded:bg-[var(--brand-soft)] aria-expanded:text-[var(--brand-text)]"
            >
                <Ellipsis size={20} aria-hidden="true" />
            </button>
            {open && (
                <div className={`absolute end-1 z-20 w-40 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-1 shadow-lg ${openUp ? "bottom-full" : "top-full"}`}>
                    {!unlimited && (
                        <button
                            type="button"
                            aria-label={`Gia hạn cho ${name}`}
                            onClick={() => selectAction(onRenew)}
                            className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm text-[var(--ink)] hover:bg-[var(--surface-2)]"
                        >
                            <CalendarPlus size={16} aria-hidden="true" />
                            Gia hạn
                        </button>
                    )}
                    <button
                        type="button"
                        aria-label={`Gỡ ${name} khỏi lớp`}
                        onClick={() => selectAction(onRemove)}
                        className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                    >
                        <Trash2 size={16} aria-hidden="true" />
                        Gỡ khỏi khóa
                    </button>
                </div>
            )}
        </div>
    );
}

function StudentEntry({ enrollment, now, card, openUp, onDetails, onRenew, onRemove }) {
    const { student, expiresAt, progress } = enrollment;
    const { lastStudiedAt } = progress;
    const name = student?.name || "Học viên";
    const access = getAccessStatus(expiresAt, now);
    const expiryColor = {
        EXPIRED: "text-[var(--danger)]",
        EXPIRING: "text-[var(--accent)]",
        ACTIVE: "text-[var(--success)]",
        UNLIMITED: "text-[var(--muted)]",
    }[access];
    const expirySurface = {
        EXPIRED: "bg-[var(--danger-soft)]",
        EXPIRING: "bg-[var(--accent-soft)]",
        ACTIVE: "bg-[var(--success-soft)]",
        UNLIMITED: "bg-[var(--surface-2)]",
    }[access];
    const activityLabel = getLastStudiedLabel(lastStudiedAt, now);
    const activity = lastStudiedAt
        ? <time dateTime={lastStudiedAt} title={convertToVNTime(lastStudiedAt)}>{activityLabel}</time>
        : activityLabel;
    const expiryLabel = getAccessLabel(expiresAt, now, access, card);
    const expiry = access === "UNLIMITED"
        ? expiryLabel
        : <time dateTime={expiresAt} title={convertToVNTime(expiresAt)}>{expiryLabel}</time>;
    const identity = (
        <>
            <UserAvatar user={student} className={`rounded-full text-sm ${card ? "size-12" : "size-9"}`} />
            <span className="min-w-0">
                <span className={`block wrap-anywhere font-semibold text-[var(--ink)] ${card ? "text-base leading-5" : "text-sm leading-5"}`}>
                    {name}
                </span>
                {student?.studentCode && (
                    <span className="mt-0.5 block wrap-anywhere text-xs font-normal leading-5 text-[var(--muted)]">{student.studentCode}</span>
                )}
            </span>
        </>
    );
    const detailLabel = `Xem tiến độ của ${name} (${student?.studentCode || "chưa có mã"})`;
    const meter = <StudentProgressMeter progress={progress} name={name} />;

    if (card) {
        return (
            <li className="relative min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-sm">
                <button
                    type="button"
                    aria-label={detailLabel}
                    onClick={onDetails}
                    className="flex min-h-11 w-full min-w-0 items-center gap-3 rounded-xl text-start outline-none after:absolute after:inset-0 after:z-10 after:rounded-2xl after:content-[''] focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-[var(--brand)]"
                >
                    {identity}
                    <ChevronRight size={20} aria-hidden="true" className="ms-auto shrink-0 text-[var(--muted)]" />
                </button>
                <div className="mt-3 flex items-center gap-3">
                    <span className="shrink-0 text-sm text-[var(--muted)]">Tiến độ</span>
                    <div className="min-w-0 flex-1">{meter}</div>
                </div>
                <dl className="mt-3 grid grid-cols-2 border-t border-[var(--line)] pt-3">
                    <div className="min-w-0 pe-2">
                        <dt className="flex items-center gap-1.5 text-xs leading-5 text-[var(--muted)]">
                            <Clock size={15} aria-hidden="true" className="shrink-0 text-[var(--success)]" />
                            Mở bài gần nhất
                        </dt>
                        <dd className="mt-0.5 wrap-anywhere text-sm font-semibold leading-5 text-[var(--ink)]">{activity}</dd>
                    </div>
                    <div className="min-w-0 border-s border-[var(--line)] ps-3">
                        <dt className="flex items-center gap-1.5 text-xs leading-5 text-[var(--muted)]">
                            <CalendarDays size={15} aria-hidden="true" className="shrink-0 text-[var(--success)]" />
                            Hạn học
                        </dt>
                        <dd className={`mt-0.5 inline-block max-w-full wrap-anywhere rounded-full px-2 py-0.5 text-sm font-semibold leading-5 ${expiryColor} ${expirySurface}`}>
                            {expiry}
                        </dd>
                    </div>
                </dl>
            </li>
        );
    }
    return (
        <tr className="border-b border-[var(--line)] last:border-b-0 hover:bg-[var(--surface-2)]">
            <th scope="row" className="ps-4 pe-3 text-start">
                <button
                    type="button"
                    aria-label={detailLabel}
                    onClick={onDetails}
                    className="flex min-h-11 w-full min-w-0 items-center gap-3 rounded-lg px-1 py-2.5 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--brand)]"
                >
                    {identity}
                </button>
            </th>
            <td className="px-3 py-2">{meter}</td>
            <td className="px-3 py-2 text-sm leading-5 text-[var(--muted)]">{activity}</td>
            <td className={`px-3 py-2 text-sm font-medium leading-5 ${expiryColor}`}>{expiry}</td>
            <td>
                <StudentRowActions
                    name={name}
                    unlimited={access === "UNLIMITED"}
                    openUp={openUp}
                    onRenew={onRenew}
                    onRemove={onRemove}
                />
            </td>
        </tr>
    );
}

export default function CourseEnrollmentsPage() {
    const { course } = useOutletContext();
    const [enrollments, setEnrollments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [reloadKey, setReloadKey] = useState(0);
    const [search, setSearch] = useState("");
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [accessFilter, setAccessFilter] = useState("ALL");
    const [progressFilter, setProgressFilter] = useState("ALL");
    const [now, setNow] = useState(Date.now);
    const [detailTarget, setDetailTarget] = useState(null);
    const detailTrigger = useRef(null);
    const [removeTarget, setRemoveTarget] = useState(null);
    const [renewTarget, setRenewTarget] = useState(null);
    const courseId = course.id;
    useEffect(() => {
        let controller;
        const load = async () => {
            controller?.abort();
            controller = new AbortController();
            const { signal } = controller;
            try {
                const response = await enrollmentApi.getByCourse(courseId, signal);
                if (!signal.aborted) {
                    setEnrollments(response.data || []);
                    setNow(Date.now());
                    setError("");
                }
            } catch (err) {
                if (!signal.aborted)
                    setError(err?.response?.data?.message || "Không tải được danh sách học viên.");
            } finally {
                if (!signal.aborted) setLoading(false);
            }
        };
        load();
        const onReview = (event) => {
            if (event.detail?.courseId === courseId) load();
        };
        window.addEventListener("teacher-enrollment-reviewed", onReview);
        window.addEventListener("focus", load);
        return () => {
            controller?.abort();
            window.removeEventListener("teacher-enrollment-reviewed", onReview);
            window.removeEventListener("focus", load);
        };
    }, [courseId, reloadKey]);

    const reload = () => {
        setLoading(true);
        setReloadKey((value) => value + 1);
    };
    const visibleStudents = enrollments.filter((item) => {
        const access = getAccessStatus(item.expiresAt, now);
        const matchesAccess = accessFilter === "ALL" || accessFilter === access ||
            (accessFilter === "ACTIVE" && access !== "EXPIRED");
        return matchesSearch(item.student, search) && matchesAccess &&
            matchesProgress(item.progress, progressFilter, now);
    });
    const filterCount = Number(accessFilter !== "ALL") + Number(progressFilter !== "ALL");
    const renderStudents = (card) => visibleStudents.map((enrollment, index) => (
        <StudentEntry
            key={enrollment.id}
            enrollment={enrollment}
            now={now}
            card={card}
            openUp={index > 0 && index === visibleStudents.length - 1}
            onDetails={(event) => {
                detailTrigger.current = event.currentTarget;
                setDetailTarget(enrollment);
            }}
            onRenew={() => setRenewTarget(enrollment)}
            onRemove={() => setRemoveTarget(enrollment)}
        />
    ));
    return (
        <div className="mx-auto w-full max-w-6xl space-y-2 p-3 sm:px-6 lg:px-8 lg:py-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-md font-bold tracking-tight text-[var(--ink)] sm:text-2xl">
                    Học viên{!loading && (
                        <span className="ms-1 font-medium text-[var(--muted)]">({enrollments.length})</span>
                    )}
                </h2>
                <AddStudentForm
                    key={courseId}
                    courseId={courseId}
                    courseDurationMonths={course.durationMonths}
                    onAdded={reload}
                />
            </div>
            {error && (
                <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--danger)]/20 bg-[var(--danger-soft)] px-4 py-2 text-sm text-[var(--danger)]"
                >
                    <p>{error}</p>
                    <button type="button" onClick={reload} className="min-h-11 px-2 font-semibold">
                        Thử lại
                    </button>
                </div>
            )}
            <div className="space-y-2">
                <div className="flex gap-2">
                    <label className="relative block min-w-0 flex-1">
                        <Search
                            size={18}
                            aria-hidden="true"
                            className="pointer-events-none absolute left-3 top-3.5 text-[var(--faint)]"
                        />
                        <input
                            aria-label="Tìm học viên theo tên hoặc mã"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Tìm tên hoặc mã học viên"
                            className="min-h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] pl-9 pr-3 text-base text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                        />
                    </label>
                    <button
                        type="button"
                        aria-expanded={filtersOpen}
                        aria-controls="teacher-enrollment-filters"
                        onClick={() => setFiltersOpen(!filtersOpen)}
                        className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--ink)] aria-expanded:bg-[var(--brand-soft)] aria-expanded:text-[var(--brand-text)]"
                    >
                        <Filter size={17} aria-hidden="true" />
                        Lọc{filterCount > 0 && ` (${filterCount})`}
                    </button>
                </div>
                <div id="teacher-enrollment-filters" className={filtersOpen ? "grid gap-2 sm:grid-cols-2" : "hidden"}>
                    <select
                        aria-label="Lọc theo thời hạn"
                        value={accessFilter}
                        onChange={(event) => setAccessFilter(event.target.value)}
                        className="min-h-11 w-full min-w-0 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-base text-[var(--ink)]"
                    >
                        <option value="ALL">Tất cả thời hạn</option>
                        <option value="ACTIVE">Còn hạn</option>
                        <option value="EXPIRING">Sắp hết hạn (7 ngày)</option>
                        <option value="EXPIRED">Đã hết hạn</option>
                    </select>
                    <select
                        aria-label="Lọc theo tiến độ"
                        value={progressFilter}
                        onChange={(event) => setProgressFilter(event.target.value)}
                        className="min-h-11 w-full min-w-0 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-base text-[var(--ink)]"
                    >
                        <option value="ALL">Tất cả tiến độ</option>
                        <option value="NOT_STARTED">Chưa mở bài</option>
                        <option value="INACTIVE">Từ 7 ngày chưa mở bài</option>
                        <option value="COMPLETE">Đã hoàn thành khóa</option>
                    </select>
                    <button
                        type="button"
                        onClick={reload}
                        disabled={loading}
                        className="inline-flex min-h-11 items-center justify-self-start gap-2 rounded-xl px-3 text-sm font-medium text-[var(--muted)] hover:bg-[var(--surface-2)] disabled:opacity-50 sm:col-span-2 sm:justify-self-end"
                    >
                        <RefreshCw size={16} className={loading ? "animate-spin" : ""} aria-hidden="true" />
                        Làm mới danh sách
                    </button>
                </div>
            </div>
            {loading ? (
                <p role="status" className="py-8 text-center text-sm text-[var(--muted)]">
                    Đang tải học viên...
                </p>
            ) : visibleStudents.length ? (
                <>
                    <ul role="list" aria-label="Danh sách học viên" className="space-y-3 md:hidden">
                        {renderStudents(true)}
                    </ul>
                    <div className="hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] md:block">
                        <table className="w-full table-fixed border-collapse text-sm">
                            <caption className="sr-only">Danh sách học viên</caption>
                            <thead className="text-left text-sm text-[var(--muted)]">
                                <tr className="border-b border-[var(--line)] bg-[var(--surface-2)]">
                                    <th scope="col" className="rounded-ss-2xl py-2.5 ps-5 pe-1 font-semibold">Học viên</th>
                                    <th scope="col" className="w-[23%] px-3 py-2.5 font-semibold">Tiến độ</th>
                                    <th scope="col" className="w-1/5 px-3 py-2.5 font-semibold">Mở bài gần nhất</th>
                                    <th scope="col" className="w-[19%] px-3 py-2.5 font-semibold">Hạn học</th>
                                    <th scope="col" className="w-14 rounded-se-2xl"><span className="sr-only">Thao tác</span></th>
                                </tr>
                            </thead>
                            <tbody>{renderStudents(false)}</tbody>
                        </table>
                    </div>
                </>
            ) : (
                !error && (
                    <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-5 py-12 text-center">
                        <Users size={32} className="mx-auto text-[var(--faint)]" />
                        <h3 className="mt-3 text-base font-semibold text-[var(--ink)]">
                            {enrollments.length
                                ? "Không tìm thấy học viên phù hợp"
                                : "Chưa có học viên"}
                        </h3>
                        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                            {enrollments.length
                                ? "Thử đổi từ khoá hoặc bộ lọc."
                                : "Bấm Thêm học viên để tìm học sinh và chọn số tháng học."}
                        </p>
                    </div>
                )
            )}
            {detailTarget && (
                <StudentProgressDialog
                    courseId={courseId}
                    enrollment={detailTarget}
                    onClose={() => {
                        setDetailTarget(null);
                        detailTrigger.current?.focus({ preventScroll: true });
                    }}
                    onRenew={() => {
                        setRenewTarget(detailTarget);
                        setDetailTarget(null);
                    }}
                    onRemove={() => {
                        setRemoveTarget(detailTarget);
                        setDetailTarget(null);
                    }}
                />
            )}
            {renewTarget && (
                <RenewEnrollmentModal
                    open
                    enrollment={renewTarget}
                    courseDurationMonths={course.durationMonths}
                    onClose={() => setRenewTarget(null)}
                    onRenewed={reload}
                />
            )}
            <RemoveStudentModal
                open={Boolean(removeTarget)}
                enrollment={removeTarget}
                onClose={() => setRemoveTarget(null)}
                onRemoved={reload}
            />
        </div>
    );
}
