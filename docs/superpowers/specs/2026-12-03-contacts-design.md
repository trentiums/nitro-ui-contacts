# nitro-ui-contacts v0.1.0 design

Intent: a small, working contacts library for standalone NitroUI with a react-native-contacts-like API
and privacy defaults. Approved by the maintainer on 2026-12-03.

Approaches considered:
1. New standalone package following nitro-ui-permissions conventions, adapting upstream native logic. **Chosen.**
2. Contribute to an existing React Native Nitro contacts library: does not serve standalone NitroUI.

Decisions
- Nitro v1 HybridObject `ContactsNative`; thin TypeScript layer validates input and maps errors to `ContactsError`.
- Contact shape follows react-native-contacts. `note` and `imAddresses` are not in v0.1.
- `pickContact({ fields })`, default `['phone']`, needs no permission on either platform where the OS allows it.
  Android < 17 without READ_CONTACTS cannot return more than one data field: rejects `E_UNSUPPORTED`.
- Never requests permissions and ships no manifest permissions.
- `updateContact`: omitted fields are untouched; a provided list replaces that list.
- `getAll` takes no options in v0.1 (pagination is v0.2).
- Errors: E_PERMISSION_DENIED, E_PERMISSION_RESTRICTED, E_UNSUPPORTED, E_NOT_FOUND, E_READ_ONLY,
  E_INVALID_INPUT, E_NO_ACTIVITY, E_BUSY, E_NATIVE. Picker cancellation resolves `null`.
