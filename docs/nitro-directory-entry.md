# Proposed NitroUI Directory entry (not submitted)

Repository: https://github.com/Simek/nitro-directory. Append to `nitroui-libraries.json5` after npm publish:

```json5
  {
    githubUrl: 'https://github.com/trentiums/nitro-ui-contacts',
    ios: true,
    android: true,
  },
```

Checked against `nitroui-libraries.schema.json` on 2026-12-03 (`githubUrl` required; `npmPkg` only needed when it differs). Then run `bun data:update` and `bun data:validate` there before opening the PR.
