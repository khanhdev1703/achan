import { useEffect, useRef, useState } from "react";
import { Headphones, Loader2, Music2, Pause, Play, RotateCcw, RotateCw, Sparkles } from "lucide-react";
import getUrl from "@/lib/getUrl.js";
import "./lesson-audio-player.css";

const WAVE_HEIGHTS = [12, 26, 44, 34, 56, 76, 54, 38, 24];

const SoundWave = ({ reverse = false }) => (
  <div className={`listening-soundwave${reverse ? " listening-soundwave--reverse" : ""}`}>
    {WAVE_HEIGHTS.map((height, index) => <span key={index} style={{ "--bar-height": `${height}%`, "--bar-delay": `${index * -0.13}s` }} />)}
  </div>
);

const timeLabel = (value) => {
  const seconds = Number.isFinite(value) ? Math.floor(value) : 0;
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
};

const LessonAudioPlayer = ({ lesson }) => {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    const audio = audioRef.current;
    return () => audio?.pause();
  }, []);

  const seek = (value) => {
    const next = Math.max(0, Math.min(duration, value));
    audioRef.current.currentTime = next;
    setPosition(next);
  };

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio.paused) { audio.pause(); return; }
    setError("");
    try { await audio.play(); }
    catch { setWaiting(false); setError("Không thể phát file nghe. Vui lòng thử lại hoặc tải lại bài học."); }
  };

  return (
    <div className="lesson-audio-player" data-playing={playing && !waiting ? "true" : "false"}>
      <div className="listening-artwork">
        <div className="listening-artwork-decoration" aria-hidden="true">
          <svg className="listening-landscape" viewBox="0 0 800 400" preserveAspectRatio="none">
            <path d="M0 190C130 185 180 45 340 112S540 48 640 62 745 135 800 110V400H0Z" />
            <path d="M0 260C145 230 205 105 355 170S545 120 635 155 745 230 800 202V400H0Z" />
            <path d="M0 310C150 255 250 285 380 228S610 235 800 270V400H0Z" />
          </svg>
          <Music2 className="listening-note listening-note--left" size={22} strokeWidth={1.5} />
          <Music2 className="listening-note listening-note--right" size={18} strokeWidth={1.5} />
          <Sparkles className="listening-sparkles" size={23} strokeWidth={1.4} />
          <span className="listening-orbit listening-orbit--one" />
          <span className="listening-orbit listening-orbit--two" />
        </div>
        <div className="listening-illustration" aria-hidden="true">
          <SoundWave />
          <div className="listening-cover-disc">
            <span className="listening-disc-ring" />
            <Headphones className="listening-cover-headphones" strokeWidth={1.5} />
            <span className="listening-disc-dot" />
          </div>
          <SoundWave reverse />
        </div>
        <div className="listening-artwork-caption">
          <h2>Bài {String(lesson.order ?? 1).padStart(2, "0")} <span aria-hidden="true"> - </span> {lesson.title}</h2>
        </div>
      </div>
      {!lesson.audio ? (
        <p className="listening-empty">Giáo viên chưa tải file nghe cho bài học này.</p>
      ) : (
        <>
          <audio
            ref={audioRef}
            src={getUrl(lesson.audio)}
            crossOrigin="use-credentials"
            preload="metadata"
            onPlay={() => setPlaying(true)}
            onPause={() => { setPlaying(false); setWaiting(false); }}
            onEnded={() => { setPlaying(false); setWaiting(false); }}
            onWaiting={() => setWaiting(true)}
            onPlaying={() => setWaiting(false)}
            onCanPlay={() => setWaiting(false)}
            onLoadedMetadata={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
            onDurationChange={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
            onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
            onError={() => { setPlaying(false); setWaiting(false); setError("Không thể tải file nghe. Vui lòng tải lại bài học và thử lại."); }}
          />
          <div className="listening-console">
            <div className="listening-timestamps" aria-hidden="true">
              <span>{timeLabel(position)}</span><span>{timeLabel(duration)}</span>
            </div>
            <input type="range" min="0" max={duration || 0} step="0.1" value={position} disabled={!duration}
              aria-label="Vị trí phát" aria-valuetext={`${timeLabel(position)} / ${timeLabel(duration)}`}
              onChange={(event) => seek(Number(event.target.value))}
              style={{ "--listening-progress": `${duration ? Math.min(100, position / duration * 100) : 0}%` }}
              className="listening-seek" />
            <div className="listening-transport">
              <button type="button" className="listening-control listening-skip" onClick={() => seek(position - 5)} disabled={!duration} aria-label="Tua lùi 5 giây">
                <RotateCcw size={24} aria-hidden="true" /><span aria-hidden="true">5</span>
              </button>
              <button type="button" onClick={togglePlay} aria-label={playing ? "Tạm dừng" : "Phát audio"}
                className="listening-play">
                {waiting ? <Loader2 size={30} className="animate-spin" /> : playing ? <Pause size={30} fill="currentColor" /> : <Play size={30} fill="currentColor" className="ml-1" />}
              </button>
              <button type="button" className="listening-control listening-skip" onClick={() => seek(position + 5)} disabled={!duration} aria-label="Tua tới 5 giây">
                <RotateCw size={24} aria-hidden="true" /><span aria-hidden="true">5</span>
              </button>
            </div>
            {error && <p role="alert" className="listening-error">{error}</p>}
          </div>
        </>
      )}
    </div>
  );
};

export default LessonAudioPlayer;
