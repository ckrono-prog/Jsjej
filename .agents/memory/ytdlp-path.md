---
name: yt-dlp installation path
description: Where yt-dlp lives relative to the workspace and how the API server resolves it
---

yt-dlp is installed via `installLanguagePackages({ language: "python", packages: ["yt-dlp"] })` into `.pythonlibs/bin/yt-dlp` at the workspace root.

The API server runs with `process.cwd()` = `artifacts/api-server`, so the path must be:
```
path.resolve(process.cwd(), "../../.pythonlibs/bin/yt-dlp")
```

ffmpeg is pre-installed at: `/nix/store/2rx203nlg80r7m32ix5yg7zzgr4m2fk3-replit-runtime-path/bin/ffmpeg`

**Why:** Replit's uv-managed Python packages land at the workspace root, not inside individual artifact directories.

**How to apply:** Whenever spawning yt-dlp from the api-server, use the `../../` relative path or set `YTDLP_PATH` env var. Pass `--ffmpeg-location` with the nix store ffmpeg path.
