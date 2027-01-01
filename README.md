# D3Bot - **D**SA **D**iscord **D**ice Bot

A bot that makes it easy to roll skill checks for 5th edition Das Schwarze Auge (The dark eye).

# Commands

The bot answers slash commands in the channels where it listens. Results come as normal messages that everyone in the channel sees, except for those about [private notes](#numeric-notes).

| Command                            | Does                                                   |
| ---------------------------------- | ------------------------------------------------------ |
| `/w`                               | Rolls dice.                                            |
| `/talent`, `/zauber`               | Rolls a skill check, or one for a spell or liturgy.    |
| `/eigenschaft`                     | Rolls an attribute check.                              |
| `/at`, `/fk`, `/pa`, `/aw`         | Rolls an attack, a ranged attack, a parry or a dodge.  |
| `/sammelprobe`                     | Rolls a cumulative check.                              |
| `/schips`, `/begabung`, `/unfähig` | Rerolls dice of your last check.                       |
| `/schipsstand`                     | Shows the Schips left; admins change them.             |
| `/retry`, `/repeat`                | Rolls your last check again.                           |
| `/trefferzone`                     | Rolls a hit zone.                                      |
| `/wiki`                            | Searches the regelwiki and suggests its titles.        |
| `/notiz zeigen`, `löschen`         | Shows [notes](#numeric-notes) by name or deletes one.  |
| `/notiz setzen`, `ändern`          | `setzen` writes a note, `ändern` adds to its value.    |
| `/stats`                           | Shows the statistics of the dice rolled on the server. |
| `/help`                            | Links to the [helper website](#helper-website).        |
| `/summon`, `/begone`               | Makes the bot listen in a channel or leave it.         |

Only server admins can use `/summon` and `/begone`, unless they allow others in the server settings under _Integrations_.
Most commands can also be [typed as text](#text-commands).

## Normal Rolls

`/w` rolls dice, with modifiers and a comment in its option `wurf`:

| `wurf`      | Example Output                                    | Comment                                                                                                       |
| ----------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `1d6`       | @User<br>1d6: [4]<br>Ergebnis: **4**              | Rolls one six-sided die                                                                                       |
| `3d20`      | @User<br>3d20: [5 + 19 + 3]<br>Ergebnis: **27**   | First number is the amount of dice, second the number of sides                                                |
| `3w20`      | @User<br>3d20: [8 + 19 + 18]<br>Ergebnis: **45**  | You can use `d` as in dice or `w` as in Würfel (German for dice)                                              |
| `3D20 +1`   | @User<br>3d20: [8 + 10 + 4]<br>Ergebnis: **23**   | You can add or subtract from the total.<br> **IMPORTANT:** this works different for skill checks (see below). |
| `d20-1-2`   | @User<br>1d20: [20]<br>Ergebnis: **17**           | Multiple modifiers are summed up.                                                                             |
| `3d6+3 Axt` | @User Axt<br>3d6: [5 + 1 + 4]<br>Ergebnis: **13** | You can add a comment at the end                                                                              |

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
| Schips left                        | 0 to 99             |

Replies longer than Discord's 2000 characters come in several messages.

## Skill Checks

These are specific rolls for _Das Schwarze Auge_. A skill check consists of three twenty-sided dice, a skill rating and a modifier, which is 0 for an ordinary check.

If you want to roll for Kraftakt (Body Control) and you have a Fertigkeitswert (skill rating) of 4, Belastung (Encumbrance) of 1 and Gewandtheit (Agility) of 12 and Konstitution (Constitution) of 14, use the following:

> /talent eigenschaften:12,12,14 fw:4 modifikator:-1

```
@User
EEW:      11  11  13
Würfel:   15   8  16
FW 4      -4      -3 = -3 FP
Nicht bestanden
```

In this example you have failed the check. If you succeed, it also calculated the Qualitätsstufe (quality level).

```
@User
EEW:      11  11  13
Würfel:    4  10  14
FW 4              -1 = 3 FP
Bestanden mit QS 1
```

Critical successes and botches are detected automatically. You can also pass a comment.
A critical success always passes. What else it does depends on the skill, so the bot shows the usual quality level.

> /talent eigenschaften:14 14 15 fw:10 modifikator:-3 kommentar:Kraftakt

```
@User Kraftakt
EEW:      11  11  12
Würfel:    1   1  18
FW 10             -6 = 4 FP
Kritischer Erfolg! Bestanden mit QS 2
```

or

```
@User Kraftakt
EEW:      11  11  12
Würfel:   20  20   1
FW 10     -9  -9     = -8 FP
Patzer!
```

A skill specialization raises the skill rating, so add its 2 points to `fw`.
Some special abilities give additional skill points (`FP`) once a check has succeeded. That is the option `fp-modifikator`.

> /talent eigenschaften:14 14 15 fw:10 modifikator:-3 fp-modifikator:1 kommentar:Sonderfertigkeit

```
@User Sonderfertigkeit
EEW:      11  11  12
Würfel:    4   5  18
FW 10             -6 = 4 FP + 1 = 5 FP
Bestanden mit QS 2
```

They do not turn a failure into a success:

```
@User Sonderfertigkeit
EEW:      11  11  12
Würfel:   15  20  12
FW 10     -4  -9     = -3 FP
Nicht bestanden
(+ 1 FP nur bei gelungener Probe)
```

### Impossible checks

Impossible checks are detected automatically.

> /talent eigenschaften:4 5 15 fw:12 modifikator:-4

```
@User
EEW:   0   1  11
Probe nicht möglich
```

### Routine checks

Same applies to routine checks with `/talent`. Their dice are only rolled when you press the **Force** button under the result.

> /talent eigenschaften:14 14 15 fw:17 modifikator:-2

```
@User
Routineprobe: 9 FP = QS 3
```

After pressing **Force**:

```
@User
EEW:      12  12  13
Würfel:    5  18  16
FW 17         -6  -3 = 8 FP
Bestanden mit QS 3
```

With the option `erzwingen` the dice are rolled right away. `/zauber` always rolls them, because there are no routine checks for spells and liturgies.

> /talent eigenschaften:14 14 15 fw:17 modifikator:-2 erzwingen:True

```
@User
EEW:      12  12  13
Würfel:    5  18  16
FW 17         -6  -3 = 8 FP
Bestanden mit QS 3
```

### Retry and Repeat

`/retry` rolls your last check on the server again with -1 on top of its modifier, `/repeat` with the same modifier.

> /talent eigenschaften:14 14 15 fw:10 modifikator:-3 kommentar:Kraftakt

```
@User Kraftakt
EEW:      11  11  12
Würfel:   20   1  18
FW 10     -9      -6 = -5 FP
Nicht bestanden
```

> /retry

```
@User Kraftakt
EEW:      10  10  11
Würfel:    6   9  16
FW 10             -5 = 5 FP
Bestanden mit QS 2
```

or

> /repeat

```
@User Kraftakt
EEW:      11  11  12
Würfel:    6   9  16
FW 10             -4 = 6 FP
Bestanden mit QS 2
```

### Fate Points / Schips

`/schips` takes a **k** (keep) or an **r** (reroll) for each die. This uses one of your Schips and re-rolls only the dice you marked with **r**. This is not possible on botches, routine checks or impossible checks.
You start with 3 Schips on each server; when none is left, the bot answers `Keine Schips übrig!`.
`/schipsstand zeigen` shows how many are left. Players can only spend Schips: only admins, the members with the Administrator permission, can set them with `/schipsstand setzen` or add and remove some with `/schipsstand ändern`, for others with the option `spieler`.

A failed check has a **Schips** button, which opens a form with the dice above their EEW already selected.

Only the person who rolled can use the buttons, and only under their last check on the server.

> /talent eigenschaften:14 14 15 fw:10 modifikator:-3 kommentar:Kraftakt

```
@User Kraftakt
EEW:      11  11  12
Würfel:   20   1  18
FW 10     -9      -6 = -5 FP
Nicht bestanden
```

> /schips würfel:rkr

```
@User Kraftakt
EEW:      11  11  12
Würfel:    3   1  15
FW 10             -3 = 7 FP
Bestanden mit QS 3
```

### Aptitude and Incompetent

If your character has aptitude in a certain skill, you may re-roll one die and keep the better result.

> /talent eigenschaften:14 14 15 fw:10 modifikator:-3 kommentar:Kraftakt

```
@User Kraftakt
EEW:      11  11  12
Würfel:   20   1  18
FW 10     -9      -6 = -5 FP
Nicht bestanden
```

> /begabung würfel:1

```
@User Kraftakt
EEW:      11  11  12
Würfel:    3   1  18
FW 10             -6 = 4 FP
Bestanden mit QS 2
```

If your character is incompetent in a certain skill, your best die needs to be re-rolled.
This is interpreted as the lowest rolled number, using the lowest attribute value as a tiebreaker.

> /talent eigenschaften:14 14 15 fw:10 modifikator:-3 kommentar:Kraftakt

```
@User Kraftakt
EEW:      11  11  12
Würfel:    1   1  18
FW 10             -6 = 4 FP
Kritischer Erfolg! Bestanden mit QS 2
```

> /unfähig

```
@User Kraftakt
EEW:      11  11  12
Würfel:   20   1  18
FW 10     -9      -6 = -5 FP
Nicht bestanden
```

## Cumulative Checks

At the moment the bot only supports cumulative checks for one person that uses the same skill with the same base modifier throughout.

> /sammelprobe versuche:5 zeit:5 einheit:KR eigenschaften:12,12,12 fw:2 kommentar:Wildnisleben

```
@User Wildnisleben
Runde  1: EEW  12  12  12  Würfel   7   7   3  FW2            = 2FP  QS1
Runde  2: EEW  12  12  12  Würfel  16  11  14  FW2  -4      -2=-4FP  Nicht bestanden
Runde  3: EEW  11  11  11  Würfel  12  20  11  FW2  -1  -9    =-8FP  Nicht bestanden
Runde  4: EEW  10  10  10  Würfel  11   4  11  FW2  -1      -1= 0FP  QS1
Runde  5: EEW  10  10  10  Würfel  16   1  12  FW2  -6      -2=-6FP  Nicht bestanden

Probe fehlgeschlagen nach 5 Runden (25KR)
```

A critical success doubles the quality level of its round and ends the penalties of earlier failures.

Usage of fate points is not (yet) supported for cumulative checks.

## Attribute Checks, Attacks and Defenses

`/eigenschaft` rolls against a single value. `/at` (Attacke), `/fk` (Fernkampf), `/pa` (Parade) and `/aw` (Ausweichen) do the same and name the roll in the answer.
A 1 or a 20 is confirmed with a second roll, which is shown after the arrow.

> /at wert:17 modifikator:-4 kommentar:Wuchtschlag II

```
@User Attacke Wuchtschlag II
EEW:     13
Würfel:   1 --> 3
Kritischer Erfolg!
```

> Verteidigung des Gegners halbiert, TP verdoppelt

```
@User Attacke Wuchtschlag II
EEW:     13
Würfel:   1 --> 18
Unbestätigter kritischer Erfolg
```

> Verteidigung des Gegners halbiert

```
@User Attacke Wuchtschlag II
EEW:     13
Würfel:  20 --> 18
Patzer!
```

> 1W6+2 SP

```
@User Attacke Wuchtschlag II
EEW:     13
Würfel:  20 --> 5
Unbestätigter Patzer
```

Impossible checks are detected automatically.

> /at wert:8 modifikator:-9 kommentar:Angst Schmerz WuchtschlagII

```
@User Attacke Angst Schmerz WuchtschlagII
EEW:  -1
Probe nicht möglich
```

`/schips` works here too, with a single mark.

> /pa wert:11 modifikator:-4 kommentar:gegen Finte 2

```
@User Parade gegen Finte 2
EEW:      7
Würfel:  17
Nicht bestanden
```

> /schips würfel:r

```
@User Parade gegen Finte 2
EEW:      7
Würfel:   5
Bestanden
```

### Combat Tables

Below a critical success or botch, `/at`, `/fk`, `/pa` and `/aw` show its effect by the basic rules.
For confirmed ones the bot also rolls on the tables of the optional rules, for groups that use them instead: 2W6 for the result, then 1W20 if the result has a table of its own.

> /at wert:17 modifikator:-4

```
@User Attacke
EEW:     13
Würfel:   1 --> 3
Kritischer Erfolg!
```

> Verteidigung des Gegners halbiert, TP verdoppelt
> Optional 2W6: [4 + 6] = **10 Aus dem Gleichgewicht gebracht**
> 1W20: [13]
> …

`/pa` has the options `schild` and `fernkampf`, `/aw` only `fernkampf`: with a shield and against a ranged attack other tables apply.
The tables come from the [local copy of the regelwiki](#create-local-copy-of-regelwiki); without it the bot shows only the basic effect.
Text commands and `/eigenschaft` show no effect, as the bot does not know what they are for.

## Regelwiki Integration

`/wiki` gives you links (and content) from the local copy of https://dsa.ulisses-regelwiki.de.

The bot lists the articles whose titles are most similar to the search, using the trigram similarity of PostgreSQL, with how well each matches.
When no title matches at least 60%, it also searches the texts of the articles.
When the best match is above 80%, the bot also shows that article, in several messages if it is longer than Discord allows.

> /wiki suche:Wuchtschlag

```
@User
Wuchtschlag I-III (100%): <https://dsa.ulisses-regelwiki.de/KSF_Wuchtschlag.html>
```

```
**Wuchtschlag I-III**
(Basismanöver)
**Regel:** Die Attacke wird um -2 pro Stufe der Sonderfertigkeit erschwert. …
**Voraussetzungen:** Stufe I: KK 13; Stufe II: KK 15, Wuchtschlag I; Stufe III: KK 17, Wuchtschlag II
…
```

> /wiki suche:igni

```
@User
Ignifaxius (80%): <https://dsa.ulisses-regelwiki.de/zauber.html?zauber=Ignifaxius>
Ignisphaero (80%): <https://dsa.ulisses-regelwiki.de/zauber.html?zauber=Ignisphaero>
```

## Numeric Notes

A note is a number with a name. `/notiz ändern` adds to it, or creates it if there is none:

> /notiz ändern name:LeP wert:42

> @User LeP (Gruppe) ist jetzt 42.

> /notiz ändern name:LeP wert:-2

> @User LeP (Gruppe) ist jetzt 40.

`/notiz setzen` overwrites the value:

> /notiz setzen name:LeP wert:30

> @User LeP (Gruppe) ist jetzt 30.

The option `art` decides who may see and change a note:

| `art`        | Seen by              | Changed and deleted by |
| ------------ | -------------------- | ---------------------- |
| `Gruppe`     | everyone             | everyone               |
| `Öffentlich` | everyone             | its owner and admins   |
| `Privat`     | its owner and admins | its owner and admins   |

Public and private notes belong to the user who creates them, so everyone can have their own `LeP` besides the one of the group.
Without `art`, a command means your own note with that name if you have one, else the group note. `art:Gruppe` always means the group note.
`art:Öffentlich` or `art:Privat` switches your own note with that name if you have one, so everyone sees the value of a private note that becomes public. A note cannot move between the group and an owner.
While you type a name, Discord suggests the notes that you may change, with their owner. Picking one always means exactly that note; this is also how admins, the members with the Administrator permission, change the notes of others.

`/notiz zeigen suche:LeP` shows up to 20 notes with `LeP` in their name, and `/notiz löschen` deletes one that you pick from the suggestions. The [helper website](#helper-website) lists all notes.
Private notes work with `/notiz` in Discord, with answers that nobody else sees, and in the list on the website. Commands sent from the website neither show nor change them, as everyone in the channel sees their answers.
Names have up to 100 characters and consist of letters, digits, `_`, `#` and `.`; other characters become `_`.

## Hit Zones

> /trefferzone art:Humanoid größe:klein

> @User - Ergebnis: 5
> Humanoid (klein): Kopf getroffen
> Wundeffekt ab KO/2 Schadenspunkte: Eine Stufe Betäubung

## Text Commands

These messages do the same as the slash commands. Upper and lower case make no difference. Notes have only slash commands.

| Text                                    | Slash command                                                                            |
| --------------------------------------- | ---------------------------------------------------------------------------------------- |
| `3d6+3 Axt`                             | `/w wurf:3d6+3 Axt`                                                                      |
| `17-4 Attacke Wuchtschlag II`           | `/at wert:17 modifikator:-4 kommentar:Wuchtschlag II`                                    |
| `12,12,14 @ 4 -1 +2FP Kraftakt`         | `/talent eigenschaften:12,12,14 fw:4 modifikator:-1 fp-modifikator:2 kommentar:Kraftakt` |
| `force 14 14 15 @ 17 -2`                | `/talent eigenschaften:14 14 15 fw:17 modifikator:-2 erzwingen:True`                     |
| `S5x5KR 12,12,12 @ 2`                   | `/sammelprobe versuche:5 zeit:5 einheit:KR eigenschaften:12,12,12 fw:2`                  |
| `schips rkr`, `schips reroll keep keep` | `/schips würfel:rkr`, `/schips würfel:rkk`                                               |
| `schips`                                | `/schipsstand zeigen`                                                                    |
| `begabung 1`, `unfähig`                 | `/begabung würfel:1`, `/unfähig`                                                         |
| `retry`, `repeat`                       | `/retry`, `/repeat`                                                                      |
| `force`                                 | only the **Force** button                                                                |
| `hitzone humanoid klein`                | `/trefferzone art:Humanoid größe:klein`                                                  |
| `wiki Wuchtschlag`                      | `/wiki suche:Wuchtschlag`                                                                |
| `stats`, `help`                         | `/stats`, `/help`                                                                        |

Several modifiers such as `-1-2` are summed up; an FP modifier comes after them.
`retry`, `repeat` and `force` have to be at the start of the message.
A number followed by `*`, `/` or a die, such as `15 + 2d6`, is a calculation; `15 + 2` and `15 - Klettern` are attribute checks.
Text can also roll two to ten attributes at once without a skill rating, such as `12,12 -1`.

## Helper Website

https://dsa.flori-richter.de writes the slash commands for the bot, to copy them into Discord.
After logging in with Discord, you can pick a channel where the bot listens, on a server you are a member of, and send a command there with **Senden** instead of copying it.
The bot runs it as if you had used it there and quotes the command above its answer.
It ignores the command if you may not write in the channel, or if you send a second one there within two seconds or the channel's slowmode.

The website also lists the notes of the server of that channel. You can add, change and delete them there without a message in Discord, with the same rules for who may see and change a note.
Every member of the server can do this, even without access to the channel.
Changing or deleting a note is refused if it has changed since you loaded it. After loading the notes again, a button restores the changes you have not saved. They are discarded when you save any note, choose a channel on another server or log out.
It checks with Discord that you are still a member and whether you are an admin; changes there take up to a minute to apply.

Threads are not supported, and a server you join after logging in shows up when you log in again.

# Development

## Discord Token

If you don't have a token, [create a new app](https://discord.com/developers/applications) and activate the bot account for that app.
Use the token from the "Bot" section (NOT the client secret).

In the same "Bot" section, enable the **Message Content Intent** under _Privileged Gateway Intents_.
Without it Discord refuses the connection and the bot stops.

Once you have a token, copy `mise.local.toml.example` to `mise.local.toml` (it is git-ignored) and add your token there.

```toml
[env]
DISCORD_TOKEN = "<YOUR TOKEN HERE>"
DATABASE_URL = "postgres://localhost/dsabot"
```

The bot needs PostgreSQL; it creates its tables and the `pg_trgm` extension on start.

mise exports it whenever it is active in the project (see below); a `.env` file is not read.

The helper website also needs `DATABASE_URL` and `DISCORD_TOKEN`, for the names of the channels and the rights of members, and for the login with Discord:

- `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` from the **OAuth2** section of the app
- the redirect `<website>/auth/callback` added under _Redirects_ in the same section, e.g. `http://localhost:5173/auth/callback` for `mise run web:dev`
- `ORIGIN`, the website's address, e.g. `https://dsa.flori-richter.de`; not needed for `mise run web:dev`

Commands sent from the website reach the bot through PostgreSQL's `NOTIFY`, so both need the same database, and after an update the bot must have started once before the website, as it updates the tables.

## How to add the bot to your discord server

Select your [application](https://discord.com/developers/applications) and go to the **OAuth2** in the list on the left.
Here you need to generate a URL that will allow you to add the bot to any of your servers.

To generate this URL, select _bot_ and _applications.commands_ in the **SCOPES** section.
A new section **BOT PERMISSIONS** appears.
You need to select:

- _View Channels_
- _Send Messages_
- _Send Messages in Threads_

Afterwards copy the URL from the **SCOPES** section (e.g. `https://discord.com/api/oauth2/authorize?client_id=YOUR-CLIENT-ID&permissions=274877910016&scope=bot+applications.commands`) and open it in a new tab.
Now you can add the bot to your server if you have the correct server permissions.

To interact with the bot, make sure it has permissions to read and write in the relevant channel, the script is running (see below) and a server admin uses `/summon` there.
The bot responds with `I'm listening for rolls here!`. `/begone` makes it leave again.
The bot registers its slash commands on start.
It only works in server channels; direct messages are ignored.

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

- `packages/rules`: dice, checks, hit zones and the texts of their results, without Discord or a database
- `packages/db`: the PostgreSQL schema, its migrations in `packages/db/drizzle`, the `Store` interface with its PostgreSQL and in-memory implementations, the rules for who may see and change a note, the website's sessions and commands, and `@dsabot/db/testing` to start a test database
- `apps/dsabot`: the Discord bot
- `apps/web`: the helper website at https://dsa.flori-richter.de, a SvelteKit app that writes the slash commands for the bot and sends them to it
- `tools/regelwiki`: the scraper for the local copy of the regelwiki
- `tools/e2e`: the driver of the end-to-end test of the bot and the website in Discord (`.github/workflows/e2e.yml`)

## Run the bot and other tasks

Common commands are defined as mise tasks (`mise tasks` lists them all):

```sh-session
$ mise run start      # run the bot
$ mise run test       # Vitest with coverage; the database tests need Docker
$ mise run lint       # Biome lint and format check (as in CI)
$ mise run fix        # apply Biome fixes and formatting
$ mise run typecheck  # tsc and svelte-check
$ mise run web:dev    # the helper website with hot reload
$ mise run web:build  # the helper website into apps/web/build
```

## Change the database schema

Edit `packages/db/src/schema.ts`, then write the migration and commit it with the change:

```sh-session
$ mise run db:generate  # adds a migration to packages/db/drizzle
$ mise run db:check     # fails if the schema has changes without a migration, as in CI
```

The tests compare the migrated database with `packages/db/test/schema.sql`; update the file and review its diff:

```sh-session
$ pnpm exec vitest run packages/db/test/schema.test.ts -u
```

The bot applies new migrations when it starts.

## Conversation snapshots

`apps/dsabot/test/conversations.ts` lists conversations with the dice each message draws.
Besides the README examples as text commands, each conversation adds something no other one has: code only it runs or a reply only it shows, as its group name says.
The tests play them and compare the bot's answers with `apps/dsabot/test/__snapshots__/conversations.test.ts.snap`; conversations with Schips or statistics also run on PostgreSQL.
When a change to an answer is intended, update the snapshots and review their diff:

```sh-session
$ pnpm exec vitest run apps/dsabot/test/conversations.test.ts -u
```

A message must draw exactly the dice listed for it; when a change draws more or fewer, adjust the dice in `conversations.ts`.

## Docker image

A push to `main` that changes what is in the image builds `ghcr.io/fidge123/dsabot:1.<run number>` (`.github/workflows/image.yml`), attests its provenance and starts the workflow in `Fidge123/nix` that opens a pull request for it.
Changes to docs, tests or workflows alone do not; the workflow can also be started by hand.
The container reads `DISCORD_TOKEN` and `DATABASE_URL` from its environment and migrates the database on start.
It runs read-only as uid 10001 and reports healthy while the bot is connected to Discord (`apps/dsabot/src/health.ts`).

```sh-session
$ docker build -t dsabot .
$ docker run --rm --read-only --tmpfs /tmp -e DISCORD_TOKEN=... -e DATABASE_URL=... dsabot
```

The image also holds the regelwiki crawl as a second command, `node dist/regelwiki.js` (see below),
and the helper website as a third, `node web/index.js`, which listens on port 3000 (`PORT` changes it).
The image's health check is the bot's, so the website's service needs its own.

```sh-session
$ docker run --rm --read-only --tmpfs /tmp -p 3000:3000 -e DATABASE_URL=... -e DISCORD_TOKEN=... \
    -e DISCORD_CLIENT_ID=... -e DISCORD_CLIENT_SECRET=... -e ORIGIN=... dsabot node web/index.js
```

## Create local copy of regelwiki

With `DATABASE_URL` in `mise.local.toml`, run

```sh-session
$ mise run wiki
```

The crawl reads the pages of the wiki's `sitemap.xml` and the dynamic pages they link to, such as `zauber.html?zauber=Ignifaxius`, and skips Wege der Vereinigungen (18+) and the demo pages of the site's template.
The wiki finds a dynamic page whatever the case, accents or trailing spaces of its query, so links that differ only there count as one page, under the spelling the crawl finds first.
`regelwiki` holds each page as the last crawl saw it; `regelwiki_version` keeps the main block of every text a page had.
A page's text is compared without whitespace, so a page that changed only in markup or spacing gets no new version but replaces the HTML of its latest one; a version stored with the hash of an older crawler gets the current hash instead of a new version.
Pages a crawl no longer finds get `removed_at` and drop out of the bot's search, unless a stored page failed in that crawl after being seen in the last 40 days.
The crawl also fills typed tables with the game data of each page, read from its main block; entries are keyed by the URL of their page unless noted:

- `publikation`: the books a page names in lines such as `Regelwerk, Seite 12`
- `zauber` (spells, rituals, cantrips and magical actions such as curses and elven songs) and `liturgie` (liturgies, ceremonies and blessings), keyed by `art` and name, with their extensions in `zaubererweiterung` and `liturgieerweiterung`
- `talent`, `kampftechnik`, `gift`, `krankheit`, `elixier` and `pflanze` (Herbarium plants), keyed by name
- `rauschmittel` (intoxicants) and `pflanzenzubereitung` (plant-based aids, whose effect is usually part of `beschreibung`, and the effects of preserved plants)
- `waffe` and `ruestung` (with helmets and armour parts); a page with several variants gives the first
- `ausruestung` (equipment, equipment packs, ammunition and accessories for weapons and armour), with a row in `gegenstand` for each item in the page's table
- `artefakt` (artefacts and talismans), `buch` (books) and `material`; `materialverwendung` holds what a material does when used for weapons, armour, artefacts, golems or alchemy
- `sonderfertigkeit` (profane, magical, karmal and animal special abilities). Over 300 names have several pages, usually one of them without `kategorie`, so prefer the row that has one; `traditionsgegenstand` names the item an ability belongs to, such as `Magierstab`
- `vorteil` (advantages and disadvantages)
- `kreatur` (the Bestiarium, where several pages share a name), with its attacks (`kreaturangriff`) and what a knowledge check reveals per QS (`kreaturkunde`); a page with several variants gives the numbers and attacks of the first, and `werte` keeps the stat lines as written
- `wurftabelle` (botch and critical success tables), with their results (`wurfergebnis`): the 2W6 table and the 1W20 tables that detail a result

Costs are split into a base, a cost per interval (`8 AsP + 4 AsP pro 5 Minuten`) and a permanent part (`32 KaP, davon 8 permanent`).
A value that does not parse, such as costs that depend on size (`8 AsP bzw. 16 AsP`), is stored as `null` and listed in the report with its text when its page is new or changed; most such columns have a text column that keeps the original, but for some, such as weapons, armour and plants, only the page body does.
An AP value with several costs, a Stufe given as QS and creature stats without a number (`wie Geweihte`) become `null` without being listed.
The report also lists every value whose text changed (bold marks and spacing alone do not count), under the name of its field in `schema.ts` (`aspKostenText` for `asp_kosten_text`), and the rows of tables such as `publikation` or `kreaturangriff` that changed.
Entries are kept when their page is removed or turns blank.
A page has at most one entry: when the page is renamed, its entry gets the new name; when it moves to another table or is no longer recognised, its old entry is deleted, and the report lists that as a change of "Tabelle".
Entries keyed by name keep their `id` when their URL changes; for those keyed by URL a moved page adds a new entry, and the report lists the page as removed and new.
`mise run wiki -- --reparse` refills these tables from the stored versions without fetching anything; where several pages share a name, the one seen last gets the entry.
Run it after a change of the parser and read the changed values in its report: they show what the change does to the real pages.
Node's `fetch` ignores `HTTPS_PROXY` unless `NODE_USE_ENV_PROXY=1` is set.

Every 500 pages the crawl prints how many pages it has visited and how many are new, changed or failed so far.
At the end it prints its report: new, changed, removed and failed pages and the changed values.
With `REGELWIKI_REPORT_CHANNEL` set to the ID of a channel, it also posts the report there, with at most 25 lines per section, with `DISCORD_TOKEN`, through Discord's REST API, without logging in like the bot, so a running bot is not disturbed.
It exits non-zero when the crawl itself fails, such as when the sitemap cannot be read; failed pages alone do not fail it, they are in the report.

On the server, a monthly systemd timer runs the crawl from the bot's image as the service `regelwiki` of the dsabot stack, with the bot's env file and confinement (`Fidge123/nix`, `stacks/dsabot/compose.yaml` and `modules/services/dsabot.nix`).
A full crawl takes over two hours and peaks at about 120 MiB; the stack gives it 256 MiB, as the bot.
To run it by hand on the server, or anywhere else with the image:

```sh-session
$ sudo systemctl start dsabot-regelwiki.service
$ docker run --rm --read-only --cap-drop ALL --tmpfs /tmp -e DATABASE_URL=... -e DISCORD_TOKEN=... -e REGELWIKI_REPORT_CHANNEL=... dsabot node dist/regelwiki.js
```

New tables and parser changes take effect with the next crawl; to fill them right after a deployment, run the second command once with `--reparse`.

The bot needs the permissions to view and send messages in the report's channel.

### History from the Internet Archive

After a crawl, `mise run wiki -- --wayback` adds the older versions of each page from the Internet Archive to `regelwiki_version`, with `source = 'wayback'` and the archived URL in `original_url`.
It runs from a workstation; Claude's cloud sessions cannot reach `web.archive.org`.

It lists the archive's captures of `ulisses-regelwiki.de/` (with the old `index.php/` pages) and `dsa.ulisses-regelwiki.de/` once and keeps them in `regelwiki-captures.json` in the current directory; delete the file to list them again.
The live site's redirects are kept in `regelwiki-redirects.json`, so a resumed import does not ask for them again.
Each capture is matched to a page by its path and query (`zauber.html?zauber=Ignifaxius`), by where the live site redirects its old address, or, for an `index.php/ZS_Ignifaxius.html` page that became dynamic, by the name after the prefix.
Per page it fetches the first and last capture before the first crawl and splits the range between captures of different text until each change lies between two neighbouring captures; a text that changed and changed back in between is missed.
A version's `seen_from` is the first capture with its text, `changed_after` the last capture with the previous one.
When the last archived text is the first crawled one, that crawled version moves back to the capture where the text first appeared and keeps its HTML.
It makes one request a second and waits longer when the archive answers 429; a page it has imported is skipped when it runs again.
It requests the archive through `node:https`, because the archive blocks Node's `fetch` as bot traffic.

`mise run wiki -- --wayback Ignifaxius` imports only the pages with that title, as a quick trial; it skips the live site's redirects, so it misses the old addresses of a static page that moved.

Its report lists the archived URLs without a page, the changes at a switch between the site's addresses, which may come from the relaunch rather than the rules and need a check by hand, the captures it could not read, and per page the number of captures, the first one and the widest gap between two, followed by the pages without any capture.
