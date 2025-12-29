import { useState, useEffect, useRef } from "react";
import { connectToDeepgram } from "./services/deepgram";
import {
  startStreaming,
  stopStreaming,
  setVolumeCallback,
} from "./utils/audioProcessor";
import "./App.css";

function App() {
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [recording, setRecording] = useState(false);

  // Wispr-style transcript states
  const [finalText, setFinalText] = useState("");
  const [interimText, setInterimText] = useState("");

  // 🔥 Waveform volume
  const [volume, setVolume] = useState(0);
  const rafRef = useRef<number | null>(null);

  async function start() {
    if (recording) return;

    const dgSocket = connectToDeepgram((final, interim) => {
      setFinalText(final);
      setInterimText(interim);
    });

    dgSocket.onopen = async () => {
      setVolumeCallback((v) => setVolume(v));
      await startStreaming(dgSocket);
      setSocket(dgSocket);
      setRecording(true);
    };

    setSocket(dgSocket);
  }

  function stop() {
    if (socket) stopStreaming(socket);
    setRecording(false);
    setSocket(null);
    setInterimText("");
    setVolume(0);
  }

  // Push-to-talk (Spacebar)
  useEffect(() => {
    let spacePressed = false;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.code === "Space" && !spacePressed) {
        spacePressed = true;
        start();
      }
    }

    function handleKeyUp(e: KeyboardEvent) {
      if (e.code === "Space" && spacePressed) {
        spacePressed = false;
        stop();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  return (
  <div className="wispr-root">
    <div className={`wispr-card ${recording ? "active" : ""}`}>
      
      {/* Header */}
      <div className="wispr-header">
        <span className="logo">🎙 Wispr Flow</span>
        <span className={`status ${recording ? "on" : ""}`}>
          {recording ? "Listening…" : "Idle"}
        </span>
      </div>

      {/* Transcript */}
      <div className="wispr-text">
        <span className="final-text">{finalText}</span>
        <span className="interim-text">{interimText}</span>
        {recording && <span className="cursor">|</span>}
      </div>

      {/* Waveform */}
      <div className="waveform wispr-wave">
        <div
          className="wave-bar"
          style={{
            transform: `scaleX(${Math.min(1, volume * 4)})`,
            opacity: recording ? 1 : 0.3,
          }}
        />
      </div>

      {/* Controls */}
      <div className="wispr-controls">
        <button
          className={`mic-btn ${recording ? "recording" : ""}`}
          onClick={recording ? stop : start}
        >
          {recording ? "⏹" : "🎙"}
        </button>
        <span className="hint">Hold Space to talk</span>
      </div>
    </div>
  </div>
);

}

export default App;
