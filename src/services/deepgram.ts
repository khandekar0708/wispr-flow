export function connectToDeepgram(
  onTranscript: (finalText: string, interimText: string) => void
) {
  const apiKey = import.meta.env.VITE_DEEPGRAM_KEY;

  console.log("ENV KEY =", apiKey);

  const socket = new WebSocket(
    "wss://api.deepgram.com/v1/listen?model=nova-2&punctuate=true&interim_results=true&encoding=linear16&sample_rate=16000&channels=1"
,
    ["token", apiKey]
  );

  socket.onopen = () => {
  console.log("✅ Deepgram socket opened");
};


  let finalText = "";
  let interimText = "";

  socket.onmessage = (event) => {
    const data = JSON.parse(event.data);

    const transcript =
      data.channel?.alternatives?.[0]?.transcript;

    if (!transcript) return;

    if (data.is_final) {
      finalText += transcript + " ";
      interimText = "";
    } else {
      interimText = transcript;
    }

    onTranscript(finalText, interimText);
    console.log("DG DATA:", data);

  };

  socket.onerror = (err) => {
    console.error("Deepgram error", err);
  };

  socket.onclose = () => {
    console.log("Deepgram connection closed");
  };

  return socket;
}
