import { useParams } from "wouter";
import { useGetVideo, getGetVideoQueryKey, useGetRelatedVideos, getGetRelatedVideosQueryKey } from "@workspace/api-client-react";
import { formatTimeAgo, formatViewCount } from "@/lib/utils";
import { ThumbsUp, MessageSquare, Share2, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { VideoCard } from "@/components/video-card";
import { Skeleton } from "@/components/ui/skeleton";

export default function Watch() {
  const { videoId } = useParams<{ videoId: string }>();

  const { data: video, isLoading: videoLoading, error: videoError } = useGetVideo(
    videoId,
    { query: { queryKey: getGetVideoQueryKey(videoId), enabled: !!videoId } }
  );

  const { data: relatedData, isLoading: relatedLoading } = useGetRelatedVideos(
    videoId,
    { limit: 15 },
    { query: { queryKey: getGetRelatedVideosQueryKey(videoId, { limit: 15 }), enabled: !!videoId } }
  );

  if (videoLoading) {
    return <WatchSkeleton />;
  }

  if (videoError || !video) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[calc(100vh-4rem)] p-4">
        <h1 className="text-2xl font-bold mb-2">Video not found</h1>
        <p className="text-muted-foreground">The video you're looking for doesn't exist or has been removed.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row max-w-[1600px] mx-auto w-full p-0 md:p-4 lg:p-6 gap-6">
      <div className="flex-1 min-w-0">
        {/* Video Player */}
        <div className="aspect-video w-full bg-black md:rounded-xl overflow-hidden mb-4 relative z-0">
          <iframe
            src={`https://www.youtube.com/embed/${video.youtubeId}?autoplay=1&rel=0`}
            title={video.title}
            className="absolute top-0 left-0 w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          ></iframe>
        </div>

        {/* Video Info */}
        <div className="px-4 md:px-0">
          <h1 className="text-xl md:text-2xl font-bold mb-4 text-foreground">{video.title}</h1>
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            {/* Channel Info */}
            <div className="flex items-center gap-4">
              {video.channelAvatarUrl ? (
                <img
                  src={video.channelAvatarUrl}
                  alt={video.channelName}
                  className="h-10 w-10 md:h-12 md:w-12 rounded-full object-cover"
                />
              ) : (
                <div className="h-10 w-10 md:h-12 md:w-12 rounded-full bg-primary/20 border border-white/10 flex items-center justify-center text-base font-bold text-primary">
                  {video.channelName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="flex flex-col">
                <span className="font-bold text-foreground text-sm md:text-base">{video.channelName}</span>
                <span className="text-xs text-muted-foreground">1.2M subscribers</span>
              </div>
              <Button className="rounded-full px-6 ml-2 bg-foreground text-background hover:bg-foreground/90 transition-colors">
                Subscribe
              </Button>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0 hide-scrollbar">
              <div className="flex items-center bg-white/10 hover:bg-white/20 rounded-full transition-colors">
                <Button variant="ghost" className="rounded-l-full rounded-r-none px-4 hover:bg-transparent h-9 border-r border-white/10">
                  <ThumbsUp className="h-4 w-4 mr-2" />
                  {formatViewCount(video.likeCount || 0)}
                </Button>
                <Button variant="ghost" className="rounded-r-full rounded-l-none px-4 hover:bg-transparent h-9">
                  <ThumbsUp className="h-4 w-4 rotate-180" />
                </Button>
              </div>
              
              <Button variant="secondary" className="rounded-full h-9 bg-white/10 hover:bg-white/20">
                <Share2 className="h-4 w-4 mr-2" />
                Share
              </Button>
              
              <Button variant="secondary" className="rounded-full h-9 w-9 p-0 bg-white/10 hover:bg-white/20">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Description */}
          <div className="bg-white/5 rounded-xl p-4 mt-4 hover:bg-white/10 transition-colors cursor-pointer text-sm">
            <div className="flex items-center gap-2 font-semibold mb-2">
              <span>{formatViewCount(video.viewCount)} views</span>
              <span>{formatTimeAgo(video.publishedAt)}</span>
              {video.tags && video.tags.length > 0 && (
                <span className="text-primary line-clamp-1 ml-2">
                  {video.tags.map(t => `#${t.replace(/\s+/g, '')}`).join(' ')}
                </span>
              )}
            </div>
            <p className="whitespace-pre-wrap text-foreground/90 font-medium leading-relaxed">
              {video.description}
            </p>
          </div>

          {/* Comments Section Header */}
          <div className="mt-6 flex flex-col gap-6 mb-8">
            <div className="flex items-center gap-6">
              <h2 className="text-xl font-bold">{formatViewCount(video.commentCount || 0)} Comments</h2>
            </div>
            <div className="flex gap-4">
              <div className="h-10 w-10 rounded-full bg-primary/20 shrink-0" />
              <div className="flex-1 flex flex-col">
                <input 
                  type="text" 
                  placeholder="Add a comment..." 
                  className="bg-transparent border-b border-white/20 pb-2 focus:outline-none focus:border-foreground transition-colors text-sm"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Related Videos Sidebar */}
      <div className="w-full lg:w-[400px] xl:w-[450px] shrink-0 px-4 md:px-0">
        <h3 className="font-bold text-lg mb-4 hidden lg:block">Related Videos</h3>
        <div className="flex flex-col gap-3">
          {relatedLoading ? (
            [...Array(8)].map((_, i) => (
              <div key={i} className="flex gap-2">
                <Skeleton className="h-[94px] w-[168px] rounded-xl shrink-0" />
                <div className="flex flex-col gap-2 w-full pt-1">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              </div>
            ))
          ) : (
            relatedData?.videos.map((relatedVideo) => (
              <VideoCard 
                key={relatedVideo.id} 
                video={relatedVideo} 
                className="!flex-row" 
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function WatchSkeleton() {
  return (
    <div className="flex flex-col lg:flex-row max-w-[1600px] mx-auto w-full p-0 md:p-4 lg:p-6 gap-6">
      <div className="flex-1 min-w-0">
        <Skeleton className="aspect-video w-full md:rounded-xl mb-4" />
        <div className="px-4 md:px-0">
          <Skeleton className="h-8 w-3/4 mb-4" />
          <div className="flex justify-between mb-4">
            <div className="flex items-center gap-4">
              <Skeleton className="h-12 w-12 rounded-full" />
              <div className="flex flex-col gap-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
            <Skeleton className="h-10 w-48 rounded-full" />
          </div>
          <Skeleton className="h-32 w-full rounded-xl mt-4" />
        </div>
      </div>
      <div className="w-full lg:w-[400px] shrink-0 px-4 md:px-0">
        <div className="flex flex-col gap-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="flex gap-2">
              <Skeleton className="h-[94px] w-[168px] rounded-xl shrink-0" />
              <div className="flex flex-col gap-2 w-full pt-1">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
