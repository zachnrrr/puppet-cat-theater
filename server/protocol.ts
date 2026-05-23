export const LOCALES = ["en-US", "id-ID"] as const;
export type Locale = typeof LOCALES[number];

export function isLocale(x: unknown): x is Locale {
  return typeof x === "string" && (LOCALES as readonly string[]).includes(x);
}

export interface SceneState {
  mochiPosition: { x: number; y: number; z: number };
  whiskersPosition: { x: number; y: number; z: number };
  lastUserGesture?: string;
  lastUserUtterance?: string;
}

export interface AiAction {
  say?: string;
  emote?: "purr" | "hiss" | "meow" | "blep" | "knead" | "tail_flick" | "slow_blink";
  move?: { dx: number; dy: number };
  look_at?: "user" | "camera" | "away";
}

export function isAiAction(x: unknown): x is AiAction {
  if (typeof x !== "object" || x === null) return false;
  const a = x as Record<string, unknown>;

  if (a.say !== undefined && typeof a.say !== "string") return false;

  if (a.emote !== undefined) {
    const validEmotes = ["purr", "hiss", "meow", "blep", "knead", "tail_flick", "slow_blink"];
    if (typeof a.emote !== "string" || !validEmotes.includes(a.emote)) return false;
  }

  if (a.move !== undefined) {
    if (typeof a.move !== "object" || a.move === null) return false;
    const m = a.move as Record<string, unknown>;
    if (m.dx !== undefined && typeof m.dx !== "number") return false;
    if (m.dy !== undefined && typeof m.dy !== "number") return false;
  }

  if (a.look_at !== undefined) {
    const validLookAt = ["user", "camera", "away"];
    if (typeof a.look_at !== "string" || !validLookAt.includes(a.look_at)) return false;
  }

  return true;
}

export type ClientMessage = {
  type: "user_state";
  transcript?: string;
  gesture?: string;
  sceneState: SceneState;
  sessionId: string;
  locale: Locale;
};

export type ServerMessage =
  | {
      type: "ai_action";
      action: AiAction;
    }
  | {
      type: "tts_chunk";
      b64: string;
      mime: "audio/mpeg";
      locale: Locale;
    }
  | {
      type: "tts_end";
    }
  | {
      type: "tts_fallback";
      text: string;
      locale: Locale;
    };
