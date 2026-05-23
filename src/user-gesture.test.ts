import { expect, test, describe } from "bun:test";
import { Landmark } from "./landmarks";
import {
  getDistance,
  getHandSize,
  wristXY,
  mouthOpenness,
  earPerkLeft,
  earPerkRight,
  bodyBounce,
  tailAngle,
  isFist,
  isPeaceSign,
  isPointing,
} from "./user-gesture";

// Helper to generate a baseline flat landmark array where all 21 points are initialized at origin
function createBaseLandmarks(): Landmark[] {
  const lm: Landmark[] = [];
  for (let i = 0; i < 21; i++) {
    lm.push({ x: 0.5, y: 0.5, z: 0 });
  }
  return lm;
}

describe("User Gesture Math Utilities", () => {
  test("getDistance computes Euclidean distance correctly", () => {
    const pt1 = { x: 0, y: 0, z: 0 };
    const pt2 = { x: 3, y: 4, z: 0 };
    expect(getDistance(pt1, pt2)).toBe(5);
  });

  test("getHandSize computes distance between Wrist (0) and Middle MCP (9)", () => {
    const lm = createBaseLandmarks();
    lm[0] = { x: 0.5, y: 0.8, z: 0 }; // Wrist
    lm[9] = { x: 0.5, y: 0.5, z: 0 }; // Middle MCP
    expect(getHandSize(lm)).toBeCloseTo(0.3);
  });

  test("wristXY scales coordinates to [-1..1, -1..1] with inverted Y", () => {
    const lm = createBaseLandmarks();
    // Center: x=0.5, y=0.5 -> should be 0, 0
    lm[0] = { x: 0.5, y: 0.5, z: 0 };
    expect(wristXY(lm)).toEqual({ x: 0, y: 0 });

    // Top-right: x=1.0, y=0.0 -> should be 1.0, 1.0 (inverted y)
    lm[0] = { x: 1.0, y: 0.0, z: 0 };
    expect(wristXY(lm)).toEqual({ x: 1, y: 1 });

    // Bottom-left: x=0.0, y=1.0 -> should be -1.0, -1.0 (inverted y)
    lm[0] = { x: 0.0, y: 1.0, z: 0 };
    expect(wristXY(lm)).toEqual({ x: -1, y: -1 });
  });

  test("mouthOpenness maps thumb (4) and index (8) tips spacing", () => {
    const lm = createBaseLandmarks();
    lm[0] = { x: 0.5, y: 0.8, z: 0 }; // Wrist
    lm[9] = { x: 0.5, y: 0.5, z: 0 }; // Middle MCP (handSize = 0.3)

    // Closed mouth (tips touching / very close)
    lm[4] = { x: 0.5, y: 0.5, z: 0 };
    lm[8] = { x: 0.5, y: 0.51, z: 0 };
    expect(mouthOpenness(lm)).toBe(0);

    // Wide open mouth (tips far apart)
    lm[4] = { x: 0.1, y: 0.5, z: 0 };
    lm[8] = { x: 0.5, y: 0.5, z: 0 }; // dist = 0.4. raw = 0.4/0.3 = 1.33
    expect(mouthOpenness(lm)).toBe(1);
  });

  test("earPerkLeft maps index tip (8) extension from MCP (5)", () => {
    const lm = createBaseLandmarks();
    lm[0] = { x: 0.5, y: 0.8, z: 0 }; // Wrist
    lm[9] = { x: 0.5, y: 0.5, z: 0 }; // Middle MCP (handSize = 0.3)

    // Curled index
    lm[5] = { x: 0.45, y: 0.5, z: 0 };
    lm[8] = { x: 0.45, y: 0.52, z: 0 }; // dist = 0.02. raw = 0.02 / 0.3 = 0.06
    expect(earPerkLeft(lm)).toBe(0);

    // Extended index
    lm[5] = { x: 0.45, y: 0.5, z: 0 };
    lm[8] = { x: 0.45, y: 0.2, z: 0 }; // dist = 0.3. raw = 0.3 / 0.3 = 1.0
    expect(earPerkLeft(lm)).toBe(1);
  });

  test("earPerkRight maps pinky tip (20) extension from MCP (17)", () => {
    const lm = createBaseLandmarks();
    lm[0] = { x: 0.5, y: 0.8, z: 0 }; // Wrist
    lm[9] = { x: 0.5, y: 0.5, z: 0 }; // Middle MCP (handSize = 0.3)

    // Curled pinky
    lm[17] = { x: 0.55, y: 0.5, z: 0 };
    lm[20] = { x: 0.55, y: 0.51, z: 0 };
    expect(earPerkRight(lm)).toBe(0);

    // Extended pinky
    lm[17] = { x: 0.55, y: 0.5, z: 0 };
    lm[20] = { x: 0.55, y: 0.25, z: 0 }; // dist = 0.25. raw = 0.25 / 0.3 = 0.83
    expect(earPerkRight(lm)).toBe(1);
  });

  test("bodyBounce registers middle finger tip (12) height relative to wrist (0)", () => {
    const lm = createBaseLandmarks();
    lm[0] = { x: 0.5, y: 0.8, z: 0 }; // Wrist
    lm[9] = { x: 0.5, y: 0.5, z: 0 }; // Middle MCP (handSize = 0.3)

    // Hand lowered / finger down
    lm[12] = { x: 0.5, y: 0.7, z: 0 }; // rawHeight = (0.8 - 0.7)/0.3 = 0.33
    expect(bodyBounce(lm)).toBe(0);

    // Hand upright / finger high
    lm[12] = { x: 0.5, y: 0.35, z: 0 }; // rawHeight = (0.8 - 0.35)/0.3 = 1.5
    expect(bodyBounce(lm)).toBe(1);
  });

  test("tailAngle calculates wrist roll vector angle", () => {
    const lm = createBaseLandmarks();
    // Straight up: wrist at (0.5, 0.8), middle MCP at (0.5, 0.5)
    // dx = 0, dy = -0.3. atan2(-0.3, 0) = -Math.PI / 2.
    // angle = -Math.PI/2 + Math.PI/2 = 0
    lm[0] = { x: 0.5, y: 0.8, z: 0 };
    lm[9] = { x: 0.5, y: 0.5, z: 0 };
    expect(tailAngle(lm)).toBeCloseTo(0);

    // Slanted right: wrist at (0.5, 0.8), middle MCP at (0.8, 0.5)
    // dx = 0.3, dy = -0.3. atan2(-0.3, 0.3) = -Math.PI / 4.
    // angle = -Math.PI/4 + Math.PI/2 = Math.PI / 4
    lm[9] = { x: 0.8, y: 0.5, z: 0 };
    expect(tailAngle(lm)).toBeCloseTo(Math.PI / 4);
  });
});

