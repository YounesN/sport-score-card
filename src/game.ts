// Turns a game record (see espn.ts) into what the card shows. No rendering here,
// so every sport's rules live in one place and can be checked without a browser.

import { START_TERM, T } from "./strings";
import type { GameRecord } from "./espn";
import type { HomeAssistant, SportScoreCardConfig } from "./types";

export type GameState = "PRE" | "IN" | "POST" | "BYE" | "NOT_FOUND";

export interface TeamView {
  name: string;
  abbr: string;
  logo?: string;
  color: string;
  record?: string;
  rank?: string;
  score?: string;
  winner: boolean;
  loser: boolean;
  possession: boolean;
  /** Timeouts left, or sets won in volleyball. */
  dots?: { filled: number; total: number };
  url?: string;
}

export interface Segment {
  label: string;
  value: string;
}

export interface BarView {
  label: string;
  left: number;
  right: number;
  leftText: string;
  rightText: string;
}

export interface BaseballView {
  first: boolean;
  second: boolean;
  third: boolean;
  balls: number;
  strikes: number;
  outs: number;
}

export interface GameView {
  state: GameState;
  sport: string;
  title: string;
  status: { text: string; kind: "live" | "final" | "neutral" };
  teams: [TeamView, TeamView];
  /** PRE: label, start time and how long until then. IN/POST: the clock under the score. */
  kicker?: string;
  time?: string;
  sub?: string;
  live: boolean;
  segments: Segment[];
  baseball?: BaseballView;
  lastPlay?: string;
  bar?: BarView;
  venue?: { name: string; location?: string };
  series?: string;
  /** BYE and NOT_FOUND. */
  message?: { title: string; sub: string; logo?: string; color: string; abbr: string };
  /** ESPN's game page, opened when the scoreboard is tapped. */
  eventUrl?: string;
}

const str = (v: unknown): string | undefined =>
  v === undefined || v === null || v === "" ? undefined : String(v);
const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const color = (v: unknown, fallback: string): string => {
  const s = str(v);
  if (!s) return fallback;
  return /^[0-9a-f]{3,8}$/i.test(s) ? `#${s}` : s;
};

// ---- dates -------------------------------------------------------------------

function language(hass: HomeAssistant): string {
  return hass.selectedLanguage || hass.locale?.language || hass.language || navigator.language || "en";
}

/** Formatting options that follow the user's Home Assistant time settings. */
function timeOptions(hass: HomeAssistant): Intl.DateTimeFormatOptions {
  const opts: Intl.DateTimeFormatOptions = {};
  if (hass.locale?.time_zone === "server" && hass.config?.time_zone) opts.timeZone = hass.config.time_zone;
  if (hass.locale?.time_format === "12") opts.hour12 = true;
  if (hass.locale?.time_format === "24") opts.hour12 = false;
  return opts;
}

function dayKey(date: Date, tz?: string): string {
  return date.toLocaleDateString("en-CA", { timeZone: tz });
}

export function formatDay(date: Date, hass: HomeAssistant, now = new Date()): string {
  const opts = timeOptions(hass);
  const tomorrow = new Date(now.getTime() + 86_400_000);
  if (dayKey(date, opts.timeZone) === dayKey(now, opts.timeZone)) return T.today;
  if (dayKey(date, opts.timeZone) === dayKey(tomorrow, opts.timeZone)) return T.tomorrow;
  return date.toLocaleDateString(language(hass), { weekday: "short", month: "short", day: "numeric", timeZone: opts.timeZone });
}

export function formatTime(date: Date, hass: HomeAssistant): string {
  const lang = hass.locale?.time_format === "system" ? navigator.language : language(hass);
  return date.toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit", ...timeOptions(hass) });
}

// ---- teams -------------------------------------------------------------------

function logoUrl(raw: string | undefined, dark: boolean): string | undefined {
  if (!raw) return undefined;
  return dark ? raw.replace("/500/", "/500-dark/") : raw;
}

