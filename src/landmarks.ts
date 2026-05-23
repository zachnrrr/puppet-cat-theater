export interface Landmark {
  x: number;
  y: number;
  z: number;
}

export interface HandResults {
  multiHandLandmarks?: Landmark[][];
}

/**
 * Interface representing the MediaPipe Hands constructor injected globally by CDN.
 */
interface MediaPipeHands {
  setOptions: (options: {
    maxNumHands?: number;
    modelComplexity?: number;
    minDetectionConfidence?: number;
    minTrackingConfidence?: number;
  }) => void;
  onResults: (callback: (results: HandResults) => void) => void;
  send: (input: { image: HTMLVideoElement }) => Promise<void>;
}

declare global {
  interface Window {
    Hands?: new (config: { locateFile: (file: string) => string }) => MediaPipeHands;
  }
}

/**
 * Initializes and starts real-time hand tracking on a webcam video element.
 * Passes the array of 21 tracked landmarks to the onResults callback.
 */
export function startHandTracking(
  videoEl: HTMLVideoElement,
  onResults: (landmarks: Landmark[] | null) => void,
): () => void {
  const HandsConstructor = window.Hands;

  if (!HandsConstructor) {
    console.error("MediaPipe Hands script was not loaded from CDN!");
    onResults(null);
    return () => {};
  }

  // Initialize the locator pointing to the CDN assets
  const hands = new HandsConstructor({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
  });

  // Set required tracking options
  hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.6,
    minTrackingConfidence: 0.6,
  });

  // Listen to results and route first hand's landmarks
  hands.onResults((results) => {
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      onResults(results.multiHandLandmarks[0] || null);
    } else {
      onResults(null); // No hand detected in frame
    }
  });

  let isActive = true;

  // Process frames recursively matching animation ticks
  const processFrame = async () => {
    if (!isActive) return;

    // Check if the video has loaded enough data to process
    if (videoEl.readyState >= 2 && !videoEl.paused) {
      try {
        await hands.send({ image: videoEl });
      } catch (error) {
        console.error("Failed sending frame to MediaPipe Hands:", error);
      }
    }

    requestAnimationFrame(processFrame);
  };

  processFrame();

  // Return a cleanup/stop function
  return () => {
    isActive = false;
  };
}
