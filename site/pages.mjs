// Page content. HTML strings; `code(lang, text)` renders a copyable block.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const code = (label, text) => `<figure class="code"><figcaption>${label}<button type="button" class="copy">Copy</button></figcaption><pre><code>${esc(text.trim())}</code></pre></figure>`
const table = (head, rows) => `<div class="scroll"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
const c = (s) => `<code>${s}</code>`
const repo = 'https://github.com/trentiums/nitro-ui-contacts'

// code: [colour class from site.css, meaning, what to do]
const ERRORS = {
  E_PERMISSION_DENIED: ['blocked', 'Access was never requested, was denied, or was revoked.', 'Ask for access, or fall back to the picker.'],
  E_PERMISSION_RESTRICTED: ['blocked', 'iOS restricts contacts on this device.', 'Offer the picker or hide the feature.'],
  E_UNSUPPORTED: ['unavailable', 'This OS or setup cannot do what was asked.', 'Ask for fewer picker fields, or add the usage description.'],
  E_NOT_FOUND: ['denied', 'No contact has this <code>recordID</code>.', 'Reload your list.'],
  E_READ_ONLY: ['unavailable', 'The contact or its account does not accept writes.', 'Show it without edit or delete.'],
  E_INVALID_INPUT: ['limited', 'An argument is missing, too long or malformed.', 'Fix the call.'],
  E_NO_ACTIVITY: ['denied', 'There is no screen to present from.', 'Call again while your app is in the foreground.'],
  E_BUSY: ['limited', 'A contact screen is already open.', 'Ignore the second tap.'],
  E_NATIVE: ['blocked', 'The platform failed.', 'Log the code, not contact data, and let the user retry.'],
}
const chip = (s) => `<span class="chip ${ERRORS[s][0]}"><i></i>${s}</span>`

export default [
  { slug: 'index', group: 'Begin', nav: 'Overview', title: 'Contacts for NitroUI',
    lead: 'A system contact picker and native contacts for iOS and Android, with an API close to react-native-contacts. No React Native or Expo runtime.',
    body: `
<p class="actions"><a class="button" href="start.html">Get started</a><a class="button ghost" href="api.html">Read the API</a></p>
${code('Terminal', 'bun add nitro-ui-contacts\nbun run nitro-ui prepare')}
<h2>See it run</h2>
<div class="phones">
<figure><img src="demo-ios.gif" width="360" height="783" alt="Example app picking and editing synthetic contacts on an iOS simulator"><figcaption>iOS simulator</figcaption></figure>
<figure><img src="demo-android.gif" width="360" height="800" alt="Example app picking and editing synthetic contacts on an Android emulator"><figcaption>Android 17 emulator</figcaption></figure>
</div>
<h2>Pick one person, ask for nothing</h2>
<p>The system picker returns only what the user chose, with no contacts permission.</p>
${code('TypeScript', `import Contacts from 'nitro-ui-contacts'

const picked = await Contacts.pickContact() // null when cancelled`)}
<h2>What you get</h2>
<ul>
<li>The library never prompts and adds no manifest permissions.</li>
<li>Read, count, search and photos; add, partial update and delete.</li>
<li>The system “new contact” screen, prefilled.</li>
<li>Typed errors. A missing permission is never an empty list.</li>
<li>No networking, analytics or logging of contact data.</li>
</ul>
<p class="note">This is an early release (0.1.0) for NitroUI 0.2.x, which is built on an alpha of Nitro. <a href="platforms.html#tested">See what has been tested</a>.</p>` },

  { slug: 'start', group: 'Begin', nav: 'Getting started', title: 'Getting started',
    lead: 'From an empty NitroUI app to a picked contact, then to the whole address book.',
    body: `
