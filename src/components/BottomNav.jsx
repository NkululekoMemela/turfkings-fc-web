import ClubNavPeek from "./ClubNavPeek.jsx";
import ClubBaselinePeek, {useClubBaselineDue} from "./ClubBaselinePeek.jsx";
import ClubTicketPeek from "./ClubTicketPeek.jsx";
// src/components/BottomNav.jsx
// Flat integrated footer version with NO rounded outer edges.
// Keeps every navigation item visible, highlights the current page in green,
// and centres the ribbon neatly on wide desktop screens.

import React, { useEffect, useRef, useState } from "react";

const items = [
  { key: "player-profile", emoji: "👤", label: "Profile" },
  { key: "landing", emoji: "🏡", label: "Home" },
  //{ key: "live", emoji: "⚽", label: "Live" },
  { key: "squads", emoji: "👥", label: "Squads" },
  { key: "formations", image: "/formations-icon.png", label: "Lineups" },
  { key: "view-highlights", image: "/videotape.png", label: "Videos" },
  { key: "player-mentalities", emoji: "🧠", label: "Mentality" },
  { key: "peer-review", emoji: "⭐", label: "Rate" },
  { key: "player-cards", emoji: "🪪", label: "Cards" },
  { key: "match-signup", emoji: "💳", label: "Pay" },
  { key: "shop", emoji: "🛍️", label: "Shop" },
];

