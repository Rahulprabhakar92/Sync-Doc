import mongoose from "mongoose";

const snapShotSchema=new mongoose.Schema({
    docId:{type:String,requried:true},
    seq:{type:String,requried:true},
    state:{type:Object,requried:true},
},{timestamps:true});

snapShotSchema.index({ docId: 1, seq: -1 }); 

export default mongoose.model("Snapshot", snapShotSchema);