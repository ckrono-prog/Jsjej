import { Router } from "express";
import { spawn } from "child_process";
import path from "path";
import fs from "fs";
import os from "os";

const router = Router();

const YTDLP_PATH =
  process.env.YTDLP_PATH ||
  path.resolve(process.cwd(), "../../.pythonlibs/bin/yt-dlp");
const FFMPEG_PATH = "/nix/store/2rx203nlg80r7m32ix5yg7zzgr4m2fk3-replit-runtime-path/bin/ffmpeg";
const DOWNLOAD_DIR = path.join(os.tmpdir(), "videostream-downloads");

if (!fs.existsSync(DOWNLOAD_DIR)) {
  fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
}

function resolveUrl(urlOrId: string): string {
  if (urlOrId.startsWith("http://") || urlOrId.startsWith("https://")) {
    return urlOrId;
  }
  return `https://www.youtube.com/watch?v=${urlOrId}`;
}

function runYtDlp(args: string[]): Promise<{ stdout: string; stderr: string; code: number }> {
  return new Promise((resolve) => {
    const env = { ...process.env, PATH: `${path.dirname(YTDLP_PATH)}:${path.dirname(FFMPEG_PATH)}:${process.env.PATH}` };
    const proc = spawn(YTDLP_PATH, args, { env });
    let stdout = "";
    let stderr = "";
    proc.stdout.on("data", (d) => { stdout += d.toString(); });
    proc.stderr.on("data", (d) => { stderr += d.toString(); });
    proc.on("close", (code) => resolve({ stdout, stderr, code: code ?? 1 }));
    proc.on("error", (err) => resolve({ stdout: "", stderr: err.message, code: 1 }));
  });
}

router.get("/download/info", async (req, res) => {
  const { url, id } = req.query as Record<string, string>;
  const target = url || id;
  if (!target) {
    res.status(400).json({ error: "bad_request", message: "Provide url or id" });
    return;
  }

  const resolvedUrl = resolveUrl(target);

  try {
    const { stdout, stderr, code } = await runYtDlp([
      "--dump-json",
      "--no-playlist",
      "--skip-download",
      resolvedUrl,
    ]);

    if (code !== 0 || !stdout.trim()) {
      req.log.error({ stderr }, "yt-dlp info failed");
      res.status(502).json({ error: "fetch_failed", message: stderr.slice(-300) || "Could not fetch video info" });
      return;
    }

    const data = JSON.parse(stdout.trim());
    res.json({
      id: data.id,
      title: data.title,
      description: (data.description || "").substring(0, 500),
      uploader: data.uploader || data.channel || "",
      channelId: data.channel_id || "",
      thumbnail: data.thumbnail || "",
      duration: data.duration || 0,
      durationString: data.duration_string || "",
      viewCount: data.view_count || 0,
      likeCount: data.like_count || 0,
      uploadDate: data.upload_date || "",
      webpageUrl: data.webpage_url || resolvedUrl,
      extractor: data.extractor || "",
      embedUrl: data.id ? `https://www.youtube.com/embed/${data.id}` : "",
      formats: (data.formats || [])
        .filter((f: Record<string, unknown>) => f.vcodec !== "none" || f.acodec !== "none")
        .slice(-20)
        .map((f: Record<string, unknown>) => ({
          formatId: f.format_id,
          ext: f.ext,
          resolution: f.resolution,
          fps: f.fps,
          filesize: f.filesize,
          tbr: f.tbr,
          acodec: f.acodec,
          vcodec: f.vcodec,
          note: f.format_note,
        })),
      downloadLinks: {
        video: `/api/download/video?id=${data.id}`,
        videoHD: `/api/download/video?id=${data.id}&quality=720`,
        videoSD: `/api/download/video?id=${data.id}&quality=480`,
        audio: `/api/download/audio?id=${data.id}`,
      },
    });
  } catch (err) {
    req.log.error({ err }, "Error fetching info");
    res.status(500).json({ error: "internal_error", message: "Failed to get video info" });
  }
});

