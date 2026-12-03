# Sport Score Card

A Home Assistant dashboard card that shows live scores for your teams in a clean, iOS-style design. Pick a league and a team, and the card does the rest. You don't need an integration, a sensor or an API key.

![Sport Score Card showing real games: an upcoming NFL game, a live NBA game, finished NHL and Premier League games, a bye week and team tabs, in light and dark themes](docs/preview.png)

- Shows every game state: before the game, live, final, bye week and no game scheduled.
- Live details for each sport: down and distance, possession and timeouts in football, bases, count and outs in baseball, shots in soccer and hockey, plus the last play and win probability.
- Several teams on one card, with tabs to switch between them. The card switches to a team that's playing on its own.
- Updates every 30 seconds during a game and every 5 minutes otherwise.
- Follows your Home Assistant theme in light and dark mode.
- A visual editor, so you don't need YAML.

> Scores, logos and schedules come from ESPN's public scoreboard. This project isn't affiliated with ESPN or any league.

---

## 1. Install the card

### Marketplace (recommended)

On Home Assistant 2026.11 and newer, go to **Settings → Marketplace**, select **Add from link**, enter `https://github.com/YounesN/sport-score-card`, then install **Sport Score Card** and reload your browser.

### HACS

Open **HACS → ⋮ → Custom repositories**, add `https://github.com/YounesN/sport-score-card` with type **Dashboard**, then search for **Sport Score Card**, download it and reload your browser.

### Manual

1. Download `sport-score-card.js` from the [latest release](https://github.com/YounesN/sport-score-card/releases/latest).
2. Copy it to `/config/www/sport-score-card.js`.
3. Go to **Settings → Dashboards → ⋮ → Resources → + Add resource**, enter `/local/sport-score-card.js`, and choose **JavaScript module**.
4. Reload your browser.

## 2. Add the card to a dashboard

Edit a dashboard, click **+ Add card**, search for **Sport Score Card**, then pick a league and type your team's abbreviation. Or add a **Manual** card with:

```yaml
type: custom:sport-score-card
league: nfl
team: DET
```

The abbreviation is the one ESPN uses, such as `DET`, `GB`, `LAL` or `ARS`. It's on the team's page on espn.com and in ESPN's scoreboards.

---

## Configuration

| Option | Default | Description |
| --- | --- | --- |
| `league` | | A league from the list below. |
| `team` | | The team's abbreviation, such as `DET`. |
| `teams` | | Several teams, shown as tabs. Use this instead of `league` and `team`. |
| `title` | the league | Text in the header. |
| `show_header` | `true` | Show the title and the status pill. |
| `home_side` | your team on the left | `left` or `right` puts the home team on that side. |
| `show_rank` | `true` | Show rankings, such as the college top 25. |
| `show_timeouts` | `true` | Show timeouts left in football. |
| `show_last_play` | `true` | Show the last play during a game. |
| `show_venue` | `true` | Show the stadium and city. |
| `show_odds` | `true` | Show the betting line and over/under before the game. |
| `follow_live` | `true` | With several teams, switch to one that's playing until you pick a tab. |

### Leagues

| `league` | League | `league` | League |
| --- | --- | --- | --- |
| `nfl` | NFL | `mls` | MLS |
| `ncaaf` | College football | `nwsl` | NWSL |
| `nba` | NBA | `epl` | Premier League |
| `wnba` | WNBA | `laliga` | LaLiga |
| `ncaam` | Men's college basketball | `bundesliga` | Bundesliga |
| `ncaaw` | Women's college basketball | `seriea` | Serie A |
| `mlb` | MLB | `ligue1` | Ligue 1 |
| `nhl` | NHL | `ucl` | Champions League |
| | | `uel` | Europa League |
| | | `ligamx` | Liga MX |

Any other league ESPN covers works too. Set `league` to its ESPN path, written as `sport/league`. For example, `soccer/ned.1` is the Eredivisie and `soccer/sco.1` is the Scottish Premiership.

### Several teams

```yaml
type: custom:sport-score-card
teams:
  - league: nfl
    team: DET
  - league: nhl
    team: DET
    name: Red Wings
  - league: epl
    team: TOT
```

Each team gets a tab with its logo, and a red dot marks a team that's playing now. `name` changes the text on a tab.

### What tapping does

- Tap a team's logo to open its page on ESPN.
- Tap anywhere else on the scoreboard to open the game on ESPN.

### What each sport shows

| Sport | Before the game | During the game | After the game |
| --- | --- | --- | --- |
| Football | Line, O/U, TV, venue | Down and distance, possession, timeouts, last play, win probability | Final score |
| Baseball | Line, O/U, TV, venue | Bases, count, outs, last play, win probability | Final score |
| Basketball | Line, O/U, TV, venue | TV, last play, win probability | Final score |
| Hockey | Line, O/U, TV, venue | Shots on goal, last play | Shots on goal |
| Soccer | Line, O/U, TV, venue | Shots (on target), last play | Shots (on target) |

The series score (for example *Series tied 2-2*) shows in every state when ESPN has one.

### Styling

The card follows your theme. To fine-tune it, set these CSS variables in your theme (or with [card-mod](https://github.com/thomasloven/lovelace-card-mod)):

| Variable | Default | Effect |
| --- | --- | --- |
| `--ssc-logo-size` | `64px` | Size of team logos |
| `--ssc-red` | `#ff3b30` | Live pill and clock color |
| `--ssc-accent` | theme primary color | Focus outlines |

---

## Troubleshooting

**The card says "No game" for your team.** Check the abbreviation against ESPN's. College teams use ESPN's short codes, such as `MICH` or `OSU`. In the off-season, the card shows the next game once it's on the schedule.

**The card says "Couldn't load scores".** Your browser couldn't reach `site.api.espn.com`. Ad blockers and some network filters block it.

**The card doesn't show up after installing.** Clear your browser cache or reload with the cache disabled. In the Home Assistant mobile app, use **Settings → Companion app → Debugging → Reset frontend cache**.

---

## Development

```bash
npm install
npm run build      # outputs dist/sport-score-card.js
npm run watch      # rebuild on change
npm run typecheck
NODE_USE_ENV_PROXY=1 node test/screenshot.cjs test/cases.json preview.png
```

The screenshot script renders the cards in `test/cases.json` with live data from ESPN. Add `--record` to save ESPN's answers to `test/recorded/`, and `--replay` to render from them later without a network.

## License

[MIT](LICENSE)
