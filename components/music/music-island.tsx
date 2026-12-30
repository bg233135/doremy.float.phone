"use client";

import { useState } from "react";
import { useMusicPlayerOptional } from "@/lib/music-context";

function formatTime(value: number) {
  const s = Math.max(0, Math.floor(value || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function MusicIsland() {
  const player = useMusicPlayerOptional();
  const [expanded, setExpanded] = useState(false);

  const track = player?.currentTrack;

  if (!player || !track) {
    return <div className="status-island" />;
  }

  const duration = player.duration || 0;
  const progress = duration > 0
    ? Math.min(100, player.currentTime / duration * 100)
    : 0;

  return (
    <div
      className="status-island live-music-island"
      data-expanded={expanded ? "true" : "false"}
      data-swipe-back-ignore
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="island-main"
        onClick={() => setExpanded(!expanded)}
        aria-label="展开或收起音乐"
      >
        {track.coverUrl ? (
          <img
            src={track.coverUrl}
            className="island-cover"
            alt=""
          />
        ) : (
          <span className="island-note">♫</span>
        )}

        <span className="island-wave">
          {[0, 1, 2, 3, 4].map((i) => (
            <i
              key={i}
              style={{
                animationDelay: `${i * 0.13}s`,
                animationPlayState: player.isPlaying
                  ? "running"
                  : "paused",
              }}
            />
          ))}
        </span>
      </button>

      {expanded && (
        <div className="island-panel">
          <div
            className="island-track"
            onClick={() => {
              setExpanded(false);
              player.openFullPlayer();
            }}
          >
            {track.coverUrl && (
              <img src={track.coverUrl} alt="" />
            )}
            <div className="island-info">
              <strong>{track.title}</strong>
              <small>{track.artist}</small>
            </div>
          </div>

          <input
            className="island-progress"
            type="range"
            min={0}
            max={100}
            step={0.1}
            value={progress}
            aria-label="播放进度"
            onChange={(e) =>
              player.seek(Number(e.target.value) / 100 * duration)
            }
          />

          <div className="island-time">
            <span>{formatTime(player.currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>

          <div className="island-controls">
            <button onClick={player.prev} aria-label="上一首">
              <svg viewBox="0 0 24 24">
                <path d="M5 5h3v14H5zM9 12l10-7v14z" />
              </svg>
            </button>

            <button
              onClick={player.togglePlay}
              aria-label={player.isPlaying ? "暂停" : "播放"}
            >
              <svg viewBox="0 0 24 24">
                {player.isPlaying ? (
                  <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
                ) : (
                  <path d="M7 4l14 8-14 8z" />
                )}
              </svg>
            </button>

            <button onClick={player.next} aria-label="下一首">
              <svg viewBox="0 0 24 24">
                <path d="M5 5l10 7-10 7zM16 5h3v14h-3z" />
              </svg>
            </button>
          </div>
        </div>
      )}

      <style>{`
        .status-island.live-music-island {
          pointer-events: auto !important;
          overflow: visible !important;
          z-index: 100;
          background: #080808;
          color: white;
        }

        .island-main {
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 4px 9px;
          border: 0;
          background: transparent;
          color: white;
          cursor: pointer;
          border-radius: inherit;
        }

        .island-cover {
          width: 24px;
          height: 24px;
          object-fit: cover;
          border-radius: 6px;
        }

        .island-note {
          font-size: 20px;
        }

        .island-wave {
          display: flex;
          align-items: center;
          gap: 3px;
          height: 22px;
        }

        .island-wave i {
          display: block;
          width: 3px;
          height: 15px;
          border-radius: 4px;
          background: #b8d8ff;
          animation: islandWave 0.8s ease-in-out infinite alternate;
        }

        @keyframes islandWave {
          from { transform: scaleY(0.25); }
          to { transform: scaleY(1.2); }
        }

        .island-panel {
          position: absolute;
          top: calc(100% - 3px);
          left: 50%;
          transform: translateX(-50%);
          width: 280px;
          max-width: 82vw;
          box-sizing: border-box;
          padding: 18px;
          background: #080808;
          border-radius: 28px;
          color: #fff;
          box-shadow: 0 12px 32px #0004;
          animation: islandOpen 0.22s ease-out;
        }

        @keyframes islandOpen {
          from {
            opacity: 0;
            transform: translateX(-50%) scale(0.9);
          }
          to {
            opacity: 1;
            transform: translateX(-50%) scale(1);
          }
        }

        .island-track {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 14px;
          cursor: pointer;
        }

        .island-track img {
          width: 52px;
          height: 52px;
          object-fit: cover;
          border-radius: 10px;
        }

        .island-info {
          flex: 1;
          min-width: 0;
          text-align: left;
        }

        .island-info strong,
        .island-info small {
          display: block;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .island-info strong {
          font-size: 15px;
          color: #fff;
        }

        .island-info small {
          font-size: 12px;
          color: #aaa;
          margin-top: 4px;
        }

        .island-progress {
          width: 100%;
          height: 4px;
          accent-color: #fff;
        }

        .island-time {
          display: flex;
          justify-content: space-between;
          font-size: 10px;
          color: #999;
          margin-top: 5px;
        }

        .island-controls {
          display: flex;
          align-items: center;
          justify-content: space-evenly;
          margin-top: 12px;
        }

        .island-controls button {
          border: 0;
          background: transparent;
          color: #fff;
          padding: 6px;
          cursor: pointer;
        }

        .island-controls svg {
          width: 25px;
          height: 25px;
          fill: currentColor;
        }

        .island-controls button:nth-child(2) svg {
          width: 34px;
          height: 34px;
        }
      `}</style>
    </div>
  );
}
