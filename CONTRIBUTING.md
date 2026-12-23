# Contributing

## Set up

```sh
pnpm install
cd example
pnpm install
pnpm ios # or pnpm android
```

The example app uses the package's source directly, so changes in `src` show up on reload. Changes in `ios` or `android` need a rebuild.

## Where things are

| Path             | What is in it                                                                             |
| ---------------- | ----------------------------------------------------------------------------------------- |
| `src`            | The JS API: `index.ts` for the JS thread, `reanimated.ts` for the UI thread               |
| `ios`, `android` | The native code that watches the window                                                   |
| `example/demos`  | One file per demo screen. `motion.ts` holds the ways to dodge, `outlines.tsx` the overlay |

[How it works](docs/how-it-works.md) explains the native side.

In the example, the panel at the bottom changes how the screens dodge. Its button on the right draws the occlusions in red, the divisions in blue and the safe area as a dashed green outline.

## Before you push

```sh
pnpm typecheck && pnpm test && pnpm lint && pnpm format:check
cd example && pnpm exec tsc --noEmit
```

CI runs the same checks.

## Commits

The commit type decides the next version:

| Type          | Next version                |
| ------------- | --------------------------- |
| `feat`        | Minor                       |
| `fix`, `perf` | Patch                       |
| `feat!`       | Minor until 1.0, then major |
| Anything else | No release                  |

Commits with the scope `example` never cause a release.

## Releasing

1. Push to `main`. Once CI passes, it updates a draft GitHub release with the next version and its notes.
2. For highlights at the top of the notes, write them under `## Unreleased` in `CHANGELOG.md`. Don't edit the draft until you are about to publish, since the next push replaces it.
3. Publish the draft. The release workflow publishes to npm, then commits the version and the notes to `main`.

A pre-release goes to npm under the `next` tag. One tagged like `v1.0.0-beta.1` updates only the version on `main`: its notes stay under `## Unreleased` for the final release.
