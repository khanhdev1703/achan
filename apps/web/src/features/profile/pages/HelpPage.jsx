import {
    ArrowUpRight,
    ChevronDown,
    ChevronLeft,
    CircleHelp,
    MessageCircle,
} from "lucide-react";
import { useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Logo from "/badge-amber.webp";
import { faqGroups } from "@/features/profile/faqs.js";

// Điền số điện thoại Zalo tại đây để bật liên kết hỗ trợ.
const ZALO_PHONE = "0377407632";
const ZALO_URL = ZALO_PHONE ? `https://zalo.me/${ZALO_PHONE}` : null;
const ContactTag = ZALO_URL ? "a" : "div";
const normalizeSearch = (value) => value
    .toLocaleLowerCase("vi")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

const HelpPage = () => {
    const navigate = useNavigate();
    const [query, setQuery] = useState("");
    const [openId, setOpenId] = useState(null);
    const searchRef = useRef(null);
    const pageId = useId();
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
            <header className="page-band sticky top-0 z-30 h-14">
                <div className="mx-auto flex h-full w-full max-w-[720px] items-center gap-2 px-4 sm:px-6">
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-solid)]"
                        aria-label="Quay lại"
                    >
                        <ChevronLeft size={18} strokeWidth={1.8} aria-hidden="true" />
                    </button>
                    <h1 className="text-[15px] font-semibold">Trợ giúp</h1>
                    <CircleHelp size={20} strokeWidth={1.7} aria-hidden="true" />
                </div>
            </header>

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
                                                <div id={answerId} aria-labelledby={questionId} hidden={!isOpen}>
                                                    <p className="break-words px-4 pb-4 text-sm leading-6 text-[var(--muted)]">
                                                        {item.answer}
                                                    </p>
                                                </div>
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

                <section className="mt-8" aria-labelledby={`${pageId}-contact-title`}>
                    <h2 id={`${pageId}-contact-title`} className="text-sm font-semibold leading-6">Cần hỗ trợ thêm?</h2>
                    <p className="mb-3 mt-1 text-sm leading-6 text-[var(--muted)]">
                        Gửi tên hoặc mã học sinh, khóa học, bài học và mô tả vấn đề. Không gửi mật khẩu.
                    </p>
                    <ContactTag
                        href={ZALO_URL || undefined}
                        target={ZALO_URL ? "_blank" : undefined}
                        rel={ZALO_URL ? "noopener noreferrer" : undefined}
                        aria-label={ZALO_URL ? "Liên hệ Achan Phương qua Zalo (mở trong thẻ mới)" : undefined}
                        className={`flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 ${ZALO_URL ? "transition-colors hover:border-[var(--brand-soft)] hover:bg-[var(--surface-3)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-solid)]" : ""}`}
                    >
                        <img src={Logo} alt="" width={44} height={44} decoding="async" className="h-11 w-11 shrink-0 rounded-full bg-[var(--brand-soft)] object-cover" />
                        <div className="min-w-0 flex-1">
                            <p className="break-words text-sm font-semibold">Achan Phương</p>
                            <p className="mt-0.5 text-sm leading-5 text-[var(--muted)]">Giáo viên · Zalo</p>
                            {!ZALO_URL && (
                                <p className="mt-1 text-sm leading-5 text-[var(--muted)]">Đang cập nhật số liên hệ</p>
                            )}
                        </div>
                        <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand-text)]">
                            {ZALO_URL ? <ArrowUpRight size={18} strokeWidth={2} /> : <MessageCircle size={18} strokeWidth={2} />}
                        </span>
                    </ContactTag>
                </section>
            </div>
        </div>
    );
};

export default HelpPage;
