---
name: nitro-ui-contacts
description: Use when a NitroUI app needs to pick, read, search, create, edit or delete device contacts, or migrate from react-native-contacts.
---

# nitro-ui-contacts

Contacts for standalone NitroUI apps (`nitro-ui-core` 0.2.x). Not for React Native or Expo apps.

```sh
bun add nitro-ui-contacts
bun run nitro-ui prepare
```

Rebuild the native app. `0.0.x` releases are empty placeholders.

## Choose the smallest access

1. The user picks one person: `Contacts.pickContact({ fields: ['phone'] })`. No setup, no permission. Returns `null` on cancel. Below Android 17 ask for one field.
2. Otherwise add `NSContactsUsageDescription` (iOS) and `READ_CONTACTS`, plus `WRITE_CONTACTS` for writes (Android), and request access yourself (e.g. `nitro-ui-permissions`). This library never prompts.

Tell the user what you added.

## API

`pickContact`, `getAll`, `getAllWithoutPhotos` (prefer for lists), `getCount`, `getContactById`, `getContactsMatchingString`, `getContactsByPhoneNumber`, `getContactsByEmailAddress`, `getPhotoForId`, `addContact`, `updateContact` (omitted fields untouched, a passed list replaces it), `deleteContact({ recordID })`, `openContactForm` (`status`: saved, cancelled, unknown).

Rejections are `ContactsError` with `code`. Handle `E_PERMISSION_DENIED`.

Not available: groups, notes, instant-message addresses, writing photos, view/edit existing contact, permission functions.
