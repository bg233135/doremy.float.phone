
"use client";

import { useEffect, useState } from "react";
import {
  Music2, Heart, Play, Pause,
  SkipBack, SkipForward, Repeat,
  Repeat1, Shuffle, ListMusic,
  ChevronUp, Headphones, MessageCircle
} from "lucide-react";
import IslandListenTogether from "./island-listen-together";
import {
  getListenTogether,
  LISTEN_TOGETHER_EVENT,
} from "@/lib/listen-together";
import { useMusicPlayerOptional } from "@/lib/music-context";
import { loadAllTracks, toggleLike } from "@/lib/music-storage";
import {
  getUserPlaylists,
  addTracksToPlaylist,
  removeTracksFromPlaylist,
  recordTrackPlaylist,
  removeTrackPlaylistRecord,
  getTrackPlaylistId,
  type NeteasePlaylist,
} from "@/lib/music-service";
function formatTime(value: number) {
  const s = Math.max(0, Math.floor(value || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function MusicIsland({
  onOpenMusicApp,
}: {
  onOpenMusicApp?: () => void;
}) {
  const player = useMusicPlayerOptional();
  const [expanded, setExpanded] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
    const [showListenTogether, setShowListenTogether] = useState(false);

  useEffect(() => {
    const refresh = () => {
      const session = getListenTogether();

      if (
        session?.status === "pending" &&
        session.invitedBy === "character"
      ) {
        setExpanded(true);
        setShowListenTogether(true);
        setShowQueue(false);
      }

      if (session?.status === "active") {
        setShowListenTogether(true);
      }
    };

    refresh();

    window.addEventListener(
      LISTEN_TOGETHER_EVENT,
      refresh
    );

    return () => {
      window.removeEventListener(
        LISTEN_TOGETHER_EVENT,
        refresh
      );
    };
  }, []);
  const [liked, setLiked] = useState(false);
  const [canLike, setCanLike] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);

  const track = player?.currentTrack;
  const trackId = track?.id;
  const duration = player?.duration || 0;
  const currentTime = player?.currentTime || 0;
  const mode = player?.playMode || "sequence";
const neteaseId = trackId?.startsWith("netease_")
  ? Number(trackId.slice(8))
  : 0;

const [showPlaylists, setShowPlaylists] = useState(false);
const [playlists, setPlaylists] = useState<NeteasePlaylist[]>([]);
const [likeMessage, setLikeMessage] = useState("");

useEffect(() => {
  setShowPlaylists(false);
  setLikeMessage("");
}, [trackId]);

useEffect(() => {
  if (neteaseId && expanded) {
    setLiked(!!getTrackPlaylistId(neteaseId));
  }
}, [neteaseId, expanded]);
  useEffect(() => {
    let cancelled = false;

    const refresh = async () => {
      const tracks = await loadAllTracks();
      const saved = tracks.find(t => t.id === trackId);

      if (!cancelled) {
  setLiked(
    trackId?.startsWith("netease_")
      ? !!getTrackPlaylistId(Number(trackId.slice(8)))
      : !!saved?.liked
  );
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

  const ModeIcon = mode === "shuffle"
    ? Shuffle
    : mode === "repeat-one" ? Repeat1 : Repeat;

  const modeName = mode === "shuffle"
    ? "随机"
    : mode === "repeat-one" ? "单曲" : "顺序";

  const changeMode = () => {
    player?.setPlayMode(
      mode === "sequence" ? "shuffle"
      : mode === "shuffle" ? "repeat-one"
      : "sequence"
    );
  };

  const handleLike = async () => {
  if (!trackId || likeBusy) return;

  setLikeBusy(true);
  setLikeMessage("");

  try {
    if (neteaseId) {
      const pid = getTrackPlaylistId(neteaseId);

      if (pid) {
        const result = await removeTracksFromPlaylist(
          pid, [neteaseId]
        );

        if (result.ok) {
          removeTrackPlaylistRecord(neteaseId);
          setLiked(false);
        }

        setLikeMessage(result.message);
      } else {
        const list = await getUserPlaylists();
        setPlaylists(list);
        setShowPlaylists(list.length > 0);

        if (!list.length) {
          setLikeMessage("未获取到歌单，请检查网易云登录");
        }
      }
    } else if (canLike) {
      const result = await toggleLike(trackId);
      setLiked(result);
    }
  } catch {
    setLikeMessage("收藏操作失败");
  } finally {
    setLikeBusy(false);
  }
};

  const openLibrary = () => {
  setExpanded(false);
  setShowQueue(false);

  if (onOpenMusicApp) {
    onOpenMusicApp();
  } else if (track) {
    player?.openFullPlayer();
  }
};

const openMusic = () => {
  if (!track) {
    openLibrary();
    return;
  }

  setExpanded(false);
  setShowQueue(false);
  player?.openFullPlayer();
};
  return (
    <div
      className="status-island live-music-island"
      data-expanded={expanded ? "true" : "false"}
      data-swipe-back-ignore
      onClick={e => e.stopPropagation()}
    >
      <button
        type="button"
        className="island-main"
        aria-label={expanded ? "收起灵动岛" : "展开灵动岛"}
        aria-expanded={expanded}
        onClick={() => {
          setExpanded(v => !v);
          setShowQueue(false);
        }}
      >
        {track ? (
  <>
    {track.coverUrl ? (
      <img src={track.coverUrl} className="island-cover" alt="" />
    ) : (
      <Music2 size={20} />
    )}
    <span className="island-wave">
      {[0, 1, 2, 3, 4].map((i) => (
        <i
          key={i}
          style={{
            animationDelay: `${i * 0.13}s`,
            animationPlayState: player?.isPlaying
              ? "running" : "paused",
          }}
        />
      ))}
    </span>
  </>
) : (
  <span className="island-idle" />
)}
      </button>

      {expanded && (
        <div className="island-panel">
                    {showListenTogether && (
            <IslandListenTogether
              onClose={() => setShowListenTogether(false)}
              onOpenMusic={openLibrary}
            />
          )}
          <div className="island-track">
            <button
              type="button"
              className="island-album"
              onClick={openMusic}
              aria-label="打开音乐播放器"
              disabled={!player}
            >
              {track?.coverUrl ? (
                <img src={track.coverUrl} alt="" />
              ) : <Music2 size={25} />}
            </button>

            <button
              type="button"
              className="island-info"
              onClick={openMusic}
              disabled={!player}
            >
              <strong>
                {track?.title || "暂无播放歌曲"}
              </strong>
              <small>
                {track?.artist ||
                  (player ? "打开音乐，开始播放" : "播放器暂未初始化")}
              </small>
            </button>

            {track && (
  <button
  type="button"
  className="island-heart"
  aria-label={liked ? "取消收藏" : "收藏歌曲"}
  disabled={(!canLike && !neteaseId) || likeBusy}
  title="收藏歌曲"
  onClick={() => void handleLike()}
>
  <Heart
    size={23}
    fill={liked ? "#ff5268" : "none"}
    color={liked ? "#ff5268" : "currentColor"}
  />
</button>
            )}
          </div>
{showPlaylists && (
  <div className="island-queue">
    <div className="island-queue-title">
      收藏到歌单
      <button
        type="button"
        onClick={() => setShowPlaylists(false)}
        style={{ float: "right", color: "#aaa" }}
      >
        关闭
      </button>
    </div>

    {playlists.map(p => (
      <button
        key={p.id}
        type="button"
        className="island-queue-item"
        disabled={likeBusy}
        onClick={async () => {
          if (!neteaseId) return;
          setLikeBusy(true);
          try {
            const result = await addTracksToPlaylist(
              p.id, [neteaseId]
            );
            if (result.ok) {
              recordTrackPlaylist(neteaseId, p.id);
              setLiked(true);
              setShowPlaylists(false);
            }
            setLikeMessage(result.message);
          } catch {
            setLikeMessage("收藏失败");
          } finally {
            setLikeBusy(false);
          }
        }}
      >
        <span>{p.name}</span>
      </button>
    ))}
  </div>
)}

{likeMessage && (
  <div style={{
    fontSize: 12,
    color: "#aaa",
    textAlign: "center",
    padding: "6px"
  }}>
    {likeMessage}
  </div>
)}
          {track && player && (
            <>
              <input
                className="island-progress"
                type="range"
                min={0}
                max={duration || 1}
                step={0.1}
                value={Math.min(currentTime, duration || 1)}
                disabled={!duration}
                aria-label="播放进度"
                onChange={e => player.seek(Number(e.target.value))}
              />

              <div className="island-time">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>

              <div className="island-controls">
                <button
                  type="button"
                  className="island-mode"
                  onClick={changeMode}
                  aria-label="切换播放模式"
                >
                  <ModeIcon size={19} />
                  <small>{modeName}</small>
                </button>

                <button
                  type="button"
                  onClick={player.prev}
                  aria-label="上一首"
                >
                  <SkipBack size={24} fill="currentColor" />
                </button>

                <button
                  type="button"
                  className="island-play"
                  onClick={player.togglePlay}
                  aria-label={player.isPlaying ? "暂停" : "播放"}
                >
                  {player.isPlaying
                    ? <Pause size={29} fill="currentColor" />
                    : <Play size={29} fill="currentColor" />}
                </button>

                <button
                  type="button"
                  onClick={player.next}
                  aria-label="下一首"
                >
                  <SkipForward size={24} fill="currentColor" />
                </button>

                <button
                  type="button"
                  className="island-mode"
                  aria-label="播放队列"
                  aria-expanded={showQueue}
                  onClick={() => setShowQueue(v => !v)}
                >
                  <ListMusic size={19} />
                  <small>队列</small>
                </button>
              </div>

              {showQueue && (
                <div className="island-queue">
                  <div className="island-queue-title">
                    播放队列 · {player.queue.length} 首
                  </div>

                  {player.queue.length === 0 && (
                    <div className="island-empty">暂无歌曲</div>
                  )}

                  {player.queue.map((song, index) => (
                    <button
                      key={`${song.id}-${index}`}
                      type="button"
                      className="island-queue-item"
                      data-current={song.id === trackId}
                      onClick={() => player.playTrack(song)}
                    >
                      <span className="island-queue-index">
                        {song.id === trackId
                          ? <Music2 size={14} />
                          : index + 1}
                      </span>

                      <span className="island-queue-info">
                        <strong>{song.title}</strong>
                        <small>{song.artist}</small>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          <div className="island-shortcuts"
  style={{
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: 8
  }}
>
  {[
  { label: "音乐库", icon: Music2, action: openLibrary },
    { label: "小窗聊天", icon: MessageCircle, action: () => {
      setExpanded(false);
      setShowQueue(false);
      window.dispatchEvent(new CustomEvent("open-mini-chat"));
        }},{ label: "一起听", icon: Headphones, action: () => {
      setShowQueue(false);
      setShowListenTogether(v => !v);
    }}
  ].map(item => (
    <button
      key={item.label}
      type="button"
      onClick={item.action}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "#222",
        borderRadius: 12,
        padding: "10px 4px",
        gap: 5,
        minWidth: 0,
        width: "100%"
      }}
    >
      <item.icon size={23} strokeWidth={1.7} />
      <span>{item.label}</span>
    </button>
  ))}
  <button
    type="button"
    aria-label="收起灵动岛"
    onClick={() => {
      setExpanded(false);
      setShowQueue(false);
    }}
    style={{
      gridColumn: "1 / -1",
      justifyContent: "center",
      color: "#aaa",
      padding: 2
    }}
  >
    <ChevronUp size={17} />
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
          color: #fff;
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
          color: #fff;
          cursor: pointer;
          border-radius: inherit;
        }

        .island-idle {
          width: 24px;
          height: 4px;
          margin: auto;
          border-radius: 5px;
          background: #444;
        }

        .island-cover {
          width: 24px;
          height: 24px;
          object-fit: cover;
          border-radius: 6px;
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
          animation: islandWave .8s ease-in-out infinite alternate;
        }

        @keyframes islandWave {
          from { transform: scaleY(.25); }
          to { transform: scaleY(1.2); }
        }

                .status-island.live-music-island[data-expanded="true"] {
          background: transparent !important;
        }

        .live-music-island[data-expanded="true"] .island-main {
          opacity: 0;
          pointer-events: none;
        }

        .island-panel {
          position: absolute;
          top: 0;
          left: 50%;
          transform: translateX(-50%);
          transform-origin: top center;
          width: calc(100vw - 24px);
          max-width: 460px;
          box-sizing: border-box;
          padding: 17px;
          background: #080808;
          border-radius: 27px;
          color: #fff;
          box-shadow: 0 12px 32px #0004;
          animation: islandOpen .32s cubic-bezier(.2,.8,.2,1);
        }

        @keyframes islandOpen {
          from {
            opacity: .6;
            transform: translateX(-50%) scale(.38,.12);
            border-radius: 40px;
          }
          to {
            opacity: 1;
            transform: translateX(-50%) scale(1);
            border-radius: 27px;
          }
        }

        .island-panel button {
          border: 0;
          background: transparent;
          color: inherit;
          cursor: pointer;
          font: inherit;
          -webkit-tap-highlight-color: transparent;
        }

        .island-panel button:disabled {
          opacity: .35;
          cursor: default;
        }

        .island-track {
          display: flex;
          align-items: center;
          gap: 11px;
          margin-bottom: 15px;
        }

        .island-panel .island-album {
          width: 52px;
          height: 52px;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          padding: 0;
          overflow: hidden;
          border-radius: 11px;
          background: #252525;
        }

        .island-album img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .island-info {
          flex: 1;
          min-width: 0;
          padding: 0;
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
          font-size: 14px;
          color: #fff;
        }

        .island-info small {
          font-size: 11px;
          color: #aaa;
          margin-top: 5px;
        }

        .island-heart {
          flex-shrink: 0;
          padding: 4px;
        }

        .island-progress {
          display: block;
          width: 100%;
          height: 4px;
          accent-color: #fff;
          margin: 4px 0;
        }

        .island-time {
          display: flex;
          justify-content: space-between;
          font-size: 10px;
          color: #999;
          margin-top: 6px;
          font-variant-numeric: tabular-nums;
        }

        .island-controls {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin: 13px 0;
          gap: 3px;
        }

        .island-controls button {
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 5px;
        }

        .island-controls .island-mode {
          flex-direction: column;
          gap: 4px;
          color: #bbb;
        }

        .island-mode small {
          font-size: 9px;
          white-space: nowrap;
        }

        .island-controls .island-play {
          width: 43px;
          height: 43px;
          border-radius: 50%;
          background: #fff;
          color: #080808;
        }

        .island-queue {
          max-height: 190px;
          overflow-y: auto;
          overscroll-behavior: contain;
          border-radius: 12px;
          background: #171717;
          margin-bottom: 12px;
          padding: 8px;
        }

        .island-queue-title {
          color: #aaa;
          font-size: 10px;
          padding: 5px 4px 8px;
        }

        .island-panel .island-queue-item {
          display: flex;
          align-items: center;
          gap: 8px;
          width: 100%;
          padding: 8px 5px;
          text-align: left;
          border-radius: 8px;
        }

        .island-queue-item[data-current="true"] {
          background: #292929;
          color: #b8d8ff;
        }

        .island-queue-index {
          width: 18px;
          flex-shrink: 0;
          font-size: 11px;
          text-align: center;
        }

        .island-queue-info {
          flex: 1;
          min-width: 0;
        }

        .island-queue-info strong,
        .island-queue-info small {
          display: block;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .island-queue-info strong {
          font-size: 12px;
        }

        .island-queue-info small {
          font-size: 10px;
          color: #999;
          margin-top: 3px;
        }

        .island-empty {
          color: #888;
          font-size: 11px;
          padding: 8px;
        }

        .island-shortcuts {
          display: flex;
          align-items: center;
          border-top: 1px solid #292929;
          padding-top: 10px;
          gap: 8px;
        }

        .island-shortcuts button {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 6px 0;
          font-size: 11px;
        }

        .island-shortcuts button:first-child {
          flex: 1;
          min-width: 0;
        }

        .island-shortcuts button:first-child span {
          flex: 1;
          text-align: left;
        }

        .island-shortcuts .island-close {
          padding: 6px 8px;
          border-radius: 9px;
          background: #222;
          color: #bbb;
        }

        @media (prefers-reduced-motion: reduce) {
          .island-wave i, .island-panel {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
}
