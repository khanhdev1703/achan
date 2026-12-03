import { useId, useRef, useState } from "react";
import { CheckCircle2, Images, Play } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import DocumentCard from "@/features/documents/components/DocumentCard.jsx";
import LessonVocabulary from "./LessonVocabulary.jsx";
import { vocabularyPreviewWords } from "../data/vocabularyPreview.js";

const LessonWatchDetails = ({
  lesson,
  videoWatched,
  videoProgressPercent,
  quizPassed,
  onDownload,
  onOpenQuiz,
  onOpenPatterns,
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
  const vocabularyWords = lesson.vocabulary ?? lesson.vocabularyGroups?.flatMap((group) => group.words) ?? [];
  const previewParams = new URLSearchParams(searchParams);
  previewParams.set("preview", "vocabulary");
  const tabs = [
    { key: "overview", label: "Mục tiêu" },
    { key: "vocabulary", label: "Từ vựng" },
    { key: "documents", label: `Tài liệu` },
  ];

  const selectTab = (key) => {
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
    <section aria-label="Thông tin bài học" className="lesson-watch-details min-w-0 sm:hidden">
      <h2 className="shrink-0 break-words px-4 pb-2 pt-3 text-[16px] font-bold leading-6 text-[var(--ink)]">
        Bài {lesson.order ?? 1}: {lesson.title}
      </h2>

      <div className="lesson-content-tabs flex shrink-0 items-center gap-2 overflow-x-auto overscroll-x-contain px-4">
        <div
          role="tablist"
          aria-label="Nội dung bài học"
          className="flex shrink-0 gap-2"
          onKeyDown={(event) => {
            const buttons = [...event.currentTarget.querySelectorAll('[role="tab"]')];
            const currentIndex = buttons.indexOf(document.activeElement);
            let nextIndex;
            if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % tabs.length;
            else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
            else if (event.key === "Home") nextIndex = 0;
            else if (event.key === "End") nextIndex = tabs.length - 1;
            else return;
            event.preventDefault();
            selectTab(tabs[nextIndex].key);
            buttons[nextIndex].focus();
          }}
        >
          {tabs.map(({ key, label }) => (
            <button
              key={key}
              id={`${tabsId}-${key}-tab`}
              type="button"
              role="tab"
              aria-controls={`${tabsId}-${key}-panel`}
              aria-selected={section === key}
              tabIndex={section === key ? 0 : -1}
              onClick={() => selectTab(key)}
              className="inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-lg py-1 text-[13px] font-semibold"
            >
              <span className={`inline-flex min-h-9 items-center rounded-lg px-3 transition-colors ${section === key ? "bg-[var(--brand-solid)] text-[var(--on-brand)]" : "bg-[var(--surface-2)] text-[var(--ink)] hover:bg-[var(--surface-3)]"}`}>
                {label}
              </span>
            </button>
          ))}
        </div>
        {quiz && (
          <button
            type="button"
            aria-label={quiz.bestScore != null ? "Làm lại bài ôn tập" : "Bắt đầu ôn tập"}
            aria-haspopup="dialog"
            onClick={onOpenQuiz}
            className="inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-lg py-1 text-[13px] font-semibold text-[var(--ink)]"
          >
            <span className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[var(--surface-2)] px-3 transition-colors hover:bg-[var(--surface-3)]">
              <Play size={14} fill="currentColor" aria-hidden="true" />
              Ôn tập
            </span>
          </button>
        )}
        {sentencePatterns.length > 0 && (
          <button
            type="button"
            aria-label={`Xem ${sentencePatterns.length} ảnh minh họa`}
            aria-haspopup="dialog"
            onClick={onOpenPatterns}
            className="inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-lg py-1 text-[13px] font-semibold text-[var(--ink)]"
          >
            <span className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[var(--surface-2)] px-3 transition-colors hover:bg-[var(--surface-3)]">
              <Images size={14} aria-hidden="true" />
              Mẫu câu
              {/* <span className="rounded-full bg-[var(--line)] px-1.5 text-[11px] leading-4 tabular-nums text-[var(--muted)]">
                {sentencePatterns.length}
              </span> */}
            </span>
          </button>
        )}
      </div>

      <div ref={scrollRef} className="lesson-tab-scroll min-h-0 overflow-y-auto overscroll-contain px-4 pb-5 pt-2">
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
      </div>
    </section>
  );
};

export default LessonWatchDetails;
