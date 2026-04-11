import { useState, useEffect } from "react";
import { useSearchVideos, getSearchVideosQueryKey } from "@workspace/api-client-react";
import { VideoCard, VideoCardSkeleton } from "@/components/video-card";
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";
import { useSearch } from "wouter/use-browser-location";
import { Loader2, SearchIcon } from "lucide-react";
import { CategoryChips } from "@/components/category-chips";

export default function Search() {
  const searchString = useSearch();
  const searchParams = new URLSearchParams(searchString);
  const q = searchParams.get("q") || "";
  const category = searchParams.get("category") || undefined;
  
  const [page, setPage] = useState(1);
  const [allVideos, setAllVideos] = useState<any[]>([]);

  const { data, isLoading, isFetching } = useSearchVideos(
    { q, page, limit: 12, category },
    { 
      query: { 
        queryKey: getSearchVideosQueryKey({ q, page, limit: 12, category }),
        enabled: !!q
      } 
    }
  );

  // Reset when search or category changes
  useEffect(() => {
    setPage(1);
    setAllVideos([]);
  }, [q, category]);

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

  if (!q) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[calc(100vh-4rem)] text-muted-foreground p-4">
        <SearchIcon className="h-16 w-16 mb-4 opacity-20" />
        <h2 className="text-xl font-semibold mb-2">Search VideoStream</h2>
        <p>Enter a keyword to start searching for videos.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)]">
      <div className="sticky top-16 z-40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-white/5">
        <CategoryChips selectedCategory={category} baseUrl={`/search?q=${encodeURIComponent(q)}`} />
      </div>
      
      <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl mx-auto w-full">
        <h1 className="text-xl font-medium mb-6">
          Search results for "<span className="font-bold">{q}</span>"
        </h1>

        <div className="flex flex-col gap-6">
          {isLoading && page === 1 ? (
            <>
              {[...Array(8)].map((_, i) => (
                <div key={i} className="flex flex-col sm:flex-row gap-4">
                  <div className="w-full sm:w-64 md:w-80 shrink-0">
                    <div className="aspect-video rounded-xl bg-white/5 animate-pulse" />
                  </div>
                  <div className="flex flex-col gap-2 w-full pt-1">
                    <div className="h-6 w-3/4 rounded bg-white/5 animate-pulse" />
                    <div className="h-4 w-1/2 rounded bg-white/5 animate-pulse" />
                    <div className="h-4 w-1/4 rounded bg-white/5 animate-pulse mt-2" />
                  </div>
                </div>
              ))}
            </>
          ) : (
            allVideos.map((video, index) => (
              <div key={video.id} className="flex flex-col sm:flex-row gap-4 group">
                <div className="w-full sm:w-64 md:w-80 shrink-0 relative">
                  <VideoCard video={video} index={index} className="h-full" />
                </div>
                <div className="flex flex-col gap-1 py-2 pr-4 min-w-0 flex-1 hidden sm:flex">
                  <h3 className="text-lg font-semibold leading-tight line-clamp-2 text-foreground group-hover:text-primary transition-colors">
                    {video.title}
                  </h3>
                  <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                    {video.description}
                  </p>
                </div>
              </div>
            ))
          )}

          {allVideos.length > 0 && data?.hasMore && (
            <div ref={measureRef} className="py-8 flex justify-center text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          )}

          {allVideos.length === 0 && !isLoading && (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
              <p>No videos found for "{q}"{category ? ` in ${category}` : ""}.</p>
              <p className="text-sm mt-2 opacity-70">Try different keywords or remove category filters.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
