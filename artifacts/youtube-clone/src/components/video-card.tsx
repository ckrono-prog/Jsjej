import { Link } from "wouter";
import { formatTimeAgo, formatViewCount } from "@/lib/utils";
import type { Video } from "@workspace/api-client-react/src/generated/api.schemas";
import { Play } from "lucide-react";

interface VideoCardProps {
  video: Video;
  className?: string;
  index?: number;
}

export function VideoCard({ video, className = "", index = 0 }: VideoCardProps) {
  const animationDelay = `${index * 50}ms`;

  return (
    <Link href={`/watch/${video.youtubeId}`} className={`group flex flex-col gap-3 animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both ${className}`} style={{ animationDelay }}>
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-muted">
        <img
          src={video.thumbnailUrl || `https://i.ytimg.com/vi/${video.youtubeId}/mqdefault.jpg`}
          alt={video.title}
          className="object-cover w-full h-full transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
          onError={(e) => {
            const img = e.currentTarget;
            const ytId = video.youtubeId;
            if (img.src.includes("hqdefault")) {
              img.src = `https://i.ytimg.com/vi/${ytId}/mqdefault.jpg`;
            } else if (img.src.includes("mqdefault")) {
              img.src = `https://i.ytimg.com/vi/${ytId}/sddefault.jpg`;
            } else if (img.src.includes("sddefault")) {
              img.src = `https://i.ytimg.com/vi/${ytId}/default.jpg`;
            }
          }}
        />
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <div className="h-12 w-12 rounded-full bg-primary/90 flex items-center justify-center text-white backdrop-blur-sm scale-75 group-hover:scale-100 transition-transform duration-300">
            <Play className="h-6 w-6 ml-1" />
          </div>
        </div>
        <div className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-xs font-medium text-white backdrop-blur-md">
          {video.duration}
        </div>
      </div>
      
      <div className="flex gap-3 items-start">
        <div className="shrink-0 pt-0.5">
          {video.channelAvatarUrl ? (
            <img
              src={video.channelAvatarUrl}
              alt={video.channelName}
              className="h-9 w-9 rounded-full object-cover border border-white/10"
              loading="lazy"
            />
          ) : (
            <div className="h-9 w-9 rounded-full bg-primary/20 border border-white/10 flex items-center justify-center text-sm font-bold text-primary">
              {video.channelName.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
        <div className="flex flex-col gap-1 min-w-0">
          <h3 className="font-semibold leading-tight line-clamp-2 text-foreground group-hover:text-primary transition-colors">
            {video.title}
          </h3>
          <div className="text-sm text-muted-foreground flex flex-col">
            <span className="hover:text-foreground transition-colors line-clamp-1">{video.channelName}</span>
            <div className="flex items-center gap-1.5 text-xs">
              <span>{formatViewCount(video.viewCount)} views</span>
              <span className="h-1 w-1 rounded-full bg-muted-foreground/50"></span>
              <span>{formatTimeAgo(video.publishedAt)}</span>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}

export function VideoCardSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <div className="aspect-video w-full rounded-xl bg-white/5 animate-pulse" />
      <div className="flex gap-3">
        <div className="h-9 w-9 shrink-0 rounded-full bg-white/5 animate-pulse" />
        <div className="flex flex-col gap-2 w-full pt-1">
          <div className="h-4 w-5/6 rounded bg-white/5 animate-pulse" />
          <div className="h-4 w-3/4 rounded bg-white/5 animate-pulse" />
          <div className="h-3 w-1/2 rounded bg-white/5 animate-pulse mt-1" />
        </div>
      </div>
    </div>
  );
}
