import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  AlertCircle,
  BookOpen,
} from "lucide-react";

import { useNavigate, useParams } from "react-router-dom";

import learningApi from "@/features/learning/api.js";
import documentApi from "@/features/documents/api.js";

import appToast from "@/lib/toast.js";

import LessonStudyPanel from "@/features/learning/components/LessonStudyPanel.jsx";
import LessonSentencePatternsCard from "@/features/learning/components/LessonSentencePatternsCard.jsx";
import SentencePatternsModal from "@/features/learning/components/SentencePatternsModal.jsx";
import LessonWatchDetails from "@/features/learning/components/LessonWatchDetails.jsx";
import LessonDocumentsPanel from "@/features/documents/components/LessonDocumentsPanel.jsx";
import LearningHeader from "@/features/learning/components/LearningHeader.jsx";
import LearningVideo from "@/features/learning/components/LearningVideo.jsx";
import LearningSidebar from "@/features/learning/components/LearningSidebar.jsx";
import LessonDrawer from "@/features/learning/components/LessonDrawer.jsx";
import LessonNavigation from "@/features/learning/components/LessonNavigation.jsx";
import useLessonStudyTimer from "@/features/learning/hooks/useLessonStudyTimer.js";
import { mergeLessonCompletion } from "@/features/learning/lessonCompletion.js";
import QuizCard from "@/features/quizzes/components/QuizCard.jsx";
import QuizRunner from "@/features/quizzes/components/QuizRunner.jsx";
import CourseCompletionCelebration from "@/features/learning/components/CourseCompletionCelebration.jsx";
import CertificateModal from "@/features/certificates/components/CertificateModal.jsx";
import "@/features/learning/components/learning-page.css";

const getErrorMessage = (error, fallback) => {
  const status = error?.response?.status;
  const message = error?.response?.data?.message;

  if (status && status < 500 && message) {
    return message;
  }

  return fallback;
};

const SWITCH_SKELETON_MIN_MS = 300;
const CELEBRATION_DELAY_MS = 1600;

