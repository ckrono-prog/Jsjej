import { Link } from "wouter";
import { Search, Menu, Video, Flame, LayoutGrid, MonitorPlay } from "lucide-react";
import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";

export function Navbar() {
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setLocation(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-background/80 backdrop-blur-xl">
      <div className="flex h-16 items-center justify-between px-4 md:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground group-hover:scale-105 transition-transform">
              <MonitorPlay className="h-5 w-5" />
            </div>
            <span className="hidden font-bold tracking-tight text-xl md:block text-foreground group-hover:text-primary transition-colors">
              VideoStream
            </span>
          </Link>
          
          <nav className="hidden md:flex items-center gap-1">
            <Link href="/" className="text-sm font-medium text-muted-foreground hover:text-foreground px-3 py-2 rounded-md hover:bg-white/5 transition-colors">
              Home
            </Link>
            <Link href="/trending" className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground px-3 py-2 rounded-md hover:bg-white/5 transition-colors">
              <Flame className="h-4 w-4" />
              Trending
            </Link>
            <Link href="/categories" className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground px-3 py-2 rounded-md hover:bg-white/5 transition-colors">
              <LayoutGrid className="h-4 w-4" />
              Categories
            </Link>
          </nav>
        </div>

        <div className="flex-1 max-w-xl mx-4">
          <form onSubmit={handleSearch} className="relative flex items-center w-full">
            <div className="relative w-full">
              <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                <Search className="h-4 w-4 text-muted-foreground" />
              </div>
              <input
                type="search"
                className="flex h-10 w-full rounded-full border border-white/10 bg-white/5 px-10 py-2 text-sm text-foreground ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-all focus:bg-white/10"
                placeholder="Search videos..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </form>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="md:hidden">
            <Menu className="h-5 w-5" />
          </Button>
          <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center border border-primary/30">
            <span className="text-sm font-medium text-primary">US</span>
          </div>
        </div>
      </div>
    </header>
  );
}
