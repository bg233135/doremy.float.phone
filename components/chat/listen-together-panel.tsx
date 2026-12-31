
"use client";

import { useEffect, useState } from "react";
import { Headphones } from "lucide-react";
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

export default function ListenTogetherPanel({
  characterId,
  characterName,
  onRequestReply,
}: {
  characterId: string;
  characterName: string;
  onRequestReply: () => void;
}) {
  const [session, setSession] = useState(getListenTogether);
  const [elapsed, setElapsed] = useState(0);
  const player = useMusicPlayerOptional();

  useEffect(() => {
    const refresh = () => {
      const current = getListenTogether();
      setSession(current);
      setElapsed(getListenTogetherElapsed(current));
    };

    refresh();

    window.addEventListener(
      LISTEN_TOGETHER_EVENT,
      refresh
    );

    const timer = window.setInterval(refresh, 1000);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener(
        LISTEN_TOGETHER_EVENT,
        refresh
      );
    };
  }, []);

  const own =
    session?.characterId === characterId
      ? session
      : null;

  const busy =
    session?.status === "active" ||
    session?.status === "pending";

  const active = own?.status === "active";
  const pending = own?.status === "pending";

  const time = [
    Math.floor(elapsed / 3600),
    Math.floor((elapsed % 3600) / 60),
    elapsed % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");

  return (
<div
  style={{
    position: "absolute",
    top: "120px",
    left: "12px",
    right: "12px",
    zIndex: 9999,
    background: "#ffffff",
    color: "#222222",
    border: "2px solid red",
  }}
>
      <div
        style={{
          margin: "4px 12px 8px",
          padding: "10px 12px",
          borderRadius: 16,
          background: "rgba(128,128,128,0.09)",
          display: "flex",
          alignItems: "center",
          gap: 10,
          fontSize: 12,
        }}
      >
        <Headphones size={20} />

        <div style={{ flex: 1, minWidth: 0 }}>
          <strong>
            {active
              ? `正在与${characterName}一起听`
              : pending
                ? own?.invitedBy === "character"
                  ? `${characterName}邀请你一起听`
                  : `等待${characterName}接受`
                : "一起听歌"}
          </strong>

          {active && (
            <div style={{ marginTop: 4, opacity: 0.7 }}>
              {player?.currentTrack?.title || "等待播放歌曲"}
              {" · "}
              {time}
            </div>
          )}
        </div>

        {active && own ? (
          <button
            type="button"
            onClick={() => endListenTogether(own.id)}
          >
            结束
          </button>
        ) : pending && own ? (
          own.invitedBy === "character" ? (
            <>
              <button
                type="button"
                onClick={() => {
                  respondListenTogether(
                    own.id,
                    "user",
                    false
                  );
                }}
              >
                拒绝
              </button>

              <button
                type="button"
                onClick={() => {
                  respondListenTogether(
                    own.id,
                    "user",
                    true
                  );
                }}
              >
                接受
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() =>
                cancelListenTogether(own.id, "user")
              }
            >
              取消
            </button>
          )
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              const created = inviteListenTogether(
                characterId,
                "user",
                player?.currentTrack?.title,
                player?.currentTrack?.artist
              );

              if (created) onRequestReply();
            }}
          >
            {busy ? "其他共听进行中" : "邀请"}
          </button>
        )}
      </div>
    </div>
  );
}
