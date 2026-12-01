// src/pages/student/courses/StudentCoursesPage.jsx

import { useEffect, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Sparkles,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import appToast from "@/lib/toast.js";
import learningApi from "@/features/learning/api.js";
import enrollmentApi from "@/features/enrollments/api.js";

import StudentCourseCard from "@/features/courses/components/StudentCourseCard.jsx";
import StudentProgressSummary from "@/features/learning/components/StudentProgressSummary.jsx";
import StudentCoursesHeader from "@/features/courses/student/components/StudentCoursesHeader.jsx";
import StudentWelcomeBanner from "@/features/courses/student/components/StudentWelcomeBanner.jsx";

const StudentCoursesPage = () => {
  const [enrollments, setEnrollments] = useState([]);
  const [expiredCourses, setExpiredCourses] = useState([]);
  const [progress, setProgress] = useState(null);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    const loadCourses = async () => {
      try {
        const [coursesResponse, progressResponse, requestsResponse] =
          await Promise.all([
            learningApi.getMyCourses(),
            learningApi
              .getMyProgress()
              .catch((progressError) => {
                console.error(
                  "Get student progress error:",
                  progressError
                );

                return null;
              }),
            enrollmentApi.getRequests(),
          ]);

        if (!active) return;

        setEnrollments(coursesResponse?.data || []);
        setExpiredCourses(
          coursesResponse?.meta?.expiredCourses || []
        );
        setProgress(progressResponse?.data ?? null);
        setRequests(requestsResponse?.data || []);
      } catch (error) {
        if (!active) return;

        console.error("Get student courses error:", error);

        setError(true);

        appToast.error(
          error?.response?.data?.message ||
          "Không thể tải danh sách khóa học."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    loadCourses();

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const handleRetry = () => {
    setLoading(true);
    setError(false);
    setReloadKey((value) => value + 1);
  };

  const handleStartLearning = () => {
    const availableCourses = enrollments.filter(({ course, expiresAt }) =>
      course?.id && course.status &&
      (!expiresAt || new Date(expiresAt).getTime() > Date.now())
    );
    const nextCourse = availableCourses.find(({ course }) =>
      (course.completedLessons ?? 0) < (course.totalLessons ?? 0)
    ) ?? availableCourses[0];

    navigate(nextCourse
      ? `/student/courses/${nextCourse.course.id}`
      : "/student/explore"
    );
  };

  if (loading) {
    return <LoadingState />;
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--surface-3)]">
      {/* =====================================================
                PAGE HEADER
            ====================================================== */}
      <StudentCoursesHeader />

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-7xl px-4 pb-5 pt-3 sm:px-6 sm:pb-6 sm:pt-4 lg:px-8 lg:pb-8 lg:pt-1">
          <StudentWelcomeBanner onStartLearning={handleStartLearning} />

        {/* =====================================================
                    ERROR STATE
                ====================================================== */}
        {error && <ErrorState onRetry={handleRetry} />}

        {!error && requests.some((request) => request.type === "ENROLL" && request.status !== "APPROVED") && (
          <section className="my-5 space-y-3" aria-label="Yêu cầu đăng ký của tôi">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-[var(--ink)]">Yêu cầu đăng ký của tôi</h2>
              <button type="button" onClick={handleRetry} className="min-h-11 px-3 text-sm font-medium text-[var(--brand-text)]">Cập nhật</button>
            </div>
            {requests.filter((request) => request.type === "ENROLL" && request.status !== "APPROVED").map((request) => (
              <button key={request.id} type="button" onClick={() => navigate(`/student/explore/${request.courseId}`)} className="block min-h-11 w-full rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 text-left">
                <span className="block break-words text-sm font-semibold text-[var(--ink)]">{request.course.title}</span>
                <span className="mt-1 block text-sm text-[var(--muted)]">{request.status === "PENDING" ? "Đang chờ giáo viên duyệt · Chưa tính thời hạn học" : request.status === "CANCELLED" ? "Đã huỷ đăng ký · Bấm để đăng ký lại" : "Đã bị từ chối · Bấm để đăng ký lại"}</span>
              </button>
            ))}
          </section>
        )}

        {/* =====================================================
                    PROGRESS SUMMARY
                ====================================================== */}
        {!error && progress && (
          <StudentProgressSummary progress={progress} />
        )}

        {/* =====================================================
                    EMPTY STATE
                ====================================================== */}
        {!error &&
          enrollments.length === 0 &&
          !requests.some((request) => request.type === "ENROLL" && request.status === "PENDING") &&
          expiredCourses.length === 0 && (
            <div className={progress ? "mt-5" : ""}>
              <EmptyState
                onExplore={() => navigate("/student/explore")}
              />
            </div>
          )}

        {/* =====================================================
                    COURSE LIST
                ====================================================== */}
        {!error && enrollments.length > 0 && (
          <section className={progress ? "mt-5" : ""}>
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 className="text-[15px] font-semibold text-[var(--ink)]">
                Khóa học của tôi
              </h2>

              <span className="text-[12px] font-medium text-[var(--muted)]">
                {enrollments.length} khóa
              </span>
            </div>

            <div className="grid gap-card-gap xl:grid-cols-2">
              {enrollments.map((enrollment) => (
                <StudentCourseCard
                  key={enrollment.id}
                  enrollment={enrollment}
                />
              ))}
            </div>
          </section>
        )}

        {/* =====================================================
                    EXPIRED COURSES
                ====================================================== */}
        {!error && expiredCourses.length > 0 && (
          <section
            className={
              enrollments.length > 0
                ? "mt-8"
                : progress
                  ? "mt-5"
                  : ""
            }
          >
            <div className="mb-1 flex items-center gap-2">
              <h2 className="text-[15px] font-semibold text-[var(--ink)]">
                Đã hết hạn
              </h2>

              <span className="rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-[12px] font-semibold tabular-nums text-[var(--accent)]">
                {expiredCourses.length}
              </span>
            </div>

            <p className="mb-4 text-[13px] leading-6 text-[var(--muted)]">
              Khóa học đã hết hạn. Liên hệ giáo viên để được gia hạn và tiếp tục học.
            </p>

            <div className="grid gap-card-gap xl:grid-cols-2">
              {expiredCourses.map((enrollment) => (
                <StudentCourseCard
                  key={enrollment.id}
                  enrollment={enrollment}
                />
              ))}
            </div>

            {enrollments.length === 0 && (
              <button
                type="button"
                onClick={() => navigate("/student/explore")}
                className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-button bg-[var(--brand-solid)] px-5 text-[13px] font-semibold text-white transition hover:bg-[var(--brand-solid-hover)]"
              >
                Khám phá khóa học mới
              </button>
            )}
          </section>
        )}
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   LOADING
========================================================= */

const LoadingState = () => {
  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--surface-3)]">
      <StudentCoursesHeader />

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-7xl px-4 pb-5 pt-3 sm:px-6 sm:pb-6 sm:pt-4 lg:px-8 lg:pb-8 lg:pt-1">
          <StudentWelcomeBanner loading />

        {/* Progress skeleton */}
        <div className="mb-5 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-card-padding">
          <div className="h-3.5 w-32 animate-pulse rounded bg-[var(--line)]" />

          <div className="mt-3 flex gap-3">
            <div className="h-9 flex-1 animate-pulse rounded-xl bg-[var(--surface-2)]" />
            <div className="h-9 flex-1 animate-pulse rounded-xl bg-[var(--surface-2)]" />
          </div>

          <div className="mt-4 h-7 animate-pulse rounded-full bg-[var(--surface-2)]" />
        </div>

        <div className="mb-3 h-4 w-28 animate-pulse rounded bg-[var(--line)]" />

        {/* Course skeletons */}
        <div className="grid gap-card-gap xl:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="grid grid-cols-1 gap-3 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-3 sm:grid-cols-[minmax(120px,28%)_minmax(0,1fr)] sm:gap-4 sm:p-4"
            >
              <div className="aspect-video w-full animate-pulse rounded-xl bg-[var(--line)] sm:aspect-auto sm:min-h-36 sm:w-auto sm:rounded-2xl" />

              <div className="min-w-0 flex-1 space-y-2 py-0.5">
                <div className="h-3.5 w-4/5 animate-pulse rounded bg-[var(--line)]" />
                <div className="h-3 w-1/3 animate-pulse rounded bg-[var(--surface-2)]" />
                <div className="h-1.5 w-full animate-pulse rounded-full bg-[var(--surface-2)]" />
                <div className="h-3 w-2/5 animate-pulse rounded bg-[var(--surface-2)]" />
                <div className="h-11 w-full animate-pulse rounded-full bg-[var(--surface-2)]" />
              </div>
            </div>
          ))}
        </div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   EMPTY STATE
