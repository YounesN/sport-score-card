import { css } from "lit";

// Same recipe as the Google TV Remote Card: translucent surfaces mixed from the
// theme's text color, so the card follows any Home Assistant theme, light or dark.
export const cardStyles = css`
  :host {
    --ssc-ink: var(--primary-text-color, #1c1c1e);
    --ssc-sub: var(--secondary-text-color, #8a8a8e);
    --ssc-bg: var(--ha-card-background, var(--card-background-color, #fff));
    --ssc-surface: color-mix(in srgb, var(--ssc-ink) 8%, transparent);
    --ssc-surface-raised: color-mix(in srgb, var(--ssc-ink) 12%, transparent);
    --ssc-accent: var(--primary-color, #0a84ff);
    --ssc-red: #ff3b30;
    --ssc-ease: cubic-bezier(0.2, 0.8, 0.2, 1);
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", var(--paper-font-body1_-_font-family, Roboto), sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  ha-card {
    padding: 20px;
    border-radius: var(--ha-card-border-radius, 24px);
    overflow: hidden;
    color: var(--ssc-ink);
  }
  ha-icon {
    display: inline-flex;
    pointer-events: none;
  }
  .body.linked {
    cursor: pointer;
  }
  .loading {
    color: var(--ssc-sub);
    font-size: 0.9em;
  }

  /* Team tabs, like the remote's device switcher. */
  .switcher {
    display: flex;
    gap: 4px;
    padding: 4px;
    margin-bottom: 16px;
    border-radius: 999px;
    background: var(--ssc-surface);
    overflow-x: auto;
    scrollbar-width: none;
  }
  .switcher::-webkit-scrollbar {
    display: none;
  }
  .tab {
    flex: 0 0 auto;
    min-width: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 7px 12px;
    border: none;
    border-radius: 999px;
    background: transparent;
    color: var(--ssc-sub);
    font: inherit;
    font-size: 0.85em;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    -webkit-tap-highlight-color: transparent;
    transition: background-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
  }
  .tab:not(.selected) .tab-name {
    display: none;
  }
  .tab:not(.selected):not(:has(.tab-logo)) .tab-name {
    display: inline;
  }
  .tab.selected {
    flex: 1 1 auto;
    background: var(--ssc-bg);
    color: var(--ssc-ink);
    box-shadow: 0 1px 4px color-mix(in srgb, #000 18%, transparent);
  }
  .tab:focus-visible,
  .logo-btn:focus-visible {
    outline: 2px solid var(--ssc-accent);
    outline-offset: 2px;
  }
  .tab-logo {
    width: 18px;
    height: 18px;
    object-fit: contain;
  }
  .dot {
    flex: 0 0 auto;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: color-mix(in srgb, var(--ssc-ink) 25%, transparent);
  }
  .dot.live {
    background: var(--ssc-red);
  }

  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    margin-bottom: 18px;
  }
  .name {
    font-size: 1.25em;
    font-weight: 600;
    letter-spacing: -0.01em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .pill {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 0.85em;
    font-weight: 600;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--ssc-surface);
    color: var(--ssc-sub);
    white-space: nowrap;
  }
  .pill.live {
    background: var(--ssc-red);
    color: #fff;
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }
  .pill.live::before {
    content: "";
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #fff;
    animation: pulse 1.6s ease-in-out infinite;
  }
  .pill.final {
    color: var(--ssc-ink);
  }
  @keyframes pulse {
    50% {
      opacity: 0.35;
    }
  }

  /* Scoreboard */
  .board {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    align-items: center;
    gap: 6px;
  }
  .team {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    min-width: 0;
    text-align: center;
  }
  .logo-btn {
    position: relative;
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .logo-btn[disabled] {
    cursor: inherit;
  }
  .logo-btn:active:not([disabled]) .logo {
    transform: scale(0.92);
    transition-duration: 0.08s;
  }
  /* Team logos sit in app-icon tiles, like the remote's app launchers. */
  .logo {
    width: var(--ssc-logo-size, 64px);
    height: var(--ssc-logo-size, 64px);
    border-radius: 22.5%;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    overflow: hidden;
    background:
      linear-gradient(180deg, color-mix(in srgb, #fff 22%, transparent), transparent 60%),
      var(--team-color);
    color: #fff;
    box-shadow:
      0 1px 2px color-mix(in srgb, #000 18%, transparent),
      0 6px 14px -5px color-mix(in srgb, var(--team-color) 70%, transparent);
    transition: transform 0.25s var(--ssc-ease), filter 0.2s ease, opacity 0.2s ease;
  }
  /* With a real logo the tile is a soft tint of the team color, so the logo stays readable. */
  .logo.has-image {
    background:
      linear-gradient(180deg, color-mix(in srgb, #fff 30%, transparent), transparent 70%),
      color-mix(in srgb, var(--team-color) 16%, var(--ssc-bg));
  }
  .logo img {
    width: 74%;
    height: 74%;
    object-fit: contain;
    filter: drop-shadow(0 1px 1px color-mix(in srgb, #000 15%, transparent));
  }
  .logo .abbr {
    font-weight: 800;
    font-size: calc(var(--ssc-logo-size, 64px) * 0.3);
    letter-spacing: -0.03em;
  }
  .logo.has-image .abbr {
    display: none;
  }
  .loser .logo {
    filter: saturate(0.25);
    opacity: 0.6;
  }
  .loser .team-name {
    color: var(--ssc-sub);
  }
  .poss {
    position: absolute;
    right: -5px;
    bottom: -5px;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--ssc-bg);
    color: #a0522d;
    box-shadow: 0 1px 3px color-mix(in srgb, #000 25%, transparent);
    --mdc-icon-size: 15px;
  }
  .team-name {
    max-width: 100%;
    font-size: 0.95em;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .rank {
    margin-right: 4px;
    font-size: 0.8em;
    color: var(--ssc-sub);
  }
  .record {
    font-size: 0.8em;
    font-weight: 500;
    color: var(--ssc-sub);
    font-variant-numeric: tabular-nums;
  }
  .dots {
    display: flex;
    gap: 4px;
    margin-top: 2px;
  }
  .dots i {
    width: 14px;
    height: 4px;
    border-radius: 2px;
    background: var(--ssc-surface-raised);
  }
  .dots i.on {
    background: var(--team-color);
  }

  .center {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    min-width: 110px;
    text-align: center;
  }
  .scores {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 2.75em;
    font-weight: 700;
    letter-spacing: -0.03em;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }
  .scores.long {
    font-size: 2.1em;
    gap: 8px;
  }
  .scores .sep {
    width: 10px;
    height: 3px;
    border-radius: 2px;
    background: var(--ssc-surface-raised);
  }
  .scores .dim {
    color: var(--ssc-sub);
  }
  .kicker {
    font-size: 0.8em;
    font-weight: 600;
    color: var(--ssc-sub);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .time {
    font-size: 1.85em;
    font-weight: 700;
    letter-spacing: -0.02em;
    white-space: nowrap;
  }
  .sub {
    font-size: 0.82em;
    font-weight: 600;
    color: var(--ssc-sub);
    font-variant-numeric: tabular-nums;
  }
  .sub.live {
    color: var(--ssc-red);
  }

  /* Details: capsules like the remote's volume control. */
  .rows {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: 18px;
  }
  .capsule {
    display: flex;
    align-items: stretch;
    padding: 4px;
    border-radius: 18px;
    background: var(--ssc-surface);
  }
  .seg {
    flex: 1 1 0;
    min-width: 0;
    padding: 8px 6px;
    text-align: center;
  }
  .k {
    font-size: 0.7em;
    font-weight: 600;
    color: var(--ssc-sub);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .v {
    margin-top: 2px;
    font-size: 0.95em;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-variant-numeric: tabular-nums;
  }
  .vdiv {
    width: 1px;
    margin: 10px 0;
    background: color-mix(in srgb, var(--ssc-ink) 15%, transparent);
  }
  .diamond {
    position: relative;
    width: 44px;
    height: 32px;
    margin: 4px auto 0;
  }
  .diamond i {
    position: absolute;
    width: 12px;
    height: 12px;
    border-radius: 3px;
    transform: rotate(45deg);
    background: var(--ssc-surface-raised);
  }
  .diamond i.on {
    background: #ffcc00;
  }
  .diamond .b2 {
    left: 16px;
    top: 1px;
  }
  .diamond .b3 {
    left: 3px;
    top: 14px;
  }
  .diamond .b1 {
    left: 29px;
    top: 14px;
  }
  .outs {
    display: flex;
    justify-content: center;
    gap: 4px;
    margin-top: 8px;
  }
  .outs i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--ssc-surface-raised);
  }
  .outs i.on {
    background: var(--ssc-red);
  }

  .play {
    padding: 12px 14px;
    border-radius: 18px;
    background: var(--ssc-surface);
    font-size: 0.85em;
    line-height: 1.4;
  }
  .play .k {
    margin-bottom: 3px;
  }

  /* Stat bar: fills from each side like the remote's volume slider. */
  .bar {
    position: relative;
    height: 44px;
    border-radius: 14px;
    overflow: hidden;
    background: var(--ssc-surface);
  }
  .fill-left,
  .fill-right {
    position: absolute;
    top: 0;
    bottom: 0;
  }
  .fill-left {
    left: 0;
    width: var(--pct);
    background: var(--left);
  }
  .fill-right {
    right: 0;
    width: calc(100% - var(--pct));
    background: var(--right);
  }
  .bar-text,
  .bar-label {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .bar-text {
    color: #fff;
    font-size: 0.9em;
    text-shadow: 0 1px 2px color-mix(in srgb, #000 30%, transparent);
  }
  .bar-text.left {
    left: 14px;
  }
  .bar-text.right {
    right: 14px;
  }
  .bar-label {
    left: 50%;
    transform: translate(-50%, -50%);
    padding: 3px 8px;
    border-radius: 999px;
    background: var(--ssc-bg);
    color: var(--ssc-ink);
    font-size: 0.68em;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .meta {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    border-radius: 18px;
    background: var(--ssc-surface);
    font-size: 0.85em;
    color: var(--ssc-sub);
    --mdc-icon-size: 18px;
  }
  .meta .grow {
    flex: 1;
    min-width: 0;
  }
  .t1 {
    color: var(--ssc-ink);
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .t2 {
    margin-top: 1px;
    font-size: 0.92em;
  }

  /* Bye week and no game */
  .message {
    display: flex;
    align-items: center;
    gap: 14px;
    --ssc-logo-size: 48px;
  }
  .message.big {
    flex-direction: column;
    gap: 10px;
    padding: 4px 0;
    text-align: center;
    --ssc-logo-size: 72px;
  }
  .m-title {
    font-size: 1em;
    font-weight: 600;
  }
  .message.big .m-title {
    font-size: 1.35em;
    font-weight: 700;
    letter-spacing: -0.01em;
  }
  .m-sub {
    margin-top: 2px;
    font-size: 0.85em;
    color: var(--ssc-sub);
  }
  .series {
    margin-top: 12px;
    text-align: center;
    font-size: 0.78em;
    font-weight: 600;
    color: var(--ssc-sub);
  }
  .warning {
    color: var(--error-color, #db4437);
  }
`;
