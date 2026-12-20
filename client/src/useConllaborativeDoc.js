import { useRef, useState } from "react";
import TextCRDT from "./textCRDT";

function diffToOps(oldText,newText){
    let start=0;
    while(
        start < oldText.length &&
        start < newText.length &&
        oldText[start] === newText[start]   
    ){
        start++;
    }
    let oldEnd=oldText.length;
    let newEnd=newText.length;
    while(
        oldEnd> start &&
        newEnd> start &&
        oldText[oldEnd - 1] === newText[newEnd -1]
    ){
        oldEnd--;
        newEnd--;
    }

    return{
        start,
        deletecount:oldEnd-start,
        inserted:newText.slice(start,newEnd)
    }
}

export function useCollaborativeDoc(){
    const [clientId]=useState(()=>crypto.randomUUID().slice(0,6));
    const [text,setText] =useState("");

    const crdtRef=useRef(null);

    const handleTextChange=(newText)=>{
        if(!crdtRef.current) crdtRef.current=new TextCRDT(clientId);
        const crdt=crdtRef.current;

        const {start,deletecount,inserted}=diffToOps(crdt.getText(),newText);

        for(let i=0;i<deletecount;i++){
            const op=crdt.delete(start);
            if(op){
                console.log("DELETE".op,"node:",crdt.nodes,get(op.targetId))
            }
        }

        for(let i=0;i<inserted.length;i++){
            const op=crdt.insert(inserted[i],start+i);
            console.log("INSERT",op,"total",crdt.nodes.size);
        }

        setText(crdt.getText())
    }

    return {clientId,text,handleTextChange};

}