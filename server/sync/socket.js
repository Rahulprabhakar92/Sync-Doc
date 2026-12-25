import { WebSocketServer, WebSocket } from "ws";
import Op from "../models/Op.js";
import { opKey } from "../lib/ops.js";
import { loadRoom } from "./rooms.js";
import { ingestOp } from "./ingestOP.js";
import { getRole } from "../lib/access.js";



export function attachSocket(server) {
const wss = new WebSocketServer({ server, path: "/ws" });
wss.on("connection", async (ws, req) => {
  const url = new URL(req.url, "http://localhost");
  const docId = url.searchParams.get("docId") || "demo";
  const rawSince = Number(url.searchParams.get("since") || 0);
  const since = Number.isInteger(rawSince) && rawSince >= 0 ? rawSince : 0;
  
  ws.isAlive = true;
  ws.on("pong", () => { ws.isAlive = true; });
  ws.on("error", (err) => console.error("ws error:", err));
  
  // who are you?
  let userId;
  try { userId = verifyToken(url.searchParams.get("token")).userId; }
  catch { return ws.close(1008, "please log in"); }

  const roomReady = loadRoom(docId);
  const ready=Promise.all([roomReady,getRole(docId,userId)]);
  
  ws.on("message", (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (msg?.type !== "op") return;

    ready
      .then(([room,role]) => {
        if(role!=='owner' && role!=='editor') return;
        room.queue = room.queue
          .then(async()=>{
            await ingestOp(docId,room,msg.op);
            ws.send(JSON.stringify({type:'ack',key:opKey(msg.op)}));
          }).catch((err)=> console.error("ingestOP error",err));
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
}

