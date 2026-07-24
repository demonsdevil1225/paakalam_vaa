"use client";

interface Video {
  id: string;
  title: string;
  thumbnail: string;
  url?: string;
  duration?: number;
}

interface PlaylistPanelProps {
  playlist: Video[];
  onPlay: (video: Video) => void;
}

export default function PlaylistPanel({ playlist, onPlay }: PlaylistPanelProps) {
  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-gray-700 shrink-0">
        <h3 className="font-semibold text-sm">Playlist ({playlist.length})</h3>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1 min-h-0">
        {playlist.length === 0 ? (
          <p className="text-gray-500 text-sm text-center py-4">No videos in playlist</p>
        ) : (
          playlist.map((video, index) => (
            <div
              key={`${video.id}-${index}`}
              onClick={() => onPlay(video)}
              className="flex gap-2 p-2 rounded hover:bg-gray-700 cursor-pointer transition-colors"
            >
              <img src={video.thumbnail} alt={video.title} className="w-16 h-10 sm:w-20 sm:h-12 object-cover rounded shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm text-gray-200 line-clamp-2">{video.title}</p>
                {video.duration != null && (
                  <p className="text-[10px] sm:text-xs text-gray-400 mt-0.5">
                    {Math.floor(video.duration / 60)}:{(video.duration % 60).toString().padStart(2, "0")}
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
