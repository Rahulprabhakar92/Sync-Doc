

class TextCRDT{
    constructor(clientId){
        this.clientId=clientId;
        this.clock=0;
        this.nodes=new Map();
        this.children=new Map();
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
            // this.nodes.set(op.id,{
            //     id:op.id,
            //     clock:op.clock,
            //     clientId:op.clientId,
            //     char:op.char,
            //     prevId:op.prevId,
            //     deleted:alreadydeleted,
            // })
            const node={
                id:op.id,
                clock:op.clock,
                clientId:op.clientId,
                char:op.char,
                prevId:op.prevId,
                deleted:alreadydeleted
            }
            this.nodes.set(op.id,node);
            if(!this.children.has(op.prevId)){
                this.children.set(op.prevId,[]);
            }
            this.children.get(op.prevId).push(node);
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

        const sorted=(parentId)=>[...(this.children.get(parentId) || [])].sort((a,b)=>{
                if(b.clock!==a.clock) return b.clock - a.clock;
                return b.clientId > a.clientId ? 1:b.clientId<a.clientId?-1:0
            })
            const stack=sorted("ROOT").reverse();

            while(stack.length>0){
                const node=stack.pop();
                if(!node.deleted) result.push(node);
                for(const child of sorted(node.id).reverse()) stack.push(child);
            }
            return result;
        }


    getText(){
        return this.getVisibleNodes().map((n)=>n.char).join("");
    }

    exportState(){
        return{
            clock:this.clock,
            nodes:[...this.nodes.values()],
            pendingDeletes:[...this.pendingDeletes]
        };
    }

    static fromState(clientId,state){
        const crdt=new TextCRDT(clientId);
        if(!state) return crdt;
        crdt.clock=state.clock;
        crdt.pendingDeletes=new Set(state.pendingDeletes||[]);

        for(const node of state.nodes || []){
            crdt.nodes.set(node.id,node);
            if(!crdt.children.has(node.prevId)) crdt.children.set(node.prevId,[]);
            crdt.children.get(node.prevId).push(node);
        }
        return crdt;

    }
} 
export default TextCRDT;