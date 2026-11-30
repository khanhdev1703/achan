import { useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle, ChevronLeft, ChevronRight, FastForward, Loader2, Maximize, Minimize,
  Pause, Play, Rewind, RotateCcw, Settings, SkipBack, SkipForward, Volume2, VolumeX,
} from "lucide-react";
import {
  PLAYBACK_RATES, clampVideoTime, formatVideoTime, getBufferedEnd, getTimeAtRatio, stepPlaybackRate,
} from "./videoPlayerHelpers.js";
import "./video-player.css";

const AUTO_HIDE_MS = 3000;
const DOUBLE_TAP_MS = 280;

/** Use a key when changing sources so playback and gestures reset together. */
const VideoPlayer = ({
  src, poster, title = "Video", className = "", style, notice,
  previousTitle, nextTitle, onPrevious, onNext,
  onLoadedMetadata, onTimeUpdate, onPause, onSeeked, onEnded,
}) => {
  const rootRef = useRef(null);
  const videoRef = useRef(null);
  const menuRef = useRef(null);
  const settingsButtonRef = useRef(null);
  const fullscreenButtonRef = useRef(null);
  const tapRef = useRef(null);
  const tapTimerRef = useRef(null);
  const feedbackTimerRef = useRef(null);
  const lastPointerMoveRef = useRef(0);
  const pointerTypeRef = useRef("mouse");
  const scrubbingRef = useRef(false);
  const resumeAfterScrubRef = useRef(false);
  const menuId = useId();

  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [mediaError, setMediaError] = useState(false);
  const [playError, setPlayError] = useState("");
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [visible, setVisible] = useState(true);
  const [interaction, setInteraction] = useState(0);
  const [scrubbing, setScrubbing] = useState(false);
  const [menu, setMenu] = useState(null);
  const [hover, setHover] = useState(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const menuOpen = menu !== null;

  const revealControls = () => {
    setVisible(true);
    setInteraction(value => value + 1);
  };

  useEffect(() => {
    if (!playing || !visible || menuOpen || scrubbing) return undefined;
    const timer = setTimeout(() => {
      const focus = document.activeElement;
      if (rootRef.current?.contains(focus) && focus !== rootRef.current && focus?.matches(":focus-visible")) return;
      setVisible(false);
    }, AUTO_HIDE_MS);
    return () => clearTimeout(timer);
  }, [playing, visible, menuOpen, scrubbing, interaction]);

  useEffect(() => () => {
    clearTimeout(tapTimerRef.current);
    clearTimeout(feedbackTimerRef.current);
  }, []);

  useEffect(() => {
    const handleFullscreen = () => {
      setFullscreen((document.fullscreenElement || document.webkitFullscreenElement) === rootRef.current);
    };
    document.addEventListener("fullscreenchange", handleFullscreen);
    document.addEventListener("webkitfullscreenchange", handleFullscreen);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreen);
      document.removeEventListener("webkitfullscreenchange", handleFullscreen);
    };
  }, []);

  useEffect(() => {
    if (!expanded) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [expanded]);

  useEffect(() => {
    if (!menu) return undefined;
    const target = menu === "speed"
      ? menuRef.current?.querySelector('[aria-checked="true"]')
      : menuRef.current?.querySelector("button");
    target?.focus({ preventScroll: true });
    return undefined;
  }, [menu]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handlePointerDown = (event) => {
      if (menuRef.current?.contains(event.target) || settingsButtonRef.current?.contains(event.target)) return;
      setMenu(null);
    };
    document.addEventListener("pointerdown", handlePointerDown, true);
    return () => document.removeEventListener("pointerdown", handlePointerDown, true);
  }, [menuOpen]);

  const syncPosition = (video) => {
    setTime(Number.isFinite(video.currentTime) ? video.currentTime : 0);
    setDuration(Number.isFinite(video.duration) ? video.duration : 0);
    setBuffered(getBufferedEnd(video.buffered, video.currentTime));
  };

  const play = async () => {
    const video = videoRef.current;
    if (!video) return;
    setPlayError("");
    try {
      if (video.ended) video.currentTime = 0;
      await video.play();
    } catch (error) {
      if (error.name !== "AbortError") {
        setPlayError("Chưa thể phát video. Vui lòng bấm phát để thử lại.");
        revealControls();
      }
    }
  };

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video || mediaError) return;
    revealControls();
    if (video.paused || video.ended) void play();
    else video.pause();
  };

  const seekBy = (seconds) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0 || mediaError) return;
    video.currentTime = clampVideoTime(video.currentTime + seconds, video.duration);
    syncPosition(video);
    setFeedback({ direction: seconds < 0 ? "backward" : "forward", seconds: Math.abs(seconds) });
    clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => setFeedback(null), 900);
    revealControls();
  };

  const seekToRatio = (ratio) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0 || mediaError) return;
    video.currentTime = getTimeAtRatio(ratio, video.duration);
    syncPosition(video);
    revealControls();
  };

  const applyRate = (value) => {
    const video = videoRef.current;
    if (video) video.playbackRate = value;
    setRate(value);
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.muted || video.volume === 0) {
      if (video.volume === 0) video.volume = 1;
      video.muted = false;
    } else video.muted = true;
    revealControls();
  };

  const toggleFullscreen = async () => {
    const root = rootRef.current;
    revealControls();
    if (expanded) {
      setExpanded(false);
      fullscreenButtonRef.current?.focus();
      return;
    }
    const nativeElement = document.fullscreenElement || document.webkitFullscreenElement;
    if (nativeElement === root) {
      try {
        if (document.exitFullscreen) await document.exitFullscreen();
        else document.webkitExitFullscreen?.();
      } catch { /* The browser may already have exited fullscreen. */ }
      return;
    }
    try {
      if (root.requestFullscreen) await root.requestFullscreen();
      else if (root.webkitRequestFullscreen) await root.webkitRequestFullscreen();
      else throw new Error("Fullscreen is unavailable");
    } catch {
      // Keep our controls on browsers that cannot fullscreen an HTML container.
      setExpanded(true);
    }
    root.focus({ preventScroll: true });
  };

  const closeMenu = () => {
    setMenu(null);
    settingsButtonRef.current?.focus({ preventScroll: true });
  };

  const selectRate = (value) => {
    applyRate(value);
    closeMenu();
  };

  const finishScrubbing = () => {
    if (!scrubbingRef.current) return;
    scrubbingRef.current = false;
    setScrubbing(false);
    setHover(null);
    if (resumeAfterScrubRef.current) void play();
    resumeAfterScrubRef.current = false;
    revealControls();
  };

  const handleSurfaceClick = (event) => {
    rootRef.current?.focus({ preventScroll: true });
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const zone = x < 0.4 ? "left" : x > 0.6 ? "right" : "center";
    const previous = tapRef.current;
    const now = event.timeStamp;
    if (previous && now - previous.time < DOUBLE_TAP_MS && zone === previous.zone && Math.abs(event.clientY - previous.y) < 80) {
      clearTimeout(tapTimerRef.current);
      tapRef.current = null;
      if (zone === "left") seekBy(-10);
      else if (zone === "right") seekBy(10);
      else if (pointerTypeRef.current === "mouse") void toggleFullscreen();
      return;
    }
    clearTimeout(tapTimerRef.current);
    tapRef.current = { time: now, zone, y: event.clientY };
    const pointerType = pointerTypeRef.current;
    tapTimerRef.current = setTimeout(() => {
      tapRef.current = null;
      if (pointerType === "mouse") togglePlayback();
      else if (!videoRef.current.paused && visible) setVisible(false);
      else revealControls();
    }, DOUBLE_TAP_MS);
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      if (menuOpen) { event.preventDefault(); event.stopPropagation(); closeMenu(); }
      else if (expanded) { event.preventDefault(); setExpanded(false); fullscreenButtonRef.current?.focus(); }
      return;
    }
    if (event.key === "Tab" && expanded) {
      const targets = [...rootRef.current.querySelectorAll('button:not(:disabled), input:not(:disabled)')]
        .filter(target => target.tabIndex >= 0 && target.getClientRects().length > 0);
      const first = targets[0];
      const last = targets.at(-1);
      if (event.shiftKey && (document.activeElement === first || document.activeElement === rootRef.current)) {
        event.preventDefault(); last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first?.focus();
      }
    }
    if (menuOpen || event.target.matches("input, select, textarea")) return;
    if (event.target.closest("button") && (event.key === " " || event.key === "Enter")) return;
    const key = event.key.toLowerCase();
    if (key === " " || key === "k") { event.preventDefault(); togglePlayback(); }
    else if (key === "arrowleft" || key === "j") { event.preventDefault(); seekBy(key === "j" ? -10 : -5); }
    else if (key === "arrowright" || key === "l") { event.preventDefault(); seekBy(key === "l" ? 10 : 5); }
    else if (key === "m") { event.preventDefault(); toggleMute(); }
    else if (key === "f") { event.preventDefault(); void toggleFullscreen(); }
    else if (/^[0-9]$/.test(event.key)) { event.preventDefault(); seekToRatio(Number(event.key) / 10); }
    else if (event.shiftKey && (event.key === ">" || event.key === ".")) { event.preventDefault(); applyRate(stepPlaybackRate(rate, 1)); }
    else if (event.shiftKey && (event.key === "<" || event.key === ",")) { event.preventDefault(); applyRate(stepPlaybackRate(rate, -1)); }
    else if (key === "arrowup" || key === "arrowdown") {
      event.preventDefault();
      const video = videoRef.current;
      video.volume = Math.max(0, Math.min(1, video.volume + (key === "arrowup" ? 0.05 : -0.05)));
      video.muted = video.volume === 0;
      revealControls();
    }
  };

  const isFullscreen = fullscreen || expanded;
  const progress = duration > 0 ? Math.min(100, time / duration * 100) : 0;
  const bufferedPercent = duration > 0 ? Math.min(100, buffered / duration * 100) : 0;
  const canSeek = duration > 0 && !mediaError;
  const preview = canSeek
    ? (scrubbing ? { ratio: progress / 100, time } : hover)
    : null;
  const playLabel = ended ? "Xem lại video" : playing ? "Tạm dừng video" : "Phát video";

  return (
    <div
      ref={rootRef}
      className={`video-player ${className}`}
      style={style}
      data-expanded={expanded || undefined}
      data-controls-visible={visible}
      role={expanded ? "dialog" : "region"}
      aria-modal={expanded || undefined}
      aria-label={title}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onFocusCapture={revealControls}
      onBlurCapture={revealControls}
      onPointerMove={(event) => {
        if (event.pointerType === "mouse" && event.timeStamp - lastPointerMoveRef.current > 200) {
          lastPointerMoveRef.current = event.timeStamp;
          revealControls();
        }
      }}
    >
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        controls={false}
        preload="metadata"
        playsInline
        disablePictureInPicture
        disableRemotePlayback
        tabIndex={-1}
        onLoadedMetadata={(event) => {
          onLoadedMetadata?.(event);
          syncPosition(event.currentTarget);
        }}
        onDurationChange={(event) => syncPosition(event.currentTarget)}
        onTimeUpdate={(event) => { syncPosition(event.currentTarget); onTimeUpdate?.(event); }}
        onProgress={(event) => syncPosition(event.currentTarget)}
        onPlay={() => { setPlaying(true); setEnded(false); revealControls(); }}
        onPlaying={() => setWaiting(false)}
        onPause={(event) => { setPlaying(false); revealControls(); onPause?.(event); }}
        onCanPlay={() => setWaiting(false)}
        onWaiting={() => setWaiting(true)}
        onSeeking={() => setWaiting(true)}
        onSeeked={(event) => { setWaiting(false); syncPosition(event.currentTarget); onSeeked?.(event); }}
        onEnded={(event) => { setPlaying(false); setEnded(true); setWaiting(false); revealControls(); onEnded?.(event); }}
        onVolumeChange={(event) => { setMuted(event.currentTarget.muted); setVolume(event.currentTarget.volume); }}
        onRateChange={(event) => setRate(event.currentTarget.playbackRate)}
        onError={() => { setMediaError(true); setPlaying(false); setWaiting(false); revealControls(); }}
      />

      <div
        className="video-player-surface"
        aria-hidden="true"
        onPointerDown={(event) => { pointerTypeRef.current = event.pointerType; }}
        onClick={handleSurfaceClick}
        onDoubleClick={(event) => event.preventDefault()}
      />

      <div className="video-player-bottom-shade" data-visible={visible} aria-hidden="true" />

      {mediaError ? (
        <div className="video-player-error" role="alert">
          <AlertCircle size={28} />
          <p>Không tải được video. Vui lòng thử lại.</p>
          <button type="button" className="video-player-retry" onClick={() => {
            setMediaError(false); setPlayError(""); setWaiting(true); setEnded(false);
            videoRef.current.load();
          }}>Tải lại video</button>
          {isFullscreen && <button type="button" className="video-player-retry" onClick={() => void toggleFullscreen()}>Thoát toàn màn hình</button>}
        </div>
      ) : (
        <>
          {visible && (!playing || ended) && (
            <button
              type="button" className="video-player-big-play" aria-label={playLabel}
              onClick={() => { togglePlayback(); rootRef.current?.focus({ preventScroll: true }); }}
            >
              {ended ? <RotateCcw size={26} /> : <Play size={26} fill="currentColor" />}
            </button>
          )}
          {playing && waiting && (
            <div className="video-player-buffering" role="status" aria-label="Đang tải video">
              <Loader2 size={30} className="video-player-spinner" />
            </div>
          )}

          {notice && visible && <div className="video-player-notice" role="status">{notice}</div>}
          {feedback && (
            <div className={`video-player-feedback video-player-feedback--${feedback.direction}`} role="status">
              {feedback.direction === "backward" ? <Rewind size={22} /> : <FastForward size={22} />}
              <span>{feedback.seconds} giây</span>
            </div>
          )}

          <div className="video-player-controls" inert={!visible || undefined} aria-hidden={!visible}>
            <div
              className="video-player-seek"
              data-scrubbing={scrubbing || undefined}
              onPointerMove={(event) => {
                if (!canSeek || (event.pointerType !== "mouse" && !scrubbingRef.current)) return;
                const rect = event.currentTarget.getBoundingClientRect();
                const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
                setHover({ ratio, time: getTimeAtRatio(ratio, duration) });
              }}
              onPointerLeave={() => { if (!scrubbingRef.current) setHover(null); }}
            >
              <div className="video-player-track" aria-hidden="true">
                <span className="video-player-buffered" style={{ width: `${bufferedPercent}%` }} />
                <span className="video-player-progress" style={{ width: `${progress}%` }} />
                {preview && <span className="video-player-hover" style={{ left: `${preview.ratio * 100}%` }} />}
              </div>
              {preview && (
                <span className="video-player-seek-tooltip" style={{ "--vp-preview-x": `${preview.ratio * 100}%` }}>
                  {formatVideoTime(preview.time)}
                </span>
              )}
              <span className="video-player-thumb" style={{ left: `${progress}%` }} aria-hidden="true" />
              <input
                type="range" min="0" max={duration || 1} step="0.1" value={clampVideoTime(time, duration)}
                aria-label="Tua video" aria-valuetext={`${formatVideoTime(time)} / ${formatVideoTime(duration)}`}
                disabled={!canSeek}
                onPointerDown={(event) => {
                  if (!canSeek) return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  scrubbingRef.current = true;
                  resumeAfterScrubRef.current = !videoRef.current.paused;
                  setScrubbing(true);
                  videoRef.current.pause();
                  revealControls();
                }}
                onChange={(event) => {
                  videoRef.current.currentTime = clampVideoTime(Number(event.target.value), duration);
                  setTime(videoRef.current.currentTime);
                  revealControls();
                }}
                onPointerUp={finishScrubbing} onPointerCancel={finishScrubbing}
                onLostPointerCapture={finishScrubbing} onBlur={finishScrubbing}
              />
            </div>

            <div className="video-player-toolbar">
              <button type="button" className="video-player-icon" aria-label={playLabel} onClick={togglePlayback}>
                {ended ? <RotateCcw size={20} /> : playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
              </button>
              {onPrevious && (
                <button type="button" className="video-player-icon" aria-label={`Bài trước: ${previousTitle || "Bài trước"}`} title={previousTitle} onClick={() => {
                  videoRef.current.pause(); onPrevious();
                }}><SkipBack size={20} fill="currentColor" /></button>
              )}
              {onNext && (
                <button type="button" className="video-player-icon" aria-label={`Bài tiếp theo: ${nextTitle || "Bài tiếp theo"}`} title={nextTitle} onClick={() => {
                  videoRef.current.pause(); onNext();
                }}><SkipForward size={20} fill="currentColor" /></button>
              )}
              <div className="video-player-volume">
                <button type="button" className="video-player-icon" aria-label={muted || volume === 0 ? "Bật âm thanh" : "Tắt âm thanh"} onClick={toggleMute}>
                  {muted || volume === 0 ? <VolumeX size={19} /> : <Volume2 size={19} />}
                </button>
                <input
                  className="video-player-volume-slider" type="range" min="0" max="1" step="0.05"
                  value={muted ? 0 : volume} aria-label="Âm lượng"
                  onChange={(event) => {
                    videoRef.current.volume = Number(event.target.value);
                    videoRef.current.muted = Number(event.target.value) === 0;
                    revealControls();
                  }}
                />
              </div>
              <span className="video-player-time" aria-label={`${formatVideoTime(time)} trên ${formatVideoTime(duration)}`}>
                {formatVideoTime(time)} <span>/ {formatVideoTime(duration)}</span>
              </span>
              <div className="video-player-toolbar-spacer" />
              <button
                ref={settingsButtonRef} type="button" className="video-player-icon"
                aria-label="Cài đặt video" aria-haspopup="dialog" aria-expanded={menuOpen} aria-controls={menuId}
                onClick={() => { if (menuOpen) setMenu(null); else { setMenu("root"); revealControls(); } }}
              >
                <Settings size={19} />
              </button>
              <button ref={fullscreenButtonRef} type="button" className="video-player-icon" aria-label={isFullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"} onClick={() => void toggleFullscreen()}>
                {isFullscreen ? <Minimize size={19} /> : <Maximize size={19} />}
              </button>
            </div>
          </div>

          {playError && <p className="video-player-play-error" role="alert">{playError}</p>}
          {!visible && <div className="video-player-mini-progress" aria-hidden="true"><span style={{ width: `${progress}%` }} /></div>}
        </>
      )}

      {menuOpen && (
        <div ref={menuRef} id={menuId} className="video-player-menu" role="dialog" aria-label="Cài đặt video">
          {menu === "root" ? (
            <button type="button" className="video-player-menu-row" onClick={() => setMenu("speed")}>
              <span className="video-player-menu-value">Tốc độ phát</span>
              <span className="video-player-menu-value">
                {rate === 1 ? "Bình thường" : `${rate}x`}
                <ChevronRight size={15} />
              </span>
            </button>
          ) : (
            <>
              <div className="video-player-menu-head">
                <button type="button" className="video-player-menu-back" aria-label="Quay lại cài đặt" onClick={() => setMenu("root")}>
                  <ChevronLeft size={16} />
                </button>
                <span className="video-player-menu-value">Tốc độ phát</span>
              </div>
              <div className="video-player-menu-list" role="radiogroup" aria-label="Chọn tốc độ phát">
                {PLAYBACK_RATES.map(value => (
                  <button
                    key={value} type="button" role="radio" aria-checked={rate === value}
                    className="video-player-menu-option" tabIndex={rate === value ? 0 : -1}
                    onKeyDown={(event) => {
                      const step = ["ArrowRight"].includes(event.key) ? 1
                        : ["ArrowLeft"].includes(event.key) ? -1
                          : ["ArrowDown"].includes(event.key) ? 4
                            : ["ArrowUp"].includes(event.key) ? -4 : 0;
                      if (!step) return;
                      event.preventDefault();
                      const options = [...menuRef.current.querySelectorAll('[role="radio"]')];
                      const index = (options.indexOf(event.currentTarget) + step + options.length) % options.length;
                      options[index].focus();
                    }}
                    onClick={() => selectRate(value)}
                  >
                    <span className="video-player-menu-value">{value === 1 ? "Chuẩn" : `${value}x`}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default VideoPlayer;
