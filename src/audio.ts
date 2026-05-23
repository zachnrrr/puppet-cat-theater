/**
 * Interface representing the shared client-side TTS Audio Player.
 */
export interface TTSAudioPlayer {
  startStream: (onStart: () => void, onEnd: () => void) => void;
  appendChunk: (b64: string) => void;
  endStream: () => void;
  playFallback: (text: string, onStart: () => void, onEnd: () => void) => void;
  stopAll: () => void;
}

/**
 * Creates a MediaSource and SpeechSynthesis based player that handles base64 MP3 streaming on the fly
 * and plays audio through a shared Web Audio Context.
 */
export function createAudioPlayer(audioContext: AudioContext): TTSAudioPlayer {
  let audioEl = document.getElementById("whiskers-tts-audio") as HTMLAudioElement | null;

  if (!audioEl) {
    audioEl = document.createElement("audio");
    audioEl.id = "whiskers-tts-audio";
    audioEl.crossOrigin = "anonymous";
    audioEl.style.display = "none";
    document.body.appendChild(audioEl);

    // Pipe the HTMLMediaElement into the shared AudioContext destination
    try {
      const sourceNode = audioContext.createMediaElementSource(audioEl);
      sourceNode.connect(audioContext.destination);
    } catch (e) {
      console.warn(
        "Failed connecting audio element to AudioContext (might be already connected):",
        e,
      );
    }
  }

  let mediaSource: MediaSource | null = null;
  let sourceBuffer: SourceBuffer | null = null;
  let chunkQueue: Uint8Array[] = [];
  let isStreamEnding = false;

  let currentOnStart: (() => void) | null = null;
  let currentOnEnd: (() => void) | null = null;

  // 1. Converts Base64 to standard Uint8Array binary buffers
  const base64ToUint8Array = (base64: string): Uint8Array => {
    const raw = window.atob(base64);
    const uint8 = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
      uint8[i] = raw.charCodeAt(i);
    }
    return uint8;
  };

  // Helper to process queued chunks into the MediaSource buffer
  const processQueue = () => {
    if (!sourceBuffer || sourceBuffer.updating || chunkQueue.length === 0) {
      if (sourceBuffer && !sourceBuffer.updating && chunkQueue.length === 0 && isStreamEnding) {
        // Complete the stream once all chunks are appended
        try {
          if (mediaSource && mediaSource.readyState === "open") {
            mediaSource.endOfStream();
          }
        } catch (e) {
          console.error("Failed ending media source stream:", e);
        }
      }
      return;
    }

    const chunk = chunkQueue.shift();
    if (chunk) {
      try {
        sourceBuffer.appendBuffer(chunk as any);
      } catch (e) {
        console.error("Failed appending buffer to MediaSource sourceBuffer:", e);
      }
    }
  };

  const startStream = (onStart: () => void, onEnd: () => void) => {
    stopAll(); // Clear previous sessions

    currentOnStart = onStart;
    currentOnEnd = onEnd;
    isStreamEnding = false;
    chunkQueue = [];

    mediaSource = new MediaSource();
    audioEl!.src = URL.createObjectURL(mediaSource);

    // Bind playback listeners
    audioEl!.onplaying = () => {
      if (currentOnStart) {
        currentOnStart();
        currentOnStart = null; // Fire once per session
      }
    };

    audioEl!.onended = () => {
      if (currentOnEnd) {
        currentOnEnd();
        currentOnEnd = null;
      }
    };

    mediaSource.addEventListener("sourceopen", () => {
      try {
        sourceBuffer = mediaSource!.addSourceBuffer("audio/mpeg");
        sourceBuffer.addEventListener("updateend", () => {
          processQueue();
        });

        sourceBuffer.addEventListener("error", (e) => {
          console.error("MediaSource sourceBuffer error:", e);
        });
      } catch (e) {
        console.error("Failed adding SourceBuffer to MediaSource:", e);
      }
    });
  };

  const appendChunk = (b64: string) => {
    const binary = base64ToUint8Array(b64);
    chunkQueue.push(binary);

    // Trigger process loop
    processQueue();

    // Force audio element playback if not already playing
    if (audioEl && audioEl.paused) {
      audioEl.play().catch((err) => {
        // Suppress autoplay policy warnings
        if (err.name !== "NotAllowedError") {
          console.warn("Failed starting audio playback:", err);
        }
      });
    }
  };

  const endStream = () => {
    isStreamEnding = true;
    processQueue();
  };

  // 2. Fallback SpeechSynthesis Utterance (browser native)
  const playFallback = (text: string, onStart: () => void, onEnd: () => void) => {
    stopAll();

    const utterance = new SpeechSynthesisUtterance(text);

    // Custom voice tuning to give Whiskers a high-pitched, haughty co-star sound
    utterance.pitch = 1.38;
    utterance.rate = 0.88;

    // Pick a high-quality female English voice if available in the browser voice list
    const voices = window.speechSynthesis.getVoices();
    const premiumVoice =
      voices.find(
        (v) =>
          (v.name.includes("Google") ||
            v.name.includes("Natural") ||
            v.name.includes("Samantha")) &&
          v.lang.startsWith("en"),
      ) || voices.find((v) => v.lang.startsWith("en"));

    if (premiumVoice) {
      utterance.voice = premiumVoice;
    }

    utterance.onstart = () => {
      onStart();
    };

    utterance.onend = () => {
      onEnd();
    };

    utterance.onerror = (e) => {
      console.warn("SpeechSynthesis playback failed:", e);
      onEnd();
    };

    window.speechSynthesis.speak(utterance);
  };

  const stopAll = () => {
    // Clear speechSynthesis
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    // Halt HTML audio element
    if (audioEl) {
      audioEl.pause();
      audioEl.currentTime = 0;
      audioEl.onplaying = null;
      audioEl.onended = null;
      try {
        audioEl.src = "";
      } catch {
        // ignore
      }
    }

    mediaSource = null;
    sourceBuffer = null;
    chunkQueue = [];
    isStreamEnding = false;
    currentOnStart = null;
    currentOnEnd = null;
  };

  return {
    startStream,
    appendChunk,
    endStream,
    playFallback,
    stopAll,
  };
}
