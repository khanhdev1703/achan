import { Images } from "lucide-react";
import getUrl from "@/lib/getUrl.js";

const LessonSentencePatternsCard = ({ patterns = [], onOpen }) => {
  if (patterns.length === 0) return null;

  const preview = patterns.slice(0, 3);

  return (
    <section
      aria-label="Ảnh minh họa của bài học"
      className="learning-panel overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-card"
    >
      <div className="learning-panel-heading flex items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-text)]">
            <Images size={20} aria-hidden="true" />
          </span>
          <h2 className="text-[15px] font-bold text-[var(--ink)]">
            Ảnh minh họa
          </h2>
        </div>
        <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-[12px] font-semibold tabular-nums text-[var(--muted)]">
          {patterns.length} ảnh
        </span>
      </div>

      <div className="p-4 sm:p-5">
        <div className="grid grid-cols-3 gap-2">
          {preview.map((pattern, index) => (
            <div
              key={pattern.id}
              className="relative aspect-[4/3] overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--surface-2)]"
            >
              <img
                src={getUrl(pattern.url)}
                alt=""
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
              {index === preview.length - 1 && patterns.length > 3 && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-[13px] font-semibold text-white">
                  +{patterns.length - 3}
                </span>
              )}
            </div>
          ))}
        </div>

        <p className="mt-3 text-[13px] leading-6 text-[var(--muted)]">
          Xem các ảnh minh họa của bài học. Mở toàn màn hình để lướt từng
          ảnh và đọc kỹ nội dung.
        </p>

        <button
          type="button"
          onClick={onOpen}
          className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand-solid)] px-4 py-3 text-[13px] font-semibold text-[var(--on-brand)] transition hover:bg-[var(--brand-solid-hover)]"
        >
          <Images size={15} aria-hidden="true" />
          Xem ảnh minh họa
        </button>
      </div>
    </section>
  );
};

export default LessonSentencePatternsCard;
