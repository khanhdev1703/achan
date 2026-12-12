import { useEffect, useState } from "react";
import { FileText, Gift, Link2 } from "lucide-react";
import courseGiftApi from "../api.js";

export default function CourseGiftPreview({ courseId }) {
    const [gifts, setGifts] = useState([]);
    useEffect(() => {
        const controller = new AbortController();
        courseGiftApi.preview(courseId, controller.signal)
            .then((items) => { if (!controller.signal.aborted && Array.isArray(items)) setGifts(items); })
            .catch(() => {});
        return () => controller.abort();
    }, [courseId]);

    if (!gifts.length) return null;
    return (
        <section aria-labelledby="course-gift-preview" className="mt-4 min-w-0 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
            <h2 id="course-gift-preview" className="flex items-center gap-2 text-[15px] font-bold text-[var(--ink)]">
                <Gift size={18} className="shrink-0 text-[var(--brand-text)]" aria-hidden="true" />
                Quà tặng khi tham gia
            </h2>
            <p className="mt-1 text-sm leading-5 text-[var(--muted)]">Quà được mở khi bạn được thêm vào khóa học.</p>
            <ul className="mt-3 divide-y divide-[var(--line)]">
                {gifts.map((gift) => {
                    const Icon = gift.type === "LINK" ? Link2 : gift.type === "FILE" ? FileText : Gift;
                    return (
                        <li key={gift.id} className="flex items-start gap-2 py-2 text-sm">
                            <Icon size={16} className="mt-0.5 shrink-0 text-[var(--brand-text)]" aria-hidden="true" />
                            <div className="min-w-0">
                                <p className="font-semibold text-[var(--ink)] [overflow-wrap:anywhere]">{gift.name}</p>
                                {gift.description && <p className="mt-0.5 text-[var(--muted)] [overflow-wrap:anywhere]">{gift.description}</p>}
                            </div>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
