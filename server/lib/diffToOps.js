
export function diffToOps(oldText,newText){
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
