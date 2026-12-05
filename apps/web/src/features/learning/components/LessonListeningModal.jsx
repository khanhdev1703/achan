import { useEffect, useRef } from "react";
import { Headphones, Music2, Sparkles, X } from "lucide-react";
import LessonAudioPlayer from "./LessonAudioPlayer.jsx";
import "./lesson-listening-modal.css";

const LessonListeningModal = ({ lesson, onClose }) => {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    const scrollTarget = dialog.closest("main") ?? document.body;
    const previousOverflow = scrollTarget.style.overflowY;
    const previousBodyOverflow = document.body.style.overflow;
    scrollTarget.style.overflowY = "hidden";
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      scrollTarget.style.overflowY = previousOverflow;
      document.body.style.overflow = previousBodyOverflow;
      previousFocus?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <dialog ref={dialogRef} id="lesson-listening-dialog" aria-labelledby="lesson-listening-title"
      className="lesson-listening-dialog" onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <div className="listening-modal-shell">
        <div className="listening-room-decoration" aria-hidden="true">
          <span className="listening-room-ring listening-room-ring--top" />
          <span className="listening-room-ring listening-room-ring--bottom" />
          <Music2 className="listening-room-note" size={32} strokeWidth={1.2} />
          <Sparkles className="listening-room-sparkles" size={25} strokeWidth={1.2} />
          <svg className="listening-room-waves" viewBox="0 0 1200 300" preserveAspectRatio="none">
            <path d="M0 150C240 300 380 0 650 120S1000 260 1200 100V300H0Z" />
            <path d="M0 210C280 80 440 270 700 170S1040 90 1200 210V300H0Z" />
            <path d="M0 250C220 160 400 310 680 230S1020 240 1200 180" />
          </svg>
        </div>
        <header className="listening-modal-header">
          <button type="button" onClick={onClose} aria-label="Đóng luyện nghe" autoFocus
            className="listening-modal-close"><X size={23} /></button>
          <h1 id="lesson-listening-title"><Headphones size={27} strokeWidth={1.8} aria-hidden="true" />Luyện nghe</h1>
        </header>
        <div className="listening-modal-content">
          <LessonAudioPlayer key={lesson.audio || lesson.id} lesson={lesson} />
        </div>
      </div>
    </dialog>
  );
};

export default LessonListeningModal;