router.get("/download/video", async (req, res) => {
  const { url, id, quality = "best" } = req.query as Record<string, string>;
  const target = url || id;
  if (!target) {
    res.status(400).json({ error: "bad_request", message: "Provide url or id" });
    return;
  }

  const resolvedUrl = resolveUrl(target);

  const qualityMap: Record<string, string> = {
    best: "bestvideo[height<=1080]+bestaudio/best[height<=1080]/best",
    "1080": "bestvideo[height<=1080]+bestaudio/best[height<=1080]/best",
    "720": "bestvideo[height<=720]+bestaudio/best[height<=720]/best",
    "480": "bestvideo[height<=480]+bestaudio/best[height<=480]/best",
    "360": "bestvideo[height<=360]+bestaudio/best[height<=360]/best",
  };
  const formatSpec = qualityMap[quality] || qualityMap.best;

  try {
    const infoResult = await runYtDlp([
      "--dump-json", "--no-playlist", "--skip-download", resolvedUrl,
    ]);
    const videoId = infoResult.code === 0 ? JSON.parse(infoResult.stdout.trim()).id : "video";
    const title = infoResult.code === 0 ? JSON.parse(infoResult.stdout.trim()).title : "video";
    const safeTitle = (title || "video").replace(/[^a-z0-9\s-]/gi, "").replace(/\s+/g, "_").substring(0, 60);
    const filename = `${safeTitle || videoId}_${quality}.mp4`;

    res.setHeader("Content-Type", "video/mp4");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Transfer-Encoding", "chunked");
    res.setHeader("X-Content-Type-Options", "nosniff");

    const env = { ...process.env, PATH: `${path.dirname(YTDLP_PATH)}:${path.dirname(FFMPEG_PATH)}:${process.env.PATH}`, YTDLP_NO_COLOR: "1" };

    const proc = spawn(YTDLP_PATH, [
      "-f", formatSpec,
      "--merge-output-format", "mp4",
      "--ffmpeg-location", FFMPEG_PATH,
      "-o", "-",
      "--no-playlist",
      resolvedUrl,
    ], { env });

    proc.stdout.pipe(res);

    proc.stderr.on("data", (d) => {
      req.log.info({ msg: d.toString().trim() }, "yt-dlp video");
    });

    proc.on("error", (err) => {
      req.log.error({ err }, "yt-dlp process error");
      if (!res.headersSent) res.status(500).end();
    });

    proc.on("close", (code) => {
      req.log.info({ code }, "yt-dlp video done");
    });

    req.on("close", () => proc.kill());
  } catch (err) {
    req.log.error({ err }, "Video download error");
    if (!res.headersSent) res.status(500).json({ error: "download_failed", message: "Failed to download video" });
  }
});

router.get("/download/audio", async (req, res) => {
  const { url, id } = req.query as Record<string, string>;
  const target = url || id;
  if (!target) {
    res.status(400).json({ error: "bad_request", message: "Provide url or id" });
    return;
  }

  const resolvedUrl = resolveUrl(target);

  try {
    const infoResult = await runYtDlp([
      "--dump-json", "--no-playlist", "--skip-download", resolvedUrl,
    ]);
    const videoId = infoResult.code === 0 ? JSON.parse(infoResult.stdout.trim()).id : "audio";
    const title = infoResult.code === 0 ? JSON.parse(infoResult.stdout.trim()).title : "audio";
    const safeTitle = (title || "audio").replace(/[^a-z0-9\s-]/gi, "").replace(/\s+/g, "_").substring(0, 60);
    const filename = `${safeTitle || videoId}.mp3`;

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Transfer-Encoding", "chunked");

    const env = { ...process.env, PATH: `${path.dirname(YTDLP_PATH)}:${path.dirname(FFMPEG_PATH)}:${process.env.PATH}`, YTDLP_NO_COLOR: "1" };

    const proc = spawn(YTDLP_PATH, [
      "-f", "bestaudio/best",
      "--extract-audio",
      "--audio-format", "mp3",
      "--audio-quality", "0",
      "--ffmpeg-location", FFMPEG_PATH,
      "-o", "-",
      "--no-playlist",
      resolvedUrl,
    ], { env });

    proc.stdout.pipe(res);

    proc.stderr.on("data", (d) => {
      req.log.info({ msg: d.toString().trim() }, "yt-dlp audio");
    });

    proc.on("error", (err) => {
      req.log.error({ err }, "yt-dlp audio process error");
      if (!res.headersSent) res.status(500).end();
    });

    proc.on("close", (code) => {
      req.log.info({ code }, "yt-dlp audio done");
    });

    req.on("close", () => proc.kill());
  } catch (err) {
    req.log.error({ err }, "Audio download error");
    if (!res.headersSent) res.status(500).json({ error: "download_failed", message: "Failed to download audio" });
  }
});

router.get("/download/formats", async (req, res) => {
  const { url, id } = req.query as Record<string, string>;
  const target = url || id;
  if (!target) {
    res.status(400).json({ error: "bad_request", message: "Provide url or id" });
    return;
  }

  const resolvedUrl = resolveUrl(target);

  try {
    const { stdout, stderr, code } = await runYtDlp([
      "--dump-json",
      "--no-playlist",
      "--skip-download",
      resolvedUrl,
    ]);

    if (code !== 0) {
      res.status(502).json({ error: "fetch_failed", message: stderr.slice(-200) });
      return;
    }

    const data = JSON.parse(stdout.trim());
    const formats = (data.formats || []).map((f: Record<string, unknown>) => ({
      formatId: f.format_id,
      ext: f.ext,
      resolution: f.resolution,
      quality: f.quality,
      fps: f.fps,
      filesize: f.filesize,
      tbr: f.tbr,
      acodec: f.acodec,
      vcodec: f.vcodec,
      note: f.format_note,
    }));

    res.json({
      id: data.id,
      title: data.title,
      formats,
      videoFormats: formats.filter((f: Record<string, unknown>) => f.vcodec !== "none"),
      audioFormats: formats.filter((f: Record<string, unknown>) => f.vcodec === "none" && f.acodec !== "none"),
    });
  } catch (err) {
    req.log.error({ err }, "Formats error");
    res.status(500).json({ error: "internal_error", message: "Failed to get formats" });
  }
});

export default router;
