import { useId, useRef, useState } from "react";
import { BookOpen, CheckCircle2, FileText, Headphones, Images, ListChecks, Target } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import DocumentCard from "@/features/documents/components/DocumentCard.jsx";
import LessonVocabulary from "./LessonVocabulary.jsx";
import QuizCard from "@/features/quizzes/components/QuizCard.jsx";
import { vocabularyPreviewWords } from "../data/vocabularyPreview.js";

const LessonWatchDetails = ({
  lesson,
  videoWatched,
  videoProgressPercent,
  quizPassed,
  onDownload,
  onOpenQuiz,
  onOpenPatterns,
  onOpenListening,
}) => {
  const [searchParams] = useSearchParams();
  const vocabularyPreview = import.meta.env.DEV && searchParams.get("preview") === "vocabulary" && !lesson.vocabulary?.length;
  const [section, setSection] = useState(vocabularyPreview ? "vocabulary" : "overview");
  const [downloadingId, setDownloadingId] = useState(null);
  const tabsId = useId();
  const scrollRef = useRef(null);
  const documents = lesson.documents ?? [];
  const quiz = lesson.quiz;
  const sentencePatterns = lesson.sentencePatterns ?? [];
  const hasPatterns = sentencePatterns.length > 0;
  const vocabularyWords = lesson.vocabulary ?? lesson.vocabularyGroups?.flatMap((group) => group.words) ?? [];
  const tabs = [
    { key: "overview", label: "Mục tiêu", icon: Target },
    { key: "vocabulary", label: "Từ vựng", icon: BookOpen },
    { key: "patterns", label: "Mẫu câu", icon: Images },
    { key: "listening", label: "Luyện nghe", icon: Headphones },
    { key: "documents", label: "Tài liệu", icon: FileText },
    { key: "quiz", label: "Ôn tập", icon: ListChecks },
  ];

  const selectTab = (key) => {
    if (key === "listening") {
      onOpenListening();
      return;
    }
    if (key === "patterns" && hasPatterns) {
      onOpenPatterns();
      return;
    }
    setSection(key);
    scrollRef.current?.scrollTo({ top: 0 });
  };

  const downloadDocument = async (document) => {
    if (downloadingId) return;
    setDownloadingId(document.id);
    try {
      await onDownload(document);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <section aria-label="Thông tin bài học" className="lesson-watch-details min-w-0 sm:rounded-2xl sm:border sm:border-[var(--line)] sm:bg-[var(--surface)] sm:shadow-card">
      <h2 className="shrink-0 break-words px-4 pb-2 pt-3 text-[16px] font-bold leading-6 text-[var(--ink)] sm:px-5 sm:pt-5 sm:text-[20px] sm:leading-7">
        Bài {lesson.order ?? 1}: {lesson.title}
      </h2>

      <div className="lesson-content-tabs flex shrink-0 items-center overflow-x-auto overscroll-x-contain px-4 sm:px-5">
        <div
          role="tablist"
          aria-label="Nội dung bài học"
          className="flex shrink-0 gap-2"
          onKeyDown={(event) => {
            const buttons = [...event.currentTarget.querySelectorAll('button')];
            const currentIndex = buttons.indexOf(document.activeElement);
            let nextIndex;
            if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % tabs.length;
            else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
            else if (event.key === "Home") nextIndex = 0;
            else if (event.key === "End") nextIndex = tabs.length - 1;
            else return;
            event.preventDefault();
            const nextKey = tabs[nextIndex].key;
            if (nextKey !== "listening" && (nextKey !== "patterns" || !hasPatterns)) selectTab(nextKey);
            buttons[nextIndex].focus();
            buttons[nextIndex].scrollIntoView({ block: "nearest", inline: "nearest" });
          }}
        >
          {tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              id={`${tabsId}-${key}-tab`}
              type="button"
              role={key === "listening" || (key === "patterns" && hasPatterns) ? undefined : "tab"}
              aria-haspopup={key === "listening" || (key === "patterns" && hasPatterns) ? "dialog" : undefined}
              aria-controls={key === "listening" ? "lesson-listening-dialog" : key === "patterns" && hasPatterns ? "lesson-sentence-patterns-dialog" : `${tabsId}-${key}-panel`}
              aria-selected={key === "listening" || (key === "patterns" && hasPatterns) ? undefined : section === key}
              tabIndex={key === "listening" || (key === "patterns" && hasPatterns) || section === key ? 0 : -1}
              onClick={(event) => {
                selectTab(key);
                event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
              }}
              className="inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-lg py-1 text-[13px] font-semibold"
            >
              <span className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 transition-colors ${section === key ? "bg-[var(--brand-solid)] text-[var(--on-brand)]" : "bg-[var(--surface-2)] text-[var(--ink)] hover:bg-[var(--surface-3)]"}`}>
                <Icon size={16} strokeWidth={1.9} className="shrink-0" aria-hidden="true" />
                {label}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div ref={scrollRef} className="lesson-tab-scroll min-h-0 overflow-y-auto overscroll-contain px-4 pb-5 pt-2 sm:px-5 sm:pt-4">
        <div
          id={`${tabsId}-overview-panel`}
          role="tabpanel"
          aria-labelledby={`${tabsId}-overview-tab`}
          hidden={section !== "overview"}
        >
          <p className="whitespace-pre-line break-words text-[14px] leading-7 text-[var(--ink-2)]">
            {lesson.description || "Bài học này chưa có nội dung mô tả."}
          </p>
          {!lesson.isCompleted && quiz?.requiresPassForCompletion && (
            <div className="mt-4 space-y-2 border-t border-[var(--line)] pt-4 text-[13px] leading-6 text-[var(--muted)]">
              <h3 className="font-semibold text-[var(--ink)]">Điều kiện hoàn thành bài</h3>
              {lesson.video && (
                <p className="flex items-start gap-2">
                  {videoWatched && <CheckCircle2 size={16} className="mt-1 shrink-0 text-[var(--success)]" aria-hidden="true" />}
                  <span>Xem ít nhất 90% video{videoWatched ? " · Đã đạt" : ` · Đã xem ${videoProgressPercent}%`}</span>
                </p>
              )}
              <p className="flex items-start gap-2">
                {quizPassed && <CheckCircle2 size={16} className="mt-1 shrink-0 text-[var(--success)]" aria-hidden="true" />}
                <span>Đạt bài ôn tập từ {quiz.passingScore}%{quizPassed ? " · Đã đạt" : ""}</span>
              </p>
            </div>
          )}
        </div>
        <div
          id={`${tabsId}-vocabulary-panel`}
          role="tabpanel"
          aria-labelledby={`${tabsId}-vocabulary-tab`}
          hidden={section !== "vocabulary"}
        >
          <LessonVocabulary
            words={vocabularyPreview ? vocabularyPreviewWords : vocabularyWords}
            preview={vocabularyPreview}
          />
        </div>
        <div
          id={`${tabsId}-patterns-panel`}
          role="tabpanel"
          aria-labelledby={`${tabsId}-patterns-tab`}
          hidden={section !== "patterns"}
        >
          <p className="text-[14px] leading-7 text-[var(--muted)]">Bài học này chưa có mẫu câu.</p>
        </div>
        <div
          id={`${tabsId}-documents-panel`}
          role="tabpanel"
          aria-labelledby={`${tabsId}-documents-tab`}
          hidden={section !== "documents"}
        >
          {documents.length ? (
            <div className="-mx-3 divide-y divide-[var(--line)]">
              {documents.map((document) => (
                <DocumentCard
                  key={document.id}
                  document={document}
                  onDownload={downloadDocument}
                  downloading={downloadingId === document.id}
                />
              ))}
            </div>
          ) : (
            <p className="text-[14px] leading-7 text-[var(--muted)]">Bài học này chưa có tài liệu đính kèm.</p>
          )}
        </div>
        <div
          id={`${tabsId}-quiz-panel`}
          role="tabpanel"
          aria-labelledby={`${tabsId}-quiz-tab`}
          hidden={section !== "quiz"}
        >
          {quiz ? (
            <QuizCard quiz={quiz} onStart={onOpenQuiz} />
          ) : (
            <p className="text-[14px] leading-7 text-[var(--muted)]">Bài học này chưa có bài ôn tập.</p>
          )}
        </div>
      </div>
    </section>
  );
};

export default LessonWatchDetails;
