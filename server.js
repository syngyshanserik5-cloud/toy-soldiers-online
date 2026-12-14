
const WebSocket = require("ws");
const crypto = require("crypto");

const wss = new WebSocket.Server({
  port: process.env.PORT || 3000
});

const rooms = new Map();

function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

wss.on("connection", ws => {
  ws.on("message", message => {
    let data;

    try {
      data = JSON.parse(message);
    } catch {
      return;
    }

    if (data.type === "create") {
      let code;

      do {
        code = String(Math.floor(100000 + Math.random() * 900000));
      } while (rooms.has(code));

      rooms.set(code, { players: [ws] });
      ws.room = code;
      send(ws, { type: "created", code });
    }

    if (data.type === "join") {
      const room = rooms.get(String(data.code));

      if (!room) {
        send(ws, { type: "error", message: "Комната не найдена" });
        return;
      }

      if (room.players.length >= 2) {
        send(ws, { type: "error", message: "Комната заполнена" });
        return;
      }

      room.players.push(ws);
      ws.room = String(data.code);

      room.players.forEach(player =>
        send(player, { type: "start", players: room.players.length })
      );
    }

    if (data.type === "game" && ws.room) {
      const room = rooms.get(ws.room);
      if (!room) return;

      room.players.forEach(player => {
        if (player !== ws) send(player, {
          type: "game",
          state: data.state
        });
      });
    }
  });

  ws.on("close", () => {
    const room = rooms.get(ws.room);
    if (!room) return;

    room.players = room.players.filter(player => player !== ws);

    room.players.forEach(player =>
      send(player, { type: "opponent_left" })
    );

    if (room.players.length === 0) rooms.delete(ws.room);
  });
});

console.log("Toy Soldiers server started");
