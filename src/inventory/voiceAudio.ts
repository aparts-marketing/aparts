// Use the same mono PCM format for Safari MP4 and Chromium WebM recordings.
export async function prepareVoice(blob: Blob): Promise<Blob> {
  if (!/^audio\/(mp4|webm|ogg|x-m4a|aac)(;|$)/i.test(blob.type)) return blob;
  try {
    const rate = 16000;
    const context = new OfflineAudioContext(1, 1, rate);
    const audio = await context.decodeAudioData(await blob.arrayBuffer());
    if (
      !audio.length ||
      audio.sampleRate !== rate ||
      audio.length * 2 + 44 > 1500000
    )
      return blob;
    const pcm = new DataView(new ArrayBuffer(44 + audio.length * 2));
    const tag = (at: number, name: string) => {
      for (let i = 0; i < name.length; i++)
        pcm.setUint8(at + i, name.charCodeAt(i));
    };
    tag(0, "RIFF");
    pcm.setUint32(4, pcm.byteLength - 8, true);
    tag(8, "WAVEfmt ");
    pcm.setUint32(16, 16, true);
    pcm.setUint16(20, 1, true);
    pcm.setUint16(22, 1, true);
    pcm.setUint32(24, rate, true);
    pcm.setUint32(28, rate * 2, true);
    pcm.setUint16(32, 2, true);
    pcm.setUint16(34, 16, true);
    tag(36, "data");
    pcm.setUint32(40, pcm.byteLength - 44, true);
    const channels = Array.from({ length: audio.numberOfChannels }, (_, i) =>
      audio.getChannelData(i),
    );
    for (let i = 0; i < audio.length; i++) {
      let sample = 0;
      for (const channel of channels) sample += channel[i];
      pcm.setInt16(
        44 + i * 2,
        Math.round(32767 * Math.max(-1, Math.min(1, sample / channels.length))),
        true,
      );
    }
    return new Blob([pcm.buffer], { type: "audio/wav" });
  } catch {
    // Some browsers record formats they cannot decode through Web Audio.
    return blob;
  }
}

export function voiceError(status: number, code?: string) {
  const messages: Record<number, string> = {
    401: "Session expired. Sign in again to send voice notes.",
    403: "Voice access denied. Check your active shop profile.",
    409: "Voice provider changed. Reopen Product chat before recording.",
    413: "Audio upload incomplete or too large. Record a shorter note.",
    415: "Unsupported audio format. Try recording with the microphone.",
    422: "No speech detected. Check playback and record again.",
    429: "Voice service limit reached. Try later or type the details.",
  };
  if (messages[status]) return messages[status];
  if (code === "google_access")
    return "Google denied access. Check the Gemini API key and project.";
  if (code === "google_model")
    return "Gemini model unavailable. Check model access.";
  if (code === "google")
    return "Gemini could not read this note. Retry or type the details.";
  if (code === "settings")
    return "Voice setup missing. Check the Cloudflare build settings.";
  if (code === "binding")
    return "Workers AI is not connected. Check the AI binding.";
  if (code === "auth") return "Cannot verify your shop session. Retry shortly.";
  if (code === "inference")
    return "Workers AI could not transcribe this note. Try a shorter recording.";
  return (
    "Voice service unavailable (" + status + "). Retry or type the details."
  );
}
