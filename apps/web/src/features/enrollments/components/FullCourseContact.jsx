import { MessageCircle, ArrowUpRight } from "lucide-react";

const ZALO_PHONE = "0367 239 717";
const ZALO_URL = "https://zaloapp.com/qr/p/p7o4fc18npq8";

export default function FullCourseContact() {
    return (
        <span className="flex items-center justify-between gap-3 text-left">
            <span className="min-w-0 text-left text-xs font-normal leading-5 text-[var(--ink)]">
                Liên hệ Zalo <b>Achan Phương</b> để học toàn bộ
            </span>
            <a
                href={ZALO_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Liên hệ cô Achan Phương qua Zalo: ${ZALO_PHONE}`}
                className="inline-flex shrink-0 whitespace-nowrap min-h-11 items-center justify-center gap-1.5 rounded-full bg-[var(--brand-solid)] px-3 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[var(--brand-solid-hover)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2"
            >
                <MessageCircle size={17} aria-hidden="true" />
                {ZALO_PHONE}
                <ArrowUpRight size={15} aria-hidden="true" />
            </a>
        </span>
    );
}
