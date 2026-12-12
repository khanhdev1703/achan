import { useEffect, useRef, useState } from "react";
import { Download, X } from "lucide-react";
import documentApi from "@/features/documents/api.js";

const DocumentPreviewDialog = ({ document, onClose, onDownload, getFileBlob = documentApi.getFileBlob }) => {
  const dialogRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    const main = dialog.closest("main");
    const overflow = main?.style.overflow;
    if (main) main.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      if (main) main.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let url;
    getFileBlob(document.id, { signal: controller.signal })
      .then(async (blob) => {
        if (controller.signal.aborted) return;
        const kind =
          document.mimeType === "text/plain"
            ? "text"
            : document.mimeType?.startsWith("image/")
              ? "image"
              : "pdf";
        if (kind === "text") {
          const text = await blob.text();
          if (!controller.signal.aborted) setPreview({ kind, text });
        } else {
          const typedBlob =
            kind === "pdf"
              ? new Blob([blob], { type: "application/pdf" })
              : blob;
          url = URL.createObjectURL(typedBlob);
          setPreview({ kind, url });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [document.id, document.mimeType, getFileBlob]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="document-preview-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto h-[min(85dvh,800px)] w-[calc(100%_-_1.5rem)] max-w-5xl overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-0 text-[var(--ink)] shadow-xl backdrop:bg-black/50"
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex shrink-0 items-center gap-2 border-b border-[var(--line)] p-3">
          <h2
            id="document-preview-title"
            className="min-w-0 flex-1 truncate text-[14px] font-semibold"
          >
            {document.name}
          </h2>
          <button
            type="button"
            onClick={() => onDownload(document)}
            aria-label="Tải tài liệu đang xem"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)]"
          >
            <Download size={18} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng xem trước"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)]"
          >
            <X size={20} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto bg-[var(--surface-3)]">
          {error ? (
            <p role="alert" className="p-6 text-[14px]">
              Chưa thể xem trước tài liệu. Bạn có thể tải xuống để mở.
            </p>
          ) : !preview ? (
            <p role="status" className="p-6 text-[14px] text-[var(--muted)]">
              Đang tải tài liệu…
            </p>
          ) : preview.kind === "pdf" ? (
            <iframe
              title={`Xem trước ${document.name}`}
              src={preview.url}
              className="h-full w-full border-0"
            />
          ) : preview.kind === "image" ? (
            <img
              src={preview.url}
              alt={document.name}
              className="mx-auto h-full max-w-full object-contain"
            />
          ) : (
            <pre className="whitespace-pre-wrap break-words p-4 text-[14px] leading-6">
              {preview.text}
            </pre>
          )}
        </div>
      </div>
    </dialog>
  );
};

export default DocumentPreviewDialog;
