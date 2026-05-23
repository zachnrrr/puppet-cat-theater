import * as THREE from "three";
import { VerletTail } from "./ragdoll";

export interface RigSetters {
  setMouthOpen: (val: number) => void;
  setEarPerk: (side: "left" | "right" | "both", val: number) => void;
  setTailWag: (angle: number) => void;
  setBlink: (val: number) => void;
  setBodyOffset: (x: number, y: number) => void;
  setHeadTilt: (rad: number) => void;
  updateTailDynamics: (dt: number, isWagging: boolean, isFlicking: boolean) => void;
}

export interface RiggedCat extends THREE.Group {
  head: THREE.Object3D;
  earL: THREE.Object3D;
  earR: THREE.Object3D;
  body: THREE.Object3D;
  pawL: THREE.Object3D;
  pawR: THREE.Object3D;
  tail: THREE.Group;
  eyeL: THREE.Object3D;
  eyeR: THREE.Object3D;
  mouth: THREE.Object3D;
  tongue?: THREE.Object3D; // Procedural addition for Phase 6 blep
  userData: {
    rig: RigSetters;
    [key: string]: unknown;
  };
}

interface BuildCatOptions {
  furColor: number;
  name: string;
}

/**
 * Generates an orange tabby texture dynamically.
 */
function createTabbyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Warm base orange
    ctx.fillStyle = "#ed8a3e";
    ctx.fillRect(0, 0, 256, 256);

    // Draw tabby stripes (darker reddish orange)
    ctx.fillStyle = "#c0392b";
    for (let x = 32; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x - 12, 0);
      ctx.quadraticCurveTo(x, 128, x - 18, 256);
      ctx.lineTo(x + 18, 256);
      ctx.quadraticCurveTo(x, 128, x + 12, 0);
      ctx.closePath();
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

/**
 * Generates a black & white tuxedo chest texture dynamically.
 */
function createTuxedoTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Black base
    ctx.fillStyle = "#222222";
    ctx.fillRect(0, 0, 256, 256);

    // White chest panel (V-shaped front bib)
    ctx.fillStyle = "#f8f9fa";
    ctx.beginPath();
    ctx.moveTo(80, 0);
    ctx.bezierCurveTo(80, 180, 176, 180, 176, 0);
    ctx.closePath();
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

