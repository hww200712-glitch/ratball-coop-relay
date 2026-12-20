// Minimal Cloudflare Workers + Durable Objects room-code WebSocket relay for Ratball 2P co-op.
// Uses the WebSocket Hibernation API to stay well inside the free tier (100k req/day, 20:1 WS ratio).

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return new Response("ok", { status: 200 });
    }
    if (url.pathname !== "/ws") {
      return new Response("Ratball Co-op Relay", { status: 200 });
    }
    const room = (url.searchParams.get("room") || "").trim().toUpperCase();
    if (!room || room.length > 8) {
      return new Response("Missing or invalid room code", { status: 400 });
    }
    const id = env.ROOMS.idFromName(room);
    const stub = env.ROOMS.get(id);
    return stub.fetch(request);
  },
};

export class CoopRoom {
  constructor(ctx) {
    this.ctx = ctx;
  }

  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected WebSocket upgrade", { status: 426 });
    }
    const existing = this.ctx.getWebSockets();
    const role = new URL(request.url).searchParams.get("role") || (existing.length === 0 ? "host" : "client");
    // Evict stale socket with the same role so reconnecting players aren't blocked by 403.
    for (const old of existing) {
      const tags = this.ctx.getTags(old) || [];
      if (tags.includes(role)) {
        try { old.close(4000, "replaced"); } catch {}
      }
    }
    const active = this.ctx.getWebSockets().filter((ws) => {
      try { return ws.readyState === 1; } catch { return false; }
    });
    if (active.length >= 2) {
      return new Response("Room is full (2/2)", { status: 403 });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server, [role]);

    const sockets = this.ctx.getWebSockets();
    if (sockets.length >= 2) {
      for (const ws of sockets) {
        try { ws.send(JSON.stringify({ t: "peer_joined" })); } catch {}
      }
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    if (typeof message === "string" && message.includes('"t":"ping"')) {
      try { ws.send(JSON.stringify({ t: "pong" })); } catch {}
      return;
    }
    const sockets = this.ctx.getWebSockets();
    for (const peer of sockets) {
      if (peer !== ws) {
        try { peer.send(message); } catch {}
      }
    }
  }

  async webSocketClose(ws) {
    const sockets = this.ctx.getWebSockets();
    for (const peer of sockets) {
      if (peer !== ws) {
        try { peer.send(JSON.stringify({ t: "peer_left" })); } catch {}
      }
    }
  }
}
