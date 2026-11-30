import { ArrowRight } from "lucide-react";

import welcomeDesktopImage from "@/assets/student-welcome.webp";
import welcomeMobileImage from "@/assets/student-welcome-mobile.webp";

const StudentWelcomeBanner = ({ onStartLearning, loading = false }) => {
    return (
        <section
            aria-labelledby="student-welcome-title"
            className="relative isolate mb-5 overflow-hidden rounded-2xl bg-[#0868de] text-white sm:mb-6"
        >
            <picture aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
                <source media="(min-width: 640px)" srcSet={welcomeDesktopImage} />
                <img
                    src={welcomeMobileImage}
                    alt=""
                    fetchPriority="high"
                    decoding="async"
                    width={900}
                    height={300}
                    className="h-full w-full object-cover object-right sm:object-[right_60%]"
                />
            </picture>

            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-r from-blue-950/75 via-blue-950/65 via-45% to-transparent to-80% sm:hidden" />

            <div className="relative flex min-h-40 flex-col items-start justify-center px-4 py-4 sm:min-h-[208px] sm:px-8 sm:py-6 lg:px-9">
                <h2
                    id="student-welcome-title"
                    className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[20px] font-bold leading-tight tracking-tight sm:gap-x-3 sm:text-[28px] lg:text-[30px]"
                >
                    <span>Sabaidee!</span>
                    <span lang="lo" className="font-lao">ສະບາຍດີ</span>
                    <span aria-hidden="true">👋</span>
                </h2>

                <p className="mt-1.5 max-w-[190px] text-[13px] leading-5 text-white/95 sm:mt-3 sm:max-w-md sm:text-[15px] sm:leading-6">
                    <span className="hidden sm:inline">
                        Sẵn sàng học tiếng Lào hôm nay chưa?
                        <br />
                    </span>
                    <span className="block sm:inline">Mỗi ngày một chút,</span>{" "}
                    tiến bộ mỗi ngày.
                </p>

                <button
                    type="button"
                    onClick={onStartLearning}
                    disabled={loading}
                    aria-busy={loading}
                    className="mt-2.5 inline-flex min-h-11 min-w-32 items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 text-[13px] font-semibold text-[#0754c5] shadow-sm transition-colors hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-wait disabled:opacity-80 sm:mt-4 sm:min-w-40 sm:px-6 sm:text-[14px]"
                >
                    Học ngay
                    <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
                </button>
            </div>
        </section>
    );
};

export default StudentWelcomeBanner;
