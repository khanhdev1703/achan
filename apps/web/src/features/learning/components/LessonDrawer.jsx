import { Check, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import LessonList from "@/features/learning/components/LessonList.jsx";
import "./lesson-drawer.css";

const LessonDrawer = ({
  open,
  lessons,
  selectedLessonId,
  onSelectLesson,
  onClose,
  busy = false,
  showProgress = true,
}) => {
  const drawerRef = useRef(null);
  const releaseScrollRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const drawer = drawerRef.current;
    let frame;
    let closeTimer;

    if (open) {
      if (!drawer.open) {
        const main = drawer.closest("main");
        const previousOverflow = main?.style.overflowY;
        const previousFocus = document.activeElement;
        if (main) main.style.overflowY = "hidden";
        releaseScrollRef.current = () => {
          if (main) main.style.overflowY = previousOverflow;
          previousFocus?.focus({ preventScroll: true });
          releaseScrollRef.current = null;
        };
        drawer.showModal();
      }
      // Establish the short slide/fade before revealing the sheet.
      drawer.getBoundingClientRect();
      frame = requestAnimationFrame(() =>
        drawer.setAttribute("data-open", "true"),
      );
    } else if (drawer.open) {
      drawer.removeAttribute("data-open");
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      // Keep modal focus and scroll locking through the closing animation.
      closeTimer = window.setTimeout(
        () => drawer.close(),
        reduceMotion ? 0 : 180,
      );
    }

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(closeTimer);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const wideScreen = window.matchMedia("(min-width: 1024px)");
    const onResize = () => {
      if (wideScreen.matches) onClose();
    };
    onResize();
    wideScreen.addEventListener("change", onResize);
    return () => wideScreen.removeEventListener("change", onResize);
  }, [open, onClose]);

  useEffect(() => {
    const drawer = drawerRef.current;
    return () => {
      drawer.close();
      releaseScrollRef.current?.();
    };
  }, []);

  const completedCount = lessons.filter((lesson) => lesson.isCompleted).length;
  const totalLessons = lessons.length;
  const isCourseCompleted = totalLessons > 0 && completedCount === totalLessons;
  const progress =
    totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  return (
    <dialog
      ref={drawerRef}
      id="course-lesson-drawer"
      aria-labelledby={titleId}
      aria-modal="true"
      className="lesson-drawer"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const buttons = [
          ...event.currentTarget.querySelectorAll("button:not(:disabled)"),
        ];
        const first = buttons[0];
        const last = buttons.at(-1);
        const active = document.activeElement;
        if (event.shiftKey && (active === first || !buttons.includes(active))) {
          event.preventDefault();
          last?.focus();
        } else if (
          !event.shiftKey &&
          (active === last || !buttons.includes(active))
        ) {
          event.preventDefault();
          first?.focus();
        }
      }}
      onClose={() => {
        if (!drawerRef.current?.open) releaseScrollRef.current?.();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="lesson-drawer-backdrop"
        aria-hidden="true"
        onClick={onClose}
      />
      <div className="lesson-drawer-sheet relative mx-auto flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-b-0 border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] shadow-2xl">
        <div
          aria-hidden="true"
          className="learning-panel-heading flex shrink-0 justify-center pb-1 pt-3"
        >
          <span className="h-1 w-10 rounded-full bg-[var(--line-strong)]" />
        </div>
        <div className="learning-panel-heading shrink-0 border-b border-[var(--line)] px-4 pb-3 pt-1">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2 id={titleId} className="text-[14px] font-semibold">
                  Nội dung khóa học
                </h2>
                {showProgress && isCourseCompleted && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)]">
                    <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                  </span>
                )}
              </div>
              <p className="mt-1 text-[12px] text-[var(--muted)]">
                {showProgress ? `${completedCount}/${totalLessons} bài · ${progress}%` : `${totalLessons} bài học`}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng danh sách bài"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--muted)] transition-colors hover:bg-[var(--surface-3)] hover:text-[var(--ink)]"
            >
              <X size={19} aria-hidden="true" />
            </button>
          </div>
          {showProgress && (
            <div
              role="progressbar"
              aria-label="Tiến độ khóa học"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[var(--brand-soft)]"
            >
              <div
                className={`h-full rounded-full ${isCourseCompleted ? "bg-[var(--success)]" : "bg-[var(--brand-solid)]"}`}
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <LessonList
            lessons={lessons}
            selectedLessonId={selectedLessonId}
            onSelectLesson={onSelectLesson}
            busy={busy}
            showProgress={showProgress}
          />
        </div>
      </div>
    </dialog>
  );
};

export default LessonDrawer;
