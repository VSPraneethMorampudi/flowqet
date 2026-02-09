import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Search, Image as ImageIcon } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

// Using Giphy API - you'll need to get a free API key from https://developers.giphy.com/
const GIPHY_API_KEY = "YOUR_GIPHY_API_KEY"; // Replace with your Giphy API key
const GIPHY_API_URL = "https://api.giphy.com/v1/gifs";

interface GifPickerProps {
  onSelect: (gifUrl: string) => void;
}

export function GifPicker({ onSelect }: GifPickerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [gifs, setGifs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [trending, setTrending] = useState<any[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    loadTrending();
  }, []);

  useEffect(() => {
    if (searchQuery.trim()) {
      const timeoutId = setTimeout(() => {
        searchGifs(searchQuery);
      }, 500);
      return () => clearTimeout(timeoutId);
    } else {
      loadTrending();
    }
  }, [searchQuery]);

  const loadTrending = async () => {
    try {
      setLoading(true);
      // If no API key, use placeholder GIFs
      if (!GIPHY_API_KEY || GIPHY_API_KEY === "YOUR_GIPHY_API_KEY") {
        setTrending([
          { id: "1", images: { fixed_height: { url: "https://media.giphy.com/media/3o7aCTPPm4OHfRLSH6/giphy.gif" } } },
          { id: "2", images: { fixed_height: { url: "https://media.giphy.com/media/l0MYC0LajbaPoEADu/giphy.gif" } } },
          { id: "3", images: { fixed_height: { url: "https://media.giphy.com/media/3o7abldb0Rwna2Kz5G/giphy.gif" } } },
        ]);
        setGifs([]);
        return;
      }
      
      const response = await fetch(`${GIPHY_API_URL}/trending?api_key=${GIPHY_API_KEY}&limit=20`);
      const data = await response.json();
      setTrending(data.data || []);
      setGifs([]);
    } catch (error) {
      console.error("Error loading trending GIFs:", error);
    } finally {
      setLoading(false);
    }
  };

  const searchGifs = async (query: string) => {
    try {
      setLoading(true);
      // If no API key, use placeholder
      if (!GIPHY_API_KEY || GIPHY_API_KEY === "YOUR_GIPHY_API_KEY") {
        setGifs([
          { id: "1", images: { fixed_height: { url: "https://media.giphy.com/media/3o7aCTPPm4OHfRLSH6/giphy.gif" } } },
        ]);
        return;
      }
      
      const response = await fetch(`${GIPHY_API_URL}/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(query)}&limit=20`);
      const data = await response.json();
      setGifs(data.data || []);
    } catch (error) {
      console.error("Error searching GIFs:", error);
    } finally {
      setLoading(false);
    }
  };

  const displayGifs = searchQuery.trim() ? gifs : trending;

  const handleSelect = (gifUrl: string) => {
    onSelect(gifUrl);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon" className="h-8 w-8 md:h-9 md:w-9 flex-shrink-0">
          <ImageIcon className="h-3.5 w-3.5 md:h-4 md:w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0 z-[10001]" align="start">
        <div className="flex flex-col h-96">
          <div className="p-2 border-b">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search GIFs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8"
              />
            </div>
          </div>
          <ScrollArea className="flex-1 p-2">
            {loading ? (
              <div className="text-center text-muted-foreground py-8 text-sm">Loading...</div>
            ) : displayGifs.length === 0 ? (
              <div className="text-center text-muted-foreground py-8 text-sm">
                {searchQuery ? "No GIFs found" : "No trending GIFs"}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {displayGifs.map((gif) => (
                  <button
                    key={gif.id}
                    onClick={() => handleSelect(gif.images.fixed_height.url)}
                    className="relative aspect-square rounded overflow-hidden hover:opacity-80 transition-opacity"
                  >
                    <img
                      src={gif.images.fixed_height.url}
                      alt="GIF"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>
        </div>
      </PopoverContent>
    </Popover>
  );
}

