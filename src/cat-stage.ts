import * as THREE from "three";

export interface Stage {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  update: (dt: number) => void;
  resize: () => void;
}

/**
 * Generates a dynamic wood-plank texture inside an HTML canvas.
 * This provides a rich, warm wood floor without needing external texture files.
 */
function createWoodTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Base wood color
    ctx.fillStyle = "#855340";
    ctx.fillRect(0, 0, 512, 512);

    // Draw horizontal planks
    const plankHeight = 64;
    for (let y = 0; y < 512; y += plankHeight) {
      // Vary plank colors slightly for realism
      const shade = Math.floor(Math.random() * 20) - 10;
      ctx.fillStyle = `rgb(${133 + shade}, ${83 + shade}, ${64 + shade})`;
      ctx.fillRect(0, y, 512, plankHeight);

      // Plank seam lines (darker brown)
      ctx.strokeStyle = "#5c3527";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();

      // Add vertical board seams at random offsets
      ctx.lineWidth = 2;
      for (let xOffset = 0; xOffset < 512; xOffset += 128) {
        // Shift alternate rows
        const shift = (y / plankHeight) % 2 === 0 ? 64 : 0;
        const x = (xOffset + shift + Math.floor(Math.random() * 10 - 5)) % 512;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + plankHeight);
        ctx.stroke();
      }
    }

    // Add fine wood grain patterns
    ctx.strokeStyle = "rgba(70, 35, 20, 0.12)";
    ctx.lineWidth = 1;
    for (let y = 0; y < 512; y += 4) {
      ctx.beginPath();
      let x = 0;
      ctx.moveTo(x, y);
      while (x < 512) {
        // Create wavy grain
        const wave = Math.sin(x * 0.05) * 2;
        x += 20 + Math.random() * 20;
        ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }

    // Add procedural noise/speckles for a organic, dusty, warm feel
    for (let i = 0; i < 4000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const size = Math.random() * 1.5 + 0.5;
      const alpha = Math.random() * 0.15;
      ctx.fillStyle =
        Math.random() > 0.5 ? `rgba(0, 0, 0, ${alpha})` : `rgba(255, 230, 200, ${alpha})`;
      ctx.fillRect(x, y, size, size);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

export function createStage(canvas: HTMLCanvasElement): Stage {
  // 1. Scene setup
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0b0a0f");

  // 2. Camera setup
  const camera = new THREE.PerspectiveCamera(
    48, // Comfortable FOV to see both cats
    window.innerWidth / window.innerHeight,
    0.1,
    100,
  );
  camera.position.set(0, 1.2, 3.5);
  camera.lookAt(0, 0.5, 0); // Focus on the middle level of the cats

  // 3. Renderer setup
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  // 4. Floor (Wood planks)
  const floorTexture = createWoodTexture();
  const floorGeo = new THREE.PlaneGeometry(12, 12);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTexture,
    roughness: 0.65,
    metalness: 0.1,
    bumpMap: floorTexture,
    bumpScale: 0.015,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // 5. Backdrop (Soft pink wall)
  const wallGeo = new THREE.PlaneGeometry(16, 12);
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xffdbe5, // Soft elegant pink
    roughness: 0.85,
    metalness: 0.05,
  });
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.position.set(0, 6, -3.5); // Placed at the back of the stage
  wall.receiveShadow = true;
  scene.add(wall);

  // 6. Lighting
  // Ambient fill light: Warm and soft
  const ambientLight = new THREE.AmbientLight(0xffeef4, 0.7);
  scene.add(ambientLight);

  // Spotlight: Warm, focused, casting shadows
  const spotLight = new THREE.SpotLight(
    0xffebd6, // Soft golden warm spotlight
    9.0, // High intensity
    12, // Distance
    Math.PI / 3.8, // Angle of cone
    0.4, // Penumbra softness
    0.8, // Decay rate
  );
  spotLight.position.set(0, 4.5, 1.8);
  spotLight.castShadow = true;

  // Shadow specifications
  spotLight.shadow.mapSize.width = 1024;
  spotLight.shadow.mapSize.height = 1024;
  spotLight.shadow.camera.near = 1.0;
  spotLight.shadow.camera.far = 8;
  spotLight.shadow.bias = -0.001; // Avoid shadow acne

  scene.add(spotLight);
  scene.add(spotLight.target); // Make target active at (0, 0, 0) by default

  // Silhouette backlight (to make cats pop from the pink background)
  const backLight = new THREE.DirectionalLight(0xffffff, 0.7);
  backLight.position.set(0, 3, -3);
  scene.add(backLight);

  let time = 0;

  // 7. Update loop
  const update = (dt: number) => {
    time += dt;

    // Dynamic organic lighting: subtle breathing effect in the spotlight
    spotLight.intensity = 9.0 + Math.sin(time * 1.5) * 0.3;
    // Slight sway in light position to feel alive
    spotLight.position.x = Math.sin(time * 0.5) * 0.15;
  };

  // 8. Resize handler
  const resize = () => {
    const width = window.innerWidth;
    const height = window.innerHeight;

    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  };

  return {
    scene,
    camera,
    renderer,
    update,
    resize,
  };
}
