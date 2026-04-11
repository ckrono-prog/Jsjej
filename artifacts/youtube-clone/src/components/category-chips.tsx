import { useGetCategories, getGetCategoriesQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Link } from "wouter";
import { cn } from "@/lib/utils";

interface CategoryChipsProps {
  selectedCategory?: string;
  baseUrl: string;
}

export function CategoryChips({ selectedCategory, baseUrl }: CategoryChipsProps) {
  const { data: categoriesResponse, isLoading } = useGetCategories({
    query: { queryKey: getGetCategoriesQueryKey() }
  });

  const categories = categoriesResponse?.categories || [];

  if (isLoading) {
    return (
      <div className="w-full flex gap-2 overflow-hidden py-3 px-4">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="h-8 w-24 rounded-full bg-white/5 animate-pulse shrink-0" />
        ))}
      </div>
    );
  }

  return (
    <ScrollArea className="w-full whitespace-nowrap bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 z-40 border-b border-white/5">
      <div className="flex w-max space-x-2 p-4">
        <Link href={baseUrl}>
          <Button
            variant={!selectedCategory ? "default" : "secondary"}
            className={cn(
              "rounded-full h-8 px-4 text-sm font-medium transition-all",
              !selectedCategory 
                ? "bg-foreground text-background hover:bg-foreground/90 shadow-sm" 
                : "bg-white/10 text-foreground hover:bg-white/20 border border-white/5"
            )}
          >
            All
          </Button>
        </Link>
        {categories.map((category) => {
          const isSelected = selectedCategory === category.name;
          // When clicking a category from a different base url (like search), we want to append category
          // If we're on search we should preserve the q param, but we don't have it here easily.
          // In a real app we'd build the URL better.
          const href = baseUrl.includes('?') 
            ? `${baseUrl}&category=${encodeURIComponent(category.name)}`
            : `${baseUrl}?category=${encodeURIComponent(category.name)}`;
            
          return (
            <Link key={category.id} href={href}>
              <Button
                variant={isSelected ? "default" : "secondary"}
                className={cn(
                  "rounded-full h-8 px-4 text-sm font-medium transition-all",
                  isSelected 
                    ? "bg-foreground text-background hover:bg-foreground/90 shadow-sm" 
                    : "bg-white/10 text-foreground hover:bg-white/20 border border-white/5"
                )}
              >
                {category.icon && <span className="mr-1.5 opacity-70">{category.icon}</span>}
                {category.name}
              </Button>
            </Link>
          );
        })}
      </div>
      <ScrollBar orientation="horizontal" className="hidden" />
    </ScrollArea>
  );
}
