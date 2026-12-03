// Minimal subset of Home Assistant frontend types used by the card.

export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, any>;
}

export interface HomeAssistant {
  states: Record<string, HassEntity>;
  language?: string;
  selectedLanguage?: string | null;
  locale?: { language?: string; time_format?: string; time_zone?: string };
  config?: { time_zone?: string };
  themes?: { darkMode?: boolean };
}

/** One team the card can show. */
export interface TeamConfig {
  /** A league short name such as nfl, nba or epl, or an ESPN path such as soccer/ned.1. */
  league: string;
  /** The team's abbreviation as ESPN writes it, e.g. DET. */
  team: string;
  /** Text for the tab. Defaults to the team's abbreviation. */
  name?: string;
}

export interface SportScoreCardConfig {
  type: string;
  /** A single team. Use `teams` for several. */
  league?: string;
  team?: string;
  /** Several teams, shown as tabs to switch between. */
  teams?: TeamConfig[];
  /** Text for the header. Defaults to the league, or the event for tennis and golf. */
  title?: string;
  /** Hide the header with the title and status. */
  show_header?: boolean;
  /** Put the home team on the left or right. Default: your team on the left. */
  home_side?: "left" | "right";
  show_rank?: boolean;
  show_timeouts?: boolean;
  show_last_play?: boolean;
  show_venue?: boolean;
  /** Show the betting line and over/under before the game. */
  show_odds?: boolean;
  /** Switch to a team that is playing when the card loads. Default true. */
  follow_live?: boolean;
}
