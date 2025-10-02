import { useEffect, useState } from 'react';
import './App.css';
import { api } from './lib/api';

// function App() {
//   const [count, setCount] = useState(0)

//   return (
//       <div className="min-h-screen flex items-center justify-center">
//         <div className="p-8 rounded-2xl shadow">
//           <h1 className="text-3xl font-bold">ShantiStay</h1>
//           <p className="mt-2">Hello Tailwind 👋</p>
//         </div>
//       </div>
//     );
// }


function App() {
  const [msg, setMsg] = useState("");
  const [log, setLog] = useState<string[]>([]);

  async function send() {
    const r = await api.post('/agent/chat', {
      actor: 'tenant',
      unitId: 'UNIT-101',
      message: msg
    });
    setLog(l => [...l, `> ${msg}`, r.data.reply]);
    setMsg("");
  }

  return (
    <div className="min-h-screen p-6 max-w-2xl mx-auto space-y-4">
      <h1 className="text-2xl font-bold">ShantiStay Agent</h1>
      <div className="flex gap-2">
        <input
          className="flex-1 border rounded px-3 py-2"
          value={msg}
          onChange={e => setMsg(e.target.value)}
          placeholder="e.g., there's water leaking under my sink"
        />
        <button className="px-4 py-2 bg-black text-white rounded" onClick={send}>Send</button>
      </div>
      <div className="space-y-2">
        {log.map((l, i) => <div key={i} className="p-2 bg-gray-100 rounded">{l}</div>)}
      </div>
    </div>
  );
}

export default App
