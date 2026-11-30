import { Download, LoaderCircle } from "lucide-react";
import getDocumentIcon from "@/features/documents/lib/getIcon.js";

const DocumentCard = ({ document, onDownload, downloading = false }) => {
  if (!document) return null;

  const fileName = document.name || "Tài liệu";
  const { Icon: DocumentIcon, className: iconClass } = getDocumentIcon(
    fileName,
    document.mimeType,
  );

  return (
    <button
      type="button"
      onClick={() => onDownload?.(document)}
      disabled={downloading || !onDownload}
      aria-label={`Tải xuống ${fileName}`}
      title={fileName}
      className="flex min-h-12 w-full items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-[var(--surface-2)] focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-[var(--brand-solid)] disabled:cursor-wait disabled:opacity-50 sm:px-4"
    >
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconClass}`}
      >
        <DocumentIcon size={17} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--ink)]">
        {fileName}
      </span>
      {downloading ? (
        <LoaderCircle
          size={16}
          className="shrink-0 animate-spin text-[var(--muted)]"
          aria-hidden="true"
        />
      ) : (
        <Download
          size={16}
          strokeWidth={1.8}
          className="shrink-0 text-[var(--muted)]"
          aria-hidden="true"
        />
      )}
    </button>
  );
};

export default DocumentCard;
