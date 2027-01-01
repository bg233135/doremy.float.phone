
"use client";

import { useEffect, useState } from "react";
import {
  Headphones, ChevronDown, ChevronUp,
  Play, Pause, SkipBack, SkipForward,
  Shuffle, Repeat, Repeat1, Heart, Music2,
  ListMusic
} from "lucide-react";

import {
  getListenTogether,
  inviteListenTogether,
  respondListenTogether,
  endListenTogether,
  cancelListenTogether,
  getListenTogetherElapsed,
  LISTEN_TOGETHER_EVENT,
} from "@/lib/listen-together";

import { useMusicPlayerOptional } from "@/lib/music-context";
import { loadAllTracks, toggleLike } from "@/lib/music-storage";

function formatTime(value: number) {
  const s = Math.max(0, Math.floor(value || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function ListenTogetherPanel({
  characterId,
  characterName,
  characterAvatar = "",
  userAvatar = "",
  onRequestReply,
}: {
  characterId: string;
  characterName: string;
  characterAvatar?: string;
  userAvatar?: string;
  onRequestReply: () => void;
}) {
  const [session, setSession] = useState(getListenTogether);
  const [elapsed, setElapsed] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [liked, setLiked] = useState(false);
  const [canLike, setCanLike] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);

  const player = useMusicPlayerOptional();
  const track = player?.currentTrack;
  const trackId = track?.id;

  useEffect(() => {
    const refresh = () => {
      const current = getListenTogether();
      setSession(current);
      setElapsed(getListenTogetherElapsed(current));
    };

    refresh();
    window.addEventListener(LISTEN_TOGETHER_EVENT, refresh);
    const timer = window.setInterval(refresh, 1000);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener(LISTEN_TOGETHER_EVENT, refresh);
    };
  }, []);
useEffect(() => {
  const handler = () => {
    setExpanded(true);
  };

  window.addEventListener(
    "open-listen-together-panel",
    handler
  );

  return () => {
    window.removeEventListener(
      "open-listen-together-panel",
      handler
    );
  };
}, []);
  useEffect(() => {
    let cancelled = false;

    const refresh = async () => {
      const tracks = await loadAllTracks();
      const saved = tracks.find(t => t.id === trackId);
      if (!cancelled) {
        setLiked(!!saved?.liked);
        setCanLike(!!saved);
      }
    };

    setLiked(false);
    setCanLike(false);
    void refresh().catch(console.warn);

    const handler = () => {
      void refresh().catch(console.warn);
    };

    window.addEventListener("music-library-updated", handler);

    return () => {
      cancelled = true;
      window.removeEventListener("music-library-updated", handler);
    };
  }, [trackId]);

  const own = session?.characterId === characterId
    ? session : null;

  const busy =
    session?.status === "active" ||
    session?.status === "pending";

  const active = own?.status === "active";
  const pending = own?.status === "pending";

  const time = [
    Math.floor(elapsed / 3600),
    Math.floor((elapsed % 3600) / 60),
    Math.floor(elapsed % 60),
  ].map(n => String(n).padStart(2, "0")).join(":");

  const mode = player?.playMode || "sequence";
  const ModeIcon = mode === "shuffle"
    ? Shuffle : mode === "repeat-one" ? Repeat1 : Repeat;

  const modeName = mode === "shuffle"
    ? "随机播放" : mode === "repeat-one"
    ? "单曲循环" : "顺序播放";

  const changeMode = () => {
    if (!player) return;
    player.setPlayMode(
      mode === "sequence" ? "shuffle"
      : mode === "shuffle" ? "repeat-one"
      : "sequence"
    );
  };

  const handleLike = async () => {
    if (!trackId || likeBusy || !canLike) return;
    setLikeBusy(true);
    try {
      await toggleLike(trackId);
    } catch (error) {
      console.warn("[ListenTogether] Like failed", error);
    } finally {
      setLikeBusy(false);
    }
  };

  return (
    <div className="chat-room-main-pane lt-wrapper">
      <section className="lt-panel" data-active={!!active}>
        <div className="lt-header">

          {active || pending ? (
            <div className="lt-avatars">
              <div className="lt-avatar">
                {userAvatar ? (
                  <img src={userAvatar} alt="我" />
                ) : <span>我</span>}
              </div>
              <div className="lt-avatar">
                {characterAvatar ? (
                  <img src={characterAvatar} alt={characterName} />
                ) : <span>{characterName.slice(0, 1)}</span>}
              </div>
            </div>
          ) : (
            <Headphones size={19} />
          )}

          <div className="lt-heading">
            <div className="lt-title">
              {active
                ? `正在与${characterName}一起听`
                : pending
                  ? own?.invitedBy === "character"
                    ? `${characterName}邀请你一起听`
                    : `等待${characterName}接受`
                  : "一起听歌"}
            </div>

            {active && (
              <div className="lt-subtitle">
                {track?.title || "等待播放歌曲"} · {time}
              </div>
            )}
          </div>

          {active ? (
            <button
              type="button"
              className="lt-icon"
              aria-label={expanded ? "收起播放器" : "展开播放器"}
              aria-expanded={expanded}
              onClick={() => setExpanded(v => !v)}
            >
              {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
          ) : pending && own ? (
            own.invitedBy === "character" ? (
              <>
                <button className="lt-pill" type="button"
                  onClick={() => respondListenTogether(own.id, "user", false)}>
                  拒绝
                </button>
                <button className="lt-pill lt-primary" type="button"
                  onClick={() => respondListenTogether(own.id, "user", true)}>
                  接受
                </button>
              </>
            ) : (
              <button className="lt-pill" type="button"
                onClick={() => cancelListenTogether(own.id, "user")}>
                取消
              </button>
            )
          ) : (
            <button
              type="button"
              className="lt-pill lt-primary"
              disabled={busy}
              onClick={() => {
                const created = inviteListenTogether(
                  characterId,
                  "user",
                  track?.title,
                  track?.artist
                );
                if (created) {
                  setExpanded(false);
                  onRequestReply();
                }
              }}
            >
              {busy ? "共听进行中" : "邀请"}
            </button>
          )}
        </div>

        {active && expanded && own && (
          <div className="lt-content">
            <div className="lt-song">
              <button
                type="button"
                className="lt-cover"
                aria-label="打开音乐播放器"
                onClick={() => player?.openFullPlayer()}
              >
                {track?.coverUrl ? (
                  <img src={track.coverUrl} alt="" />
                ) : <Music2 size={25} />}
              </button>

              <div className="lt-song-info">
                <strong>{track?.title || "还没有播放歌曲"}</strong>
                <span>{track?.artist || "打开音乐选择歌曲"}</span>
                <div className="lt-playing">
                  <div className="lt-wave" data-playing={!!player?.isPlaying}>
                    {[0, 1, 2, 3, 4].map(i => (
                      <i key={i} style={{ animationDelay: `${i * 0.13}s` }} />
                    ))}
                  </div>
                  {player?.isPlaying ? "正在播放" : "未播放"}
                </div>
              </div>

              <button
                type="button"
                className="lt-icon"
                aria-label={liked ? "取消收藏" : "收藏歌曲"}
                disabled={!canLike || likeBusy}
                title={!canLike ? "请先将歌曲加入音乐库" : undefined}
                onClick={() => void handleLike()}
              >
                <Heart
                  size={22}
                  fill={liked ? "#ef5265" : "none"}
                  color={liked ? "#ef5265" : "currentColor"}
                />
              </button>
            </div>

            <input
              className="lt-progress"
              aria-label="播放进度"
              type="range"
              min={0}
              max={player?.duration || 1}
              step={0.1}
              disabled={!track || !player?.duration}
              value={Math.min(
                player?.currentTime || 0,
                player?.duration || 1
              )}
              onChange={e => player?.seek(Number(e.target.value))}
            />

            <div className="lt-times">
              <span>{formatTime(player?.currentTime || 0)}</span>
              <span>{formatTime(player?.duration || 0)}</span>
            </div>

            <div className="lt-controls">
              <button type="button" className="lt-mode"
                disabled={!player} onClick={changeMode}>
                <ModeIcon size={19} />
                <span>{modeName}</span>
              </button>

              <button type="button" className="lt-icon"
                aria-label="上一首" disabled={!track}
                onClick={() => player?.prev()}>
                <SkipBack size={22} />
              </button>

              <button
                type="button"
                className="lt-play"
                aria-label={player?.isPlaying ? "暂停" : "播放"}
                onClick={() => {
                  if (track) player?.togglePlay();
                  else player?.openFullPlayer();
                }}
              >
                {player?.isPlaying
                  ? <Pause size={23} fill="currentColor" />
                  : <Play size={23} fill="currentColor" />}
              </button>

              <button type="button" className="lt-icon"
                aria-label="下一首" disabled={!track}
                onClick={() => player?.next()}>
                <SkipForward size={22} />
              </button>

              <button type="button" className="lt-mode"
                onClick={() => player?.openFullPlayer()}>
                <ListMusic size={19} />
                <span>播放器</span>
              </button>
            </div>

            <button
              type="button"
              className="lt-end"
              onClick={() => {
                endListenTogether(own.id);
                setExpanded(false);
              }}
            >
              结束一起听
            </button>
          </div>
        )}
      </section>

      <style>{`
        .lt-wrapper {
  position: absolute !important;
  top: 120px;
  left: 12px;
  right: 12px;
  z-index: 9999;
  width: auto !important;
  box-sizing: border-box;
  padding: 0;
  color: inherit;
  background: var(--c-bg, #ffffff);
  border-radius: 18px;
}
        .lt-panel {
          border-radius: 18px;
          background: rgba(128,128,128,.08);
          border: 1px solid rgba(128,128,128,.12);
          overflow: hidden;
          font-size: 12px;
        }
        .lt-header {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 12px;
        }
        .lt-heading {
          flex: 1;
          min-width: 0;
        }
        .lt-title {
          font-size: 13px;
          font-weight: 600;
        }
        .lt-subtitle {
          margin-top: 3px;
          opacity: .58;
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
          font-size: 11px;
          font-variant-numeric: tabular-nums;
        }
        .lt-avatars {
          display: flex;
          align-items: center;
          flex-shrink: 0;
        }
        .lt-avatar {
          width: 30px;
          height: 30px;
          border-radius: 50%;
          border: 2px solid rgba(180,180,180,.35);
          background: rgba(128,128,128,.15);
          overflow: hidden;
          display: grid;
          place-items: center;
        }
        .lt-avatar + .lt-avatar {
          margin-left: -8px;
        }
        .lt-avatar img,
        .lt-cover img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .lt-panel button {
          font: inherit;
          color: inherit;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .lt-panel button:disabled {
          opacity: .35;
          cursor: default;
        }
        .lt-pill {
          border: 0;
          border-radius: 20px;
          padding: 6px 13px;
          background: rgba(128,128,128,.12);
          white-space: nowrap;
        }
        .lt-primary {
          background: #333;
          color: #fff !important;
        }
        .lt-icon {
          display: grid;
          place-items: center;
          width: 34px;
          height: 34px;
          border: 0;
          background: transparent;
          flex-shrink: 0;
        }
        .lt-content {
          padding: 12px 14px 8px;
          border-top: 1px solid rgba(128,128,128,.12);
          animation: lt-enter .2s ease-out;
        }
        .lt-song {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .lt-cover {
          width: 60px;
          height: 60px;
          flex-shrink: 0;
          display: grid;
          place-items: center;
          overflow: hidden;
          border-radius: 12px;
          border: 0;
          padding: 0;
          background: rgba(128,128,128,.15);
        }
        .lt-song-info {
          display: flex;
          flex: 1;
          min-width: 0;
          flex-direction: column;
          gap: 4px;
        }
        .lt-song-info strong,
        .lt-song-info > span {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .lt-song-info strong {
          font-size: 14px;
        }
        .lt-song-info > span {
          opacity: .6;
        }
        .lt-playing {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 10px;
          opacity: .65;
        }
        .lt-wave {
          display: flex;
          align-items: center;
          gap: 2px;
          height: 14px;
        }
        .lt-wave i {
          width: 2px;
          height: 12px;
          border-radius: 4px;
          background: currentColor;
          animation: lt-wave .8s ease-in-out infinite alternate;
        }
        .lt-wave[data-playing="false"] i {
          animation-play-state: paused;
          transform: scaleY(.3);
        }
        .lt-progress {
          display: block;
          width: 100%;
          margin: 14px 0 2px;
          height: 4px;
          accent-color: #858585;
          cursor: pointer;
        }
        .lt-times {
          display: flex;
          justify-content: space-between;
          font-size: 10px;
          opacity: .5;
          font-variant-numeric: tabular-nums;
        }
        .lt-controls {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 4px;
          padding: 10px 0;
        }
        .lt-mode {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
          min-width: 44px;
          border: 0;
          background: transparent;
          opacity: .7;
        }
        .lt-mode span {
          font-size: 9px;
          white-space: nowrap;
        }
        .lt-play {
          display: grid;
          place-items: center;
          width: 44px;
          height: 44px;
          border: 0;
          border-radius: 50%;
          background: #333;
          color: white !important;
        }
        .lt-end {
          display: block;
          width: 100%;
          padding: 9px 0 3px;
          border: 0;
          border-top: 1px solid rgba(128,128,128,.12);
          background: transparent;
          opacity: .6;
          font-size: 11px !important;
        }
        @keyframes lt-wave {
          from { transform: scaleY(.3); }
          to { transform: scaleY(1); }
        }
        @keyframes lt-enter {
          from { opacity: 0; transform: translateY(-4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .lt-wave i, .lt-content {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
}