function teamView(a: Record<string, any>, side: "team" | "opponent", dark: boolean, cfg: SportScoreCardConfig): TeamView {
  const p = (key: string) => a[`${side}_${key}`];
  const homeaway = p("homeaway");
  // The home team uses its main color and the away team its
  // second color, so two teams in similar colors still look different.
  const colors: unknown[] = Array.isArray(p("colors")) ? p("colors") : [];
  const fallback = side === "team" ? "#0a84ff" : "#8e8e93";
  const picked = homeaway === "away" ? (colors[1] ?? colors[0]) : colors[0];
  const id = str(p("id"));
  const rank = num(p("rank"));
  const name = str(p("name")) ?? str(p("abbr")) ?? "";
  return {
    name,
    abbr: str(p("abbr")) ?? name.slice(0, 3).toUpperCase(),
    logo: logoUrl(str(p("logo")), dark),
    color: color(picked, fallback),
    record: str(p("record")),
    rank: cfg.show_rank !== false && rank > 0 && rank < 99 ? String(rank) : undefined,
    score: str(p("score")),
    winner: !!p("winner"),
    loser: false,
    possession: !!id && str(a.possession) === id,
    url: str(p("url")),
  };
}

// ---- the game ----------------------------------------------------------------

function title(a: Record<string, any>, cfg: SportScoreCardConfig): string {
  if (cfg.title) return cfg.title;
  const league = str(a.league);
  if (league && league.length <= 24) return league;
  return str(a.league_name) ?? league ?? "";
}

/** Cricket scores read like "245/6 (50 ov)": keep the runs big and move the rest under the name. */
function splitCricket(team: TeamView): void {
  if (!team.score?.includes("(")) return;
  const [runs, ...rest] = team.score.split("(");
  team.score = runs.trim();
  team.record = `(${rest.join("(")}`;
}

function sportDetails(view: GameView, a: Record<string, any>, sport: string, cfg: SportScoreCardConfig, left: "team" | "opponent"): void {
  const right = left === "team" ? "opponent" : "team";
  const [l, r] = view.teams;
  const tv = str(a.tv_network);
  const situation = str(a.down_distance_text);
  const live = view.state === "IN";
  const done = view.state === "POST";

  const winBar = (): BarView | undefined => {
    const lp = num(a[`${left}_win_probability`]);
    const rp = num(a[`${right}_win_probability`]);
    if (!live || (!lp && !rp)) return undefined;
    const lpct = Math.round(lp * 100);
    const rpct = Math.round(rp * 100);
    return { label: T.winProbability, left: lpct, right: rpct, leftText: `${lpct}%`, rightText: `${rpct}%` };
  };
  const statBar = (label: string, key: string, text?: (side: string) => string): BarView => ({
    label,
    left: num(a[`${left}_${key}`]),
    right: num(a[`${right}_${key}`]),
    leftText: text ? text(left) : String(num(a[`${left}_${key}`])),
    rightText: text ? text(right) : String(num(a[`${right}_${key}`])),
  });
  const setDots = () => {
    l.dots = { filled: num(a[`${left}_sets_won`]), total: 3 };
    r.dots = { filled: num(a[`${right}_sets_won`]), total: 3 };
  };

  if (live) {
    if (situation) view.segments.push({ label: T.down, value: situation });
    if (tv) view.segments.push({ label: T.tv, value: tv });
    if (cfg.show_last_play !== false) view.lastPlay = str(a.last_play);
  }

  switch (sport) {
    case "football":
    case "australian-football":
      if (live && cfg.show_timeouts !== false && (a.team_timeouts !== undefined || a.opponent_timeouts !== undefined)) {
        l.dots = { filled: num(a[`${left}_timeouts`]), total: 3 };
        r.dots = { filled: num(a[`${right}_timeouts`]), total: 3 };
      }
      view.bar = winBar();
      break;
    case "baseball":
      if (live) {
        view.segments = [];
        view.baseball = {
          first: !!a.on_first,
          second: !!a.on_second,
          third: !!a.on_third,
          balls: num(a.balls),
          strikes: num(a.strikes),
          outs: num(a.outs),
        };
      }
      view.bar = winBar();
      break;
    case "basketball":
      view.bar = winBar();
      break;
    case "cricket":
      splitCricket(l);
      splitCricket(r);
      if (live) {
        view.segments = [];
        if (str(a.odds)) view.segments.push({ label: T.status, value: String(a.odds) });
        if (str(a.quarter)) view.segments.push({ label: T.innings, value: String(a.quarter) });
      }
      break;
    case "soccer":
      if ((live || done) && (a.team_total_shots !== undefined || a.opponent_total_shots !== undefined)) {
        view.bar = statBar(T.shotsOnTarget, "total_shots", (s) => `${num(a[`${s}_total_shots`])} (${num(a[`${s}_shots_on_target`])})`);
      }
      break;
    case "hockey":
      if ((live || done) && (a.team_shots_on_target !== undefined || a.opponent_shots_on_target !== undefined)) {
        view.bar = statBar(T.shotsOnGoal, "shots_on_target");
      }
      break;
    case "volleyball":
      setDots();
      if (live) view.bar = statBar(a.clock ? `${a.clock} ${T.score.toLowerCase()}` : T.score, "score");
      break;
    default:
      view.bar = winBar();
  }
}

