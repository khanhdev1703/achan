import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ClipboardPaste, Plus, Save, Trash2 } from "lucide-react";
import lessonApi from "@/features/lessons/api.js";
import appToast from "@/lib/toast.js";
import { blankVocabularyWord, cleanVocabularyWords, MAX_VOCABULARY_WORDS, parseVocabularyTable } from "../lib/vocabulary.js";

const initialRows = (words) => words?.length ? words.map((word) => ({ ...word })) : [blankVocabularyWord()];

const LessonVocabularyEditor = ({ lesson, onLessonUpdated }) => {
    const [rows, setRows] = useState(() => initialRows(lesson.vocabulary));
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [table, setTable] = useState("");
    const words = cleanVocabularyWords(rows);
    const dirty = JSON.stringify(words) !== JSON.stringify(cleanVocabularyWords(lesson.vocabulary ?? []));

    useEffect(() => {
        if (!dirty) return undefined;
        const preventExit = (event) => { event.preventDefault(); event.returnValue = ""; };
        window.addEventListener("beforeunload", preventExit);
        return () => window.removeEventListener("beforeunload", preventExit);
    }, [dirty]);

    const addWord = () => {
        if (rows.length >= MAX_VOCABULARY_WORDS) return;
        const word = blankVocabularyWord();
        setRows((previous) => [...previous, word]);
        requestAnimationFrame(() => document.getElementById(`vocabulary-${word.id}-vietnamese`)?.focus());
    };

    const moveWord = (index, direction) => {
        setRows((previous) => {
            const next = [...previous];
            [next[index], next[index + direction]] = [next[index + direction], next[index]];
            return next;
        });
    };

    const importTable = () => {
        try {
            const incoming = parseVocabularyTable(table);
            const existing = rows.filter((word) => word.lao.trim() || word.vietnamese.trim() || word.phonetic.trim());
            if (existing.length + incoming.length > MAX_VOCABULARY_WORDS) {
                throw new Error(`Mỗi bài hỗ trợ tối đa ${MAX_VOCABULARY_WORDS} từ.`);
            }
            setRows([...existing, ...incoming]);
            setTable("");
            setError("");
            appToast.success(`Đã thêm ${incoming.length} từ. Bấm Lưu từ vựng để lưu vào bài.`);
        } catch (failure) {
            setError(failure.message);
        }
    };

    const save = async (event) => {
        event.preventDefault();
        if (saving || !dirty) return;
        setError("");
        const invalidIndex = rows.findIndex((word) =>
            (word.lao.trim() || word.vietnamese.trim() || word.phonetic.trim()) && (!word.lao.trim() || !word.vietnamese.trim())
        );
        if (invalidIndex !== -1) {
            const word = rows[invalidIndex];
            const field = word.vietnamese.trim() ? "lao" : "vietnamese";
            setError(`Từ số ${invalidIndex + 1}: vui lòng nhập đủ tiếng Lào và nghĩa tiếng Việt.`);
            document.getElementById(`vocabulary-${word.id}-${field}`)?.focus();
            return;
        }
        try {
            setSaving(true);
            const response = await lessonApi.updateVocabulary(lesson.id, words);
            setRows(initialRows(response.data.vocabulary));
            onLessonUpdated(response.data);
            appToast.success(response.message);
        } catch (failure) {
            setError(failure.response?.data?.message || "Không thể lưu từ vựng. Vui lòng thử lại.");
        } finally {
            setSaving(false);
        }
    };

    const saveButton = (
        <button type="submit" disabled={saving || !dirty} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--brand-solid)] px-4 text-[13px] font-semibold text-[var(--on-brand)] hover:bg-[var(--brand-solid-hover)] disabled:cursor-not-allowed disabled:opacity-50">
            <Save size={16} aria-hidden="true" />{saving ? "Đang lưu…" : "Lưu từ vựng"}
        </button>
    );

    return (
        <form onSubmit={save} noValidate className="min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
            <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--line)] p-4 sm:p-5">
                <div className="min-w-0 flex-1 basis-44">
                    <h2 className="text-[15px] font-bold text-[var(--ink)]">Từ vựng bài học <span className="text-[13px] font-medium text-[var(--muted)]">({words.length})</span></h2>
                    <p className="mt-1 text-[13px] leading-6 text-[var(--muted)]">Nhập tiếng Lào và nghĩa tiếng Việt. Phiên âm có thể để trống.</p>
                </div>
                {saveButton}
            </header>

            <fieldset disabled={saving} className="min-w-0 space-y-4 p-3 sm:p-5">
                <details className="rounded-xl bg-[var(--surface-2)] px-3">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-[13px] font-semibold text-[var(--ink)] [&::-webkit-details-marker]:hidden">
                        <ClipboardPaste size={17} aria-hidden="true" />Nhập nhanh từ bảng Word / Excel
                    </summary>
                    <div className="space-y-3 pb-3">
                        <label htmlFor="vocabulary-table" className="block text-[13px] leading-6 text-[var(--muted)]">Sao chép 3 cột theo thứ tự Tiếng Việt → Tiếng Lào → Phiên âm rồi dán vào đây. Các từ sẽ được thêm vào cuối danh sách.</label>
                        <textarea id="vocabulary-table" value={table} onChange={(event) => setTable(event.target.value)} rows={5} placeholder="Dán các hàng từ bảng của bạn…" className="w-full min-w-0 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 text-base leading-7 text-[var(--ink)] focus:outline-2 focus:outline-[var(--brand-solid)]" />
                        <button type="button" onClick={importTable} disabled={!table.trim()} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--surface)] px-4 text-[13px] font-semibold text-[var(--ink)] disabled:opacity-50"><Plus size={16} aria-hidden="true" />Thêm từ bảng đã dán</button>
                    </div>
                </details>

                {rows.map((word, index) => (
                    <section key={word.id} aria-label={`Từ ${index + 1}`} className="min-w-0 rounded-xl border border-[var(--line)] p-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                            <h3 className="text-[13px] font-semibold text-[var(--muted)]">Từ {String(index + 1).padStart(2, "0")}</h3>
                            <div className="flex shrink-0">
                                <button type="button" onClick={() => moveWord(index, -1)} disabled={index === 0} aria-label={`Đưa từ ${index + 1} lên`} className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-2)] disabled:opacity-30"><ArrowUp size={17} aria-hidden="true" /></button>
                                <button type="button" onClick={() => moveWord(index, 1)} disabled={index === rows.length - 1} aria-label={`Đưa từ ${index + 1} xuống`} className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-2)] disabled:opacity-30"><ArrowDown size={17} aria-hidden="true" /></button>
                                <button type="button" onClick={() => setRows((previous) => previous.filter((entry) => entry.id !== word.id))} aria-label={`Xóa từ ${index + 1}`} className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--danger)] hover:bg-[var(--danger-soft)]"><Trash2 size={17} aria-hidden="true" /></button>
                            </div>
                        </div>
                        <div className="grid min-w-0 gap-3 md:grid-cols-3">
                            {[
                                { field: "vietnamese", label: "Nghĩa tiếng Việt", placeholder: "Ví dụ: Quê quán", limit: 500 },
                                { field: "lao", label: "Tiếng Lào", placeholder: "Ví dụ: ບ້ານເກີດ", limit: 300 },
                                { field: "phonetic", label: "Phiên âm", placeholder: "Ví dụ: Bạn cợt", limit: 300 },
                            ].map(({ field, label, placeholder, limit }) => (
                                <label key={field} htmlFor={`vocabulary-${word.id}-${field}`} className="block min-w-0 text-[13px] font-medium text-[var(--ink-2)]">
                                    {label}{field !== "phonetic" && <span aria-hidden="true" className="ml-1 text-[var(--danger)]">*</span>}
                                    <input id={`vocabulary-${word.id}-${field}`} value={word[field]} onChange={(event) => setRows((previous) => previous.map((entry) => entry.id === word.id ? { ...entry, [field]: event.target.value } : entry))} maxLength={limit} placeholder={placeholder} lang={field === "lao" ? "lo" : "vi"} aria-required={field !== "phonetic"} className={`mt-1.5 min-h-11 w-full min-w-0 scroll-mt-32 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-base font-normal leading-7 text-[var(--ink)] placeholder:text-[var(--faint)] focus:outline-2 focus:outline-[var(--brand-solid)] ${field === "lao" ? "font-lao" : ""}`} />
                                </label>
                            ))}
                        </div>
                    </section>
                ))}

                <button type="button" onClick={addWord} disabled={rows.length >= MAX_VOCABULARY_WORDS} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[var(--line)] px-4 text-[13px] font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:opacity-50"><Plus size={17} aria-hidden="true" />Thêm từ vựng</button>
            </fieldset>
            {error && <p role="alert" className="px-4 pb-3 text-[13px] leading-6 text-[var(--danger)]">{error}</p>}
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] p-4">
                <p aria-live="polite" className="text-[12px] text-[var(--muted)]">{dirty ? "Có thay đổi chưa lưu" : "Không có thay đổi chưa lưu"}</p>
                {saveButton}
            </footer>
        </form>
    );
};

export default LessonVocabularyEditor;
