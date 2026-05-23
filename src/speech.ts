declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

interface SpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognitionErrorEvent {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: (event: SpeechRecognitionEvent) => void;
  onerror: (event: SpeechRecognitionErrorEvent) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
}

export interface SpeechConfig {
  onPartial: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (error: string) => void;
}

/**
 * Initializes continuous browser-based Speech-to-Text (STT) via the Web Speech API.
 * Emits active transcription results and automatically restarts upon silence.
 */
export function startListening({ onPartial, onFinal, onError }: SpeechConfig): () => void {
  const SpeechConstructor = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechConstructor) {
    const errorMsg = "Web Speech API (SpeechRecognition) is not supported in this browser.";
    console.warn(errorMsg);
    onError("unsupported");
    return () => {};
  }

  let recognition: SpeechRecognitionInstance;
  try {
    recognition = new SpeechConstructor();
  } catch (error) {
    console.error("Failed creating SpeechRecognition instance:", error);
    onError("failed_creation");
    return () => {};
  }

  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = "en-US";

  let isActive = true;

  // Process incoming sound wave segments
  recognition.onresult = (event) => {
    let interimTranscript = "";
    let finalTranscript = "";

    for (let i = event.resultIndex; i < event.results.length; ++i) {
      const result = event.results[i];
      if (result && result[0]) {
        const transcript = result[0].transcript;
        if (result.isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }
    }

    if (finalTranscript.trim()) {
      onFinal(finalTranscript.trim());
    }
    if (interimTranscript.trim()) {
      onPartial(interimTranscript.trim());
    }
  };

  recognition.onerror = (event) => {
    // Suppress console spam for common non-breaking alerts like 'no-speech'
    if (event.error !== "no-speech") {
      console.warn(`Speech recognition alert: ${event.error}`);
    }
    onError(event.error);
  };

  recognition.onend = () => {
    // If the session has not been explicitly halted, restart automatically on dropouts
    if (isActive) {
      try {
        recognition.start();
      } catch {
        // Suppress errors if recognition is already starting or running
      }
    }
  };

  // Kickstart listening session
  try {
    recognition.start();
  } catch (error) {
    console.error("Failed starting SpeechRecognition:", error);
    onError("start_failed");
  }

  // Return destructor method to stop capturing cleanly
  return () => {
    isActive = false;
    try {
      recognition.stop();
    } catch {
      // Session already stopped
    }
  };
}
