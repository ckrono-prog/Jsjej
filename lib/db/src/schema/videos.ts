import { pgTable, text, integer, timestamp, jsonb, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const videosTable = pgTable("videos", {
  id: serial("id").primaryKey(),
  youtubeId: text("youtube_id").notNull().unique(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  thumbnailUrl: text("thumbnail_url").notNull(),
  channelName: text("channel_name").notNull(),
  channelId: text("channel_id").notNull().default(""),
  channelAvatarUrl: text("channel_avatar_url").notNull().default(""),
  viewCount: integer("view_count").notNull().default(0),
  likeCount: integer("like_count").notNull().default(0),
  commentCount: integer("comment_count").notNull().default(0),
  duration: text("duration").notNull().default(""),
  publishedAt: timestamp("published_at").notNull().defaultNow(),
  category: text("category").notNull().default("General"),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  embedUrl: text("embed_url").notNull(),
  isTrending: integer("is_trending").notNull().default(0),
  fetchedAt: timestamp("fetched_at").notNull().defaultNow(),
});

export const insertVideoSchema = createInsertSchema(videosTable).omit({ id: true });
export type InsertVideo = z.infer<typeof insertVideoSchema>;
export type Video = typeof videosTable.$inferSelect;

export const searchCacheTable = pgTable("search_cache", {
  id: serial("id").primaryKey(),
  query: text("query").notNull(),
  category: text("category"),
  results: jsonb("results").$type<string[]>().notNull().default([]),
  cachedAt: timestamp("cached_at").notNull().defaultNow(),
});
