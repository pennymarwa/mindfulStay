// import 'dotenv/config';
// import express from 'express';
// import cors from 'cors';

// const app = express();
// app.use(cors());
// app.use(express.json());

// app.get('/health', (_req, res) => res.json({ ok: true }));

// const PORT = process.env.PORT || 4000;
// app.listen(PORT, () => console.log(`API on http://localhost:${PORT}`));


// server.ts (or server.tsx)
import express, { type Request, type Response } from "express";
import bodyParser from "body-parser"; 
import { runAgent } from "./agent.js";
import { voiceRouter } from "./routes/voice.js";

const app = express();
app.use(bodyParser.json()); // so req.body works
app.use(bodyParser.urlencoded({ extended: true })); // Twilio posts form-encoded
app.use("/voice", voiceRouter);

app.post("/agent/chat", async (req: Request, res: Response) => {
  try {
    const { actor, unitId, message } = req.body as {
      actor: "tenant" | "landlord";
      unitId: string;
      message: string;
    };

    const out = await runAgent({ actor, unitId, message });
    res.json(out);
  } catch (e: any) {
    console.error(e);
    res.status(500).json({ error: "agent_failed", detail: e.message });
  }
});

app.listen(4000, () => {
  console.log("API on http://localhost:4000");
});