<h2>Requirements</h2><p>NitroUI 0.2.x, iOS 16 or later, Android 8.0 (API 26) or later.</p>
<h2>1. Install</h2>${code('Terminal', 'bun add nitro-ui-contacts\nbun run nitro-ui prepare')}
<p>Then rebuild the native app.</p>
<h2>2. Use the picker</h2><p>No configuration needed.</p>
${code('TypeScript', `const picked = await Contacts.pickContact({ fields: ['email'] })
const email = picked?.emailAddresses[0]?.email`)}
<h2>3. Only if you need more</h2>
<p>Declare what you use with the <a href="configure.html">setup builder</a>, then request access yourself. <a href="https://trentiums.github.io/nitro-ui-permissions/">nitro-ui-permissions</a> is one optional way; on iOS list ${c('Contacts')} in its config.</p>
${code('TypeScript', `import { Platform } from 'nitro-ui-core'
import { PERMISSIONS, request, requestMultiple } from 'nitro-ui-permissions'

if (Platform.OS === 'ios') await request(PERMISSIONS.IOS.CONTACTS)
else await requestMultiple([PERMISSIONS.ANDROID.READ_CONTACTS, PERMISSIONS.ANDROID.WRITE_CONTACTS])

const contacts = await Contacts.getAllWithoutPhotos()`)}
<h2>Try the example app</h2><p>It writes contacts, so use a throwaway simulator or emulator.</p>${code('Terminal', `git clone ${repo}\ncd nitro-ui-contacts && bun install\ncd example && bun run ios      # or: bun run android`)}` },

  { slug: 'configure', group: 'Begin', nav: 'Configuration', title: 'Setup builder',
    lead: 'Tick what your app does and copy exactly what it needs.',
    body: `
<h2>What does your app do?</h2>
<fieldset class="picks" id="workflows"><legend>Workflows</legend>
<label><input type="checkbox" value="picker" checked>Pick a contact</label>
<label><input type="checkbox" value="read">Read and search</label>
<label><input type="checkbox" value="write">Add, update, delete</label>
<label><input type="checkbox" value="form">New-contact screen</label></fieldset>
${code('ios Info.plist', ' ').replace('<code>', '<code id="out-plist">')}
${code('AndroidManifest.xml', ' ').replace('<code>', '<code id="out-manifest">')}
<p>The library never edits these files and never asks for access. Stores review broad contacts access, so prefer the picker where it is enough.</p>` },

  { slug: 'access', group: 'Understand', nav: 'Access and errors', title: 'Access and errors',
    lead: 'What each kind of call needs, and what to do when it rejects.',
    body: `
<h2>Access needed</h2>
${table(['Calls', 'iOS', 'Android'], [
  [c('pickContact'), 'none', 'none'],
  ['Read, count, search, photo', 'full or limited access', c('READ_CONTACTS')],
  ['Add, update, delete', 'full or limited access', `${c('READ_CONTACTS')} and ${c('WRITE_CONTACTS')}`],
  [c('openContactForm'), 'usage description', 'none'],
])}
<p class="note">Below Android 17 without ${c('READ_CONTACTS')}, the picker returns one field. Asking for more rejects with ${c('E_UNSUPPORTED')}.</p>
<h2>Explorer</h2>
<div class="explorer"><div role="tablist" aria-label="Error code">${Object.keys(ERRORS).map((s, i) => `<button type="button" role="tab" id="tab-${s}" aria-controls="panel-${s}" aria-selected="${i === 0}" class="chip ${ERRORS[s][0]}"><i></i>${s}</button>`).join('')}</div>
${Object.entries(ERRORS).map(([s, [, m, d]], i) => `<div role="tabpanel" id="panel-${s}" aria-labelledby="tab-${s}"${i === 0 ? '' : ' hidden'}><p><strong>Means</strong> ${m}</p><p><strong>Do</strong> ${d}</p></div>`).join('')}</div>
<h2>Handle them</h2>
${code('TypeScript', `try {
  return await Contacts.getAllWithoutPhotos()
} catch (error) {
  if (error instanceof ContactsError && error.code === 'E_PERMISSION_DENIED') return showAccessPrompt()
  throw error
}`)}` },

  { slug: 'api', group: 'Reference', nav: 'API', title: 'API reference',
    lead: 'All functions return promises. Use the default Contacts export or import them by name.',
    body: [
      ['pickContact', 'pickContact({ fields? }): Promise<Contact | null>', `System picker. ${c('fields')} is any of ${c('phone')}, ${c('email')}, ${c('address')}; default ${c('phone')}. The result carries the name and those lists only.`, `const picked = await Contacts.pickContact({ fields: ['phone', 'email'] })`],
      ['getAll', 'getAll() / getAllWithoutPhotos(): Promise<Contact[]>', `${c('getAll')} also writes thumbnails to the app cache. Prefer the other for lists.`, `const contacts = await Contacts.getAllWithoutPhotos()`],
      ['getCount', 'getCount(): Promise<number>', 'Number of contacts your app can see.', `const count = await Contacts.getCount()`],
      ['getContactById', 'getContactById(id): Promise<Contact | null>', `${c('null')} when there is none.`, `const contact = await Contacts.getContactById(recordID)`],
      ['search', 'getContactsMatchingString / ByPhoneNumber / ByEmailAddress(text): Promise<Contact[]>', 'Native search. On iOS the string search matches names only.', `await Contacts.getContactsMatchingString('Ada')
