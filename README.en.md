Deskling is built on [qianyiai/KuroCat](https://github.com/qianyiai/KuroCat). Thank you to the upstream contributors for the pet engine, input reactions and native window integrations. The upstream Git history, copyright notice and MIT license are preserved.

<p align="center"><img src="docs/media/readme/deskling-banner.svg" width="100%" alt="Deskling — a little company for every keystroke"></p>

<h1 align="center">A little company. A better desk day.</h1>
<p align="center">A companion that joins your typing, takes a break with you,<br><strong>and remembers the small things that make a workday feel better.</strong></p>

<p align="center">
  <a href="https://github.com/AEcru/Deskling/releases/latest"><strong>Download for Windows</strong></a> &nbsp; / &nbsp;
  <a href="https://gitee.com/aecru/deskling/releases"><strong>Gitee mirror</strong></a> &nbsp; / &nbsp;
  <a href="README.md">简体中文</a> · <strong>English</strong>
</p>
<p align="center">
  <a href="LICENSE"><img src="docs/media/readme/license.svg" height="28" alt="MIT license"></a>
  <a href="#download-and-start"><img src="docs/media/readme/windows.svg" height="28" alt="Windows verified"></a>
  <a href="#build-and-contribute"><img src="docs/media/readme/stack.svg" height="28" alt="Tauri 2 / Rust / TypeScript"></a>
  <a href="#find-your-settings"><img src="docs/media/readme/languages.svg" height="28" alt="9 interface languages"></a>
</p>
<p align="center"><a href="#see-it-in-action">Live demo</a> · <a href="#choose-your-companion">Characters</a> · <a href="#a-small-place-for-important-reminders">Notifications</a> · <a href="#a-little-more-care">Pregnancy care</a> · <a href="#bring-your-own-character-to-the-desktop">Character prompt</a></p>

## See it in action

<table>
  <tr>
    <td align="center" width="50%"><a href="docs/media/showcase/deskling-demo-original.mp4"><img src="docs/media/showcase/deskling-demo.gif" width="316" alt="Actual Deskling recording: typing, mouse input, smoke, keyboard strikes and idle reactions"></a></td>
    <td align="center" width="50%"><img src="docs/media/showcase/deskling-hero.png" width="316" alt="AEcru Coding Buddy and the compact companion side panel, on a transparent background"></td>
  </tr>
</table>

The GIF comes from an actual runtime recording. Click the left image for the [original MP4](docs/media/showcase/deskling-demo-original.mp4) and clearer motion details.

| Keep you company | Take a small break | Remember the little things |
| --- | --- | --- |
| Keyboard and mouse reactions, dragging, and typing moods. | Idle animations, fishing, snacks, and growth milestones. | Workday, focus, recurring reminders, and optional daily care. |

## Download and start

1. Download `Deskling_*_x64-setup.exe` from [GitHub Releases](https://github.com/AEcru/Deskling/releases/latest) or [Gitee](https://gitee.com/aecru/deskling/releases). Everyday companion, counting and reminder features do not require an AI account.
2. Right-click the companion to open settings. New profiles start with **AEcru Coding Buddy only**. In **Appearance → Character library**, enter a code such as `aecru/lucky` to import another companion. Existing profiles keep their previous characters. Adjust size and opacity in Appearance; nine interface languages are available.
3. Enable the side information panel in **Interaction**, then set your workday time or create a reminder in **Notifications**. Keep the app running to receive reminders.

**Stable release: 5.2.4 · Windows x64.** [Read the release notes](docs/releases/v5.2.4.md). Windows uses an independent `%APPDATA%/Deskling` profile and can coexist with KuroCat. Installers are not Authenticode-signed. Upstream macOS, Linux and Android code is retained; Deskling additions have not received the same real-device validation as Windows.

## Choose your companion

<table>
  <tr>
    <td align="center" width="25%"><img src="src/assets/real-tabby/body.png" height="155" alt="Real Tabby transparent character art"><br><strong>Real Tabby</strong><br>A familiar furry face</td>
    <td align="center" width="25%"><img src="src/assets/cocoa-puppy/body.png" height="155" alt="Cocoa Puppy transparent character art"><br><strong>Cocoa Puppy</strong><br>A different desk companion</td>
    <td align="center" width="25%"><img src="src/assets/fantuan-golden/body.png" height="155" alt="Fantuan Golden transparent character art"><br><strong>Fantuan</strong><br>A round golden friend</td>
    <td align="center" width="25%"><img src="src/assets/baibai-white/body.png" height="155" alt="Baibai white cat with different-colored eyes"><br><strong>Baibai</strong><br>One blue eye, one green</td>
  </tr>
</table>

These are transparent body assets; the running companion adds independent hands or paws, keyboard and mouse rendering. **AEcru Coding Buddy** (阿木木AEcru) and the upstream classic characters are also available. Native cats support their applicable 3D / 2D modes; layered additions use 2D animation with dimensional artwork. Accessories and device options depend on each character's capabilities.

**New in 5.1.20: [lucky, the silver tabby](src/assets/lucky-tabby/body.png).** Silver-gray and black markings, yellow-green eyes and white toe tips, with independent forelimbs for keyboard and mouse interaction. [Assets and actual prompts](docs/lucky-tabby-assets.json) · [Release notes](docs/releases/v5.1.20.md)

Other gallery characters require manual import on fresh profiles. Character packs can be published and updated independently of the EXE; installing an app update does not add new characters. [Codes and library guide (Chinese)](docs/character-library.md) · [Package authoring and publishing (Chinese)](docs/character-package-authoring.md)

**New character “12”:** an orange-and-white cat with green eyes and a leopard-print vest. Enter **`aecru/12`** in Character library to import it on Deskling 5.2.0 or later. [Transparent artwork](characters/aecru/12/1.0.0/body.png) · [Assets and generation prompts](docs/character-12-assets.json)

Want your own original character or an authorized pet reference? [Copy the character creation prompt ↓](#bring-your-own-character-to-the-desktop)

## A reaction to your work. A reason to pause.

<table>
  <tr>
    <td align="center" width="50%"><img src="docs/media/showcase/coding-buddy-rage-transparent.gif" width="260" alt="Runtime animation: Coding Buddy types, emits smoke, and strikes the keyboard"></td>
    <td align="center" width="50%"><img src="docs/media/showcase/coding-buddy-fishing-cutout.png" width="260" alt="Transparent showcase of the character fishing from a boat"></td>
  </tr>
</table>

- **Busy typing has a mood.** Sustained typing progresses through five stages, from discomfort and fatigue through anger to rage. Sweat builds up, brows tighten, and steam rises before the final keyboard strikes or tail slams. When you pause, movements settle and the five stages hold for 2, 4, 6, 8, and 10 minutes respectively. Typing again resumes progress and renews the timer. Once it expires, the companion cools down in stages. Enter, Backspace and Space retain their own reactions.
- **Move it where you like.** Hands, sleeves and body receive drag input through their drawn areas. Keyboard and mouse animations follow input state; the exact presentation depends on the character.
- **Watch small milestones accumulate.** Session keys, lifetime keys, growth points and energy stay local. Points replenish companion energy; energy and the workday countdown are separate indicators.
- **Try a different rhythm.** Preview actions in Interaction, or take a fishing and feeding break. Previews do not increase eligible key counts or spend points.

## A small place for important reminders

**Appearance / Interaction / Notifications / System — four tabs in one row.** Reminder settings share the Notifications tab. Categories start collapsed and open when needed.

| Section | What you can do | An example |
| --- | --- | --- |
| Workday & focus | Save a daily end-of-work time, customize its label, or start 25 minutes of focus. | Set the workday time once; keep the local arrangement the next day. |
| Custom reminders | Set a title, message, start date and time; edit, pause, or confirm deletion. | A daily stretch, weekly desk tidy, or yearly anniversary. |
| Pregnancy & daily care | Pregnancy dates, folic-acid schedules, real appointments, optional records and frequency controls. | Use “just finished breakfast” for today's breakfast-relative reminder. |

**Once / daily / weekly / monthly / yearly.** Weekly reminders follow the start weekday. Monthly and yearly reminders skip dates that do not exist, such as February 29 in a non-leap year. Scheduling uses the local clock; waking the computer does not replay a historical backlog.

Since 5.1.18, reminder cards **expand on hover or keyboard focus**. Scroll the title and message while keeping actions visible. When there is not enough room on one side, the panel switches sides. Between reminders it periodically shows the countdown, key count, growth points and energy.

Reminders require the app and side panel to remain enabled. They are not a system alarm service and cannot wake a powered-off computer. [Complete reminder guide](docs/notifications.md) · [Interaction details and examples](docs/notification-ui-qa.md)

## A little more care

**5.2.2 adds 12 optional comfort tips** for nausea, smell sensitivity, fatigue, reflux and other everyday concerns. At most one new tip appears automatically each day within existing quotas. [Content and sources (Chinese)](docs/pregnancy-comfort-tips.md) · [Release notes](docs/releases/v5.2.2.md)

**5.2.1 workday care:** enable first and finish setup later; gentle prompts offer Open settings / Later / Do not remind again. Choose workdays and hours, with a pre-finish message replacing the fixed evening wrap-up. Existing enabled profiles keep their prior schedule behavior. [Usage guide (Chinese)](docs/pregnancy-workday-care.md) · [Release notes](docs/releases/v5.2.1.md)

Pregnancy mode is an optional local record and reminder tool. Configure it under **Notifications → Pregnancy & daily care**; leave it off when not needed.

| What matters | How Deskling helps |
| --- | --- |
| Pregnancy dates | Estimate from the last period and cycle, a known due date, or gestational age on a reference date; advance by calendar day. |
| A breakfast-relative routine | Default folic-acid reminder 30 minutes after breakfast, with a configurable delay and actual breakfast time. Mark today's dose taken to avoid another reminder. |
| Real appointment preparation | Save appointment dates, preparation notes, accompaniment plans and questions for the clinician. |
| Optional everyday records | Meals, water check-ins, nuts, sleep, mood and notes. Acknowledging a reminder and recording a fact are separate actions. |
| Less interruption | Daily and per-slot limits, spacing, quiet hours, pausing today, snoozing and disabling individual items. |
| Your own pace | Weekly summaries from existing records, local export/import, ending the mode, or clearing data deliberately. |

The 30-minute delay is **a configurable personal routine**, not a universal best medication time. Pregnancy dates are estimates to be corrected by a clinician; the app does not provide diagnosis, dosage or treatment advice. Settings support nine languages; guidance is provided in Chinese and English, with English fallback elsewhere.

[Pregnancy guide](docs/pregnancy-mode.md#english-overview) · [Daily-care mechanisms](docs/pregnancy-mode-v3.md#english-overview)

## An update flow that stays out of the way

| What you see | What happens |
| --- | --- |
| A new version is available | Deskling checks its own GitHub and Gitee stable releases. |
| Finding the best download route | Small download samples compare available routes for the same installer. |
| Version and download progress | Actual transferred bytes drive progress; a verified fallback can be tried once. |
| Verification, installation and relaunch | Windows installation and restart follow size and SHA-256 verification. |

You click to start an update. Both repositories offer the same build. The progress UI applies **after 5.1.18 is installed**; an older application renders its own UI during that first upgrade. Users on 5.1.10–5.1.12 need one manual installation of 5.1.13 or newer to gain Gitee fallback.

**New in 5.1.19:** choose **Skip version** in the update popup. This stores a local preference for that version; a later version can still notify you, and manual checks remain available. [Update verification details](docs/update-sources.md) · [Release notes](docs/releases/v5.1.19.md)

## Find your settings

| What to configure | Where | Notes |
| --- | --- | --- |
| Characters, size, opacity and applicable accessories | Appearance | Options follow character capabilities. |
| Growth, energy, action previews, fishing and side panel | Interaction | Everyday activities and display controls. |
| Workday, focus, custom reminders and daily care | Notifications | Expand the category you need. |
| Always-on-top, frame cap, fullscreen yielding, startup and connections | System | Open advanced features when needed. |
| OBS, native capture, MCP and task status | Relevant connection controls | Upstream integrations with added character animation and growth synchronization. |
| Chinese (simplified/traditional), English, Japanese, Korean, Spanish, Portuguese, Russian and German | Header language menu | Your own notification text and notes keep their original language. |

**About local data:** growth stores aggregate counts rather than typed text; custom reminders and pregnancy records stay on your machine. Update checks contact release repositories, and optional integrations may communicate locally or externally. See [technical notes](docs/secondary-development.md), [reminders](docs/notifications.md) and [pregnancy privacy details](docs/pregnancy-mode.md).

## Bring your own character to the desktop

Go beyond replacing an avatar. The AEcru Coding Buddy example documents transparent layers, real generation prompts, input and drag integration, and acceptance checks.

**[English character guide](docs/create-character.md) · [中文教程](docs/create-character.zh-CN.md) · [Actual prompts and assets](docs/coding-buddy-assets.json) · [Baibai layering example](docs/baibai-white-assets.json)**

Replace the brackets, attach a reference you are allowed to use, and send the entire prompt to an AI coding assistant with access to this checkout:

```text
Add a selectable layered 2D companion to Deskling. Keep existing characters and settings.
Unique character code: [owner/slug, for example artist/silver-cat; retain it for updates]
Chinese / English names: [names]
Identity and pose: [human/animal, face, clothes/fur, proportions, seated pose, asymmetry]
Reference and redistribution rights: [attachment, source and license]
Target platform and scale: [for example Windows, 100% and 150%]

Read docs/character-package-authoring.md, docs/create-character.md, docs/coding-buddy-assets.json, and the current
src/illustratedCharacters.ts configuration. Use Baibai's layers as an animal example.
Prepare matching true-alpha PNGs: approved art, body without props, hands/paws and
lower forearms/forelegs, independent limb layers, and a picker portrait. Preserve
the seated body and legs. Keep asymmetrical sides distinct.
Record actual prompts, sources, sizes, crops and rights; inspect light/dark alpha edges.

Create a layered-2d-v1 package configuration with localized names and actual asset rights.
Do not modify built-in registration lists or include future characters in the EXE by default.
Configure eye, shoulder, wrist and body anchors and character-specific capabilities.
Reuse real-time input, procedural arms and drawn drag hit areas. Calibrate keyboard
and mouse contact, idle reactions and supported mood/cooldown behavior. Respect
pause, privacy and click-through. Sync supported HUD/capture paths. Previews must
not add keystroke counts or spend points.

Run scripts/character-pack.mjs build, verify and the formal package checks. Import by code
in a supported client. Verify switching, contact, mouse grip, arm dragging,
moods, HUD placement and scaling. Save clean screenshots and provenance; state
which platforms and interactions remain unverified. Publish the package directory to GitHub/Gitee
only when authorized. New character packs do not require an EXE release.
```

## Build and contribute

Built with **Tauri 2 + Rust + TypeScript + Canvas / Three.js**. Windows development requires Node.js, Rust MSVC, Visual Studio C++ Build Tools and WebView2. [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)

```sh
git clone https://github.com/AEcru/Deskling.git
cd Deskling
npm ci
npm run tauri:dev
```

You can clone from `https://gitee.com/aecru/deskling.git` instead. Development mode depends on a local server; use a Release installer for everyday use.

| Command | Purpose |
| --- | --- |
| `npm run build` | TypeScript check and frontend build. |
| `npm run tauri:build` | Native desktop package. |
| `node scripts/verify-notifications.mjs` | Reminder recurrence, date and locale checks. |
| `npm run verify:pregnancy` | Pregnancy-date, schedule and record checks. |

Contribute characters, documentation or code, or [open an issue](https://github.com/AEcru/Deskling/issues) with screenshots, reproduction steps and your environment. Include provenance and redistribution rights for artwork. Start with the [technical notes](docs/secondary-development.md) and [media library](docs/media/README.md).

## Credits and licensing

**From KuroCat:** original cats and rendering modes, global input feedback, native window and privacy behavior, fishing and feeding mechanics, MCP and task integrations.

**Added or refined in Deskling:** human and photographic layered companions, human typing moods and reactions, growth and energy, side information, four-tab settings and notification center, recurring reminders, pregnancy and daily-care tools, dual-source update UX, character capture synchronization, and the character creation workflow.

[Upstream KuroCat](https://github.com/qianyiai/KuroCat) · [MIT license](LICENSE) · [Tabler Icons](src/assets/settings-icons/LICENSE) · [BigFish artwork license](src/assets/dafeiyu/LICENSE-MIT.txt) · [Portrait provenance](src/assets/character-portraits/source.json)

Individual characters, icons and third-party artwork retain their own provenance and license terms. Thank you to everyone making the desktop a little more welcoming.
