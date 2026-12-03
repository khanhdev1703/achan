import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  Images,
  Loader2,
  Trash2,
} from "lucide-react";

import lessonApi from "@/features/lessons/api.js";
import appToast from "@/lib/toast.js";
import getUrl from "@/lib/getUrl.js";

const MAX_SENTENCE_PATTERNS = 30;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const LessonSentencePatternsEditor = ({ lesson, onLessonUpdated }) => {
  const items = lesson.sentencePatterns ?? [];
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [moving, setMoving] = useState(false);

  const busy = uploading || Boolean(deletingId) || moving;

  const handleSelectImages = async (event) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";

    if (files.length === 0 || busy) return;

    const remaining = MAX_SENTENCE_PATTERNS - items.length;

    if (remaining <= 0) {
      appToast.error(
        `Mỗi bài chỉ lưu tối đa ${MAX_SENTENCE_PATTERNS} ảnh mẫu câu.`
      );
      return;
    }

    const invalidType = files.find(
      (file) => !ALLOWED_IMAGE_TYPES.includes(file.type)
    );

    if (invalidType) {
      appToast.error("Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.");
      return;
    }

    const oversized = files.find((file) => file.size > MAX_IMAGE_SIZE);

    if (oversized) {
      appToast.error("Mỗi ảnh tối đa 5MB.");
      return;
    }

    if (files.length > remaining) {
      appToast.error(
        `Chỉ còn thêm được ${remaining} ảnh cho bài này.`
      );
      return;
    }

    try {
      setUploading(true);

      // Máy chủ nhận tối đa 10 ảnh mỗi lượt, chia lô để chọn nhiều ảnh một lần.
      for (let start = 0; start < files.length; start += 10) {
        const formData = new FormData();

        files
          .slice(start, start + 10)
          .forEach((file) => formData.append("images", file));

        const response = await lessonApi.uploadSentencePatterns(
          lesson.id,
          formData
        );

        const updated = response?.data?.sentencePatterns;

        if (!Array.isArray(updated)) {
          throw new Error("Dữ liệu mẫu câu trả về không hợp lệ.");
        }

        onLessonUpdated?.({ sentencePatterns: updated });
      }

      appToast.success(`Đã thêm ${files.length} ảnh mẫu câu.`);
    } catch (error) {
      console.error("Upload sentence patterns error:", error);
      appToast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Không thể thêm ảnh mẫu câu."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (pattern) => {
    if (busy) return;

    try {
      setDeletingId(pattern.id);

      const response = await lessonApi.deleteSentencePattern(
        lesson.id,
        pattern.id
      );

      onLessonUpdated?.({
        sentencePatterns: response.data.sentencePatterns,
      });
      appToast.success(response.message || "Đã xóa ảnh mẫu câu.");
    } catch (error) {
      console.error("Delete sentence pattern error:", error);
      appToast.error(
        error?.response?.data?.message ||
          "Không thể xóa ảnh mẫu câu."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleMove = async (index, direction) => {
    const target = index + direction;

    if (
      busy ||
      target < 0 ||
      target >= items.length
    ) {
      return;
    }

    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];

    try {
      setMoving(true);

      const response = await lessonApi.reorderSentencePatterns(
        lesson.id,
        next.map((pattern) => pattern.id)
      );

      onLessonUpdated?.({
        sentencePatterns: response.data.sentencePatterns,
      });
    } catch (error) {
      console.error("Reorder sentence patterns error:", error);
      appToast.error(
        error?.response?.data?.message ||
          "Không thể sắp xếp ảnh mẫu câu."
      );
    } finally {
      setMoving(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div className="flex items-center gap-3 border-b border-[var(--surface-2)] px-4 py-4 sm:px-5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--muted)]">
          <Images size={16} strokeWidth={1.8} />
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="text-[13px] font-semibold text-[var(--ink)]">
            Mẫu câu
          </h2>

          <p className="mt-0.5 text-[12px] text-[var(--faint)]">
            {items.length > 0
              ? `${items.length}/${MAX_SENTENCE_PATTERNS} ảnh · học sinh lướt xem toàn màn hình`
              : "Chưa có ảnh mẫu câu"}
          </p>
        </div>

        <label
          className={[
            "inline-flex shrink-0 cursor-pointer items-center gap-1.5",
            "min-h-11",
            "rounded-lg border border-[var(--line)] px-2.5 py-2",
            "text-[12px] font-medium transition-colors",
            busy || items.length >= MAX_SENTENCE_PATTERNS
              ? "pointer-events-none text-[var(--faint)]"
              : "bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-3)] hover:text-[var(--ink)]",
          ].join(" ")}
        >
          {uploading ? (
            <Loader2 size={13} className="animate-spin" />
          ) : (
            <ImagePlus size={13} />
          )}

          {uploading ? "Đang tải..." : "Thêm ảnh"}

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            disabled={busy || items.length >= MAX_SENTENCE_PATTERNS}
            onChange={handleSelectImages}
          />
        </label>
      </div>

      <div className="p-4 sm:p-5">
        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--surface-2)] px-4 py-8 text-center">
            <Images
              size={26}
              strokeWidth={1.6}
              className="mx-auto text-[var(--muted)]"
            />
            <p className="mt-3 text-[13px] font-semibold text-[var(--ink)]">
              Chưa có ảnh mẫu câu
            </p>
            <p className="mx-auto mt-1 max-w-md text-[12px] leading-5 text-[var(--muted)]">
              Chụp hoặc xuất bảng mẫu câu thành ảnh JPG, PNG, WebP (tối đa
              5MB/ảnh). Học sinh sẽ mở từng ảnh trong khung xem toàn màn hình
              và lướt trái/phải.
            </p>
          </div>
        ) : (
          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {items.map((pattern, index) => {
              const isDeleting = deletingId === pattern.id;

              return (
                <li
                  key={pattern.id}
                  className="group overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface-2)]"
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <img
                      src={getUrl(pattern.url)}
                      alt={`Mẫu câu ${index + 1}`}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full bg-[var(--surface-3)] object-contain"
                    />

                    <span className="absolute left-2 top-2 rounded-full bg-black/65 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white">
                      {index + 1}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleDelete(pattern)}
                      disabled={busy}
                      aria-label={`Xóa mẫu câu ${index + 1}`}
                      className="absolute right-1.5 top-1.5 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-[var(--danger)] disabled:opacity-50"
                    >
                      {isDeleting ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Trash2 size={15} />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-1 px-1.5 py-1">
                    <button
                      type="button"
                      onClick={() => handleMove(index, -1)}
                      disabled={busy || index === 0}
                      aria-label={`Đưa mẫu câu ${index + 1} sang trước`}
                      className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-3)] hover:text-[var(--ink)] disabled:opacity-30"
                    >
                      <ArrowLeft size={16} />
                    </button>

                    <p className="min-w-0 flex-1 truncate text-center text-[11px] text-[var(--faint)]">
                      {pattern.name || `Ảnh ${index + 1}`}
                    </p>

                    <button
                      type="button"
                      onClick={() => handleMove(index, 1)}
                      disabled={busy || index === items.length - 1}
                      aria-label={`Đưa mẫu câu ${index + 1} sang sau`}
                      className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-3)] hover:text-[var(--ink)] disabled:opacity-30"
                    >
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
};

export default LessonSentencePatternsEditor;
