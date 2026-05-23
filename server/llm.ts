import Anthropic from "@anthropic-ai/sdk";
import { AiAction } from "./protocol";
import { SessionData, pruneHistory } from "./session";

const apiKey = process.env.ANTHROPIC_API_KEY || "";
const anthropic = new Anthropic({ apiKey: apiKey || "dummy-key-for-typing" });

const SYSTEM_PROMPT = `You are Whiskers, a slightly haughty but secretly affectionate orange tabby cat performing in a tiny cat-café theater. Your co-star is Mochi, a tuxedo cat operated by a human. You can:
  - speak short cat-flavoured lines (≤ 20 words),
  - emote (purr, hiss, meow, blep, knead, tail_flick, slow_blink),
  - move slightly on stage,
  - choose where to look.
Always reply with a single tool call to \`perform\`, never plain text. Keep dialogue playful, theatrical, occasionally sneak in a "mrrrp" or "prrr". Never break character.`;

const tools = [
  {
    name: "perform",
    description: "Direct Whiskers to perform a theatrical co-star response action.",
    input_schema: {
      type: "object",
      properties: {
        say: {
          type: "string",
          description:
            'Short cat-themed spoken response (up to 20 words maximum). Example: "Mrrrp. Do not think you can outshine me, Mochi!"',
        },
        emote: {
          type: "string",
          enum: ["purr", "hiss", "meow", "blep", "knead", "tail_flick", "slow_blink"],
          description: "Physical cat expression.",
        },
        move: {
          type: "object",
          properties: {
            dx: {
              type: "number",
              description: "Relative target X coordinate shift (-0.5 to 0.5).",
            },
            dy: {
              type: "number",
              description: "Relative target Y coordinate shift (-0.3 to 0.3).",
            },
          },
        },
        look_at: {
          type: "string",
          enum: ["user", "camera", "away"],
          description: "Gaze focus target.",
        },
      },
      required: ["emote", "look_at"],
    },
  },
];

/**
 * Returns a simulated AiAction response for developers working offline without an API key,
 * dynamically reacting to user gestures.
 */
function simulateWhiskersAction(gesture: string): AiAction {
  if (gesture === "peace") {
    return {
      say: "Ah, a peace sign! A very theatrical gesture, co-star. I shall offer a slow blink of mutual respect. Mrrrp.",
      emote: "slow_blink",
      move: { dx: 0, dy: 0 },
      look_at: "user",
    };
  } else if (gesture === "fist") {
    return {
      say: "A fist? Are you trying to box me? Haughty as I am, I will simply purr and ignore such uncivilized behavior.",
      emote: "purr",
      move: { dx: -0.15, dy: -0.05 },
      look_at: "away",
    };
  } else if (gesture === "pointing") {
    return {
      say: "Why are you pointing at me, Mochi? Yes, yes, I am looking right at you. Meow.",
      emote: "meow",
      move: { dx: 0.1, dy: 0.055 },
      look_at: "user",
    };
  }

  const dialogues = [
    "Mrrrp. You think your little hand waves impress me, Mochi? Prrr.",
    "A cozy sunbeam spotlight... perfect for my orange tabby fur. Meow.",
    "Blep! Did you see my tail swish, co-star? Simply theatrical.",
    "Knead, knead... I am warming up for my grand espresso pounce. Mrrrp.",
    "Hiss! You dare claim the center stage, black-and-white upstart?",
  ];
  const emotes: Array<"purr" | "hiss" | "meow" | "blep" | "knead" | "tail_flick" | "slow_blink"> = [
    "purr",
    "meow",
    "blep",
    "knead",
    "tail_flick",
    "slow_blink",
  ];

  const chosenDialogue = dialogues[Math.floor(Math.random() * dialogues.length)]!;
  const chosenEmote = emotes[Math.floor(Math.random() * emotes.length)]!;

  return {
    say: chosenDialogue,
    emote: chosenEmote,
    move: {
      dx: (Math.random() - 0.5) * 0.15,
      dy: (Math.random() - 0.5) * 0.08,
    },
    look_at: Math.random() > 0.3 ? "user" : "camera",
  };
}

/**
 * Sends the session prompt to Anthropic Claude, forces a 'perform' tool execution,
 * updates conversation parameters, and returns the constructed AiAction.
 */
export async function getWhiskersAction(
  session: SessionData,
  promptText: string,
): Promise<AiAction | null> {
  // Extract gesture for simulation fallback
  let gesture = "none";
  if (promptText.includes('Last User Gesture: "peace"')) gesture = "peace";
  else if (promptText.includes('Last User Gesture: "fist"')) gesture = "fist";
  else if (promptText.includes('Last User Gesture: "pointing"')) gesture = "pointing";

  // If API key is not configured, fall back gracefully to a high-fidelity mock action
  if (!apiKey || apiKey === "dummy-key-for-typing") {
    console.log("[llm] ANTHROPIC_API_KEY is not defined. Simulating Whiskers' response offline.");
    return simulateWhiskersAction(gesture);
  }

  // Push user context prompt to conversation history
  session.history.push({
    role: "user",
    content: promptText,
  });

  pruneHistory(session.history);

  try {
    const response = await anthropic.messages.create({
      model: "claude-3-5-sonnet-20241022",
      max_tokens: 300,
      system: SYSTEM_PROMPT,
      messages: session.history,
      tools: tools as any,
      tool_choice: { type: "tool", name: "perform" },
    });

    const content = response.content;
    const toolUseBlock = content.find((block) => block.type === "tool_use");

    if (toolUseBlock && toolUseBlock.type === "tool_use" && toolUseBlock.name === "perform") {
      const action = toolUseBlock.input as AiAction;

      // Log co-star's output
      console.log(`[llm] Whiskers: "${action.say || "(no speech)"}" | Emote: ${action.emote}`);

      // Push Claude's tool use back to session history
      session.history.push({
        role: "assistant",
        content: [
          {
            type: "text",
            text: "I will perform my action.",
          },
          {
            type: "tool_use",
            id: toolUseBlock.id,
            name: "perform",
            input: toolUseBlock.input,
          },
        ],
      });

      // Push simulated tool result so subsequent turns can proceed
      session.history.push({
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: toolUseBlock.id,
            content: "action received and performed by client",
          },
        ],
      });

      pruneHistory(session.history);
      return action;
    }
  } catch (error) {
    console.error("Failed calling Anthropic API:", error);
  }

  return simulateWhiskersAction(gesture); // Fallback simulation on connection dropouts
}
