# nitro-ui-contacts

Privacy-first native contacts and contact picker for [NitroUI](https://nitro-ui.com) on iOS and Android, with an API close to [react-native-contacts](https://github.com/morenoh149/react-native-contacts). No React Native or Expo runtime.

| iOS | Android |
| :---: | :---: |
| <img src="https://raw.githubusercontent.com/trentiums/nitro-ui-contacts/main/docs/demo-ios.gif" width="280" alt="Example app on an iOS simulator"> | <img src="https://raw.githubusercontent.com/trentiums/nitro-ui-contacts/main/docs/demo-android.gif" width="280" alt="Example app on an Android emulator"> |

*The [example app](example/) on an iOS simulator and an Android 17 emulator, with synthetic contacts and Apple's built-in samples.*

> **Status: early (0.1.0).** Verified on an iOS 26.5 simulator and an Android 17 emulator only. Not yet verified on physical devices, iOS limited access, or Android 16 and older. See [TEST_REPORT.md](TEST_REPORT.md).

## Features

- System contact picker that needs no contacts permission
- Read, count, search and photos
- Add, partial update, delete, and the system "new contact" screen
- Never prompts for permission, adds no manifest permissions, sends nothing anywhere
- Typed results and typed errors

## Requirements

NitroUI 0.2.x, iOS 16+, Android 8.0+ (API 26). See [COMPATIBILITY.md](COMPATIBILITY.md).

## Installation

> Not on npm yet. Until 0.1.0 is published, install a tarball made with `npm pack` from this repository.

```sh
bun add nitro-ui-contacts
bun run nitro-ui prepare
```

Then rebuild the native app. With npm: `npm install nitro-ui-contacts`, then the same `prepare` step through your NitroUI CLI. The install was verified with Bun only.

## Usage

```ts
import Contacts, { ContactsError } from 'nitro-ui-contacts'

// No permission needed. null when the user cancels.
const picked = await Contacts.pickContact() // default fields: ['phone']
const withEmail = await Contacts.pickContact({ fields: ['email'] })

// Everything below needs access that your app has already obtained.
try {
  const all = await Contacts.getAllWithoutPhotos()
  const matches = await Contacts.getContactsMatchingString('Ada')

  const created = await Contacts.addContact({
    givenName: 'Ada',
    familyName: 'Lovelace',
    phoneNumbers: [{ label: 'mobile', number: '+44 20 7946 0018' }],
  })
  // Omitted fields stay as they are; a list you pass replaces that list.
  await Contacts.updateContact({ recordID: created.recordID, jobTitle: 'Engineer' })
  await Contacts.deleteContact(created)
} catch (error) {
  if (error instanceof ContactsError && error.code === 'E_PERMISSION_DENIED') {
    // ask for access, or fall back to the picker
  } else throw error
}
```

### Asking for permission

This library never asks. Use any permission mechanism, for example [nitro-ui-permissions](https://github.com/trentiums/nitro-ui-permissions) (optional, not needed for the picker):

```ts
import { PERMISSIONS, request, requestMultiple } from 'nitro-ui-permissions'
import { Platform } from 'nitro-ui-core'

if (Platform.OS === 'ios') await request(PERMISSIONS.IOS.CONTACTS)
else await requestMultiple([PERMISSIONS.ANDROID.READ_CONTACTS, PERMISSIONS.ANDROID.WRITE_CONTACTS])
```

On iOS it also needs `Contacts` in `ios/nitro-ui-permissions.json`.

## Native setup

Add only what you use.

| Workflow | iOS `Info.plist` | Android manifest |
| --- | --- | --- |
| Picker only | nothing | nothing |
| Read and search | `NSContactsUsageDescription` | `READ_CONTACTS` |
| Add, update, delete | `NSContactsUsageDescription` | `READ_CONTACTS`, `WRITE_CONTACTS` |
| System new-contact screen | `NSContactsUsageDescription` | nothing |

## API

| Method | Resolves | iOS access | Android access |
| --- | --- | --- | --- |
| `pickContact({ fields? })` | `Contact \| null` | none | none (see note) |
| `getAll()` / `getAllWithoutPhotos()` | `Contact[]` | full or limited | read |
| `getCount()` | `number` | full or limited | read |
| `getContactById(id)` | `Contact \| null` | full or limited | read |
| `getContactsMatchingString(text)` | `Contact[]` | full or limited | read |
| `getContactsByPhoneNumber(phone)` | `Contact[]` | full or limited | read |
| `getContactsByEmailAddress(email)` | `Contact[]` | full or limited | read |
| `getPhotoForId(id)` | `file://` string or `null` | full or limited | read |
| `addContact(contact)` | saved `Contact` | full or limited | read and write |
| `updateContact({ recordID, ... })` | saved `Contact` | full or limited | read and write |
| `deleteContact({ recordID })` | `void` | full or limited | read and write |
| `openContactForm(contact?)` | `{ status, recordID? }` | usage description | none |

Picker note: Android 17+ uses the system contacts picker for any combination of `phone`, `email`, `address`. Below Android 17 without `READ_CONTACTS`, ask for one field only; more rejects with `E_UNSUPPORTED`.

`fields` limits the lists returned. A picked contact carries the name and the requested lists, nothing else, and its `recordID` may not be usable with the read methods without access.

`openContactForm` status is `saved`, `cancelled` or `unknown`. On Android it is only `saved` or `unknown`, because contacts apps can report "cancelled" after saving.

### Errors

Every rejection is a `ContactsError` with a `code`: `E_PERMISSION_DENIED`, `E_PERMISSION_RESTRICTED`, `E_UNSUPPORTED`, `E_NOT_FOUND`, `E_READ_ONLY`, `E_INVALID_INPUT`, `E_NO_ACTIVITY`, `E_BUSY` (a contact screen is already open), `E_NATIVE`. A missing permission is never reported as an empty list.

## Migrating from react-native-contacts

```ts
- import Contacts from 'react-native-contacts'
+ import Contacts from 'nitro-ui-contacts'
```

- `checkPermission` / `requestPermission` do not exist; use a permissions library.
- `updateContact` resolves the saved contact instead of nothing.
- `openContactForm` resolves `{ status, recordID? }` instead of a contact or `null`.
- `getPhotoForId` resolves `null` when there is no photo.
- `pickContact` is new.
- Not available in 0.1: `openExistingContact`, `viewExistingContact`, `editExistingContact`, `writePhotoToPath`, groups, `note`, `imAddresses`. Full list in [COMPATIBILITY.md](COMPATIBILITY.md).

## Privacy

- No networking, analytics, background access, or logging of contact data.
- No copy of the address book is kept. The only files written are photos you request (`getAll`, `getContactById`, searches, `getPhotoForId`), into the app cache under `nitro-ui-contacts/`. They stay until the OS or your app clears the cache.
- Prefer the picker when the user is choosing one person. Stores review broad contacts access; check current Apple and Google Play policy before requesting it.

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| `E_PERMISSION_DENIED` | Access was never requested, was denied, or revoked. |
| `E_UNSUPPORTED` from `openContactForm` on iOS | `NSContactsUsageDescription` is missing. |
| `E_UNSUPPORTED` from `pickContact` on Android | Several fields below Android 17 without `READ_CONTACTS`. |
| `E_READ_ONLY` | The contact belongs to a source that does not accept writes. |
| "Native module not found" | Run `bun run nitro-ui prepare` and rebuild the native app. |

## Limitations

- On iOS, name search matches names only.
- `recordID` is platform specific, not stable across devices, and can change when the OS merges contacts.
- Photos cannot be written.
- `isStarred` is always `false` on iOS.
- Android `deleteContact` removes every linked source of the contact.
- On iOS `getCount` is slow on large address books (about 1.2 s for 6,600 contacts on a simulator), slower than `getAllWithoutPhotos`.
- `getAll` has no pagination yet; see the timings in [TEST_REPORT.md](TEST_REPORT.md).

## For AI coding agents

[skills/nitro-ui-contacts/SKILL.md](skills/nitro-ui-contacts/SKILL.md) describes setup and usage.

## License

MIT. Parts are adapted from react-native-contacts; see [UPSTREAM.md](UPSTREAM.md).
