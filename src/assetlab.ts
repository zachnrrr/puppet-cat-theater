import * as THREE from "three";

/**
 * Initializes the interactive in-app Asset Lab dev panel.
 * Toggled with the backtick (\`) key. Allows real-time spawning and clearing
 * of generated cat props as billboarded sprites on the active stage.
 */
export function initAssetLab(scene: THREE.Scene) {
  const spawnedSprites: THREE.Sprite[] = [];
  let isPanelVisible = false;

  // 1. Create and inject style adjustments for buttons
  const style = document.createElement("style");
  style.textContent = `
    .asset-spawn-btn {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.08);
      color: #eae9fc;
      padding: 0.65rem 0.9rem;
      border-radius: 10px;
      font-weight: 600;
      cursor: pointer;
      text-align: left;
      transition: all 0.2s ease;
      font-size: 0.85rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      outline: none;
    }

    .asset-spawn-btn:hover {
      background: rgba(255, 255, 255, 0.12);
      border-color: rgba(255, 94, 151, 0.4);
      transform: translateX(4px);
      color: #fff;
    }

    .asset-spawn-btn:active {
      transform: scale(0.98) translateX(4px);
    }
  `;
  document.head.appendChild(style);

  // 2. Build the Glassmorphic Dev Panel Container
  const panel = document.createElement("div");
  panel.id = "asset-lab-panel";
  panel.style.cssText = `
    position: absolute;
    top: 6rem;
    left: 2rem;
    background: rgba(18, 16, 26, 0.85);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    border: 1px solid rgba(255, 255, 255, 0.08);
    padding: 1.5rem;
    border-radius: 20px;
    box-shadow: 0 15px 40px rgba(0, 0, 0, 0.4);
    z-index: 999;
    font-family: 'Outfit', 'Inter', -apple-system, sans-serif;
    color: #fff;
    width: 290px;
    transform: translateX(-360px);
    transition: transform 0.4s cubic-bezier(0.77, 0, 0.175, 1);
    pointer-events: auto;
  `;

  panel.innerHTML = `
    <h3 style="margin: 0 0 0.4rem 0; font-size: 1.15rem; background: linear-gradient(135deg, #ffd700, #ff5e97); -webkit-background-clip: text; -webkit-text-fill-color: transparent; font-weight: 700; letter-spacing: -0.2px;">🐱 Prop Asset Lab 🎨</h3>
    <p style="margin: 0 0 1.2rem 0; font-size: 0.8rem; color: #9b9aab; line-height: 1.45;">Click any generated transparent asset below to spawn it as a 3D billboarded sprite on the stage.</p>
    
    <div style="display: flex; flex-direction: column; gap: 0.6rem;">
      <button class="asset-spawn-btn" data-prop="yarn_ball">🧶 Spawn Yarn Ball</button>
      <button class="asset-spawn-btn" data-prop="fish_toy">🐟 Spawn Fish Toy</button>
      <button class="asset-spawn-btn" data-prop="espresso_cup">☕ Spawn Espresso Cup</button>
      <button class="asset-spawn-btn" data-prop="tiny_hat">🎩 Spawn Tiny Hat</button>
    </div>

    <button id="clear-props-btn" style="width: 100%; margin-top: 1.2rem; background: linear-gradient(135deg, #ff5e97, #e03d65); border: none; color: #fff; padding: 0.75rem; border-radius: 10px; font-weight: 700; font-size: 0.9rem; cursor: pointer; box-shadow: 0 6px 20px rgba(224, 61, 101, 0.35); transition: transform 0.2s, box-shadow 0.2s;">Clear All Props 🧹</button>
    <p style="margin: 0.9rem 0 0 0; font-size: 0.72rem; color: #545365; text-align: center; font-weight: 500;">Press <b>\`</b> (backtick) to show/hide this panel.</p>
  `;

  document.body.appendChild(panel);

  // 3. Toggle Panel state handler
  const togglePanel = () => {
    isPanelVisible = !isPanelVisible;
    if (isPanelVisible) {
      panel.style.transform = "translateX(0)";
      console.log("[assetlab] Dev panel shown.");
    } else {
      panel.style.transform = "translateX(-360px)";
      console.log("[assetlab] Dev panel hidden.");
    }
  };

  // Keyboard shortcut listener (Backquote = ` key)
  window.addEventListener("keydown", (e) => {
    if (e.code === "Backquote") {
      e.preventDefault();
      togglePanel();
    }
  });

  const textureLoader = new THREE.TextureLoader();

  // 4. Spawn prop as standard THREE.Sprite
  const spawnProp = (propName: string) => {
    const texturePath = `/src/assets/${propName}.png`;
    console.log(`[assetlab] Spawning billboarded sprite for texture: "${texturePath}"`);

    textureLoader.load(
      texturePath,
      (texture) => {
        // Enforce NearestFilter for gorgeous crisp, pixelated cartoony texture rendering
        texture.magFilter = THREE.NearestFilter;
        texture.minFilter = THREE.NearestFilter;

        const material = new THREE.SpriteMaterial({
          map: texture,
          transparent: true,
          color: 0xffffff,
        });

        const sprite = new THREE.Sprite(material);

        // Position it randomly floating above the center floor region
        const posX = (Math.random() - 0.5) * 1.6;
        const posY = 0.25 + Math.random() * 0.35;
        const posZ = (Math.random() - 0.5) * 0.5;

        sprite.position.set(posX, posY, posZ);
        sprite.scale.set(0.38, 0.38, 0.38);

        scene.add(sprite);
        spawnedSprites.push(sprite);
        console.log(
          `[assetlab] Spawned successfully at (${posX.toFixed(2)}, ${posY.toFixed(2)}, ${posZ.toFixed(2)})`,
        );
      },
      undefined,
      (error) => {
        console.error(`[assetlab] Failed loading texture from ${texturePath}:`, error);
      },
    );
  };

  // 5. Clear spawned sprites handler
  const clearProps = () => {
    console.log(`[assetlab] Disposing and clearing ${spawnedSprites.length} sprites.`);
    spawnedSprites.forEach((sprite) => {
      scene.remove(sprite);
      sprite.material.dispose();
      sprite.material.map?.dispose();
    });
    spawnedSprites.length = 0;
  };

  // 6. Bind Event Listeners
  const spawnBtns = panel.querySelectorAll(".asset-spawn-btn");
  spawnBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const prop = btn.getAttribute("data-prop");
      if (prop) {
        spawnProp(prop);
      }
    });
  });

  const clearBtn = document.getElementById("clear-props-btn");
  if (clearBtn) {
    clearBtn.addEventListener("click", clearProps);
    clearBtn.addEventListener("mouseenter", () => {
      clearBtn.style.transform = "scale(1.025)";
      clearBtn.style.boxShadow = "0 8px 25px rgba(224, 61, 101, 0.5)";
    });
    clearBtn.addEventListener("mouseleave", () => {
      clearBtn.style.transform = "scale(1)";
      clearBtn.style.boxShadow = "0 6px 20px rgba(224, 61, 101, 0.35)";
    });
  }
}
