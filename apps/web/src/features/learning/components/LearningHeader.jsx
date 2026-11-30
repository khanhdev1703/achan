import { ArrowLeft, ListVideo } from "lucide-react";
import { useEffect, useRef } from "react";

const LearningHeader = ({
  courseTitle,
  currentLessonNumber,
  lessonCount,
  onBack,
  onOpenLessons,
  lessonsOpen = false,
}) => {
  const headerRef = useRef(null);
  useEffect(() => {
    const header = headerRef.current;
    const syncHeight = () =>
      header.parentElement.style.setProperty(
        "--learning-header-height",
        `${header.getBoundingClientRect().height}px`,
      );
    syncHeight();
    const observer = new ResizeObserver(syncHeight);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  const lessonLabel = `Bài ${String(currentLessonNumber).padStart(2, "0")} / ${String(lessonCount).padStart(2, "0")}`;

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-30 h-14 border-b border-[var(--line)] bg-[var(--surface)] shadow-sm lg:h-16"
    >
      <div className="mx-auto flex h-full w-full max-w-[1440px] items-center gap-1 px-2 py-0.5 sm:gap-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onBack}
          aria-label="Quay lại danh sách khóa học"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ink)] transition-colors hover:bg-[var(--brand-soft)] hover:text-[var(--brand-text)]"
        >
          <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
        </button>

        <span
          aria-hidden="true"
          className="mx-2 hidden h-6 w-px shrink-0 bg-[var(--line)] sm:block"
        />

        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-4">
          <h1
            title={courseTitle}
            className="min-w-0 flex-1 line-clamp-2 text-[14px] font-bold leading-5 tracking-tight text-[var(--ink)] sm:text-[15px] sm:leading-5 xl:flex-none xl:text-[16px]"
          >
            {courseTitle}
          </h1>

          <button
            type="button"
            onClick={onOpenLessons}
            aria-label="Mở nội dung khóa học"
            aria-haspopup="dialog"
            aria-expanded={lessonsOpen}
            aria-controls="course-lesson-drawer"
            title="Mở nội dung khóa học"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand-text)] transition-colors hover:bg-[var(--brand-tint)] xl:hidden"
          >
            <ListVideo size={18} strokeWidth={1.8} aria-hidden="true" />
          </button>
          <span className="hidden min-h-8 shrink-0 items-center whitespace-nowrap rounded-full bg-[var(--brand-soft)] px-3 text-[12px] font-semibold tabular-nums text-[var(--brand-text)] xl:inline-flex">
            {lessonLabel}
          </span>
        </div>
      </div>
    </header>
  );
};

export default LearningHeader;
