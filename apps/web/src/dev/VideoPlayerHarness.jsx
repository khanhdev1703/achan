import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import VideoPlayer from "@/components/ui/video/VideoPlayer.jsx";
import { THEMES } from "@/lib/themes.js";
import "@/styles/index.css";

const SRC = "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";

const Harness = () => {
    const [theme, setTheme] = useState("bien");

    useEffect(() => {
        document.documentElement.dataset.theme = theme;
    }, [theme]);

    return (
        <div className="app-canvas min-h-dvh px-0 py-4 sm:px-6 sm:py-8">
            <div className="mx-auto w-full max-w-3xl space-y-4">
                <div className="flex flex-wrap gap-2 px-4 sm:px-0">
                    {THEMES.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => setTheme(item.id)}
                            className={[
                                "min-h-11 rounded-full border px-3 text-sm font-medium",
                                theme === item.id
                                    ? "border-[var(--brand-solid)] bg-[var(--brand-soft)] text-[var(--brand-text)]"
                                    : "border-[var(--line)] bg-[var(--surface)] text-[var(--muted)]",
                            ].join(" ")}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>

                <section className="overflow-hidden bg-black sm:rounded-2xl sm:border sm:border-[var(--line)] sm:shadow-card">
                    <VideoPlayer
                        src={SRC}
                        title="Bài 1: Chào hỏi và giới thiệu bản thân"
                        notice="Đã tiếp tục từ 0:12"
                        previousTitle="Bài trước: Số đếm"
                        nextTitle="Bài tiếp theo: Màu sắc"
                        onPrevious={() => {}}
                        onNext={() => {}}
                    />
                </section>

                <p className="px-4 text-sm text-[var(--muted)] sm:px-0">
                    Kiểm tra: thanh tua, tiêu đề, menu tốc độ, phím tắt (k, j/l, m, f, 0-9),
                    nhấp đúp trái/phải để tua 10 giây.
                </p>
            </div>
        </div>
    );
};

createRoot(document.getElementById("root")).render(<Harness />);
