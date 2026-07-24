"use client";

import { useState } from "react";

interface VideoSearchProps {
  onSelect: (id: string, title: string, thumbnail: string) => void;
  onClose: () => void;
}

export default function VideoSearch({ onSelect, onClose }: VideoSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const search = async () => {
    if (!query.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      setResults(data.items || []);
    } catch {
      console.error("Search failed");
    }
    setLoading(false);
  };

  return (
    <div>
      <div className="flex gap-2 mb-3">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && search()}
          placeholder="Search YouTube videos..."
          className="flex-1 px-3 py-2 bg-gray-700 text-white text-sm rounded-lg border border-gray-600 focus:border-purple-500 focus:outline-none min-w-0"
          autoFocus
        />
        <button onClick={search} disabled={loading}
          className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded-lg transition-colors disabled:opacity-50 shrink-0">
          {loading ? "..." : "Search"}
        </button>
        <button onClick={onClose}
          className="px-3 py-2 bg-gray-700 hover:bg-gray-600 text-white text-sm rounded-lg transition-colors shrink-0">
          Close
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3 max-h-[50vh] sm:max-h-96 overflow-y-auto">
        {results.map((item: any) => (
          <div
            key={item.id?.videoId || item.id}
            onClick={() => onSelect(item.id?.videoId || item.id, item.snippet?.title || "", item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url || "")}
            className="bg-gray-700 rounded-lg p-1.5 sm:p-2 cursor-pointer hover:bg-gray-600 transition-colors"
          >
            <img
              src={item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url}
              alt={item.snippet?.title}
              className="w-full rounded mb-1.5"
              onError={(e) => { (e.target as HTMLImageElement).src = `https://i.ytimg.com/vi/${item.id?.videoId}/mqdefault.jpg`; }}
            />
            <p className="text-xs sm:text-sm text-gray-200 line-clamp-2">{item.snippet?.title}</p>
            <p className="text-[10px] sm:text-xs text-gray-400 mt-0.5 truncate">{item.snippet?.channelTitle}</p>
          </div>
        ))}
        {results.length === 0 && !loading && query && (
          <div className="col-span-full text-center text-gray-500 py-6 sm:py-8">
            No results found
          </div>
        )}
      </div>
    </div>
  );
}
