import { useEffect, useState } from "react";

import {
    AlertCircle,
    ArrowLeft,
    BookOpen,
    CalendarDays,
    Heart,
    LockKeyhole,
    PlayCircle,
    X,
} from "lucide-react";

import { useNavigate, useParams } from "react-router-dom";

import courseApi from "@/features/courses/api.js";
import learningApi from "@/features/learning/api.js";
import CourseThumbnail from "@/features/courses/components/CourseThumbnail.jsx";
import StudentEnrollmentRequest from "@/features/enrollments/components/StudentEnrollmentRequest.jsx";
import LessonPreviewVideo from "@/features/learning/components/LessonPreviewVideo.jsx";

import formatPrice, {
    formatPriceFull,
    getCoursePricing,
} from "@/lib/format/formatPrice.js";
import formatDuration from "@/lib/format/formatDuration.js";
import UserAvatar from "@/components/ui/UserAvatar.jsx";

const ExploreCourseDetailPage = () => {
    const navigate = useNavigate();
    const { courseId } = useParams();


    const [isFavorite, setIsFavorite] = useState(false);
    const [course, setCourse] = useState(null);
    const [hasFullAccess, setHasFullAccess] = useState(false);
    const [previewLesson, setPreviewLesson] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);

    const handleBack = () => {
        navigate("/student/explore");
    };

    const handleLessonClick = (lesson) => {
        if (lesson?.isFree) {
            setPreviewLesson(lesson);
            return;
        }

        if (hasFullAccess) {
            navigate(`/student/courses/${courseId}`);
        }
    };

    useEffect(() => {
        const fetchCourseDetail = async () => {
            try {
                setLoading(true);
                setError(false);

                const [response, myCourses] =
                    await Promise.all([
                        courseApi.getCourseDetails(courseId),
                        learningApi
                            .getMyCourses()
                            .catch(() => null),
                    ]);

                setCourse(response?.data || null);
                setHasFullAccess(
                    Boolean(
                        myCourses?.data?.some(
                            (enrollment) =>
                                enrollment.courseId === courseId
                        )
                    )
                );
            } catch (error) {
                console.error(
                    "Lỗi khi lấy chi tiết khóa học:",
                    error
                );

                setCourse(null);
                setHasFullAccess(false);
                setError(true);
            } finally {
                setLoading(false);
            }
        };

        if (courseId) {
            fetchCourseDetail();
        }
    }, [courseId, reloadKey]);

    if (loading) {
        return (
            <div className="min-h-screen bg-[var(--bg)]">
                <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
                    <div className="mb-6 h-6 w-40 animate-pulse rounded-lg bg-[var(--line)]" />

                    <div className="overflow-hidden rounded-2xl bg-[var(--surface)]">
                        <div className="aspect-[16/9] animate-pulse bg-[var(--line)] sm:aspect-[16/7]" />
                    </div>

                    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_260px]">
                        <div className="space-y-4">
                            <div className="h-7 w-3/4 animate-pulse rounded bg-[var(--line)]" />
                            <div className="h-4 w-48 animate-pulse rounded bg-[var(--line)]" />
                            <div className="h-4 w-full animate-pulse rounded bg-[var(--line)]" />
                            <div className="h-4 w-5/6 animate-pulse rounded bg-[var(--line)]" />
                        </div>

                        <div className="h-36 animate-pulse rounded-2xl bg-[var(--line)]" />
                    </div>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-4">
                <div className="text-center">
                    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--surface-2)]">
                        <AlertCircle
                            size={24}
                            className="text-[var(--danger)]"
                        />
                    </div>

                    <h2 className="text-lg font-semibold text-[var(--ink)]">
                        Không tải được khóa học
                    </h2>

                    <p className="mt-1 text-sm text-[var(--muted)]">
                        Kiểm tra kết nối mạng rồi thử lại.
                    </p>

                    <button
                        onClick={() =>
                            setReloadKey((value) => value + 1)
                        }
                        className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-[var(--brand-solid)] px-5 text-sm font-medium text-white transition hover:bg-[var(--brand-solid-hover)]"
                    >
                        Thử lại
                    </button>
                </div>
            </div>
        );
    }

    if (!course) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-4">
                <div className="text-center">
                    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--surface-2)]">
                        <BookOpen
                            size={24}
                            className="text-[var(--faint)]"
                        />
                    </div>

                    <h2 className="text-lg font-semibold text-[var(--ink)]">
                        Không tìm thấy khóa học
                    </h2>

                    <p className="mt-1 text-sm text-[var(--muted)]">
                        Khóa học có thể đã bị xóa hoặc không tồn tại.
                    </p>

                    <button
                        onClick={handleBack}
                        className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-[var(--brand-solid)] px-5 text-sm font-medium text-white transition hover:bg-[var(--brand-solid-hover)]"
                    >
                        <ArrowLeft size={15} />
                        Quay lại
                    </button>
                </div>
            </div>
        );
    }

    const lessons = course.lessons || [];

    const lessonCount = lessons.length;

    const teacherName =
        typeof course.teacher === "string"
            ? course.teacher
            : course.teacher?.name || "Chưa cập nhật";

    const pricing = getCoursePricing(course);

    const isLocked = course.status === false;

    const durationMonths = Number(
        course.durationMonths || 0
    );

    return (
        <div className="min-h-screen bg-[var(--surface)] text-[var(--ink)]">
            {/* HEADER */}
            <header className="page-band sticky top-0 z-30 h-14">
                <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
                    <button
                        onClick={handleBack}
                        className="inline-flex h-11 items-center gap-2 rounded-full px-1 text-[13px] font-medium text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)] sm:px-2"
                    >
                        <ArrowLeft
                            size={17}
                            strokeWidth={2}
                        />

                        <span>Chi tiết khóa học</span>
                    </button>

                    <button
                        type="button"
                        onClick={() =>
                            setIsFavorite((prev) => !prev)
                        }
                        aria-label="Yêu thích"
                        className="flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-[var(--surface-2)]"
                    >
                        <Heart
                            size={18}
                            strokeWidth={1.8}
                            className={
                                isFavorite
                                    ? "fill-red-500 text-[var(--danger)]"
                                    : "text-[var(--muted)]"
                            }
                        />
                    </button>
                </div>
            </header>

            <div className="mx-auto max-w-6xl px-3 pt-4 pb-28 sm:px-6 sm:py-8 sm:pb-28 lg:pb-10 lg:px-8">
                {/* THUMBNAIL */}
                <section>
                    <div className="relative overflow-hidden rounded-xl bg-[var(--bg)]">
                        <div className="aspect-[16/9] sm:aspect-[16/7] lg:aspect-[16/6]">
                            <CourseThumbnail
                                src={course.thumbnail}
                                alt={course.title}
                                width={1280}
                                height={720}
                                decoding="async"
                                className="h-full w-full object-cover"
                            />
                        </div>

                        {/* OVERLAY */}
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />

                        {/* LOCKED */}
                        {isLocked && (
                            <div className="absolute left-3 top-3 sm:left-4 sm:top-4">
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1.5 text-[12px] font-medium text-white backdrop-blur-md">
                                    <LockKeyhole size={11} />
                                    Tạm khóa
                                </span>
                            </div>
                        )}

                        {pricing.hasDiscount && (
                            <span className="absolute right-3 top-3 rounded-full bg-[var(--danger)] px-2.5 py-1.5 text-[12px] font-semibold text-white shadow-sm sm:right-4 sm:top-4">
                                -{pricing.discountPercent}%
                            </span>
                        )}

                        {/* PRICE */}
                        <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4">
                            <span
                                className={[
                                    "inline-flex items-center rounded-full",
                                    "px-3 py-1.5",
                                    "text-[12px] font-semibold",
                                    "shadow-sm backdrop-blur-md",
                                    pricing.isFree
                                        ? "bg-[var(--success-soft)]/95 text-[var(--success)]"
                                        : "bg-[var(--surface)]/95 text-[var(--ink)]",
                                ].join(" ")}
                            >
                                {pricing.isFree
                                    ? "Miễn phí"
                                    : formatPrice(
                                        pricing.price
                                    )}

                                {pricing.hasDiscount && (
                                    <span className="ml-1.5 text-[11px] font-normal text-[var(--faint)] line-through">
                                        {formatPrice(
                                            pricing.listPrice
                                        )}
                                    </span>
                                )}
                            </span>
                        </div>
                    </div>
                </section>

                {/* COURSE INFO */}
                <section className="mt-5">
                    <div className="min-w-0">
                        {/* TITLE */}
                        <div className="lg:flex lg:items-center lg:justify-between lg:gap-6">
                            <h1 className="min-w-0 flex-1 break-words text-[18px] font-semibold leading-6 tracking-[-0.01em] text-[var(--ink)] sm:text-[20px]">
                                {course.title}
                            </h1>
                            <StudentEnrollmentRequest
                                key={courseId}
                                courseId={courseId}
                                isOpen={!isLocked}
                                onAccessChange={setHasFullAccess}
                            />
                        </div>

                        {pricing.hasDiscount && (
                            <p className="mt-2 text-[12px] text-[var(--muted)]">
                                Giá gốc{" "}
                                <span className="line-through">
                                    {formatPriceFull(
                                        pricing.listPrice
                                    )}
                                </span>
                                {" · "}tiết kiệm{" "}
                                <span className="font-semibold text-[var(--danger)]">
                                    {formatPriceFull(
                                        pricing.saving
                                    )}
                                </span>
                            </p>
                        )}


                        {/* COURSE META */}
                        <div className="mt-4 flex flex-wrap items-center gap-3 sm:flex-nowrap sm:gap-6">
                            <div className="flex items-center gap-2 text-[12px] text-[var(--muted)]">
                                <UserAvatar user={course.teacher} name={teacherName} className="h-7 w-7 rounded-full text-xs" />

                                <span className="font-medium text-[var(--muted)]">
                                    {teacherName}
                                </span>
                            </div>
                            {durationMonths > 0 && (
                                <>
                                    <span className="h-1 w-1 rounded-full bg-[var(--solid)]" />

                                    <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--muted)]">
                                        <CalendarDays
                                            size={16}
                                            strokeWidth={1.8}
                                            className="text-[var(--muted)]"
                                        />

                                        <span>
                                            {durationMonths} tháng
                                        </span>
                                    </div>
                                </>
                            )}
                        </div>

                        {/* DESCRIPTION */}
                        {course.description && (
                            <div className="mt-5">
                                <p className="max-w-3xl whitespace-pre-line text-[13px] leading-6 text-[var(--muted)]">
                                    {course.description}
                                </p>
                            </div>
                        )}


                    </div>
                </section>

                {/* LESSONS */}
                <section className="mt-4 border-t border-[var(--line)] pt-5">
                    <div className="mb-3">
                        <h2 className="text-[15px] font-semibold text-[var(--ink)]">
                            Nội dung khóa học
                        </h2>

                        <p className="mt-1 text-[12px] text-[var(--muted)]">
                            {lessonCount} bài học
                        </p>
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
                        {lessons.length > 0 ? (
                            lessons.map((lesson, index) => {
                                const lessonLocked =
                                    !lesson.isFree &&
                                    !hasFullAccess;

                                return (
                                    <div
                                        key={
                                            lesson.id ||
                                            lesson._id ||
                                            index
                                        }
                                        className={[
                                            "group flex min-h-[62px]",
                                            "items-center gap-3",
                                            "border-b border-[var(--surface-2)]",
                                            "px-3.5 py-3",
                                            "last:border-b-0",
                                            "transition",
                                            lesson.isFree
                                                ? "hover:bg-[var(--surface-3)]"
                                                : "bg-[var(--surface)]",
                                        ].join(" ")}
                                    >
                                        {/* NUMBER */}
                                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[12px] font-semibold text-[var(--muted)]">
                                            {String(
                                                index + 1
                                            ).padStart(2, "0")}
                                        </div>

                                        {/* CONTENT */}
                                        <div className="min-w-0 flex-1">
                                            <div
                                                className={[
                                                    "truncate text-[13px] font-medium",
                                                    lessonLocked
                                                        ? "text-[var(--muted)]"
                                                        : "text-[var(--ink-2)]",
                                                ].join(" ")}
                                            >
                                                {lesson.title}
                                            </div>

                                            <div className="mt-1 flex items-center gap-2">
                                                {lesson.duration && (
                                                    <span className="text-[12px] text-[var(--faint)]">
                                                        {formatDuration(
                                                            lesson.duration
                                                        )}
                                                    </span>
                                                )}

                                                {lesson.isFree && (
                                                    <span className="inline-flex items-center rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[12px] font-medium text-[var(--success)]">
                                                        Miễn phí
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* ACTION */}
                                        <div className="shrink-0">
                                            {lessonLocked ? (
                                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-2)]">
                                                    <LockKeyhole
                                                        size={14}
                                                        className="text-[var(--faint)]"
                                                    />
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleLessonClick(
                                                            lesson
                                                        )
                                                    }
                                                    className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand-text)] transition hover:bg-[var(--brand-soft)]"
                                                    aria-label={`Xem ${lesson.title}`}
                                                >
                                                    <PlayCircle
                                                        size={16}
                                                        strokeWidth={
                                                            1.8
                                                        }
                                                    />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })
                        ) : (
                            <div className="px-5 py-10 text-center">
                                <BookOpen
                                    size={28}
                                    className="mx-auto text-[var(--faint)]"
                                    strokeWidth={1.5}
                                />

                                <p className="mt-3 text-[12px] text-[var(--muted)]">
                                    Khóa học chưa có bài học.
                                </p>
                            </div>
                        )}
                    </div>
                </section>
            </div>

            {/* PREVIEW MODAL */}
            <div
                className={`fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 backdrop-blur-sm transition-all duration-200 sm:p-6 ${previewLesson
                    ? "visible opacity-100"
                    : "invisible pointer-events-none opacity-0"
                    }`}
                onClick={() => setPreviewLesson(null)}
            >
                <div
                    className={`flex w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-[var(--surface)] shadow-2xl transition-all duration-200 ${previewLesson
                        ? "translate-y-0 scale-100"
                        : "translate-y-2 scale-[0.98]"
                        }`}
                    onClick={(event) => event.stopPropagation()}
                >
                    {/* HEADER */}
                    <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--line)] bg-[var(--surface)] px-4 sm:px-5">
                        <div className="min-w-0 pr-4">
                            <div className="flex min-w-0 items-center gap-3">
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[12px] font-semibold text-[var(--brand-text)]">
                                    {previewLesson
                                        ? String(
                                            lessons.findIndex(
                                                (lesson) =>
                                                    lesson.id === previewLesson.id ||
                                                    lesson._id === previewLesson._id
                                            ) + 1
                                        ).padStart(2, "0")
                                        : "01"}
                                </span>

                                <p className="truncate text-[12px] font-medium text-[var(--ink)]">
                                    {previewLesson?.title || ""}
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => setPreviewLesson(null)}
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                            aria-label="Đóng"
                        >
                            <X size={19} strokeWidth={1.8} />
                        </button>
                    </div>

                    {/* VIDEO */}
                    {previewLesson?.video && (
                        <div className="flex w-full items-center justify-center bg-[var(--surface-2)] p-2 sm:p-4">
                            <LessonPreviewVideo key={previewLesson.id} lesson={previewLesson} />
                        </div>
                    )}
                    {previewLesson?.description && (
                        <div className="max-h-[60dvh] overflow-y-auto p-4">
                            <p className="whitespace-pre-wrap break-words text-sm leading-6 text-[var(--muted)]">{previewLesson.description}</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ExploreCourseDetailPage;
