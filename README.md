# D3Bot - **D**SA **D**iscord **D**ice Bot

A bot that makes it easy to roll skill checks for 5th edition Das Schwarze Auge (The dark eye).

# Usage Examples

## Normal Rolls

The bot allows normal dice rolls with comments and modifiers

| Input       | Example Output                   | Comment                                                                                                       |
| ----------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `1d6`       | @User <br>5 = 5                  | Rolls one six-sided die                                                                                       |
| `3d20`      | @User <br>3 + 12 + 9 = 24        | First number is the amount of dice, second the number of sides                                                |
| `!2d13`     | @User <br>1 + 13 = 14            | Prefixing with `!` is optional                                                                                |
| `3w20`      | @User <br>1 + 1 + 19 = 21        | You can use `d` as in dice or `w` as in Würfel (German for dice)                                              |
| `3D20 +1`   | @User <br>2 + 4 + 6 (+1) = 13    | You can add or subtract from the total.<br> **IMPORTANT:** this works different for skill checks (see below). |
| `!d20-1-2`  | @User <br>4 (-3) = 1             | Multiple modifiers are summed up.                                                                             |
| `3d6+3 Axt` | @User Axt<br>5 + 3 + 4 (+3) = 15 | You can add a comment at the end                                                                              |

Values have these limits, and the bot replies with the reason when one is exceeded:

| Value                              | Limit               |
| ---------------------------------- | ------------------- |
| Dice per roll                      | 100                 |
| Sides per die                      | 1 to 1000           |
| Number in a calculation            | 1000000             |
| Calculation before the comment     | 100 characters      |
| Attributes per check               | 10                  |
| Attribute, skill rating            | 100                 |
| Modifier, FP modifier              | -100 to +100        |
| Tries of a cumulative check        | 100                 |
| Time per try of a cumulative check | 1000                |
| Note                               | -1000000 to 1000000 |

A number followed by an operator and another number or die, such as `15 + 2d6`, is a calculation; `15 - Klettern` is an attribute check with a comment. Replies longer than Discord's 2000 characters come in several messages.

## Skill Checks

These are specific rolls for _Das Schwarze Auge_. A skill check consists of three twenty-sided dice, a skill rating and an optional modifier.

If you want to roll for Kraftakt (Body Control) and you have a Fertigkeitswert (skill rating) of 4, Belastung (Encumbrance) of 1 and Gewandtheit (Agility) of 12 and Konstitution (Constitution) of 14, you should type the following:

> 12,12,14 @ 4 - 1

```
@User
EEW:     11  11  13
Würfel:  15   8  16
FW 4     -4      -3 = -3 FP
Nicht bestanden
```

In this example you have failed the check. If you succeed, it also calculated the Qualitätsstufe (quality level).

```
@User
EEW:     11  11  13
Würfel:   4  10  14
FW 4            -1 = 3 FP
Bestanden mit QS 1
```

It also allows giving multiple modifiers which are summed up and automatically detects critical successes and botches. You can also pass a comment.

> ! 14 14 15 @ 10-1-2 Kraftakt

```
@User Kraftakt
EEW:     11  11  12
Würfel:   1   1  18
FW 10            -6 = 4 FP
Kritischer Erfolg! (QS 2)
```

or

```
@User Kraftakt
EEW:     11  11  12
Würfel:  20  20   1
FW 10    -9  -9      = -8 FP
Patzer!
```

If you have a special abilities like a skill specialization, you may want to modify the resulting skill points (`FP`).
This modifier needs to be added AFTER any general modifier.

> ! 14 14 15 @ 10 -3 +2FP Fertigkeitsspezialisierung

```
@User Fertigkeitsspezialisierung
EEW:     11  11  12
Würfel:   4   5  18
FW 10 +2         -6 = 6 FP
Bestanden mit QS 2
```

### Impossible checks

Impossible checks are detected automatically.

> !4 5 15 @ 12 -4

```
@User
EEW:      0   1   9
Probe nicht möglich
```

