import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronLeft, ChevronRight, Images, Loader2, X } from "lucide-react";
import "./sentence-patterns-modal.css";
import getUrl from "@/lib/getUrl.js";

const SWIPE_DISTANCE = 56;

const SentencePatternsModal = ({ open, images = [], onClose }) => {
  const dialogRef = useRef(null);
  const releaseScrollRef = useRef(null);
  const closeButtonRef = useRef(null);
  const viewportRef = useRef(null);
  const dragRef = useRef(null);
  const titleId = useId();

  const [index, setIndex] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [loaded, setLoaded] = useState({});

  const total = images.length;

  const goTo = useCallback(
    (next) => {
      setIndex(Math.min(Math.max(next, 0), Math.max(total - 1, 0)));
      setDragging(false);
      setDragX(0);
    },
    [total]
  );

  // Mở/đóng dialog, khoá vùng cuộn thật của trang (main) và giữ nguyên
  // vị trí cuộn để bài học không bị nhảy khi đóng modal.
  useEffect(() => {
    const dialog = dialogRef.current;
    let frame;
    let closeTimer;

    if (open && total > 0) {
      if (!dialog.open) {
        const scrollTarget = dialog.closest("main") ?? document.body;
        const previousOverflow = scrollTarget.style.overflowY;
        const previousScrollTop = scrollTarget.scrollTop;
        const previousBodyOverflow = document.body.style.overflow;
        const previousFocus = document.activeElement;

        scrollTarget.style.overflowY = "hidden";
        document.body.style.overflow = "hidden";

        releaseScrollRef.current = () => {
          scrollTarget.style.overflowY = previousOverflow;
          scrollTarget.scrollTop = previousScrollTop;
          document.body.style.overflow = previousBodyOverflow;
          previousFocus?.focus?.({ preventScroll: true });
          releaseScrollRef.current = null;
        };

        setIndex(0);
        setDragging(false);
        setDragX(0);
        dialog.showModal();
      }

      frame = requestAnimationFrame(() =>
        dialog.setAttribute("data-open", "true")
      );
    } else if (dialog.open) {
      dialog.removeAttribute("data-open");

      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      closeTimer = window.setTimeout(
        () => dialog.close(),
        reduceMotion ? 0 : 180
      );
    }

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(closeTimer);
    };
  }, [open, total]);

  // Nạp sẵn ảnh kề bên để lần lướt kế tiếp hiện ngay.
  useEffect(() => {
    if (!open || total === 0) return;

    [index - 1, index, index + 1].forEach((position) => {
      const url = images[position]?.url;

      if (!url) return;

      const preload = new Image();
      preload.src = getUrl(url);
    });
  }, [open, index, images, total]);

  useEffect(() => {
    const dialog = dialogRef.current;

    return () => {
      dialog?.close();
      releaseScrollRef.current?.();
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    const frame = requestAnimationFrame(() => {
      closeButtonRef.current?.focus({ preventScroll: true });
    });

    return () => cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    const handleKey = (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
        return;
      }

      event.preventDefault();

      const step = event.key === "ArrowLeft" ? -1 : 1;

      setIndex((previous) =>
        Math.min(Math.max(previous + step, 0), Math.max(total - 1, 0))
      );
      setDragging(false);
      setDragX(0);
    };

    window.addEventListener("keydown", handleKey);

    return () => window.removeEventListener("keydown", handleKey);
  }, [open, total]);

  const handlePointerDown = (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;

    dragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
    };

    if (event.isTrusted) {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
  };

  const handlePointerMove = (event) => {
    const start = dragRef.current;

    if (!start || start.pointerId !== event.pointerId) return;

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;

    if (!start.moved) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      start.moved = true;
    }

    setDragging(true);
    setDragX(dx);
  };

  const handlePointerUp = (event) => {
    const start = dragRef.current;
    dragRef.current = null;

    if (!start || start.pointerId !== event.pointerId) return;

    const dx = event.clientX - start.x;

    if (!start.moved) {
      setDragging(false);
      setDragX(0);
      return;
    }

    const threshold = Math.min(
      SWIPE_DISTANCE,
      (viewportRef.current?.clientWidth ?? 360) * 0.18
    );

    if (Math.abs(dx) > threshold) {
      goTo(index + (dx < 0 ? 1 : -1));
      return;
    }

    setDragging(false);
    setDragX(0);
  };

  const trackStyle = useMemo(
    () => ({
      transform: `translate3d(calc(${-index * 100}% + ${dragX}px), 0, 0)`,
    }),
    [index, dragX]
  );

  return (
    <dialog
      id="lesson-sentence-patterns-dialog"
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-modal="true"
      className="sentence-patterns-dialog"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={() => {
        releaseScrollRef.current?.();
      }}
    >
      <div className="sentence-patterns-shell">
        <h2 id={titleId} className="sr-only">
          Mẫu câu
        </h2>

        <header className="grid grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-2 px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
          <span aria-hidden="true" />

          <span
            aria-live="polite"
            className="justify-self-center rounded-full bg-[var(--brand-soft)] px-3 py-1 text-[13px] font-semibold tabular-nums text-[var(--brand-text)]"
          >
            {total > 0 ? `${index + 1} / ${total}` : "0 / 0"}
          </span>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng mẫu câu"
            className="flex h-11 w-11 items-center justify-center justify-self-end rounded-full bg-[var(--surface-2)] text-[var(--ink)] shadow-sm transition-colors hover:bg-[var(--brand-soft)]"
          >
            <X size={22} aria-hidden="true" />
          </button>
        </header>

        <div
          ref={viewportRef}
          className="relative min-h-0 flex-1 overflow-hidden"
          style={{ touchAction: "none" }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {total === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-[var(--muted)]">
              <Images size={28} aria-hidden="true" />
              <p className="text-[13px]">Bài học này chưa có mẫu câu.</p>
            </div>
          ) : (
            <div
              className="sentence-patterns-track flex h-full"
              data-dragging={dragging ? "true" : "false"}
              style={trackStyle}
            >
              {images.map((image, position) => {
                const isLoaded = Boolean(loaded[image.id]);

                return (
                  <div
                    key={image.id}
                    aria-hidden={position !== index}
                    className="flex h-full w-full flex-none items-center justify-center px-3 py-3 sm:px-10 sm:py-6"
                  >
                    {!isLoaded && position === index && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Loader2
                          size={26}
                          className="animate-spin text-[var(--muted)]"
                          aria-hidden="true"
                        />
                      </div>
                    )}

                    <img
                      src={getUrl(image.url)}
                      alt={`Mẫu câu ${position + 1} trên ${total}`}
                      draggable={false}
                      decoding="async"
                      loading={
                        Math.abs(position - index) <= 1 ? "eager" : "lazy"
                      }
                      onLoad={() =>
                        setLoaded((previous) =>
                          previous[image.id]
                            ? previous
                            : { ...previous, [image.id]: true }
                        )
                      }
                      className={[
                        "max-h-full max-w-full select-none object-contain",
                        "drop-shadow-[0_10px_30px_rgba(30,74,50,0.14)]",
                        isLoaded ? "opacity-100" : "opacity-0",
                        "transition-opacity duration-300",
                      ].join(" ")}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <footer className="shrink-0 border-t border-[var(--line)] bg-[var(--surface)] pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1">
          <div className="flex items-center gap-1 px-2">
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              disabled={index === 0}
              aria-label="Mẫu câu trước"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ink)] transition-colors hover:bg-[var(--surface-2)] disabled:opacity-25"
            >
              <ChevronLeft size={22} aria-hidden="true" />
            </button>

            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-1 gap-y-0.5">
              {images.map((image, position) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => goTo(position)}
                  aria-label={`Xem mẫu câu ${position + 1} trên ${total}`}
                  aria-current={position === index ? "true" : undefined}
                  className="flex h-11 min-w-11 shrink-0 items-center justify-center"
                >
                  <span
                    className={[
                      "block rounded-full transition-all duration-300",
                      position === index
                        ? "h-1.5 w-5 bg-[var(--brand-solid)]"
                        : "h-1.5 w-1.5 bg-[var(--ink)]/25",
                    ].join(" ")}
                  />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => goTo(index + 1)}
              disabled={index === total - 1}
              aria-label="Mẫu câu tiếp theo"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ink)] transition-colors hover:bg-[var(--surface-2)] disabled:opacity-25"
            >
              <ChevronRight size={22} aria-hidden="true" />
            </button>
          </div>
        </footer>
      </div>
    </dialog>
  );
};

export default SentencePatternsModal;
