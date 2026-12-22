import "dotenv/config";
import express from "express";
import http from "http";
import cors from "cors";
import mongoose from "mongoose";
import { WebSocketServer, WebSocket } from "ws";
import Op from "./models/Op.js";
import Snapshot from "./models/Snapshot.js";
import TextCRDT from "./textCRDT.js";

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });
const rooms = new Map();
const SNAPSHOT_INTERVAL = 5;

const opKey = (op) => (op.targetId ? `del:${op.targetId}` : `ins:${op.id}`);
const isValidOp = (op) =>
  Boolean(op && typeof op === "object" && (op.id || op.targetId)); // adjust to your op shape

function broadcast(room, payload) {
  const data = JSON.stringify(payload);
  for (const client of room.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(data);
  }
}

async function loadRoom(docId) {
  if (rooms.has(docId)) return rooms.get(docId);

  const snap = await Snapshot.findOne({ docId }).sort({ seq: -1 }).lean();
  const crdt = TextCRDT.fromState("SERVER", snap?.state);
  let seq = snap?.seq || 0;

  const ops = await Op.find({ docId, seq: { $gt: seq } }).sort({ seq: 1 }).lean();
  const seenOps = new Set();
  for (const entry of ops) {
    crdt.apply(entry.op);
    seenOps.add(entry.opKey);
    seq = entry.seq;
  }

  const room = { crdt, seq, seenOps, clients: new Set(), queue: Promise.resolve() };
  rooms.set(docId, room);
  return room;
}

async function ingestOp(docId, room, op) {
  if (!isValidOp(op)) return null;

  const key = opKey(op);
  if (room.seenOps.has(key)) return null;

  const nextSeq = room.seq + 1;

  try {
    await Op.create({ docId, seq: nextSeq, opKey: key, op });
  } catch (err) {
    if (err.code === 11000) {
      room.seenOps.add(key);
      return null;
    }
    throw err;
  }

  room.seenOps.add(key);
  room.seq = nextSeq;
  room.crdt.apply(op);

  if (nextSeq % SNAPSHOT_INTERVAL === 0) {
    try {
      await Snapshot.create({ docId, seq: nextSeq, state: room.crdt.exportState() });
    } catch (err) {
      console.error("snapshot failed:", err); // edit is saved, so keep going
    }
  }

  broadcast(room, { type: "op", seq: nextSeq, op });
  return { seq: nextSeq, op };
}

wss.on("connection", async (ws, req) => {
  const url = new URL(req.url, "http://localhost");
  const docId = url.searchParams.get("docId") || "demo";
  const rawSince = Number(url.searchParams.get("since") || 0);
  const since = Number.isInteger(rawSince) && rawSince >= 0 ? rawSince : 0;
  const roomReady = loadRoom(docId);

  ws.isAlive = true;
  ws.on("pong", () => { ws.isAlive = true; });
  ws.on("error", (err) => console.error("ws error:", err));

  ws.on("message", (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (msg?.type !== "op") return;

    roomReady
      .then((room) => {
        room.queue = room.queue
          .then(() => ingestOp(docId, room, msg.op))
          .catch((err) => console.error("ingestOp error:", err));
      })
      .catch(() => {});
  });

  ws.on("close", () => {
    roomReady.then((room) => room.clients.delete(ws)).catch(() => {});
  });

  try {
    const room = await roomReady;
    room.clients.add(ws);
    const missed = await Op.find({ docId, seq: { $gt: since } }).sort({ seq: 1 }).lean();
    ws.send(JSON.stringify({ type: "sync", ops: missed.map((m) => ({ seq: m.seq, op: m.op })) }));
  } catch (err) {
    console.error("connection error:", err);
    ws.close(1011, "server error");
  }
});

setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
}, 30000);

const PORT = process.env.PORT || 3000;
await mongoose.connect(process.env.MONGO_URI);
console.log("MongoDB connected");
server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));