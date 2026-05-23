# 🐱 Virtual Cat Theater 🎭

Welcome to the **Virtual Cat Theater**, a real-time, highly interactive 3D browser puppet experience powered by Three.js, MediaPipe, Web Speech STT, ElevenLabs TTS, and Anthropic's Claude!

Direct **Mochi**, a cartoony black-and-white tuxedo cat, using your webcam hand gestures and voice. Watch **Whiskers**, a haughty orange tabby co-star driven by Claude, react, converse, and express physical emotes in real-time with fluid ragdoll tail physics and a custom pitched speaking voice.

---

## 🌟 Core Features

- **🎥 Webcam Hand-Tracking & Gesture Controls**: Powered by MediaPipe Hands. Mimics your hand moves in 3D:
  - **Mouth Openness**: Driven by your thumb-to-index finger tip distance.
  - **Left & Right Ear Perks**: Driven by index and pinky finger extensions.
  - **Organic Tail Wagging**: Driven by your wrist roll angle.
  - **Body Bouncing**: Driven by your hand height.
- **🧠 Claude 3.5 Sonnet Co-Star Brain**: Continuous, context-aware WebSocket conversational AI. Whiskers tracks your positions, gestures, and speech, replying in character as a slightly theatrical orange tabby.
- **🗣️ Web Speech continuous Speech-to-Text**: Real-time continuous STT captioning with interim grey and final white subtitle text displayed inside a DOM dialogue overlay.
- **🎙️ Expressive Streaming Voice (ElevenLabs & Fallback)**:
  - **Streaming Mode**: Streams high-fidelity base64-encoded audio chunks over WebSockets using ElevenLabs' low-latency API and "Rachel" voice preset. Plays audio dynamically using HTML5 `MediaSource` and a shared `AudioContext`.
  - **Fallback Mode**: Automatically detects missing keys or online drops, falling back to pitched-up (`1.38`) and slowed-down (`0.88`) native browser `SpeechSynthesis` to give Whiskers a haughty feline voice.
- **➰ Verlet Integration & Spring-Mass Physics**:
  - **Verlet Ragdoll Tail**: Mochi's and Whiskers' tails are simulated using a 6-segment Verlet particle chain with gravity, stiffness constraints, movement inertia lag, and high-frequency whip impulses during `tail_flick` emotes.
  - **Ear Bob Spring System**: Cat ears bounce organically on hops, jumps, or linear coordinate shifts using a mass-spring simulation based on real-time vertical acceleration.
- **🎭 Velvet Curtain Stage Intro**:
  - A beautiful glassmorphic permissions landing screen requesting camera & microphone access.
  - Procedural hot-pink velvet theater curtains decorated with gold fringes and middle borders that slide open smoothly over 1.8 seconds once permissions are resolved.

---

## 🏗️ System Architecture & Data Flow

```mermaid
graph TD
    User([User webcam / Voice]) -->|MediaPipe Hands| Client[Vite Frontend]
    User -->|Web Speech API| Client
    Client -->|WebSocket Client Session| Server[Bun Backend ws://localhost:3001]
    Server -->|Scene Context Prompt| Claude[Claude 3.5 Sonnet]
    Claude -->|Perform Tool Call| Server
    Server -->|TTS Stream API| ElevenLabs[ElevenLabs API]
    ElevenLabs -->|MP3 base64 Audio Chunks| Server
    Server -->|ai_action + tts_chunk| Client
    Client -->|MediaSource / AudioContext| Audio[Voice Playback]
    Audio -->|Playback Event Triggers| Sync[Synchronized Jaw & Floating Bubbles]
```

---

## 🛠️ Tech Stack

- **Runtime**: [Bun](https://bun.sh)
- **Frontend Bundler**: Vite + TypeScript
- **3D Graphics Engine**: Three.js
- **Computer Vision**: `@mediapipe/hands` (loaded via jsdelivr CDN)
- **AI / Downstreams**: `@anthropic-ai/sdk` (Claude 3.5 Sonnet), ElevenLabs API
- **Quality Checks**: `oxlint` (Linter), `oxfmt` (Formatter)
- **Test suite**: `bun test`

---

## 🚀 Setup & Local Execution

### 1. Prerequisites

Ensure you have [Bun](https://bun.sh) installed on your system.

### 2. Installation

Clone the repository and install the dependencies:

```bash
bun install
```

### 3. Environment Variables

Create a `.env` file in the root directory and add your API keys:

```env
ANTHROPIC_API_KEY=your_claude_api_key_here
ELEVENLABS_API_KEY=your_elevenlabs_api_key_here # Optional, fallbacks to SpeechSynthesis if missing
ELEVENLABS_VOICE_ID=21m00Tcm4TlvDq8ikWAM      # Optional Rachel voice override
```

### 4. Running the Project

Start the WebSocket server in one terminal:

```bash
bun run dev:server
```

Start the Vite development server in another terminal:

```bash
bun run dev
```

Open `http://localhost:5173` in your browser. Click the **Enter the Theater 🎭** button, allow camera & microphone access, click the screen to activate audio, and start performing!

---

## 🧪 Development & Quality Checks

Run the linter to ensure code conforms to static guidelines:

```bash
bun run lint
```

Format the files:

```bash
bun run format
```

Run unit tests:

```bash
bun run test
```

Build the production production bundle:

```bash
bun run build
```

---

## 👥 Credits & Licensing

Developed as a highly expressive procedural interactive theatrical workspace. Inspired by and reverse-engineered from puppet show concepts.

MIT License. Feel free to remix, perform, and share your cat theater acts! 🐱🎭
