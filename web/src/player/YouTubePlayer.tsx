import { useEffect, useRef, useState } from 'react';
import { YouTubeController, type PlaybackController } from './clock';
import { loadYouTubeApi, youTubeErrorMessage, type YouTubePlayerInstance } from './youtubeApi';

interface YouTubePlayerProps {
  videoId: string;
  onReady: (controller: PlaybackController | null) => void;
}

/**
 * Embedded YouTube video. It must stay visible while playing (YouTube terms of service),
 * so the song page never hides it behind tabs.
 */
export function YouTubePlayer({ videoId, onReady }: YouTubePlayerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let player: YouTubePlayerInstance | null = null;
    let cancelled = false;
    setError(null);

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !hostRef.current) {
          return;
        }
        // The API replaces the element it receives, so it gets a child that React does not manage.
        const target = document.createElement('div');
        hostRef.current.replaceChildren(target);
        player = new YT.Player(target, {
          videoId,
          width: '100%',
          height: '100%',
          playerVars: { rel: 0, playsinline: 1, modestbranding: 1 },
          events: {
            onReady: (event) => {
              if (!cancelled) {
                onReadyRef.current(new YouTubeController(event.target));
              }
            },
            onError: (event) => {
              if (!cancelled) {
                setError(youTubeErrorMessage(event.data));
              }
            },
          },
        });
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : String(reason));
        }
      });

    return () => {
      cancelled = true;
      onReadyRef.current(null);
      player?.destroy();
    };
  }, [videoId]);

  return (
    <div>
      <div className="ratio ratio-16x9 bg-dark rounded overflow-hidden">
        <div ref={hostRef} />
      </div>
      {error && (
        <div className="alert alert-warning mt-2 mb-0 py-2" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
