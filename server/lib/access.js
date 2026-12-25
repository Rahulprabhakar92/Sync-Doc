import { verifyToken } from "./auth";
import Doc from "../models/Doc";

export function requrieAuth(req,res,next){
    try{
        req.userId=verifyToken(req.headers.authorization?.split(" ")[1].userId);
        next();
    }catch(e){
        res.status(401).json({error:"please log in"});
    }
}

export async function getRole(docId,userId){
    const doc=await doc.findOne({ docId }).lean();
    return doc?.members.find((m)=>m.userId===userId)?.role || null;

}