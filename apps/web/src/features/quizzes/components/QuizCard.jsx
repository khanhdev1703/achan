import {
  CheckCircle2,
  CircleHelp,
  ListChecks,
  Play,
  Trophy,
} from "lucide-react";

const QuizCard = ({ quiz, starting = false, onStart }) => {
  if (!quiz) return null;
  const hasBestScore = quiz.bestScore != null;
  const passed = hasBestScore && quiz.bestScore >= quiz.passingScore;
  return (
    <section
      aria-label="Ôn tập cuối bài"
      className="learning-panel overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-card"
    >
      <div className="learning-panel-heading flex items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-text)]">
            <ListChecks size={20} aria-hidden="true" />
          </span>
          <h2 className="text-[15px] font-bold text-[var(--ink)]">
            Ôn tập cuối bài
          </h2>
        </div>
        {hasBestScore && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold ${passed ? "bg-[var(--success-soft)] text-[var(--success)]" : "bg-[var(--surface-2)] text-[var(--muted)]"}`}
          >
            {passed && <CheckCircle2 size={14} aria-hidden="true" />}
            {quiz.bestScore}%
          </span>
        )}
      </div>
      <div className="p-4 sm:p-5">
        <h3 className="text-[15px] font-semibold leading-6 text-[var(--ink)]">
          {quiz.title}
        </h3>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] font-medium text-[var(--muted)]">
          <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-[var(--surface-2)] px-2.5">
            <CircleHelp
              size={15}
              aria-hidden="true"
              className="text-[var(--brand-text)]"
            />
            {quiz.totalQuestions} câu hỏi
          </span>
          <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-[var(--surface-2)] px-2.5">
            <Trophy
              size={15}
              aria-hidden="true"
              className="text-[var(--brand-text)]"
            />
            Điểm yêu cầu: {quiz.passingScore}%
          </span>
        </div>
        {!hasBestScore && (
          <p className="mt-3 inline-block rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-[12px] font-semibold text-[var(--brand-text)]">
            Chưa làm lần nào
          </p>
        )}
        <button
          type="button"
          onClick={onStart}
          disabled={starting}
          className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand-solid)] px-4 py-3 text-[13px] font-semibold text-[var(--on-brand)] transition hover:bg-[var(--brand-solid-hover)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Play size={14} fill="currentColor" aria-hidden="true" />
          {starting
            ? "Đang mở đề…"
            : hasBestScore
              ? "Làm lại bài ôn tập"
              : "Bắt đầu ôn tập"}
        </button>
      </div>
    </section>
  );
};

export default QuizCard;
