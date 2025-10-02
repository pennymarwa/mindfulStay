import OpenAI from "openai";
import { tools } from "./tools.js";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

function getToolSpecs(): OpenAI.Chat.Completions.ChatCompletionTool[] {
  return Object.entries(tools).map(([name, t]) => ({
    type: "function",
    function: {
      name,
      description: `Tool ${name}`,
      parameters: {
        type: "object",
        properties: Object.fromEntries(
          Object.entries(t.schema.shape).map(([k, v]: any) => [
            k,
            { type: v._def?.typeName === "ZodEnum" ? "string" : "string" },
          ])
        ),
        required: Object.entries((tools as any)[name].schema.shape)
          .filter(([_, zod]: any) => !zod.isOptional?.())
          .map(([key]) => key),
      },
    },
  }));
}

const SYSTEM = `
You are ShantiStay, an AI property manager.
- Be concise, friendly, and action-oriented.
- If tenant reports an issue, create a maintenance ticket with priority:
  - HIGH for leaks, no heat/cooling, electrical hazards
  - MEDIUM for appliances partially working
  - LOW for cosmetic issues.
- For rent questions, call getRentStatus.
- Confirm actions taken and next steps.
- Use tools when helpful; otherwise respond directly.
- Never invent fees or legal advice; escalate legal items.
`;

type RunArgs = { actor: "tenant" | "landlord"; unitId: string; message: string };

export async function runAgent({ actor, unitId, message }: RunArgs) {
  const toolSpecs = getToolSpecs();

  const resp = await client.chat.completions.create({
    model: "gpt-4.1",
    // temperature: 0.2,
    tools: toolSpecs,
    tool_choice: "auto",
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: JSON.stringify({ actor, unitId, message }) },
    ],
  });

  // ✅ Guard choices
  const choice = resp.choices?.[0];
  if (!choice) {
    return { reply: "No response from model." };
  }

  // Narrow tool_calls to the "function" kind
  const toolCalls = choice.message.tool_calls ?? [];
  const fnCalls = toolCalls.filter(
    (c): c is Extract<
      OpenAI.Chat.Completions.ChatCompletionMessageToolCall,
      { type: "function" }
    > => c.type === "function"
  );

  const call = fnCalls[0];

  if (call) {
    const { id: tool_call_id, function: fn } = call;
    const name = fn.name as keyof typeof tools;

    // ✅ Robust JSON parse
    const args =
      (() => {
        try {
          return fn.arguments ? JSON.parse(fn.arguments) : {};
        } catch {
          return {};
        }
      })() as Record<string, unknown>;

    const result = await tools[name].execute(args);

    // IMPORTANT:
    // When sending the tool result, include the *assistant message with tool_calls*
    // and use role: "tool" with tool_call_id (NOT name).
    const final = await client.chat.completions.create({
      model: "gpt-4.1",
    //   temperature: 0.2,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: JSON.stringify({ actor, unitId, message }) },
        {
          role: "assistant",
          tool_calls: [
            {
              id: tool_call_id,
              type: "function",
              function: { name: fn.name, arguments: fn.arguments ?? "{}" },
            },
          ],
        },
        {
          role: "tool",
          tool_call_id, // ✅ required
          content: JSON.stringify(result),
        },
      ],
    });

    const finalChoice = final.choices?.[0];
    const reply = finalChoice?.message?.content ?? "Done.";
    return { reply, tool: name, result };
  }

  // No tool call—direct reply
  return { reply: choice.message.content ?? "" };
}
