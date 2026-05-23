# CLAUDE.md — Virtual Cat Theater Developer Playbook

Welcome to the **Virtual Cat Theater** project. This document outlines the project purpose, architecture, setup steps, and coding conventions to ensure consistent, strict TypeScript development.

---

## 🎭 Project Purpose

Virtual Cat Theater is an interactive, browser-based puppet theater starring two cartoon cats:

1. **User Cat (Mochi)**: A black-and-white cat controlled directly by the user's hand gestures (via webcam + MediaPipe Hands) and voice input (via Web Speech API for Speech-to-Text).
2. **AI Cat (Whiskers)**: An orange tabby cat powered by Claude (Anthropic API). Whiskers actively listens, observes scene-state/gestures, and reacts by conversing (via ElevenLabs Text-to-Speech) and emoting.

The app supports two languages: English (en-US, default) and Bahasa Indonesia (id-ID). Language affects STT, TTS, the LLM system prompt, and all HUD copy.

---

## 🏛️ System Architecture

```mermaid
graph TD
    subgraph Client [Vite Frontend Browser App]
        MediaPipe["MediaPipe Hands (via jsdelivr CDN)"]
        Three["Three.js Stage Renderer"]
        STT["Speech-To-Text (Web Speech API)"]
        Audio["ElevenLabs / SpeechSynthesis TTS Player"]
        Main["src/main.ts (Bootstrap)"]
    end

    subgraph Server [Bun Backend Web Server]
        BunWS["Bun WebSocket Server (Port 3001)"]
        Claude["Anthropic SDK (Claude Opus / Sonnet)"]
        TTSProxy["ElevenLabs TTS Streaming Proxy"]
    end

    MediaPipe --> |Landmarks| Main
    STT --> |User Utterance| Main
    Main --> |Update Scene State & Emotes| Three
    Main <--> |WebSockets (Port 3001)| BunWS
    BunWS <--> |Claude Tools & Dialog| Claude
    BunWS --> |ElevenLabs API| TTSProxy
    TTSProxy --> |Audio Chunks| Audio
```

- **Frontend client**: Built with Vite + TypeScript + Three.js.
- **Backend server**: Built with Bun + WebSocket protocol running on port `3001`.
- **MediaPipe integration**: Loaded entirely via jsdelivr CDN in `index.html` to bypass ESM pre-bundling issues inside Vite. Locate wasm assets via `locateFile()` referencing the same CDN.

---

## 🛠️ Commands Cheatsheet

### Environment Configuration

Ensure you have a `.env` file at the root of the project:

```bash
ANTHROPIC_API_KEY="your-anthropic-api-key"
ELEVENLABS_API_KEY="your-eleven-labs-api-key" # Optional fallback exists
ELEVENLABS_VOICE_ID_EN="Rachel"               # Optional, default Rachel
ELEVENLABS_VOICE_ID_ID=""                     # Optional, default unset -> fallback
DEFAULT_LOCALE="en-US"                        # Optional, default en-US
```

### Running the App

Run the backend and frontend simultaneously (in two separate terminals):

- **Start Backend Server**:
  ```bash
  bun run dev:server
  ```
- **Start Frontend Vite Client**:
  ```bash
  bun run dev
  ```

### Development Utilities

- **Install Dependencies**: `bun install`
- **Lint Code**: `bun run lint` (using `oxlint`)
- **Format Code**: `bun run format` (using `oxfmt`)
- **Build Production Client**: `bun run build` (runs `tsc` and then `vite build`)
- **Run Tests**: `bun run test` (using `bun test`)

---

## 🎨 Coding Conventions & Guidelines

To maintain a clean, high-performance, and type-safe codebase, strictly adhere to the following rules:

### Strict TypeScript

> [!IMPORTANT]
>
> - **No `any`**: The use of `any` is strictly prohibited. Use accurate types, generics, or `unknown` where applicable.
> - **Strict Null Checks**: Explicitly handle `null` and `undefined` using optional chaining or assertions.

### Component Design & Architecture

- **Small Modules**: Keep files small, focused, and single-purpose. Prefer functional programming and clean modules over classes unless a class is highly natural (e.g., standard custom Three.js mesh/rig wrappers).
- **Procedural 3D Rigging**: For the MVP, do not load external GLTF/GLB models. Build cats procedurally inside three.js using geometric primitives (`SphereGeometry` for squashed head, `CapsuleGeometry` for body/paws, box chains for physics-driven floppy tail).

### Three.js Best Practices

- **Memory Management**: Always clean up Geometries, Materials, and Textures in a dispose loop when tearing down scenes to prevent memory leaks.
- **Tick Loop**: Keep the render-loop (`requestAnimationFrame`) light. Update physics (`ragdoll.ts`) and linear interpolations (`lerp`) strictly using delta-time (`dt`) to guarantee smooth movement independent of monitor refresh rates.

### 🌐 Internationalisation

- **Supported Locales**: Live in `src/i18n/locales.ts` as a const tuple: `["en-US", "id-ID"] as const`. The `Locale` type is derived from it.
- **Single Source of Truth**: There is exactly ONE source of truth for UI strings: `src/i18n/strings.ts`.
- **Whiskers' Personality**: Prompts have ONE shared "character" section plus a per-locale "language rules" section in `server/llm.ts`.
- **Locale Transport**: Sent on every WebSocket message in a new `locale` field on `ClientMsg`. The server must never assume en-US.
- **Web Speech API**: Uses the locale string directly as `SpeechRecognition.lang`.
- **ElevenLabs/Fallback TTS**: Configured via env `ELEVENLABS_VOICE_ID_EN` and `ELEVENLABS_VOICE_ID_ID`. Fallback uses the matching `SpeechSynthesisVoice`.

### 🎯 Definition of Done (Internationalisation)

- [ ] User can choose en-US or id-ID on the landing page.
- [ ] Speaking Bahasa is recognised; Whiskers replies in Bahasa with appropriate emotes and voice.
- [ ] Switching language mid-session works without reload.
