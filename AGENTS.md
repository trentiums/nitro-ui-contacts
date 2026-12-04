# Architecture and guidelines

- Nitro v1 (`nitro-core` alpha, pinned) HybridObject `ContactsNative` in `src/Contacts.nitro.ts`; public API and input validation in `src/index.ts`. Run `bun run specs` after changing the spec and commit `nitrogen/`.
- iOS: `ios/`; store I/O off the main thread, one system screen at a time (`ContactUI`).
- Android: `ContactsHost` owns the Activity Result launcher (registered by `ContactsActivityInitializer`); `ContactStore` does provider work on a background thread.
- Native errors carry `[E_CODE]`; add new codes to `src/errors.ts`.
- Never request permissions, never add permissions to the library manifest, never log or send contact data, never put contact values in error messages.
- `updateContact` must not touch fields the caller omitted.
- Test writes with synthetic contacts only. No real contacts in fixtures, screenshots or recordings.
- Do not list unverified behaviour as verified; update `TEST_REPORT.md` with what actually ran.
- Record ported code in `UPSTREAM.md`.
- Update `skills/nitro-ui-contacts/SKILL.md` with any public API or setup change.

Check before a PR: `bun run typecheck && bun test`, then the "Run checks" button in `example/` on both platforms.
- Documentation site: edit `site/`, run `bun site/build.mjs`, commit `docs/`.