await Contacts.getContactsByPhoneNumber('+44 20 7946 0018')
await Contacts.getContactsByEmailAddress('ada@example.com')`],
      ['getPhotoForId', 'getPhotoForId(id): Promise<string | null>', `A ${c('file://')} URI in the app cache.`, `const uri = await Contacts.getPhotoForId(recordID)`],
      ['addContact', 'addContact(contact): Promise<Contact>', 'Saves and returns the new contact.', `const created = await Contacts.addContact({
  givenName: 'Ada',
  familyName: 'Lovelace',
  phoneNumbers: [{ label: 'mobile', number: '+44 20 7946 0018' }],
})`],
      ['updateContact', 'updateContact({ recordID, ... }): Promise<Contact>', 'Omitted fields stay as they are. A list you pass replaces that list.', `await Contacts.updateContact({ recordID, jobTitle: 'Engineer' })`],
      ['deleteContact', 'deleteContact({ recordID }): Promise<void>', 'On Android this removes every linked source of the contact.', `await Contacts.deleteContact({ recordID })`],
      ['openContactForm', "openContactForm(contact?): Promise<{ status, recordID? }>", `${c('status')} is ${c('saved')}, ${c('cancelled')} or ${c('unknown')}. Android never reports ${c('cancelled')}.`, `const { status } = await Contacts.openContactForm({ givenName: 'Ada' })`],
    ].map(([id, sig, text, ex]) => `<h2 id="${id}">${id === 'search' ? 'Search' : id}</h2><p class="sig"><code>${esc(sig)}</code></p><p>${text}</p>${code('TypeScript', ex)}`).join('') +
    `<h2>Contact</h2>${table(['Field', 'Type'], [
      [c('recordID') + ', ' + c('displayName'), 'string'],
      ['prefix, givenName, middleName, familyName, suffix', 'string'],
      ['company, department, jobTitle', 'string'],
      [c('phoneNumbers'), c('{ label, number }[]')], [c('emailAddresses'), c('{ label, email }[]')],
      [c('postalAddresses'), 'label, street, city, state, postCode, country and more'], [c('urlAddresses'), c('{ label, url }[]')],
      [c('birthday'), c('{ day, month, year? }') + ', optional'],
      [c('hasThumbnail') + ', ' + c('thumbnailPath'), 'boolean, string'], [c('isStarred'), 'boolean, Android only'],
    ])}` },

  { slug: 'recipes', group: 'Build', nav: 'Recipes', title: 'Recipes', lead: 'Patterns for common screens.',
    body: `
