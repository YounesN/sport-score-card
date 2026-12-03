// Gets games from ESPN's public scoreboard API and turns the one for your team
// into the flat game record the card renders (see game.ts).

export interface LeagueInfo {
  /** Shown in the header and the editor. */
  name?: string;
  sport: string;
  path: string;
  /** ESPN group for college leagues, so every Division I team is included. */
  group?: string;
}

/** Short names for common leagues. Any other league works as `sport/league`, e.g. `soccer/ned.1`. */
export const LEAGUES: Record<string, LeagueInfo> = {
  nfl: { name: "NFL", sport: "football", path: "football/nfl" },
  ncaaf: { name: "College Football", sport: "football", path: "football/college-football", group: "80" },
  nba: { name: "NBA", sport: "basketball", path: "basketball/nba" },
  wnba: { name: "WNBA", sport: "basketball", path: "basketball/wnba" },
  ncaam: { name: "Men's College Basketball", sport: "basketball", path: "basketball/mens-college-basketball", group: "50" },
  ncaaw: { name: "Women's College Basketball", sport: "basketball", path: "basketball/womens-college-basketball", group: "50" },
  mlb: { name: "MLB", sport: "baseball", path: "baseball/mlb" },
  nhl: { name: "NHL", sport: "hockey", path: "hockey/nhl" },
  mls: { name: "MLS", sport: "soccer", path: "soccer/usa.1" },
  nwsl: { name: "NWSL", sport: "soccer", path: "soccer/usa.nwsl" },
  epl: { name: "Premier League", sport: "soccer", path: "soccer/eng.1" },
  laliga: { name: "LaLiga", sport: "soccer", path: "soccer/esp.1" },
  bundesliga: { name: "Bundesliga", sport: "soccer", path: "soccer/ger.1" },
  seriea: { name: "Serie A", sport: "soccer", path: "soccer/ita.1" },
  ligue1: { name: "Ligue 1", sport: "soccer", path: "soccer/fra.1" },
  ucl: { name: "Champions League", sport: "soccer", path: "soccer/uefa.champions" },
  uel: { name: "Europa League", sport: "soccer", path: "soccer/uefa.europa" },
  ligamx: { name: "Liga MX", sport: "soccer", path: "soccer/mex.1" },
};

const API = "https://site.api.espn.com/apis/site/v2/sports";

export function resolveLeague(league: string): LeagueInfo {
  const key = league.trim().toLowerCase();
  if (LEAGUES[key]) return LEAGUES[key];
  if (/^[a-z-]+\/[a-z0-9.\-]+$/.test(key)) return { sport: key.split("/")[0], path: key };
  throw new Error(`Unknown league "${league}". Use one of ${Object.keys(LEAGUES).join(", ")}, or an ESPN path like soccer/ned.1.`);
}

export type GameRecord = { state: "PRE" | "IN" | "POST" | "BYE" | "NOT_FOUND"; attributes: Record<string, any> };

// ---- fetching, shared between cards -------------------------------------------

interface CacheEntry {
  at: number;
  promise: Promise<any>;
}
const cache = new Map<string, CacheEntry>();

/** Fetches a URL, sharing one request between every card that asks within `maxAge` ms. */
async function getJson(url: string, maxAge: number): Promise<any> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < maxAge) return hit.promise;
  const promise = fetch(url).then((r) => {
    if (!r.ok) throw new Error(`ESPN returned ${r.status}`);
    return r.json();
  });
  cache.set(url, { at: Date.now(), promise });
  promise.catch(() => cache.delete(url));
  return promise;
}

/** The day ESPN files a game under: its scoreboards run on US Eastern time. */
const espnDay = (iso: string): string =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/New_York" }).replace(/-/g, "");

function scoreboardUrl(league: LeagueInfo, day?: string): string {
  const params = new URLSearchParams({ limit: "500" });
  if (day) params.set("dates", day);
  if (league.group) params.set("groups", league.group);
  return `${API}/${league.path}/scoreboard?${params}`;
}

// ---- picking the game ------------------------------------------------------------

const teamMatches = (c: any, team: string): boolean => {
  const t = c?.team ?? {};
  const want = team.toUpperCase();
  return [t.abbreviation, t.id, t.displayName, t.shortDisplayName, t.name].some(
    (v) => v !== undefined && String(v).toUpperCase() === want,
  );
};

const stateOf = (event: any): string => event?.competitions?.[0]?.status?.type?.state ?? event?.status?.type?.state;

/** On the current scoreboard: your live game, else your finished one, else your next one. */
function pickEvent(events: any[], team: string): any | undefined {
  const mine = events.filter((e) => e?.competitions?.[0]?.competitors?.some((c: any) => teamMatches(c, team)));
  return mine.find((e) => stateOf(e) === "in") ?? mine.find((e) => stateOf(e) === "post") ?? mine.find((e) => stateOf(e) === "pre");
}

// ---- turning an ESPN event into a game record --------------------------------

