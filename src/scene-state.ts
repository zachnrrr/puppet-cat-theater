import * as THREE from "three";

export interface SceneState {
  mochiPosition: { x: number; y: number; z: number };
  whiskersPosition: { x: number; y: number; z: number };
  lastUserGesture: string;
  lastUserUtterance: string;
}

/**
 * Packages the 3D theater state variables into a serializable JSON format
 * to pass context to Whiskers' Claude brain backend.
 */
export function getSceneState(
  mochi: THREE.Object3D,
  whiskers: THREE.Object3D,
  lastGesture: string,
  lastUtterance: string,
): SceneState {
  return {
    mochiPosition: {
      x: Number(mochi.position.x.toFixed(2)),
      y: Number(mochi.position.y.toFixed(2)),
      z: Number(mochi.position.z.toFixed(2)),
    },
    whiskersPosition: {
      x: Number(whiskers.position.x.toFixed(2)),
      y: Number(whiskers.position.y.toFixed(2)),
      z: Number(whiskers.position.z.toFixed(2)),
    },
    lastUserGesture: lastGesture || "none",
    lastUserUtterance: lastUtterance || "",
  };
}
