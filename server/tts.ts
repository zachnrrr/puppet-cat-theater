import { ServerMessage } from "./protocol";

/**
 * Streams Text-to-Speech (TTS) audio for Whiskers over a WebSocket socket.
 * Connects to ElevenLabs if credentials exist, otherwise issues a fallback trigger.
 */
export async function streamTTS(text: string, ws: { send: (data: string) => void }): Promise<void> {
  const apiKey = process.env.ELEVENLABS_API_KEY;

  // Fall back immediately to browser SpeechSynthesis if key is not configured
  if (!apiKey) {
    console.log("[tts] ELEVENLABS_API_KEY is not defined. Issuing tts_fallback command.");
    ws.send(
      JSON.stringify({
        type: "tts_fallback",
        text,
      }),
    );
    return;
  }

  // Allow custom voice overrides, defaulting to "Rachel" (21m00Tcm4TlvDq8ikWAM)
  const voiceId = process.env.ELEVENLABS_VOICE_ID || "21m00Tcm4TlvDq8ikWAM";
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/stream`;

  console.log(`[tts] Streaming ElevenLabs voice for text: "${text.substring(0, 30)}..."`);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_monolingual_v1", // Low latency standard model
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
        },
      }),
    });

    if (!response.ok) {
      const responseText = await response.text().catch(() => "");
      throw new Error(
        `ElevenLabs endpoint rejected stream request (${response.status}): ${responseText}`,
      );
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error("ElevenLabs response body stream reader is unavailable.");
    }

    // Read and pipe binary MP3 chunks converted to base64 on-the-fly
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      if (value) {
        const b64 = Buffer.from(value).toString("base64");
        const chunkMsg: ServerMessage = {
          type: "tts_chunk",
          b64,
          mime: "audio/mpeg",
        };
        ws.send(JSON.stringify(chunkMsg));
      }
    }

    // Signal audio stream completion
    const endMsg: ServerMessage = { type: "tts_end" };
    ws.send(JSON.stringify(endMsg));
    console.log("[tts] ElevenLabs audio stream finished successfully.");
  } catch (error) {
    console.error(
      "[tts error] Failed executing ElevenLabs request, falling back to speech synthesis:",
      error,
    );
    ws.send(
      JSON.stringify({
        type: "tts_fallback",
        text,
      }),
    );
  }
}
