import { useCallback, useEffect, useRef } from "react";
import { CircleHelp } from "lucide-react";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";
import useAuthStore from "@/stores/authStore.js";
import "./explore-tour.css";

function revealPreviewButton(element) {
    if (!element) return;
    const scrollContainer = element.closest("main");
    if (!scrollContainer) return;

    // Driver.js only checks the viewport, so a button behind the fixed
    // contact bar can incorrectly be considered visible. Scroll the actual
    // student content area before Driver.js measures and highlights it.
    const header = scrollContainer.querySelector("header");
    const accessBar = scrollContainer.querySelector('[data-explore-tour="access"]');
    const top = (header?.getBoundingClientRect().bottom || 0) + 16;
    const accessBounds = accessBar?.getBoundingClientRect();
    const bottom = accessBar && getComputedStyle(accessBar).position === "fixed"
        ? accessBounds.top - 16
        : window.innerHeight - 16;
    const button = element.getBoundingClientRect();
    const center = top + (bottom - top) * 0.65;
    scrollContainer.scrollTo({
        top: scrollContainer.scrollTop + button.top + button.height / 2 - center,
        behavior: "smooth",
    });
}

export default function ExploreCourseDetailTour({ hasPreview, hasFullAccess, isLocked }) {
    const userId = useAuthStore((state) => state.user?.id);
    const tourRef = useRef(null);
    const seenRef = useRef(new Set());
    const storageKey = userId ? `achan:explore-detail-tour:v1:${userId}` : null;

    const startTour = useCallback(() => {
        if (tourRef.current?.isActive()) return;
        const steps = [
            {
                element: '[data-explore-tour="info"]',
                onHighlightStarted: (element) => element?.scrollIntoView({ block: "start", behavior: "smooth" }),
                popover: {
                    title: "Khám phá khóa học này",
                    description: "Đây là ảnh, tên và học phí của khóa học bạn đang khám phá.",
                    side: "bottom",
                },
            },
            {
                element: '[data-explore-tour="lessons"]',
                onHighlightStarted: (element) => element?.scrollIntoView({ block: "start", behavior: "smooth" }),
                popover: {
                    title: "Nội dung khóa học",
                    description: "Đây là toàn bộ danh sách bài học trong khóa. Bạn có thể cuộn để xem thêm. Biểu tượng ổ khóa cho biết bài học hiện chưa thể mở.",
                    side: "bottom",
                },
            },
            ...(hasPreview ? [{
                element: '[data-explore-tour="preview"]',
                onHighlightStarted: revealPreviewButton,
                popover: {
                    title: "Học thử trước khi tham gia",
                    description: "Bài có nhãn Học thử được xem miễn phí. Sau khi đóng hướng dẫn, bấm nút phát này để mở bài học thử.",
                    side: "top",
                },
            }] : []),
            {
                element: '[data-explore-tour="access"]',
                popover: {
                    title: isLocked ? "Khóa học đang tạm khóa" : hasFullAccess ? "Vào học toàn bộ khóa học" : "Muốn học toàn bộ khóa học?",
                    description: isLocked
                        ? "Khóa học hiện chưa thể mở bài học. Bạn có thể liên hệ giáo viên để biết thêm thông tin."
                        : hasFullAccess
                            ? "Bạn đã có quyền học. Bấm Vào học sau khi kết thúc hướng dẫn để tiếp tục học."
                            : "Thông tin liên hệ giáo viên nằm ở đây. Liên hệ cô Achan Phương qua Zalo để được hỗ trợ học toàn bộ hoặc gia hạn khóa học.",
                    side: "top",
                },
            },
        ];
        const tour = driver({
            steps,
            popoverClass: "achan-explore-tour",
            animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
            smoothScroll: false,
            disableActiveInteraction: true,
            showProgress: true,
            progressText: "{{current}} / {{total}}",
            nextBtnText: "Tiếp",
            prevBtnText: "Quay lại",
            doneBtnText: "Bắt đầu",
            closeBtnLabel: "Đóng hướng dẫn",
            stagePadding: 4,
            stageRadius: 12,
            onDestroyed: (_element, _step, { reason }) => {
                // Unmounting must not count an interrupted tour as seen.
                if (reason === "api" || !storageKey) return;
                seenRef.current.add(storageKey);
                try { localStorage.setItem(storageKey, "seen"); } catch { /* Storage may be unavailable. */ }
            },
        });
        tourRef.current = tour;
        tour.drive();
    }, [hasPreview, hasFullAccess, isLocked, storageKey]);

    useEffect(() => {
        if (!storageKey || seenRef.current.has(storageKey)) return;
        try {
            if (localStorage.getItem(storageKey)) return;
        } catch { /* Still allow the tour for this visit. */ }
        const timer = window.setTimeout(startTour, 350);
        return () => window.clearTimeout(timer);
    }, [storageKey, startTour]);

    useEffect(() => () => tourRef.current?.destroy(), [storageKey]);

    return (
        <button
            type="button"
            data-explore-tour="help"
            onClick={startTour}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-button px-2 text-xs font-medium text-[var(--brand-text)] hover:bg-[var(--surface-2)] focus-visible:outline-2 focus-visible:outline-[var(--brand)] disabled:opacity-50"
        >
            <CircleHelp size={17} aria-hidden="true" />
            Hướng dẫn
        </button>
    );
}
