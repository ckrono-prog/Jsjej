import { useState, useEffect } from "react";
import { useGetVideos, getGetVideosQueryKey } from "@workspace/api-client-react";
import { VideoCard, VideoCardSkeleton } from "@/components/video-card";
import { CategoryChips } from "@/components/category-chips";
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";
import { useSearch } from "wouter/use-browser-location";
import { Loader2 } from "lucide-react";

export default function Home() {
  const searchString = useSearch();
  const searchParams = new URLSearchParams(searchString);
  const category = searchParams.get("category") || undefined;
  
  const [page, setPage] = useState(1);
  const [allVideos, setAllVideos] = useState<any[]>([]);

  const { data, isLoading, isFetching } = useGetVideos(
    { page, limit: 12, category },
    { query: { queryKey: getGetVideosQueryKey({ page, limit: 12, category }) } }
  );

  // Reset when category changes
  useEffect(() => {
    setPage(1);
    setAllVideos([]);
  }, [category]);

  // Accumulate videos
  useEffect(() => {
    if (data?.videos) {
      setAllVideos((prev) => {
        if (page === 1) return data.videos;
        // avoid duplicates
        const newVideos = data.videos.filter(
          (v) => !prev.some((p) => p.youtubeId === v.youtubeId)
        );
        return [...prev, ...newVideos];
      });
    }
  }, [data?.videos, page]);

  const { measureRef } = useInfiniteScroll({
    hasMore: data?.hasMore ?? false,
    isLoading: isFetching,
    onLoadMore: () => setPage((p) => p + 1),
  });

  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)]">
      <div className="sticky top-16 z-40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <CategoryChips selectedCategory={category} baseUrl="/" />
      </div>
      
      <main className="flex-1 p-4 md:p-6 lg:p-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6 lg:gap-8">
          {allVideos.map((video, index) => (
            <VideoCard key={video.id} video={video} index={index} />
          ))}
          
          {(isLoading || (isFetching && page > 1)) && (
            <>
              {[...Array(allVideos.length === 0 ? 12 : 4)].map((_, i) => (
                <VideoCardSkeleton key={i} />
              ))}
            </>
          )}
        </div>

        {allVideos.length > 0 && data?.hasMore && (
          <div ref={measureRef} className="py-8 flex justify-center text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}

        {allVideos.length === 0 && !isLoading && (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <p>No videos found{category ? ` in ${category}` : ""}.</p>
          </div>
        )}
      </main>
    </div>
  );
}
