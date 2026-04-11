import { useGetCategories, getGetCategoriesQueryKey, useGetStats, getGetStatsQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { LayoutGrid, Play, Users, Eye, TrendingUp } from "lucide-react";
import { formatViewCount } from "@/lib/utils";

export default function Categories() {
  const { data: categoriesData, isLoading: categoriesLoading } = useGetCategories({
    query: { queryKey: getGetCategoriesQueryKey() }
  });

  const { data: statsData, isLoading: statsLoading } = useGetStats({
    query: { queryKey: getGetStatsQueryKey() }
  });

  const categories = categoriesData?.categories || [];

  return (
    <div className="min-h-[calc(100vh-4rem)] p-4 md:p-6 lg:p-8 max-w-7xl mx-auto w-full flex flex-col gap-10">
      <section>
        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-lg bg-primary/20 text-primary flex items-center justify-center">
            <LayoutGrid className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-bold">Categories</h1>
        </div>

        {categoriesLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="h-32 rounded-xl bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {categories.map((category, i) => (
              <Link key={category.id} href={`/?category=${encodeURIComponent(category.name)}`}>
                <Card className="h-full bg-white/5 hover:bg-white/10 transition-colors cursor-pointer border-white/5 group hover:border-primary/50">
                  <CardContent className="p-6 flex flex-col items-center justify-center text-center gap-3 h-full">
                    <div className="h-12 w-12 rounded-full bg-background flex items-center justify-center text-xl group-hover:scale-110 transition-transform shadow-sm shadow-black/20">
                      {category.icon || <Play className="h-5 w-5 text-muted-foreground" />}
                    </div>
                    <span className="font-medium group-hover:text-primary transition-colors">{category.name}</span>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8 border-t border-white/5 pt-12">
        <h2 className="text-xl font-bold mb-6">Platform Statistics</h2>
        
        {statsLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-28 rounded-xl bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : statsData ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="bg-white/5 border-white/5">
              <CardContent className="p-6 flex flex-col gap-2">
                <div className="flex items-center gap-2 text-muted-foreground mb-2">
                  <Play className="h-4 w-4" />
                  <span className="text-sm font-medium">Total Videos</span>
                </div>
                <span className="text-3xl font-bold text-foreground">{formatViewCount(statsData.totalVideos)}</span>
              </CardContent>
            </Card>
            
            <Card className="bg-white/5 border-white/5">
              <CardContent className="p-6 flex flex-col gap-2">
                <div className="flex items-center gap-2 text-muted-foreground mb-2">
                  <Eye className="h-4 w-4" />
                  <span className="text-sm font-medium">Total Views</span>
                </div>
                <span className="text-3xl font-bold text-foreground">{formatViewCount(statsData.totalViews)}</span>
              </CardContent>
            </Card>
            
            <Card className="bg-white/5 border-white/5">
              <CardContent className="p-6 flex flex-col gap-2">
                <div className="flex items-center gap-2 text-muted-foreground mb-2">
                  <Users className="h-4 w-4" />
                  <span className="text-sm font-medium">Channels</span>
                </div>
                <span className="text-3xl font-bold text-foreground">{formatViewCount(statsData.totalChannels)}</span>
              </CardContent>
            </Card>
            
            <Card className="bg-white/5 border-white/5">
              <CardContent className="p-6 flex flex-col gap-2">
                <div className="flex items-center gap-2 text-muted-foreground mb-2">
                  <TrendingUp className="h-4 w-4" />
                  <span className="text-sm font-medium">Trending Now</span>
                </div>
                <span className="text-3xl font-bold text-foreground">{formatViewCount(statsData.trendingCount)}</span>
              </CardContent>
            </Card>
          </div>
        ) : null}
      </section>
    </div>
  );
}