### Routine checks

Same applies to routine checks, but they can be forced by replying with **Force**

> ! 14 14 15 @ 17 -2

```
@User
Routineprobe: 9 FP = QS 3
```

> Force

```
@User
EEW:     12  12  13
Würfel:   5  18  16
FW 17        -6  -3 = 8 FP
Bestanden mit QS 3
```

You may prefix any skill check with _force_ or _f_ directly to force the roll.

> !force 14 14 15 @ 17 -2

```
@User
EEW:     12  12  13
Würfel:   5  18  16
FW 17        -6  -3 = 8 FP
Bestanden mit QS 3
```

### Retry and Repeat

Checks can be retried by replying **Retry** or repeated with **Repeat**. Retries are automatically modified with -1 on top of the previous modifier. Repeats will keep the initial modifier.
The reply has to start with the word, like **Force** above; a message that only contains it somewhere else is ignored.

> ! 14 14 15 @ 10-1-2 Kraftakt

```
@User Kraftakt
EEW:     11  11  12
Würfel:  20   1  18
FW 10    -9      -6 = -5 FP
Nicht bestanden
```

> Retry

```
@User Zweiter Versuch - Kraftakt
EEW:     10  10  11
Würfel:   6   9  16
FW 10            -5 = 5 FP
Bestanden mit QS 2
```

or

> Repeat

```
@User Zweite Probe - Kraftakt
EEW:     11  11  12
Würfel:   6   9  16
FW 10            -4 = 6 FP
Bestanden mit QS 2
```

### Fate Points / Schips

You can also reply with **Schips** followed by a three **Keep**/**k** or **Reroll**/**r**. This will decrease your number note called `Schips` by 1 and re-roll only the dice you marked with re-roll. This is not possible on critical successes or botches.

> ! 14 14 15 @ 10-1-2 Kraftakt

```
@User Kraftakt
EEW:     11  11  12
Würfel:  20   1  18
FW 10    -9      -6 = -5 FP
Nicht bestanden
```

> Schips rkr

or

> Schips Reroll Keep Reroll

```
@User 2 Schips verbleibend - Kraftakt
EEW:    11  11  12
Würfel:  3   1  15
FW 10           -3 = 7 FP
Bestanden mit QS 3
```

### Aptitude and Incompetent

If your character has aptitude in a certain skill, you may re-roll one die and keep the better result.
The bot supports this similarly to fate points.

> ! 14 14 15 @ 10-1-2 Kraftakt

```
@User Kraftakt
EEW:     11  11  12
Würfel:  20   1  18
FW 10    -9      -6 = -5 FP
Nicht bestanden
```

> Begabung 1

or

> Aptitude 1

```
@User Kraftakt
EEW:    11  11  12
Würfel:  3   1  18
FW 10           -6 = 4 FP
Bestanden mit QS 2
```

If your character is incompetent in a certain skill, your best die needs to be re-rolled.
This is interpreted as the lowest rolled number, using the lowest attribute value as a tiebreaker.

> ! 14 14 15 @ 10-1-2 Kraftakt

```
@User Kraftakt
EEW:     13  11  12
Würfel:   1   1  18
FW 10            -6 = 4 FP
Kritischer Erfolg! (QS 2)
```

> Unfähig

or

> Incompetent

```
@User Kraftakt
EEW:    13  11  12
Würfel:  1  20  18
FW 10       -9  -6 = -5 FP
Nicht bestanden
```

## Cumulative Checks

At the moment the bot only supports cumulative checks for one person that uses the same skill with the same base modifier throughout.

> !S5x5KR 12,12,12@2 Wildnisleben

