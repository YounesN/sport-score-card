# Sport Score Card

[![Open your Home Assistant instance and open this repository in the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=YounesN&repository=sport-score-card&category=plugin)

[![HACS Default](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://hacs.xyz)
[![Latest release](https://img.shields.io/github/v/release/YounesN/sport-score-card)](https://github.com/YounesN/sport-score-card/releases/latest)
[![HACS validation](https://github.com/YounesN/sport-score-card/actions/workflows/validate.yml/badge.svg)](https://github.com/YounesN/sport-score-card/actions/workflows/validate.yml)

A Home Assistant dashboard card that shows live scores for your teams in a clean, iOS-style design. Pick a league and a team, and the card does the rest. You don't need an integration, a sensor or an API key.

![Sport Score Card showing real games: an upcoming NFL game, a live NBA game, finished NHL and Premier League games, a bye week and team tabs, in light and dark themes](https://raw.githubusercontent.com/YounesN/sport-score-card/main/docs/preview.png)

- Shows every game state: before the game, live, final, bye week and no game scheduled.
- Live details for each sport: down and distance, possession and timeouts in football, bases, count and outs in baseball, shots in soccer and hockey, plus the last play and win probability.
- Several teams on one card, with tabs to switch between them. The card switches to a team that's playing on its own.
- Updates every 30 seconds during a game and every 5 minutes otherwise.
- Follows your Home Assistant theme in light and dark mode.
- A visual editor, so you don't need YAML.

> Scores, logos and schedules come from ESPN's public scoreboard. This project isn't affiliated with ESPN or any league.

---

## 1. Install the card

### Marketplace (Home Assistant 2026.11 and newer, recommended)

1. Go to **Settings → Marketplace** and search for **Sport Score Card**. Or select the **Open your Home Assistant instance** button at the top of this page to go straight to it.
2. Open **Sport Score Card** and select **Install**, then **Install** again.
3. Reload your browser. The Marketplace adds the card to your dashboard resources for you.

Updates appear in the Marketplace like any other.

<details>
<summary>Sport Score Card doesn't show up in the search</summary>

Add it from its GitHub link: in **Settings → Marketplace**, select **Add from link** in the upper-right corner, enter `YounesN/sport-score-card` under **GitHub link**, and select **Add**. If you're asked for a type, choose **Dashboard**. Adding from a link needs your GitHub account connected to the Marketplace.

</details>

### HACS (Home Assistant 2026.10 and older)

1. Open **HACS** and search for **Sport Score Card**.
2. Open it and select **Download**.
3. Reload your browser.

<details>
<summary>Sport Score Card doesn't show up in the search</summary>

Select **⋮ → Custom repositories**, enter `https://github.com/YounesN/sport-score-card`, choose the type **Dashboard**, and select **Add**. Then search again.

</details>

### Manual

1. Download `sport-score-card.js` from the [latest release](https://github.com/YounesN/sport-score-card/releases/latest).
2. Copy it to `/config/www/sport-score-card.js`.
3. Go to **Settings → Dashboards → ⋮ → Resources → + Add resource**, enter `/local/sport-score-card.js`, and choose **JavaScript module**.
4. Reload your browser.

## 2. Add the card to a dashboard

Edit a dashboard, click **+ Add card**, search for **Sport Score Card**, then pick a league and your team from the dropdowns. Or add a **Manual** card with:

```yaml
type: custom:sport-score-card
league: nfl
team: DET
```

In YAML, `team` is the abbreviation ESPN uses, such as `DET`, `GB`, `LAL` or `ARS`. The editor's team dropdown shows each team's abbreviation next to its name.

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
