import { useEffect, useRef, useState } from "react";
import Icon from "./Icon.jsx";

// Mic recording + file upload. Calls onAudio(file) in both cases.
export default function Recorder({ onAudio, busy, working, onError }) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef(null);

  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const ext = rec.mimeType.includes("mp4") ? "mp4" : rec.mimeType.includes("ogg") ? "ogg" : "webm";
        onAudio(new File(chunks, `recording.${ext}`, { type: rec.mimeType }));
      };
      rec.start();
      recorder.current = rec;
      setSeconds(0);
      setRecording(true);
    } catch {
      onError("Microphone is not available. Allow mic access, or upload a file.");
    }
  }

  function stop() {
    recorder.current.stop();
    setRecording(false);
  }

  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <section className="recorder">
      <button
        className={recording ? "mic on" : "mic"}
        disabled={busy}
        onClick={recording ? stop : start}
        aria-label={recording ? "Stop recording" : "Start recording"}
      >
        {working ? <span className="spin" /> : recording ? <Icon name="stop" size={30} /> : <Icon name="mic" size={32} />}
      </button>
      <p className="mic-title">
        {working ? "Writing your visit log…" : recording ? `Recording ${time}. Tap to stop` : "Tap and tell about your visit"}
      </p>
      <p className="hint">Client name · what happened · next step and day</p>
      <label className={"upload" + (busy || recording ? " off" : "")}>
        <Icon name="upload" size={16} /> Upload audio file
        <input
          type="file"
          accept="audio/*,.m4a,.opus"
          disabled={busy || recording}
          onChange={(e) => {
            if (e.target.files[0]) onAudio(e.target.files[0]);
            e.target.value = "";
          }}
        />
      </label>
    </section>
  );
}