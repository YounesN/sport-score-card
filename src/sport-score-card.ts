import { LitElement, html, nothing, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";
import { fetchGame, resolveLeague, type GameRecord } from "./espn";
import { buildGame, tabLabel, type BarView, type BaseballView, type GameView, type TeamView } from "./game";
import { T, fmt } from "./strings";
import { cardStyles } from "./styles";
import "./editor";
import type { HomeAssistant, SportScoreCardConfig, TeamConfig } from "./types";

export const CARD_VERSION = "0.1.0";

console.info(
  `%c SPORT-SCORE-CARD %c v${CARD_VERSION} `,
  "color: white; background: #ff3b30; font-weight: 700;",
  "color: #ff3b30; background: white; font-weight: 700;",
);

const SPORT_ICON: Record<string, string> = {
  football: "mdi:football",
  "australian-football": "mdi:football-australian",
  basketball: "mdi:basketball",
  baseball: "mdi:baseball",
  hockey: "mdi:hockey-puck",
  soccer: "mdi:soccer",
  volleyball: "mdi:volleyball",
};

/** How often to check ESPN: often during a game, rarely otherwise. */
const REFRESH_LIVE = 30_000;
const REFRESH_IDLE = 5 * 60_000;

export function resolveTeams(config: SportScoreCardConfig): TeamConfig[] {
  const list: TeamConfig[] = [];
  if (config.team || config.league) list.push({ league: config.league ?? "", team: config.team ?? "" });
  list.push(...(config.teams ?? []));
  if (!list.length) throw new Error("Set `league` and `team`, e.g. league: nfl and team: DET.");
  for (const t of list) {
    if (!t || typeof t.league !== "string" || !t.league || typeof t.team !== "string" || !t.team) {
      throw new Error("Each team needs a `league` (e.g. nfl) and a `team` abbreviation (e.g. DET).");
    }
    resolveLeague(t.league); // throws a readable error for an unknown league
  }
  return list;
}

const teamKey = (t: TeamConfig): string => `${t.league.toLowerCase()}:${t.team.toUpperCase()}`;

export class SportScoreCard extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;
  @state() private _config?: SportScoreCardConfig;
  @state() private _teams: TeamConfig[] = [];
  @state() private _selected = 0;
  /** The latest game for each team, by teamKey. */
  @state() private _games: Record<string, GameRecord | { error: string }> = {};
  /** True once the user picked a tab, so following live games stops overriding them. */
  private _picked = false;
  private _timer?: number;

  public setConfig(config: SportScoreCardConfig): void {
    if (!config) throw new Error("Invalid configuration");
    this._teams = resolveTeams(config);
    this._config = { ...config };
    const saved = this._loadSelection();
    this._picked = saved !== undefined && saved < this._teams.length;
    this._selected = this._picked ? saved! : 0;
    this._games = {};
    if (this.isConnected) this._refresh();
  }

  connectedCallback(): void {
    super.connectedCallback();
    if (this._config) this._refresh();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearTimeout(this._timer);
    this._timer = undefined;
  }

  private _record(t: TeamConfig): GameRecord | undefined {
    const g = this._games[teamKey(t)];
    return g && "state" in g ? g : undefined;
  }

  /** Fetches every team's game, then schedules the next check. */
  private async _refresh(): Promise<void> {
    window.clearTimeout(this._timer);
    const teams = this._teams;
    const results = await Promise.all(
      teams.map(async (t) => {
        const live = this._record(t)?.state === "IN";
        try {
          return [teamKey(t), await fetchGame(t.league, t.team, live)] as const;
        } catch (err: any) {
          return [teamKey(t), { error: err?.message ?? String(err) }] as const;
        }
      }),
    );
    if (teams !== this._teams) return; // the config changed while loading
    this._games = Object.fromEntries(results);
    if (!this.isConnected) return;
    const anyLive = results.some(([, g]) => "state" in g && g.state === "IN");
    const soon = results.some(
      ([, g]) => "state" in g && g.state === "PRE" && Date.parse(g.attributes.date) - Date.now() < 15 * 60_000,
    );
    this._timer = window.setTimeout(() => this._refresh(), anyLive || soon ? REFRESH_LIVE : REFRESH_IDLE);
  }

  public getCardSize(): number {
    const st = this._record(this._team)?.state;
    const tabs = this._teams.length > 1 ? 1 : 0;
    return tabs + (st === "IN" ? 7 : st === "PRE" ? 5 : st === "POST" ? 4 : 3);
  }

  public static getConfigElement(): HTMLElement {
    return document.createElement("sport-score-card-editor");
  }

  public static getStubConfig(): Partial<SportScoreCardConfig> {
    return { league: "nfl", team: "DET" };
  }

  private get _team(): TeamConfig {
    return this._teams[this._selected] ?? this._teams[0];
  }

  private get _storageKey(): string {
    return `sport-score-card:${this._teams.map(teamKey).join(",")}`;
  }

  private _loadSelection(): number | undefined {
    if (this._teams.length < 2) return undefined;
    try {
      const value = window.sessionStorage.getItem(this._storageKey);
      return value === null ? undefined : Number(value);
    } catch {
      return undefined;
    }
  }

  private _select(index: number): void {
    if (index === this._selected) return;
    this._haptic();
    this._selected = index;
    this._picked = true;
    try {
      // Per browser tab only, so a new visit can follow whoever is playing again.
      window.sessionStorage.setItem(this._storageKey, String(index));
    } catch {
      // Storage can be unavailable (private mode); the choice just isn't remembered.
    }
  }

  protected willUpdate(): void {
    // With several teams, show one that is playing until the user picks a tab.
    if (this._picked || this._teams.length < 2 || this._config?.follow_live === false) return;
    if (this._record(this._team)?.state === "IN") return;
    const live = this._teams.findIndex((t) => this._record(t)?.state === "IN");
    if (live >= 0) this._selected = live;
  }

  private _haptic(): void {
    this.dispatchEvent(new CustomEvent("haptic", { detail: "light", bubbles: true, composed: true }));
  }

  private _open(url: string | undefined, ev: Event): void {
    if (!url) return;
    ev.stopPropagation();
    window.open(url, "_blank", "noopener");
  }

  // ---- pieces ------------------------------------------------------------------

  private _logo(team: { logo?: string; color: string; abbr: string }, extra = ""): TemplateResult {
    return html`
      <span class="logo ${team.logo ? "has-image" : ""} ${extra}" style="--team-color: ${team.color}">
        ${team.logo
          ? html`<img
              src=${team.logo}
              alt=""
              loading="lazy"
              @error=${(ev: Event) => {
                const img = ev.target as HTMLImageElement;
                img.parentElement?.classList.remove("has-image");
                img.remove();
              }}
            />`
          : nothing}
        <span class="abbr">${team.abbr}</span>
      </span>
    `;
  }

  private _renderTeam(team: TeamView, sport: string): TemplateResult {
    return html`
      <div class="team ${team.loser ? "loser" : ""}">
        <button
          class="logo-btn"
          ?disabled=${!team.url}
          title=${team.name}
          aria-label=${team.name}
          @click=${(ev: Event) => this._open(team.url, ev)}
        >
          ${this._logo(team)}
          ${team.possession
            ? html`<span class="poss"><ha-icon .icon=${SPORT_ICON[sport] ?? "mdi:circle-medium"}></ha-icon></span>`
            : nothing}
        </button>
        <div class="team-name">${team.rank ? html`<span class="rank">${team.rank}</span>` : nothing}${team.name}</div>
        ${team.record ? html`<div class="record">${team.record}</div>` : nothing}
        ${team.dots
          ? html`<div class="dots" style="--team-color: ${team.color}">
              ${Array.from({ length: team.dots.total }, (_, i) => html`<i class=${i < team.dots!.filled ? "on" : ""}></i>`)}
            </div>`
          : nothing}
      </div>
    `;
  }

  private _renderCenter(game: GameView): TemplateResult {
    if (game.state === "PRE") {
      return html`<div class="center">
        <div class="kicker">${game.kicker}</div>
        <div class="time">${game.time}</div>
        ${game.sub ? html`<div class="sub">${game.sub}</div>` : nothing}
      </div>`;
    }
    const [l, r] = game.teams;
    const long = Math.max((l.score ?? "").length, (r.score ?? "").length) > 2;
    return html`<div class="center">
      <div class="scores ${long ? "long" : ""}">
        <span class=${r.winner || (game.live && Number(r.score) > Number(l.score)) ? "dim" : ""}>${l.score ?? "–"}</span>
        <span class="sep"></span>
        <span class=${l.winner || (game.live && Number(l.score) > Number(r.score)) ? "dim" : ""}>${r.score ?? "–"}</span>
      </div>
      ${game.sub ? html`<div class="sub ${game.live ? "live" : ""}">${game.sub}</div>` : nothing}
    </div>`;
  }

  private _renderBaseball(b: BaseballView): TemplateResult {
    return html`<div class="capsule">
      <div class="seg">
        <div class="k">${T.bases}</div>
        <div class="diamond" aria-label="Bases">
          <i class="b2 ${b.second ? "on" : ""}"></i><i class="b3 ${b.third ? "on" : ""}"></i><i class="b1 ${b.first ? "on" : ""}"></i>
        </div>
      </div>
      <span class="vdiv"></span>
      <div class="seg"><div class="k">${T.count}</div><div class="v">${b.balls} - ${b.strikes}</div></div>
      <span class="vdiv"></span>
      <div class="seg">
        <div class="k">${T.outs}</div>
        <div class="outs">${[0, 1, 2].map((i) => html`<i class=${i < b.outs ? "on" : ""}></i>`)}</div>
      </div>
    </div>`;
  }

  private _renderBar(bar: BarView, game: GameView): TemplateResult {
    const total = bar.left + bar.right;
    const pct = total > 0 ? (bar.left / total) * 100 : 50;
    const [l, r] = game.teams;
    return html`<div class="bar" style="--left: ${l.color}; --right: ${r.color}; --pct: ${pct}%">
      <span class="fill-left"></span><span class="fill-right"></span>
      <span class="bar-text left">${bar.leftText}</span>
      <span class="bar-label">${bar.label}</span>
      <span class="bar-text right">${bar.rightText}</span>
    </div>`;
  }

  private _renderDetails(game: GameView): TemplateResult {
    const rows: TemplateResult[] = [];
    if (game.baseball) rows.push(this._renderBaseball(game.baseball));
    if (game.segments.length) {
      rows.push(html`<div class="capsule">
        ${game.segments.map(
          (s, i) => html`${i ? html`<span class="vdiv"></span>` : nothing}
            <div class="seg"><div class="k">${s.label}</div><div class="v" title=${s.value}>${s.value}</div></div>`,
        )}
      </div>`);
    }
    if (game.lastPlay) {
      rows.push(html`<div class="play"><div class="k">${T.lastPlay}</div>${game.lastPlay}</div>`);
    }
    if (game.bar) rows.push(this._renderBar(game.bar, game));
    if (game.venue) {
      rows.push(html`<div class="meta">
        <ha-icon icon="mdi:map-marker"></ha-icon>
        <div class="grow">
          <div class="t1">${game.venue.name}</div>
          ${game.venue.location ? html`<div class="t2">${game.venue.location}</div>` : nothing}
        </div>
      </div>`);
    }
    return rows.length ? html`<div class="rows">${rows}</div>` : html``;
  }

  private _renderMessage(game: GameView): TemplateResult {
    const m = game.message!;
    return html`<div class="message ${game.state === "BYE" ? "big" : ""}">
      ${this._logo(m)}
      <div>
        <div class="m-title">${m.title}</div>
        <div class="m-sub">${m.sub}</div>
      </div>
    </div>`;
  }

  private _renderSwitcher(): TemplateResult | typeof nothing {
    if (this._teams.length < 2) return nothing;
    return html`<div class="switcher" role="tablist">
      ${this._teams.map((team, i) => {
        const info = tabLabel(this._record(team), team.team.toUpperCase());
        const selected = i === this._selected;
        return html`<button
          class="tab ${selected ? "selected" : ""}"
          role="tab"
          aria-selected=${selected ? "true" : "false"}
          title=${team.name ?? info.abbr}
          @click=${() => this._select(i)}
        >
          <span class="dot ${info.live ? "live" : ""}"></span>
          ${info.logo ? html`<img class="tab-logo" src=${info.logo} alt="" />` : nothing}
          <span class="tab-name">${team.name ?? info.abbr}</span>
        </button>`;
      })}
    </div>`;
  }

  private _notice(text: string, error: boolean): TemplateResult {
    return html`<ha-card>${this._renderSwitcher()}<div class=${error ? "warning" : "loading"}>${text}</div></ha-card>`;
  }

  protected render() {
    if (!this._config || !this.hass) return nothing;
    const got = this._games[teamKey(this._team)];
    if (!got) return this._notice(T.loading, false);
    if ("error" in got) return this._notice(fmt(T.fetchError, got.error), true);

    const game = buildGame(got, this.hass, this._config);
    const showHeader = this._config.show_header !== false;
    return html`
      <ha-card class="state-${game.state.toLowerCase()}">
        ${this._renderSwitcher()}
        ${showHeader
          ? html`<div class="header">
              <span class="name">${game.title}</span>
              ${game.status.text ? html`<span class="pill ${game.status.kind}">${game.status.text}</span>` : nothing}
            </div>`
          : nothing}
        <div class="body ${game.eventUrl ? "linked" : ""}" @click=${(ev: Event) => this._open(game.eventUrl, ev)}>
          ${game.message
            ? this._renderMessage(game)
            : html`<div class="board">
                ${this._renderTeam(game.teams[0], game.sport)} ${this._renderCenter(game)}
                ${this._renderTeam(game.teams[1], game.sport)}
              </div>`}
          ${this._renderDetails(game)}
          ${game.series ? html`<div class="series">${game.series}</div>` : nothing}
        </div>
      </ha-card>
    `;
  }

  static styles = cardStyles;
}

declare global {
  interface Window {
    customCards?: Array<Record<string, unknown>>;
  }
  interface HTMLElementTagNameMap {
    "sport-score-card": SportScoreCard;
  }
}

// Define the element only once: the file can be loaded twice (an old manual
// resource plus the Marketplace one), and a second define() would throw.
if (!customElements.get("sport-score-card")) {
  customElements.define("sport-score-card", SportScoreCard);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === "sport-score-card")) {
  window.customCards.push({
    type: "sport-score-card",
    name: "Sport Score Card",
    description: "Live scores for your teams, in a clean iOS style",
    preview: true,
    documentationURL: "https://github.com/YounesN/sport-score-card",
  });
}
