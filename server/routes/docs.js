import { Router } from "express";
import Op from "../models/Op.js";
import { loadRoom } from "../sync/rooms.js";
import { textAt, revertTo } from "../sync/history.js";
import Doc from "../models/Doc.js";
import { getRole } from "../lib/access.js";

const router=Router();
const route = (fn) => (req, res) =>
  fn(req, res).catch((err) => { console.error(err); res.status(500).json({ error: "server error" }); });


router.get("/:id", route(async (req, res) => {
    const docId=req.params.id;
    const userId=req.userId;

    const role=await getRole(docId,userId);

    if(!role) return res.status(403).json({ error: "not allowed" });
  const room = await loadRoom(req.params.id);
  res.json({ seq: room.seq, text: room.crdt.getText() });
}));

router.get("/:id/history", route(async (req, res) => {
    const userId=req.userId;
    const docId=req.params.id;
    const role=await getRole(docId,userId);
    if(!role) return res.status(403).json({ error: "not allowed" });
    const rows = await Op.find({ docId: req.params.id }).sort({ seq: -1 }).limit(100).lean();
  res.json(rows.map(({ seq, op }) => ({ seq, op })));
}));

router.post("/:id/revert",route(async(req,res)=>{
  const docId=req.params.id;
  const toSeq=Number(req.body.toSeq);
  const userId=req.userId;

      const userRole=await getRole(docId,userId);
      
      if(userRole !== "owner" && userRole !== "editor"){
         return res.status(403).json({ error: "not allowed" });
      }
        const room=await loadRoom(docId);
        if(!Number.isInteger(toSeq) || toSeq < 0 || toSeq > room.seq){
            return res.status(400).json({error:"bad seq"});
        }
        const task=room.queue.then(async ()=>revertTo(docId,room,await textAt(docId,toSeq)))
        room.queue=task.catch(()=>{})
        res.json({changed:await task});
}))

router.post("/:id/create",route(async (req,res)=>{

    try{
        await Doc.create({docId:req.params.id,memebers:[{userId:req.userId,role:"owner"}]});
    }catch(e){
        if (err.code === 11000) return res.status(409).json({ error: "doc already exists" });
    throw err;
  }
  res.status(201).json({ role: "owner" });
}));

router.post("/:id/share", route(async (req, res) => {
  const docId = req.params.id;
  if ((await getRole(docId, req.userId)) !== "owner")
    return res.status(403).json({ error: "only the owner can share" });

  const { email, role } = req.body || {};
  if (typeof email !== "string" || !["editor", "viewer"].includes(role))
    return res.status(400).json({ error: "need email and role" });

  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user) return res.status(404).json({ error: "no such user" });
  const userId = String(user._id);
  if (userId === req.userId) return res.status(400).json({ error: "you are the owner" });

  const changed = await Doc.updateOne({ docId, "members.userId": userId }, { $set: { "members.$.role": role } });
  if (!changed.matchedCount)
    await Doc.updateOne({ docId, "members.userId": { $ne: userId } }, { $push: { members: { userId, role } } });
  res.json({ email, role });
}));
export default router;
