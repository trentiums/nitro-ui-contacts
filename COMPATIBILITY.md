# Compatibility

## Versions built against

| Component | Version |
| --- | --- |
| nitro-ui-core / renderer / cli | 0.2.1 |
| nitro-core, nitrogen | 1.0.0-alpha.nightly.137.gd4793c40b8b8 (pinned) |
| Xcode | 27.2 |
| iOS deployment target | 16 |
| JDK | 21 |
| Bun | 1.4.5 |

Android minimum SDK built with: 26 (the NitroUI app default).

## Parity with react-native-contacts 8.0.10

| Upstream | Here |
| --- | --- |
| `getAll`, `getAllWithoutPhotos`, `getCount`, `getContactById`, `getPhotoForId` | yes |
| `getContactsMatchingString`, `getContactsByPhoneNumber`, `getContactsByEmailAddress` | yes; iOS name search does not match company |
| `addContact`, `deleteContact` | yes |
| `updateContact` | yes; resolves the saved contact |
| `openContactForm` | yes; resolves `{ status, recordID? }` |
| `openExistingContact`, `viewExistingContact`, `editExistingContact` | no |
| `checkPermission`, `requestPermission` | no, by design |
| `writePhotoToPath`, `iosEnableNotesUsage` | no |
| Groups (`getGroups` and related) | no |
| `note`, `imAddresses`, `backTitle`, writing photos | no |

New here: `pickContact`.

## OS behaviour

**iOS**
- `limited` access (iOS 18+): reads return only the contacts the user shared. Implemented, not yet verified.
- The picker runs out of process and needs no authorization.
- Contacts are unified: one `recordID` can combine several accounts.
- Contact notes need an Apple entitlement and are not supported.

**Android**
- API 37+: `android.provider.action.PICK_CONTACTS` system picker.
- Below 37: `ACTION_PICK`. Implemented, not yet verified.
- Read-only is decided from the account's sync adapter (`supportsUploading`). `update` writes only to writable sources; `delete` refuses if any source is read-only.
- New contacts are inserted with no account (local). Behaviour on devices whose default account is a cloud account is unverified.
- `openContactForm` never reports `cancelled`.
- `MANAGE_CONTACTS` and other newer provider permissions were not evaluated and are not used.

## Planned for 0.2

Multi-select picker, pagination and field selection, view/edit existing contact, change events, iOS limited-access expansion, groups and accounts.
