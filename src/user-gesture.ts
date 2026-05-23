import { Landmark } from "./landmarks";

/**
 * Calculates Euclidean distance between two 3D landmarks.
 */
export function getDistance(pt1: Landmark, pt2: Landmark): number {
  return Math.hypot(pt1.x - pt2.x, pt1.y - pt2.y, pt1.z - pt2.z);
}

/**
 * Computes a robust reference scale of the hand.
 * Distance between Wrist (0) and Middle Finger MCP (9) represents base scale.
 */
export function getHandSize(lm: Landmark[]): number {
  if (lm.length <= 9) return 0.1;
  const p0 = lm[0];
  const p9 = lm[9];
  if (!p0 || !p9) return 0.1;
  return getDistance(p0, p9) || 0.1;
}

/**
 * Normalized wrist position mapped to [-1..1, -1..1].
 * Inverts Y so that moving the hand higher results in a positive Y coordinate.
 */
export function wristXY(lm: Landmark[]): { x: number; y: number } {
  if (lm.length === 0 || !lm[0]) return { x: 0, y: 0 };
  const wrist = lm[0];
  // Map x (0..1) -> [-1..1]
  const x = (wrist.x - 0.5) * 2;
  // Map y (0..1) -> [-1..1] (invert so up is positive)
  let y = -(wrist.y - 0.5) * 2;
  if (y === 0) y = 0; // Avoid -0 in strict assertions
  return { x, y };
}

/**
 * Determines mouth openness ratio (0..1) based on the distance between
 * Thumb Tip (4) and Index Tip (8), normalized by base hand scale.
 */
export function mouthOpenness(lm: Landmark[]): number {
  if (lm.length <= 8) return 0;
  const t4 = lm[4];
  const t8 = lm[8];
  if (!t4 || !t8) return 0;

  const d = getDistance(t4, t8);
  const handSize = getHandSize(lm);
  const raw = d / handSize;

  // Touch is around 0.28 size, fully open is around 1.05 size
  const openness = (raw - 0.28) / 0.77;
  return Math.max(0, Math.min(1, openness));
}

/**
 * Computes left ear perk ratio (0..1) based on Index extension (MCP 5 to TIP 8).
 */
export function earPerkLeft(lm: Landmark[]): number {
  if (lm.length <= 8) return 0;
  const t5 = lm[5];
  const t8 = lm[8];
  if (!t5 || !t8) return 0;

  const d = getDistance(t5, t8);
  const handSize = getHandSize(lm);
  const raw = d / handSize;

  // Curled is around 0.35 size, fully straight is around 0.88 size
  const perk = (raw - 0.38) / 0.5;
  return Math.max(0, Math.min(1, perk));
}

/**
 * Computes right ear perk ratio (0..1) based on Pinky extension (MCP 17 to TIP 20).
 */
export function earPerkRight(lm: Landmark[]): number {
  if (lm.length <= 20) return 0;
  const t17 = lm[17];
  const t20 = lm[20];
  if (!t17 || !t20) return 0;

  const d = getDistance(t17, t20);
  const handSize = getHandSize(lm);
  const raw = d / handSize;

  // Curled is around 0.30 size, fully straight is around 0.72 size
  const perk = (raw - 0.32) / 0.4;
  return Math.max(0, Math.min(1, perk));
}

/**
 * Computes body bounce pounce scale (0..1) based on Middle Finger Tip height vs Wrist.
 */
export function bodyBounce(lm: Landmark[]): number {
  if (lm.length <= 12) return 0;
  const wrist = lm[0];
  const middleTip = lm[12];
  if (!wrist || !middleTip) return 0;

  const handSize = getHandSize(lm);
  // Y in MediaPipe is top-down (smaller means higher)
  const rawHeight = (wrist.y - middleTip.y) / handSize;

  // Standard vertical hand raises reach around 1.2 handSizes above wrist
  const bounce = (rawHeight - 0.6) / 0.6;
  return Math.max(0, Math.min(1, bounce));
}

/**
 * Computes tail angle in radians based on the wrist roll direction (Wrist 0 to Middle MCP 9).
 */
export function tailAngle(lm: Landmark[]): number {
  if (lm.length <= 9) return 0;
  const wrist = lm[0];
  const mcp9 = lm[9];
  if (!wrist || !mcp9) return 0;

  const dx = mcp9.x - wrist.x;
  const dy = mcp9.y - wrist.y;

  // atan2(dy, dx) returns angle relative to +X.
  // Straight up is -Math.PI / 2. We shift by Math.PI / 2 so straight up is 0.
  const angle = Math.atan2(dy, dx) + Math.PI / 2;

  // Clamp to [-Math.PI / 3, Math.PI / 3] (~60 degrees roll) for safe rigging bounds
  return Math.max(-Math.PI / 3, Math.min(Math.PI / 3, angle));
}

/**
 * Helper to check if a specific finger is curled based on MCP and TIP distance.
 */
function isFingerCurled(
  lm: Landmark[],
  mcpIdx: number,
  tipIdx: number,
  threshold: number,
): boolean {
  if (lm.length <= Math.max(mcpIdx, tipIdx)) return true;
  const mcp = lm[mcpIdx];
  const tip = lm[tipIdx];
  if (!mcp || !tip) return true;
  return getDistance(mcp, tip) < threshold * getHandSize(lm);
}

/**
 * Helper to check if a specific finger is extended.
 */
function isFingerExtended(
  lm: Landmark[],
  mcpIdx: number,
  tipIdx: number,
  threshold: number,
): boolean {
  if (lm.length <= Math.max(mcpIdx, tipIdx)) return false;
  const mcp = lm[mcpIdx];
  const tip = lm[tipIdx];
  if (!mcp || !tip) return false;
  return getDistance(mcp, tip) > threshold * getHandSize(lm);
}

/**
 * Returns true if all fingers (Index, Middle, Ring, Pinky) are curled.
 */
export function isFist(lm: Landmark[]): boolean {
  return (
    isFingerCurled(lm, 5, 8, 0.4) &&
    isFingerCurled(lm, 9, 12, 0.4) &&
    isFingerCurled(lm, 13, 16, 0.4) &&
    isFingerCurled(lm, 17, 20, 0.45)
  );
}

/**
 * Returns true if Index and Middle are extended while Ring and Pinky are curled.
 */
export function isPeaceSign(lm: Landmark[]): boolean {
  return (
    isFingerExtended(lm, 5, 8, 0.72) &&
    isFingerExtended(lm, 9, 12, 0.72) &&
    isFingerCurled(lm, 13, 16, 0.4) &&
    isFingerCurled(lm, 17, 20, 0.4)
  );
}

/**
 * Returns true if only the Index finger is extended.
 */
export function isPointing(lm: Landmark[]): boolean {
  return (
    isFingerExtended(lm, 5, 8, 0.72) &&
    isFingerCurled(lm, 9, 12, 0.4) &&
    isFingerCurled(lm, 13, 16, 0.4) &&
    isFingerCurled(lm, 17, 20, 0.4)
  );
}