```
@User

Runde  1: EEW  12  12  12  Würfel   7   7   3  FW2            = 2FP  QS1
Runde  2: EEW  12  12  12  Würfel  16  11  14  FW2  -4      -2=-4FP  Nicht bestanden
Runde  3: EEW  11  11  11  Würfel  12  20  11  FW2  -1  -9    =-8FP  Nicht bestanden
Runde  4: EEW  10  10  10  Würfel  11   4  11  FW2  -1      -1= 0FP  QS1
Runde  5: EEW  10  10  10  Würfel  16   1  12  FW2  -6      -2=-6FP  Nicht bestanden

Probe fehlgeschlagen nach 5 Runden (25KR)
```

Usage of fate points is not (yet) supported for cumulative checks.

## Generic Checks

These follow almost the same guidelines as skill checks but allow any number of attributes and don't support adding skill rating.
It shows the minimum needed skill rating to succeed after the arrow.

> 12,12 - 1

```
@User
EEW:    11  11
Würfel: 15   8
Nicht bestanden
```

```
@User
EEW:    11  11
Würfel:  4  10
Bestanden
```

It also allows giving multiple modifiers which are summed up and automatically detects critical successes and botches if you roll for 1 or 3 attributes.
You can also pass a comment.

> ! 14 14 15 -1-2 Kraftakt

```
@User Kraftakt
EEW:    11  11  12
Würfel:  1   1  18
Kritischer Erfolg!
```

or

```
@User Kraftakt
EEW:    11  11  12
Würfel: 20  20   1
Patzer!
```

> 17-4 Wuchtschlag II

```
@User Wuchtschlag II
EEW:    13
Würfel:  1 --> 3
Kritischer Erfolg!
```

```
@User Wuchtschlag II
EEW:    13
Würfel:  1 --> 18
Unbestätigter kritischer Erfolg
```

```
@User Wuchtschlag II
EEW:    13
Würfel: 20 --> 18
Patzer!
```

```
@User Wuchtschlag II
EEW:    13
Würfel: 20 --> 5
Unbestätigter Patzer
```

Impossible checks are detected automatically.

> 8 -3 -2 -4 Angst Schmerz WuchtschlagII

```
@User
EEW:     -1
Probe nicht möglich
```

You can also reply with **Schips** followed by a number of **Keep**/**k** or **Reroll**/**r**. This will decrease your number note called `Schips` by 1 and re-roll only the dice you marked with re-roll. This is not possible on critical successes or botches.

> 11-4 Parieren gegen Finte 2

```
@User Parieren gegen Finte 2
EEW:     7
Würfel: 17
Nicht bestanden
```

> Schips r

or

> Schips Reroll

```
@User 0 Schips verbleibend - Parieren gegen Finte 2
EEW:     7
Würfel:  5
Bestanden
```

## Attribute Check

No specific rolls are implemented yet. You can use the generic roll as a workaround.

## Close Combat

No specific rolls are implemented yet. You can use the generic roll as a workaround.

## Ranged Combat

No specific rolls are implemented yet. You can use the generic roll as a workaround.

## Regelwiki Integration

You can get links (and content) from https://ulisses-regelwiki.de by typing

> wiki [TITLE]

This will find the articles with similar titles (using `fuzzysearch`) and if it is a perfect match, load the content from the linked article to display it directly inline.

> wiki Wuchtschlag

```
@User
Wuchtschlag I-III (100%): http://ulisses-regelwiki.de/index.php/KSF_Wuchtschlag.html
**Wuchtschlag I-III**
(Basismanöver)
**Regel:**Die Attacke wird um 2 pro Stufe der Sonderfertigkeit erschwert. Bei Erfolg werden die Trefferpunkte um 2 pro Stufe der Sonderfertigkeit erhöht.
**Erschwernis:**–2/–4/–6
**Voraussetzungen:**Stufe I: KK 13; Stufe II: KK 15, Wuchtschlag I; Stufe III: KK 17, Wuchtschlag II
**Kampftechniken:**Hiebwaffen, Kettenwaffen, Raufen, Schwerter, Stangenwaffen, Zweihandhiebwaffen, Zweihandschwerter
**AP-Wert:**Stufe I/II/III: 15/20/25 Abenteuerpunkte
**Publikationen:**
Regelwerk, Seite 250
Der Rote Schlächter, Seite 60
```

