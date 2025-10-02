import { z } from "zod";

// Fake DB for demo
const tickets: any[] = [];

export const tools = {
  createMaintenanceTicket: {
    schema: z.object({
      unitId: z.string(),
      description: z.string(),
      priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM")
    }),
    // do real DB create instead of pushing to array
    execute: async (args: any) => {
      const t = { id: Date.now().toString(), status: "OPEN", ...args };
      tickets.push(t);
      return t;
    }
  },

  getRentStatus: {
    schema: z.object({
      unitId: z.string(),
      month: z.string().optional() // e.g. "2025-08"
    }),
    execute: async (args: any) => {
      // TODO: fetch from Payments table
      return { unitId: args.unitId, month: args.month ?? "current", status: "PAID", amount: 1500, paidOn: "2025-08-01" };
    }
  },

  scheduleVendor: {
    schema: z.object({
      ticketId: z.string(),
      trade: z.enum(["PLUMBER","ELECTRICIAN","HVAC","GENERAL"]),
      when: z.string().optional() // ISO datetime
    }),
    execute: async (args: any) => {
      // TODO: integrate Thumbtack/Angi or internal vendor list
      return { confirmation: "VENDOR-12345", eta: args.when ?? "2025-08-25T10:00:00Z", ...args };
    }
  },

  sendTenantMessage: {
    schema: z.object({
      unitId: z.string(),
      channel: z.enum(["SMS","EMAIL"]).default("SMS"),
      body: z.string()
    }),
    execute: async (args: any) => {
      // TODO: Twilio/Email
      return { delivered: true, ...args };
    }
  }
};
