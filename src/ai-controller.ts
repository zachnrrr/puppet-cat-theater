import * as THREE from "three";
import { RiggedCat } from "./cat-model";
import { AiAction } from "../server/protocol";

export interface AiController {
  update: (dt: number) => void;
  applyAction: (action: AiAction) => void;
  queueEmote: (emote: string) => void;
  isEmoteActive: () => boolean;
  getActiveEmote: () => string | null;
  startTalking: () => void;
  stopTalking: () => void;
  isTalking: () => boolean;
}

/**
 * Creates an AI animation and behavioral controller to drive Whiskers (the co-star AI cat).
 * Exposes a serial queue for executing complex procedural animations without overlap.
 */
export function createAiController(cat: RiggedCat): AiController {
  const rig = cat.userData.rig;

  // Cache baseline parameters
  const basePos = new THREE.Vector3().copy(cat.position);
  const baseHeadPos = new THREE.Vector3().copy(cat.head.position);

  const basePawL_Y = cat.pawL.position.y;
  const basePawR_Y = cat.pawR.position.y;
  const basePawL_RX = cat.pawL.rotation.x;
  const basePawR_RX = cat.pawR.rotation.x;

  // 1. Serially Queued Emotes states
  const emoteQueue: string[] = [];
  let activeEmote: string | null = null;
  let emoteTime = 0;
  let emoteDuration = 0;

  // 2. Dialogue speaking states
  let isSpeaking = false;

  // 3. Positional Tweening states (move)
  let isMoving = false;
  let moveTime = 0;
  const moveDuration = 0.6; // Tween over 0.6 seconds
  const startPos = new THREE.Vector3();
  const endPos = new THREE.Vector3();

  // 4. Head Gaze states (look_at)
  let targetHeadRotY = -Math.PI / 5.5; // Default looking slightly inward
  let targetHeadRotX = 0;
  let smoothedHeadRotY = -Math.PI / 5.5;
  let smoothedHeadRotX = 0;

  // Accumulator for continuous time loops
  let localTime = 0;

  const queueEmote = (emote: string) => {
    emoteQueue.push(emote);
  };

  const isEmoteActive = () => activeEmote !== null || emoteQueue.length > 0;

  /**
   * Translates incoming AiAction commands into corresponding tween schedules and queue pushes.
   */
  const applyAction = (action: AiAction) => {
    // A. Trigger Speech Chatters (say)
    if (action.say) {
      // Mouth wiggles are now decoupled and controlled explicitly by AudioPlayer start/end events
    }

    // B. Queue Physical Emotes
    if (action.emote) {
      queueEmote(action.emote);
    }

    // C. Tween Stage positions (move dx/dy)
    if (action.move) {
      isMoving = true;
      moveTime = 0;
      startPos.copy(cat.position);
      endPos.set(basePos.x + (action.move.dx || 0), basePos.y + (action.move.dy || 0), basePos.z);
    }

    // D. Rotate gaze angles (look_at)
    if (action.look_at) {
      if (action.look_at === "user") {
        // Face inward towards stage left (Mochi)
        targetHeadRotY = -Math.PI / 5;
        targetHeadRotX = 0.05;
      } else if (action.look_at === "camera") {
        // Face forward straight ahead
        targetHeadRotY = 0;
        targetHeadRotX = 0;
      } else if (action.look_at === "away") {
        // Look up/outwards to stage right
        targetHeadRotY = Math.PI / 5.5;
        targetHeadRotX = -0.05;
      }
    }
  };

  /**
   * Drives procedural rigs frame-by-frame.
   */
  const update = (dt: number) => {
    localTime += dt;

    // A. Smoothly interpolate gaze (look_at)
    smoothedHeadRotY += (targetHeadRotY - smoothedHeadRotY) * 0.15;
    smoothedHeadRotX += (targetHeadRotX - smoothedHeadRotX) * 0.15;
    cat.head.rotation.y = smoothedHeadRotY;
    cat.head.rotation.x = smoothedHeadRotX;

    // B. Animate linear movement coordinates (move)
    if (isMoving) {
      moveTime += dt;
      const progress = Math.min(1.0, moveTime / moveDuration);

      // Apply smooth sine ease-in-out curve
      const t = Math.sin((progress * Math.PI) / 2);
      cat.position.lerpVectors(startPos, endPos, t);

      if (progress >= 1.0) {
        isMoving = false;
      }
    }

    // C. Wiggle mouth for speech wiggles (say)
    if (isSpeaking) {
      // rapid mouth opening/closing
      const speakWiggle = (Math.sin(localTime * 28) * 0.5 + 0.5) * 0.75;
      rig.setMouthOpen(speakWiggle);
    }

    // D. Process the serial Emote queue
    if (activeEmote === null && emoteQueue.length > 0) {
      // Pop the next emote from queue
      activeEmote = emoteQueue.shift() || null;
      emoteTime = 0;

      // Assign custom durations for each dynamic emote
      if (activeEmote === "purr") emoteDuration = 2.0;
      else if (activeEmote === "hiss") emoteDuration = 1.0;
      else if (activeEmote === "meow") emoteDuration = 0.8;
      else if (activeEmote === "blep") emoteDuration = 0.8;
      else if (activeEmote === "knead") emoteDuration = 2.0;
      else if (activeEmote === "tail_flick") emoteDuration = 0.7;
      else if (activeEmote === "slow_blink") emoteDuration = 1.5;
      else emoteDuration = 1.0; // default safe duration
    }

    // E. Animate active procedural emotes
    if (activeEmote !== null) {
      emoteTime += dt;
      const progress = Math.min(1.0, emoteTime / emoteDuration);

      if (activeEmote === "purr") {
        // subtle whole-body vibration at 8 Hz
        const vibX = Math.sin(localTime * 16 * Math.PI) * 0.006;
        const vibY = Math.cos(localTime * 16 * Math.PI) * 0.006;

        // Offset cat position
        cat.position.x = (isMoving ? cat.position.x : basePos.x) + vibX;
        cat.position.y = (isMoving ? cat.position.y : basePos.y) + vibY;

        // Subtle dynamic head nods matching the purr
        cat.head.position.y = baseHeadPos.y + Math.sin(localTime * 8 * Math.PI) * 0.003;
      } else if (activeEmote === "hiss") {
        // ears flatten, mouth wide open, tail puffs up
        rig.setEarPerk("both", 0.0); // flat ears
        rig.setMouthOpen(0.95); // open wide

        // Puff up the segments of the tail (scale up 1.4x)
        cat.tail.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.scale.set(1.4, 1.4, 1.4);
          }
        });
      } else if (activeEmote === "meow") {
        // single mouth-open spike + brief head tilt
        const spike = Math.sin(progress * Math.PI); // hump curve
        rig.setMouthOpen(spike * 0.85);
        rig.setHeadTilt(spike * 0.22);
      } else if (activeEmote === "blep") {
        // tongue pink box slides out and back
        if (cat.tongue) {
          // Slide scales up to 1 and back down
          const tongueScale = Math.sin(progress * Math.PI);
          cat.tongue.scale.set(tongueScale, tongueScale, tongueScale);
        }
        // Slightly open mouth to let tongue slip through
        rig.setMouthOpen(0.18);
      } else if (activeEmote === "knead") {
        // alternate bobbing of paws on Y-axis
        const cycle = localTime * 12;
        const bobL = Math.max(0, Math.sin(cycle)) * 0.045;
        const bobR = Math.max(0, Math.sin(cycle + Math.PI)) * 0.045;

        cat.pawL.position.y = basePawL_Y + bobL;
        cat.pawR.position.y = basePawR_Y + bobR;

        // Rotate paws forward matching bobs
        cat.pawL.rotation.x = basePawL_RX + Math.sin(cycle) * 0.22;
        cat.pawR.rotation.x = basePawR_RX + Math.sin(cycle + Math.PI) * 0.22;
      } else if (activeEmote === "tail_flick") {
        // rapid 90 degree tail snap and back
        const snap = Math.sin(progress * Math.PI);
        rig.setTailWag(snap * 1.57); // 1.57 rad = 90 degrees
      } else if (activeEmote === "slow_blink") {
        // 1.5 seconds eye close and open
        const blinkCycle = Math.sin(progress * Math.PI);
        rig.setBlink(blinkCycle);
      }

      // Restore baseline states when emote completes
      if (progress >= 1.0) {
        // Clean resets
        if (activeEmote === "purr") {
          cat.position.copy(isMoving ? endPos : basePos);
          cat.head.position.copy(baseHeadPos);
        } else if (activeEmote === "hiss") {
          rig.setEarPerk("both", 0.6);
          rig.setMouthOpen(0);
          cat.tail.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.scale.set(1.0, 1.0, 1.0);
            }
          });
        } else if (activeEmote === "meow") {
          rig.setMouthOpen(0);
          rig.setHeadTilt(0);
        } else if (activeEmote === "blep") {
          if (cat.tongue) {
            cat.tongue.scale.set(0.0001, 0.0001, 0.0001);
          }
          rig.setMouthOpen(0);
        } else if (activeEmote === "knead") {
          cat.pawL.position.y = basePawL_Y;
          cat.pawR.position.y = basePawR_Y;
          cat.pawL.rotation.x = basePawL_RX;
          cat.pawR.rotation.x = basePawR_RX;
        } else if (activeEmote === "tail_flick") {
          rig.setTailWag(0);
        } else if (activeEmote === "slow_blink") {
          rig.setBlink(0);
        }

        activeEmote = null;
      }
    }
  };

  const startTalking = () => {
    isSpeaking = true;
  };

  const stopTalking = () => {
    isSpeaking = false;
    rig.setMouthOpen(0);
  };

  const getActiveEmote = () => activeEmote;

  const isTalking = () => isSpeaking;

  return {
    update,
    applyAction,
    queueEmote,
    isEmoteActive,
    getActiveEmote,
    startTalking,
    stopTalking,
    isTalking,
  };
}
