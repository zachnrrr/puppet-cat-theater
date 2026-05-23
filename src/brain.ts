import * as THREE from "three";
import { getSceneState } from "./scene-state";
import { AiAction, ClientMessage, ServerMessage } from "../server/protocol";

export interface BrainController {
  sendState: (transcript?: string, gesture?: string, immediate?: boolean) => void;
  registerAiActionListener: (callback: (action: AiAction) => void) => void;
  close: () => void;
}

/**
 * Connects the client Vite app to the Whiskers Bun WebSocket backend server on port 3001.
 * Drives coordinate synchronizations, debounces state transfers, and hooks debug panels.
 */
export function initBrain(
  mochi: THREE.Object3D,
  whiskers: THREE.Object3D,
  onAiAction: (action: AiAction) => void,
  onServerMessage?: (message: ServerMessage) => void,
): BrainController {
  const wsUrl = "ws://localhost:3001";
  let ws: WebSocket | null = null;
  const sessionId = `session_${Math.random().toString(36).substring(2, 11)}`;

  let lastSentAt = 0;
  let syncTimeout: ReturnType<typeof setTimeout> | null = null;

  let currentGesture = "none";
  let currentTranscript = "";

  const listeners: Array<(action: AiAction) => void> = [onAiAction];

  // 1. Establish WebSocket Connection
  const connect = () => {
    try {
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        console.log("[brain] Connected to Whiskers backend socket server");
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data) as ServerMessage;
          if (message.type === "ai_action") {
            const action = message.action;
            console.log("[brain] Received AI Action for Whiskers:", action);

            // Dispatch to all registered action listeners
            listeners.forEach((listener) => listener(action));
          }
          if (onServerMessage) {
            onServerMessage(message);
          }
        } catch (error) {
          console.error("[brain] Failed decoding incoming socket message:", error);
        }
      };

      ws.onclose = () => {
        console.warn("[brain] Socket connection closed. Reconnecting in 3 seconds...");
        setTimeout(connect, 3000);
      };

      ws.onerror = (error) => {
        console.error("[brain] Socket connection error:", error);
      };
    } catch (error) {
      console.error("[brain] Failed creating WebSocket:", error);
    }
  };

  connect();

  // 2. Package and send state payloads to the Bun backend server
  const sendState = (transcript?: string, gesture?: string, immediate = false) => {
    if (gesture !== undefined) currentGesture = gesture;
    if (transcript !== undefined) currentTranscript = transcript;

    const now = Date.now();
    const elapsedSinceLastSend = now - lastSentAt;
    const sendThrottleMs = 1500; // Debounce coordinate ticks to every 1.5 seconds

    // Helper method to send message through active socket
    const performSend = () => {
      if (syncTimeout) {
        clearTimeout(syncTimeout);
        syncTimeout = null;
      }

      if (!ws || ws.readyState !== WebSocket.OPEN) {
        console.warn("[brain] Cannot send state - socket connection is offline.");
        return;
      }

      const state = getSceneState(mochi, whiskers, currentGesture, currentTranscript);
      const message: ClientMessage = {
        type: "user_state",
        transcript: currentTranscript,
        gesture: currentGesture,
        sceneState: state,
        sessionId,
      };

      try {
        ws.send(JSON.stringify(message));
        lastSentAt = Date.now();
        // Reset cached transcript after successful delivery
        currentTranscript = "";
      } catch (error) {
        console.error("[brain] Failed transmitting user_state payload:", error);
      }
    };

    if (immediate || elapsedSinceLastSend >= sendThrottleMs) {
      performSend();
    } else {
      // If within throttle limit, schedule a future update to send the latest coordinates
      if (!syncTimeout) {
        const remainingDelay = sendThrottleMs - elapsedSinceLastSend;
        syncTimeout = setTimeout(performSend, remainingDelay);
      }
    }
  };

  const registerAiActionListener = (callback: (action: AiAction) => void) => {
    listeners.push(callback);
  };

  const close = () => {
    if (ws) {
      ws.onclose = null; // Prevent reconnect loop on clean closes
      ws.close();
    }
    if (syncTimeout) {
      clearTimeout(syncTimeout);
    }
    // Remove dynamic debug panel if it exists
    const debugPanel = document.getElementById("whiskers-debug-panel");
    if (debugPanel) {
      debugPanel.remove();
    }
  };

  // 3. Dynamic Debug Panel injection (Bottom-Right corner)
  const injectDebugPanel = () => {
    const panel = document.createElement("div");
    panel.id = "whiskers-debug-panel";
    panel.style.cssText = `
      position: absolute;
      bottom: 2rem;
      right: 2rem;
      background: rgba(18, 16, 26, 0.8);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(255, 255, 255, 0.08);
      padding: 1rem;
      border-radius: 16px;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
      z-index: 1000;
      display: flex;
      gap: 0.5rem;
      pointer-events: auto;
      align-items: center;
    `;

    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "Type debug message for Whiskers...";
    input.style.cssText = `
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      padding: 0.5rem 0.8rem;
      border-radius: 8px;
      color: #fff;
      font-size: 0.85rem;
      width: 220px;
      font-family: inherit;
      outline: none;
    `;

    const button = document.createElement("button");
    button.textContent = "Send 🐱";
    button.style.cssText = `
      background: linear-gradient(135deg, #ff9e7d, #ff5e97);
      border: none;
      padding: 0.5rem 1rem;
      border-radius: 8px;
      color: #fff;
      font-weight: 600;
      font-size: 0.85rem;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(255, 94, 151, 0.3);
      transition: transform 0.2s ease;
    `;

    const triggerSend = () => {
      const text = input.value.trim();
      if (text) {
        console.log(`[debug-input] Sending text to Whiskers: "${text}"`);
        sendState(text, currentGesture, true); // Send immediately!
        input.value = "";
      }
    };

    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        triggerSend();
      }
    });

    button.addEventListener("click", triggerSend);
    button.addEventListener("mouseenter", () => {
      button.style.transform = "scale(1.05)";
    });
    button.addEventListener("mouseleave", () => {
      button.style.transform = "scale(1)";
    });

    panel.appendChild(input);
    panel.appendChild(button);
    document.body.appendChild(panel);
  };

  // Inject debug tool on load
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectDebugPanel);
  } else {
    injectDebugPanel();
  }

  return {
    sendState,
    registerAiActionListener,
    close,
  };
}
