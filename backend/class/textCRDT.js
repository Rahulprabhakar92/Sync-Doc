class TextCRDT{
    constructor(clientId){
        this.clientId=clientId;
        this.clock=0;
        this.nodes=new Map();
        this.pendingDeletes=new Set();
    }

    insert(char,index){
        const visible=this.getVisibleNodes();
        const prevId=index===0?"ROOT":visible[index-1].id;

        this.clock+=1;
        const op={
            type:'insert',
            id:`${this.clock}:${this.clientId}`,
            clock:this.clock,
            clientId:this.clientId,
            char,
            prevId
        };
        this.apply(op);
        return op;
    }

    delete(index){
        const visible=this.getVisibleNodes();
        const target=visible[index];
        if(!target) return null;
        this.clock+=1;
        const op={
            type:'delete',
            clock:this.clock,
            targetId:target.id
        }
        this.apply(op);
        return op;
    }
    apply(op){
        this.clock=Math.max(this.clock,op.clock);

        if(op.type === 'insert'){
            if(this.nodes.has(op.id)){
                return;
            }
            const alreadydeleted=this.pendingDeletes.has(op.id);

            if(alreadydeleted){
                this.pendingDeletes.delete(op.id);
            }
            this.nodes.set(op.id,{
                id:op.id,
                clock:op.clock,
                clientId:op.clientId,
                char:op.char,
                prevId:op.prevId,
                deleted:alreadydeleted,
            })
        }
        if(op.type === 'delete'){
            if(this.nodes.has(op.targetId)){
                let current=this.nodes.get(op.targetId);
                current.deleted=true;
            }else{
                this.pendingDeletes.add(op.targetId);
            }

        }

    }

    getVisibleNodes(){
        const result=[];

        const nodes=(parentId)=>{
            const children=[...this.nodes.values()]
                .filter((n)=> n.prevId === parentId)
                .sort((a,b)=>{
                    if(b.clock !== a.clock) return b.clock - a.clock;
                    return b.clientId > a.clientId ? 1:b.clientId <a.clientId ? -1 :0;
                })
                for(const child of children){
                    if(!child.deleted) result.push(child);
                    nodes(child.id);
                }
        }

        nodes("ROOT");
        return result;
    }

    getText(){
        return this.getVisibleNodes().map((n)=>n.char).join("");
    }
} 

// --- Quick test (run: node crdt.js) ---
const a = new TextCRDT("A");
const b = new TextCRDT("B");

const op1 = a.insert("a", 0);
b.apply(op1); // both now have "a"

// Offline concurrent edits at the same spot (after "a")
const opA = a.insert("X", 1);
const opB = b.insert("Y", 1);

// Sync in opposite orders
a.apply(opB);
b.apply(opA);

console.log("A:", a.getText()); // should be "aYX"
console.log("B:", b.getText()); // should be "aYX"