'use client';

import { useState, useEffect, useRef, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Volume2, VolumeX } from 'lucide-react';

interface MediaItem {
  type: 'image' | 'video';
  src: string;
  alt: string;
  title: string;
  filename: string;
  size: number;
  /** a video that stays in a GitHub README rather than in this site (a `.github` file in the folder) */
  remote?: { repo: string; asset: string };
}

/**
 * A video attached to a GitHub README has no address that can be stored: GitHub gives every reader
 * a link that expires after five minutes. So ask it for fresh ones the way its own pages get them,
 * by having it render the attachment links as markdown. (The rendered README from the API also
 * carries such links, but it is cached for longer than they last, so it hands out dead ones.)
 * One request per gallery, kept for four minutes.
 * ponytail: anonymous API, 60 requests an hour per visitor IP; a worker with a token if that bites.
 */
const signed = new Map<string, { at: number; links: Promise<Record<string, string>> }>();

function freshLinks(repo: string, assets: string[]): Promise<Record<string, string>> {
  const key = assets.join();
  const hit = signed.get(key);
  if (hit && Date.now() - hit.at < 240_000) return hit.links;
  const links = fetch('https://api.github.com/markdown', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    // the repo is only the context GitHub needs to treat the links as its own attachments
    body: JSON.stringify({ mode: 'gfm', context: repo, text: assets.map((a) => `https://github.com/user-attachments/assets/${a}`).join('\n\n') }),
  })
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`GitHub answered ${r.status}`))))
    .then((html) => {
      const found: Record<string, string> = {};
      new DOMParser().parseFromString(html, 'text/html').querySelectorAll('video[src]').forEach((video) => {
        const src = video.getAttribute('src') ?? '';
        const asset = /-([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\./.exec(src)?.[1];
        if (asset && /^https:\/\/[\w-]+\.githubusercontent\.com\//.test(src)) found[asset] = src;
      });
      return found;
    });
  signed.set(key, { at: Date.now(), links });
  links.catch(() => signed.delete(key));
  return links;
}

const remoteOf = (items: MediaItem[]) => items.flatMap((m) => (m.remote ? [m.remote] : []));

/** The folder's media with every README video given a link that works now. One GitHub would not
 *  give (rate limit, or the README dropped it) is left out, so the gallery shows what it does have. */
async function withFreshLinks(items: MediaItem[]): Promise<MediaItem[]> {
  const remote = remoteOf(items);
  if (remote.length === 0) return items;
  // never hold the gallery for GitHub
  const patience = new Promise<null>((done) => setTimeout(done, 3000, null));
  const links = (await Promise.race([freshLinks(remote[0].repo, remote.map((r) => r.asset)).catch(() => null), patience])) ?? {};
  return items.flatMap((m) => (!m.remote ? [m] : links[m.remote.asset] ? [{ ...m, src: links[m.remote.asset] }] : []));
}

interface MediaCarouselProps {
  project: string;
  primaryColor?: string;
  /** shown above the gallery, and only when there is media to show */
  title?: ReactNode;
}

export function MediaCarousel({ project, primaryColor = '#00ffff', title }: MediaCarouselProps) {
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** the folder as the manifest lists it, README videos still without a link */
  const listed = useRef<MediaItem[]>([]);
  /** where to pick a README video up again once its link has been renewed, and when that last happened */
  const resumeAt = useRef(0);
  const renewedAt = useRef(0);

  useEffect(() => {
    let live = true;
    const fetchMedia = async () => {
      try {
        setIsLoading(true);
        const response = await fetch(`/my-portfolio/projects/media-manifest.json`);
        if (!response.ok) throw new Error('Failed to fetch media');
        const manifest = await response.json();
        // a project with no media folder yet is simply not in the manifest: nothing to show, not an error
        listed.current = manifest[project]?.media ?? [];
        const items = await withFreshLinks(listed.current);
        if (!live) return;
        setMedia(items);
        setCurrentIndex(0);
        setError(null);
      } catch (err) {
        console.error('[v0] Error fetching media:', err);
        if (live) setError('Could not load media files');
      } finally {
        if (live) setIsLoading(false);
      }
    };

    fetchMedia();
    return () => {
      live = false;
    };
  }, [project]);

  if (isLoading) {
    return (
      <div className="aspect-video rounded-xl bg-gradient-to-br from-white/5 to-white/[0.02] border border-white/10 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div
            className="w-8 h-8 rounded-full border-2 border-white/20 border-t-white/60 animate-spin"
            style={{ borderTopColor: primaryColor }}
          />
          <span className="text-white/40 text-sm">Loading media...</span>
        </div>
      </div>
    );
  }

  if (!error && media.length === 0) return null;

  if (error) {
    return (
      <div className="aspect-video rounded-xl bg-gradient-to-br from-white/5 to-white/[0.02] border border-white/10 flex items-center justify-center">
        <span className="text-white/40 text-sm">{error}</span>
      </div>
    );
  }

  const currentItem = media[Math.min(currentIndex, media.length - 1)];
  const isVideo = currentItem.type === 'video';

  // a README video left paused past its link's five minutes fails on the next byte it needs:
  // get a new link and carry on from the same second (at most once every half minute)
  const renewLink = (video: HTMLVideoElement) => {
    const remote = currentItem.remote;
    if (!remote || Date.now() - renewedAt.current < 30_000) return;
    renewedAt.current = Date.now();
    resumeAt.current = video.currentTime;
    signed.delete(remoteOf(listed.current).map((r) => r.asset).join());
    withFreshLinks(listed.current).then(setMedia);
  };

  const goToPrevious = () => {
    setCurrentIndex((prev) => (prev === 0 ? media.length - 1 : prev - 1));
  };

  const goToNext = () => {
    setCurrentIndex((prev) => (prev === media.length - 1 ? 0 : prev + 1));
  };

  const goToIndex = (index: number) => {
    setCurrentIndex(index);
  };

  return (
    <div className="space-y-4">
      {title}
      {/* Media Display Container */}
      <div className="relative group">
        <div className="flex items-center justify-center rounded-xl overflow-hidden bg-gradient-to-br from-black/50 to-black/30 border border-white/10">
          {/* keyed, so each item fades in as it replaces the last (a CSS keyframe; this was the only
              thing still pulling an animation library into the page) */}
            <div key={currentIndex} className="media-fade flex w-full items-center justify-center">
              {!isVideo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={currentItem.src}
                  alt={currentItem.alt}
                  className="max-w-full w-auto h-auto object-contain"
                  style={{ maxHeight: '65vh' }}
                />
              ) : (
                <video
                  src={currentItem.src}
                  className="max-w-full w-auto h-auto object-contain"
                  style={{ maxHeight: '65vh' }}
                  controls
                  muted={isMuted}
                  autoPlay
                  loop
                  playsInline
                  controlsList="nodownload"
                  onError={(e) => renewLink(e.currentTarget)}
                  onLoadedMetadata={(e) => {
                    if (resumeAt.current > 0) e.currentTarget.currentTime = resumeAt.current;
                    resumeAt.current = 0;
                  }}
                />
              )}
            </div>

          {/* Navigation Arrows */}
          {media.length > 1 && (
            <>
              <button
                type="button"
                onClick={goToPrevious}
                className="hover:scale-110 hover:-translate-x-1 active:scale-95 absolute left-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors z-10 opacity-0 group-hover:opacity-100 transition-opacity pointer-coarse:p-3 pointer-coarse:opacity-100"
                title="Previous media"
              >
                <ChevronLeft className="w-5 h-5 text-white" />
              </button>

              <button
                type="button"
                onClick={goToNext}
                className="hover:scale-110 hover:translate-x-1 active:scale-95 absolute right-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors z-10 opacity-0 group-hover:opacity-100 transition-opacity pointer-coarse:p-3 pointer-coarse:opacity-100"
                title="Next media"
              >
                <ChevronRight className="w-5 h-5 text-white" />
              </button>
            </>
          )}

          {/* Volume Toggle for Videos */}
          {isVideo && media.length > 0 && (
            <button
              type="button"
              onClick={() => setIsMuted(!isMuted)}
              className="transition-transform hover:scale-110 active:scale-95 absolute bottom-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors z-10 pointer-coarse:p-3.5"
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 text-white" />
              ) : (
                <Volume2 className="w-4 h-4 text-white" />
              )}
            </button>
          )}

        </div>
      </div>

      {/* Thumbnails Navigation */}
      {media.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-2 scroll-smooth">
          {media.map((item, index) => (
            <button
              type="button"
              key={index}
              onClick={() => goToIndex(index)}
              className={`hover:scale-105 active:scale-95 relative h-16 min-w-16 rounded-lg overflow-hidden border-2 transition-all flex-shrink-0 ${
                index === currentIndex
                  ? 'border-white/40 ring-2 ring-white/20'
                  : 'border-white/10 hover:border-white/20'
              }`}
              title={item.title}
            >
              {item.type === 'image' ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.src}
                  alt={item.alt}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              ) : (
                <>
                  {/* a still first frame for the strip; the GIFs that used to animate here are
                      videos now, and a thumbnail that plays is just wasted decode */}
                  <video
                    src={item.src}
                    className="w-full h-full object-cover"
                    muted
                    playsInline
                    preload="metadata"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                    <div className="w-3 h-3 rounded-full bg-white/60" />
                  </div>
                </>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Media Title & Info: the caption, with the kind and the count beside it rather than on top of
          the media, where they covered the title of every diagram */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-4">
          <h4 className="text-white/80 font-medium text-sm">{currentItem.title}</h4>
          <span className="shrink-0 text-white/50 text-xs font-mono uppercase tracking-wider">
            {currentItem.type} {Math.min(currentIndex, media.length - 1) + 1} / {media.length}
          </span>
        </div>
        <p className="text-white/40 text-xs font-mono">
          {currentItem.remote
            ? `streamed from github.com/${currentItem.remote.repo}`
            : `${currentItem.filename} • ${(currentItem.size / (1024 * 1024)).toFixed(2)} MB`}
        </p>
      </div>
    </div>
  );
}
