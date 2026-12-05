import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, FileArchive, LoaderCircle, ShieldCheck, Upload, X } from "lucide-react";
import { Button, Modal } from "./WorkspaceUI.jsx";
import adminApi from "../api.js";
import { date, errorMessage } from "../workspace.js";

const activeStates = new Set(["checking", "ready", "restoring", "recovery_required"]);
const processing = new Set(["checking", "restoring", "recovery_required"]);
const size = (bytes) => bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${(bytes / 1024 ** 2).toFixed(1)} MB`;
const message = (error) => error?.response ? errorMessage(error) : error?.message || "Không thể kết nối. Vui lòng thử lại.";

export default function BackupImportPanel({ onBusyChange }) {
    const [data, setData] = useState(null);
    const [file, setFile] = useState(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState(0);
    const [confirming, setConfirming] = useState(false);
    const [accepted, setAccepted] = useState(false);
    const mounted = useRef(false);
    const upload = useRef(null);
    const input = useRef(null);
    const read = useCallback(async (signal) => {
        try {
            const value = await adminApi.importStatus({ signal });
            if (mounted.current && !signal?.aborted) {
                setData(value);
                if (value.job?.state === "completed") setError("");
            }
        } catch (failure) {
            if (mounted.current && !signal?.aborted && failure?.response?.status !== 503) setError(message(failure));
        }
    }, []);
    useEffect(() => {
        mounted.current = true;
        const abort = new AbortController();
        queueMicrotask(() => { if (!abort.signal.aborted) read(abort.signal); });
        return () => { mounted.current = false; abort.abort(); upload.current?.abort(); };
    }, [read]);
    const job = data?.job;
    const shouldPoll = !!data?.busy || processing.has(job?.state);
    useEffect(() => {
        if (!shouldPoll) return;
        const abort = new AbortController();
        let timer;
        const poll = async () => {
            await read(abort.signal);
            if (!abort.signal.aborted) timer = setTimeout(poll, 5000);
        };
        timer = setTimeout(poll, 5000);
        return () => { abort.abort(); clearTimeout(timer); };
    }, [read, shouldPoll]);
    useEffect(() => { onBusyChange?.(!!data?.busy || activeStates.has(job?.state)); }, [data?.busy, job?.state, onBusyChange]);
    const start = async () => {
        setError(""); setBusy(true); setProgress(0);
        upload.current = new AbortController();
        try {
            await adminApi.uploadImport({ file, session: job?.state === "uploading" ? job : null, maxBytes: data.maxBytes,
                signal: upload.current.signal, onProgress: (value) => { if (mounted.current) setProgress(value); } });
        } catch (failure) { if (mounted.current) setError(message(failure)); }
        finally { if (mounted.current) { setBusy(false); await read(); } }
    };
    const cancel = async () => {
        setBusy(true); setError("");
        try { await adminApi.cancelImport(job.id); setFile(null); if (input.current) input.current.value = ""; await read(); }
        catch (failure) { setError(message(failure)); }
        finally { if (mounted.current) setBusy(false); }
    };
    const confirm = async () => {
        setBusy(true); setError("");
        // A lost confirmation response must still start status polling: the
        // server may already be restoring and temporarily returning 503.
        setData((previous) => ({ ...previous, job: { ...job, state: "restoring", stage: "Đang bắt đầu khôi phục" } }));
        try {
            const result = await adminApi.confirmImport(job.id, job.previewToken);
            setData((previous) => ({ ...previous, job: result }));
            setConfirming(false); setAccepted(false); await read();
        } catch (failure) {
            if (failure.response && failure.response.status < 500) setData((previous) => ({ ...previous, job }));
            setError(message(failure)); setConfirming(false); await read();
        }
        finally { if (mounted.current) setBusy(false); }
    };
    const canSelect = data && !data.busy && !data.unavailableReason && (!job || job.state === "uploading");
    return <section className="aw-panel aw-import" aria-labelledby="import-title">
        <div className="aw-backup-title"><span className="aw-avatar"><Upload size={23} /></span><div><h2 id="import-title">Khôi phục từ file sao lưu</h2><p>Đưa dữ liệu từ máy cũ vào máy chủ này bằng file .tar hoặc .tar.gz.</p></div></div>
        <div className="aw-note aw-import-rule"><ShieldCheck size={18} /><p>Thay toàn bộ dữ liệu và học liệu hiện tại. <strong>Giữ nguyên tất cả tài khoản Admin trên máy này</strong>; không nhập Admin và phiên đăng nhập cũ từ file.</p></div>
        {data?.busy && <p className="aw-muted">Admin khác đang import dữ liệu. Vui lòng đợi hoàn tất.</p>}
        {data?.unavailableReason && <p className="aw-error">{data.unavailableReason}</p>}
        {error && <div className="aw-error" role="alert"><p>{error}</p><Button disabled={busy} onClick={() => { setError(""); read(); }}>Thử lại</Button></div>}
        {canSelect && <>
            <label className="aw-import-file"><FileArchive size={24} /><span><strong>{file?.name || "Chọn file sao lưu"}</strong><small>.tar, .tar.gz, .tgz hoặc .taz · Tối đa {size(data.maxBytes)}</small></span><input ref={input} aria-label="Chọn file sao lưu để import" type="file" accept=".tar,.gz,.tgz,.taz" disabled={busy} onChange={(event) => { setFile(event.target.files?.[0] || null); setError(""); }} /></label>
            {job?.state === "uploading" && <p className="aw-muted">Có phiên tải dở: <strong className="aw-import-name">{job.name}</strong>. Chọn lại đúng file để tiếp tục phần còn thiếu.</p>}
            <div className="aw-backup-card-actions"><Button variant="primary" disabled={!file || busy} onClick={start}>{busy ? <LoaderCircle size={17} className="animate-spin" /> : <Upload size={17} />}{busy ? `Đang tải ${progress}%` : "Tải lên và kiểm tra"}</Button>{busy && <Button onClick={() => upload.current?.abort()}>Dừng tải</Button>}</div>
            {busy && <progress className="aw-import-progress" aria-label="Tiến trình tải bản sao lưu" value={progress} max="100" />}
        </>}
        {job && <div className="aw-import-job" aria-live="polite">
            <p className="aw-import-name"><FileArchive size={16} />{job.name}</p>
            {processing.has(job.state) && <p role="status" className="aw-import-stage"><LoaderCircle size={18} className="animate-spin" />{job.stage}</p>}
            {job.state === "ready" && <>
                <p className="aw-backup-verified"><CheckCircle2 size={16} />File đã qua kiểm tra SHA-256 và dữ liệu tham chiếu</p>
                <p className="aw-muted">Bản sao lưu tạo lúc {date(job.summary.createdAt, true)}</p>
                <dl className="aw-import-summary">{[["Học sinh", job.summary.students], ["Giáo viên", job.summary.teachers], ["Khóa học", job.summary.courses], ["Bài học", job.summary.lessons], ["Tệp học liệu", job.summary.mediaFiles], ["Admin giữ lại", job.summary.adminsKept]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value?.toLocaleString("vi-VN")}</dd></div>)}</dl>
                <Button variant="danger" disabled={busy} onClick={() => { setAccepted(false); setConfirming(true); }}>Khôi phục và thay dữ liệu hiện tại</Button>
            </>}
            {job.state === "completed" && <p className="aw-note" role="status"><strong>Khôi phục thành công.</strong> Tài khoản Admin của máy này được giữ nguyên. Hãy kiểm tra khóa học và mở thử video/tài liệu trước khi chuyển tên miền.</p>}
            {job.error && <p className="aw-error" role="alert">{job.error}</p>}
            {!processing.has(job.state) && <Button disabled={busy} onClick={cancel}><X size={16} />{["completed", "failed"].includes(job.state) ? "Đóng phiên và chọn file khác" : "Hủy import"}</Button>}
        </div>}
        {confirming && <Modal title="Thay dữ liệu bằng bản sao lưu?" busy={busy} onClose={() => setConfirming(false)}><div className="aw-backup-delete"><p>Toàn bộ học sinh, giáo viên, khóa học, tiến độ, kết quả và học liệu hiện tại sẽ được thay bằng dữ liệu trong <strong className="aw-import-name">{job.name}</strong>.</p><p className="mt-3">Các tài khoản Admin trên máy này giữ nguyên thông tin, mật khẩu và quyền.</p><label className="aw-import-confirm"><input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} /><span>Tôi đã kiểm tra bản sao lưu và đồng ý thay dữ liệu hiện tại.</span></label><div className="aw-backup-card-actions"><Button disabled={busy} onClick={() => setConfirming(false)}>Quay lại</Button><Button variant="danger" disabled={!accepted || busy} onClick={confirm}>{busy ? "Đang bắt đầu…" : "Xác nhận khôi phục"}</Button></div></div></Modal>}
    </section>;
}
