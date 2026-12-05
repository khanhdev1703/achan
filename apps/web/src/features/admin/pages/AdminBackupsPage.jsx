import { useCallback, useEffect, useRef, useState } from "react";
import { Archive, CheckCircle2, Database, Download, Files, LoaderCircle, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { Badge, Button, Modal, Page } from "../components/WorkspaceUI.jsx";
import adminApi from "../api.js";
import { date, errorMessage } from "../workspace.js";
import toast from "@/lib/toast.js";
import BackupImportPanel from "../components/BackupImportPanel.jsx";

const busyStates = new Set(["waiting", "creating", "packing"]);
const labels = { waiting: "Đang chờ", creating: "Đang sao lưu", packing: "Đang đóng gói", ready: "Hoàn tất", failed: "Chưa hoàn tất" };
const fileSize = (bytes) => {
    if (!Number.isFinite(bytes)) return "—";
    if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
    return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
};

export default function AdminBackupsPage() {
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [starting, setStarting] = useState(false);
    const [downloading, setDownloading] = useState(null);
    const [removing, setRemoving] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [importBusy, setImportBusy] = useState(false);
    const mounted = useRef(false);
    const shouldPoll = !!data?.activeId || !!data?.backups.some((job) => busyStates.has(job.status));
    const reload = useCallback(async (signal) => {
        try {
            const result = await adminApi.backups({ signal });
            if (mounted.current && !signal?.aborted) { setData(result); setError(""); }
        } catch (failure) {
            if (mounted.current && !signal?.aborted) setError(errorMessage(failure));
        }
    }, []);
    useEffect(() => {
        mounted.current = true;
        const controller = new AbortController();
        queueMicrotask(() => { if (!controller.signal.aborted) reload(controller.signal); });
        return () => { mounted.current = false; controller.abort(); };
    }, [reload]);
    useEffect(() => {
        if (!shouldPoll) return;
        const controller = new AbortController();
        let timer;
        const poll = async () => {
            await reload(controller.signal);
            if (!controller.signal.aborted) timer = setTimeout(poll, 10_000);
        };
        timer = setTimeout(poll, 10_000);
        return () => { controller.abort(); clearTimeout(timer); };
    }, [reload, shouldPoll]);
    const create = async () => {
        setStarting(true);
        try {
            const job = await adminApi.createBackup();
            if (mounted.current) setData((current) => current && ({ ...current, activeId: job.id, canCreate: false, backups: [job, ...current.backups.filter((entry) => entry.id !== job.id)] }));
            toast.success("Đã bắt đầu sao lưu. Bạn có thể quay lại trang này khi hoàn tất.");
            await reload();
        } catch (failure) { toast.error(errorMessage(failure)); await reload(); }
        finally { if (mounted.current) setStarting(false); }
    };
    const download = async (id) => {
        setDownloading(id);
        try { await adminApi.downloadBackup(id); }
        catch (failure) { toast.error(errorMessage(failure)); }
        finally { if (mounted.current) setDownloading(null); }
    };
    const remove = async () => {
        setDeleting(true);
        try {
            await adminApi.deleteBackup(removing.id);
            toast.success("Đã xóa bản sao lưu trên máy chủ.");
            setRemoving(null);
            await reload();
        } catch (failure) { toast.error(errorMessage(failure)); }
        finally { if (mounted.current) setDeleting(false); }
    };
    const active = data?.backups.find((job) => busyStates.has(job.status));
    return (
        <Page title="Sao lưu dữ liệu" description="Lưu một bản đầy đủ để dự phòng hoặc chuyển Achan sang máy chủ mới.">
            <div className="aw-stack">
                <section className="aw-panel aw-backup-intro" aria-labelledby="backup-create-title">
                    <div className="aw-backup-title">
                        <span className="aw-avatar"><Archive size={23} /></span>
                        <div><h2 id="backup-create-title">Toàn bộ dữ liệu, trong một file</h2><p>Tài khoản, khóa học và học liệu được giữ cùng nhau.</p></div>
                    </div>
                    <div className="aw-backup-coverage">
                        <div><Database size={19} /><span><strong>Dữ liệu học tập</strong><small>Tài khoản, ghi danh, tiến độ, quiz và chứng nhận</small></span></div>
                        <div><Files size={19} /><span><strong>Toàn bộ học liệu</strong><small>Video, âm thanh, ảnh và tài liệu đã tải lên</small></span></div>
                        <div><ShieldCheck size={19} /><span><strong>Kiểm tra tính toàn vẹn</strong><small>Đối chiếu file bằng mã SHA-256</small></span></div>
                    </div>
                    <p className="aw-note aw-backup-notice">Hệ thống tạm ngừng thao tác cập nhật trong lúc sao lưu database và học liệu, rồi tự mở lại. Nên thực hiện khi ít người đang học hoặc tải file.</p>
                    {data?.unavailableReason && <div className="aw-error" role="alert"><p>{data.unavailableReason}</p><a className="aw-text-link" href="https://www.mongodb.com/docs/database-tools/installation/" target="_blank" rel="noreferrer">Hướng dẫn cài Database Tools</a></div>}
                    {data && data.backups.length >= data.limit && <p className="aw-muted">Đã lưu tối đa {data.limit} bản. Tải về và xóa một bản cũ để tạo thêm.</p>}
                    <Button variant="primary" className="aw-backup-create" disabled={!data?.canCreate || starting || deleting || importBusy} onClick={create}>
                        {starting || active ? <LoaderCircle size={18} className="animate-spin" /> : <Archive size={18} />}
                        {starting ? "Đang bắt đầu…" : active ? "Đang tạo bản sao lưu…" : "Tạo bản sao lưu"}
                    </Button>
                </section>

                <BackupImportPanel onBusyChange={setImportBusy} />

                {active && <section className="aw-note aw-backup-progress" role="status" aria-live="polite"><LoaderCircle size={20} className="animate-spin shrink-0" /><div><strong>{active.stage}</strong><p>Bạn có thể rời trang. Tiến trình sẽ tiếp tục trên máy chủ.</p></div></section>}
                {error && <div className="aw-error" role="alert">{error} {data && (shouldPoll ? "Thông tin bên dưới là lần cập nhật gần nhất; hệ thống sẽ tự thử lại." : "Bấm Làm mới để cập nhật lại.")}</div>}
                {!data && !error && <div className="aw-skeleton" role="status" aria-label="Đang tải bản sao lưu"><div /><div /></div>}
                <section aria-labelledby="backup-list-title">
                    <div className="aw-section-title"><h2 id="backup-list-title">Bản sao lưu đã tạo</h2><Button disabled={refreshing} onClick={async () => { setRefreshing(true); await reload(); if (mounted.current) setRefreshing(false); }}><RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />Làm mới</Button></div>
                    {data?.backups.length === 0 && <div className="aw-empty"><Archive size={30} /><h3>Chưa có bản sao lưu</h3><p>Bấm Tạo bản sao lưu để lưu dữ liệu hiện tại.</p></div>}
                    <div className="aw-stack">
                        {data?.backups.map((job) => <article className="aw-panel aw-backup-card" key={job.id}>
                            <div className="aw-backup-card-head"><div><p className="aw-muted">Tạo lúc {date(job.createdAt, true)}</p><h3>{job.filename}</h3></div><Badge tone={job.status === "ready" ? "good" : job.status === "failed" ? "danger" : "brand"}>{labels[job.status] || job.status}</Badge></div>
                            {job.status === "ready" ? <><dl className="aw-backup-details"><div><dt>Dung lượng</dt><dd>{fileSize(job.bytes)}</dd></div><div><dt>Tệp đã lưu</dt><dd>{job.fileCount?.toLocaleString("vi-VN")}</dd></div><div><dt>Bản ghi</dt><dd>{job.recordCount?.toLocaleString("vi-VN")}</dd></div></dl><p className="aw-backup-verified"><CheckCircle2 size={15} />Đã kiểm tra dữ liệu trước khi đóng gói</p></> : <p className={job.error ? "aw-error" : "aw-muted"}>{job.error || job.stage}</p>}
                            <div className="aw-backup-card-actions">{job.status === "ready" && <Button variant="primary" disabled={downloading === job.id} onClick={() => download(job.id)}><Download size={17} />{downloading === job.id ? "Đang mở lượt tải…" : "Tải về"}</Button>}<Button variant="danger" disabled={!!active || busyStates.has(job.status) || starting} onClick={() => setRemoving(job)}><Trash2 size={17} />Xóa bản sao lưu</Button></div>
                        </article>)}
                    </div>
                </section>
                <section className="aw-panel aw-backup-help"><h2>Chuyển sang VPS mới</h2><ol><li>Tạo bản sao lưu trên máy cũ rồi tải file <strong>.tar</strong> về.</li><li>Trên Admin của VPS mới, chọn file tại <strong>Khôi phục từ file sao lưu</strong>, kiểm tra thông tin rồi xác nhận.</li><li>Kiểm tra đăng nhập và học liệu trước khi chuyển tên miền.</li></ol><p>File này chứa database và học liệu. Cấu hình máy chủ, tên miền và file .env cần được thiết lập riêng trên VPS.</p><p className="aw-muted">Bản sao lưu chứa dữ liệu riêng tư. Chỉ giữ và chuyển file cho người quản trị máy chủ.</p></section>
            </div>
            {removing && <Modal title="Xóa bản sao lưu?" busy={deleting} onClose={() => setRemoving(null)}><div className="aw-backup-delete"><p>Chỉ xóa file sao lưu được tạo lúc {date(removing.createdAt, true)} trên máy chủ. Dữ liệu đang sử dụng vẫn được giữ nguyên.</p><div className="aw-backup-card-actions"><Button disabled={deleting} onClick={() => setRemoving(null)}>Giữ lại</Button><Button variant="danger" disabled={deleting} onClick={remove}>{deleting ? "Đang xóa…" : "Xóa bản sao lưu"}</Button></div></div></Modal>}
        </Page>
    );
}
