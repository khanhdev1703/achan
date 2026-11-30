import { Paperclip } from "lucide-react";
import DocumentCard from "@/features/documents/components/DocumentCard.jsx";

const LessonDocumentsPanel = ({ lesson, onDownload, busy = false }) => {
  const documents = lesson?.documents ?? [];

  return (
    <section
      aria-label="Tài liệu bài học"
      aria-busy={busy}
      className="learning-panel min-w-0 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-card"
    >
      <div className="learning-panel-heading flex items-center gap-2 border-b border-[var(--line)] px-4 py-3">
        <Paperclip
          size={17}
          className="shrink-0 text-[var(--brand-text)]"
          aria-hidden="true"
        />
        <h2 className="text-[15px] font-bold text-[var(--ink)]">
          Tài liệu bài học
        </h2>
        <span
          aria-label={`${documents.length} tài liệu`}
          className="ml-auto shrink-0 rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[12px] font-semibold tabular-nums text-[var(--muted)]"
        >
          {documents.length}
        </span>
      </div>
      {documents.length ? (
        <div
          inert={busy}
          className={`divide-y divide-[var(--line)] ${busy ? "pointer-events-none opacity-60" : ""}`}
        >
          {documents.map((document) => (
            <DocumentCard
              key={document.id}
              document={document}
              onDownload={onDownload}
            />
          ))}
        </div>
      ) : (
        <p className="p-4 text-[13px] leading-6 text-[var(--muted)]">
          {lesson
            ? "Bài học này chưa có tài liệu đính kèm."
            : "Chọn một bài học để xem tài liệu."}
        </p>
      )}
    </section>
  );
};

export default LessonDocumentsPanel;
