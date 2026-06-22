import axios from "axios";
import { logger } from "./logger";

const YOUTUBE_API_KEY = process.env["YOUTUBE_API_KEY"];

export interface YoutubeVideo {
  id: string;
  youtubeId: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  channelName: string;
  channelId: string;
  channelAvatarUrl: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  duration: string;
  publishedAt: string;
  category: string;
  tags: string[];
  embedUrl: string;
}

const INNERTUBE_KEY = "AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8";
const INNERTUBE_BASE = "https://www.youtube.com/youtubei/v1";
const INNERTUBE_CONTEXT = {
  client: {
    clientName: "WEB",
    clientVersion: "2.20240101.00.00",
    hl: "en",
    gl: "US",
  },
};

const axiosInstance = axios.create({
  timeout: 15000,
  headers: {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept-Language": "en-US,en;q=0.9",
    "Content-Type": "application/json",
    "X-YouTube-Client-Name": "1",
    "X-YouTube-Client-Version": "2.20240101.00.00",
    "Origin": "https://www.youtube.com",
    "Referer": "https://www.youtube.com/",
  },
});

function getBestThumbnail(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

function parseDurationText(text: string): string {
  if (!text) return "0:00";
  const parts = text.split(":").map(Number);
  if (parts.length === 3) {
    const [h, m, s] = parts;
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  if (parts.length === 2) {
    const [m, s] = parts;
    return `${m}:${String(s).padStart(2, "0")}`;
  }
  return text;
}

function parseViewCount(text: string): number {
  if (!text) return 0;
  const cleaned = text.replace(/[^0-9]/g, "");
  return parseInt(cleaned) || 0;
}

function parseShortViewCount(text: string): number {
  if (!text) return 0;
  text = text.toLowerCase().replace(/\s*views?/, "").trim();
  if (text.includes("b")) return Math.round(parseFloat(text) * 1_000_000_000);
  if (text.includes("m")) return Math.round(parseFloat(text) * 1_000_000);
  if (text.includes("k")) return Math.round(parseFloat(text) * 1_000);
  return parseInt(text.replace(/[^0-9]/g, "")) || 0;
}

function extractTextRun(obj: unknown): string {
  if (!obj || typeof obj !== "object") return "";
  const o = obj as Record<string, unknown>;
  if (o["simpleText"]) return o["simpleText"] as string;
  if (Array.isArray(o["runs"])) {
    return (o["runs"] as Array<{ text?: string }>).map(r => r.text ?? "").join("");
  }
  return "";
}

function extractVideoFromRenderer(renderer: Record<string, unknown>): YoutubeVideo | null {
  try {
    const videoId = renderer["videoId"] as string;
    if (!videoId) return null;

    const title = extractTextRun(renderer["title"]);
    if (!title) return null;

    const channelName =
      extractTextRun(renderer["longBylineText"]) ||
      extractTextRun(renderer["shortBylineText"]) ||
      "Unknown Channel";

    const channelId = (() => {
      const longByline = renderer["longBylineText"] as Record<string, unknown>;
      const runs = longByline?.["runs"] as Array<Record<string, unknown>>;
      const nav = runs?.[0]?.["navigationEndpoint"] as Record<string, unknown>;
      const browse = nav?.["browseEndpoint"] as Record<string, unknown>;
      return (browse?.["browseId"] as string) ?? "";
    })();

    const thumbnails = renderer["thumbnail"] as Record<string, unknown>;
    const thumbList = thumbnails?.["thumbnails"] as Array<{ url: string; width?: number; height?: number }>;
    const thumbUrl = thumbList?.find(t => t.width && t.width >= 320)?.url ?? getBestThumbnail(videoId);

    const durationText = extractTextRun(renderer["lengthText"]);
    const duration = parseDurationText(durationText);

    const viewText = extractTextRun(renderer["viewCountText"]) ||
      extractTextRun(renderer["shortViewCountText"]);
    const viewCount = parseShortViewCount(viewText);

    const publishedText = extractTextRun(renderer["publishedTimeText"]);

    const descriptionSnippet = renderer["descriptionSnippet"];
    const description = descriptionSnippet ? extractTextRun(descriptionSnippet) : "";

    const ownerBadges = renderer["ownerBadges"] as Array<Record<string, unknown>>;
    const channelAvatarUrl = "";

    return {
      id: videoId,
      youtubeId: videoId,
      title,
      description,
      thumbnailUrl: thumbUrl.startsWith("//") ? `https:${thumbUrl}` : thumbUrl,
      channelName,
      channelId,
      channelAvatarUrl,
      viewCount,
      likeCount: 0,
      commentCount: 0,
      duration,
      publishedAt: publishedText
        ? relativeToDate(publishedText)
        : new Date().toISOString(),
      category: "General",
      tags: [],
      embedUrl: `https://www.youtube.com/embed/${videoId}`,
    };
  } catch {
    return null;
  }
}

function relativeToDate(text: string): string {
  const now = Date.now();
  const lower = text.toLowerCase();
  const num = parseInt(lower.match(/\d+/)?.[0] ?? "1");
  if (lower.includes("second")) return new Date(now - num * 1000).toISOString();
  if (lower.includes("minute")) return new Date(now - num * 60 * 1000).toISOString();
  if (lower.includes("hour")) return new Date(now - num * 3600 * 1000).toISOString();
  if (lower.includes("day")) return new Date(now - num * 86400 * 1000).toISOString();
  if (lower.includes("week")) return new Date(now - num * 7 * 86400 * 1000).toISOString();
  if (lower.includes("month")) return new Date(now - num * 30 * 86400 * 1000).toISOString();
  if (lower.includes("year")) return new Date(now - num * 365 * 86400 * 1000).toISOString();
  return new Date(now - 7 * 86400 * 1000).toISOString();
}

function extractVideosFromContents(contents: unknown[]): YoutubeVideo[] {
  const videos: YoutubeVideo[] = [];
  for (const item of contents) {
    const obj = item as Record<string, unknown>;
    if (obj["videoRenderer"]) {
      const v = extractVideoFromRenderer(obj["videoRenderer"] as Record<string, unknown>);
      if (v) videos.push(v);
    } else if (obj["compactVideoRenderer"]) {
      const v = extractVideoFromRenderer(obj["compactVideoRenderer"] as Record<string, unknown>);
      if (v) videos.push(v);
    } else if (obj["itemSectionRenderer"]) {
      const isr = obj["itemSectionRenderer"] as Record<string, unknown>;
      const innerContents = isr["contents"] as unknown[];
      if (innerContents) videos.push(...extractVideosFromContents(innerContents));
    } else if (obj["richItemRenderer"]) {
      const rir = obj["richItemRenderer"] as Record<string, unknown>;
      const content = rir["content"] as Record<string, unknown>;
      if (content?.["videoRenderer"]) {
        const v = extractVideoFromRenderer(content["videoRenderer"] as Record<string, unknown>);
        if (v) videos.push(v);
      }
    }
  }
  return videos;
}

export async function searchYouTubeVideos(
  query: string,
  maxResults = 20,
  pageToken?: string,
  category?: string
): Promise<{ videos: YoutubeVideo[]; nextPageToken?: string }> {
  if (YOUTUBE_API_KEY) {
    return searchWithOfficialAPI(query, maxResults, pageToken, category);
  }

  try {
    const body: Record<string, unknown> = {
      context: INNERTUBE_CONTEXT,
      query,
      params: "EgIQAQ%3D%3D",
    };
    if (pageToken) body["continuation"] = pageToken;

    const resp = await axiosInstance.post(
      `${INNERTUBE_BASE}/search?key=${INNERTUBE_KEY}`,
      body
    );

    const data = resp.data;
    let contents: unknown[] = [];
    let nextContinuation: string | undefined;

    if (pageToken) {
      const onContinuationCommands = data["onResponseReceivedCommands"] as Array<Record<string, unknown>>;
      for (const cmd of onContinuationCommands ?? []) {
        const appendAction = cmd["appendContinuationItemsAction"] as Record<string, unknown>;
        if (appendAction) {
          contents = appendAction["continuationItems"] as unknown[] ?? [];
          break;
        }
      }
    } else {
      const sr = data["contents"]?.["twoColumnSearchResultsRenderer"];
      const primaryContents = sr?.["primaryContents"]?.["sectionListRenderer"]?.["contents"] as unknown[];
      contents = primaryContents ?? [];
    }

    const continuationItems = (() => {
      for (const item of contents) {
        const obj = item as Record<string, unknown>;
        if (obj["continuationItemRenderer"]) {
          const cir = obj["continuationItemRenderer"] as Record<string, unknown>;
          const ct = cir["continuationEndpoint"] as Record<string, unknown>;
          return (ct?.["continuationCommand"] as Record<string, unknown>)?.["token"] as string | undefined;
        }
      }
      return undefined;
    })();

    const videos = extractVideosFromContents(contents).slice(0, maxResults);

    return { videos, nextPageToken: continuationItems };
  } catch (err) {
    logger.error({ err }, "Innertube search failed, using fallback");
    return getFallbackVideos(query, maxResults, category);
  }
}

export async function fetchTrendingVideos(
  maxResults = 20,
  pageToken?: string,
  category?: string
): Promise<{ videos: YoutubeVideo[]; nextPageToken?: string }> {
  if (YOUTUBE_API_KEY) {
    return fetchTrendingWithOfficialAPI(maxResults, pageToken, category);
  }

  try {
    const categoryIds: Record<string, string> = {
      "Music": "10",
      "Gaming": "20",
      "Sports": "17",
      "Film & Animation": "1",
    };
    const catParam = category && categoryIds[category] ? categoryIds[category] : "0";

    const browsId = catParam !== "0" ? `FEtrending_${catParam}` : "FEtrending";

    const body: Record<string, unknown> = {
      context: INNERTUBE_CONTEXT,
      browseId: browsId,
    };
    if (pageToken) body["continuation"] = pageToken;

    const resp = await axiosInstance.post(
      `${INNERTUBE_BASE}/browse?key=${INNERTUBE_KEY}`,
      body
    );

    const data = resp.data;
    let contents: unknown[] = [];
    let nextContinuation: string | undefined;

    if (pageToken) {
      const commands = data["onResponseReceivedActions"] as Array<Record<string, unknown>>;
      for (const cmd of commands ?? []) {
        const appendAction = cmd["appendContinuationItemsAction"] as Record<string, unknown>;
        if (appendAction) {
          contents = appendAction["continuationItems"] as unknown[] ?? [];
          break;
        }
      }
    } else {
      const tabs = data["contents"]?.["twoColumnBrowseResultsRenderer"]?.["tabs"] as Array<Record<string, unknown>>;
      const tabRenderer = tabs?.[0]?.["tabRenderer"] as Record<string, unknown> | undefined;
      const tabRendererContent = tabRenderer?.["content"] as Record<string, unknown> | undefined;
      const sectionListRenderer = tabRendererContent?.["sectionListRenderer"] as Record<string, unknown> | undefined;
      const tabContent = sectionListRenderer?.["contents"] as unknown[] | undefined;
      contents = tabContent ?? [];
    }

    let videos = extractVideosFromContents(contents);

    if (videos.length === 0) {
      const itemSections = data?.["contents"]?.["twoColumnBrowseResultsRenderer"]?.["tabs"]?.[0]?.["tabRenderer"]?.["content"]?.["richGridRenderer"]?.["contents"] as unknown[];
      if (itemSections) {
        videos = extractVideosFromContents(itemSections);
      }
    }

    if (videos.length === 0) {
      throw new Error("No videos extracted from innertube response");
    }

    const limitedVideos = videos.slice(0, maxResults).map(v => ({
      ...v,
      category: category ?? v.category,
    }));

    return { videos: limitedVideos, nextPageToken: nextContinuation };
  } catch (err) {
    logger.error({ err }, "Innertube trending failed, using fallback");
    return getFallbackVideos(undefined, maxResults, category);
  }
}

export async function fetchVideoById(videoId: string): Promise<YoutubeVideo | null> {
  if (YOUTUBE_API_KEY) {
    return fetchVideoWithOfficialAPI(videoId);
  }

  try {
    const resp = await axiosInstance.post(
      `${INNERTUBE_BASE}/player?key=${INNERTUBE_KEY}`,
      {
        context: INNERTUBE_CONTEXT,
        videoId,
      }
    );

    const data = resp.data;
    const details = data["videoDetails"] as Record<string, unknown>;
    if (!details) return getFallbackVideo(videoId);

    const thumbList = (details["thumbnail"] as Record<string, unknown>)?.["thumbnails"] as Array<{ url: string; width?: number }>;
    const thumbUrl = thumbList?.find(t => t.width && t.width >= 640)?.url ?? getBestThumbnail(videoId);

    return {
      id: videoId,
      youtubeId: videoId,
      title: details["title"] as string ?? "Unknown Title",
      description: ((details["shortDescription"] as string) ?? "").substring(0, 800),
      thumbnailUrl: thumbUrl.startsWith("//") ? `https:${thumbUrl}` : thumbUrl,
      channelName: details["author"] as string ?? "Unknown Channel",
      channelId: details["channelId"] as string ?? "",
      channelAvatarUrl: "",
      viewCount: parseInt(details["viewCount"] as string ?? "0"),
      likeCount: 0,
      commentCount: 0,
      duration: formatSeconds(parseInt(details["lengthSeconds"] as string ?? "0")),
      publishedAt: new Date().toISOString(),
      category: "General",
      tags: (details["keywords"] as string[]) ?? [],
      embedUrl: `https://www.youtube.com/embed/${videoId}`,
    };
  } catch {
    return getFallbackVideo(videoId);
  }
}

function formatSeconds(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

async function searchWithOfficialAPI(
  query: string, maxResults: number, pageToken?: string, category?: string
): Promise<{ videos: YoutubeVideo[]; nextPageToken?: string }> {
  const YT_API_BASE = "https://www.googleapis.com/youtube/v3";
  const searchParams: Record<string, string | number> = {
    part: "snippet",
    q: query,
    type: "video",
    maxResults,
    key: YOUTUBE_API_KEY!,
    safeSearch: "moderate",
  };
  if (pageToken) searchParams["pageToken"] = pageToken;

  const searchResp = await axiosInstance.get(`${YT_API_BASE}/search`, { params: searchParams });
  const searchData = searchResp.data;
  const videoIds = (searchData.items ?? []).map((i: Record<string, unknown>) => {
    const vid = i["id"] as Record<string, string>;
    return vid["videoId"];
  }).filter(Boolean);

  if (videoIds.length === 0) return { videos: [] };

  const detailsResp = await axiosInstance.get(`${YT_API_BASE}/videos`, {
    params: { part: "snippet,contentDetails,statistics", id: videoIds.join(","), key: YOUTUBE_API_KEY! },
  });

  const videos = mapOfficialAPIItems(detailsResp.data.items ?? []);
  return { videos, nextPageToken: searchData.nextPageToken };
}

async function fetchTrendingWithOfficialAPI(
  maxResults: number, pageToken?: string, category?: string
): Promise<{ videos: YoutubeVideo[]; nextPageToken?: string }> {
  const YT_API_BASE = "https://www.googleapis.com/youtube/v3";
  const CATEGORY_IDS: Record<string, string> = {
    "Music": "10", "Gaming": "20", "Sports": "17", "Entertainment": "24",
    "Education": "27", "Science & Technology": "28", "Comedy": "23",
    "News & Politics": "25", "Film & Animation": "1", "Travel & Events": "19",
  };

  const params: Record<string, string | number> = {
    part: "snippet,contentDetails,statistics",
    chart: "mostPopular",
    regionCode: "US",
    maxResults,
    key: YOUTUBE_API_KEY!,
  };
  if (pageToken) params["pageToken"] = pageToken;
  if (category && CATEGORY_IDS[category]) params["videoCategoryId"] = CATEGORY_IDS[category];

  const resp = await axiosInstance.get(`${YT_API_BASE}/videos`, { params });
  return { videos: mapOfficialAPIItems(resp.data.items ?? []), nextPageToken: resp.data.nextPageToken };
}

async function fetchVideoWithOfficialAPI(videoId: string): Promise<YoutubeVideo | null> {
  const YT_API_BASE = "https://www.googleapis.com/youtube/v3";
  const resp = await axiosInstance.get(`${YT_API_BASE}/videos`, {
    params: { part: "snippet,contentDetails,statistics", id: videoId, key: YOUTUBE_API_KEY! },
  });
  const item = resp.data.items?.[0];
  if (!item) return null;
  return mapOfficialAPIItems([item])[0] ?? null;
}

function mapOfficialAPIItems(items: Record<string, unknown>[]): YoutubeVideo[] {
  return items.map((item, idx) => {
    const snippet = item["snippet"] as Record<string, unknown>;
    const contentDetails = item["contentDetails"] as Record<string, unknown>;
    const statistics = item["statistics"] as Record<string, unknown>;
    const thumbnails = snippet["thumbnails"] as Record<string, Record<string, string>>;
    const ytId = item["id"] as string;
    const thumbUrl = thumbnails?.["maxres"]?.["url"] ?? thumbnails?.["high"]?.["url"] ?? getBestThumbnail(ytId);
    return {
      id: String(idx + 1),
      youtubeId: ytId,
      title: snippet["title"] as string,
      description: ((snippet["description"] as string) ?? "").substring(0, 500),
      thumbnailUrl: thumbUrl,
      channelName: snippet["channelTitle"] as string,
      channelId: snippet["channelId"] as string,
      channelAvatarUrl: "",
      viewCount: parseInt((statistics?.["viewCount"] as string) ?? "0"),
      likeCount: parseInt((statistics?.["likeCount"] as string) ?? "0"),
      commentCount: parseInt((statistics?.["commentCount"] as string) ?? "0"),
      duration: parseDurationISO(contentDetails?.["duration"] as string ?? "PT0S"),
      publishedAt: snippet["publishedAt"] as string,
      category: "General",
      tags: (snippet["tags"] as string[]) ?? [],
      embedUrl: `https://www.youtube.com/embed/${ytId}`,
    };
  });
}

function parseDurationISO(iso: string): string {
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return "0:00";
  const h = parseInt(match[1] ?? "0");
  const m = parseInt(match[2] ?? "0");
  const s = parseInt(match[3] ?? "0");
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function getFallbackVideo(videoId: string): YoutubeVideo {
  return {
    id: videoId,
    youtubeId: videoId,
    title: "Video",
    description: "",
    thumbnailUrl: getBestThumbnail(videoId),
    channelName: "YouTube",
    channelId: "",
    channelAvatarUrl: "",
    viewCount: 0,
    likeCount: 0,
    commentCount: 0,
    duration: "0:00",
    publishedAt: new Date().toISOString(),
    category: "General",
    tags: [],
    embedUrl: `https://www.youtube.com/embed/${videoId}`,
  };
}

const FALLBACK_POOLS: Record<string, string[][]> = {
  "Music": [
    ["dQw4w9WgXcQ", "Rick Astley - Never Gonna Give You Up", "Rick Astley", "3:33"],
    ["kJQP7kiw5Fk", "Luis Fonsi - Despacito ft. Daddy Yankee", "Luis Fonsi", "4:42"],
    ["9bZkp7q19f0", "PSY - GANGNAM STYLE", "officialpsy", "4:13"],
    ["JGwWNGJdvx8", "Ed Sheeran - Shape of You", "Ed Sheeran", "4:24"],
    ["RgKAFK5djSk", "Wiz Khalifa - See You Again ft. Charlie Puth", "Wiz Khalifa", "3:51"],
    ["OPf0YbXqDm0", "Mark Ronson - Uptown Funk ft. Bruno Mars", "Mark Ronson", "4:29"],
    ["YQHsXMglC9A", "Adele - Hello", "Adele", "6:07"],
    ["fRh_vgS2dFE", "Justin Bieber - Sorry", "Justin Bieber", "3:20"],
    ["hT_nvWreIhg", "Counting Stars - OneRepublic", "OneRepublic", "4:17"],
    ["09R8_2nJtjg", "Maroon 5 - Sugar", "Maroon 5", "3:55"],
    ["CevxZvSJLk8", "Katy Perry - Roar", "Katy Perry", "3:43"],
    ["pRpeEdMmmQ0", "Shakira - Waka Waka", "Shakira", "3:36"],
    ["2Vv-BfVoq4g", "Ed Sheeran - Perfect", "Ed Sheeran", "4:38"],
    ["7wtfhZwyrcc", "Adele - Rolling in the Deep", "Adele", "3:48"],
    ["KQ6zr6kCPj8", "BLACKPINK - Kill This Love", "BLACKPINK", "3:02"],
  ],
  "Gaming": [
    ["qWhnNXQ2mH8", "Elden Ring - All Bosses Speedrun", "LilAggy", "1:45:30"],
    ["gqSHSXmBzHk", "Minecraft 1.21 - Everything You Need to Know", "ibxtoycat", "28:04"],
    ["fHI8X4OXluQ", "Cuphead - The Delicious Last Course Announcement", "StudioMDHR", "2:07"],
    ["8X2kIfS6fb8", "Elden Ring Lore - The Full Story", "VaatiVidya", "1:02:10"],
    ["qO2UlJob5pQ", "GTA 6 - Everything We Know", "MrBossFTW", "22:14"],
    ["mRf3-JkwqfU", "Minecraft Hardcore - Day 1 to 100", "Luke TheNotable", "1:15:42"],
    ["dMYkRXCBTNg", "Hogwarts Legacy - Gameplay Walkthrough", "IGN", "15:23"],
    ["PZMf1UaCE60", "Call of Duty MW3 - Official Reveal", "Call of Duty", "3:04"],
  ],
  "Science & Technology": [
    ["oqVzansL6bE", "GPT-4 Explained - The Future of AI", "Two Minute Papers", "18:44"],
    ["aircAruvnKk", "But what is a neural network?", "3Blue1Brown", "19:13"],
    ["0DKhLzBpCwM", "SpaceX Starship - First Orbital Flight", "SpaceX", "2:04:19"],
    ["rfscVS0vtbw", "Learn React in 30 Minutes", "Web Dev Simplified", "28:51"],
    ["Ke90Tje7VS0", "React vs Vue vs Angular", "Fireship", "14:22"],
    ["ysEN5RaKOlA", "CSS Grid Tutorial", "Kevin Powell", "35:55"],
    ["AwS_aE7p_ec", "How the Universe Works - Full Episode", "Science Channel", "44:17"],
    ["IHZwWFHWa-w", "Machine Learning for Everybody", "freeCodeCamp", "3:52:44"],
    ["8mAITcNt710", "100 Days of Python - Day 1", "Angela Yu", "43:31"],
    ["UB1O30fR-EE", "HTML Tutorial for Beginners", "Traversy Media", "2:01:59"],
    ["PkZNo7MFNFg", "Learn Python - Full Course for Beginners", "freeCodeCamp", "4:26:51"],
    ["TlB_eWDSMt4", "Node.js Crash Course", "Traversy Media", "1:28:49"],
  ],
  "Education": [
    ["PkZNo7MFNFg", "Learn Python - Full Course for Beginners", "freeCodeCamp", "4:26:51"],
    ["WbzNRTTrX0g", "CS50 2023 - Lecture 0 - Scratch", "CS50", "1:47:46"],
    ["aircAruvnKk", "But what is a neural network?", "3Blue1Brown", "19:13"],
    ["8mAITcNt710", "100 Days of Python - Day 1", "Angela Yu", "43:31"],
    ["IHZwWFHWa-w", "Machine Learning for Everybody", "freeCodeCamp", "3:52:44"],
    ["8X2kIfS6fb8", "JavaScript Tutorial for Beginners", "Programming with Mosh", "48:17"],
    ["UB1O30fR-EE", "HTML Tutorial for Beginners", "Traversy Media", "2:01:59"],
    ["TlB_eWDSMt4", "Node.js Crash Course", "Traversy Media", "1:28:49"],
  ],
  "Entertainment": [
    ["XqZsoesa55w", "Baby Shark Dance", "Pinkfong", "2:16"],
    ["uelHwf8o7_U", "Johny Johny Yes Papa", "LooLoo Kids", "5:57"],
    ["VYOjWnS4cMY", "Wheels on the Bus", "Cocomelon", "2:26"],
    ["6Af6b_wyiwI", "The History of the World I Guess", "bill wurtz", "19:26"],
  ],
  "Sports": [
    ["dMYkRXCBTNg", "NBA Greatest Moments 2024", "NBA", "15:23"],
    ["nMFyF4Gv2rk", "FIFA World Cup 2022 - Greatest Goals", "FIFA", "12:38"],
  ],
  "Comedy": [
    ["6Af6b_wyiwI", "The History of the World I Guess", "bill wurtz", "19:26"],
  ],
  "Travel & Events": [
    ["nMFyF4Gv2rk", "Top 10 Most Beautiful Places on Earth", "Top Trending", "12:38"],
    ["Ivh3RfczmTg", "Ultimate Japan Travel Guide", "Mark Wiens", "25:18"],
  ],
  "News & Politics": [
    ["yXy975f82sQ", "NASA Mars Perseverance Rover Landing", "NASA", "1:32:45"],
  ],
  "Film & Animation": [
    ["fHI8X4OXluQ", "Cuphead - DLC Announcement Trailer", "Studio MDHR", "2:07"],
  ],
  "Howto & Style": [
    ["JXr_qGO-FYE", "Gordon Ramsay's Perfect Scrambled Eggs", "Gordon Ramsay", "3:05"],
  ],
};

const ALL_FALLBACK: string[][] = Object.values(FALLBACK_POOLS).flat();

export function getFallbackVideos(
  query?: string,
  count = 20,
  category?: string
): { videos: YoutubeVideo[]; nextPageToken?: string } {
  let pool: string[][];

  if (query) {
    const q = query.toLowerCase();
    pool = ALL_FALLBACK.filter(([_id, title, channel]) =>
      title.toLowerCase().includes(q) || channel.toLowerCase().includes(q)
    );
    if (pool.length < 3) {
      pool = ALL_FALLBACK;
    }
  } else if (category && FALLBACK_POOLS[category]) {
    pool = FALLBACK_POOLS[category];
  } else {
    pool = ALL_FALLBACK;
  }

  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const selected = shuffled.slice(0, count);

  const videos: YoutubeVideo[] = selected.map(([ytId, title, channel, duration], idx) => ({
    id: String(idx + 1),
    youtubeId: ytId,
    title,
    description: `${title} by ${channel}.`,
    thumbnailUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
    channelName: channel,
    channelId: `UC${ytId.substring(0, 8)}`,
    channelAvatarUrl: "",
    viewCount: Math.floor(Math.random() * 500_000_000) + 100_000,
    likeCount: Math.floor(Math.random() * 5_000_000) + 1_000,
    commentCount: Math.floor(Math.random() * 100_000),
    duration,
    publishedAt: new Date(Date.now() - Math.floor(Math.random() * 365 * 86400000)).toISOString(),
    category: category ?? Object.keys(FALLBACK_POOLS).find(k => FALLBACK_POOLS[k].some(v => v[0] === ytId)) ?? "General",
    tags: [category ?? "general"],
    embedUrl: `https://www.youtube.com/embed/${ytId}`,
  }));

  return { videos, nextPageToken: undefined };
}

export function generateMockVideos(
  count: number,
  category?: string,
  searchQuery?: string
): { videos: YoutubeVideo[]; nextPageToken?: string } {
  return getFallbackVideos(searchQuery, count, category);
}
