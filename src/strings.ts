// Text shown on the card. English only for now; each sport only overrides what differs.

export const START_TERM: Record<string, string> = {
  baseball: "First pitch",
  basketball: "Tip-off",
  football: "Kickoff",
  "australian-football": "Bounce",
  hockey: "Puck drop",
  soccer: "Kickoff",
  volleyball: "First serve",
  default: "Start",
};

export const T = {
  today: "Today",
  tomorrow: "Tomorrow",
  live: "Live",
  final: "Final",
  bye: "Bye",
  noGame: "No game",
  byeWeek: "Bye week",
  noUpcoming: "No upcoming games",
  line: "Line",
  overUnder: "O/U",
  tv: "TV",
  down: "Down",
  status: "Status",
  innings: "Innings",
  bases: "Bases",
  count: "Count",
  outs: "Outs",
  lastPlay: "Last play",
  winProbability: "Win prob",
  shotsOnTarget: "Shots (on target)",
  shotsOnGoal: "Shots on goal",
  score: "Score",
  loading: "Loading scores…",
  fetchError: "Couldn't load scores: %s",
};

export const fmt = (template: string, value: string): string => template.replace("%s", value);
