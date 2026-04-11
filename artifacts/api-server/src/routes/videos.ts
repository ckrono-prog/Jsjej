import { Router } from "express";
import { db } from "@workspace/db";
import { videosTable } from "@workspace/db";
import { eq, desc, ilike, or, and, sql } from "drizzle-orm";
import { fetchTrendingVideos, searchYouTubeVideos, fetchVideoById, generateMockVideos } from "../lib/youtube";

const router = Router();

const CATEGORIES = [
  { id: "all", name: "All", icon: "home" },
  { id: "music", name: "Music", icon: "music" },
  { id: "gaming", name: "Gaming", icon: "gamepad" },
  { id: "sports", name: "Sports", icon: "trophy" },
  { id: "entertainment", name: "Entertainment", icon: "tv" },
  { id: "education", name: "Education", icon: "book" },
  { id: "science", name: "Science & Technology", icon: "flask" },
  { id: "comedy", name: "Comedy", icon: "laugh" },
  { id: "news", name: "News & Politics", icon: "newspaper" },
  { id: "film", name: "Film & Animation", icon: "film" },
  { id: "travel", name: "Travel & Events", icon: "map" },
  { id: "howto", name: "Howto & Style", icon: "tool" },
  { id: "people", name: "People & Blogs", icon: "user" },
];

const CATEGORY_MAP: Record<string, string> = {
  music: "Music",
  gaming: "Gaming",
  sports: "Sports",
  entertainment: "Entertainment",
  education: "Education",
  science: "Science & Technology",
  comedy: "Comedy",
  news: "News & Politics",
  film: "Film & Animation",
  travel: "Travel & Events",
  howto: "Howto & Style",
  people: "People & Blogs",
};

router.get("/categories", (_req, res) => {
  res.json({ categories: CATEGORIES });
});

router.get("/videos", async (req, res) => {
  const page = parseInt(String(req.query["page"] ?? "1"));
  const limit = Math.min(parseInt(String(req.query["limit"] ?? "20")), 50);
  const categorySlug = req.query["category"] as string | undefined;
  const sort = (req.query["sort"] as string) ?? "trending";
  const category = categorySlug ? CATEGORY_MAP[categorySlug] : undefined;

  try {
    const { videos, nextPageToken } = await fetchTrendingVideos(limit, undefined, category);
    res.json({
      videos: videos.map((v, idx) => ({ ...v, id: String((page - 1) * limit + idx + 1) })),
      total: 1000,
      page,
      limit,
      hasMore: videos.length === limit,
      nextPageToken,
    });
  } catch (err) {
    req.log.error({ err }, "Error fetching videos");
    res.status(500).json({ error: "internal_error", message: "Failed to fetch videos" });
  }
});

router.get("/videos/:videoId", async (req, res) => {
  const { videoId } = req.params;
  if (!videoId) {
    res.status(400).json({ error: "bad_request", message: "Missing videoId" });
    return;
  }

  try {
    const video = await fetchVideoById(videoId);
    if (!video) {
      res.status(404).json({ error: "not_found", message: "Video not found" });
      return;
    }
    res.json(video);
  } catch (err) {
    req.log.error({ err }, "Error fetching video");
    res.status(500).json({ error: "internal_error", message: "Failed to fetch video" });
  }
});

router.get("/videos/:videoId/related", async (req, res) => {
  const { videoId } = req.params;
  const limit = parseInt(String(req.query["limit"] ?? "10"));

  try {
    const { videos } = generateMockVideos(limit);
    res.json({ videos });
  } catch (err) {
    req.log.error({ err }, "Error fetching related videos");
    res.status(500).json({ error: "internal_error", message: "Failed to fetch related videos" });
  }
});

router.get("/search", async (req, res) => {
  const q = req.query["q"] as string;
  const page = parseInt(String(req.query["page"] ?? "1"));
  const limit = Math.min(parseInt(String(req.query["limit"] ?? "20")), 50);
  const categorySlug = req.query["category"] as string | undefined;
  const category = categorySlug ? CATEGORY_MAP[categorySlug] : undefined;

  if (!q) {
    res.status(400).json({ error: "bad_request", message: "Missing search query" });
    return;
  }

  try {
    const { videos, nextPageToken } = await searchYouTubeVideos(q, limit, undefined, category);
    res.json({
      videos: videos.map((v, idx) => ({ ...v, id: String((page - 1) * limit + idx + 1) })),
      total: videos.length > 0 ? 100 : 0,
      page,
      limit,
      hasMore: videos.length === limit,
      nextPageToken,
    });
  } catch (err) {
    req.log.error({ err }, "Error searching videos");
    res.status(500).json({ error: "internal_error", message: "Failed to search videos" });
  }
});

router.get("/trending", async (req, res) => {
  const limit = Math.min(parseInt(String(req.query["limit"] ?? "20")), 50);
  const categorySlug = req.query["category"] as string | undefined;
  const category = categorySlug ? CATEGORY_MAP[categorySlug] : undefined;

  try {
    const { videos, nextPageToken } = await fetchTrendingVideos(limit, undefined, category);
    res.json({
      videos,
      total: 1000,
      page: 1,
      limit,
      hasMore: videos.length === limit,
      nextPageToken,
    });
  } catch (err) {
    req.log.error({ err }, "Error fetching trending videos");
    res.status(500).json({ error: "internal_error", message: "Failed to fetch trending" });
  }
});

router.get("/stats", async (_req, res) => {
  try {
    res.json({
      totalVideos: 800000000,
      totalViews: 1000000000000,
      totalChannels: 50000000,
      trendingCount: 200,
      topCategories: [
        { name: "Music", count: 250000000 },
        { name: "Entertainment", count: 150000000 },
        { name: "Gaming", count: 100000000 },
        { name: "Education", count: 80000000 },
        { name: "Science & Technology", count: 60000000 },
      ],
    });
  } catch (err) {
    res.status(500).json({ error: "internal_error", message: "Failed to fetch stats" });
  }
});

export default router;
