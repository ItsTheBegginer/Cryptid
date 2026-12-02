# Design: The Stalker
- Engine: `src/engine/dread.ts` (`nextDread`, `isDreadFull`) + constants. Pure and property-tested. Not part of `AppState`, so saves and exports are unaffected.
- Presentation: `src/presentation/creature/stalkerScene.ts` (framework-free canvas scene), `audio.ts` (WebAudio synthesis, no assets), `StalkerStage.tsx` (React wrapper: one `threat` prop, `onJumpscareEnd`).
- Mounted in App right after `<Scene/>` INSIDE `.app-root`. Outside it the canvas would paint behind the opaque sky.
- Per frame: backlight glow -> creature and thorn vines into an offscreen buffer -> one blurred blit for rim light -> mist -> vignette that throbs with the heartbeat -> grain -> jumpscare overlays.
- Procedural creature: tapered limbs from smoothed offset polygons, two-bone IK arms, recursive branching antlers, swaying rags. No images.
- Verified in headless Chromium against the real app: in-page frame sampling of the jumpscare timeline, z-index and pointer-events during the scare, audio on, reduced motion.
- Bug found by that sampling: a stray `shown = 1` re-summoned the creature after the scare ended. Fixed, and a regression is visible in the timeline (canvas alpha returns to 0).
