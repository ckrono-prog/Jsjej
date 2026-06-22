#!/usr/bin/env python3
"""
VideoStream Download Script
Usage:
  python3 scripts/download.py info <url>
  python3 scripts/download.py video <url> [--quality best|720|480|360]
  python3 scripts/download.py audio <url>
  python3 scripts/download.py list <url>

Supports: YouTube, Instagram, TikTok, Twitter/X, Facebook, SoundCloud, and 1000+ more sites via yt-dlp
"""

import sys
import json
import subprocess
import os


def get_ytdlp():
    candidates = [
        ".pythonlibs/bin/yt-dlp",
        os.path.expanduser("~/.pythonlibs/bin/yt-dlp"),
        "/home/runner/workspace/.pythonlibs/bin/yt-dlp",
        "yt-dlp",
    ]
    for c in candidates:
        if os.path.isfile(c):
            return c
        try:
            result = subprocess.run(["which", c], capture_output=True, text=True)
            if result.returncode == 0 and result.stdout.strip():
                return result.stdout.strip()
        except Exception:
            pass
    return "yt-dlp"


YTDLP = get_ytdlp()


def run_ytdlp(args):
    cmd = [YTDLP] + args
    result = subprocess.run(cmd, capture_output=True, text=True)
    return result


def get_info(url):
    result = run_ytdlp([
        "--dump-json",
        "--no-playlist",
        "--skip-download",
        url
    ])
    if result.returncode != 0:
        print(json.dumps({"error": result.stderr.strip() or "Failed to get info"}))
        sys.exit(1)

    try:
        data = json.loads(result.stdout)
        info = {
            "id": data.get("id", ""),
            "title": data.get("title", ""),
            "description": (data.get("description") or "")[:500],
            "uploader": data.get("uploader") or data.get("channel") or "",
            "channel_id": data.get("channel_id", ""),
            "thumbnail": data.get("thumbnail", ""),
            "duration": data.get("duration", 0),
            "duration_string": data.get("duration_string", ""),
            "view_count": data.get("view_count", 0),
            "like_count": data.get("like_count", 0),
            "upload_date": data.get("upload_date", ""),
            "webpage_url": data.get("webpage_url", url),
            "extractor": data.get("extractor", ""),
            "formats": [
                {
                    "format_id": f.get("format_id"),
                    "ext": f.get("ext"),
                    "resolution": f.get("resolution"),
                    "fps": f.get("fps"),
                    "filesize": f.get("filesize"),
                    "quality": f.get("quality"),
                    "acodec": f.get("acodec"),
                    "vcodec": f.get("vcodec"),
                    "tbr": f.get("tbr"),
                }
                for f in (data.get("formats") or [])
                if f.get("vcodec") != "none" or f.get("acodec") != "none"
            ][-15:],
        }
        print(json.dumps(info))
    except json.JSONDecodeError as e:
        print(json.dumps({"error": f"JSON parse error: {e}"}))
        sys.exit(1)


def download_video(url, quality="best", output_dir="/tmp/videostream"):
    os.makedirs(output_dir, exist_ok=True)

    format_spec = "bestvideo[height<=1080]+bestaudio/best[height<=1080]/best"
    if quality == "720":
        format_spec = "bestvideo[height<=720]+bestaudio/best[height<=720]/best"
    elif quality == "480":
        format_spec = "bestvideo[height<=480]+bestaudio/best[height<=480]/best"
    elif quality == "360":
        format_spec = "bestvideo[height<=360]+bestaudio/best[height<=360]/best"

    outpath = os.path.join(output_dir, "%(id)s.%(ext)s")
    result = run_ytdlp([
        "-f", format_spec,
        "--merge-output-format", "mp4",
        "-o", outpath,
        "--no-playlist",
        "--write-info-json",
        "--progress",
        url
    ])

    if result.returncode != 0:
        print(json.dumps({"error": result.stderr.strip() or "Download failed"}))
        sys.exit(1)

    print(json.dumps({"success": True, "output_dir": output_dir, "stdout": result.stdout[-500:]}))


def download_audio(url, output_dir="/tmp/videostream"):
    os.makedirs(output_dir, exist_ok=True)
    outpath = os.path.join(output_dir, "%(id)s.%(ext)s")
    result = run_ytdlp([
        "-f", "bestaudio/best",
        "--extract-audio",
        "--audio-format", "mp3",
        "--audio-quality", "0",
        "-o", outpath,
        "--no-playlist",
        url
    ])

    if result.returncode != 0:
        print(json.dumps({"error": result.stderr.strip() or "Audio download failed"}))
        sys.exit(1)

    print(json.dumps({"success": True, "output_dir": output_dir, "stdout": result.stdout[-500:]}))


def list_formats(url):
    result = run_ytdlp(["--list-formats", "--no-playlist", url])
    if result.returncode != 0:
        print(json.dumps({"error": result.stderr.strip()}))
        sys.exit(1)
    print(json.dumps({"formats": result.stdout}))


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(json.dumps({"error": "Usage: download.py <info|video|audio|list> <url> [options]"}))
        sys.exit(1)

    command = sys.argv[1]
    url = sys.argv[2]

    if command == "info":
        get_info(url)
    elif command == "video":
        quality = "best"
        if len(sys.argv) > 3 and sys.argv[3] in ["best", "720", "480", "360"]:
            quality = sys.argv[3]
        download_video(url, quality)
    elif command == "audio":
        download_audio(url)
    elif command == "list":
        list_formats(url)
    else:
        print(json.dumps({"error": f"Unknown command: {command}"}))
        sys.exit(1)
