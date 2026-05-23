import * as THREE from "three";

export interface HUDController {
  update: (
    dt: number,
    isHandTrackingActive: boolean,
    mochiGroup: THREE.Object3D,
    whiskersGroup: THREE.Object3D,
  ) => void;
  setTranscript: (partial: string, final: string) => void;
  showBubble: (speaker: "mochi" | "whiskers", text: string, durationMs?: number) => void;
  hideBubble: (speaker: "mochi" | "whiskers") => void;
  resize: () => void;
}

/**
 * Creates and manages the immersive HUD overlay for the Virtual Cat Theater.
 */
export function createHUD(camera: THREE.PerspectiveCamera): HUDController {
  const hudContainer = document.getElementById("hud");
  if (!hudContainer) {
    console.error("HUD parent #hud element not found!");
    return {
      update: () => {},
      setTranscript: () => {},
      showBubble: () => {},
      hideBubble: () => {},
      resize: () => {},
    };
  }

  // 1. Inject Styles dynamically for bubbles and badges
  const style = document.createElement("style");
  style.textContent = `
    /* Speech Bubble Styling */
    .speech-bubble {
      position: absolute;
      background: rgba(18, 16, 26, 0.88);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(255, 255, 255, 0.08);
      padding: 0.9rem 1.4rem;
      border-radius: 20px;
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4);
      font-size: 0.98rem;
      font-weight: 500;
      max-width: 250px;
      pointer-events: none;
      color: #f1f0f5;
      opacity: 0;
      transform: translate(-50%, -100%) translateY(15px) scale(0.8);
      transition: opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1),
                  transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.2);
      z-index: 100;
      text-align: center;
      line-height: 1.5;
    }
    
    .speech-bubble.active {
      opacity: 1;
      transform: translate(-50%, -100%) translateY(0) scale(1);
    }
    
    /* Bubble triangle arrow pointer */
    .speech-bubble::after {
      content: '';
      position: absolute;
      bottom: -8px;
      left: 50%;
      transform: translateX(-50%);
      border-width: 8px 8px 0;
      border-style: solid;
      border-color: rgba(18, 16, 26, 0.88) transparent;
      display: block;
      width: 0;
    }

    /* Diagnostics FPS & Tracking Dashboard Badge */
    .diagnostics-badge {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      background: rgba(18, 16, 26, 0.6);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      padding: 0.5rem 1rem;
      border-radius: 50px;
      border: 1px solid rgba(255, 255, 255, 0.08);
      font-size: 0.8rem;
      font-weight: 600;
      color: #9b9aab;
    }

    .diagnostics-container {
      position: absolute;
      top: 5.5rem;
      left: 2rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      pointer-events: none;
    }

    /* Mic Meter Indicator in status badge */
    .mic-indicator {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      margin-left: 0.75rem;
      border-left: 1px solid rgba(255, 255, 255, 0.1);
      padding-left: 0.75rem;
    }

    .mic-icon {
      font-size: 0.9rem;
    }

    .mic-bar-container {
      width: 45px;
      height: 6px;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 3px;
      overflow: hidden;
    }

    .mic-bar-fill {
      width: 0%;
      height: 100%;
      background: linear-gradient(90deg, #ff9e7d, #ff5e97);
      box-shadow: 0 0 8px rgba(255, 94, 151, 0.7);
      border-radius: 3px;
      transition: width 0.06s ease;
    }
  `;
  document.head.appendChild(style);

  // 2. Create Floating Speech Bubble elements
  const bubbleMochi = document.createElement("div");
  bubbleMochi.className = "speech-bubble";
  bubbleMochi.id = "bubble-mochi";
  hudContainer.appendChild(bubbleMochi);

  const bubbleWhiskers = document.createElement("div");
  bubbleWhiskers.className = "speech-bubble";
  bubbleWhiskers.id = "bubble-whiskers";
  hudContainer.appendChild(bubbleWhiskers);

  // 3. Create Diagnostics Container (FPS + Hand Status)
  const diagContainer = document.createElement("div");
  diagContainer.className = "diagnostics-container";
  hudContainer.appendChild(diagContainer);

  const fpsBadge = document.createElement("div");
  fpsBadge.className = "diagnostics-badge";
  fpsBadge.innerHTML = `<span>FPS:</span> <span id="fps-val" style="color:#f1f0f5">--</span>`;
  diagContainer.appendChild(fpsBadge);

  const trackingBadge = document.createElement("div");
  trackingBadge.className = "diagnostics-badge";
  trackingBadge.innerHTML = `<span>Hand:</span> <span id="hand-status-val" style="color:#ffbc5e">Searching...</span>`;
  diagContainer.appendChild(trackingBadge);

  // 4. Inject Mic Meter into existing status-badge
  const statusBadge = document.getElementById("setup-status");
  let micBarFill: HTMLDivElement | null = null;
  if (statusBadge) {
    const micIndicator = document.createElement("div");
    micIndicator.className = "mic-indicator";
    micIndicator.innerHTML = `
      <span class="mic-icon">🎙️</span>
      <div class="mic-bar-container">
        <div class="mic-bar-fill" id="mic-fill"></div>
      </div>
    `;
    statusBadge.appendChild(micIndicator);
    micBarFill = document.getElementById("mic-fill") as HTMLDivElement | null;
  }

  // 5. Audio Context Setup for Microphone levels
  let audioContext: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let audioDataArray: Uint8Array = new Uint8Array(0);

  const initMicAnalyzer = () => {
    navigator.mediaDevices
      .getUserMedia({ audio: true, video: false })
      .then((stream) => {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        audioContext = new AudioCtx();
        const source = audioContext.createMediaStreamSource(stream);

        analyser = audioContext.createAnalyser();
        analyser.fftSize = 128; // Small fft size for fast volume mapping

        source.connect(analyser);
        audioDataArray = new Uint8Array(analyser.frequencyBinCount);

        // Resume AudioContext if suspended (browser security policy)
        document.body.addEventListener(
          "click",
          () => {
            if (audioContext && audioContext.state === "suspended") {
              audioContext.resume();
            }
          },
          { once: true },
        );
      })
      .catch((err) => {
        console.warn("Microphone access declined for volume meter:", err);
      });
  };

  // Attempt mic level connection immediately
  initMicAnalyzer();

  // Speech bubble timing states
  let mochiBubbleActive = false;
  let mochiBubbleTimer = 0;
  let whiskersBubbleActive = false;
  let whiskersBubbleTimer = 0;

  // Diagnostics counters
  let frameCount = 0;
  let fpsTimer = 0;

  // Vector for 3D projections
  const tempV = new THREE.Vector3();

  /**
   * Projects a cat head's 3D position onto 2D viewport coordinates.
   */
  const positionBubbleAboveHead = (
    catGroup: THREE.Object3D,
    bubbleEl: HTMLDivElement,
    isActive: boolean,
  ) => {
    if (!catGroup) return;

    // Get current absolute position of cat body/head
    tempV.setFromMatrixPosition(catGroup.matrixWorld);

    // Add offset to place bubble above the head (cats are roughly y=0.72)
    tempV.y += 0.95;

    // Project 3D vector -> 2D screen space coordinates (-1 to 1)
    tempV.project(camera);

    // Map coordinates (-1..1) to viewport absolute pixels
    const x = (tempV.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-(tempV.y * 0.5) + 0.5) * window.innerHeight;

    // Set styling positioning
    bubbleEl.style.left = `${x}px`;
    bubbleEl.style.top = `${y}px`;

    if (isActive) {
      bubbleEl.classList.add("active");
    } else {
      bubbleEl.classList.remove("active");
    }
  };

  const update = (
    dt: number,
    isHandTrackingActive: boolean,
    mochiGroup: THREE.Object3D,
    whiskersGroup: THREE.Object3D,
  ) => {
    // 1. Calculate FPS
    frameCount++;
    fpsTimer += dt;
    if (fpsTimer >= 1.0) {
      const fpsVal = document.getElementById("fps-val");
      if (fpsVal) {
        fpsVal.textContent = Math.round(frameCount / fpsTimer).toString();
      }
      frameCount = 0;
      fpsTimer = 0;
    }

    // 2. Hand tracking presence status
    const handStatusVal = document.getElementById("hand-status-val");
    if (handStatusVal) {
      if (isHandTrackingActive) {
        handStatusVal.textContent = "Active (copying)";
        handStatusVal.style.color = "#5effa0";
      } else {
        handStatusVal.textContent = "Searching...";
        handStatusVal.style.color = "#ffbc5e";
      }
    }

    // 3. Floating speech bubble timers and projecting coordinates
    if (mochiBubbleActive) {
      mochiBubbleTimer -= dt * 1000;
      if (mochiBubbleTimer <= 0) {
        mochiBubbleActive = false;
      }
    }
    positionBubbleAboveHead(mochiGroup, bubbleMochi, mochiBubbleActive);

    if (whiskersBubbleActive) {
      whiskersBubbleTimer -= dt * 1000;
      if (whiskersBubbleTimer <= 0) {
        whiskersBubbleActive = false;
      }
    }
    positionBubbleAboveHead(whiskersGroup, bubbleWhiskers, whiskersBubbleActive);

    // 4. Compute Microphone RMS volume level and animate indicator
    if (analyser && micBarFill) {
      analyser.getByteTimeDomainData(audioDataArray as any);
      let sum = 0;
      for (let i = 0; i < audioDataArray.length; i++) {
        const val = (audioDataArray[i]! - 128) / 128;
        sum += val * val;
      }
      const rms = Math.sqrt(sum / audioDataArray.length);

      // Scale RMS value for nice glowing visual responses
      const widthPercent = Math.min(100, Math.round(rms * 350));
      micBarFill.style.width = `${widthPercent}%`;
    }
  };

  /**
   * Sets subtitles on the bottom-center dialogue container.
   */
  const setTranscript = (partial: string, final: string) => {
    const dialogueBoxText = document.querySelector(".dialogue-text");
    const speakerEl = document.querySelector(".dialogue-speaker");
    if (!dialogueBoxText) return;

    if (speakerEl) {
      speakerEl.textContent = "You (Mochi)";
    }

    if (final) {
      // final transcript is full white
      dialogueBoxText.innerHTML = `<span style="color: #f1f0f5">${final}</span>`;
    } else if (partial) {
      // partial interim transcript is gray
      dialogueBoxText.innerHTML = `<span style="color: #9b9aab">${partial}</span>`;
    } else {
      // Resting prompt
      dialogueBoxText.innerHTML = `<span style="color: #9b9aab">Speak to begin...</span>`;
    }
  };

  /**
   * Spawns a floating bubble above a cat.
   */
  const showBubble = (speaker: "mochi" | "whiskers", text: string, durationMs = 3000) => {
    if (speaker === "mochi") {
      bubbleMochi.textContent = text;
      mochiBubbleActive = true;
      mochiBubbleTimer = durationMs;
    } else if (speaker === "whiskers") {
      bubbleWhiskers.textContent = text;
      whiskersBubbleActive = true;
      whiskersBubbleTimer = durationMs;
    }
  };

  /**
   * Hides the floating bubble above a cat.
   */
  const hideBubble = (speaker: "mochi" | "whiskers") => {
    if (speaker === "mochi") {
      mochiBubbleActive = false;
      mochiBubbleTimer = 0;
    } else if (speaker === "whiskers") {
      whiskersBubbleActive = false;
      whiskersBubbleTimer = 0;
    }
  };

  const resize = () => {
    // Redraw projected positions when resolution shifts
    bubbleMochi.style.transform = `translate(-50%, -100%) scale(${mochiBubbleActive ? 1 : 0.8})`;
    bubbleWhiskers.style.transform = `translate(-50%, -100%) scale(${whiskersBubbleActive ? 1 : 0.8})`;
  };

  return {
    update,
    setTranscript,
    showBubble,
    hideBubble,
    resize,
  };
}