========================================================= */

const EmptyState = ({ onExplore }) => {
  return (
    <section className="relative flex min-h-[55vh] items-center justify-center overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-5 py-6 shadow-card sm:px-6 sm:py-8 lg:px-8 lg:py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[var(--brand-soft)] opacity-70 blur-3xl"
      />

      <div className="w-full max-w-md text-center">
        <div className="brand-tile mx-auto flex h-14 w-14 items-center justify-center rounded-2xl shadow-sm">
          <BookOpen size={24} strokeWidth={1.7} />
        </div>

        <div className="mt-5">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            Chưa có khóa học nào
          </h2>

          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[var(--muted)]">
            Khám phá các khóa học phù hợp với bạn và bắt đầu
            xây dựng kỹ năng mới.
          </p>
        </div>

        <button
          type="button"
          onClick={onExplore}
          className={[
            "mt-5 inline-flex items-center gap-2",
            "rounded-button",
            "bg-[var(--brand-solid)] px-4 py-2.5",
            "text-sm font-medium text-white",
            "transition-colors duration-150",
            "hover:bg-[var(--brand-solid-hover)]",
            "cursor-pointer",
          ].join(" ")}
        >
          <Sparkles size={15} strokeWidth={1.9} />
          Khám phá khóa học
        </button>
      </div>
    </section>
  );
};

/* =========================================================
   ERROR
========================================================= */

const ErrorState = ({ onRetry }) => {
  return (
    <section className="flex min-h-[55vh] items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-5 py-6 text-center shadow-card sm:px-6 sm:py-8">
      <div className="w-full max-w-md">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--surface-2)]">
          <AlertCircle
            size={24}
            strokeWidth={1.7}
            className="text-[var(--danger)]"
          />
        </div>

        <h2 className="mt-5 text-base font-semibold text-[var(--ink)]">
          Không tải được khóa học
        </h2>

        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[var(--muted)]">
          Kiểm tra kết nối mạng rồi thử lại.
        </p>

        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex h-11 items-center justify-center rounded-button bg-[var(--brand-solid)] px-5 text-sm font-medium text-white transition-colors duration-150 hover:bg-[var(--brand-solid-hover)]"
        >
          Thử lại
        </button>
      </div>
    </section>
  );
};

export default StudentCoursesPage;
