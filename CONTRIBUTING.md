# Contributing

```sh
bun install
bun run typecheck
bun test
cd example
bun run ios --device <simulator UDID> --release
bun run android --device <adb serial> --release
```

Use a throwaway simulator or emulator: the example writes contacts.

## Manual checklist

- Pick a contact with no permission; cancel the picker
- Read before granting access gives `E_PERMISSION_DENIED`
- Grant, add samples, search, update, delete, "Run checks"
- Revoke access while the app is installed
- iOS: share only selected contacts (limited)
- Android: new-contact screen, save and back
- Android 16 or older: picker with one field and with several

See [AGENTS.md](AGENTS.md) for the rules that apply to every change.
