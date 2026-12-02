import { ChevronDown } from "lucide-react";
import { useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { faqGroups } from "@/features/profile/faqs.js";
import ContactCard from "@/features/profile/components/ContactCard.jsx";

const normalizeSearch = (value) => value
    .toLocaleLowerCase("vi")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

const HelpPage = () => {
    const [query, setQuery] = useState("");
    const [openId, setOpenId] = useState(null);
    const searchRef = useRef(null);
    const pageId = useId();
    const reduceMotion = useReducedMotion();
    const searchTerms = normalizeSearch(query).trim().split(/\s+/).filter(Boolean);
    const visibleGroups = faqGroups.map((group) => ({
        ...group,
        items: group.items.filter((item) => {
            const text = normalizeSearch(`${group.title} ${item.question} ${item.answer}`);
            return searchTerms.every((term) => text.includes(term));
        }),
    })).filter((group) => group.items.length > 0);
    const resultCount = visibleGroups.reduce((count, group) => count + group.items.length, 0);

    const clearSearch = () => {
        setQuery("");
        setOpenId(null);
        searchRef.current?.focus();
    };

    return (
        <div className="min-h-full bg-[var(--surface-3)] text-[var(--ink)]">

            <div className="mx-auto w-full max-w-[720px] px-4 pb-10 pt-4 sm:px-6">
                <section aria-labelledby={`${pageId}-faq-title`}>

                    <div className="space-y-6">
                        {visibleGroups.map((group) => (
                            <section key={group.id} aria-labelledby={`${pageId}-${group.id}`}>
                                <h3 id={`${pageId}-${group.id}`} className="mb-2.5 text-sm font-semibold leading-6">
                                    {group.title}
                                </h3>
                                <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
                                    {group.items.map((item) => {
                                        const isOpen = openId === item.id;
                                        const questionId = `${pageId}-${item.id}-question`;
                                        const answerId = `${pageId}-${item.id}-answer`;
                                        return (
                                            <div key={item.id} className="border-b border-[var(--line)] last:border-b-0">
                                                <h4>
                                                    <button
                                                        id={questionId}
                                                        type="button"
                                                        onClick={() => setOpenId(isOpen ? null : item.id)}
                                                        aria-expanded={isOpen}
                                                        aria-controls={answerId}
                                                        className="flex min-h-12 w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-[var(--surface-3)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--brand-solid)]"
                                                    >
                                                        <span className="min-w-0 flex-1 break-words text-sm font-medium leading-6">
                                                            {item.question}
                                                        </span>
                                                        <ChevronDown
                                                            size={18}
                                                            strokeWidth={1.8}
                                                            aria-hidden="true"
                                                            className={`shrink-0 text-[var(--muted)] transition-transform motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`}
                                                        />
                                                    </button>
                                                </h4>
                                                <AnimatePresence initial={false}>
                                                    {isOpen && (
                                                        <motion.div
                                                            id={answerId}
                                                            aria-labelledby={questionId}
                                                            initial={{ height: 0, opacity: 0 }}
                                                            animate={{ height: "auto", opacity: 1 }}
                                                            exit={{ height: 0, opacity: 0 }}
                                                            transition={{
                                                                duration: reduceMotion ? 0 : 0.22,
                                                                ease: "easeOut",
                                                            }}
                                                            className="overflow-hidden"
                                                        >
                                                            <p className="break-words px-4 pb-4 text-sm leading-6 text-[var(--muted)] text-justify">
                                                                {item.answer}
                                                            </p>
                                                        </motion.div>
                                                    )}
                                                </AnimatePresence>
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>
                        ))}
                        {resultCount === 0 && (
                            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 text-center">
                                <p className="text-sm font-semibold">Không tìm thấy câu hỏi phù hợp</p>
                                <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                                    Thử từ khóa ngắn hơn như “mật khẩu”, “gia hạn” hoặc liên hệ bên dưới.
                                </p>
                                <button
                                    type="button"
                                    onClick={clearSearch}
                                    className="mt-3 inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--brand-soft)] px-4 text-sm font-semibold text-[var(--brand-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-solid)]"
                                >
                                    Xem tất cả câu hỏi
                                </button>
                            </div>
                        )}
                    </div>
                </section>

                <ContactCard />
            </div>
        </div>
    );
};

export default HelpPage;
