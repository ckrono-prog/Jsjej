import { useGetTrending, getGetTrendingQueryKey } from "@workspace/api-client-react";
import { VideoCard, VideoCardSkeleton } from "@/components/video-card";
import { CategoryChips } from "@/components/category-chips";
import { useSearch } from "wouter/use-browser-location";
import { Flame } from "lucide-react";

export default function Trending() {
  const searchString = useSearch();
  const searchParams = new URLSearchParams(searchString);
  const category = searchParams.get("category") || undefined;
  
  const { data, isLoading } = useGetTrending(
    { limit: 20, category },
    { query: { queryKey: getGetTrendingQueryKey({ limit: 20, category }) } }
  );

  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)]">
      <div className="sticky top-16 z-40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-white/5">
        <CategoryChips selectedCategory={category} baseUrl="/trending" />
      </div>
      
      <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl mx-auto w-full">
        <div className="flex items-center gap-3 mb-8">
          <div className="h-12 w-12 rounded-full bg-primary/20 text-primary flex items-center justify-center">
            <Flame className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Trending</h1>
            <p className="text-muted-foreground">The hottest videos right now</p>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          {isLoading ? (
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
            data?.videos.map((video, index) => (
              <div key={video.id} className="flex flex-col sm:flex-row gap-4 group">
                <div className="text-2xl font-bold text-muted-foreground/30 w-8 text-center shrink-0 hidden md:block pt-8">
                  #{index + 1}
                </div>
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

          {data?.videos.length === 0 && !isLoading && (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
              <p>No trending videos found{category ? ` in ${category}` : ""}.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
