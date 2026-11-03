"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import type { ModuleTutorial } from "@/data/tutorialsData";

interface TutorialVideoPlayerProps {
  tutorial: ModuleTutorial;
  onComplete?: () => void;
}

export function TutorialVideoPlayer({ tutorial, onComplete }: TutorialVideoPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState(tutorial.durationSeconds);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [isMuted, setIsMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoMode, setVideoMode] = useState<"real-video" | "interactive">("real-video");
  const [hasAudioTrack, setHasAudioTrack] = useState(true);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [videoLoadError, setVideoLoadError] = useState(false);
  const [hasFinished, setHasFinished] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  // Default paths for high fidelity video and Portuguese audio narration
  const defaultVideoUrl = `/videos/tutorials/${tutorial.id}.webm`;
  const defaultAudioUrl = `/audio/tutorials/${tutorial.id}.mp3`;

  const [customVideoUrl, setCustomVideoUrl] = useState<string>(
    tutorial.externalVideoUrl || defaultVideoUrl,
  );
  const [customAudioUrl, setCustomAudioUrl] = useState<string>(defaultAudioUrl);

  const totalDuration = mediaDuration || tutorial.durationSeconds || 120;

  // Active chapter and scene based on currentTime
  const currentChapter =
    [...tutorial.chapters].reverse().find((c) => currentTime >= c.time) || tutorial.chapters[0];

  const sceneIndex = Math.min(
    Math.floor((currentTime / totalDuration) * tutorial.scenes.length),
    tutorial.scenes.length - 1,
  );
  const currentScene = tutorial.scenes[sceneIndex] || tutorial.scenes[0];

  // Reset state when tutorial changes
  useEffect(() => {
    let cancel = false;
    void Promise.resolve().then(() => {
      if (cancel) return;
      setCurrentTime(0);
      setIsPlaying(false);
      setHasFinished(false);
      setVideoLoadError(false);
      setHasAudioTrack(true);

      const vUrl = tutorial.externalVideoUrl || `/videos/tutorials/${tutorial.id}.webm`;
      const aUrl = `/audio/tutorials/${tutorial.id}.mp3`;
      setCustomVideoUrl(vUrl);
      setCustomAudioUrl(aUrl);
      setVideoMode("real-video");
    });
    return () => {
      cancel = true;
    };
  }, [tutorial.id, tutorial.externalVideoUrl]);

  // Audio track loaded metadata -> update total duration
  const handleAudioLoadedMetadata = () => {
    if (audioRef.current && audioRef.current.duration && !isNaN(audioRef.current.duration)) {
      setMediaDuration((prev) => Math.max(prev, audioRef.current?.duration || 0));
    }
  };

  // Video loaded metadata -> update total duration
  const handleVideoLoadedMetadata = () => {
    if (videoRef.current && videoRef.current.duration && !isNaN(videoRef.current.duration)) {
      setMediaDuration((prev) => Math.max(prev, videoRef.current?.duration || 0));
    }
  };

  // Completion handler
  const handleTutorialComplete = useCallback(() => {
    setIsPlaying(false);
    setHasFinished(true);
    setCurrentTime(totalDuration);
    if (onComplete) onComplete();
  }, [totalDuration, onComplete]);

  // Toggle playback synchronized between video and Portuguese audio
  const togglePlay = useCallback(() => {
    if (hasFinished) {
      // If finished, replay from beginning
      setHasFinished(false);
      setCurrentTime(0);
      if (videoRef.current) videoRef.current.currentTime = 0;
      if (audioRef.current) audioRef.current.currentTime = 0;
    }

    if (videoMode === "real-video") {
      const v = videoRef.current;
      const a = audioRef.current;

      if (!v) {
        setIsPlaying((p) => !p);
        return;
      }

      if (v.paused) {
        v.play()
          .then(() => {
            setIsPlaying(true);
            setHasFinished(false);
            if (a && hasAudioTrack && !isMuted) {
              a.currentTime = v.currentTime;
              a.playbackRate = playbackSpeed;
              a.play().catch(() => {});
            }
          })
          .catch(() => {
            setVideoMode("interactive");
            setIsPlaying(true);
          });
      } else {
        v.pause();
        if (a) a.pause();
        setIsPlaying(false);
      }
    } else {
      setIsPlaying((prev) => {
        const next = !prev;
        if (audioRef.current && hasAudioTrack && !isMuted) {
          if (next) audioRef.current.play().catch(() => {});
          else audioRef.current.pause();
        }
        return next;
      });
    }
  }, [hasFinished, videoMode, hasAudioTrack, isMuted, playbackSpeed]);

  // Handle seeking along the timeline
  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = Number(e.target.value);
    setCurrentTime(newTime);
    setHasFinished(false);
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
    }
    if (audioRef.current && hasAudioTrack) {
      audioRef.current.currentTime = newTime;
    }
  };

  // Jump to specific chapter marker
  const jumpToChapter = (seconds: number) => {
    setCurrentTime(seconds);
    setHasFinished(false);
    if (videoRef.current) {
      videoRef.current.currentTime = seconds;
      videoRef.current.play().catch(() => {});
    }
    if (audioRef.current && hasAudioTrack && !isMuted) {
      audioRef.current.currentTime = seconds;
      audioRef.current.play().catch(() => {});
    }
    setIsPlaying(true);
  };

  // Handle playback speed changes
  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  };

  // Toggle Mute
  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.muted = next;
      }
      return next;
    });
  }, []);

  // Toggle Fullscreen
  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  }, []);

  // Audio time update (used for simulator mode or when audio is master)
  const handleAudioTimeUpdate = () => {
    if (audioRef.current && hasAudioTrack) {
      if (videoMode !== "real-video" || !videoRef.current) {
        const t = audioRef.current.currentTime;
        setCurrentTime(t);
        if (t >= totalDuration - 0.5) {
          handleTutorialComplete();
        }
      }
    }
  };

  // Video time update (master timer in real video mode: ensures the video plays completely to the end)
  const handleVideoTimeUpdate = () => {
    if (videoRef.current) {
      const t = videoRef.current.currentTime;
      setCurrentTime(t);

      // Keep Portuguese audio synced with video timeline
      if (audioRef.current && hasAudioTrack && !isMuted && !audioRef.current.paused) {
        const audioDuration = audioRef.current.duration || Infinity;
        if (t < audioDuration) {
          const drift = Math.abs(audioRef.current.currentTime - t);
          if (drift > 0.4) {
            audioRef.current.currentTime = t;
          }
        }
      }

      // Check if video reached total duration
      if (t >= totalDuration - 0.5) {
        handleTutorialComplete();
      }
    }
  };

  // Interactive mode fallback interval
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isPlaying && videoMode === "interactive") {
      interval = setInterval(() => {
        setCurrentTime((prev) => {
          const next = prev + 1 * playbackSpeed;
          if (next >= totalDuration) {
            handleTutorialComplete();
            return totalDuration;
          }
          return next;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlaying, totalDuration, playbackSpeed, videoMode, handleTutorialComplete]);

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "m" || e.key === "M") {
        toggleMute();
      } else if (e.key === "f" || e.key === "F") {
        toggleFullscreen();
      } else if (e.code === "ArrowLeft") {
        const prev = Math.max(0, currentTime - 5);
        setCurrentTime(prev);
        if (videoRef.current) videoRef.current.currentTime = prev;
        if (audioRef.current) audioRef.current.currentTime = prev;
      } else if (e.code === "ArrowRight") {
        const next = Math.min(totalDuration, currentTime + 5);
        setCurrentTime(next);
        if (videoRef.current) videoRef.current.currentTime = next;
        if (audioRef.current) audioRef.current.currentTime = next;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [togglePlay, toggleMute, toggleFullscreen, totalDuration, currentTime]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const progressPercentage = Math.min(100, (currentTime / totalDuration) * 100);

  return (
    <div
      ref={containerRef}
      className={`border-border/60 bg-surface/90 relative overflow-hidden rounded-2xl border shadow-2xl transition-all ${
        isFullscreen ? "fixed inset-0 z-50 h-screen w-screen rounded-none bg-[#080410]" : "w-full"
      }`}
    >
      {/* Hidden Master Portuguese Audio Track */}
      {hasAudioTrack && (
        <audio
          ref={audioRef}
          src={customAudioUrl}
          preload="auto"
          muted={isMuted}
          onLoadedMetadata={handleAudioLoadedMetadata}
          onTimeUpdate={handleAudioTimeUpdate}
          onEnded={() => {
            if (videoMode !== "real-video" || !videoRef.current) {
              handleTutorialComplete();
            }
          }}
          onError={() => {
            console.warn("Ficheiro de áudio MP3 não disponível, continuando em modo nativo.");
            setHasAudioTrack(false);
          }}
        />
      )}

      {/* Top Header Chrome */}
      <div className="border-border/60 flex items-center justify-between gap-2 border-b bg-[#100D26] px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-red-500/80 shadow-xs" />
            <span className="h-3 w-3 rounded-full bg-amber-500/80 shadow-xs" />
            <span className="h-3 w-3 rounded-full bg-emerald-500/80 shadow-xs" />
          </div>
          <div className="ml-3 hidden items-center gap-1.5 rounded-md border border-white/10 bg-black/40 px-3 py-1 font-mono text-xs text-white/70 sm:flex">
            <Icon name="Globe" size="xs" className="text-module-accent" />
            <span>checkcadete.42luanda.ao{tutorial.route}</span>
          </div>
        </div>

        {/* Portuguese Audio Indicator & Badges */}
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2.5">
          {/* Animated Portuguese Voice Badge */}
          <div className="hidden items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-0.5 text-xs font-bold text-emerald-400 sm:flex">
            <span className="relative flex h-2 w-2">
              {isPlaying && !isMuted && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              )}
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <span className="font-mono text-[11px] tracking-wider">
              {isMuted ? "ÁUDIO SILENCIADO" : "ÁUDIO EM PORTUGUÊS"}
            </span>
            {isPlaying && !isMuted && (
              <div className="flex h-3 items-end gap-0.5">
                <span className="h-2 w-0.5 animate-pulse bg-emerald-400" />
                <span className="h-3 w-0.5 animate-pulse bg-emerald-400 delay-75" />
                <span className="h-1.5 w-0.5 animate-pulse bg-emerald-400 delay-150" />
              </div>
            )}
          </div>

          {/* Mode Switcher */}
          <div className="flex items-center rounded-lg border border-white/10 bg-black/40 p-0.5">
            <button
              onClick={() => {
                setVideoMode("real-video");
                setVideoLoadError(false);
              }}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                videoMode === "real-video"
                  ? "bg-module-accent text-[#1B0B3F]"
                  : "text-white/70 hover:text-white"
              }`}
            >
              <Icon name="Video" size="xs" />
              <span>Vídeo Real</span>
            </button>
            <button
              onClick={() => setVideoMode("interactive")}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                videoMode === "interactive"
                  ? "bg-module-accent text-[#1B0B3F]"
                  : "text-white/70 hover:text-white"
              }`}
            >
              <Icon name="Sparkles" size="xs" />
              <span>Simulador</span>
            </button>
          </div>

          <Badge
            variant="brand"
            size="sm"
            style={{
              borderColor: `${tutorial.color}40`,
              backgroundColor: `${tutorial.color}15`,
              color: tutorial.color,
            }}
          >
            {tutorial.badge}
          </Badge>
        </div>
      </div>

      {/* Main Video Display Area */}
      <div className="relative aspect-video w-full overflow-hidden bg-[#0A071A]">
        {/* Real Video Player */}
        {videoMode === "real-video" && !videoLoadError ? (
          <div className="relative flex h-full w-full items-center justify-center bg-black">
            {customVideoUrl.includes("youtube.com") || customVideoUrl.includes("youtu.be") ? (
              <iframe
                src={customVideoUrl.replace("watch?v=", "embed/")}
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                title={tutorial.title}
              />
            ) : (
              <video
                ref={videoRef}
                src={customVideoUrl}
                playsInline
                preload="metadata"
                muted
                className="h-full w-full object-contain"
                onPlay={() => {
                  setIsPlaying(true);
                  setHasFinished(false);
                  if (audioRef.current && hasAudioTrack && !isMuted) {
                    audioRef.current.play().catch(() => {});
                  }
                }}
                onPause={() => {
                  setIsPlaying(false);
                  if (audioRef.current) audioRef.current.pause();
                }}
                onTimeUpdate={handleVideoTimeUpdate}
                onLoadedMetadata={handleVideoLoadedMetadata}
                onEnded={handleTutorialComplete}
                onError={() => {
                  setVideoLoadError(true);
                  setVideoMode("interactive");
                }}
                onClick={togglePlay}
              >
                O seu navegador não suporta a reprodução deste vídeo.
              </video>
            )}
          </div>
        ) : (
          /* Interactive Layout Simulation */
          <div className="relative flex h-full w-full flex-col justify-between p-3 sm:p-8">
            <div
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "radial-gradient(#14E8C4 1px, transparent 1px), radial-gradient(#A9A4FF 1px, transparent 1px)",
                backgroundSize: "24px 24px",
                backgroundPosition: "0 0, 12px 12px",
              }}
            />

            {/* Simulated UI Top Bar of the Module */}
            <div className="relative z-10 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/50 p-3.5 backdrop-blur-md">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-lg shadow-md"
                  style={{ backgroundColor: `${tutorial.color}25` }}
                >
                  <Icon name={tutorial.icon} size="sm" style={{ color: tutorial.color }} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-xs font-black tracking-widest text-white uppercase">
                      {tutorial.title}
                    </span>
                    <span
                      className="h-1.5 w-1.5 animate-ping rounded-full"
                      style={{ backgroundColor: tutorial.color }}
                    />
                  </div>
                  <p className="text-[11px] text-white/60">{currentScene.title}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="border-module-accent/30 bg-module-accent/10 text-module-accent rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold">
                  SIMULAÇÃO AO VIVO
                </span>
              </div>
            </div>

            {/* Simulated Workspace Screen Center */}
            <div className="relative z-10 my-auto flex flex-col items-center justify-center text-center">
              <div className="animate-fade-in w-full max-w-[36rem] rounded-xl border border-white/15 bg-black/70 p-6 shadow-2xl backdrop-blur-lg">
                <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="text-left">
                    <span className="text-module-accent text-[10px] font-black tracking-widest uppercase">
                      Passo em Execução
                    </span>
                    <h4 className="text-base font-black text-white">{currentScene.subtitle}</h4>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                    <span className="font-mono text-xs text-white/70">Interativo</span>
                  </div>
                </div>

                {currentScene.metrics && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {currentScene.metrics.map((metric, idx) => (
                      <div
                        key={idx}
                        className="hover:border-module-accent/40 rounded-lg border border-white/10 bg-white/5 p-3 text-left transition-all"
                      >
                        <span className="block text-[10px] font-bold text-white/60 uppercase">
                          {metric.label}
                        </span>
                        <span
                          className="mt-0.5 block text-base font-black"
                          style={{ color: metric.color || "#FFFFFF" }}
                        >
                          {metric.value}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="border-module-accent/30 bg-module-accent/10 mt-4 flex items-center justify-between rounded-lg border px-3.5 py-2 text-xs">
                  <div className="text-module-accent flex items-center gap-2">
                    <Icon name="Activity" size="xs" className="animate-spin" />
                    <span className="font-bold">{currentScene.actionText}</span>
                  </div>
                  <span className="font-mono text-[11px] text-white/60">
                    Capítulo: {currentChapter.label}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Completion Celebration Overlay when Finished */}
        {hasFinished && (
          <div className="animate-fade-in absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/85 p-6 text-center backdrop-blur-md">
            <div className="animate-scale-in mb-4 flex h-20 w-20 items-center justify-center rounded-full border-2 border-emerald-400 bg-emerald-500/20 shadow-2xl">
              <Icon name="CheckCircle2" size="xl" className="text-emerald-400" />
            </div>
            <span className="rounded-full bg-emerald-500/20 px-3 py-1 font-mono text-xs font-bold tracking-widest text-emerald-400 uppercase">
              Tutorial Concluído
            </span>
            <h3 className="mt-2 text-2xl font-black text-white">{tutorial.title}</h3>
            <p className="mt-1 max-w-[28rem] text-xs text-white/70">
              Assistiu à apresentação completa com demonstração de tela e locução explicativa em
              Português.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Button
                variant="brand"
                size="sm"
                iconLeft="RotateCcw"
                onClick={() => jumpToChapter(0)}
              >
                Assistir Novamente
              </Button>
              <Link href={tutorial.route}>
                <Button variant="outline" size="sm" iconRight="ArrowRight">
                  Aceder ao Módulo
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* Big Center Play Button Overlay when Paused (and not finished) */}
        {!isPlaying && !hasFinished && (
          <div
            onClick={togglePlay}
            className="absolute inset-0 z-20 flex cursor-pointer flex-col items-center justify-center bg-black/55 backdrop-blur-xs transition-opacity hover:bg-black/45"
          >
            <div
              className="flex h-20 w-20 items-center justify-center rounded-full shadow-2xl transition-transform hover:scale-110"
              style={{
                backgroundColor: tutorial.color,
                boxShadow: `0 0 45px ${tutorial.color}80`,
              }}
            >
              <Icon name="Play" size="xl" className="ml-1 text-[#1B0B3F]" />
            </div>
            <p className="mt-4 text-sm font-black tracking-wider text-white uppercase">
              Iniciar Vídeo com Narração em Português
            </p>
            <div className="mt-1 flex items-center gap-2 text-xs text-white/80">
              <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] text-emerald-400">
                ÁUDIO PT
              </span>
              <span>
                {videoMode === "real-video" ? "Gravação do Layout Real" : "Simulação"} •{" "}
                {tutorial.duration} min
              </span>
            </div>
          </div>
        )}

        {/* Subtitles / Closed Captions bar at bottom */}
        {showCaptions && !hasFinished && (
          <div className="pointer-events-none absolute right-4 bottom-4 left-4 z-20 mx-auto max-w-[42rem] rounded-xl border border-white/20 bg-black/90 px-4 py-2.5 text-center text-xs text-white shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-center gap-2.5">
              <div className="flex shrink-0 items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${isPlaying && !isMuted ? "animate-ping bg-emerald-400" : "bg-module-accent"}`}
                />
                <span className="text-module-accent font-mono text-[11px] font-bold">
                  [{currentChapter.label}]
                </span>
              </div>
              <p className="line-clamp-2 font-medium tracking-wide text-white/95">
                {currentScene.narration}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Scrubbing Bar (Timeline) */}
      <div className="group relative bg-[#0C0820] px-4 pt-2">
        <input
          type="range"
          min="0"
          max={totalDuration}
          step="0.25"
          value={currentTime}
          onChange={handleSeek}
          className="accent-module-accent h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/20 transition-all hover:h-2"
          style={{
            background: `linear-gradient(to right, ${tutorial.color} 0%, ${tutorial.color} ${progressPercentage}%, rgba(255,255,255,0.2) ${progressPercentage}%, rgba(255,255,255,0.2) 100%)`,
          }}
        />
        {/* Chapter marker dots along timeline */}
        <div className="pointer-events-none absolute top-2 right-4 left-4 flex justify-between">
          {tutorial.chapters.map((ch, i) => {
            const pos = (ch.time / totalDuration) * 100;
            return (
              <span
                key={i}
                title={ch.label}
                className="absolute h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-white/70"
                style={{ left: `${pos}%` }}
              />
            );
          })}
        </div>
      </div>

      {/* Video Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#0C0820] px-4 py-3 text-white">
        {/* Left: Play / Pause, Restart, Time, Chapter label */}
        <div className="flex items-center gap-3">
          <button
            onClick={togglePlay}
            className="hover:bg-module-accent flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:text-[#1B0B3F]"
            title={isPlaying ? "Pausar (Espaço)" : "Reproduzir com Áudio (Espaço)"}
          >
            <Icon name={isPlaying ? "Pause" : "Play"} size="sm" />
          </button>

          <button
            onClick={() => jumpToChapter(0)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white/5 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
            title="Reiniciar vídeo do início"
          >
            <Icon name="RotateCcw" size="xs" />
          </button>

          <span className="font-mono text-xs font-bold text-white/90">
            {formatTime(currentTime)} / {formatTime(totalDuration)}
          </span>

          <span className="hidden text-xs text-white/40 md:inline">|</span>

          <span className="hidden text-xs font-bold text-white/80 lg:inline">
            Capítulo: <span style={{ color: tutorial.color }}>{currentChapter.label}</span>
          </span>
        </div>

        {/* Right: Audio Mute, Speed, Captions, Fullscreen */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Mute / Audio toggle */}
          <button
            onClick={toggleMute}
            className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 font-mono text-[11px] font-bold transition-colors ${
              !isMuted
                ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-400"
                : "border-white/10 bg-white/5 text-white/40"
            }`}
            title={isMuted ? "Ativar Áudio em Português (Tecla M)" : "Silenciar Áudio (Tecla M)"}
          >
            <Icon name={isMuted ? "VolumeX" : "Volume2"} size="xs" />
            <span className="hidden sm:inline">{isMuted ? "Sem Som" : "Áudio PT"}</span>
          </button>

          {/* Subtitles CC toggle */}
          <button
            onClick={() => setShowCaptions((prev) => !prev)}
            className={`flex h-8 items-center gap-1 rounded-lg border px-2 font-mono text-[11px] font-bold transition-colors ${
              showCaptions
                ? "border-module-accent/50 bg-module-accent/15 text-module-accent"
                : "border-white/10 bg-white/5 text-white/50"
            }`}
            title="Ativar/Desativar Legendas"
          >
            CC
          </button>

          {/* Speed selector */}
          <div className="flex items-center rounded-lg border border-white/10 bg-white/5 p-0.5">
            {[0.75, 1, 1.25, 1.5, 2].map((speed) => (
              <button
                key={speed}
                onClick={() => handleSpeedChange(speed)}
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold transition-colors ${
                  playbackSpeed === speed
                    ? "bg-module-accent text-[#1B0B3F]"
                    : "text-white/70 hover:text-white"
                }`}
              >
                {speed}x
              </button>
            ))}
          </div>

          {/* Source toggle / Custom URL */}
          <button
            onClick={() => setShowUrlInput((prev) => !prev)}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2 text-[11px] font-bold text-white/80 hover:bg-white/15"
            title="Configurar URL do vídeo ou áudio"
          >
            <Icon name="Link2" size="xs" />
          </button>

          {/* Fullscreen */}
          <button
            onClick={toggleFullscreen}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/70 hover:text-white"
            title={isFullscreen ? "Sair de ecrã inteiro (Tecla F)" : "Ecrã inteiro (Tecla F)"}
          >
            <Icon name="Maximize2" size="xs" />
          </button>
        </div>
      </div>

      {/* URL Input Bar for custom video/audio embedding */}
      {showUrlInput && (
        <div className="flex flex-col gap-2 border-t border-white/10 bg-[#070414] p-3 sm:flex-row sm:items-center">
          <span className="text-[11px] font-bold text-white/70">Ficheiros de Mídia:</span>
          <input
            type="text"
            value={customVideoUrl}
            onChange={(e) => setCustomVideoUrl(e.target.value)}
            placeholder="URL do Vídeo: /videos/tutorials/gestao-eventos.webm"
            className="focus:border-module-accent flex-1 rounded-md border border-white/20 bg-black/50 px-3 py-1.5 text-xs text-white placeholder-white/40 focus:outline-none"
          />
          <input
            type="text"
            value={customAudioUrl}
            onChange={(e) => setCustomAudioUrl(e.target.value)}
            placeholder="URL do Áudio: /audio/tutorials/gestao-eventos.mp3"
            className="focus:border-module-accent flex-1 rounded-md border border-white/20 bg-black/50 px-3 py-1.5 text-xs text-white placeholder-white/40 focus:outline-none"
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="brand"
              onClick={() => {
                setVideoMode("real-video");
                setShowUrlInput(false);
              }}
            >
              Aplicar
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setCustomVideoUrl(defaultVideoUrl);
                setCustomAudioUrl(defaultAudioUrl);
                setVideoMode("real-video");
                setShowUrlInput(false);
              }}
            >
              Restaurar Originais
            </Button>
          </div>
        </div>
      )}

      {/* Chapter Track Pills under the Video */}
      <div className="border-border/60 border-t bg-[#080517] p-4">
        <div className="mb-2.5 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-[10px] font-black tracking-widest text-white/60 uppercase">
            Capítulos com Explicação Detalhada (Clique para saltar com o áudio)
          </span>
          <span className="text-[10px] text-white/40">
            Atalhos: Espaço (Play/Pause) • M (Mute Áudio) • F (Ecrã Inteiro) • Setas (±5s)
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {tutorial.chapters.map((ch, idx) => {
            const isCurrent = currentChapter.time === ch.time;
            return (
              <button
                key={idx}
                onClick={() => jumpToChapter(ch.time)}
                className={`group flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition-all ${
                  isCurrent
                    ? "border-module-accent bg-module-accent/15 ring-module-accent/40 ring-1"
                    : "border-white/10 bg-white/5 hover:border-white/30 hover:bg-white/10"
                }`}
              >
                <span
                  className={`mt-0.5 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    isCurrent ? "bg-module-accent text-[#1B0B3F]" : "bg-white/10 text-white/70"
                  }`}
                >
                  {formatTime(ch.time)}
                </span>
                <div className="min-w-0">
                  <p
                    className={`truncate text-xs font-bold ${
                      isCurrent ? "text-white" : "text-white/80 group-hover:text-white"
                    }`}
                  >
                    {ch.label}
                  </p>
                  <p className="line-clamp-1 text-[10px] text-white/50">{ch.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
