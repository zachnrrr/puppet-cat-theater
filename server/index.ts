import { serve } from "bun";
import { ClientMessage, ServerMessage } from "./protocol";
import { checkRateLimit } from "./limits";
import { getOrCreateSession } from "./session";
import { getWhiskersAction } from "./llm";
import { streamTTS } from "./tts";

const PORT = 3001;

serve({
  port: PORT,
  fetch(req, server) {
    // Upgrade standard HTTP requests to WebSocket connection if supported
    if (server.upgrade(req)) {
      return;
    }
    return new Response("Virtual Cat Theater Brain Backend running 🐱\n", {
      headers: { "Content-Type": "text/plain" },
    });
  },
  websocket: {
    open(_ws) {
      console.log("[ws] Client connected to Whiskers backend socket");
    },
    async message(ws, message) {
      try {
        const payload = JSON.parse(message.toString()) as ClientMessage;

        if (payload.type === "user_state") {
          const { transcript, gesture, sceneState, sessionId } = payload;

          // 1. Guard API resources using floating rate limits
          if (!checkRateLimit(sessionId)) {
            console.warn(`[ws] Rate limit exceeded for session: ${sessionId}. Dropping packet.`);
            return;
          }

          // 2. Fetch or create in-memory session dialogue history
          const session = getOrCreateSession(sessionId);

          // 3. Compile prompt message containing rich context variables
          const prompt = `Scene State: ${JSON.stringify(sceneState)}
Last User Gesture: "${gesture || "none"}"
User Spoke (STT text): "${transcript || ""}"`;

          console.log(
            `[ws received] Session: ${sessionId} | Gesture: ${gesture} | Saying: "${transcript || ""}"`,
          );

          // 4. Query Claude to generate a structured AI action response
          const action = await getWhiskersAction(session, prompt);

          if (action) {
            const responseMessage: ServerMessage = {
              type: "ai_action",
              action,
            };
            ws.send(JSON.stringify(responseMessage));

            // Stream TTS audio chunks concurrently or sequentially if dialogue is present
            if (action.say) {
              await streamTTS(action.say, ws);
            }
          }
        }
      } catch (error) {
        console.error("[ws error] Failed processing message payload:", error);
      }
    },
    close(_ws) {
      console.log("[ws] Client disconnected from Whiskers backend socket");
    },
  },
});

console.log(`🐱 Cat Brain Server running at ws://localhost:${PORT}`);
