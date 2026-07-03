import http from "node:http";
import { loadCurriculum } from "../curriculum/loadCurriculum.js";
import { attachRetellWebSocket } from "../retell/retellWebSocket.js";
import { planTutorTurn } from "../tutor/responsePlanner.js";

const port = Number(process.env.PORT ?? 3000);
const curriculum = await loadCurriculum();

const server = http.createServer(async (request, response) => {
  try {
    if (request.method === "GET" && request.url === "/health") {
      return sendJson(response, 200, { ok: true });
    }

    if (request.method === "GET" && request.url === "/chapters") {
      return sendJson(response, 200, {
        chapters: curriculum.chapters.map(({ id, kind, title, relativePath }) => ({
          id,
          kind,
          title,
          relativePath
        }))
      });
    }

    if (request.method === "POST" && request.url === "/turn") {
      const body = await readJson(request);
      const input = typeof body.input === "string" ? body.input : "";

      if (!input.trim()) {
        return sendJson(response, 400, { error: "Missing non-empty `input`." });
      }

      return sendJson(response, 200, await planTutorTurn({
        input,
        curriculum,
        state: body.state ?? {},
        history: Array.isArray(body.history) ? body.history : []
      }));
    }

    return sendJson(response, 404, { error: "Not found" });
  } catch (error) {
    return sendJson(response, 500, {
      error: "Internal server error",
      detail: error.message
    });
  }
});

attachRetellWebSocket(server, { curriculum });

server.listen(port, () => {
  console.log(`Tutor backend listening on http://localhost:${port}`);
  console.log(`Retell websocket available at ws://localhost:${port}/llm-websocket/{call_id}`);
});

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8"
  });
  response.end(JSON.stringify(payload, null, 2));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let data = "";

    request.on("data", (chunk) => {
      data += chunk;
      if (data.length > 1_000_000) {
        request.destroy();
        reject(new Error("Request body too large"));
      }
    });

    request.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });

    request.on("error", reject);
  });
}

