import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const failure = (e: unknown, fallback: string) => ({
  ok: false as const,
  error: e instanceof Error && e.message ? e.message : fallback,
});

export const ytSearch = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ q: z.string().trim().min(1).max(200) }).parse(d))
  .handler(async ({ data }) => {
    try {
      const { youtubeSearch } = await import("./media.server");
      return { ok: true as const, results: await youtubeSearch(data.q) };
    } catch (e) {
      return failure(e, "Search isn't available right now.");
    }
  });

export const ytStream = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.string().regex(/^[\w-]{6,20}$/) }).parse(d))
  .handler(async ({ data }) => {
    try {
      const { youtubeStream } = await import("./media.server");
      return { ok: true as const, ...(await youtubeStream(data.id)) };
    } catch (e) {
      return failure(e, "This video can't be played here.");
    }
  });

export const scSearch = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ q: z.string().trim().min(1).max(200) }).parse(d))
  .handler(async ({ data }) => {
    try {
      const { soundcloudSearch } = await import("./media.server");
      return { ok: true as const, results: await soundcloudSearch(data.q) };
    } catch (e) {
      return failure(e, "Search isn't available right now.");
    }
  });

export const scStream = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        url: z
          .string()
          .url()
          .max(500)
          .refine((u) => /^https:\/\/(www\.|m\.)?soundcloud\.com\//.test(u)),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    try {
      const { soundcloudStream } = await import("./media.server");
      return { ok: true as const, ...(await soundcloudStream(data.url)) };
    } catch (e) {
      return failure(e, "This track can't be played here.");
    }
  });
