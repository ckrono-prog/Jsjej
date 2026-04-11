import axios from "axios";
import { logger } from "./logger";

const YOUTUBE_API_KEY = process.env["YOUTUBE_API_KEY"];
const YT_API_BASE = "https://www.googleapis.com/youtube/v3";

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

function parseDuration(iso: string): string {
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return "0:00";
  const h = parseInt(match[1] ?? "0");
  const m = parseInt(match[2] ?? "0");
  const s = parseInt(match[3] ?? "0");
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

function mapCategory(ytCategory: string): string {
  const map: Record<string, string> = {
    "1": "Film & Animation",
    "2": "Autos & Vehicles",
    "10": "Music",
    "15": "Pets & Animals",
    "17": "Sports",
    "19": "Travel & Events",
    "20": "Gaming",
    "22": "People & Blogs",
    "23": "Comedy",
    "24": "Entertainment",
    "25": "News & Politics",
    "26": "Howto & Style",
    "27": "Education",
    "28": "Science & Technology",
    "29": "Nonprofits & Activism",
  };
  return map[ytCategory] ?? "General";
}

const CATEGORY_IDS: Record<string, string> = {
  "Music": "10",
  "Gaming": "20",
  "Sports": "17",
  "Entertainment": "24",
  "Education": "27",
  "Science & Technology": "28",
  "Comedy": "23",
  "News & Politics": "25",
  "Film & Animation": "1",
  "Travel & Events": "19",
  "Howto & Style": "26",
  "People & Blogs": "22",
};

export async function fetchTrendingVideos(
  maxResults = 20,
  pageToken?: string,
  category?: string
): Promise<{ videos: YoutubeVideo[]; nextPageToken?: string }> {
  if (!YOUTUBE_API_KEY) {
    return generateMockVideos(maxResults, category);
  }

  try {
    const params: Record<string, string | number> = {
      part: "snippet,contentDetails,statistics",
      chart: "mostPopular",
      regionCode: "US",
      maxResults,
      key: YOUTUBE_API_KEY,
    };

    if (pageToken) params["pageToken"] = pageToken;
    if (category && CATEGORY_IDS[category]) {
      params["videoCategoryId"] = CATEGORY_IDS[category];
    }

    const resp = await axios.get(`${YT_API_BASE}/videos`, { params });
    const data = resp.data;
    const nextPageToken = data.nextPageToken as string | undefined;

    const videos: YoutubeVideo[] = (data.items ?? []).map((item: Record<string, unknown>, idx: number) => {
      const snippet = item["snippet"] as Record<string, unknown>;
      const contentDetails = item["contentDetails"] as Record<string, unknown>;
      const statistics = item["statistics"] as Record<string, unknown>;
      const thumbnails = snippet["thumbnails"] as Record<string, Record<string, string>>;
      const ytId = item["id"] as string;

      return {
        id: String(idx + 1),
        youtubeId: ytId,
        title: snippet["title"] as string,
        description: (snippet["description"] as string)?.substring(0, 500) ?? "",
        thumbnailUrl:
          thumbnails?.["maxres"]?.["url"] ??
          thumbnails?.["high"]?.["url"] ??
          thumbnails?.["medium"]?.["url"] ??
          "",
        channelName: snippet["channelTitle"] as string,
        channelId: snippet["channelId"] as string,
        channelAvatarUrl: "",
        viewCount: parseInt((statistics["viewCount"] as string) ?? "0"),
        likeCount: parseInt((statistics["likeCount"] as string) ?? "0"),
        commentCount: parseInt((statistics["commentCount"] as string) ?? "0"),
        duration: parseDuration(contentDetails["duration"] as string),
        publishedAt: snippet["publishedAt"] as string,
        category: mapCategory(snippet["categoryId"] as string),
        tags: (snippet["tags"] as string[]) ?? [],
        embedUrl: `https://www.youtube.com/embed/${ytId}`,
      };
    });

    return { videos, nextPageToken };
  } catch (err) {
    logger.error({ err }, "YouTube API error, falling back to mock data");
    return generateMockVideos(maxResults, category);
  }
}

export async function searchYouTubeVideos(
  query: string,
  maxResults = 20,
  pageToken?: string,
  category?: string
): Promise<{ videos: YoutubeVideo[]; nextPageToken?: string }> {
  if (!YOUTUBE_API_KEY) {
    return generateMockVideos(maxResults, category, query);
  }

  try {
    const searchParams: Record<string, string | number> = {
      part: "snippet",
      q: query,
      type: "video",
      maxResults,
      key: YOUTUBE_API_KEY,
      safeSearch: "moderate",
    };

    if (pageToken) searchParams["pageToken"] = pageToken;
    if (category && CATEGORY_IDS[category]) {
      searchParams["videoCategoryId"] = CATEGORY_IDS[category];
    }

    const searchResp = await axios.get(`${YT_API_BASE}/search`, { params: searchParams });
    const searchData = searchResp.data;
    const nextPageToken = searchData.nextPageToken as string | undefined;
    const videoIds = (searchData.items ?? []).map((i: Record<string, unknown>) => {
      const vid = i["id"] as Record<string, string>;
      return vid["videoId"];
    }).filter(Boolean);

    if (videoIds.length === 0) return { videos: [] };

    const detailsResp = await axios.get(`${YT_API_BASE}/videos`, {
      params: {
        part: "snippet,contentDetails,statistics",
        id: videoIds.join(","),
        key: YOUTUBE_API_KEY,
      },
    });

    const videos: YoutubeVideo[] = (detailsResp.data.items ?? []).map((item: Record<string, unknown>, idx: number) => {
      const snippet = item["snippet"] as Record<string, unknown>;
      const contentDetails = item["contentDetails"] as Record<string, unknown>;
      const statistics = item["statistics"] as Record<string, unknown>;
      const thumbnails = snippet["thumbnails"] as Record<string, Record<string, string>>;
      const ytId = item["id"] as string;

      return {
        id: String(idx + 1),
        youtubeId: ytId,
        title: snippet["title"] as string,
        description: (snippet["description"] as string)?.substring(0, 500) ?? "",
        thumbnailUrl:
          thumbnails?.["maxres"]?.["url"] ??
          thumbnails?.["high"]?.["url"] ??
          thumbnails?.["medium"]?.["url"] ??
          "",
        channelName: snippet["channelTitle"] as string,
        channelId: snippet["channelId"] as string,
        channelAvatarUrl: "",
        viewCount: parseInt((statistics["viewCount"] as string) ?? "0"),
        likeCount: parseInt((statistics["likeCount"] as string) ?? "0"),
        commentCount: parseInt((statistics["commentCount"] as string) ?? "0"),
        duration: parseDuration(contentDetails["duration"] as string),
        publishedAt: snippet["publishedAt"] as string,
        category: mapCategory(snippet["categoryId"] as string),
        tags: (snippet["tags"] as string[]) ?? [],
        embedUrl: `https://www.youtube.com/embed/${ytId}`,
      };
    });

    return { videos, nextPageToken };
  } catch (err) {
    logger.error({ err }, "YouTube search error, using mock");
    return generateMockVideos(maxResults, category, query);
  }
}

export async function fetchVideoById(videoId: string): Promise<YoutubeVideo | null> {
  if (!YOUTUBE_API_KEY) {
    return generateSingleMockVideo(videoId);
  }

  try {
    const resp = await axios.get(`${YT_API_BASE}/videos`, {
      params: {
        part: "snippet,contentDetails,statistics",
        id: videoId,
        key: YOUTUBE_API_KEY,
      },
    });

    const item = resp.data.items?.[0];
    if (!item) return null;

    const snippet = item.snippet as Record<string, unknown>;
    const contentDetails = item.contentDetails as Record<string, unknown>;
    const statistics = item.statistics as Record<string, unknown>;
    const thumbnails = snippet["thumbnails"] as Record<string, Record<string, string>>;

    return {
      id: "1",
      youtubeId: videoId,
      title: snippet["title"] as string,
      description: (snippet["description"] as string)?.substring(0, 1000) ?? "",
      thumbnailUrl:
        thumbnails?.["maxres"]?.["url"] ??
        thumbnails?.["high"]?.["url"] ??
        thumbnails?.["medium"]?.["url"] ??
        "",
      channelName: snippet["channelTitle"] as string,
      channelId: snippet["channelId"] as string,
      channelAvatarUrl: "",
      viewCount: parseInt((statistics["viewCount"] as string) ?? "0"),
      likeCount: parseInt((statistics["likeCount"] as string) ?? "0"),
      commentCount: parseInt((statistics["commentCount"] as string) ?? "0"),
      duration: parseDuration(contentDetails["duration"] as string),
      publishedAt: snippet["publishedAt"] as string,
      category: mapCategory(snippet["categoryId"] as string),
      tags: (snippet["tags"] as string[]) ?? [],
      embedUrl: `https://www.youtube.com/embed/${videoId}`,
    };
  } catch (err) {
    logger.error({ err }, "Error fetching video by ID");
    return generateSingleMockVideo(videoId);
  }
}

function generateSingleMockVideo(videoId: string): YoutubeVideo {
  return {
    id: "1",
    youtubeId: videoId,
    title: "Sample Video",
    description: "This is a sample video. Add a YouTube API key to get real content.",
    thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
    channelName: "Sample Channel",
    channelId: "UC000",
    channelAvatarUrl: "",
    viewCount: 100000,
    likeCount: 5000,
    commentCount: 200,
    duration: "10:30",
    publishedAt: new Date(Date.now() - 7 * 86400000).toISOString(),
    category: "Entertainment",
    tags: ["sample"],
    embedUrl: `https://www.youtube.com/embed/${videoId}`,
  };
}

const MOCK_VIDEO_DATA = [
  { id: "dQw4w9WgXcQ", title: "Rick Astley - Never Gonna Give You Up", channel: "Rick Astley", views: 1400000000, likes: 15000000, category: "Music", duration: "3:33" },
  { id: "kJQP7kiw5Fk", title: "Luis Fonsi - Despacito ft. Daddy Yankee", channel: "Luis Fonsi", views: 8200000000, likes: 54000000, category: "Music", duration: "4:42" },
  { id: "9bZkp7q19f0", title: "PSY - GANGNAM STYLE", channel: "officialpsy", views: 5000000000, likes: 23000000, category: "Music", duration: "4:13" },
  { id: "JGwWNGJdvx8", title: "Ed Sheeran - Shape of You", channel: "Ed Sheeran", views: 6000000000, likes: 30000000, category: "Music", duration: "4:24" },
  { id: "RgKAFK5djSk", title: "Wiz Khalifa - See You Again ft. Charlie Puth", channel: "Wiz Khalifa", views: 5900000000, likes: 33000000, category: "Music", duration: "3:51" },
  { id: "OPf0YbXqDm0", title: "Mark Ronson - Uptown Funk ft. Bruno Mars", channel: "Mark Ronson", views: 4900000000, likes: 25000000, category: "Music", duration: "4:29" },
  { id: "YQHsXMglC9A", title: "Adele - Hello", channel: "Adele", views: 3300000000, likes: 18000000, category: "Music", duration: "6:07" },
  { id: "fRh_vgS2dFE", title: "Justin Bieber - Sorry", channel: "Justin Bieber", views: 3600000000, likes: 20000000, category: "Music", duration: "3:20" },
  { id: "hT_nvWreIhg", title: "Counting Stars - OneRepublic", channel: "OneRepublic", views: 3200000000, likes: 17000000, category: "Music", duration: "4:17" },
  { id: "09R8_2nJtjg", title: "Maroon 5 - Sugar", channel: "Maroon 5", views: 3900000000, likes: 21000000, category: "Music", duration: "3:55" },
  { id: "CevxZvSJLk8", title: "Katy Perry - Roar", channel: "Katy Perry", views: 3700000000, likes: 19000000, category: "Music", duration: "3:43" },
  { id: "pRpeEdMmmQ0", title: "Shakira - Waka Waka", channel: "Shakira", views: 3500000000, likes: 22000000, category: "Music", duration: "3:36" },
  { id: "2Vv-BfVoq4g", title: "Ed Sheeran - Perfect", channel: "Ed Sheeran", views: 3100000000, likes: 16000000, category: "Music", duration: "4:38" },
  { id: "lp-EBkYaQs", title: "Linkin Park - Numb", channel: "Linkin Park", views: 1800000000, likes: 12000000, category: "Music", duration: "3:05" },
  { id: "XqZsoesa55w", title: "Baby Shark Dance", channel: "Pinkfong", views: 13000000000, likes: 15000000, category: "Entertainment", duration: "2:16" },
  { id: "uelHwf8o7_U", title: "Johny Johny Yes Papa", channel: "LooLoo Kids", views: 6700000000, likes: 5000000, category: "Entertainment", duration: "5:57" },
  { id: "VYOjWnS4cMY", title: "Wheels on the Bus", channel: "Cocomelon", views: 5800000000, likes: 6000000, category: "Entertainment", duration: "2:26" },
  { id: "fHI8X4OXluQ", title: "Cuphead - The Delicious Last Course Announcement", channel: "StudioMDHR", views: 15000000, likes: 800000, category: "Gaming", duration: "2:07" },
  { id: "8X2kIfS6fb8", title: "JavaScript Tutorial for Beginners", channel: "Programming with Mosh", views: 12000000, likes: 300000, category: "Education", duration: "48:17" },
  { id: "PkZNo7MFNFg", title: "Learn Python - Full Course for Beginners", channel: "freeCodeCamp", views: 35000000, likes: 700000, category: "Education", duration: "4:26:51" },
  { id: "rfscVS0vtbw", title: "Learn React in 30 Minutes", channel: "Web Dev Simplified", views: 4500000, likes: 150000, category: "Science & Technology", duration: "28:51" },
  { id: "Ke90Tje7VS0", title: "React vs Vue vs Angular", channel: "Fireship", views: 2200000, likes: 90000, category: "Science & Technology", duration: "14:22" },
  { id: "ysEN5RaKOlA", title: "CSS Grid Tutorial", channel: "Kevin Powell", views: 1800000, likes: 75000, category: "Science & Technology", duration: "35:55" },
  { id: "oqVzansL6bE", title: "The Future of AI - GPT-4 Explained", channel: "Two Minute Papers", views: 2500000, likes: 120000, category: "Science & Technology", duration: "18:44" },
  { id: "aircAruvnKk", title: "But what is a neural network?", channel: "3Blue1Brown", views: 14000000, likes: 450000, category: "Education", duration: "19:13" },
  { id: "IHZwWFHWa-w", title: "Machine Learning for Everybody", channel: "freeCodeCamp", views: 4300000, likes: 180000, category: "Science & Technology", duration: "3:52:44" },
  { id: "WbzNRTTrX0g", title: "CS50 2023 - Lecture 0 - Scratch", channel: "CS50", views: 3000000, likes: 95000, category: "Education", duration: "1:47:46" },
  { id: "8mAITcNt710", title: "100 Days of Python - Day 1", channel: "Angela Yu", views: 5600000, likes: 220000, category: "Education", duration: "43:31" },
  { id: "UB1O30fR-EE", title: "HTML Tutorial for Beginners", channel: "Traversy Media", views: 7000000, likes: 250000, category: "Science & Technology", duration: "2:01:59" },
  { id: "TlB_eWDSMt4", title: "Node.js Crash Course", channel: "Traversy Media", views: 5200000, likes: 195000, category: "Science & Technology", duration: "1:28:49" },
  { id: "hdI2bqOjy3c", title: "Getting Started with Rust", channel: "Let's Get Rusty", views: 900000, likes: 45000, category: "Science & Technology", duration: "35:23" },
  { id: "yXy975f82sQ", title: "NASA Mars Perseverance Rover Landing", channel: "NASA", views: 18000000, likes: 420000, category: "News & Politics", duration: "1:32:45" },
  { id: "AwS_aE7p_ec", title: "How the Universe Works - Full Episode", channel: "Science Channel", views: 5000000, likes: 95000, category: "Science & Technology", duration: "44:17" },
  { id: "0DKhLzBpCwM", title: "SpaceX Starship - First Orbital Flight", channel: "SpaceX", views: 25000000, likes: 850000, category: "Science & Technology", duration: "2:04:19" },
  { id: "nMFyF4Gv2rk", title: "Top 10 Most Beautiful Places on Earth", channel: "Top Trending", views: 8000000, likes: 180000, category: "Travel & Events", duration: "12:38" },
  { id: "Ivh3RfczmTg", title: "Ultimate Japan Travel Guide", channel: "Mark Wiens", views: 3200000, likes: 140000, category: "Travel & Events", duration: "25:18" },
  { id: "JXr_qGO-FYE", title: "Gordon Ramsay's Perfect Scrambled Eggs", channel: "Gordon Ramsay", views: 31000000, likes: 700000, category: "Howto & Style", duration: "3:05" },
  { id: "qWhnNXQ2mH8", title: "Elden Ring - All Bosses Speedrun", channel: "LilAggy", views: 12000000, likes: 480000, category: "Gaming", duration: "1:45:30" },
  { id: "gqSHSXmBzHk", title: "Minecraft 1.21 - Everything You Need to Know", channel: "ibxtoycat", views: 3000000, likes: 120000, category: "Gaming", duration: "28:04" },
  { id: "6Af6b_wyiwI", title: "The History of the World I Guess", channel: "bill wurtz", views: 31000000, likes: 1100000, category: "Comedy", duration: "19:26" },
];

export function generateMockVideos(
  count: number,
  category?: string,
  searchQuery?: string
): { videos: YoutubeVideo[]; nextPageToken?: string } {
  let pool = [...MOCK_VIDEO_DATA];

  if (category) {
    const filtered = pool.filter(v => v.category === category);
    if (filtered.length > 0) pool = filtered;
  }

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    const filtered = pool.filter(v =>
      v.title.toLowerCase().includes(q) ||
      v.channel.toLowerCase().includes(q) ||
      v.category.toLowerCase().includes(q)
    );
    if (filtered.length > 0) pool = filtered;
  }

  const shuffled = [...pool].sort(() => Math.random() - 0.3);
  const selected = shuffled.slice(0, Math.min(count, shuffled.length));

  const videos: YoutubeVideo[] = selected.map((v, idx) => ({
    id: String(idx + 1),
    youtubeId: v.id,
    title: v.title,
    description: `${v.title} by ${v.channel}. Enjoy this amazing content!`,
    thumbnailUrl: `https://img.youtube.com/vi/${v.id}/hqdefault.jpg`,
    channelName: v.channel,
    channelId: `UC${v.id.substring(0, 8)}`,
    channelAvatarUrl: "",
    viewCount: v.views,
    likeCount: v.likes,
    commentCount: Math.floor(v.likes * 0.05),
    duration: v.duration,
    publishedAt: new Date(Date.now() - Math.floor(Math.random() * 365 * 86400000)).toISOString(),
    category: v.category,
    tags: [v.category, v.channel.toLowerCase(), "popular"],
    embedUrl: `https://www.youtube.com/embed/${v.id}`,
  }));

  return { videos, nextPageToken: selected.length === count ? "mock-next-page" : undefined };
}
