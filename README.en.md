Deskling is built on [qianyiai/KuroCat](https://github.com/qianyiai/KuroCat). Thank you to the upstream contributors for the pet engine, keyboard and mouse feedback, and native window integrations. The upstream Git history, copyright notice, and MIT license are preserved.

<p align="center">
  <img src="src/assets/coding-buddy.png" width="72" alt="Deskling Coding Buddy">
</p>
<h1 align="center">Deskling</h1>
<p align="center">
  <strong>A little company for every keystroke.</strong><br>
  <sub>Open-source desktop companion · Keyboard &amp; mouse reactions · Three emotion levels · Work &amp; focus reminders</sub>
</p>
<p align="center">
  <a href="LICENSE"><img src="docs/media/readme/license.svg" height="30" alt="MIT license"></a>
  <a href="docs/secondary-development.md"><img src="docs/media/readme/windows.svg" height="30" alt="Windows validated"></a>
  <a href="docs/secondary-development.md"><img src="docs/media/readme/stack.svg" height="30" alt="Built with Tauri 2, Rust and TypeScript"></a>
  <a href="#on-your-desktop"><img src="docs/media/readme/languages.svg" height="30" alt="9 UI languages"></a>
</p>
<p align="center"><a href="README.md">简体中文</a> · <strong>English</strong></p>
<p align="center"><img src="docs/media/readme/play.svg" width="16" height="16" alt=""> <a href="#live-demo">Live demo</a> &nbsp; · &nbsp; <img src="docs/media/readme/terminal.svg" width="16" height="16" alt=""> <a href="#run-from-source">Run from source</a> &nbsp; · &nbsp; <a href="#create-your-own-character">Create a character</a> &nbsp; · &nbsp; <a href="docs/media/README.md">Media library</a></p>

## Live demo

<p align="center">
  <a href="docs/media/showcase/deskling-demo-original.mp4"><img src="docs/media/showcase/deskling-demo.gif" width="420" alt="Actual Deskling recording: typing, smoke, keyboard strikes, idle reactions, and the companion side panel"></a>
</p>
<p align="center">
  <sub>Actual runtime recording · About 37 seconds · Looping GIF from the original video</sub><br>
  <a href="docs/media/showcase/deskling-demo-original.mp4">Watch the original MP4</a> · <a href="docs/media/showcase/deskling-demo.gif">Open the GIF</a>
</p>

<details>
<summary>See the high-resolution character and side panel</summary>

![Coding Buddy at the keyboard with a four-row side panel for time, keys, growth points, and energy](docs/media/showcase/deskling-hero.png)

</details>

## On your desktop

| Type with Coding Buddy | Take a fishing break | Set up your reminders |
| :---: | :---: | :---: |
| <img src="docs/media/showcase/coding-buddy-rage-transparent.gif" width="260" alt="Runtime capture with transparency: Coding Buddy emits smoke and strikes the keyboard"> | <img src="docs/media/showcase/coding-buddy-fishing-cutout.png" width="240" alt="Coding Buddy goes fishing from a boat in a straw hat"> | <img src="docs/design/graphite/qa/interaction-after.png" width="150" alt="Actual Interaction settings for reminders, energy, and key counts"> |
| Normal typing gives way to smoke and a keyboard strike. Pauses cool the companion down. | Open fishing under **Interaction** to bring the boat and fishing rod onto your desktop. | Set an end-of-work time, name a reminder, or start a 25-minute focus session. |

The opening animation comes from a user-provided runtime recording, originally 316 × 240. The GIF is converted directly from the full recording, preserving its original frame size, background, and 20 fps playback. The high-resolution character illustration, action close-up, fishing scene, and settings screenshots retain their individual source notes. [View the originals and processing records](docs/media/README.md)

## What Deskling adds

| Feature | Implementation and experience |
| --- | --- |
| **Coding Buddy** | Transparent body and hand layers make up a 2D companion with 3D-style artwork. The arms reach toward real keyboard and mouse targets, and the drawn sleeves and hands can receive drag input. |
| **Typing moods and reactions** | Sustained input progresses from typing to visible smoke and then keyboard strikes. Enter stamps a confirmation, Backspace wipes, and Space bounces. Idle time, milestones, snacks, and reminders have reactions you can try in **Interaction → Companion action previews**. |
| **Growth and energy** | Eligible keystrokes contribute to session counts, lifetime counts, milestones, and growth points. Use points to replenish energy. Growth stores aggregate counts without typed text. Action previews neither count keystrokes nor spend points. |
| **Reminders and side panel** | Name an end-of-work reminder or start 25 minutes of focus. The compact side panel periodically shows time, lifetime keys, points, and energy. It can switch sides when space is tight. Hover a row for its description. |
| **Redesigned settings** | Appearance, Interaction, and System offer individual cat portraits, clearer descriptions, and grouped advanced connections. The interface supports nine languages. |
| **Native live capture** | Coding Buddy’s typing mood, growth previews, and energy are reflected in the native capture window. Its localized toolbar offers blue, green, and magenta backgrounds. The HTTP OBS source can still receive typing feedback. |
| **Character creation workflow** | Reusable art specs, integration guidance, and an AI prompt follow the actual Coding Buddy implementation. |

The original cats and rendering modes, global input feedback, privacy controls, fishing and feeding mechanics, and local MCP and task-status integrations come from KuroCat. Deskling adds the illustrated companion, growth system, reminders, side panel, redesigned settings, and native capture synchronization on those foundations. [View the upstream project](https://github.com/qianyiai/KuroCat)

## Create your own character

Fill the brackets, attach a reference you can use, and copy the entire block into a coding assistant with access to your Deskling checkout.

```text
Add a new selectable illustrated companion to Deskling using Coding Buddy as the reference.

Unique kebab-case character ID: [for example, sleepy-artist]
Display names in English and simplified Chinese: [names]
Identity and pose: [face, hair, clothes, colors, expression, seated pose]
Reference image and redistribution rights: [attach and describe the source]
Interactions: [typing, mouse, drag, mood stages, idle, live capture]
Target platform and scale: [for example, Windows at 100% and 150%]

Read docs/create-character.md and docs/coding-buddy-assets.json. Prepare real-alpha PNGs
with matching identity and lighting: an approved illustration, a body without props,
hands or lower forearms, a separate top-cuff palm-down hand, and a picker portrait.
Use distinct hand layers for asymmetrical designs. Record sources, actual prompts,
image sizes, and any processing. Inspect the alpha edges on light and dark backgrounds.

Register the new stable ID beside the existing companions. Configure the eyes, shoulder,
wrist, and body anchors for the new silhouette. Reuse the rendered keyboard, mouse,
and arm code. Calibrate hand contact and drag hit areas. Reuse normal typing, smoke,
keyboard strikes, and cooldown, respecting privacy, pause, click-through, and device
priority. Keep previews separate from growth counts and point spending.
Wire the picker portrait, localized names, HUD, and native capture.

Run npm run build and the appropriate native build. Verify role switching, keyboard
and mouse contact, hand and sleeve dragging, mood transitions, side-panel avoidance,
and capture previews in a real window. Save a clean runtime image and list the assets,
changed files, observed results, and remaining checks.
```

The Coding Buddy example includes the concept, the transparent body layer, and the independent hand. A new silhouette needs calibrated arm and keyboard anchors. [Read the complete character guide](docs/create-character.md) · [See the example assets and actual generation prompts](docs/coding-buddy-assets.json)

## Run from source

The local build and interface checks were performed on Windows. macOS, Linux, and Android inherit upstream code and have not received the same Deskling validation. Windows requires Node.js, Rust with the MSVC toolchain, Visual Studio C++ Build Tools, and the WebView2 Runtime. [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)

```sh
git clone https://github.com/AEcru/Deskling.git
cd Deskling
npm ci
npm run tauri:dev
```

Right-click the pet, then pick **Coding Buddy** under **Appearance**. The globe in the settings header changes the interface language. The language links at the top of this document switch the README.

`npm run build` checks and builds the frontend, and `npm run tauri:build` creates a local desktop package. This is a source release with automatic updates disabled. If both applications use the same local profile, quit KuroCat before launching Deskling.

## Documentation and credits

[Technical notes](docs/secondary-development.md) · [Verification record](design-qa.md) · [Original media](docs/media/README.md) · [MIT license](LICENSE)

The project retains the original copyright notice. Third-party artwork and icons carry their own notices and source records. [Tabler Icons](src/assets/settings-icons/LICENSE) · [BigFish artwork](src/assets/dafeiyu/LICENSE-MIT.txt) · [Generated portraits](src/assets/character-portraits/source.json)
