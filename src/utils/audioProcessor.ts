let audioContext: AudioContext | null = null;
let sourceNode: MediaStreamAudioSourceNode | null = null;
let processorNode: ScriptProcessorNode | null = null;
let micStream: MediaStream | null = null;
let analyser: AnalyserNode | null = null;
let volumeCallback: ((v: number) => void) | null = null;

// Allow UI to receive volume level (0 → 1)
export function setVolumeCallback(cb: (v: number) => void) {
  volumeCallback = cb;
}

// Convert Float32 to 16-bit PCM
export function convertFloat32ToInt16(buffer: Float32Array) {
  const l = buffer.length;
  const buf = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    let s = Math.max(-1, Math.min(1, buffer[i]));
    buf[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return buf.buffer;
}

// Start streaming
export async function startStreaming(socket: WebSocket) {
  if (audioContext) return;

  micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  audioContext = new AudioContext({ sampleRate: 16000 });

  sourceNode = audioContext.createMediaStreamSource(micStream);

  // 🔹 Analyser for waveform / volume
  analyser = audioContext.createAnalyser();
  analyser.fftSize = 2048;

  processorNode = audioContext.createScriptProcessor(4096, 1, 1);

  processorNode.onaudioprocess = (e) => {
    if (socket.readyState !== WebSocket.OPEN) return;

    // Send audio to Deepgram
    const audioData = e.inputBuffer.getChannelData(0);
    socket.send(convertFloat32ToInt16(audioData));

    // 🔹 Volume calculation
    if (analyser && volumeCallback) {
      const data = new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(data);

      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }

      const volume = Math.sqrt(sum / data.length); // 0 → 1
      volumeCallback(volume);
    }
  };

  // 🔗 Connect graph
  sourceNode.connect(analyser);
  analyser.connect(processorNode);
  processorNode.connect(audioContext.destination);
}

// Stop streaming cleanly
export function stopStreaming(socket: WebSocket) {
  if (processorNode) {
    processorNode.disconnect();
    processorNode.onaudioprocess = null;
    processorNode = null;
  }

  if (analyser) {
    analyser.disconnect();
    analyser = null;
  }

  if (sourceNode) {
    sourceNode.disconnect();
    sourceNode = null;
  }

  if (audioContext) {
    audioContext.close();
    audioContext = null;
  }

  if (micStream) {
    micStream.getTracks().forEach((t) => t.stop());
    micStream = null;
  }

  if (socket.readyState === WebSocket.OPEN) {
    socket.close();
  }
}
