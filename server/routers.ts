import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { getDemoCases, processDemoCase } from "./transactionEngine";
import { z } from "zod";
import { runLive, approveLive, listAudit } from "./live";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  transactions: router({
    demoCases: publicProcedure.query(() => getDemoCases()),
    live: publicProcedure.input(z.object({ source: z.enum(["text", "voice", "photo"]), customer: z.string(), text: z.string().optional(), fileBase64: z.string().optional(), format: z.string().optional() })).mutation(({ input }) => runLive(input)),
    approveLive: publicProcedure.input(z.object({ id: z.string() })).mutation(({ input }) => approveLive(input.id)),
    audit: publicProcedure.query(() => listAudit()),
    process: publicProcedure.input((value: unknown) => {
      if (!value || typeof value !== "object" || !("caseId" in value) || typeof (value as { caseId?: unknown }).caseId !== "string") {
        throw new Error("caseId is required");
      }
      return value as { caseId: string };
    }).mutation(({ input }) => processDemoCase(input.caseId)),
  }),

  // TODO: add feature routers here, e.g.
  // todo: router({
  //   list: protectedProcedure.query(({ ctx }) =>
  //     db.getUserTodos(ctx.user.id)
  //   ),
  // }),
});

export type AppRouter = typeof appRouter;
