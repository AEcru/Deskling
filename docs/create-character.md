# Create an illustrated Deskling character

[简体中文](create-character.zh-CN.md) · [Deskling README](../README.en.md)

**For new artwork, prefer independent character packs.** This guide preserves the original AEcru creation workflow. After producing the layers, follow [package authoring (Chinese)](character-package-authoring.md). Static registration steps in the historical prompt apply to existing built-ins; do not bundle future characters into the EXE by default. Users [import by code](character-library.md).

This guide follows **Coding Buddy**, from the first concept to a character that types, handles the mouse, reacts, and appears in the desktop and native capture windows. You can copy the prompt below into a coding assistant with access to the Deskling checkout and your images.

<p>
  <img src="../src/assets/coding-buddy.png" alt="Approved Coding Buddy identity reference" width="160" />
  <img src="../src/assets/coding-buddy-body.png" alt="Transparent body layer with empty animated arm areas" width="160" />
  <img src="../src/assets/coding-buddy-hand.png" alt="Separate wrist and hand asset" width="160" />
</p>

## 1. Prepare the artwork

Start with an original character concept or a reference you can redistribute. Approve one pose and identity before generating layers. For Coding Buddy, the round glasses, dark hoodie, proportions, and seated pose were held consistent across the artwork. The [original asset record](coding-buddy-assets.json) gives the exact body and hand generation prompts.

| Asset | Coding Buddy example | Requirements for your character |
| --- | --- | --- |
| Concept or portrait PNG | [1111 × 1415](../src/assets/coding-buddy.png) | Show the agreed identity and silhouette. Use a transparent background and provide a recognizable menu head crop or a dedicated portrait. |
| Body PNG | [1111 × 1416](../src/assets/coding-buddy-body.png) | Keep the same framing and lighting. Reconstruct the torso and lap. Remove the keyboard, mouse, hands, and lower forearms. Keep clean sleeve ends for arm attachment. |
| Hand PNG | [1312 × 1199](../src/assets/coding-buddy-hand.png) | Isolate one matching hand and wrist. Place the cuff at the top and fingers toward the bottom, viewed slightly from above. Keep a transparent margin. Mirroring supports symmetrical hands. Supply separate left and right assets if the design is asymmetrical. |
| Provenance | [Coding Buddy asset record](coding-buddy-assets.json) | Record source permissions, prompts, edited files, pixel sizes, and the chosen assets. Keep originals outside any runtime path that does not need them. |

The example dimensions describe the shipped assets. Your files can have different dimensions if the renderer anchors are calibrated to them. Inspect alpha on both a light and a dark background. A checkerboard baked into a PNG is opaque artwork. Check cuff seams, fingers, and small-scale recognition before integrating.

The body uses a deformable mesh with a static fallback. Canvas draws sleeves and moves the hands toward live input targets. The app renders the keyboard and mouse from its existing scene. This workflow delivers a layered 2D character with 3D-style artwork.

## 2. Connect one character without replacing another

| Area | Start here |
| --- | --- |
| Identity | Choose a stable unique kebab-case ID. Register the new skin in [native built-ins](../src-tauri/src/cats.rs) and the appropriate [TypeScript fallback](../src/catSkins.ts). Check [browser built-ins](../src/builtinCats.ts) where relevant. Update all shipped [locale dictionaries](../locales/). |
| Capabilities | Check [characterCapabilities.ts](../src/characterCapabilities.ts) and the native eligibility check in `cats.rs`. Declare support for the illustrated renderer and compatible interactions. Audit [menuMain.ts](../src/menuMain.ts), [settingsDesign.ts](../src/settingsDesign.ts), desktop and capture renderer selection. |
| Artwork and placement | Adapt [illustratedCompanion.ts](../src/illustratedCompanion.ts) to select assets and normalized geometry per role. Calibrate head, eyes, shoulders, body bounds, and scale against your image. Adjust sleeve color, wrist connection, mirroring, and grip in [companionPose.ts](../src/companionPose.ts). |
| Input and actions | Audit the Coding Buddy branches in [catEngine.ts](../src/catEngine.ts). Preserve scene transforms, keyboard projection, hand smoothing, mouse grip, and the hit zones that anchor the HUD and feed pointer behavior. Reuse [companionShowcase.ts](../src/companionShowcase.ts), [companionShowcasePaint.ts](../src/companionShowcasePaint.ts), and [companionTemper.ts](../src/companionTemper.ts) for cues and mood. |
| Menu, overlays, capture | Add the portrait in [characterPortraits.ts](../src/characterPortraits.ts). Check [agentCompanion.ts](../src/agentCompanion.ts) for the message anchor, [main.ts](../src/main.ts) for desktop behavior, and [obsMain.ts](../src/obsMain.ts) and [liveCompanionGrowth.ts](../src/liveCompanionGrowth.ts) for native capture. Keep HTTP OBS’s existing transport. |

