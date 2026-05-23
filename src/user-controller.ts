import { RiggedCat } from "./cat-model";
import { Landmark } from "./landmarks";
import {
  wristXY,
  mouthOpenness,
  earPerkLeft,
  earPerkRight,
  bodyBounce,
  tailAngle,
  isFist,
  isPeaceSign,
} from "./user-gesture";

export interface UserController {
  update: (landmarks: Landmark[] | null, dt: number) => void;
  isTracking: () => boolean;
}

/**
 * Creates a controller to smooth and drive Mochi (the user cat group) in real-time
 * using the landmarks tracking stream.
 */
export function createUserController(catGroup: RiggedCat): UserController {
  const rig = catGroup.userData.rig;

  // Internal smoothed tracking states
  let smoothedMouth = 0;
  let smoothedEarL = 0.6;
  let smoothedEarR = 0.6;
  let smoothedTailAngle = 0;
  let smoothedOffsetX = 0;
  let smoothedOffsetY = 0;
  let smoothedHeadTilt = 0;
  let smoothedBlink = 0;

  let isTrackingActive = false;

  // Travel scaling ranges for screen mapping
  const RANGE_X = 1.3; // Horizontal offset travel limits
  const RANGE_Y = 0.65; // Vertical offset travel limits
  const LERP_FACTOR = 0.25; // Damping factor

  const update = (landmarks: Landmark[] | null, dt: number) => {
    // Target states default to relaxed/neutral resting states
    let targetMouth = 0;
    let targetEarL = 0.6;
    let targetEarR = 0.6;
    let targetTailAngle = 0;
    let targetOffsetX = 0;
    let targetOffsetY = 0;
    let targetHeadTilt = 0;
    let targetBlink = 0;

    if (landmarks && landmarks.length > 0) {
      isTrackingActive = true;

      // 1. Position tracking (Wrist)
      const pos = wristXY(landmarks);
      // Mirror X coordinates horizontally so movement feels natural like a mirror
      targetOffsetX = -pos.x * RANGE_X;

      // Vertical offset mapping using body bounce calculations
      const bounce = bodyBounce(landmarks);
      targetOffsetY = (pos.y + bounce * 0.5) * RANGE_Y;

      // 2. Snout Mouth Openness
      targetMouth = mouthOpenness(landmarks);

      // 3. Ear Perks
      // If Peace Sign is active, perk both ears instantly!
      if (isPeaceSign(landmarks)) {
        targetEarL = 1.0;
        targetEarR = 1.0;
      } else {
        targetEarL = earPerkLeft(landmarks);
        targetEarR = earPerkRight(landmarks);
      }

      // 4. Tail Swish & Head Tilt
      const rollAngle = tailAngle(landmarks);
      targetTailAngle = rollAngle * 1.5;
      // Tilt head matching hand roll rotation (inverted for mirror effect)
      targetHeadTilt = -rollAngle * 0.7;

      // 5. Special gestural blink: Closing fist closes Mochi's eyes!
      if (isFist(landmarks)) {
        targetBlink = 1.0;
      } else {
        targetBlink = 0;
      }
    } else {
      isTrackingActive = false;
      // Drift slowly back to resting idle configurations when tracking is lost
      targetMouth = 0;
      targetEarL = 0.6;
      targetEarR = 0.6;
      targetTailAngle = 0;
      targetOffsetX = 0;
      targetOffsetY = 0;
      targetHeadTilt = 0;
      targetBlink = 0;
    }

    // Apply linear interpolation damping (0.25 lerp factor)
    // Frame-rate safety check
    const speedBlend = Math.min(1.0, LERP_FACTOR * (dt * 60));

    smoothedMouth += (targetMouth - smoothedMouth) * speedBlend;
    smoothedEarL += (targetEarL - smoothedEarL) * speedBlend;
    smoothedEarR += (targetEarR - smoothedEarR) * speedBlend;
    smoothedTailAngle += (targetTailAngle - smoothedTailAngle) * speedBlend;
    smoothedOffsetX += (targetOffsetX - smoothedOffsetX) * speedBlend;
    smoothedOffsetY += (targetOffsetY - smoothedOffsetY) * speedBlend;
    smoothedHeadTilt += (targetHeadTilt - smoothedHeadTilt) * speedBlend;
    smoothedBlink += (targetBlink - smoothedBlink) * speedBlend;

    // Apply smoothed results to Mochi's Three.js rig setters
    rig.setMouthOpen(smoothedMouth);
    rig.setEarPerk("left", smoothedEarL);
    rig.setEarPerk("right", smoothedEarR);
    rig.setTailWag(smoothedTailAngle);
    rig.setBodyOffset(smoothedOffsetX, smoothedOffsetY);
    rig.setHeadTilt(smoothedHeadTilt);

    // Apply gestural blink if tracking, otherwise let main.ts handle natural blinking
    if (landmarks && landmarks.length > 0) {
      rig.setBlink(smoothedBlink);
    }
  };

  const isTracking = () => isTrackingActive;

  return {
    update,
    isTracking,
  };
}
