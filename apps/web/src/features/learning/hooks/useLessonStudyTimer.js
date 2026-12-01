import { useEffect } from "react";

import learningApi from "@/features/learning/api.js";
import { shouldCountStudySecond } from "@/features/learning/studyTimer.js";

const TICK_MS = 1000;
const FLUSH_MS = 15000;
const INTERACTION_THROTTLE_MS = 250;

// Đếm thời gian học thật: video đang phát, hoặc video dừng nhưng
// người học vừa tương tác với bài trong vòng 15 giây.
const useLessonStudyTimer = (lessonId, contentRef) => {
    useEffect(() => {
        if (!lessonId) return undefined;

        let seconds = 0;
        let lastInteractionAt = 0;
        let lastMarkedAt = 0;
        let wasPlaying = false;
        let flushing = false;

        const isVideoPlaying = () => {
            const video = contentRef?.current?.querySelector("video");

            return Boolean(
                video &&
                    !video.paused &&
                    !video.ended &&
                    video.readyState >= 3
            );
        };

        const markInteraction = () => {
            if (document.visibilityState !== "visible") return;

            const now = Date.now();

            if (now - lastMarkedAt < INTERACTION_THROTTLE_MS) return;

            lastMarkedAt = now;
            lastInteractionAt = now;
        };

        const tick = window.setInterval(() => {
            const now = Date.now();
            const playing = isVideoPlaying();

            // Video vừa dừng: mốc 15 giây bắt đầu từ lúc dừng.
            if (wasPlaying && !playing) {
                lastInteractionAt = now;
                lastMarkedAt = now;
            }

            wasPlaying = playing;

            if (
                shouldCountStudySecond({
                    tabVisible: document.visibilityState === "visible",
                    videoPlaying: playing,
                    now,
                    lastInteractionAt,
                })
            ) {
                seconds += 1;
            }
        }, TICK_MS);

        const flush = async () => {
            if (seconds < 1 || flushing) return;

            const payload = seconds;
            seconds = 0;
            flushing = true;

            try {
                await learningApi.addLessonTime(
                    lessonId,
                    payload
                );
            } catch (error) {
                const status = error?.response?.status;

                console.error(
                    "Update lesson study time error:",
                    error
                );

                // Mất quyền học thì dừng đếm, không thử lại.
                if (status !== 401 && status !== 403) {
                    seconds += payload;
                }
            } finally {
                flushing = false;
            }
        };

        const flushTimer = window.setInterval(
            flush,
            FLUSH_MS
        );

        const handleVisibility = () => {
            if (document.visibilityState === "hidden") {
                flush();
                return;
            }

            lastInteractionAt = Date.now();
            lastMarkedAt = lastInteractionAt;
        };

        const interactionEvents = [
            ["pointerdown", window],
            ["keydown", window],
            ["touchstart", window],
            ["scroll", window],
            ["wheel", window],
            ["selectionchange", document],
        ];

        interactionEvents.forEach(([event, target]) => {
            target.addEventListener(event, markInteraction, {
                capture: true,
                passive: true,
            });
        });

        document.addEventListener(
            "visibilitychange",
            handleVisibility
        );

        return () => {
            window.clearInterval(tick);
            window.clearInterval(flushTimer);

            interactionEvents.forEach(([event, target]) => {
                target.removeEventListener(event, markInteraction, {
                    capture: true,
                });
            });

            document.removeEventListener(
                "visibilitychange",
                handleVisibility
            );
            flush();
        };
    }, [lessonId, contentRef]);
};

export default useLessonStudyTimer;
