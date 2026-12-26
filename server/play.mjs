import TextCRDT from "./lib/textCRDT.js";               // use your CRDT
const doc = new TextCRDT("A");                          // empty document, typed by "A"
for (let i = 0; i < 20000; i++) doc.insert("a", i);     // type "a" at the end, 20,000 times
console.log(doc.getText().length); 