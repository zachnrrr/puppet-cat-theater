import Anthropic from "@anthropic-ai/sdk";

export interface SessionData {
  history: Anthropic.Messages.MessageParam[];
  lastCallAt: number;
}

const sessionMap = new Map<string, SessionData>();

/**
 * Fetches an existing session by ID, or creates a new one if it doesn't exist.
 */
export function getOrCreateSession(sessionId: string): SessionData {
  let session = sessionMap.get(sessionId);
  if (!session) {
    session = {
      history: [],
      lastCallAt: 0,
    };
    sessionMap.set(sessionId, session);
  }
  return session;
}

/**
 * Keeps history trimmed to a rolling 10-turn window.
 * 1 turn consists of 1 user message + 1 assistant response (including tool calls and results).
 * Thus, we maintain up to 30 elements (user query, assistant tool use, user tool result * 10 turns) max.
 * For Claude, rolling history is pruned from the beginning.
 */
export function pruneHistory(history: Anthropic.Messages.MessageParam[]): void {
  // Keeping up to 20 message params (roughly 10 full turns of dialogue)
  const maxMessages = 20;
  if (history.length > maxMessages) {
    history.splice(0, history.length - maxMessages);

    // Ensure history starts with a 'user' message as required by Anthropic API
    while (history.length > 0 && history[0]!.role !== "user") {
      history.shift();
    }
  }
}
