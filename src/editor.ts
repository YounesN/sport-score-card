import { LitElement, css, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { LEAGUES, teamOptions } from "./espn";
import type { HomeAssistant, SportScoreCardConfig, TeamConfig } from "./types";

const LABELS: Record<string, string> = {
  league: "League",
  team: "Team",
  name: "Tab name (optional)",
  title: "Title (optional)",
  home_side: "Home team side",
  show_header: "Show header",
  show_rank: "Show rankings",
  show_timeouts: "Show timeouts",
  show_last_play: "Show last play",
  show_venue: "Show venue",
  show_odds: "Show betting line and over/under",
  follow_live: "Switch to a team that's playing",
};

/** Options that are on unless turned off; only `false` is written to the config. */
const TOGGLES = ["show_header", "show_rank", "show_timeouts", "show_last_play", "show_venue", "show_odds", "follow_live"] as const;

const LEAGUE_OPTIONS = Object.entries(LEAGUES).map(([value, l]) => ({ value, label: l.name ?? value }));

/** League and team pickers for one team. The team list comes from ESPN once the league is known. */
function teamSchema(teams: Array<{ value: string; label: string }> | undefined, current: string) {
  const options = teams ? [...teams] : [];
  // Keep a team typed in YAML that ESPN's list doesn't have, so it isn't lost.
  if (current && !options.some((o) => o.value === current)) options.unshift({ value: current, label: current });
  return [
    {
      type: "grid",
      name: "",
      schema: [
        { name: "league", selector: { select: { mode: "dropdown", custom_value: true, options: LEAGUE_OPTIONS } } },
        teams
          ? { name: "team", selector: { select: { mode: "dropdown", custom_value: true, options } } }
          : { name: "team", selector: { text: {} } },
      ],
    },
  ];
}

/**
 * Loads Home Assistant's form elements, which are only defined once a
 * built-in card editor has been opened.
 */
async function ensureHaForm(): Promise<void> {
  if (customElements.get("ha-form") && customElements.get("ha-entity-picker")) return;
  try {
    const helpers = await (window as any).loadCardHelpers?.();
    const card = helpers?.createCardElement?.({ type: "entities", entities: [] });
    await card?.constructor?.getConfigElement?.();
  } catch {
    // Older or unusual frontends: ha-form usually exists anyway.
  }
}

export class SportScoreCardEditor extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;
  @state() private _config?: SportScoreCardConfig;
  @state() private _ready = false;
  /** Team lists by league, loaded from ESPN when a league is picked. */
  @state() private _teamLists: Record<string, Array<{ value: string; label: string }>> = {};
  private _loading = new Set<string>();

  public setConfig(config: SportScoreCardConfig): void {
    this._config = { ...config };
  }

  connectedCallback(): void {
    super.connectedCallback();
    ensureHaForm().then(() => (this._ready = true));
  }

  private get _teams(): TeamConfig[] {
    const c = this._config!;
    const list: TeamConfig[] = c.team || c.league ? [{ league: c.league ?? "", team: c.team ?? "" }] : [];
    return [...list, ...(c.teams ?? [])];
  }

  private _emit(config: SportScoreCardConfig): void {
    this._config = config;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
  }

  /** Writes the teams back: one team as league/team, several as a teams list. */
  private _setTeams(teams: TeamConfig[]): void {
    const { league: _l, team: _t, teams: _ts, ...rest } = this._config!;
    const config: SportScoreCardConfig = { type: rest.type };
    if (teams.length === 1 && !teams[0].name) {
      config.league = teams[0].league;
      config.team = teams[0].team;
    } else if (teams.length) {
      config.teams = teams.map((t) => (t.name ? { ...t } : { league: t.league, team: t.team }));
    }
    this._emit({ ...config, ...rest, type: rest.type });
  }

  private _changeTeam(index: number, value: Partial<TeamConfig>): void {
    const teams = this._teams.map((t, i) => {
      if (i !== index) return t;
      // A new league means the old team doesn't belong to it.
      const team = value.league && value.league !== t.league ? "" : (value.team ?? t.team);
      return { ...t, ...value, team: team.toUpperCase() };
    });
    this._setTeams(teams);
  }

  private _teamList(league: string): Array<{ value: string; label: string }> | undefined {
    const key = league.trim().toLowerCase();
    if (!key) return undefined;
    if (!this._teamLists[key] && !this._loading.has(key)) {
      this._loading.add(key);
      teamOptions(key)
        .then((list) => {
          if (list.length) this._teamLists = { ...this._teamLists, [key]: list };
        })
        .catch(() => undefined) // unknown league or no network: the team stays a text field
        .finally(() => this._loading.delete(key));
    }
    return this._teamLists[key];
  }

  private _changeOptions(value: Record<string, any>): void {
    const config: SportScoreCardConfig = { ...this._config! };
    delete config.title;
    delete config.home_side;
    for (const key of TOGGLES) delete config[key];
    if (value.title) config.title = value.title;
    if (value.home_side === "left" || value.home_side === "right") config.home_side = value.home_side;
    for (const key of TOGGLES) if (value[key] === false) config[key] = false;
    this._emit(config);
  }

  protected render() {
    if (!this._config || !this.hass || !this._ready) return nothing;
    const c = this._config;
    const teams = this._teams;
    const data: Record<string, unknown> = { title: c.title ?? "", home_side: c.home_side ?? "default" };
    for (const key of TOGGLES) data[key] = c[key] !== false;
    const schema = [
      { name: "title", selector: { text: {} } },
      {
        name: "home_side",
        selector: {
          select: {
            mode: "dropdown",
            options: [
              { value: "default", label: "My team on the left" },
              { value: "left", label: "Home team on the left" },
              { value: "right", label: "Home team on the right" },
            ],
          },
        },
      },
      { type: "grid", name: "", schema: TOGGLES.map((name) => ({ name, selector: { boolean: {} } })) },
    ];
    return html`
      <div class="teams">
        ${teams.map(
          (t, i) => html`<div class="team-row">
            <ha-form
              .hass=${this.hass}
              .data=${t}
              .schema=${teamSchema(this._teamList(t.league), t.team)}
              .computeLabel=${(s: { name: string }) => LABELS[s.name] ?? s.name}
              @value-changed=${(ev: CustomEvent) => this._changeTeam(i, ev.detail.value)}
            ></ha-form>
            ${teams.length > 1
              ? html`<button class="remove" title="Remove team" @click=${() => this._setTeams(teams.filter((_, j) => j !== i))}>✕</button>`
              : nothing}
          </div>`,
        )}
        <button class="add" @click=${() => this._setTeams([...teams, { league: teams[teams.length - 1]?.league ?? "nfl", team: "" }])}>
          + Add team
        </button>
      </div>
      <ha-form
        .hass=${this.hass}
        .data=${data}
        .schema=${schema}
        .computeLabel=${(s: { name: string }) => LABELS[s.name] ?? s.name}
        @value-changed=${(ev: CustomEvent) => this._changeOptions(ev.detail.value)}
      ></ha-form>
      <p class="hint">
        Pick a league, then a team. For a league that isn't listed, type its ESPN path, such as
        <code>soccer/ned.1</code>.
      </p>
    `;
  }

  static styles = css`
    .teams {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 16px;
    }
    .team-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .team-row ha-form {
      flex: 1;
    }
    button {
      font: inherit;
      cursor: pointer;
      border: none;
      border-radius: 999px;
      background: color-mix(in srgb, var(--primary-text-color) 8%, transparent);
      color: var(--primary-text-color);
    }
    .remove {
      width: 32px;
      height: 32px;
    }
    .add {
      align-self: flex-start;
      padding: 8px 14px;
      font-weight: 600;
    }
    .hint {
      margin: 12px 0 0;
      font-size: 0.85em;
      color: var(--secondary-text-color);
    }
  `;
}

if (!customElements.get("sport-score-card-editor")) {
  customElements.define("sport-score-card-editor", SportScoreCardEditor);
}