export default function BottomNav({
  currentPage,
  canAccessShop=false,
  exhibitionSignupHint = "",
  exhibitionSquadsHint = "",
  ticketClubId="", ticketMemberId="", ticketEnabled=false,
  baselineReminder,
  onNavigate,
  activeClub = null,
  activeClubName = "Club",
  playerPhotoUrl = "",
  canAccessProfile = false,
  canAccessPayments = true,
  companyBookings = false,
  canAccessPeerReview = true,
  hidden = false,
  persistent = false,
  locked = false,
  lockedMessage = "Return to the live match first.",
}) {
  const [isHidden, setIsHidden] = useState(false);
  const [failedPortrait, setFailedPortrait] = useState("");
  const showPortrait = Boolean(playerPhotoUrl && failedPortrait !== playerPhotoUrl);
  const navScroller = useRef(null);
  const payButtonRef=useRef(null);
  const squadsButtonRef=useRef(null);
  const rateButtonRef = useRef(null);
  const due = useClubBaselineDue({clubId: ticketClubId, ...baselineReminder});
  useEffect(() => {
    const scroller = navScroller.current;
    const current = scroller?.querySelector('[aria-current="page"]');
    if (!scroller || !current) return;
    scroller.scrollTo({
      left: current.offsetLeft - scroller.clientWidth / 2 + current.offsetWidth / 2,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [currentPage, canAccessProfile, canAccessPayments, canAccessPeerReview]);
  const navClubName = String(activeClub?.name || activeClubName || "Club").trim() || "Club";

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if(persistent){setIsHidden(false);return undefined;}

    let hideTimer = null;

    const showThenScheduleHide = () => {
      setIsHidden(false);
      if (hideTimer) window.clearTimeout(hideTimer);

      hideTimer = window.setTimeout(() => {
        setIsHidden(true);
      }, 5000);
    };

    showThenScheduleHide();

    const events = ["touchstart", "mousedown", "keydown", "scroll"];

    events.forEach((eventName) => {
      window.addEventListener(eventName, showThenScheduleHide, {
        passive: true,
        capture: true,
      });
    });

    return () => {
      if (hideTimer) window.clearTimeout(hideTimer);
      events.forEach((eventName) => {
        window.removeEventListener(eventName, showThenScheduleHide, {
          capture: true,
        });
      });
    };
  }, [currentPage,persistent]);

  const visible = items.filter((item) => {
    if(item.key==="shop"&&!canAccessShop)return false;
    if(item.key === "player-profile" && !canAccessProfile)return false;
    if (
      item.key === "match-signup" &&
      !canAccessPayments
    ) {
      return false;
    }

    if (
      item.key === "peer-review" &&
      !canAccessPeerReview
    ) {
      return false;
    }

    return true;
  });

  return (
    <>
      <nav className={`tk-bottom-nav-flat ${isHidden || hidden ? "is-hidden" : ""}`} aria-label={`${navClubName} navigation`}>
        <div className="tk-bottom-nav-inner">
          <div ref={navScroller} className="tk-bottom-nav-scroll">
            {visible.map((item) => {
              const isCurrent = item.key === currentPage;

              return (
                <button
                  ref={item.key==="match-signup"?payButtonRef:item.key==="peer-review"?rateButtonRef:item.key==="squads"?squadsButtonRef:undefined}
                  aria-label={item.key === "peer-review" && due ? `Rate ${due} ${due === 1 ? "player" : "players"} after debut` : undefined}
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setIsHidden(false);
                    if (locked) {
                      onNavigate?.(item.key);
                      return;
                    }
                    if (!isCurrent) onNavigate?.(item.key);
                  }}
                  className={`nav-pill ${isCurrent ? "is-current" : ""} ${locked ? "is-locked" : ""}`}
                  aria-current={isCurrent ? "page" : undefined}
                >
                  <span className="nav-icon-wrap">
                    {item.key === "player-profile" && showPortrait ? (
                      <img
                        key={playerPhotoUrl}
                        src={playerPhotoUrl}
                        alt=""
                        className="nav-player-portrait"
                        draggable="false"
                        onError={() => setFailedPortrait(playerPhotoUrl)}
                      />
                    ) : item.image ? (
                      <img
                        src={item.image}
                        alt=""
                        className="nav-custom-icon"
                        draggable="false"
                      />
                    ) : (
                      <span className="nav-emoji">{companyBookings && item.key==="match-signup" ? "📅" : item.emoji}</span>
                    )}
                  </span>

                  <span className="nav-label">{companyBookings && item.key==="match-signup" ? "Book" : item.label}</span>

                  {isCurrent && <span className="current-indicator" />}
                </button>
              );
            })}
          </div>
        </div>
      </nav>
      <ClubNavPeek buttonRef={payButtonRef} kind="exhibition" enabled={Boolean(exhibitionSignupHint && canAccessPayments && !isHidden && !hidden && !locked && currentPage !== "match-signup")}>
        {exhibitionSignupHint}
      </ClubNavPeek>
      <ClubNavPeek buttonRef={squadsButtonRef} kind="exhibition" enabled={Boolean(exhibitionSquadsHint && !isHidden && !hidden && !locked && currentPage !== "squads")}>
        {exhibitionSquadsHint}
      </ClubNavPeek>
      <ClubBaselinePeek buttonRef={rateButtonRef} count={due} enabled={!isHidden && !hidden && !locked && canAccessPeerReview && currentPage !== "peer-review"} />
      <ClubTicketPeek buttonRef={payButtonRef} clubId={ticketClubId} memberId={ticketMemberId} enabled={ticketEnabled&&canAccessPayments&&!locked} navHidden={isHidden||hidden}/>

      <style>{`
        .app-root {
          padding-bottom: 82px;
        }

        .tk-bottom-nav-flat {
          position: fixed;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 9999;
          margin: 0;
          border-radius: 0 !important;
          background:
            linear-gradient(
              180deg,
              rgba(5,18,46,.985),
              rgba(4,12,30,1)
            );
          border-top: 1px solid rgba(120,150,255,.18);
          box-shadow: 0 -8px 24px rgba(0,0,0,.28);
          padding:
            8px
            8px
            calc(8px + env(safe-area-inset-bottom,0px))
            8px;
          transform: translateY(0);
          transition: transform .28s ease, opacity .28s ease;
          will-change: transform;
        }

        .tk-bottom-nav-flat.is-hidden {
          transform: translateY(calc(100% - 14px));
          opacity: .82;
          pointer-events: auto;
        }

        .tk-bottom-nav-flat.is-hidden-by-modal {
          transform: translateY(110%);
          opacity: 0;
          pointer-events: none;
        }

        .tk-bottom-nav-flat.is-hidden::before {
          content: "";
          position: absolute;
          top: -12px;
          left: 50%;
          width: 58px;
          height: 5px;
          border-radius: 999px;
          transform: translateX(-50%);
          background: rgba(255,255,255,.42);
          box-shadow: 0 0 10px rgba(0,0,0,.22);
        }

        .tk-bottom-nav-inner {
          width: 100%;
          max-width: 920px;
          margin: 0 auto;
        }

        .tk-bottom-nav-scroll {
          display: flex;
          justify-content: safe center;
          gap: 8px;
          overflow-x: auto;
          scrollbar-width: none;
          -webkit-overflow-scrolling: touch;
          padding: 0;
          margin: 0;
        }

        .tk-bottom-nav-scroll::-webkit-scrollbar {
          display: none;
        }

        .nav-pill {
          position: relative;
          flex: 0 0 auto;
          min-width: 72px;
          height: 58px;

          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;

          background:
            linear-gradient(
              180deg,
              #1d2949,
              #16223c
            );

          border: 1px solid rgba(160,180,255,.18);
          border-radius: 14px;
          color: white;
          cursor: pointer;
          touch-action: manipulation;
          -webkit-tap-highlight-color: transparent;
        }


        .nav-pill.is-locked {
          opacity: .42;
          filter: grayscale(0.75);
          cursor: not-allowed;
        }

        .nav-pill.is-locked.is-current {
          opacity: .58;
        }

        .nav-pill:active {
          transform: translateY(1px);
        }

        .nav-pill.is-current {
          background:
            radial-gradient(circle at 50% 0%, rgba(34,197,94,.34), transparent 58%),
            linear-gradient(
              180deg,
              #123929,
              #143627
            );

          border-color: rgba(34,197,94,.55);
          box-shadow:
            0 0 18px rgba(34,197,94,.16),
            inset 0 1px 0 rgba(255,255,255,.08);
          cursor: default;
        }

        .nav-icon-wrap {
          width: 26px;
          height: 26px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .nav-emoji {
          font-size: 23px;
          line-height: 1;
          filter: drop-shadow(0 1px 2px rgba(0,0,0,.25));
        }

        .nav-custom-icon {
          width: 26px;
          height: 26px;
          object-fit: contain;
          display: block;
          user-select: none;
          pointer-events: none;
          filter: drop-shadow(0 1px 2px rgba(0,0,0,.30));
        }

        .tk-bottom-nav-flat .nav-icon-wrap .nav-player-portrait {
          display: block;
          width: 30px;
          height: 30px;
          max-width: none;
          flex-shrink: 0;
          box-sizing: border-box;
          object-fit: cover;
          object-position: center;
          border-radius: 7px;
          border: 1px solid rgba(203,213,225,.45);
          box-shadow: 0 2px 6px rgba(0,0,0,.25);
        }
        .tk-bottom-nav-flat .is-current .nav-player-portrait {
          border-color: #86efac;
        }

        .nav-label {
          margin-top: 4px;
          font-size: .70rem;
          font-weight: 800;
          line-height: 1;
          white-space: nowrap;
        }

        .nav-pill.is-current .nav-label {
          color: #86efac;
        }

        .current-indicator {
          position: absolute;
          bottom: 0;
          left: 18%;
          right: 18%;
          height: 3px;
          border-radius: 4px;
          background: #22c55e;
        }

        @media (max-width: 760px) {
          .tk-bottom-nav-inner {
            max-width: none;
          }

          .tk-bottom-nav-scroll {
            justify-content: flex-start;
          }
        }

        @media (max-width: 380px) {
          .nav-pill {
            min-width: 66px;
          }

          .nav-icon-wrap {
            width: 24px;
            height: 24px;
          }

          .nav-emoji {
            font-size: 21px;
          }

          .nav-custom-icon {
            width: 24px;
            height: 24px;
          }

          .nav-label {
            font-size: .66rem;
          }
        }
      `}</style>
    </>
  );
}