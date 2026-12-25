import { WebSocket } from "ws";
import Op from "../models/Op.js";
import Snapshot from "../models/Snapshot.js";
import TextCRDT from "../lib/textCRDT.js";




const rooms = new Map();
const loadingRooms=new Map();

export async function readRoom(docId) {
  console.log("loading Room",docId);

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

export async function loadRoom(docId) {
  if(rooms.has(docId)) return rooms.get(docId);

  if(!loadingRooms.get(docId)) {
    loadingRooms.set(docId,readRoom(docId).finally(()=>loadingRooms.delete(docId)));
  }

  return loadingRooms.get(docId);
}

export function broadcast(room, payload) {
  const data = JSON.stringify(payload);
  for (const client of room.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(data);
  }
}
