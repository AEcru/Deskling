# Deskling

**Deskling is an independent open-source desktop companion built on [qianyiai/KuroCat](https://github.com/qianyiai/KuroCat).** Thank you to the KuroCat contributors for the desktop pet engine, keyboard and mouse rendering, and native integrations that made this project possible. The upstream history and MIT notice are included.

[简体中文](README.zh-CN.md) · [Create a character](docs/create-character.md) · [Media library](docs/media/README.md) · [Releases](https://github.com/AEcru/Deskling/releases)

**A little companion that types with you, lets off steam, and keeps an eye on the time.**

<p align="center">
  <img src="docs/media/showcase/coding-buddy-live.png" alt="Coding Buddy stretches above its working keyboard in Deskling" width="360" />
  <img src="docs/media/showcase/coding-buddy-rage-detail.gif" alt="Coding Buddy emits smoke, raises a hand, and strikes the keyboard" width="360" />
</p>

## What Deskling adds

| Feature | What changed in Deskling |
| --- | --- |
| **Coding Buddy** | An illustrated, glasses-wearing companion built from layered transparent artwork. Independently animated arms reach for the same keyboard and mouse used by the original characters. |
| **Three typing moods** | Normal typing progresses to visible head smoke and then to raised-hand keyboard strikes as sustained input heats up. Pauses cool the companion down. Strike targets follow the rendered keyboard. |
| **Companion reactions** | Enter stamps a confirmation, Backspace wipes it away, and Space causes a bounce. Longer breaks, milestones, a snack, and reminders have their own reactions. Preview buttons play the actions without adding keystrokes or spending points. |
| **Growth and energy** | Session and lifetime totals count eligible key presses. Typing earns growth points, milestones add bonuses, and points can top up energy. The feature stores aggregate counts, and energy affects reactions while typing remains available. |
| **End-of-work and focus reminders** | Set a time and optional name or start a 25-minute focus countdown. Reminder time and companion energy are shown separately. |
| **A compact side panel** | Four rows show time, lifetime keys, points, and energy. The panel appears at intervals, prefers the character’s right side, switches left when needed, and stays visible while you read a row’s tooltip. |
| **Redesigned settings** | Appearance, Interaction, and System use clear descriptions, illustrated character portraits, consistent graphite and cyan controls, and expandable advanced settings. New interface text is available in nine languages. |
| **Native live capture** | The capture window follows the new character’s growth previews and energy, with a localized toolbar and blue, green, or magenta backgrounds. HTTP OBS retains its input stream and supports typing reactions. Growth preview and energy sync apply to the native capture window. |
| **Make your own companion** | The character guide supplies a copyable AI prompt, an asset brief, the code integration points, and a visual acceptance checklist. It follows the actual Coding Buddy implementation. |

<p align="center">
  <img src="docs/design/graphite/qa/appearance-after.png" alt="Appearance settings with character portraits and scale controls" width="235" />
  <img src="docs/design/graphite/qa/interaction-after.png" alt="Interaction settings with reminder, key totals, growth points, and energy" width="235" />
  <img src="docs/design/graphite/qa/system-after.png" alt="System settings with display controls, frame-rate options, and advanced connections" width="235" />
</p>

<p align="center">
  <img src="docs/design/graphite/qa/desktop-left-after.png" alt="The four-row information panel fits beside Coding Buddy without covering the keyboard" width="310" />
  <img src="docs/design/graphite/qa/live-green.png" alt="Deskling’s native capture window uses a green background and a compact color toolbar" width="310" />
</p>

The images above are Windows runtime captures from development, so some show the earlier KuroCat label. The GIF is an action close-up assembled from captured frames. The [media library](docs/media/README.md) includes the design prototypes, before-and-after comparisons, original artwork, and capture notes.

## What comes from KuroCat

The upstream project provides the original cats and rendering modes, global keyboard and mouse feedback, drag and click-through behavior, privacy controls, fishing and treat mechanics, the OBS source, and local MCP and task-status integrations. Deskling builds its companion, growth system, reminders, capture synchronization, and settings design on those foundations.

## Run from source

This is a source publication. Windows is the verified desktop environment for the changes described here. macOS, Linux, and Android inherit upstream code and have not undergone the same Deskling validation.

Install Git, Node.js with npm, and Rust. On Windows, use the MSVC Rust toolchain, Visual Studio C++ Build Tools, and the WebView2 Runtime. See the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for setup.

```sh
git clone https://github.com/AEcru/Deskling.git
cd Deskling
npm ci
npm run tauri:dev
```

Right-click the pet to open settings. Under **Appearance**, choose **Coding Buddy**. Under **Interaction → Companion action previews**, try the typing overload or keyboard strike preview. Use the globe control to switch interface languages.

`npm run build` checks TypeScript and builds the web assets. `npm run tauri:build` builds the locally configured desktop bundle. This source version links to Deskling Releases and keeps automatic downloading and installation off. Existing KuroCat-format local settings are reused. Close the upstream app before running Deskling if both are using the same profile.

## Contribute and learn more

- [Character creation guide and copyable AI prompt](docs/create-character.md)
- [Technical notes and attribution](docs/secondary-development.md)
- [Visual QA and verification scope](design-qa.md)
- [Media library and source files](docs/media/README.md)

Deskling retains the original [MIT license and copyright notice](LICENSE). Third-party asset notices cover the [Tabler icons](src/assets/settings-icons/LICENSE) and [BigFish artwork](src/assets/dafeiyu/LICENSE-MIT.txt). The [Coding Buddy asset record](docs/coding-buddy-assets.json) and [portrait asset record](src/assets/character-portraits/source.json) document the generated artwork.