export function buildGame(entity: GameRecord, hass: HomeAssistant, cfg: SportScoreCardConfig, now = new Date()): GameView {
  const a = entity.attributes;
  const state = entity.state as GameState;
  const sport = a.sport && (START_TERM[a.sport] || a.sport === "cricket") ? String(a.sport) : "default";
  const dark = !!hass.themes?.darkMode;

  // Your team on the left, unless home_side says where the home team goes.
  const homeSide = cfg.home_side;
  const swap = (homeSide === "right" && a.team_homeaway === "home") || (homeSide === "left" && a.opponent_homeaway === "home");
  const left = swap ? "opponent" : "team";
  const team = teamView(a, "team", dark, cfg);
  const opponent = teamView(a, "opponent", dark, cfg);
  const teams: [TeamView, TeamView] = swap ? [opponent, team] : [team, opponent];

  const date = a.date ? new Date(a.date) : undefined;
  const validDate = date && !Number.isNaN(date.getTime()) ? date : undefined;

  const view: GameView = {
    state,
    sport,
    title: title(a, cfg),
    status: { text: "", kind: "neutral" },
    teams,
    live: state === "IN",
    segments: [],
    series: str(a.series_summary),
    eventUrl: str(a.event_url),
  };

  switch (state) {
    case "PRE": {
      view.status.text = validDate ? formatDay(validDate, hass, now) : "";
      view.kicker = START_TERM[sport] ?? START_TERM.default;
      view.time = validDate ? formatTime(validDate, hass) : "";
      view.sub = str(a.kickoff_in);
      if (cfg.show_odds !== false) {
        if (str(a.odds)) view.segments.push({ label: T.line, value: String(a.odds) });
        if (str(a.overunder)) view.segments.push({ label: T.overUnder, value: String(a.overunder) });
      }
      if (str(a.tv_network)) view.segments.push({ label: T.tv, value: String(a.tv_network) });
      if (cfg.show_venue !== false && str(a.venue)) view.venue = { name: String(a.venue), location: str(a.location) };
      break;
    }
    case "IN":
      view.status = { text: T.live, kind: "live" };
      view.sub = str(a.clock);
      break;
    case "POST": {
      view.status = { text: str(a.clock) ?? T.final, kind: "final" };
      view.sub = validDate ? formatDay(validDate, hass, now) : undefined;
      const [l, r] = teams;
      if (l.winner || r.winner) {
        l.loser = !l.winner;
        r.loser = !r.winner;
      }
      break;
    }
    case "BYE":
      view.status.text = T.bye;
      view.message = { title: team.name, sub: T.byeWeek, logo: team.logo, color: team.color, abbr: team.abbr };
      break;
    case "NOT_FOUND":
      view.status.text = T.noGame;
      view.message = {
        title: str(a.team_name) ?? str(a.team_abbr) ?? "",
        sub: T.noUpcoming,
        logo: logoUrl(str(a.team_logo) ?? str(a.league_logo), dark),
        color: color(Array.isArray(a.team_colors) ? a.team_colors[0] : undefined, "#8e8e93"),
        abbr: str(a.team_abbr) ?? str(a.league) ?? "",
      };
      break;
  }

  if (state === "IN" || state === "PRE" || state === "POST") sportDetails(view, a, sport, cfg, left);

  // While playing, the venue only fills space when nothing else is shown.
  if (state === "IN" && cfg.show_venue !== false && !view.lastPlay && !view.bar && str(a.venue)) {
    view.venue = { name: String(a.venue), location: str(a.location) };
  }
  return view;
}

/** Text on a team's tab: the short name, or what the user set. */
export function tabLabel(entity: GameRecord | undefined, fallback: string): { abbr: string; logo?: string; live: boolean } {
  const a = entity?.attributes ?? {};
  return {
    abbr: str(a.team_abbr) ?? fallback,
    logo: str(a.team_logo),
    live: entity?.state === "IN",
  };
}
