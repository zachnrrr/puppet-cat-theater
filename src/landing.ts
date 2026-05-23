import { t, getLocale, setLocale } from "./i18n";
import { LOCALE_LABELS, LOCALES } from "./i18n/locales";

/**
 * Sets up a beautiful glassmorphic landing overlay and pink velvet stage curtains
 * that open smoothly once the user grants camera & microphone permissions.
 */
export function setupLandingAndCurtains(onStartExperience: () => void) {
  // 1. Inject curtains and overlay styles
  const style = document.createElement("style");
  style.textContent = `
    /* Velvet Pink Stage Curtains */
    .curtain-container {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      pointer-events: none;
      z-index: 99;
    }

    .curtain {
      position: absolute;
      top: 0;
      width: 50%;
      height: 100%;
      pointer-events: auto;
      transition: transform 1.8s cubic-bezier(0.77, 0, 0.175, 1);
      box-shadow: 0 0 40px rgba(0,0,0,0.8);
      
      /* Velvet red/pink folds pattern */
      background: repeating-linear-gradient(
        to right,
        #ff5177,
        #ff5177 30px,
        #d81b60 60px,
        #b10c43 90px
      );
      
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      align-items: center;
      padding-bottom: 3rem;
    }

    .curtain-left {
      left: 0;
      transform: translateX(0);
      border-right: 6px solid #ffd700; /* Gold middle border */
    }

    .curtain-right {
      right: 0;
      transform: translateX(0);
      border-left: 6px solid #ffd700; /* Gold middle border */
    }

    /* Curtains Open transition states */
    .curtains-open .curtain-left {
      transform: translateX(-100%);
    }

    .curtains-open .curtain-right {
      transform: translateX(100%);
    }

    /* Gold tassel fringe at the bottom of the curtains */
    .curtain::after {
      content: '';
      position: absolute;
      bottom: 0;
      left: 0;
      width: 100%;
      height: 16px;
      background: repeating-linear-gradient(
        90deg,
        #ffd700,
        #ffd700 8px,
        #b8860b 16px
      );
      box-shadow: 0 -2px 10px rgba(0,0,0,0.3);
    }

    /* Glassmorphic Landing Overlay */
    .landing-overlay {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(12, 10, 18, 0.85);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      z-index: 100;
      opacity: 1;
      transition: opacity 0.8s ease, visibility 0.8s;
      color: #f1f0f5;
      font-family: 'Outfit', 'Inter', -apple-system, sans-serif;
      text-align: center;
      padding: 2rem;
    }

    .landing-overlay.fade-out {
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
    }

    .landing-content {
      max-width: 520px;
      transform: translateY(0);
      transition: transform 0.5s ease;
    }

    .landing-title {
      font-size: 2.8rem;
      font-weight: 800;
      margin-bottom: 1.2rem;
      background: linear-gradient(135deg, #ffd700, #ff5e97, #c71585);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      filter: drop-shadow(0 0 20px rgba(255, 94, 151, 0.2));
      letter-spacing: -0.5px;
    }

    .landing-desc {
      font-size: 1.05rem;
      line-height: 1.6;
      color: #9b9aab;
      margin-bottom: 2.2rem;
    }

    /* Select Dropdown Styling */
    .lang-select-container {
      margin-bottom: 1.6rem;
      display: flex;
      align-items: center;
      gap: 0.6rem;
      justify-content: center;
    }

    .lang-label {
      font-size: 0.9rem;
      color: #9b9aab;
      font-weight: 600;
    }

    .lang-select {
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.15);
      color: #fff;
      padding: 0.5rem 1rem;
      border-radius: 10px;
      outline: none;
      cursor: pointer;
      font-family: inherit;
      font-size: 0.9rem;
      font-weight: 600;
      transition: border-color 0.2s, background 0.2s;
    }

    .lang-select:hover {
      background: rgba(255, 255, 255, 0.12);
      border-color: rgba(255, 94, 151, 0.4);
    }

    .lang-select option {
      background: #12101a;
      color: #fff;
    }

    /* Premium start button styling */
    .start-btn {
      background: linear-gradient(135deg, #ffd700, #ff5e97);
      border: none;
      padding: 1.1rem 2.2rem;
      border-radius: 50px;
      color: #fff;
      font-size: 1.1rem;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 8px 30px rgba(255, 94, 151, 0.4);
      transition: transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275),
                  box-shadow 0.3s ease;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      outline: none;
    }

    .start-btn:hover {
      transform: scale(1.06);
      box-shadow: 0 12px 40px rgba(255, 94, 151, 0.6);
    }

    .start-btn:active {
      transform: scale(0.98);
    }

    /* Small permissions helper text */
    .permission-hint {
      margin-top: 1rem;
      font-size: 0.8rem;
      color: #646375;
      font-weight: 500;
    }
  `;
  document.head.appendChild(style);

  // 2. Inject Curtains DOM
  const curtainContainer = document.createElement("div");
  curtainContainer.className = "curtain-container";
  curtainContainer.id = "curtain-box";

  const leftCurtain = document.createElement("div");
  leftCurtain.className = "curtain curtain-left";

  const rightCurtain = document.createElement("div");
  rightCurtain.className = "curtain curtain-right";

  curtainContainer.appendChild(leftCurtain);
  curtainContainer.appendChild(rightCurtain);
  document.body.appendChild(curtainContainer);

  // 3. Inject Landing Page DOM
  const landingOverlay = document.createElement("div");
  landingOverlay.className = "landing-overlay";
  landingOverlay.id = "landing-page";

  landingOverlay.innerHTML = `
    <div class="landing-content">
      <h1 class="landing-title"></h1>
      <p class="landing-desc"></p>
      
      <!-- Language Picker Selector -->
      <div class="lang-select-container">
        <span class="lang-label" id="lang-label-text"></span>
        <select class="lang-select" id="lang-picker"></select>
      </div>

      <div style="display: flex; justify-content: center; width: 100%;">
        <button class="start-btn" id="enter-btn"></button>
      </div>
      <p class="permission-hint"></p>
    </div>
  `;
  document.body.appendChild(landingOverlay);

  // Helper to re-render all visible strings dynamically on change
  const renderStrings = () => {
    const titleEl = landingOverlay.querySelector(".landing-title");
    const descEl = landingOverlay.querySelector(".landing-desc");
    const labelEl = document.getElementById("lang-label-text");
    const enterBtnEl = document.getElementById("enter-btn");
    const hintEl = landingOverlay.querySelector(".permission-hint");

    if (titleEl) titleEl.innerHTML = t("landing.title");
    if (descEl) descEl.textContent = t("landing.subtitle");
    if (labelEl) labelEl.textContent = `${t("landing.languageLabel")}:`;
    if (enterBtnEl) enterBtnEl.innerHTML = `${t("landing.startCta")} 🎭`;
    if (hintEl) hintEl.textContent = t("landing.permissionsCta");
  };

  // Populate options in selectpicker
  const langPicker = document.getElementById("lang-picker") as HTMLSelectElement | null;
  if (langPicker) {
    LOCALES.forEach((locale) => {
      const opt = document.createElement("option");
      opt.value = locale;
      opt.textContent = LOCALE_LABELS[locale];
      opt.selected = locale === getLocale();
      langPicker.appendChild(opt);
    });

    langPicker.addEventListener("change", (e) => {
      const selected = (e.target as HTMLSelectElement).value;
      console.log(`[landing] Language selected: ${selected}`);
      setLocale(selected as any);
      renderStrings();
    });
  }

  // Initial strings load
  renderStrings();

  // 4. Set up action handlers
  const enterBtn = document.getElementById("enter-btn");
  if (enterBtn) {
    enterBtn.addEventListener("click", () => {
      console.log("[landing] Start experience clicked. Requesting user permissions...");

      // Request camera & microphone permissions
      navigator.mediaDevices
        .getUserMedia({ video: true, audio: true })
        .then((stream) => {
          console.log("[landing] Permissions granted successfully.");

          // Stop this temporary stream so we don't hold lock, main.ts will re-request properly
          stream.getTracks().forEach((track) => track.stop());

          // Fade out the landing overlay
          landingOverlay.classList.add("fade-out");

          // Open the velvet curtains after overlay fades
          setTimeout(() => {
            curtainContainer.classList.add("curtains-open");
            console.log("[landing] Curtains opening...");

            // Trigger the start callback
            onStartExperience();

            // Clean up the curtain container and landing page after transition completes to save resources
            setTimeout(() => {
              landingOverlay.remove();
              // Keep curtains open but pointer-events none
              curtainContainer.style.display = "none";
              curtainContainer.remove();
            }, 2000);
          }, 400);
        })
        .catch((error) => {
          console.warn("[landing] Permissions denied or failed:", error);
          alert(
            "Microphone and Camera permissions are needed for the Virtual Cat Theater to work properly. Please allow permissions in your browser URL bar.",
          );
        });
    });
  }
}
