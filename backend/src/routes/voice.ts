import express from "express";
import twilio from "twilio";
import { runAgent } from "../agent.js"; // Keep .js for ESM imports

export const voiceRouter = express.Router();

// ✅ Use VoiceResponse directly
const VoiceResponse = twilio.twiml.VoiceResponse;

// 📍 Build absolute webhook URL
function abs(req: express.Request, path: string): string {
  const proto = (req.headers["x-forwarded-proto"] as string) || req.protocol;
  const host = req.headers.host;
  return `${proto}://${host}${path}`;
}

// 🗣️ Add a spoken message to the response
function say(vr: twilio.twiml.VoiceResponse, text: string, voice: "alice" | "Polly.Joanna" = "alice") {
  vr.say({ voice }, text);
}

// 🔁 Build a gather prompt for speech input
function gatherPrompt(req: express.Request, prompt: string, actionPath: string): string {
  const vr = new VoiceResponse();
  const g = vr.gather({
    input: ["speech"],
    language: "en-US",
    speechTimeout: "auto",
    action: abs(req, actionPath),
    method: "POST",
  });
  say(g, prompt, "alice");
  say(vr, "I didn't catch that. Let's try again.", "alice");
  vr.redirect(abs(req, actionPath.replace("/handle-gather", "/incoming")));
  return vr.toString();
}

// ☎️ Inbound Call Handler
voiceRouter.post("/incoming", async (req, res) => {
  try {
    console.log("📞 Incoming call:", req.body);

    const callSid = (req.body.CallSid as string) || "";
    const unitId =
      (req.query.unitId as string) ||
      (req.body.To as string) || "UNIT-101";

    const intro =
      `Hi, this is ShantiStay. You can say things like, ` +
      `"There is water leaking in my bathroom" or "Did I pay rent for August?"`;

    const twiml = gatherPrompt(
      req,
      intro,
      `/voice/handle-gather?unitId=${encodeURIComponent(unitId)}&callSid=${encodeURIComponent(callSid)}`
    );

    res.type("text/xml").send(twiml);
  } catch (e) {
    console.error("❌ Error in /incoming:", e);
    const vr = new VoiceResponse();
    say(vr, "Sorry, something went wrong. Please try again later.");
    res.type("text/xml").send(vr.toString());
  }
});

// 🎙️ Handle Speech Input from <Gather>
voiceRouter.post("/handle-gather", async (req, res) => {
  try {
    console.log("🗣️ Transcribed speech:", req.body);

    const speech = (req.body.SpeechResult as string) || "";
    const unitId = (req.query.unitId as string) || "UNIT-101";
    const callSid =
      (req.query.callSid as string) ||
      (req.body.CallSid as string) || "";

    if (!speech.trim()) {
      const twiml = gatherPrompt(
        req,
        "Sorry, I didn't hear you. What can I help you with?",
        `/voice/handle-gather?unitId=${encodeURIComponent(unitId)}&callSid=${encodeURIComponent(callSid)}`
      );
      return res.type("text/xml").send(twiml);
    }

    const out = await runAgent({
      actor: "tenant",
      unitId,
      message: speech,
    });

    const reply = (out.reply || "Okay.").slice(0, 3000); // Limit TTS length
    const vr = new VoiceResponse();
    say(vr, reply, "alice");

    vr.redirect(abs(req, `/voice/incoming?unitId=${encodeURIComponent(unitId)}&callSid=${encodeURIComponent(callSid)}`));
    res.type("text/xml").send(vr.toString());
  } catch (e) {
    console.error("❌ Error in /handle-gather:", e);
    const vr = new VoiceResponse();
    say(vr, "Sorry, I had trouble handling that. Goodbye.");
    res.type("text/xml").send(vr.toString());
  }
});
