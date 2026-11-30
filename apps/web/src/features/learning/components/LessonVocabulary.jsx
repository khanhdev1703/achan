const LessonVocabulary = ({ words = [], preview = false }) => {
  if (words.length === 0) {
    return (
      <p className="text-[14px] leading-7 text-[var(--muted)]">
        Bài học này chưa có danh sách từ vựng riêng. Bạn có thể tham khảo video và tài liệu của bài.
      </p>
    );
  }

  return (
    <section aria-label="Từ vựng và cụm từ" className="min-w-0">
      <div className="mb-2">
        <h3 className="text-[13px] font-semibold leading-6 text-[var(--ink)]">
          {words.length} từ và cụm từ
        </h3>
        {preview && (
          <p className="text-[12px] leading-5 text-[var(--muted)]">
            Dữ liệu xem thử từ ảnh của bạn.
          </p>
        )}
      </div>

      <ol aria-label="Danh sách từ vựng" className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
        {words.map((word, index) => (
          <li
            key={word.id}
            className="grid min-w-0 grid-cols-[1.25rem_minmax(0,1.15fr)_minmax(0,1fr)] items-start gap-x-2.5 py-2"
          >
            <span aria-hidden="true" className="text-[12px] leading-7 tabular-nums text-[var(--muted)]">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className="min-w-0">
              <p lang="lo" className="font-lao break-words text-[18px] font-semibold leading-7 text-[var(--ink)] [overflow-wrap:anywhere]">
                {word.lao}
              </p>
              {word.phonetic && (
                <p className="relative break-words text-[12px] leading-5 text-[var(--muted)] [overflow-wrap:anywhere]">
                  <span className="sr-only">Phiên âm: </span>{word.phonetic}
                </p>
              )}
            </div>
            <p lang="vi" className="min-w-0 self-center break-words text-[14px] font-medium leading-6 text-[var(--ink-2)] [overflow-wrap:anywhere]">
              {word.vietnamese}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
};

export default LessonVocabulary;
