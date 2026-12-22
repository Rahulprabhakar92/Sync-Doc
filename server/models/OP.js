import mongoose, { Schema } from "mongoose";

const opSchema=new mongoose.Schema({
    docId:{type:String,required:true},
    seq:{type:Number,required:true},
    opKey:{type:String,required:true},
    op:{type:Object,required:true}
},{timestamps:true});

opSchema.index({docId:1,opKey:1},{unique:true});
opSchema.index({docId:1,seq:1});

export default mongoose.model("OP",opSchema);

