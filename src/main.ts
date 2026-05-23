import * as THREE from "three";
import { createStage } from "./cat-stage";
import { buildCat } from "./cat-model";
import { startHandTracking, Landmark } from "./landmarks";
import { createUserController } from "./user-controller";
import { startListening } from "./speech";
import { createHUD } from "./hud";
import { initBrain } from "./brain";
import { isFist, isPeaceSign, isPointing } from "./user-gesture";
import { createAiController } from "./ai-controller";
import { createAudioPlayer } from "./audio";
import { setupLandingAndCurtains } from "./landing";
import { initAssetLab } from "./assetlab";

console.log("🐱 ready");

document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("stage") as HTMLCanvasElement | null;
  const video = document.getElementById("cam") as HTMLVideoElement | null;

  if (!canvas) {
    console.error("Canvas element #stage not found!");
    return;
  }
  if (!video) {
    console.error("Video element #cam not found!");
    return;
  }

  // 1. Create the Stage
  const stage = createStage(canvas);

  // 2. Spawn User Cat "Mochi" (Black & White Tuxedo, Stage Left)
  const mochi = buildCat({
    furColor: 0x222222,
    name: "Mochi",
  });
  mochi.position.set(-0.85, 0.02, 0);
  mochi.rotation.y = Math.PI / 5.5; // Turn slightly inward
  stage.scene.add(mochi);

  // 3. Spawn AI Cat "Whiskers" (Orange Tabby, Stage Right)
  const whiskers = buildCat({
    furColor: 0xed8a3e,
    name: "Whiskers",
  });
  whiskers.position.set(0.85, 0.02, 0);
  whiskers.rotation.y = -Math.PI / 5.5; // Turn slightly inward
  stage.scene.add(whiskers);

  // 4. Instantiate the HUD controller
  const hud = createHUD(stage.camera);

  // 4.5 Initialize the interactive Asset Lab dev panel
  initAssetLab(stage.scene);

  // 5. Instantiate the smoothed controller to drive Mochi
  const userController = createUserController(mochi);

  // 6. Instantiate the AI co-star controller for Whiskers
  const aiController = createAiController(whiskers);

  // 6.5 Initialize the TTS audio player and context
  const audioCtx = window.AudioContext || (window as any).webkitAudioContext;
  const audioContext = new audioCtx();
  const audioPlayer = createAudioPlayer(audioContext);

  // Resume AudioContext if suspended (browser security policy)
  document.body.addEventListener(
    "click",
    () => {
      if (audioContext && audioContext.state === "suspended") {
        audioContext.resume().then(() => {
          console.log("[audio] AudioContext resumed successfully on click");
        });
      }
    },
    { once: true },
  );

  let currentAiText = "";

  // 7. Connect and initialize backend WebSocket co-star brain
  const brain = initBrain(
    mochi,
    whiskers,
    (action) => {
      // Let the AI controller handle coordinates, gazes, mouth wiggles, and emotes
      aiController.applyAction(action);

      // If Whiskers is saying something, prepare the audio player & current text
      if (action.say) {
        currentAiText = action.say;
        audioPlayer.startStream(
          () => {
            // onStart: triggers speech bubble and jaw wiggling
            hud.showBubble("whiskers", currentAiText, 999999); // Use large timeout to manually control visibility
            aiController.startTalking();
          },
          () => {
            // onEnd: hides the bubble and stops jaw wiggling
            hud.hideBubble("whiskers");
            aiController.stopTalking();
          },
        );
      }
    },
    (message) => {
      // Process incoming TTS socket messages
      if (message.type === "tts_chunk") {
        audioPlayer.appendChunk(message.b64);
      } else if (message.type === "tts_end") {
        audioPlayer.endStream();
      } else if (message.type === "tts_fallback") {
        console.log("[main] Received fallback TTS:", message.text);
        audioPlayer.playFallback(
          message.text,
          () => {
            // onStart: triggers speech bubble and jaw wiggling
            hud.showBubble("whiskers", message.text, 999999);
            aiController.startTalking();
          },
          () => {
            // onEnd: hides the bubble and stops jaw wiggling
            hud.hideBubble("whiskers");
            aiController.stopTalking();
          },
        );
      }
    },
  );

  // Expose acceptance sequence globally on window
  (window as any).testWhiskersSequence = () => {
    console.log("Starting acceptance sequence: tail_flick → meow → slow_blink");
    aiController.queueEmote("tail_flick");
    aiController.queueEmote("meow");
    aiController.queueEmote("slow_blink");
  };

  // 8. Connect and initialize webcam hand-tracking
  let latestLandmarks: Landmark[] | null = null;
  let isWebcamActive = false;
  let currentGesture = "none";

  const statusBadge = document.getElementById("setup-status");
  const dialogueText = document.querySelector(".dialogue-text");

  const setStatus = (type: "init" | "searching" | "active" | "denied", detailMsg?: string) => {
    if (!statusBadge) return;
    const dot = statusBadge.querySelector(".status-dot") as HTMLSpanElement | null;
    const text = statusBadge.querySelector("span:not(.status-dot)") as HTMLSpanElement | null;

    if (type === "init") {
      if (dot) {
        dot.style.backgroundColor = "#ffbc5e";
        dot.style.boxShadow = "0 0 12px #ffbc5e";
      }
      if (text) text.textContent = "Starting Camera...";
    } else if (type === "searching") {
      if (dot) {
        dot.style.backgroundColor = "#ffbc5e";
        dot.style.boxShadow = "0 0 12px #ffbc5e";
      }
      if (text) text.textContent = "Searching hand... 🔍";
      if (dialogueText && !detailMsg) {
        dialogueText.textContent =
          "Camera active. Place your hand in front of the lens so Mochi can copy you!";
      }
    } else if (type === "active") {
      if (dot) {
        dot.style.backgroundColor = "#5effa0";
        dot.style.boxShadow = "0 0 12px #5effa0";
      }
      if (text) text.textContent = "Tracking Active 🐱";
    } else if (type === "denied") {
      if (dot) {
        dot.style.backgroundColor = "#ff5e5e";
        dot.style.boxShadow = "0 0 12px #ff5e5e";
      }
      if (text) text.textContent = "Webcam Blocked ⚠️";
      if (dialogueText) {
        dialogueText.textContent =
          detailMsg ||
          "Camera access denied. Please click the lock icon in the URL bar to allow camera access.";
      }
    }
  };

  // 9. Initialize Speech-to-Text (STT) wrapping SpeechRecognition
  let talkTimer = 0; // wiggles Mochi jaw when > 0

  setupLandingAndCurtains(() => {
    // Request webcam media access
    navigator.mediaDevices
      .getUserMedia({
        video: {
          width: 640,
          height: 480,
          facingMode: "user",
        },
        audio: false,
      })
      .then((stream) => {
        isWebcamActive = true;
        video.srcObject = stream;
        video.play();

        setStatus("searching");

        // Bootstrap real-time landmark tracking
        startHandTracking(video, (landmarks) => {
          latestLandmarks = landmarks;

          // Classify active hand gestures to sync states with the co-star
          if (landmarks) {
            if (isFist(landmarks)) currentGesture = "fist";
            else if (isPeaceSign(landmarks)) currentGesture = "peace";
            else if (isPointing(landmarks)) currentGesture = "pointing";
            else currentGesture = "open_hand";
          } else {
            currentGesture = "none";
          }

          // Package coordinates and send over WebSocket
          brain.sendState("", currentGesture, false);
        });
      })
      .catch((error) => {
        console.error("Camera connection rejected:", error);
        setStatus(
          "denied",
          `Camera access rejected: ${error.message || error}. Running in simulator mode.`,
        );
      });

    startListening({
      onPartial: (text) => {
        hud.setTranscript(text, "");
      },
      onFinal: (text) => {
        console.log("Speech Utterance Final:", text);
        hud.setTranscript("", text);
        hud.showBubble("mochi", text, 3500);

        // Trigger Mochi jaw wiggling
        talkTimer = 3.2;

        // Force immediate socket update to trigger Whiskers' reaction
        brain.sendState(text, currentGesture, true);
      },
      onError: (err) => {
        if (err !== "no-speech" && err !== "unsupported") {
          console.warn("STT Alert Status:", err);
        }
      },
    });
  });

  // Clock for delta time and elapsed time tracking
  const clock = new THREE.Clock();

  // Rig Blinking State trackers for Mochi (when tracking is lost) and Whiskers (when no slow_blink active)
  interface BlinkState {
    timer: number;
    duration: number;
    isBlinking: boolean;
    nextBlinkTime: number;
  }

  const mochiBlink: BlinkState = {
    timer: 0,
    duration: 0.12,
    isBlinking: false,
    nextBlinkTime: 2 + Math.random() * 4,
  };
  const whiskersBlink: BlinkState = {
    timer: 0,
    duration: 0.12,
    isBlinking: false,
    nextBlinkTime: 2 + Math.random() * 4,
  };

  const updateBlink = (state: BlinkState, rigSetter: (val: number) => void, dt: number) => {
    if (state.isBlinking) {
      state.timer += dt;
      if (state.timer >= state.duration) {
        rigSetter(0); // open eyes
        state.isBlinking = false;
        state.timer = 0;
        state.nextBlinkTime = 2.5 + Math.random() * 3.5;
      } else {
        const half = state.duration / 2;
        const progress =
          state.timer < half ? state.timer / half : 1.0 - (state.timer - half) / half;
        rigSetter(progress);
      }
    } else {
      state.nextBlinkTime -= dt;
      if (state.nextBlinkTime <= 0) {
        state.isBlinking = true;
        state.timer = 0;
      }
    }
  };

  // 10. Main Animation Loop
  const animate = () => {
    requestAnimationFrame(animate);

    const dt = clock.getDelta();
    const elapsed = clock.getElapsedTime();

    // Limit delta time to prevent physics anomalies on frame lag
    const clampedDt = Math.min(dt, 0.1);

    // Update Stage dynamics (pulsing golden spotlight)
    stage.update(clampedDt);

    // Update user controller driving Mochi (dampings, gestures, fallbacks)
    userController.update(latestLandmarks, clampedDt);

    const isTracking = userController.isTracking();
    if (isWebcamActive) {
      setStatus(isTracking ? "active" : "searching");
    }

    // Update Whiskers AI state machine animations (move, look_at, say, emotes)
    aiController.update(clampedDt);

    // Update HUD projected bubbles, FPS calculation, and mic wiggles
    hud.update(clampedDt, isTracking, mochi, whiskers);

    // If Mochi is speaking (talkTimer > 0), override mouth rigs
    if (talkTimer > 0) {
      talkTimer -= clampedDt;
      const speakWiggle = (Math.sin(elapsed * 25) * 0.5 + 0.5) * 0.8;
      mochi.userData.rig.setMouthOpen(speakWiggle);
    }

    // Update Whiskers' standard behaviors only when no active emote is running
    const isAiEmoting = aiController.isEmoteActive();

    // Update tails Verlet physics every frame
    const activeEmote = aiController.getActiveEmote();
    const isAiFlicking = activeEmote === "tail_flick";
    whiskers.userData.rig.updateTailDynamics(clampedDt, aiController.isTalking(), isAiFlicking);

    // Mochi's tail is wagging if Mochi is talking or moving (hand is active)
    const isMochiWagging = talkTimer > 0 || isTracking;
    mochi.userData.rig.updateTailDynamics(clampedDt, isMochiWagging, false);

    // Whiskers organic blink
    if (!isAiEmoting || activeEmote !== "slow_blink") {
      updateBlink(whiskersBlink, whiskers.userData.rig.setBlink, clampedDt);
    }

    // Mochi organic blink when tracking is lost
    if (!isTracking) {
      updateBlink(mochiBlink, mochi.userData.rig.setBlink, clampedDt);
    }

    // Subtle idle breathing and head-sway for immersive realism
    const breath = Math.sin(elapsed * 2.2) * 0.008;
    const bodyStretch = 1.0 + breath;
    whiskers.body.scale.set(1.0, bodyStretch, 1.0);

    // Node head matching breathing sways
    const headNod = Math.sin(elapsed * 1.8) * 0.01;
    whiskers.head.rotation.x = headNod * 0.8;

    // If Mochi isn't tracked, apply idle sways too
    if (!isTracking) {
      mochi.body.scale.set(1.0, bodyStretch, 1.0);
      mochi.head.rotation.x = headNod;
      mochi.userData.rig.setHeadTilt(Math.sin(elapsed * 0.8) * 0.015);
    } else {
      mochi.body.scale.set(1.0, 1.0, 1.0);
    }

    // Render Scene
    stage.renderer.render(stage.scene, stage.camera);
  };

  // Start loop
  animate();

  // 11. Handle Window Resizing and update projections
  window.addEventListener("resize", () => {
    stage.resize();
    hud.resize();
  });
});
