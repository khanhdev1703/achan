import { useEffect, useRef, useState } from "react";
import authApi from "@/features/auth/api.js";
import getUrl from "@/lib/getUrl.js";

export default function LessonPreviewVideo({ lesson }) {
    const [phase, setPhase] = useState("loading");
    const [attempt, setAttempt] = useState(0);
    const recovered = useRef(false);

    useEffect(() => {
        let active = true;
        // Login can outlive the one-hour media cookie. Refresh it before mounting video.
        authApi.openMediaSession().then(
            () => {
                if (active) setPhase("ready");
            },
            () => {
                if (active) setPhase("error");
            },
        );
        return () => {
            active = false;
        };
    }, [attempt]);

    const reload = () => {
        setPhase("loading");
        setAttempt((current) => current + 1);
    };

    const handleError = () => {
        // Retry once with a fresh session if the browser's media request fails.
        if (!recovered.current) {
            recovered.current = true;
            reload();
        } else {
            setPhase("error");
        }
    };

    return (
        <div className="flex aspect-video w-full items-center justify-center rounded-lg bg-black">
            {phase === "ready" ? (
                <video
                    key={attempt}
                    src={getUrl(lesson.video)}
                    crossOrigin={
                        lesson.video.startsWith("/uploads/") ? "use-credentials" : undefined
                    }
                    className="aspect-video max-h-[75vh] w-full rounded-lg object-contain"
                    aria-label={lesson.title}
                    controls
                    controlsList="nodownload noplaybackrate"
                    disablePictureInPicture
                    autoPlay
                    playsInline
                    onError={handleError}
                />
            ) : phase === "error" ? (
                <div role="alert" className="p-4 text-center text-sm text-white">
                    <p>Không tải được video.</p>
                    <button
                        type="button"
                        onClick={() => {
                            recovered.current = false;
                            reload();
                        }}
                        className="mt-3 min-h-11 rounded-full bg-[var(--brand-solid)] px-5 font-semibold text-white"
                    >
                        Thử lại video
                    </button>
                </div>
            ) : (
                <p role="status" className="p-4 text-sm text-white">
                    Đang tải video...
                </p>
            )}
        </div>
    );
}
