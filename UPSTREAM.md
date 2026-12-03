# Upstream sources

## react-native-contacts

- Repository: https://github.com/morenoh149/react-native-contacts
- Pinned commit: `3028dce82826751198f9602e858d7049a86eea42` (version 8.0.10 in `package.json`)
- License: MIT

The code here is rewritten in Swift and Kotlin; these parts follow upstream's API, data shapes, queries or mapping:

| This repository | Upstream |
| --- | --- |
| `src/Contacts.nitro.ts`, `src/index.ts` (names, `Contact` shape) | `type.ts`, `index.ts`, `index.d.ts` |
| `ios/ContactMapper.swift`, `ios/HybridContactsNative.swift` | `ios/RCTContacts/RCTContacts.mm` |
| `android/.../ContactStore.kt` | `android/src/main/java/com/rt2zz/reactnativecontacts/ContactsProvider.java`, `impl/ContactsManagerImpl.java` |

### Upstream license text

```
The MIT License (MIT)

Copyright (c) 2016

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Other references

- [nitro-ui-permissions](https://github.com/trentiums/nitro-ui-permissions) (same maintainers): package layout, `Package.swift`, Android Activity initializer pattern.
- [taste-skill](https://github.com/Leonxlnx/taste-skill) `952435f63acece7d2fcb4b4d3c1786c1c43603e0`: design principles for the example app only; no code or scripts used.
- https://github.com/omarsdev/react-native-contacts: listed for pagination and change tracking; not inspected, nothing used. Review it before the 0.2 work.
