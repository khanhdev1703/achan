import { useRef, useState } from "react";
import { Headphones, Loader2, Trash2, Upload } from "lucide-react";
import lessonApi from "../api.js";
import LessonAudioPlayer from "@/features/learning/components/LessonAudioPlayer.jsx";

const LessonAudioEditor = ({ lesson, onLessonUpdated }) => {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const upload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy) return;
    setError(""); setMessage("");
    if (!/\.mp3$/i.test(file.name)) { setError("Vui lòng chọn file MP3."); return; }
    if (file.size > 50 * 1024 * 1024) { setError("File MP3 tối đa 50 MB."); return; }
    setBusy(true); setProgress(0);
    try {
      const response = await lessonApi.uploadAudio(lesson.id, file, setProgress);
      onLessonUpdated(response.data);
      setMessage("Đã lưu file luyện nghe.");
    } catch (error) { setError(error?.response?.data?.message || "Không thể tải file nghe lên. Vui lòng thử lại."); }
    finally { setBusy(false); }
  };

  const remove = async () => {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await lessonApi.deleteAudio(lesson.id);
      onLessonUpdated(response.data);
      setMessage("Đã xóa file luyện nghe.");
    } catch (error) { setError(error?.response?.data?.message || "Không thể xóa file nghe."); }
    finally { setBusy(false); }
  };

  return (
    <section className="min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-6">
      <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--ink)]"><Headphones size={20} />Luyện nghe</h2>
      <p className="mt-2 text-sm leading-6 text-[var(--muted)]">Mỗi bài có 1 file MP3, tối đa 50 MB. Tải file mới sẽ thay thế file hiện tại.</p>
      <input ref={inputRef} type="file" accept=".mp3,audio/mpeg" onChange={upload} disabled={busy} className="hidden" aria-label="Chọn file MP3" />
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => inputRef.current.click()}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--brand-solid)] px-4 text-sm font-semibold text-[var(--on-brand)] disabled:opacity-50">
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}{lesson.audio ? "Thay file MP3" : "Tải file MP3"}
        </button>
        {lesson.audio && <button type="button" disabled={busy} onClick={remove}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[var(--line)] px-4 text-sm text-[var(--danger)] disabled:opacity-50"><Trash2 size={17} />Xóa file</button>}
      </div>
      {busy && <p role="status" className="mt-3 text-sm text-[var(--muted)]">{progress > 0 ? (progress < 100 ? `Đang tải lên ${progress}%…` : "Đang lưu file nghe…") : "Đang xử lý…"}</p>}
      {error && <p role="alert" className="mt-3 text-sm leading-6 text-[var(--danger)]">{error}</p>}
      {message && <p role="status" className="mt-3 text-sm text-[var(--success)]">{message}</p>}
      {lesson.audio && <div className="mt-6 border-t border-[var(--line)] pt-6"><LessonAudioPlayer key={lesson.audio} lesson={lesson} /></div>}
    </section>
  );
};

export default LessonAudioEditor;