const stat = (c: any, ...names: string[]): number | undefined => {
  for (const s of c?.statistics ?? []) {
    if (names.includes(s?.name)) {
      const n = Number(s.displayValue ?? s.value);
      if (Number.isFinite(n)) return n;
    }
  }
  return undefined;
};

const hex = (v: unknown): string | undefined => (typeof v === "string" && v ? `#${v.replace(/^#/, "")}` : undefined);

function side(c: any, prefix: "team" | "opponent", out: Record<string, any>, sit: any, probability: any): void {
  const t = c.team ?? {};
  out[`${prefix}_id`] = t.id;
  out[`${prefix}_abbr`] = t.abbreviation;
  out[`${prefix}_name`] = t.shortDisplayName ?? t.name ?? t.displayName;
  out[`${prefix}_long_name`] = t.displayName;
  out[`${prefix}_logo`] = t.logo ?? t.logos?.[0]?.href;
  out[`${prefix}_colors`] = [hex(t.color), hex(t.alternateColor)].filter(Boolean);
  out[`${prefix}_homeaway`] = c.homeAway;
  out[`${prefix}_score`] = c.score === undefined ? undefined : String(typeof c.score === "object" ? (c.score.displayValue ?? c.score.value) : c.score);
  out[`${prefix}_winner`] = c.winner;
  out[`${prefix}_record`] = c.records?.[0]?.summary ?? c.record?.[0]?.displayValue;
  out[`${prefix}_rank`] = c.curatedRank?.current;
  out[`${prefix}_total_shots`] = stat(c, "totalShots");
  out[`${prefix}_shots_on_target`] = stat(c, "shotsOnTarget");
  const home = c.homeAway === "home";
  out[`${prefix}_timeouts`] = home ? sit?.homeTimeouts : sit?.awayTimeouts;
  const pct = home ? probability?.homeWinPercentage : probability?.awayWinPercentage;
  out[`${prefix}_win_probability`] = typeof pct === "number" ? pct : undefined;
}

export function toGameRecord(event: any, team: string, league: LeagueInfo, leagueData: any): GameRecord {
  const comp = event.competitions?.[0] ?? {};
  const competitors: any[] = comp.competitors ?? [];
  const mine = competitors.find((c) => teamMatches(c, team)) ?? competitors[0];
  const theirs = competitors.find((c) => c !== mine) ?? {};
  const status = comp.status ?? event.status ?? {};
  const sit = comp.situation ?? {};
  const probability = sit.lastPlay?.probability;
  const state = ({ pre: "PRE", in: "IN", post: "POST" } as const)[status.type?.state as "pre" | "in" | "post"] ?? "NOT_FOUND";

  const a: Record<string, any> = {
    sport: league.sport,
    league: league.name ?? leagueData?.abbreviation,
    league_name: leagueData?.name,
    league_logo: leagueData?.logos?.[0]?.href,
    event_name: event.name,
    date: event.date ?? comp.date,
    venue: comp.venue?.fullName,
    location: [comp.venue?.address?.city, comp.venue?.address?.state ?? comp.venue?.address?.country].filter(Boolean).join(", ") || undefined,
    tv_network: comp.broadcasts?.flatMap((b: any) => b?.names ?? []).join(" / ") || comp.broadcast || undefined,
    odds: comp.odds?.[0]?.details,
    overunder: comp.odds?.[0]?.overUnder,
    clock: status.type?.shortDetail ?? status.type?.detail ?? status.displayClock,
    quarter: status.period,
    possession: sit.possession,
    down_distance_text: sit.downDistanceText ?? sit.shortDownDistanceText,
    last_play: sit.lastPlay?.text,
    balls: sit.balls,
    strikes: sit.strikes,
    outs: sit.outs,
    on_first: sit.onFirst,
    on_second: sit.onSecond,
    on_third: sit.onThird,
    series_summary: comp.series?.summary,
  };
  side(mine, "team", a, sit, probability);
  side(theirs, "opponent", a, sit, probability);
  // Hockey scoreboards list saves, not shots: your shots on goal are their saves plus your goals.
  if (league.sport === "hockey") {
    const shots = (shooter: any, keeper: any) => {
      const saves = stat(keeper, "saves");
      return saves === undefined ? undefined : saves + (Number(shooter.score) || 0);
    };
    a.team_shots_on_target = shots(mine, theirs);
    a.opponent_shots_on_target = shots(theirs, mine);
  }

  // Before kickoff ESPN gives a date, not a countdown; say how long until then.
  if (state === "PRE" && a.date) a.kickoff_in = relative(Date.parse(a.date) - Date.now());
  return { state, attributes: a };
}

function relative(ms: number): string | undefined {
  if (!Number.isFinite(ms) || ms < 0) return undefined;
  const fmt = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return fmt.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours < 24) return fmt.format(hours, "hour");
  return fmt.format(Math.round(hours / 24), "day");
}

