import AddStudentForm from "@/features/enrollments/components/AddStudentForm.jsx";
import UserAvatar from "@/components/ui/UserAvatar.jsx";
import { useEffect, useState } from "react";
import { CalendarPlus, RefreshCw, Search, Trash2, Users } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import enrollmentApi from "@/features/enrollments/api.js";
import RemoveStudentModal from "@/features/enrollments/components/RemoveStudentModal.jsx";
import RenewEnrollmentModal from "@/features/enrollments/components/RenewEnrollmentModal.jsx";
import useTeacherRequestStore from "@/stores/teacherRequestStore.js";
import formatDate from "@/lib/format/formatDate.js";

const isExpired = (enrollment) =>
    Boolean(enrollment.expiresAt && new Date(enrollment.expiresAt) <= new Date());
const matchesSearch = (student, search) =>
    `${student?.name || ""} ${student?.studentCode || ""} ${student?.email || ""}`
        .toLocaleLowerCase("vi")
        .includes(search.trim().toLocaleLowerCase("vi"));

export default function CourseEnrollmentsPage() {
    const { course } = useOutletContext();
    const [enrollments, setEnrollments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [reloadKey, setReloadKey] = useState(0);
    const [search, setSearch] = useState("");
    const [studentFilter, setStudentFilter] = useState("ALL");
    const [removeTarget, setRemoveTarget] = useState(null);
    const [renewTarget, setRenewTarget] = useState(null);
    const requests = useTeacherRequestStore((state) => state.requests);
    const initialized = useTeacherRequestStore((state) => state.initialized);
    const requestError = useTeacherRequestStore((state) => state.error);
    const fetching = useTeacherRequestStore((state) => state.fetching);
    const refresh = useTeacherRequestStore((state) => state.refresh);
    const courseId = course.id;
    useEffect(() => {
        let active = true;
        const load = async () => {
            try {
                const response = await enrollmentApi.getByCourse(courseId);
                if (active) {
                    setEnrollments(response.data || []);
                    setError("");
                }
            } catch (err) {
                if (active)
                    setError(err?.response?.data?.message || "Không tải được danh sách học viên.");
            } finally {
                if (active) setLoading(false);
            }
        };
        load();
        const onReview = (event) => {
            if (event.detail?.courseId === courseId) load();
        };
        window.addEventListener("teacher-enrollment-reviewed", onReview);
        window.addEventListener("focus", load);
        return () => {
            active = false;
            window.removeEventListener("teacher-enrollment-reviewed", onReview);
            window.removeEventListener("focus", load);
        };
    }, [courseId, reloadKey]);

    const reload = () => {
        setReloadKey((value) => value + 1);
        refresh();
    };
    const visibleStudents = enrollments.filter(
        (item) =>
            matchesSearch(item.student, search) &&
            (studentFilter === "ALL" ||
                (studentFilter === "EXPIRED" ? isExpired(item) : !isExpired(item))),
    );
    return (
        <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <h2 className="text-xl font-semibold tracking-tight text-[var(--ink)]">
                        Học viên
                    </h2>
                    <p className="mt-1 text-sm text-[var(--muted)]">
                        {loading ? "Đang tải..." : `${enrollments.length} học viên trong khóa học`}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={reload}
                    aria-label="Làm mới danh sách"
                    disabled={fetching}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] disabled:opacity-50"
                >
                    <RefreshCw size={18} className={fetching ? "animate-spin" : ""} />
                </button>
            </div>
            <AddStudentForm key={courseId} courseId={courseId} courseDurationMonths={course.durationMonths} onAdded={(enrollment) => {
                setEnrollments((current) => [enrollment, ...current.filter((item) => item.id !== enrollment.id)]);
                refresh();
            }} />
            {(requestError || error) && (
                <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--danger)]/20 bg-[var(--danger-soft)] px-4 py-2 text-sm text-[var(--danger)]"
                >
                    <p>{error || "Chưa tải được thông tin gia hạn. Vui lòng thử lại."}</p>
                    <button type="button" onClick={reload} className="min-h-11 px-2 font-semibold">
                        Thử lại
                    </button>
                </div>
            )}
            <div className="flex flex-col gap-3 sm:flex-row">
                <label className="relative block min-w-0 flex-1">
                    <Search
                        size={18}
                        className="pointer-events-none absolute left-3.5 top-3.5 text-[var(--faint)]"
                    />
                    <input
                        aria-label="Tìm học viên theo tên hoặc mã"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Tìm tên hoặc mã học sinh"
                        className="min-h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] pl-11 pr-3 text-sm text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                    />
                </label>
                <select
                    aria-label="Lọc trạng thái học viên"
                    value={studentFilter}
                    onChange={(event) => setStudentFilter(event.target.value)}
                    className="min-h-11 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] sm:w-44"
                >
                    <option value="ALL">Tất cả học viên</option>
                    <option value="ACTIVE">Đang học</option>
                    <option value="EXPIRED">Đã hết hạn</option>
                </select>
            </div>
            {loading ? (
                <p role="status" className="py-8 text-center text-sm text-[var(--muted)]">
                    Đang tải học viên...
                </p>
            ) : visibleStudents.length ? (
                <section
                    aria-label="Danh sách học viên"
                    className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
                >
                    {visibleStudents.map((enrollment) => {
                        const student = enrollment.student || {};
                        const expired = isExpired(enrollment);
                        const renewal = requests.find(
                            (request) =>
                                request.courseId === courseId &&
                                request.studentId === enrollment.studentId &&
                                request.status === "PENDING" &&
                                request.type === "RENEW",
                        );
                        const unlimited =
                            enrollment.expiresAt &&
                            new Date(enrollment.expiresAt).getUTCFullYear() >= 9999;
                        return (
                            <article
                                key={enrollment.id}
                                className="border-b border-[var(--line)] p-4 last:border-0 sm:p-5 lg:grid lg:grid-cols-[minmax(0,1fr)_160px_auto] lg:items-center lg:gap-5"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <UserAvatar user={student} className="h-11 w-11 rounded-full text-sm" />
                                    <div className="min-w-0 flex-1">
                                        <h3 className="break-words text-[15px] font-semibold text-[var(--ink)]">
                                            {student.name || "Học sinh"}
                                        </h3>
                                        <p className="mt-1 break-all text-xs leading-5 text-[var(--muted)]">
                                            {student.studentCode || "Chưa có mã"}
                                            {student.email ? ` · ${student.email}` : ""}
                                        </p>
                                    </div>
                                    <span
                                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${expired ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "bg-[var(--success-soft)] text-[var(--success)]"}`}
                                    >
                                        {expired ? "Đã hết hạn" : "Đang học"}
                                    </span>
                                </div>
                                <div className="mt-3 flex flex-col gap-1 text-xs leading-5 text-[var(--muted)] sm:flex-row sm:gap-4 lg:mt-0 lg:flex-col lg:gap-1">
                                    <span>Tham gia: {formatDate(enrollment.enrolledAt)}</span>
                                    <span>
                                        Thời hạn:{" "}
                                        {unlimited
                                            ? "Không giới hạn"
                                            : formatDate(enrollment.expiresAt)}
                                    </span>
                                </div>
                                <div className="mt-3 flex flex-wrap items-center justify-end gap-2 lg:mt-0 lg:flex-col lg:items-end">
                                    {!unlimited && (
                                        <button
                                            type="button"
                                            aria-label={`Gia hạn cho ${student.name || "học sinh"}`}
                                            disabled={!initialized || Boolean(requestError)}
                                            onClick={() =>
                                                setRenewTarget({
                                                    enrollment,
                                                    request: renewal || null,
                                                })
                                            }
                                            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--brand-soft)] px-4 text-sm font-semibold text-[var(--brand-text)] disabled:opacity-50"
                                        >
                                            <CalendarPlus size={16} />
                                            Gia hạn
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        aria-label={`Gỡ ${student.name || "học sinh"} khỏi lớp`}
                                        onClick={() => setRemoveTarget(enrollment)}
                                        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--line)] px-3 text-xs font-medium text-[var(--muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                                    >
                                        <Trash2 size={15} />
                                        Gỡ khỏi lớp
                                    </button>
                                </div>
                            </article>
                        );
                    })}
                </section>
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
                                : "Bấm Thêm để tìm học sinh và chọn số tháng học."}
                        </p>
                    </div>
                )
            )}
            {renewTarget && (
                <RenewEnrollmentModal
                    open
                    enrollment={renewTarget.enrollment}
                    request={renewTarget.request}
                    courseDurationMonths={course.durationMonths}
                    onClose={() => setRenewTarget(null)}
                    onRenewed={(updated) =>
                        setEnrollments((current) =>
                            current.map((item) =>
                                item.id === updated.id ? { ...item, ...updated } : item,
                            ),
                        )
                    }
                />
            )}
            <RemoveStudentModal
                open={Boolean(removeTarget)}
                enrollment={removeTarget}
                onClose={() => setRemoveTarget(null)}
                onRemoved={(id) =>
                    setEnrollments((current) => current.filter((item) => item.id !== id))
                }
            />
        </div>
    );
}