<h2>Invite a friend</h2><p>No permission and nothing stored.</p>
${code('TypeScript', `const friend = await Contacts.pickContact({ fields: ['email'] })
if (friend) invite(friend.emailAddresses[0]?.email)`)}
<h2>Save a business card</h2><p>Let the user review and save in the system screen.</p>
${code('TypeScript', `await Contacts.openContactForm({
  givenName: 'Ada',
  company: 'Analytical Engines',
  emailAddresses: [{ label: 'work', email: 'ada@example.com' }],
})`)}
<h2>Add a phone number without losing the others</h2>
${code('TypeScript', `const contact = await Contacts.getContactById(id)
if (contact) await Contacts.updateContact({
  recordID: id,
  phoneNumbers: [...contact.phoneNumbers, { label: 'work', number: '+1 202 555 0143' }],
})`)}
<h2>Fall back to the picker</h2>
${code('TypeScript', `async function chooseFrom() {
  try { return await Contacts.getAllWithoutPhotos() }
  catch (error) {
    if (!(error instanceof ContactsError) || error.code !== 'E_PERMISSION_DENIED') throw error
    const one = await Contacts.pickContact()
    return one ? [one] : []
  }
}`)}` },

  { slug: 'platforms', group: 'Understand', nav: 'Platform notes', title: 'Platform notes', lead: 'Where iOS and Android behave differently, and what has been run.',
    body: `
<h2>iOS</h2><ul>
<li>With limited access (iOS 18+), reads return only the shared contacts.</li>
<li>One ${c('recordID')} can combine several accounts.</li>
<li>Name search does not match company.</li>
<li>${c('getCount')} is slow on large address books: about 1.2 s for 6,600 contacts on a simulator.</li>
<li>Contact notes are not supported.</li></ul>
<h2>Android</h2><ul>
<li>Android 17+ uses the system contacts picker.</li>
<li>${c('openContactForm')} never reports ${c('cancelled')}.</li>
<li>Delete refuses if any linked source is read-only.</li>
<li>New contacts are saved with no account.</li></ul>
<h2 id="tested">What has been tested</h2>
${table(['Area', 'iOS 26.5 simulator', 'Android 17 emulator'], [
  ['Picker without permission, cancel', 'Run', 'Run'],
  ['Read, search, add, update, delete', 'Run', 'Run'],
  ['New-contact screen, save', 'Run', 'Run'],
  ['Limited access', 'Not run', 'n/a'],
  ['Picker below Android 17', 'n/a', 'Not run'],
  ['Read-only contacts, photos with an image', 'Not run', 'Not run'],
  ['Physical devices', 'Not run', 'Not run'],
])}
<p>The <a href="${repo}/blob/main/TEST_REPORT.md">test report</a> lists each scenario and timing.</p>` },

  { slug: 'migrate', group: 'Build', nav: 'Migrating', title: 'Migrating from react-native-contacts', lead: 'Method names and the contact shape carry over. A few things change.',
    body: `
<h2>The import</h2>${code('Before', "import Contacts from 'react-native-contacts'")}${code('After', "import Contacts from 'nitro-ui-contacts'")}
<h2>Changed</h2>
${table(['Method', 'Now'], [
  [`${c('checkPermission')}, ${c('requestPermission')}`, 'Removed. Use a permissions library.'],
  [c('updateContact'), 'Resolves the saved contact.'],
  [c('openContactForm'), `Resolves ${c('{ status, recordID? }')}.`],
  [c('getPhotoForId'), `Resolves ${c('null')} when there is no photo.`],
  [c('pickContact'), 'New.'],
])}
<h2>Not supported yet</h2><p>View or edit an existing contact, ${c('writePhotoToPath')}, groups, notes, instant-message addresses and writing photos. See <a href="${repo}/blob/main/COMPATIBILITY.md">compatibility</a>.</p>` },

  { slug: 'agents', group: 'Build', nav: 'AI agents', title: 'For AI coding agents', lead: 'A skill ships in the package that teaches an agent to install, configure and call the library.',
    body: `
<h2>Add the skill to your app</h2>${code('Terminal', 'mkdir -p .agents/skills\ncp -R node_modules/nitro-ui-contacts/skills/nitro-ui-contacts .agents/skills/')}
<p>Use ${c('.claude/skills/')} instead for Claude Code.</p>
<h2>What it covers</h2><ul><li>Choosing the smallest access.</li><li>Native configuration and the API.</li></ul>
<p><a href="${repo}/blob/main/skills/nitro-ui-contacts/SKILL.md">Read the skill on GitHub</a>.</p>` },
]
