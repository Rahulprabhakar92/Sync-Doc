
import Op from "../models/Op.js";
import Snapshot from "../models/Snapshot.js";
import { opKey, isValidOp } from "../lib/ops.js";
import { broadcast } from "../sync/rooms.js";

const SNAPSHOT_INTERVAL = 100;

export async function ingestOp(docId, room, op) {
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
