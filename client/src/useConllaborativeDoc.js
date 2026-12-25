import { useEffect, useRef, useState } from "react";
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

export function useCollaborativeDoc(docId='demo'){
    const [clientId]=useState(()=>crypto.randomUUID().slice(0,6));
    const [text,setText] =useState("");
    const [online,setOnline]=useState(true);

    const crdtRef=useRef(null);
    const wsRef=useRef(null);
    const lastSeqRef=useRef(0);
    const queueRef=useRef([]);

    useEffect(()=>{
        if(!online) return;
        if(!crdtRef.current) crdtRef.current=new TextCRDT(clientId);
        const crdt=crdtRef.current;
        let synced= false;

        const ws=new WebSocket(
             `ws://localhost:3000/ws?docId=${docId}&since=${lastSeqRef.current}`,
        );
        wsRef.current=ws;

        ws.onopen=()=>{
            for(const op of queueRef.current){
                ws.send(JSON.stringify({type:"op",op}));
            }

        };

       ws.onmessage=(event)=>{
        const msg=JSON.parse(event.data);
        if(msg.type==='sync'){
            for(const {seq,op} of msg.ops){
            crdt.apply(op);
            lastSeqRef.current=Math.max(lastSeqRef.current,seq)
            }
            synced=true;
        }else if(msg.type==='op'){
            crdt.apply(msg.op)
            if(synced) lastSeqRef.current=Math.max(lastSeqRef.current,msg.seq)
        }else if(msg.type ==="ack"){
            queueRef.current=queueRef.current.filter(op=>opKey(op)!==msg.key);
        }
        setText(crdt.getText());
       }

       return(()=>ws.close());

    },[online,docId,clientId])
    const opKey = (op) => (op.targetId ? `del:${op.targetId}` : `ins:${op.id}`);

    const sendop=(op)=>{
        const ws=wsRef.current;
        queueRef.current.push(op);

        if(ws && ws.readyState === WebSocket.OPEN){
            ws.send(JSON.stringify({type:"op",op}));
        }
    };

    const handleTextChange=(newText)=>{
        if(!crdtRef.current) crdtRef.current=new TextCRDT(clientId);
        const crdt=crdtRef.current;

        const {start,deletecount,inserted}=diffToOps(crdt.getText(),newText);

        for(let i=0;i<deletecount;i++){
            const op=crdt.delete(start);
            if(op){
                sendop(op);
            }
        }

        for(let i=0;i<inserted.length;i++){
            const op=crdt.insert(inserted[i],start+i);
            sendop(op);
        }

        setText(crdt.getText())
    }

    return {clientId,text,handleTextChange,online,setOnline};

}