const StudentCourseDetailPage = () => {
  const { courseId } = useParams();
  const navigate = useNavigate();

  const contentRef = useRef(null);

  const [course, setCourse] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [selectedLesson, setSelectedLesson] =
    useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [switchingLessonId, setSwitchingLessonId] =
    useState(null);
  const [quizOpen, setQuizOpen] = useState(false);
  const [patternsOpen, setPatternsOpen] = useState(false);
  const closeLessonDrawer = useCallback(() => setDrawerOpen(false), []);

  useLessonStudyTimer(
    selectedLesson?.id ?? null,
    contentRef
  );

  // ==========================================
  // Get course for learning
  // ==========================================

  useEffect(() => {
    if (!courseId) return undefined;

    let active = true;

    const fetchCourse = async () => {
      try {
        setLoading(true);
        setError(false);
        setErrorMessage("");

        const response =
          await learningApi.getCourseForLearning(
            courseId
          );

        if (!active) return;

        const data = response?.data;

        if (!data) {
          throw new Error(
            "Không tìm thấy dữ liệu khóa học."
          );
        }

        const lessonList = Array.isArray(data.lessons)
          ? data.lessons
          : [];

        setCourse(data.course);
        setLessons(lessonList);

        const nextLesson = lessonList.find(
          (lesson) =>
            lesson.id === data.continueLessonId
        );

        const initialLesson =
          nextLesson ||
          lessonList.find(
            (lesson) => !lesson.isLocked
          ) ||
          null;

        setSelectedLesson(initialLesson);

        if (initialLesson) {
          learningApi
            .accessLesson(initialLesson.id)
            .catch((accessError) => {
              console.error(
                "Access initial lesson error:",
                accessError
              );
            });
        }
      } catch (fetchError) {
        if (!active) return;

        console.error(
          "Get course for learning error:",
          fetchError
        );

        setCourse(null);
        setLessons([]);
        setSelectedLesson(null);
        setError(true);
        setErrorMessage(
          getErrorMessage(
            fetchError,
            "Kiểm tra kết nối mạng rồi thử lại."
          )
        );

        appToast.error(
          getErrorMessage(
            fetchError,
            "Không thể tải khóa học."
          )
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchCourse();

    return () => {
      active = false;
    };
  }, [courseId, reloadKey]);

  // ==========================================
  // Student select lesson
  // ==========================================

  const handleSelectLesson = async (lesson) => {
    if (
      !lesson ||
      lesson.id === selectedLesson?.id ||
      switchingLessonId
    ) {
      return;
    }

    setSwitchingLessonId(lesson.id);
    setDrawerOpen(false);
    setQuizOpen(false);
    setPatternsOpen(false);

    const startedAt = Date.now();

    contentRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });

    try {
      await learningApi.accessLesson(lesson.id);

      setSelectedLesson(lesson);
    } catch (selectError) {
      console.error(
        "Access lesson error:",
        selectError
      );

      appToast.error(
        getErrorMessage(
          selectError,
          "Không thể mở bài học."
        )
      );
    } finally {
      const remaining =
        SWITCH_SKELETON_MIN_MS - (Date.now() - startedAt);

      if (remaining > 0) {
        await new Promise((resolve) =>
          setTimeout(resolve, remaining)
        );
      }

      setSwitchingLessonId(null);
    }
  };

  // ==========================================
  // Completion
  // ==========================================

  const applyCompletion = useCallback(
    (lessonId, completion) => {
      if (!lessonId || !completion) return;

      const patchLesson = (lesson) =>
        lesson?.id === lessonId
          ? mergeLessonCompletion(lesson, completion)
          : lesson;

      setLessons((prevLessons) => {
        const nextLessons = prevLessons.map(patchLesson);

        return nextLessons.every(
          (lesson, index) => lesson === prevLessons[index]
        )
          ? prevLessons
          : nextLessons;
      });
      setSelectedLesson((prevLesson) =>
        patchLesson(prevLesson)
      );
    },
    []
  );

  const handleVideoProgress = async (
    lessonId,
    payload
  ) => {
    if (!lessonId) return;

    try {
      const response =
        await learningApi.updateVideoProgress(
          lessonId,
          payload
        );

      const completion = response?.data;

      if (!completion) return;

      applyCompletion(lessonId, completion);
    } catch (progressError) {
      console.error(
        "Update video progress error:",
        progressError
      );
    }
  };

  // Bài không có video: đọc đủ 10 giây là hoàn thành
  // (quy tắc ngầm, không hiển thị cho học sinh).
  useEffect(() => {
    const lesson = selectedLesson;

    if (!lesson || lesson.video || lesson.isCompleted) {
      return undefined;
    }

    let seconds = 0;
    let cancelled = false;

    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") {
        return;
      }

      seconds += 1;

      if (seconds < 10) return;

      clearInterval(timer);

      learningApi
        .markReadingComplete(lesson.id)
        .then((response) => {
          if (cancelled) return;

          const completion = response?.data;

          if (!completion) return;

          applyCompletion(lesson.id, completion);
        })
        .catch((readingError) => {
          console.error(
            "Mark reading complete error:",
            readingError
          );
        });
    }, 1000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [selectedLesson, applyCompletion]);

  // ==========================================
  // Chúc mừng hoàn thành khóa học
  //
  // Chỉ bật khi khóa vừa chuyển từ chưa xong sang xong trong
  // phiên này; mở lại khóa đã học xong từ trước thì im lặng.
  // ==========================================

  const completionSnapshotRef = useRef({
    initialized: false,
    completed: false,
  });
  const [pendingCelebration, setPendingCelebration] =
    useState(false);
  const [celebrationOpen, setCelebrationOpen] =
    useState(false);
  const [certificateOpen, setCertificateOpen] =
    useState(false);

  useEffect(() => {
    if (!course || lessons.length === 0) return;

    const allCompleted = lessons.every(
      (lesson) => lesson.isCompleted
    );
    const snapshot = completionSnapshotRef.current;

    if (!snapshot.initialized) {
      completionSnapshotRef.current = {
        initialized: true,
        completed: allCompleted,
      };
      return;
    }

    if (!snapshot.completed && allCompleted) {
      snapshot.completed = true;
      setPendingCelebration(true);
      return;
    }

    snapshot.completed = allCompleted;
  }, [course, lessons]);

  useEffect(() => {
    if (!pendingCelebration || celebrationOpen) {
      return undefined;
    }

    let cancelled = false;
    let timer = null;

    const showWhenReady = () => {
      if (cancelled) return;

      // Đề ôn tập hoặc danh sách bài đang mở: đợi đóng rồi mới hiện.
      if (quizOpen || drawerOpen) return;

      // Không cắt ngang khi học sinh đang xem video hoặc đang ở tab khác.
      const video =
        contentRef.current?.querySelector("video");
      const isPlaying =
        video &&
        !video.paused &&
        !video.ended &&
        video.currentTime > 0;

      if (
        isPlaying ||
        document.visibilityState !== "visible"
      ) {
        timer = setTimeout(showWhenReady, 1200);
        return;
      }

      setCelebrationOpen(true);
      setPendingCelebration(false);
    };

    timer = setTimeout(
      showWhenReady,
      CELEBRATION_DELAY_MS
    );

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    pendingCelebration,
    celebrationOpen,
    quizOpen,
    drawerOpen,
  ]);

  // ==========================================
  // Download document
  // ==========================================

  const handleDownloadDocument = async (
    document
  ) => {
    if (!document?.id) return;

    try {
      await documentApi.download(
        document.id,
        document.name
      );
    } catch (downloadError) {
      console.error(
        "Download document error:",
        downloadError
      );

      appToast.error(
        getErrorMessage(
          downloadError,
          "Không thể tải tài liệu."
        )
      );
    }
  };

  // ==========================================
  // Quiz
  // ==========================================

  const handleQuizFinished = (result) => {
    if (!result || !selectedLesson?.quiz) return;

    const bestScore = Math.max(
      selectedLesson.quiz.bestScore ?? 0,
      result.score ?? 0
    );

    const updateQuiz = (lesson) =>
      lesson?.id === selectedLesson.id && lesson.quiz
        ? {
          ...lesson,
          quiz: {
            ...lesson.quiz,
            bestScore,
          },
        }
        : lesson;

    setLessons((prevLessons) =>
      prevLessons.map(updateQuiz)
    );
    setSelectedLesson(updateQuiz);

    if (result.lessonCompletion) {
      applyCompletion(
        selectedLesson.id,
        result.lessonCompletion
      );
    }
  };

  const handleOpenQuiz = () => {
    contentRef.current?.querySelector("video")?.pause();
    setQuizOpen(true);
  };

  const handleOpenPatterns = () => {
    contentRef.current?.querySelector("video")?.pause();
    setPatternsOpen(true);
  };

  // ==========================================
  // Loading / error / not found
  // ==========================================

  if (loading) {
    return <LearningSkeleton />;
  }

  if (error) {
    return (
      <LearningState
        icon={AlertCircle}
        title="Không tải được khóa học"
        description={
          errorMessage ||
          "Kiểm tra kết nối mạng rồi thử lại."
        }
        onRetry={() =>
          setReloadKey((value) => value + 1)
        }
        onBack={() => navigate("/student/courses")}
      />
    );
  }

  if (!course) {
    return (
      <LearningState
        icon={BookOpen}
        title="Không tìm thấy khóa học"
        description="Khóa học không tồn tại hoặc bạn không có quyền truy cập."
        onBack={() => navigate("/student/courses")}
      />
    );
  }

  // ==========================================
  // Derived data
  // ==========================================

  const currentIndex = selectedLesson
    ? lessons.findIndex(
      (lesson) => lesson.id === selectedLesson.id
    )
    : -1;

  // Bỏ qua bài bị khóa (chưa đăng ký khóa học)
  const previousLesson =
    currentIndex > 0
      ? [...lessons.slice(0, currentIndex)]
        .reverse()
        .find((lesson) => !lesson.isLocked) ?? null
      : null;

  const nextLesson =
    currentIndex >= 0
      ? lessons
        .slice(currentIndex + 1)
        .find((lesson) => !lesson.isLocked) ?? null
      : null;

  const isSwitchingLesson = Boolean(switchingLessonId);

  const videoProgressPercent =
    selectedLesson?.videoDurationSeconds > 0
      ? Math.min(
        100,
        Math.round(
          (selectedLesson.videoPositionSeconds /
            selectedLesson.videoDurationSeconds) *
          100
        )
      )
      : 0;

  const videoWatched =
    selectedLesson?.isCompleted ||
    videoProgressPercent >= 90;

  const quizPassed =
    selectedLesson?.quiz?.bestScore !== null &&
    selectedLesson?.quiz?.bestScore !== undefined &&
    selectedLesson.quiz.bestScore >=
    selectedLesson.quiz.passingScore;

  return (
    <div className={`learning-page min-h-full ${selectedLesson ? "learning-watch-page" : ""}`}>
      <LearningHeader
        courseTitle={course.title}
        currentLessonNumber={
          currentIndex >= 0 ? currentIndex + 1 : 0
        }
        lessonCount={lessons.length}
        onBack={() => navigate("/student/courses")}
        onOpenLessons={() => setDrawerOpen(true)}
        lessonsOpen={drawerOpen}
      />

      <div className="learning-page-body mx-auto w-full max-w-[1440px] px-4 pb-6 pt-0 sm:px-6 sm:pb-8 sm:pt-2 lg:px-8">
        <div className="learning-page-grid xl:grid xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start xl:gap-5 2xl:grid-cols-[minmax(0,1fr)_380px] 2xl:gap-6">
          <div
            ref={contentRef}
            aria-busy={isSwitchingLesson}
            className="learning-lesson-column min-w-0 scroll-mt-[calc(var(--learning-header-height,96px)_+_0.75rem)] space-y-4 pb-4"
          >
            {!selectedLesson ? (
              <section className="learning-panel rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-5 py-14 text-center shadow-sm">
                <div className="brand-tile mx-auto flex h-14 w-14 items-center justify-center rounded-2xl">
                  <BookOpen size={24} strokeWidth={1.7} />
                </div>

                <h1 className="mt-4 text-base font-semibold text-[var(--ink)]">
                  {lessons.length === 0
                    ? "Khóa học chưa có bài học"
                    : "Cần đăng ký khóa học"}
                </h1>

                <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-6 text-[var(--muted)]">
                  {lessons.length === 0
                    ? "Giáo viên đang chuẩn bị nội dung. Vui lòng quay lại sau."
                    : "Các bài học của khóa này chỉ mở sau khi bạn đăng ký. Xem chi tiết khóa học để biết cách đăng ký."}
                </p>

                <div className="mt-5 flex flex-col gap-2">
                  {lessons.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/student/explore/${courseId}`
                        )
                      }
                      className="inline-flex h-11 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-[13px] font-semibold text-white transition hover:bg-[var(--brand-solid-hover)]"
                    >
                      Xem chi tiết khóa học
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      navigate("/student/courses")
                    }
                    className="inline-flex h-11 items-center justify-center rounded-full border border-[var(--line)] px-5 text-[13px] font-medium text-[var(--muted)] transition hover:bg-[var(--surface-3)]"
                  >
                    Về danh sách khóa học
                  </button>
                </div>
              </section>
            ) : isSwitchingLesson ? (
              <LessonSwitchSkeleton />
            ) : (
              <>
                {selectedLesson.video && (
                  <div className="learning-video-bleed">
                    <LearningVideo
                      lesson={selectedLesson}
                      poster={course.thumbnail}
                      previousLesson={previousLesson}
                      nextLesson={nextLesson}
                      onSelectLesson={handleSelectLesson}
                      onProgress={(payload) =>
                        handleVideoProgress(
                          selectedLesson.id,
                          payload
                        )
                      }
                    />
                  </div>
                )}

                <LessonWatchDetails
                  key={selectedLesson.id}
                  lesson={selectedLesson}
                  videoWatched={videoWatched}
                  videoProgressPercent={videoProgressPercent}
                  quizPassed={quizPassed}
                  onDownload={handleDownloadDocument}
                  onOpenQuiz={handleOpenQuiz}
                  onOpenPatterns={handleOpenPatterns}
                />

                <div className="hidden sm:block">
                  <LessonStudyPanel
                    key={selectedLesson.id}
                    lesson={selectedLesson}
                    videoWatched={videoWatched}
                    videoProgressPercent={videoProgressPercent}
                    quizPassed={quizPassed}
                  />
                </div>

                <div className="hidden sm:block xl:hidden">
                  <LessonDocumentsPanel
                    lesson={selectedLesson}
                    onDownload={handleDownloadDocument}
                    busy={isSwitchingLesson}
                  />
                </div>

                {selectedLesson.quiz && (
                  <div className="hidden sm:block">
                    <QuizCard quiz={selectedLesson.quiz} onStart={handleOpenQuiz} />
                  </div>
                )}

                {selectedLesson.sentencePatterns?.length > 0 && (
                  <div className="hidden sm:block">
                    <LessonSentencePatternsCard
                      patterns={selectedLesson.sentencePatterns}
                      onOpen={handleOpenPatterns}
                    />
                  </div>
                )}

                {/* Chuyển bài */}
                <div className="learning-lesson-navigation hidden sm:block">
                  <LessonNavigation
                    previousLesson={previousLesson}
                    nextLesson={nextLesson}
                    busy={isSwitchingLesson}
                    onSelectLesson={handleSelectLesson}
                  />
                </div>
              </>
            )}
          </div>

          {/* Desktop keeps documents below the lesson list in the right column. */}
          <aside className="hidden min-w-0 xl:block xl:self-stretch">
            <div className="space-y-5 xl:sticky xl:-m-3 xl:p-3 xl:top-[calc(var(--learning-header-height,96px)_-_0.25rem)] xl:max-h-[calc(100dvh_-_var(--learning-header-height,96px)_-_0.25rem)] xl:overflow-y-auto xl:overscroll-contain">
              <div className="hidden xl:block">
                <LearningSidebar
                  lessons={lessons}
                  selectedLessonId={selectedLesson?.id ?? null}
                  onSelectLesson={handleSelectLesson}
                  busy={isSwitchingLesson}
                />
              </div>

              <LessonDocumentsPanel lesson={selectedLesson} onDownload={handleDownloadDocument} busy={isSwitchingLesson} />
            </div>
          </aside>
        </div>
      </div>
      <LessonDrawer
        open={drawerOpen}
        lessons={lessons}
        selectedLessonId={selectedLesson?.id ?? null}
        onSelectLesson={handleSelectLesson}
        onClose={closeLessonDrawer}
        busy={isSwitchingLesson}
      />

      <QuizRunner
        open={quizOpen}
        lesson={selectedLesson}
        nextLesson={nextLesson}
        onClose={() => setQuizOpen(false)}
        onFinished={handleQuizFinished}
        onSelectNextLesson={handleSelectLesson}
      />

      <SentencePatternsModal
        open={patternsOpen}
        images={selectedLesson?.sentencePatterns ?? []}
        onClose={() => setPatternsOpen(false)}
      />

      <CourseCompletionCelebration
        open={celebrationOpen}
        courseTitle={course?.title ?? ""}
        onClose={() => setCelebrationOpen(false)}
        onViewCourses={() => {
          setCelebrationOpen(false);
          navigate("/student/courses");
        }}
        onViewCertificate={() => {
          setCelebrationOpen(false);
          setCertificateOpen(true);
        }}
      />

      <CertificateModal
        open={certificateOpen}
        courseId={courseId}
        onClose={() => setCertificateOpen(false)}
      />
    </div>
  );
};

// ==========================================
// States
// ==========================================

const LearningState = ({
  icon: Icon,
  title,
  description,
  onRetry,
  onBack,
}) => {
  return (
    <div className="learning-page flex min-h-full items-center justify-center px-4 py-10">
      <div className="learning-panel w-full max-w-md rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--surface-2)]">
          <Icon
            size={24}
            strokeWidth={1.7}
            className="text-[var(--muted)]"
          />
        </div>

        <h1 className="mt-4 text-base font-semibold text-[var(--ink)]">
          {title}
        </h1>

        <p className="mt-1.5 text-[13px] leading-6 text-[var(--muted)]">
          {description}
        </p>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-11 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-[13px] font-semibold text-white transition hover:bg-[var(--brand-solid-hover)]"
            >
              Thử lại
            </button>
          )}

          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-11 items-center justify-center rounded-full border border-[var(--line)] px-5 text-[13px] font-medium text-[var(--muted)] transition hover:bg-[var(--surface-3)]"
          >
            Về danh sách khóa học
          </button>
        </div>
      </div>
    </div>
  );
};

const LearningSkeleton = () => {
  return (
    <div className="learning-page min-h-full">
      <div className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center gap-2 px-2 sm:px-6 lg:h-16 lg:px-8">
          <div className="h-11 w-11 animate-pulse rounded-xl bg-[var(--surface-2)]" />

          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-40 max-w-[60%] animate-pulse rounded bg-[var(--line)]" />
          </div>
          <div className="h-11 w-11 animate-pulse rounded-full bg-[var(--surface-2)] xl:hidden" />
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1440px] px-4 pb-4 pt-0 sm:px-6 sm:py-6 lg:px-8">
        <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start xl:gap-5 2xl:grid-cols-[minmax(0,1fr)_380px] 2xl:gap-6">
          <div className="min-w-0 space-y-4">
            <div className="learning-video-bleed">
              <div className="aspect-video w-full animate-pulse bg-[var(--line)] sm:rounded-2xl" />
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
              <div className="h-6 w-20 animate-pulse rounded-lg bg-[var(--surface-2)]" />
              <div className="mt-3 h-6 w-3/4 animate-pulse rounded bg-[var(--line)]" />
              <div className="mt-3 h-3 w-full animate-pulse rounded bg-[var(--surface-2)]" />
              <div className="mt-2 h-3 w-5/6 animate-pulse rounded bg-[var(--surface-2)]" />
              <div className="mt-4 h-11 w-52 max-w-full animate-pulse rounded-lg bg-[var(--line)]" />
            </div>
          </div>

          <div className="mt-6 hidden xl:mt-0 xl:block">
            <div className="h-[420px] animate-pulse rounded-2xl bg-[var(--line)]" />
          </div>
        </div>
      </div>
    </div>
  );
};

const LessonSwitchSkeleton = () => {
  return (
    <div className="space-y-4">
      <div className="learning-video-bleed">
        <div className="aspect-video w-full animate-pulse bg-[var(--line)] motion-reduce:animate-none sm:rounded-2xl" />
      </div>

      <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap gap-2">
          <div className="h-7 w-16 animate-pulse rounded-lg bg-[var(--surface-2)] motion-reduce:animate-none" />
          <div className="h-7 w-20 animate-pulse rounded-full bg-[var(--surface-2)] motion-reduce:animate-none" />
        </div>

        <div className="mt-3 h-6 w-2/3 animate-pulse rounded bg-[var(--line)] motion-reduce:animate-none" />
        <div className="mt-3 h-3 w-full animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
        <div className="mt-2 h-3 w-4/5 animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
        <div className="mt-4 h-11 w-52 max-w-full animate-pulse rounded-lg bg-[var(--line)] motion-reduce:animate-none" />
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="h-11 w-24 animate-pulse rounded-lg bg-[var(--surface-2)] motion-reduce:animate-none" />
        <div className="h-11 w-28 animate-pulse rounded-lg bg-[var(--surface-2)] motion-reduce:animate-none" />
      </div>

      <p role="status" className="sr-only">
        Đang mở bài học...
      </p>
    </div>
  );
};

export default StudentCourseDetailPage;