The current renderer imports Coding Buddy’s artwork directly. Several engine branches and anchors use its ID and proportions. A new first-class character needs a small per-character configuration and changes to those dispatch points. A new skin entry alone continues through the existing skin renderer.

For a new illustrated role, include its stable ID in the native drag eligibility check as part of the same integration. Share bounds from the actual sleeve and hand drawing through `companionDragPointer.ts` and `companion_drag_bounds.rs`. Test the reach outside the original cat silhouette as well as clicks on the keyboard and HUD.

## 3. Copy this prompt

Fill the bracketed values, attach the reference, and send the entire block to a coding assistant in your checkout.

```text
Add a Deskling illustrated character using Coding Buddy as the working example.

Character ID: [unique kebab-case ID]
Display name in English and simplified Chinese: [names]
Identity and rendering style: [face, hair, outfit, colors, expression, seated pose]
Reference image and source permission: [attach image, state what may be redistributed]
Optional capability changes: [earphones, tablet/gamepad, treats, other behavior]
Deliverable: [new role beside Coding Buddy, or explicitly replace Coding Buddy in my fork]
Target platform and viewport/DPI: [for example, Windows at 100% and 150%]

Read docs/create-character.md, docs/coding-buddy-assets.json, and the current
Coding Buddy rendering, input, menu and native-registration paths. Preserve every
existing character when the deliverable is a new role. Reuse the existing scene,
input hooks, settings persistence, and growth accounting.

If an image generation tool is available, start with one transparent concept
image and hold the chosen identity, pose, framing and lighting across edits.
Prepare a transparent body without props, hands or lower forearms. Preserve
shoulders and upper sleeves and reconstruct the lap. Prepare a separate,
matching palm-down hand with cuff at the top and fingers pointing down. Supply
a head portrait for the picker. Use true alpha. Document sources, exact prompts,
dimensions and paths. If artwork is unavailable, identify the missing assets.

Add a per-character artwork and geometry configuration beside Coding Buddy.
Set explicit head, eye, shoulder, body, wrist and props anchors for the new
shape. Reuse the renderer, arm smoothing, keyboard coordinate projection and
mouse-grip priority. Route actual presses to actual rendered keys. Integrate
ordinary typing, mouse, drag, idle and existing companion cues. Reuse the three
mood tiers and make the strongest motion visibly contact the keyboard. Respect
privacy, pause, hidden state and device-mode priority. Keep preview actions
separate from counting and spending.

Register the unique ID in the appropriate native and browser catalogs, menu
portrait mapping and all supported locale files. Verify the main window,
settings, HUD, and native live capture choose the same renderer and assets.
Preserve existing settings and HTTP OBS transport behavior.

Run npm run build and the relevant native build. In a real desktop window
verify role switching, pose at small and normal scales, both sleeves and hands,
keyboard and mouse contact, drag, mood escalation/cooling, privacy and pause,
side HUD and native capture. Preserve a clean screenshot or short capture and
report what was observed, what remains unverified, and every file changed.
```

## 4. Verify it in Deskling

1. Build the frontend with `npm run build` and launch `npm run tauri:dev`. Switch between the new role, Coding Buddy and an original cat.
2. Observe ordinary typing, the hand returning to the mouse, idle motion, drag and preview actions at small and normal sizes. Check both sleeve joins and verify the hand lands on the selected key or calibrated strike target.
3. Try sustained input and pause. Confirm the transition from ordinary typing to smoke to a strike and back. Observe pause/privacy and ensure the preview does not change aggregate statistics.
4. Move the pet near opposite screen edges. Check scale, HUD gap, tooltips, and whether the keyboard stays unobscured. Open native capture and verify the character, controls, and preview effects.
5. Record observed results, a clean screenshot, and platform limitations. Keep media with third-party or private material outside public documentation unless redistribution is authorized.

[Coding Buddy’s actual keyboard-strike close-up](media/showcase/coding-buddy-rage-transparent.gif) · [Deskling verification record](../design-qa.md)
