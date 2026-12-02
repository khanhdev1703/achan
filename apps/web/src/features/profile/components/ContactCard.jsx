import { ArrowUpRight } from "lucide-react";
import { useId } from "react";
import Logo from "/badge-amber.webp";

const ZALO_PHONE = "0367 239 717";
const ZALO_URL = "https://zaloapp.com/qr/p/p7o4fc18npq8";

const ContactCard = () => {
    const pageId = useId();

    return (
        <section className="mt-8" aria-labelledby={`${pageId}-title`}>
            <h2 id={`${pageId}-title`} className="text-sm font-semibold leading-6">
                Cần hỗ trợ thêm?
            </h2>
            <p className="mb-3 mt-1 text-sm leading-6 text-[var(--muted)]">
                {/* Gửi tên hoặc mã học sinh, khóa học, bài học và mô tả vấn đề. Không gửi mật khẩu. */}
            </p>

            <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
                <a
                    href={ZALO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Nhắn Zalo cho Achan Phương qua số ${ZALO_PHONE} (mở trong thẻ mới)`}
                    className="flex min-h-16 items-center gap-3 p-4 transition-colors hover:bg-[var(--surface-3)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--brand-solid)]"
                >
                    <img src={Logo} alt="" width={44} height={44} decoding="async" className="h-11 w-11 shrink-0 rounded-full bg-[var(--brand-soft)] object-cover" />
                    <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-semibold">Achan Phương</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm leading-5 text-[var(--muted)]">
                            <span>Zalo</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold tabular-nums text-[var(--ink)]">{ZALO_PHONE}</span>
                        </p>
                    </div>
                    <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand-text)]">
                        <ArrowUpRight size={18} strokeWidth={2} />
                    </span>
                </a>

                <div className="border-t border-[var(--line)] p-4">
                    <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:items-start sm:text-left">
                        <a
                            href={ZALO_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Mở mã QR Zalo của Achan Phương (mở trong thẻ mới)"
                            className="shrink-0 rounded-xl border border-[var(--line)] bg-white p-2 transition-colors hover:border-[var(--brand-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-solid)]"
                        >
                            <img
                                src="/images/zalo-qr.webp"
                                alt=""
                                width={480}
                                height={480}
                                loading="lazy"
                                decoding="async"
                                className="h-40 w-40 rounded-lg object-contain"
                            />
                        </a>

                        <div className="min-w-0 sm:pt-1">
                            <p className="text-sm font-semibold">Quét mã QR để mở Zalo</p>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default ContactCard;
