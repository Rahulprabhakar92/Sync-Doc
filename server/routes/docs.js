import { Router } from "express";
import Op from "../models/Op.js";
import { loadRoom } from "../sync/rooms.js";
import { textAt, revertTo } from "../sync/history.js";

const router=Router();
const route = (fn) => (req, res) =>
  fn(req, res).catch((err) => { console.error(err); res.status(500).json({ error: "server error" }); });


router.get("/:id", route(async (req, res) => {
  const room = await loadRoom(req.params.id);
  res.json({ seq: room.seq, text: room.crdt.getText() });
}));
router.get("/:id/history", route(async (req, res) => {
  const rows = await Op.find({ docId: req.params.id }).sort({ seq: -1 }).limit(100).lean();
  res.json(rows.map(({ seq, op }) => ({ seq, op })));
}));

router.post("/:id/revert",route(async(req,res)=>{
  const docId=req.params.id;
  const toSeq=Number(req.body.seq);
  const room=await loadRoom(docId)
  if(!Number.isInteger(toSeq)){
    return res.status(400).json({error:"bad seq"});
  }

  const task=room.queue.then(async()=>revertTo(docId,room,await textAt(docId,toSeqseq)))
  room.queue=task.catch(()=>{}); //same line as live typing 
  res.json({changed:await task});
}))

export default router;