describe("Static Gesture Classifiers", () => {
  // Helper to set up finger joints for tests
  // Extended means TIP is far from MCP. Curled means TIP is close to MCP.
  function setFinger(lm: Landmark[], mcp: number, tip: number, extended: boolean) {
    lm[mcp] = { x: 0.5, y: 0.5, z: 0 };
    if (extended) {
      lm[tip] = { x: 0.5, y: 0.2, z: 0 }; // 0.3 dist
    } else {
      lm[tip] = { x: 0.5, y: 0.45, z: 0 }; // 0.05 dist
    }
  }

  test("isFist detects when all fingers are curled", () => {
    const lm = createBaseLandmarks();
    lm[0] = { x: 0.5, y: 0.8, z: 0 }; // Wrist
    lm[9] = { x: 0.5, y: 0.5, z: 0 }; // Middle MCP (handSize = 0.3)

    // Curl all fingers
    setFinger(lm, 5, 8, false); // Index
    setFinger(lm, 9, 12, false); // Middle
    setFinger(lm, 13, 16, false); // Ring
    setFinger(lm, 17, 20, false); // Pinky

    expect(isFist(lm)).toBe(true);
    expect(isPointing(lm)).toBe(false);
    expect(isPeaceSign(lm)).toBe(false);
  });

  test("isPointing detects when only index is extended", () => {
    const lm = createBaseLandmarks();
    lm[0] = { x: 0.5, y: 0.8, z: 0 };
    lm[9] = { x: 0.5, y: 0.5, z: 0 };

    setFinger(lm, 5, 8, true); // Index extended
    setFinger(lm, 9, 12, false); // Middle curled
    setFinger(lm, 13, 16, false); // Ring curled
    setFinger(lm, 17, 20, false); // Pinky curled

    expect(isPointing(lm)).toBe(true);
    expect(isFist(lm)).toBe(false);
    expect(isPeaceSign(lm)).toBe(false);
  });

  test("isPeaceSign detects when index and middle are extended", () => {
    const lm = createBaseLandmarks();
    lm[0] = { x: 0.5, y: 0.8, z: 0 };
    lm[9] = { x: 0.5, y: 0.5, z: 0 };

    setFinger(lm, 5, 8, true); // Index extended
    setFinger(lm, 9, 12, true); // Middle extended
    setFinger(lm, 13, 16, false); // Ring curled
    setFinger(lm, 17, 20, false); // Pinky curled

    expect(isPeaceSign(lm)).toBe(true);
    expect(isPointing(lm)).toBe(false);
    expect(isFist(lm)).toBe(false);
  });
});