export function buildCat({ furColor, name }: BuildCatOptions): RiggedCat {
  const catGroup = new THREE.Group() as RiggedCat;
  catGroup.name = name;

  // Decide texture based on fur color / name
  const isWhiskers = name.toLowerCase().includes("whiskers");
  const bodyTexture = isWhiskers ? createTabbyTexture() : createTuxedoTexture();

  // Base Materials
  const furMaterial = new THREE.MeshStandardMaterial({
    map: bodyTexture,
    roughness: 0.8,
    metalness: 0.05,
  });

  const solidFurMaterial = new THREE.MeshStandardMaterial({
    color: furColor,
    roughness: 0.8,
    metalness: 0.05,
  });

  const detailMaterial = new THREE.MeshStandardMaterial({
    color: isWhiskers ? 0xfae5d3 : 0xeeeeee, // Cream for whiskers, white for Mochi
    roughness: 0.7,
    metalness: 0.05,
  });

  const pinkMaterial = new THREE.MeshStandardMaterial({
    color: 0xffb6c1, // Soft pink inner ear/nose/mouth
    roughness: 0.5,
    metalness: 0.02,
  });

  const eyeMaterial = new THREE.MeshStandardMaterial({
    color: 0x111111, // Glossy black eyes
    roughness: 0.1,
    metalness: 0.9,
  });

  const eyeShineMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.0,
    metalness: 0.0,
    emissive: 0xffffff,
    emissiveIntensity: 0.5,
  });

  // 1. Body (chubby sitting capsule)
  const bodyGeo = new THREE.CapsuleGeometry(0.28, 0.45, 16, 32);
  const bodyMesh = new THREE.Mesh(bodyGeo, furMaterial);
  bodyMesh.name = "body";
  bodyMesh.position.set(0, 0.35, 0);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  catGroup.add(bodyMesh);
  catGroup.body = bodyMesh;

  // 2. Head Group (allows position offsetting and independent rotation/tilting)
  const headGroup = new THREE.Group();
  headGroup.name = "headGroup";
  headGroup.position.set(0, 0.72, 0.03);
  catGroup.add(headGroup);

  const headGeo = new THREE.SphereGeometry(0.25, 32, 32);
  const headMesh = new THREE.Mesh(headGeo, solidFurMaterial); // Solid base fur for head
  headMesh.name = "head";
  headMesh.scale.set(1.15, 0.95, 1.05); // squashed cartoon look
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);
  catGroup.head = headGroup;

  // 3. Ears (Tetrahedrons)
  const earGeo = new THREE.TetrahedronGeometry(0.12);

  // Left Ear
  const earLGroup = new THREE.Group();
  earLGroup.name = "earL";
  earLGroup.position.set(-0.17, 0.2, 0.02);
  earLGroup.rotation.set(0.1, -0.2, -0.2);

  const earLMesh = new THREE.Mesh(earGeo, solidFurMaterial);
  earLMesh.scale.set(1.0, 1.3, 0.8);
  earLMesh.rotation.set(Math.PI / 4, 0, 0);
  earLGroup.add(earLMesh);

  // Pink Inner Ear Left
  const earLInnerGeo = new THREE.TetrahedronGeometry(0.08);
  const earLInner = new THREE.Mesh(earLInnerGeo, pinkMaterial);
  earLInner.position.set(0.01, 0.02, 0.03);
  earLInner.scale.set(0.8, 1.1, 0.5);
  earLInner.rotation.set(Math.PI / 4, 0, 0);
  earLGroup.add(earLInner);

  headGroup.add(earLGroup);
  catGroup.earL = earLGroup;

  // Right Ear
  const earRGroup = new THREE.Group();
  earRGroup.name = "earR";
  earRGroup.position.set(0.17, 0.2, 0.02);
  earRGroup.rotation.set(0.1, 0.2, 0.2);

  const earRMesh = new THREE.Mesh(earGeo, solidFurMaterial);
  earRMesh.scale.set(1.0, 1.3, 0.8);
  earRMesh.rotation.set(Math.PI / 4, 0, 0);
  earRGroup.add(earRMesh);

  // Pink Inner Ear Right
  const earRInner = new THREE.Mesh(earLInnerGeo, pinkMaterial);
  earRInner.position.set(-0.01, 0.02, 0.03);
  earRInner.scale.set(0.8, 1.1, 0.5);
  earRInner.rotation.set(Math.PI / 4, 0, 0);
  earRGroup.add(earRInner);

  headGroup.add(earRGroup);
  catGroup.earR = earRGroup;

  // 4. Eyes (Glossy spheres with cartoon shine highlights)
  const eyeGeo = new THREE.SphereGeometry(0.045, 16, 16);
  const shineGeo = new THREE.SphereGeometry(0.012, 8, 8);

  // Left Eye
  const eyeLGroup = new THREE.Group();
  eyeLGroup.name = "eyeL";
  eyeLGroup.position.set(-0.11, 0.04, 0.2);

  const eyeLMesh = new THREE.Mesh(eyeGeo, eyeMaterial);
  eyeLGroup.add(eyeLMesh);

  const eyeLShine = new THREE.Mesh(shineGeo, eyeShineMaterial);
  eyeLShine.position.set(0.015, 0.015, 0.035);
  eyeLGroup.add(eyeLShine);

  headGroup.add(eyeLGroup);
  catGroup.eyeL = eyeLGroup;

  // Right Eye
  const eyeRGroup = new THREE.Group();
  eyeRGroup.name = "eyeR";
  eyeRGroup.position.set(0.11, 0.04, 0.2);

  const eyeRMesh = new THREE.Mesh(eyeGeo, eyeMaterial);
  eyeRGroup.add(eyeRMesh);

  const eyeRShine = new THREE.Mesh(shineGeo, eyeShineMaterial);
  eyeRShine.position.set(0.015, 0.015, 0.035);
  eyeRGroup.add(eyeRShine);

  headGroup.add(eyeRGroup);
  catGroup.eyeR = eyeRGroup;

  // 5. Muzzle & Mouth Snout
  const snoutCheekGeo = new THREE.SphereGeometry(0.065, 16, 16);

  // Cheeks (whiskers bases)
  const cheekL = new THREE.Mesh(snoutCheekGeo, detailMaterial);
  cheekL.position.set(-0.045, -0.05, 0.2);
  cheekL.scale.set(1.0, 0.9, 0.8);
  headGroup.add(cheekL);

  const cheekR = new THREE.Mesh(snoutCheekGeo, detailMaterial);
  cheekR.position.set(0.045, -0.05, 0.2);
  cheekR.scale.set(1.0, 0.9, 0.8);
  headGroup.add(cheekR);

  // Nose (pink triangle/tetrahedron)
  const noseGeo = new THREE.TetrahedronGeometry(0.026);
  const noseMesh = new THREE.Mesh(noseGeo, pinkMaterial);
  noseMesh.position.set(0, -0.01, 0.23);
  noseMesh.rotation.set(0.5, 0, Math.PI); // inverted triangle
  headGroup.add(noseMesh);

  // Lower jaw / mouth (pivot and mesh that swings down)
  const mouthPivot = new THREE.Group();
  mouthPivot.name = "mouth";
  mouthPivot.position.set(0, -0.08, 0.17);
  headGroup.add(mouthPivot);
  catGroup.mouth = mouthPivot;

  // A pink interior mouth disc
  const mouthGeo = new THREE.SphereGeometry(0.04, 16, 16);
  const mouthMesh = new THREE.Mesh(mouthGeo, pinkMaterial);
  mouthMesh.scale.set(1.0, 0.4, 0.9);
  mouthMesh.position.set(0, -0.01, 0.02);
  mouthPivot.add(mouthMesh);

  // Detail cover for under-chin (matches detail white/cream fur)
  const chinGeo = new THREE.SphereGeometry(0.04, 16, 16);
  const chinMesh = new THREE.Mesh(chinGeo, detailMaterial);
  chinMesh.position.set(0, -0.02, 0.01);
  mouthPivot.add(chinMesh);

  // Dynamic pink tongue box inside mouth (procedural addition for Blep emote)
  const tongueGeo = new THREE.BoxGeometry(0.045, 0.015, 0.065);
  const tongueMesh = new THREE.Mesh(tongueGeo, pinkMaterial);
  tongueMesh.name = "tongue";
  tongueMesh.position.set(0, -0.022, 0.04);
  tongueMesh.scale.set(0.0001, 0.0001, 0.0001); // invisible by default
  mouthPivot.add(tongueMesh);
  catGroup.tongue = tongueMesh;

  // 6. Paws (Cute front feet)
  const pawGeo = new THREE.CapsuleGeometry(0.07, 0.16, 8, 16);

  const pawL = new THREE.Mesh(pawGeo, detailMaterial);
  pawL.name = "pawL";
  pawL.position.set(-0.16, 0.1, 0.23);
  pawL.rotation.set(0.1, 0, 0.1);
  pawL.castShadow = true;
  pawL.receiveShadow = true;
  catGroup.add(pawL);
  catGroup.pawL = pawL;

  const pawR = new THREE.Mesh(pawGeo, detailMaterial);
  pawR.name = "pawR";
  pawR.position.set(0.16, 0.1, 0.23);
  pawR.rotation.set(0.1, 0, -0.1);
  pawR.castShadow = true;
  pawR.receiveShadow = true;
  catGroup.add(pawR);
  catGroup.pawR = pawR;

  // 7. Tail joint chain (6 linked segments)
  const tailBaseGroup = new THREE.Group();
  tailBaseGroup.name = "tail";
  tailBaseGroup.position.set(0, 0.15, -0.22);
  catGroup.add(tailBaseGroup);
  catGroup.tail = tailBaseGroup;

  const numSegments = 6;
  const segments: THREE.Group[] = [];
  const segmentLength = 0.1;
  const segGeo = new THREE.CapsuleGeometry(0.038, segmentLength, 8, 16);

  for (let i = 0; i < numSegments; i++) {
    const segGroup = new THREE.Group();
    segGroup.name = `tailSeg_${i}`;

    // Tail segments color patterns
    let segMat = furMaterial;
    if (isWhiskers) {
      // Whiskers has orange stripes alternating
      segMat = i % 2 === 0 ? furMaterial : solidFurMaterial;
    } else {
      // Mochi has white-tipped tail
      segMat = i === numSegments - 1 ? detailMaterial : solidFurMaterial;
    }

    const segMesh = new THREE.Mesh(segGeo, segMat);
    segMesh.position.set(0, 0, -segmentLength / 2);
    segMesh.rotation.set(Math.PI / 2, 0, 0); // Align capsule length along segment Z axis
    segMesh.castShadow = true;
    segMesh.receiveShadow = true;
    segGroup.add(segMesh);

    // Flat add directly to tailBaseGroup so Verlet positions apply locally
    tailBaseGroup.add(segGroup);
    segments.push(segGroup);
  }

  // 8. Interactive rigging state and setters
  const basePosition = new THREE.Vector3(0, 0, 0);
  let tailWagOffset = 0;

  const verletTail = new VerletTail(segments);
  let prevY = 0;
  let prevVelocityY = 0;
  let earBobAngle = 0;
  let earBobVelocity = 0;

  const rig: RigSetters = {
    setMouthOpen(val) {
      // Clamp between 0 and 1
      const clamped = Math.max(0, Math.min(1, val));
      // Rotate jaw downwards on X axis (from 0 to PI/5)
      mouthPivot.rotation.x = clamped * (Math.PI / 5);
    },

    setEarPerk(side, val) {
      const clamped = Math.max(0, Math.min(1, val));
      // Relaxed ear rotates slightly outwards/backwards. Perked stands tall.
      // Left ear
      if (side === "left" || side === "both") {
        earLGroup.rotation.z = -0.2 + clamped * 0.15; // stand more vertical
        earLGroup.rotation.y = -0.2 - clamped * 0.1;
        earLGroup.scale.set(1.0, 1.0 + clamped * 0.1, 1.0); // stretch slightly
      }
      // Right ear
      if (side === "right" || side === "both") {
        earRGroup.rotation.z = 0.2 - clamped * 0.15;
        earRGroup.rotation.y = 0.2 + clamped * 0.1;
        earRGroup.scale.set(1.0, 1.0 + clamped * 0.1, 1.0);
      }
    },

    setTailWag(angle) {
      tailWagOffset = angle;
    },

    setBlink(val) {
      const clamped = Math.max(0, Math.min(1, val));
      // Flatten the Y scale of eyes to simulate blinking
      const scaleY = 1.0 - clamped * 0.95;
      eyeLGroup.scale.y = scaleY;
      eyeRGroup.scale.y = scaleY;
    },

    setBodyOffset(x, y) {
      // Apply offset relative to the base group position
      catGroup.position.set(basePosition.x + x, basePosition.y + y, basePosition.z);
    },

    setHeadTilt(rad) {
      // Roll the head group on Z axis
      headGroup.rotation.z = rad;
    },

    /**
     * Animate tail joints using Verlet integration physics chain, and bobs ears via spring dynamics.
     */
    updateTailDynamics(dt, isWagging, isFlicking) {
      if (prevY === 0) {
        prevY = catGroup.position.y;
      }

      // A. Spring-mass solver for Ear Bobbing on a hop/bob
      const currentY = catGroup.position.y;
      const velocityY = (currentY - prevY) / (dt || 0.001);
      const accY = (velocityY - prevVelocityY) / (dt || 0.001);

      prevY = currentY;
      prevVelocityY = velocityY;

      // Spring formula: f = -k*x - c*v + impulse
      // k (stiffness) = 110, c (damping) = 9
      earBobVelocity += (-earBobAngle * 110 - earBobVelocity * 9 + accY * 0.15) * dt;
      earBobAngle += earBobVelocity * dt;
      earBobAngle = Math.max(-0.2, Math.min(0.2, earBobAngle)); // Clamp rotation tilt

      // Apply bob to both ears
      earLGroup.rotation.x = 0.1 - earBobAngle;
      earRGroup.rotation.x = 0.1 - earBobAngle;

      // B. Run Verlet Tail simulation
      // We pass the current absolute position to VerletTail so it computes lagging movement inertia
      const localBodyPos = new THREE.Vector3().copy(catGroup.position);
      verletTail.update(dt, localBodyPos, isWagging, isFlicking, tailWagOffset);
    },
  };

  // Bind the rig to userData
  catGroup.userData = {
    rig,
    name,
    isWhiskers,
  };

  // Cache base coordinates on first position assignment
  setTimeout(() => {
    basePosition.copy(catGroup.position);
  }, 0);

  // Set default relaxed posture
  rig.setEarPerk("both", 0.6);
  rig.setMouthOpen(0);
  rig.setBlink(0);
  rig.setHeadTilt(0);

  return catGroup;
}