> wiki Ignifaxius

```
Ignifaxius (100%): http://ulisses-regelwiki.de/index.php/ZS_Ignifaxius.html
Ignifaxius
**Probe:** MU/KL/CH
**Wirkung:** Aus den Fingern des Zaubernden schießt einen Flammenstrahl, der in gerader Linie sein Ziel trifft. Der Magier muss keine zusätzliche Aktion aufwenden,um nach dem Wirken des Zaubers zu treffen. Das Treffen ist in der Zauberdauer inbegriffen.
Das getroffene Ziel erleidet 2W6+(QS x 2) TrefferpunkteSchaden.
Der Flammenstrahl zählt als Fernkampfangriff mit einer Schusswaffe und kann entsprechend geblockt werden, und auch ein Ausweichen ist möglich. An Schilden erzeugt er Strukturschaden, wenn er auf sie trifft. Der Strahl trifft automatisch, wenn man sich nicht verteidigt.
Trifft der Flammenstrahl sein Ziel, werden die TP durch den RS des Ziels vermindert. Entflammbare Ziele werden bei 1-3 auf 1W6 angezündet und erleidet somit den Status Brennend auf kleiner Fläche.
**Zauberdauer:** 2 Aktionen
**AsP-Kosten:** 8 AsP (Kosten sind nicht modifizierbar)
**Reichweite:** 16 Schritt

[...]

**Publikationen:**
Regelwerk (3. überarbeiten. Aufl.), Seite 293
Aventurische Magie, Seite 157
Aventurische Magie 3 Bonusmaterial und Errata, Seite 10
```

> wiki igni

```
@User
Ignifaxius (80%): http://ulisses-regelwiki.de/index.php/ZS_Ignifaxius.html
Ignisphaero (80%): http://ulisses-regelwiki.de/index.php/ZS_Ignisphaero.html
```

## Numeric Notes

You can save a keyword-number combination

> note:note_id->42

> note_id is now 42

If the note already existed it will be updated

> note:note_id->+2

> note_id is now 44

> note:note_id->-2

> note_id is now 42

If you want to overwrite a note, you can use `=` instead of `->`

> note: note_id=1337

> note_id is now 1337

You can see all your notes as a list by writing `notes`

> notes

> note_id : 1337
> other : 1

You can delete notes with

> delete note note_id

> @User note_id war 1337 und wurde nun gelöscht.

## Hit Zones

You can generate a hit zone by using

> hitzone humanoid small

> @User - Ergebnis: 5
> Humanoid (klein): Kopf getroffen
> Wundeffekt ab KO/2 Schadenspunkte: Eine Stufe Betäubung

# Development

## Discord Token

If you don't have a token, [create a new app](https://discord.com/developers/applications) and activate the bot account for that app.
Use the token from the "Bot" section (NOT the client secret).

In the same "Bot" section, enable the **Message Content Intent** under _Privileged Gateway Intents_.
Without it the bot receives empty messages and won't react to any command.

Once you have a token, copy `mise.local.toml.example` to `mise.local.toml` (it is git-ignored) and add your token there.

```toml
[env]
DISCORD_TOKEN = "<YOUR TOKEN HERE>"
DATABASE_URL = "postgres://localhost/dsabot"
```

The bot needs PostgreSQL; it creates its tables and the `pg_trgm` extension on start.

mise exports it whenever it is active in the project (see below); a `.env` file is not read.

## How to add the bot to your discord server

