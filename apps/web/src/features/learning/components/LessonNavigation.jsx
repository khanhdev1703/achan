import { ArrowLeft, ArrowRight } from "lucide-react";

const LessonNavigation = ({
  previousLesson,
  nextLesson,
  busy = false,
  onSelectLesson,
}) => {
  if (!previousLesson && !nextLesson) return null;
  return (
    <nav aria-label="Chuyển bài học" className="flex items-stretch gap-3">
      <button
        type="button"
        onClick={() => previousLesson && onSelectLesson(previousLesson)}
        disabled={busy || !previousLesson}
        className="inline-flex min-h-16 w-28 shrink-0 items-center justify-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 text-[12px] font-semibold text-[var(--ink-2)] shadow-sm transition hover:bg-[var(--brand-soft)] disabled:cursor-not-allowed disabled:opacity-50 sm:w-40 sm:text-[13px]"
      >
        <ArrowLeft size={17} aria-hidden="true" />
        Bài trước
      </button>
      {nextLesson && (
        <button
          type="button"
          onClick={() => onSelectLesson(nextLesson)}
          disabled={busy}
          className="flex min-h-16 min-w-0 flex-1 items-center gap-2 rounded-2xl border border-[var(--brand-solid)] bg-[var(--brand-solid)] px-4 py-3 text-left text-[var(--on-brand)] shadow-sm transition hover:bg-[var(--brand-solid-hover)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[12px] font-medium">Bài tiếp theo</span>
            <span className="mt-0.5 block truncate text-[13px] font-semibold sm:text-[15px]">
              {nextLesson.title}
            </span>
          </span>
          <ArrowRight size={20} aria-hidden="true" className="shrink-0" />
        </button>
      )}
    </nav>
  );
};

export default LessonNavigation;