/**
 * Every team in a league, as ESPN lists them. Cached for a day.
 * ESPN only allows this list to be read from a browser when `lang` is set,
 * and never allows the single team pages, so the card doesn't use those.
 */
async function leagueTeams(league: LeagueInfo): Promise<any[]> {
  const params = new URLSearchParams({ limit: "1000", lang: "en" });
  if (league.group) params.set("groups", league.group);
  const list = await getJson(`${API}/${league.path}/teams?${params}`, 24 * 3600_000).catch(() => undefined);
  return (list?.sports?.[0]?.leagues?.[0]?.teams ?? []).map((entry: any) => entry?.team).filter((t: any) => t?.abbreviation);
}

/** A league's teams for the editor's dropdown, sorted by name. */
export async function teamOptions(leagueName: string): Promise<Array<{ value: string; label: string }>> {
  const teams = await leagueTeams(resolveLeague(leagueName));
  return teams
    .map((t) => ({ value: String(t.abbreviation).toUpperCase(), label: `${t.displayName ?? t.name} (${t.abbreviation})` }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

const notOver = (e: any): boolean => stateOf(e) !== "post" && Date.parse(e?.date) > Date.now() - 6 * 3600_000;
const involves = (e: any, team: string): boolean =>
  e?.competitions?.[0]?.competitors?.some((c: any) => teamMatches(c, team)) ?? false;

/** The team's next game from its schedule. US leagues list the whole season; soccer only the current one. */
async function nextFromSchedule(league: LeagueInfo, team: string): Promise<any | undefined> {
  const data = await getJson(`${API}/${league.path}/teams/${encodeURIComponent(team.toLowerCase())}/schedule`, 30 * 60_000).catch(
    () => undefined,
  );
  return (data?.events ?? []).filter(notOver).sort((a: any, b: any) => Date.parse(a.date) - Date.parse(b.date))[0];
}

/** The team's next game from the month scoreboards, looking a few months ahead (the off-season, or a new soccer season). */
async function nextFromMonths(league: LeagueInfo, team: string, months = 5): Promise<{ event: any; data: any } | undefined> {
  const now = new Date();
  for (let i = 0; i < months; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1));
    const month = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const data = await getJson(scoreboardUrl(league, month), 6 * 3600_000).catch(() => undefined);
    const event = (data?.events ?? [])
      .filter((e: any) => notOver(e) && involves(e, team))
      .sort((a: any, b: any) => Date.parse(a.date) - Date.parse(b.date))[0];
    if (event) return { event, data };
  }
  return undefined;
}

/** The game to show for a team right now. */
export async function fetchGame(leagueName: string, team: string, live: boolean): Promise<GameRecord> {
  const league = resolveLeague(leagueName);
  const maxAge = live ? 20_000 : 5 * 60_000;

  // 1. The current scoreboard (today, or this week for the NFL) has live and just-finished games.
  const current = await getJson(scoreboardUrl(league), maxAge);
  const leagueData = current?.leagues?.[0];
  const found = pickEvent(current?.events ?? [], team);
  if (found) return toGameRecord(found, team, league, leagueData);

  const base = {
    sport: league.sport,
    league: league.name ?? leagueData?.abbreviation,
    league_name: leagueData?.name,
    league_logo: leagueData?.logos?.[0]?.href,
    team_abbr: team.toUpperCase(),
  };
  const bye = (current?.week?.teamsOnBye ?? []).find((t: any) => teamMatches({ team: t }, team));
  if (bye) {
    return {
      state: "BYE",
      attributes: { ...base, team_name: bye.shortDisplayName ?? bye.name, team_logo: bye.logo, team_id: bye.id },
    };
  }

  // 2. Look the team up for its ESPN number (soccer schedules need it) and its name and logo.
  const info = (await leagueTeams(league)).find((t: any) => teamMatches({ team: t }, team));
  const key = info?.id ? String(info.id) : team;

  // 3. Its next game: from its schedule, else from the coming months' scoreboards.
  //    Then read that day's scoreboard, which has the full details.
  const scheduled = await nextFromSchedule(league, key);
  if (scheduled?.date) {
    const day = await getJson(scoreboardUrl(league, espnDay(scheduled.date)), maxAge).catch(() => undefined);
    const full = (day?.events ?? []).find((e: any) => e.id === scheduled.id);
    return toGameRecord(full ?? scheduled, key, league, day?.leagues?.[0] ?? leagueData);
  }
  const ahead = await nextFromMonths(league, key);
  if (ahead) return toGameRecord(ahead.event, key, league, ahead.data?.leagues?.[0] ?? leagueData);

  return {
    state: "NOT_FOUND",
    attributes: {
      ...base,
      team_id: info?.id,
      team_name: info?.shortDisplayName ?? info?.name,
      team_long_name: info?.displayName,
      team_logo: info?.logos?.[0]?.href,
      team_colors: [hex(info?.color), hex(info?.alternateColor)].filter(Boolean),
    },
  };
}
