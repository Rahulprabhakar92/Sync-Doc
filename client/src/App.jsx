import { useCollaborativeDoc } from "./useConllaborativeDoc";



function App() {
  const { clientId, text, handleTextChange, online, setOnline } =
    useCollaborativeDoc("demo");

  return (
    <div style={{ maxWidth: 700, margin: "40px auto", fontFamily: "sans-serif" }}>
      <p>
        You are <b>{clientId}</b> ({online ? "online" : "offline"})
      </p>

      <button onClick={() => setOnline(!online)}>
        {online ? "Go offline" : "Go online"}
      </button>

     <textarea
  value={text}
  onChange={(e) => handleTextChange(e.target.value)}
  rows={15}
  style={{
    width: "100%",
    marginTop: 12,
    padding: 12,
    fontSize: 16,
    background: "#ffffff",
    color: "#111111",
    border: "1px solid #999",
    borderRadius: 6,
  }}
/>
    </div>
  );
}

export default App;