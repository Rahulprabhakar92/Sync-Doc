import Op from "../models/Op.js";
import Snapshot from "../models/Snapshot.js";
import TextCRDT from "../lib/textCRDT.js";
import { diffToOps } from "../lib/diffToOps.js";
import { ingestOp } from "./ingestOP.js";


export async function textAt(docId, seq) {
  const snap = await Snapshot.findOne({ docId, seq: { $lte: seq } }).sort({ seq: -1 }).lean();
  const old = TextCRDT.fromState("HISTORY", snap?.state);
  const rows = await Op.find({ docId, seq: { $gt: snap?.seq || 0, $lte: seq } }).sort({ seq: 1 }).lean();
  for (const row of rows) old.apply(row.op);
  return old.getText();
}
export async function revertTo(docId,room,targetText){
  const ops=[];
  const copy=TextCRDT.fromState("SERVER",room.crdt.exportState());
  const {start,deletecount:deletedcount,inserted}=diffToOps(copy.getText(),targetText)


  for(let i=0;i<deletedcount;i++){
    const op=copy.delete(start);
    if(op) ops.push(op);
  }

  for(let i=0;i<inserted.length;i++){
    const op=copy.insert(inserted[i],start+i);
    if(op) ops.push(op)
  }

   for(const op of ops){
    await ingestOp(docId,room,op);
  }
  return ops.length;
}
