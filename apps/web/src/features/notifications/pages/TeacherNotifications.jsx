import { useState } from "react";
import { CheckCircle2, Inbox, RefreshCw, Search } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import useTeacherRequestStore from "@/stores/teacherRequestStore.js";
import TeacherRequestCard from "@/features/enrollments/components/TeacherRequestCard.jsx";

export default function TeacherNotifications() {
    const [params, setParams] = useSearchParams();
    const courseId = params.get("courseId") || "";
    const [processed, setProcessed] = useState(false);
    const [search, setSearch] = useState("");
    const requests = useTeacherRequestStore((state) => state.requests);
    const initialized = useTeacherRequestStore((state) => state.initialized);
    const fetching = useTeacherRequestStore((state) => state.fetching);
    const error = useTeacherRequestStore((state) => state.error);
    const refresh = useTeacherRequestStore((state) => state.refresh);
    const courseOptions = new Map(
        requests.map((request) => [request.courseId, request.course.title]),
    );
    if (courseId && !courseOptions.has(courseId)) courseOptions.set(courseId, "Khoá đang chọn");
    const scoped = requests.filter((request) => !courseId || request.courseId === courseId);
    const pending = scoped.filter((request) => request.status === "PENDING");
    const completed = scoped.filter((request) => ["APPROVED", "REJECTED"].includes(request.status));
    const visible = (processed ? completed : pending)
        .filter((request) =>
            `${request.student?.name || ""} ${request.student?.studentCode || ""} ${request.course.title}`
                .toLocaleLowerCase("vi")
                .includes(search.trim().toLocaleLowerCase("vi")),
        )
        .sort((a, b) =>
            processed
                ? new Date(b.reviewedAt) - new Date(a.reviewedAt)
                : new Date(a.createdAt) - new Date(b.createdAt),
        );
    const enrollmentCount = pending.filter((item) => item.type === "ENROLL").length;
    return (
        <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
            <header className="flex items-start justify-between gap-3">
                <div>
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--brand-text)]">
                        Quản lý học viên
                    </p>
                    <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">
                        Yêu cầu học
                    </h1>
                    <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                        Duyệt đăng ký và gia hạn của học sinh tại một nơi.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={refresh}
                    disabled={fetching}
                    aria-label="Làm mới yêu cầu"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] disabled:opacity-50"
                >
                    <RefreshCw size={18} className={fetching ? "animate-spin" : ""} />
                </button>
            </header>
            <section
                aria-label="Tổng quan yêu cầu"
                className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-[var(--brand)]/20 bg-[var(--brand-soft)] p-4 sm:p-5"
            >
                <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--brand-text)]">
                        <Inbox size={22} />
                    </span>
                    <div>
                        <p className="text-xl font-semibold tabular-nums text-[var(--ink)]">
                            {initialized ? pending.length : error ? "—" : "…"}
                            <span className="ml-2 text-sm font-medium text-[var(--ink-2)]">
                                chờ duyệt
                            </span>
                        </p>
                    </div>
                </div>
                <p className="text-sm text-[var(--muted)]">
                    {enrollmentCount} đăng ký mới · {pending.length - enrollmentCount} gia hạn
                </p>
            </section>
            {error && (
                <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--danger-soft)] px-4 py-2 text-sm text-[var(--danger)]"
                >
                    <p>{error}</p>
                    <button type="button" onClick={refresh} className="min-h-11 px-2 font-semibold">
                        Thử lại
                    </button>
                </div>
            )}
            <div className="flex gap-1 border-b border-[var(--line)]">
                {[
                    { label: "Chờ duyệt", count: pending.length, value: false },
                    { label: "Đã xử lý", count: completed.length, value: true },
                ].map((tab) => (
                    <button
                        key={tab.label}
                        type="button"
                        aria-pressed={processed === tab.value}
                        onClick={() => setProcessed(tab.value)}
                        className={`inline-flex min-h-12 items-center gap-2 border-b-2 px-3 text-sm font-semibold sm:px-4 ${processed === tab.value ? "border-[var(--brand-solid)] text-[var(--brand-text)]" : "border-transparent text-[var(--muted)]"}`}
                    >
                        {tab.label}
                        <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-xs tabular-nums">
                            {tab.count}
                        </span>
                    </button>
                ))}
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
                <label className="relative min-w-0 flex-1">
                    <Search
                        size={18}
                        className="pointer-events-none absolute left-3.5 top-3.5 text-[var(--faint)]"
                    />
                    <input
                        aria-label="Tìm yêu cầu theo tên, mã hoặc khoá học"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Tìm tên, mã học sinh hoặc khoá học"
                        className="min-h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] pl-11 pr-3 text-sm text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                    />
                </label>
                <select
                    aria-label="Lọc yêu cầu theo khoá học"
                    value={courseId}
                    onChange={(event) =>
                        setParams(event.target.value ? { courseId: event.target.value } : {}, {
                            replace: true,
                        })
                    }
                    className="min-h-11 min-w-0 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] sm:w-64"
                >
                    <option value="">Tất cả khoá học</option>
                    {[...courseOptions].map(([id, title]) => (
                        <option key={id} value={id}>
                            {title}
                        </option>
                    ))}
                </select>
            </div>
            {!initialized && !error ? (
                <p role="status" className="py-10 text-center text-sm text-[var(--muted)]">
                    Đang tải yêu cầu...
                </p>
            ) : visible.length ? (
                <section
                    aria-label={processed ? "Yêu cầu đã xử lý" : "Yêu cầu chờ duyệt"}
                    className="grid items-start gap-4 lg:grid-cols-2"
                >
                    {visible.map((request) => (
                        <TeacherRequestCard key={request.id} request={request} />
                    ))}
                </section>
            ) : (
                !error && (
                    <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-5 py-14 text-center">
                        <CheckCircle2 size={32} className="mx-auto text-[var(--success)]" />
                        <h2 className="mt-3 text-base font-semibold text-[var(--ink)]">
                            {search
                                ? "Không tìm thấy yêu cầu phù hợp"
                                : processed
                                  ? "Chưa có yêu cầu đã xử lý"
                                  : "Không có yêu cầu chờ duyệt"}
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                            {search
                                ? "Thử tìm tên khác hoặc đổi khoá học."
                                : "Yêu cầu mới sẽ xuất hiện tại đây."}
                        </p>
                    </div>
                )
            )}
        </div>
    );
}
