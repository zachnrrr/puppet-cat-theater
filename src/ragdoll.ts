import * as THREE from "three";

/**
 * A Verlet Integration Physics Chain to drive realistic, floppy, and responsive tail physics.
 * Automatically handles gravity, joint spacing constraints, cat movement inertia, and active flick impulses.
 */
export class VerletTail {
  segments: THREE.Group[];
  nodes: THREE.Vector3[] = [];
  oldNodes: THREE.Vector3[] = [];
  restLength = 0.12;
  gravity = 0.3;
  stiffness = 0.6;
  numSegments = 6;
  lastBodyPos = new THREE.Vector3();
  isInitialized = false;

  constructor(segments: THREE.Group[]) {
    this.segments = segments;
    // We have 6 segments, meaning we need 7 nodes (node 0 to 6)
    for (let i = 0; i <= this.numSegments; i++) {
      const z = -i * this.restLength;
      this.nodes.push(new THREE.Vector3(0, 0, z));
      this.oldNodes.push(new THREE.Vector3(0, 0, z));
    }
  }

  /**
   * Updates the physics simulation and matches Three.js meshes to Verlet nodes.
   * @param dt Elapsed delta time in seconds.
   * @param currentBodyPos Absolute or relative cat position to compute movement inertia.
   * @param isWagging Boolean to add gentle continuous organic swaying force.
   * @param isFlicking Boolean to apply a high-velocity whipping impulse.
   * @param tailWagOffset Horizontal steering force angle (e.g. from user wrist roll).
   */
  update(
    dt: number,
    currentBodyPos: THREE.Vector3,
    isWagging: boolean,
    isFlicking: boolean,
    tailWagOffset = 0,
  ) {
    if (!this.isInitialized) {
      this.lastBodyPos.copy(currentBodyPos);
      this.isInitialized = true;
    }

    // 1. Compute cat movement inertia (lag force)
    const bodyShift = new THREE.Vector3().subVectors(currentBodyPos, this.lastBodyPos);
    this.lastBodyPos.copy(currentBodyPos);

    // Apply inertia by offsetting free nodes opposite to body movement
    if (bodyShift.lengthSq() > 0.00001) {
      // Damp shift impact so tail doesn't get completely stretched out
      bodyShift.multiplyScalar(0.72);
      for (let i = 1; i <= this.numSegments; i++) {
        this.nodes[i]!.sub(bodyShift);
      }
    }

    // 2. Verlet Integration (Physics update)
    const elapsedSeconds = Date.now() * 0.001;

    for (let i = 1; i <= this.numSegments; i++) {
      const p = this.nodes[i]!;
      const op = this.oldNodes[i]!;

      // Save current position for next frame's oldPosition
      const temp = p.clone();

      // Velocity = currentPos - oldPos
      // Apply 92% damping drag to prevent infinite wobbling
      const vx = (p.x - op.x) * 0.92;
      const vy = (p.y - op.y) * 0.92;
      const vz = (p.z - op.z) * 0.92;

      // Accelerations (local Y gravity = -0.3)
      let ax = tailWagOffset * 2.8; // Apply horizontal steering bias
      let ay = -this.gravity;
      let az = 0;

      // Add soft organic wagging wave if active or cat is happy
      if (isWagging) {
        ax += Math.sin(elapsedSeconds * 4.5 - i * 0.5) * 0.45;
        ay += Math.cos(elapsedSeconds * 4.5 - i * 0.5) * 0.12;
      } else {
        // Subtle natural ambient breeze sway
        ax += Math.sin(elapsedSeconds * 1.2 - i * 0.3) * 0.08;
      }

      // 3. Integrate positions
      p.x += vx + ax * dt * dt;
      p.y += vy + ay * dt * dt;
      p.z += vz + az * dt * dt;

      op.copy(temp);
    }

    // 4. tail_flick impulse: high-velocity horizontal snap applied to the last node
    if (isFlicking) {
      const flickSpeed = 38;
      const impulseX = Math.sin(elapsedSeconds * flickSpeed) * 2.8;
      const impulseY = Math.cos(elapsedSeconds * flickSpeed) * 0.6;

      // Inject force into the tip segments
      this.nodes[this.numSegments]!.x += impulseX * dt;
      this.nodes[this.numSegments]!.y += impulseY * dt;
      this.nodes[this.numSegments - 1]!.x += impulseX * dt * 0.5;
    }

    // 5. Fixed base constraint (Tail Base is locked at local coordinate origin)
    this.nodes[0]!.set(0, 0, 0);

    // 6. Distance constraint satisfaction (Floppy joints stiffness = 0.6)
    // Run multiple iterations for high joint stability
    const iterations = 4;
    for (let iter = 0; iter < iterations; iter++) {
      for (let i = 1; i <= this.numSegments; i++) {
        const p1 = this.nodes[i - 1]!;
        const p2 = this.nodes[i]!;

        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const dz = p2.z - p1.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
        const diff = this.restLength - dist;
        const percent = (diff / dist) * 0.5 * this.stiffness;

        if (i === 1) {
          // Node 0 is fixed, node 1 gets 100% of correction
          p2.x += dx * percent * 2;
          p2.y += dy * percent * 2;
          p2.z += dz * percent * 2;
        } else {
          // Share displacement corrections
          p1.x -= dx * percent;
          p1.y -= dy * percent;
          p1.z -= dz * percent;

          p2.x += dx * percent;
          p2.y += dy * percent;
          p2.z += dz * percent;
        }
      }
    }

    // 7. Apply calculated Verlet nodes to Three.js joint meshes
    for (let i = 0; i < this.numSegments; i++) {
      const seg = this.segments[i]!;
      const p1 = this.nodes[i]!;
      const p2 = this.nodes[i + 1]!;

      // Position the segment at node i
      seg.position.copy(p1);

      // Rotate segment to point towards node i+1 (aligned with local -Z axis)
      const dir = new THREE.Vector3().subVectors(p2, p1).normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
      seg.quaternion.copy(quat);
    }
  }
}