Select your [application](https://discord.com/developers/applications) and go to the **OAuth2** in the list on the left.
Here you need to generate a URL that will allow you to add the bot to any of your servers.

To generate this URL, select _bot_ in the **SCOPES** section.
A new section **BOT PERMISSIONS** appears.
You need to select:

- _Send Messages_
- _Add Reactions_
- _Read Message History_
- _Mention Everyone_

Afterwards copy the URL from the **SCOPES** section (e.g. `https://discord.com/api/oauth2/authorize?client_id=YOUR-CLIENT-ID&permissions=206912&scope=bot`) and open it in a new tab.
Now you can add the bot to your server if you have the correct server permissions.

To interact with the bot, make sure it has permissions to read in the relevant channel, the script is running (see below) and you write `SUMMON`.
If everything works, the bot will respond with `I'm listening for rolls here!`.
The bot only works in server channels; direct messages are ignored.

## How to set up the development environment

The bot is written in TypeScript and runs on Node.js.
The project uses [mise](https://mise.jdx.dev/) to provide Node.js and pnpm in the pinned versions and the environment variables.
If you don't have mise yet, follow the [installation instructions](https://mise.jdx.dev/getting-started.html)
and [activate it in your shell](https://mise.jdx.dev/getting-started.html#activate-mise).

```sh-session
$ mise trust
$ mise install
```

`mise install` installs the tools pinned in `mise.toml` and then runs `pnpm install`.
Dependencies are added or updated with pnpm, e.g. `pnpm --filter @dsabot/app add <package>` or `pnpm update`.

The workspace has these packages:

- `packages/rules`: dice, checks and the texts of the answers, without Discord or a database
- `packages/db`: the PostgreSQL schema, its migrations in `packages/db/drizzle`, the `Store` interface with its PostgreSQL and in-memory implementations, and `@dsabot/db/testing` to start a test database
- `apps/dsabot`: the Discord bot
- `tools/regelwiki`: the scraper for the local copy of the regelwiki
- `tools/e2e`: the driver of the end-to-end test in Discord (`.github/workflows/e2e.yml`)

## Run the bot and other tasks

Common commands are defined as mise tasks (`mise tasks` lists them all):

```sh-session
$ mise run start      # run the bot
$ mise run test       # Vitest with coverage; the database tests need Docker
$ mise run lint       # Biome lint and format check (as in CI)
$ mise run fix        # apply Biome fixes and formatting
$ mise run typecheck  # tsc
```

## Change the database schema

Edit `packages/db/src/schema.ts`, then write the migration and commit it with the change:

```sh-session
$ mise run db:generate  # adds a migration to packages/db/drizzle
$ mise run db:check     # fails if the schema has changes without a migration, as in CI
```

The bot applies new migrations when it starts.

## Conversation snapshots

`apps/dsabot/test/conversations.ts` lists conversations with the dice each message draws.
The tests play them and compare the bot's answers with `apps/dsabot/test/__snapshots__/conversations.test.ts.snap`; conversations with notes, Schips, statistics or SUMMON/BEGONE also run on PostgreSQL.
When a change to an answer is intended, update the snapshots and review their diff:

```sh-session
$ pnpm exec vitest run -u apps/dsabot/test/conversations.test.ts
```

A message must draw exactly the dice listed for it; when a change draws more or fewer, adjust the dice in `conversations.ts`.

## Docker image

Every push to `main` builds the image `ghcr.io/fidge123/dsabot:1.<run number>` (`.github/workflows/image.yml`) and attests its provenance.
The container reads `DISCORD_TOKEN` and `DATABASE_URL` from its environment and migrates the database on start.
It runs read-only as uid 10001 and reports healthy while the bot is connected to Discord (`apps/dsabot/src/health.ts`).

```sh-session
$ docker build -t dsabot .
$ docker run --rm --read-only --tmpfs /tmp -e DISCORD_TOKEN=... -e DATABASE_URL=... dsabot
```

## Create local copy of regelwiki

With `DATABASE_URL` in `mise.local.toml`, run

```sh-session
$ mise run wiki             # pages the database already has are parsed from their stored copy
$ mise run wiki --refetch   # fetches every page again
```

The wiki has moved to `https://dsa.ulisses-regelwiki.de/` and changed its layout, so a crawl from the old address finds no pages (#92).
`REGELWIKI_BASE` sets the address; the stored URLs keep the old one until then.
