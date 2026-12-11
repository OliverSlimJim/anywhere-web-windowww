import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const failure = (e: unknown, fallback: string) => ({
  ok: false as const,
  error: e instanceof Error && e.message ? e.message : fallback,
});

const scUrl = z
  .string()
  .url()
  .max(500)
  .refine((u) => /^https:\/\/(www\.|m\.)?soundcloud\.com\//.test(u));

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

export const scSearchPlaylists = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ q: z.string().trim().min(1).max(200) }).parse(d))
  .handler(async ({ data }) => {
    try {
      const { soundcloudSearchPlaylists } = await import("./media.server");
      return { ok: true as const, results: await soundcloudSearchPlaylists(data.q) };
    } catch (e) {
      return failure(e, "Playlist search isn't available right now.");
    }
  });

export const scStream = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ url: scUrl }).parse(d))
  .handler(async ({ data }) => {
    try {
      const { soundcloudStream } = await import("./media.server");
      return { ok: true as const, ...(await soundcloudStream(data.url)) };
    } catch (e) {
      return failure(e, "This track can't be played here.");
    }
  });

export const scPlaylist = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ url: scUrl }).parse(d))
  .handler(async ({ data }) => {
    try {
      const { soundcloudPlaylist } = await import("./media.server");
      return { ok: true as const, ...(await soundcloudPlaylist(data.url)) };
    } catch (e) {
      return failure(e, "This playlist can't be loaded here.");
    }
  });

export const scArtist = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ url: scUrl }).parse(d))
  .handler(async ({ data }) => {
    try {
      const { soundcloudArtist } = await import("./media.server");
      return { ok: true as const, ...(await soundcloudArtist(data.url)) };
    } catch (e) {
      return failure(e, "This artist page can't be loaded here.");
    }
  });
