import { useEffect, useState } from "react";
import { ArrowLeft, Download, ExternalLink, FileText, Gift, Link2 } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import DocumentPreviewDialog from "@/features/documents/components/DocumentPreviewDialog.jsx";
import { formatFileSize } from "@/features/documents/lib/document.js";
import appToast from "@/lib/toast.js";
import courseGiftApi from "../api.js";

const actionClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold";
const primaryClass = `${actionClass} bg-[var(--brand-solid)] text-[var(--on-brand)]`;
const secondaryClass = `${actionClass} border border-[var(--line)] text-[var(--brand-text)] disabled:opacity-60`;

export default function StudentCourseGiftsPage() {
    const { courseId } = useParams();
    const [result, setResult] = useState(null);
    const [error, setError] = useState("");
    const [reload, setReload] = useState(0);
    const [downloadingId, setDownloadingId] = useState(null);
    const [preview, setPreview] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        courseGiftApi.received(courseId, controller.signal)
            .then((data) => { if (!controller.signal.aborted) setResult(data); })
            .catch((e) => {
                if (!controller.signal.aborted) setError(e?.response?.data?.message || "Chưa thể tải quà tặng.");
            });
        return () => controller.abort();
    }, [courseId, reload]);

    async function download(gift) {
        if (downloadingId) return;
        setDownloadingId(gift.id);
        try {
            await courseGiftApi.download(gift);
        } catch {
            appToast.error("Chưa thể tải tệp quà tặng. Vui lòng thử lại.");
        } finally {
            setDownloadingId(null);
        }
    }

    return (
        <>
            <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--surface)]">
                <div className="mx-auto flex min-h-14 max-w-3xl min-w-0 items-center gap-2 px-4">
                    <Link to="/student/courses" aria-label="Về Học tập" className="-ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-[var(--ink)]">
                        <ArrowLeft size={20} aria-hidden="true" />
                    </Link>
                    <h1 className="min-w-0 text-base font-bold text-[var(--ink)]">Quà tặng khóa học</h1>
                </div>
            </header>
            <section aria-label="Quà đã nhận" className="mx-auto max-w-3xl min-w-0 space-y-3 px-4 py-4">
                {error ? (
                    <div>
                        <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>
                        <button type="button" className={`${secondaryClass} mt-3`} onClick={() => { setError(""); setReload((value) => value + 1); }}>Thử lại</button>
                    </div>
                ) : !result ? (
                    <p role="status" className="text-sm text-[var(--muted)]">Đang tải quà tặng…</p>
                ) : (
                    <>
                        <h2 className="text-lg font-bold leading-6 text-[var(--ink)] [overflow-wrap:anywhere]">{result.courseTitle}</h2>
                        {result.gifts.length ? (
                            <ul className="space-y-3">
                                {result.gifts.map((gift) => {
                                    const Icon = gift.type === "FILE" ? FileText : gift.type === "LINK" ? Link2 : Gift;
                                    const isPdf = gift.type === "FILE" && gift.details.format === "PDF";
                                    return (
                                        <li key={gift.id} className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 sm:p-4">
                                            <div className="flex min-w-0 items-start gap-3">
                                                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand-text)]">
                                                    <Icon size={20} aria-hidden="true" />
                                                </span>
                                                <div className="min-w-0">
                                                    <h3 className="text-[15px] font-semibold leading-5 text-[var(--ink)] [overflow-wrap:anywhere]">{gift.name}</h3>
                                                    <p className="mt-1 text-sm leading-5 text-[var(--muted)]">
                                                        {gift.type === "FILE" ? `${gift.details.format || "Tệp"} · ${formatFileSize(gift.details.size)}` : gift.type === "LINK" ? "Liên kết" : "Quà tặng"}
                                                    </p>
                                                    {gift.description && <p className="mt-1 text-sm leading-5 text-[var(--muted)] [overflow-wrap:anywhere]">{gift.description}</p>}
                                                </div>
                                            </div>
                                            {gift.type === "FILE" ? (
                                                <div className="mt-3 flex flex-wrap gap-2">
                                                    {isPdf && <button type="button" onClick={() => setPreview(gift)} className={primaryClass} aria-label={`Xem PDF ${gift.name}`}>Xem PDF</button>}
                                                    <button type="button" disabled={Boolean(downloadingId)} className={isPdf ? secondaryClass : primaryClass} onClick={() => download(gift)} aria-label={`Tải xuống ${gift.name}`}>
                                                        <Download size={16} aria-hidden="true" />
                                                        {downloadingId === gift.id ? "Đang tải…" : "Tải xuống"}
                                                    </button>
                                                </div>
                                            ) : gift.type === "LINK" ? (
                                                <a className={`${primaryClass} mt-3`} href={gift.details.url} target="_blank" rel="noopener noreferrer" aria-label={`Mở liên kết ${gift.name} (tab mới)`}>
                                                    Mở liên kết <ExternalLink size={16} aria-hidden="true" />
                                                </a>
                                            ) : null}
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <p className="text-sm text-[var(--muted)]">Bạn chưa nhận được quà của khóa học này.</p>
                        )}
                    </>
                )}
            </section>
            {preview && (
                <DocumentPreviewDialog
                    document={{ id: preview.id, name: preview.name, mimeType: "application/pdf" }}
                    getFileBlob={courseGiftApi.file}
                    onClose={() => setPreview(null)}
                    onDownload={() => download(preview)}
                />
            )}
        </>
    );
}
