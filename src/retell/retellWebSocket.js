import { WebSocketServer } from "ws";
import { planTutorTurn } from "../tutor/responsePlanner.js";

const defaultBeginMessage = "Salut ! I'm Margot, your French tutor. Today's lesson is a full one: new words, sentences, a quick drill, then we just talk. Ready? Say oui — or name a lesson, like lesson two, the café one.";

export function attachRetellWebSocket(server, { course, pathPrefix = "/llm-websocket" }) {
  const webSocketServer = new WebSocketServer({ noServer: true });
  const callStates = new Map();

  server.on("upgrade", (request, socket, head) => {
    const callId = parseCallId(request.url, pathPrefix);

    if (!callId) {
      socket.destroy();
      return;
    }

    webSocketServer.handleUpgrade(request, socket, head, (webSocket) => {
      webSocketServer.emit("connection", webSocket, request, { callId });
    });
  });

  webSocketServer.on("connection", (webSocket, request, { callId }) => {
    let state = {
      learnerLevel: process.env.DEFAULT_LEARNER_LEVEL ?? "beginner"
    };

    callStates.set(callId, state);

    sendJson(webSocket, {
      response_type: "config",
      config: {
        auto_reconnect: true,
        call_details: true
      }
    });

    sendRetellResponse(webSocket, {
      responseId: 0,
      content: process.env.BEGIN_MESSAGE ?? defaultBeginMessage
    });

    webSocket.on("message", async (data, isBinary) => {
      if (isBinary) {
        webSocket.close(1002, "Retell LLM websocket expects text JSON.");
        return;
      }

      let event;
      try {
        event = JSON.parse(data.toString());
      } catch {
        webSocket.close(1002, "Cannot parse Retell LLM websocket message.");
        return;
      }

      const nextState = await handleRetellEvent({
        event,
        webSocket,
        course,
        state
      });

      if (nextState) {
        state = nextState;
        callStates.set(callId, state);
      }
    });

    webSocket.on("close", () => {
      callStates.delete(callId);
    });
  });

  return webSocketServer;
}

export async function handleRetellEvent({ event, webSocket, course, state }) {
  if (event.interaction_type === "ping_pong") {
    sendJson(webSocket, {
      response_type: "ping_pong",
      timestamp: event.timestamp ?? Date.now()
    });
    return state;
  }

  if (event.interaction_type === "call_details") {
    return {
      ...state,
      call: event.call
    };
  }

  if (event.interaction_type === "update_only") {
    return state;
  }

  if (event.interaction_type === "reminder_required") {
    sendRetellResponse(webSocket, {
      responseId: event.response_id,
      content: "Tu es toujours avec moi ? Try one short answer in French.",
      contentComplete: true
    });
    return state;
  }

  if (event.interaction_type !== "response_required") {
    return state;
  }

  const input = latestUserUtterance(event.transcript);
  const turn = await planTutorTurn({
    input: input || "...",
    course,
    state,
    history: event.transcript ?? []
  });

  sendRetellResponse(webSocket, {
    responseId: event.response_id,
    content: turn.response,
    noInterruptionAllowed: turn.englishFallbackUrgency === "high"
  });

  return turn.nextState;
}

export function latestUserUtterance(transcript = []) {
  for (let index = transcript.length - 1; index >= 0; index -= 1) {
    const utterance = transcript[index];
    const role = String(utterance?.role ?? "").toLowerCase();

    if (role === "user" || role === "caller") {
      return utteranceText(utterance);
    }
  }

  return "";
}

export function parseCallId(requestUrl, pathPrefix = "/llm-websocket") {
  const url = new URL(requestUrl, "http://localhost");
  const normalizedPrefix = pathPrefix.endsWith("/") ? pathPrefix.slice(0, -1) : pathPrefix;
  const match = url.pathname.match(new RegExp(`^${escapeRegex(normalizedPrefix)}/+([^/]+)$`));

  return match ? decodeURIComponent(match[1]) : "";
}

function sendRetellResponse(webSocket, {
  responseId,
  content,
  contentComplete = true,
  noInterruptionAllowed = false
}) {
  sendJson(webSocket, {
    response_type: "response",
    response_id: responseId,
    content,
    content_complete: contentComplete,
    no_interruption_allowed: noInterruptionAllowed,
    end_call: false
  });
}

function utteranceText(utterance) {
  if (typeof utterance?.content === "string") return utterance.content;
  if (typeof utterance?.text === "string") return utterance.text;
  if (typeof utterance?.transcript === "string") return utterance.transcript;

  if (Array.isArray(utterance?.words)) {
    return utterance.words
      .map((word) => word?.word ?? word?.text ?? "")
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }

  return "";
}

function sendJson(webSocket, payload) {
  if (webSocket.readyState === webSocket.OPEN) {
    webSocket.send(JSON.stringify(payload));
  }
}

function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

