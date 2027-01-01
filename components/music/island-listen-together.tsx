
"use client";

import { useEffect, useState } from "react";
import { Headphones, Search, X } from "lucide-react";

import {
  getListenTogether,
  inviteListenTogether,
  respondListenTogether,
  cancelListenTogether,
  endListenTogether,
  getListenTogetherElapsed,
  LISTEN_TOGETHER_EVENT,
} from "@/lib/listen-together";

import {
  loadChatSessions,
  resolveSessionCharacterId,
  resolveChatUserAvatar,
  CHAT_REQUEST_REPLY_EVENT,
} from "@/lib/chat-storage";

import { loadCharacters } from "@/lib/character-storage";
import { useMusicPlayerOptional } from "@/lib/music-context";

export default function IslandListenTogether({
  onClose,
  onOpenMusic,
}: {
  onClose: () => void;
  onOpenMusic: () => void;
}) {
  const player = useMusicPlayerOptional();
  const [current, setCurrent] = useState(getListenTogether);
  const [elapsed, setElapsed] = useState(0);
  const [keyword, setKeyword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const refresh = () => {
      const value = getListenTogether();
      setCurrent(value);
      setElapsed(getListenTogetherElapsed(value));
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

  const sessions = loadChatSessions();
  const characters = loadCharacters();

  const contacts = characters.flatMap(character => {
    const chat = sessions.find(
      item =>
        !item.isGroup &&
        !item.isBlacklisted &&
        resolveSessionCharacterId(item) === character.id
    );

    return chat ? [{ character, chat }] : [];
  });

  const selected = contacts.find(
    item => item.character.id === current?.characterId
  );

  const active = current?.status === "active";
  const pending = current?.status === "pending";
  const busy = active || pending;

  const time = [
    Math.floor(elapsed / 3600),
    Math.floor((elapsed % 3600) / 60),
    elapsed % 60,
  ].map(n => String(n).padStart(2, "0")).join(":");

  const invite = (
    characterId: string,
    sessionId: string
  ) => {
    setError("");

    const created = inviteListenTogether(
      characterId,
      "user",
      player?.currentTrack?.title,
      player?.currentTrack?.artist
    );

    if (!created) {
      setError("已有共听邀请或会话，请先结束。");
      return;
    }

    window.dispatchEvent(
      new CustomEvent(CHAT_REQUEST_REPLY_EVENT, {
        detail: {
          sessionId,
          characterId,
          ephemeralSystemNote:
            "用户刚刚邀请你一起听音乐。请优先处理当前邀请，根据人设输出[共听:接受]或[共听:拒绝]。没有播放歌曲也可以接受。不要只用文字表示同意。",
          skipFollowUp: true,
        },
      })
    );
  };

  const avatar = (
        src: string | null | undefined,
    name: string,
    size = 42
  ) => (
    <div
      className="ilt-avatar"
      style={{ width: size, height: size }}
    >
      {src ? (
        <img src={src} alt={name} />
      ) : (
        <span>{name.slice(0, 1)}</span>
      )}
    </div>
  );

  return (
    <section className="ilt-panel">
            {!busy && (
        <header className="ilt-header">
          <Headphones size={18} />
          <strong>一起听</strong>
          <button type="button" onClick={onClose}>
            <X size={17} />
          </button>
        </header>
      )}

      {busy && current ? (
        <div className="ilt-session">
          <div style={{
            display: "flex",
            alignItems: "center",
            width: "100%",
            gap: 10
          }}>
            <div style={{
              display: "flex",
              alignItems: "center",
              flexShrink: 0
            }}>
              {avatar(
                resolveChatUserAvatar(selected?.chat),
                "我",
                38
              )}

              <div style={{
                marginLeft: -9,
                border: "2px solid #151515",
                borderRadius: "50%"
              }}>
                {avatar(
                  selected?.character.avatar,
                  selected?.character.name || "TA",
                  38
                )}
              </div>
            </div>

            <div style={{
              flex: 1,
              minWidth: 0,
              textAlign: "left"
            }}>
              <div style={{
                fontSize: 13,
                fontWeight: 600,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap"
              }}>
                {active
                  ? `与${selected?.character.name || "TA"}一起听`
                  : selected?.character.name || "TA"}
              </div>

              <div style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                color: "#999",
                fontSize: 11,
                marginTop: 4,
                fontVariantNumeric: "tabular-nums"
              }}>
                <Headphones size={12} />
                {active
                  ? time
                  : current.invitedBy === "character"
                    ? "邀请你一起听"
                    : "等待对方接受"}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭共听面板"
              style={{ padding: 4 }}
            >
              <X size={16} color="#999" />
            </button>
          </div>

          {active && (
            <>
              {!player?.currentTrack && (
                <button
                  type="button"
                  className="ilt-primary"
                  onClick={onOpenMusic}
                >
                  打开音乐库选歌
                </button>
              )}

              <button
                type="button"
                className="ilt-end"
                onClick={() => {
                  endListenTogether(current.id);
                }}
              >
                结束一起听
              </button>
            </>
          )}

          {pending &&
            current.invitedBy === "character" && (
              <div className="ilt-actions">
                <button
                  type="button"
                  onClick={() =>
                    respondListenTogether(
                      current.id,
                      "user",
                      false
                    )
                  }
                >
                  拒绝
                </button>

                <button
                  type="button"
                  className="ilt-primary"
                  onClick={() =>
                    respondListenTogether(
                      current.id,
                      "user",
                      true
                    )
                  }
                >
                  接受邀请
                </button>
              </div>
            )}

          {pending &&
            current.invitedBy === "user" && (
              <button
                type="button"
                className="ilt-end"
                onClick={() =>
                  cancelListenTogether(
                    current.id,
                    "user"
                  )
                }
              >
                取消邀请
              </button>
            )}
        </div>
      ) : (
        <>
          <div className="ilt-search">
            <Search size={16} />
            <input
              value={keyword}
              placeholder="搜索角色"
              onChange={e =>
                setKeyword(e.target.value)
              }
            />
          </div>

          <div className="ilt-contacts">
            {contacts
              .filter(({ character, chat }) =>
                `${character.name} ${chat.alias || ""}`
                  .toLowerCase()
                  .includes(keyword.toLowerCase())
              )
              .map(({ character, chat }) => (
                <div
                  className="ilt-contact"
                  key={character.id}
                >
                  {avatar(
                    character.avatar,
                    character.name
                  )}

                  <span className="ilt-contact-name">
                    {chat.alias || character.name}
                  </span>

                  <button
                    type="button"
                    className="ilt-invite"
                    onClick={() =>
                      invite(character.id, chat.id)
                    }
                  >
                    邀请
                  </button>
                </div>
              ))}

            {contacts.length === 0 && (
              <div className="ilt-status">
                暂无可邀请的私聊角色
              </div>
            )}
          </div>

          <div className="ilt-status">
            没有播放歌曲也可以发起邀请
          </div>
        </>
      )}

      {error && (
        <div className="ilt-error">{error}</div>
      )}

      <style>{`
        .ilt-panel {
          color: #fff;
          background: #151515;
          border-radius: 18px;
          padding: 13px;
          margin-bottom: 12px;
          font-size: 12px;
        }

        .ilt-header {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 12px;
        }

        .ilt-header strong {
          flex: 1;
          font-size: 14px;
        }

        .ilt-panel button {
          border: 0;
          color: inherit;
          cursor: pointer;
          background: transparent;
        }

        .ilt-search {
          display: flex;
          align-items: center;
          gap: 7px;
          padding: 9px;
          background: #292929;
          border-radius: 10px;
          color: #aaa;
        }

        .ilt-search input {
          min-width: 0;
          width: 100%;
          border: 0;
          outline: none;
          color: #fff;
          background: transparent;
          font-size: 12px;
        }

        .ilt-contacts {
          max-height: 230px;
          overflow-y: auto;
          overscroll-behavior: contain;
          margin: 7px 0;
        }

        .ilt-contact {
          display: flex;
          align-items: center;
          gap: 9px;
          padding: 8px 0;
        }

        .ilt-avatar {
          flex-shrink: 0;
          border-radius: 50%;
          background: #353535;
          overflow: hidden;
          display: grid;
          place-items: center;
        }

        .ilt-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .ilt-contact-name {
          flex: 1;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .ilt-panel .ilt-invite {
          padding: 7px 12px;
          background: #333;
          border-radius: 20px;
        }

        .ilt-session {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 9px;
        }

        .ilt-avatars {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 15px;
          padding: 5px 0;
        }

        .ilt-name {
          font-size: 15px;
        }

        .ilt-status {
          color: #aaa;
          text-align: center;
          font-size: 11px;
          padding: 3px 0;
        }

        .ilt-timer {
          font-size: 24px;
          font-weight: 500;
          font-variant-numeric: tabular-nums;
          letter-spacing: 1px;
        }

        .ilt-actions {
          display: flex;
          width: 100%;
          gap: 8px;
        }

        .ilt-panel .ilt-actions button {
          flex: 1;
          padding: 10px;
          background: #333;
          border-radius: 10px;
        }

        .ilt-panel .ilt-primary {
          background: #fff;
          color: #111;
          border-radius: 10px;
          padding: 9px 15px;
        }

        .ilt-panel .ilt-end {
          width: 100%;
          color: #ff7888;
          border-top: 1px solid #333;
          padding: 10px 0 2px;
        }

        .ilt-error {
          color: #ff7888;
          font-size: 11px;
          text-align: center;
          margin-top: 8px;
        }
      `}</style>
    </section>
  );
}
