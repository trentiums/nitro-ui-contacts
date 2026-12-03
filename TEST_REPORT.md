# Test report

Only what is listed as passed was run. Date: 2026-12-03.

Environment: macOS 27.2, Xcode 27.2, Bun 1.4.5, JDK 21. iOS 26.5 simulator; Android 17 emulator (API 37, system image 37.2). No physical devices.

## Automated

| Command | Result |
| --- | --- |
| `bun run typecheck` | pass |
| `bun test` (native module mocked) | 13 pass, 0 fail |
| `bun run specs` | generated bindings |
| `npm pack` | 108 files, 44.8 kB (measured before the docs were added) |
| `bun pm ls --all` filtered for react-native, expo | none |

## Example app, Release builds

| Scenario | iOS 26.5 sim | Android 17 emu |
| --- | --- | --- |
| Build, launch, native registration | pass | pass |
| Read before access: `E_PERMISSION_DENIED` | pass | pass |
| Picker without contacts permission | pass | pass (system picker, permission revoked) |
| Picker cancel: `null` | pass | pass |
| Grant through nitro-ui-permissions | pass (full access) | pass |
| Add, search, partial update, delete | pass | pass |
| New-contact screen, save | `saved` | saved; verified with `adb content query` |
| "Run checks" (16 assertions, `example/src/checks.ts`) | 16 of 16 | 16 of 16 |
| Unicode name | pass | pass |

Bugs found and fixed during these runs: search received partial text; Android avatar initials clipped; Android update and delete failed on a missing provider column; Android form reported `cancelled` after a save.

## Packed tarball in a fresh app

`bunx create-nitro-ui@0.2.1 FreshApp`, then `bun add nitro-ui-contacts-0.1.0.tgz`: Release build, install and launch on both platforms with no native configuration. `getCount()` rejected with `E_PERMISSION_DENIED` on both.

## Timings with synthetic contacts

Same fresh app, Release, on an Apple-silicon host. Each contact: name, company, one phone, one email, no photo. Milliseconds, three runs, measured in JavaScript with `Date.now()`. Simulator and emulator numbers say little about real devices.

| iOS simulator | 1,000 |
| --- | --- |
| `getAllWithoutPhotos` | 96 / 71 / 71 |
| `getAll` | 77 / 77 / 69 |
| `getCount` | 79 / 79 / 76 |
| name search | 14 / 20 / 15 |
| phone search | 5 / 6 / 5 |
| email search | 5 / 6 / 5 |

The iOS 10,000-contact run was stopped: past about 6,000 contacts each `addContact` took about a second, with the app waiting inside `CNContactStore` and the simulator's `contactsd` at 100% CPU. Reads were then measured at 6,609 contacts:

| iOS simulator | 6,609 |
| --- | --- |
| `getAllWithoutPhotos` | 373 / 404 / 414 |
| `getAll` | 377 / 384 / 384 |
| `getCount` | 1150 / 1152 / 1152 |
| name search | 102 / 42 / 41 |
| phone search | 16 / 11 / 11 |
| email search | 7 / 7 / 5 |

On iOS `getCount` is slower than fetching every contact. Cause not yet investigated.

| Android emulator | 1,000 | 10,000 |
| --- | --- | --- |
| `getAllWithoutPhotos` | 118 / 17 / 884 | 212 / 237 / 272 |
| `getAll` | 40 / 27 / 17 | 202 / 219 / 219 |
| `getCount` | 5 / 10 / 2 | 3 / 4 / 4 |
| name search | 22 / 5 / 7 | 10 / 11 / 8 |
| phone search | 9 / 1 / 5 | 2 / 2 / 2 |
| email search | 8 / 9 / 9 | 10 / 9 / 4 |

The 884 ms run is an unexplained outlier. Memory use and main-thread time were not measured.

## Not verified

- Physical devices
- iOS limited access; iOS 16 to 18
- Android 16 and older, including the `ACTION_PICK` fallback
- Read-only contacts (`E_READ_ONLY`)
- `E_BUSY`, permission revoked while running, rotation or Activity recreation with a screen open
- Photos with a real image
- Android add when the default account is a cloud account
- Android new-contact screen without contacts permission
- Install with npm (Bun only)
- CI workflow (first run happens on push)
