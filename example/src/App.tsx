import { useRef, useState } from 'react'
import {
  Keyboard, ScrollView, ScrollViewContent, Text, TextInput, useColorScheme, useKeyboardInset, useSafeAreaInsets, View, type TextInputRef,
} from 'nitro-ui-renderer'
import Contacts, { ContactsError, type Contact } from 'nitro-ui-contacts'
import { PERMISSIONS, request, requestMultiple } from 'nitro-ui-permissions'
import { runChecks } from './checks'
import { Avatar, Button, Card, ios, palette, useTap, type Colors } from './ui'

// Everything this demo writes is synthetic and carries this company name.
const MARK = 'Demo (synthetic)'
const SAMPLES = [
  { givenName: 'Ada', familyName: 'Lovelace', number: '+44 20 7946 0018', email: 'ada@example.com' },
  { givenName: 'Grace', familyName: 'Hopper', number: '+1 202 555 0143', email: 'grace@example.com' },
  { givenName: 'Zoë', familyName: 'Müller', number: '+49 30 23125 090', email: 'zoe@example.com' },
]

const describe = (contact: Contact) =>
  contact.phoneNumbers[0]?.number ?? contact.emailAddresses[0]?.email ?? (contact.company || 'No phone or email')

function ContactRow({ contact, colors, selected, onSelect }: {
  contact: Contact; colors: Colors; selected: boolean; onSelect: (contact: Contact) => void
}) {
  const gestures = useTap(() => onSelect(contact))
  return (
    <View
      gestureRecognizers={gestures}
      style={{ background: selected ? colors.tint : colors.surface, cornerRadius: 14 }}
      layout={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 10 }}
    >
      <Avatar name={contact.displayName} colors={colors} />
      <View layout={{ flex: 1, gap: 2 }}>
        <Text fontSize={16} fontWeight="medium" color={colors.label}>{contact.displayName || 'No name'}</Text>
        <Text fontSize={13} color={colors.secondary}>{describe(contact)}</Text>
      </View>
    </View>
  )
}

export function App() {
  const colors = palette(useColorScheme() === 'dark')
  const insets = useSafeAreaInsets()
  const keyboard = useKeyboardInset()
  const [picked, setPicked] = useState<Contact | null>(null)
  const [list, setList] = useState<Contact[]>([])
  const [selected, setSelected] = useState<Contact | null>(null)
  const [count, setCount] = useState<number | null>(null)
  const [log, setLog] = useState({ call: 'Ready', result: 'Pick a contact. No permission is needed.', failed: false })
  const input = useRef<TextInputRef>(null)

  const run = (call: string, work: () => Promise<string>) => {
    Keyboard.dismiss()
    setLog({ call, result: 'Working', failed: false })
    work().then(
      (result) => setLog({ call, result, failed: false }),
      (error: unknown) => setLog({
        call, failed: true,
        result: error instanceof ContactsError ? `${error.code}: ${error.message}` : String(error),
      }),
    )
  }

  const reload = async () => {
    const all = await Contacts.getAllWithoutPhotos()
    setList(all)
    setCount(all.length)
    return all
  }

  const pick = (field: 'phone' | 'email') => run(`pickContact({ fields: ['${field}'] })`, async () => {
    const contact = await Contacts.pickContact({ fields: [field] })
    if (!contact) return 'Cancelled, resolved null'
    setPicked(contact)
    return `Picked ${contact.displayName}`
  })

  const allow = () => run('nitro-ui-permissions: request contacts', async () => {
    if (ios) return `Status: ${await request(PERMISSIONS.IOS.CONTACTS)}`
    const result = await requestMultiple([PERMISSIONS.ANDROID.READ_CONTACTS, PERMISSIONS.ANDROID.WRITE_CONTACTS])
    return `Status: ${Object.values(result).join(', ')}`
  })

  const loadAll = () => run('getAllWithoutPhotos()', async () => `${(await reload()).length} contacts`)

  const search = () => {
    // Read the field itself: change events can lag behind the last keystrokes.
    const query = input.current?.text ?? ''
    run(`getContactsMatchingString('${query}')`, async () => {
      const found = await Contacts.getContactsMatchingString(query)
      setList(found)
      return `${found.length} match${found.length === 1 ? '' : 'es'}`
    })
  }

  const addSamples = () => run('addContact(sample) x3', async () => {
    for (const s of SAMPLES) {
      await Contacts.addContact({
        givenName: s.givenName, familyName: s.familyName, company: MARK, jobTitle: 'Engineer',
        phoneNumbers: [{ label: 'mobile', number: s.number }],
        emailAddresses: [{ label: 'work', email: s.email }],
      })
    }
    await reload()
    return 'Added 3 synthetic contacts'
  })

  const form = () => run('openContactForm(prefill)', async () => {
    const result = await Contacts.openContactForm({
      givenName: 'Alan', familyName: 'Turing', company: MARK,
      phoneNumbers: [{ label: 'mobile', number: '+44 20 7946 0911' }],
    })
    if (result.status !== 'cancelled' && count !== null) await reload()
    return `Form ${result.status}`
  })

  // Writes only ever target contacts this demo created.
  const own = () => {
    if (!selected) throw new Error('Tap a contact first')
    if (selected.company !== MARK) throw new Error('Select a contact marked "Demo (synthetic)"')
    return selected
  }

  const update = () => run('updateContact({ jobTitle })', async () => {
    const target = own()
    const next = await Contacts.updateContact({ recordID: target.recordID, jobTitle: 'Principal engineer' })
    setSelected(next)
    await reload()
    return `${next.displayName}: ${next.jobTitle}, ${next.phoneNumbers.length} phone kept`
  })

  const remove = () => run('deleteContact(selected)', async () => {
    const target = own()
    await Contacts.deleteContact(target)
    setSelected(null)
    await reload()
    return `Deleted ${target.displayName}`
  })

  const photo = () => run('getPhotoForId(selected)', async () => {
    if (!selected) throw new Error('Tap a contact first')
    return (await Contacts.getPhotoForId(selected.recordID)) ? 'Photo cached to a file URI' : 'No photo, resolved null'
  })

  const selfTest = () => run('on-device checks', async () => {
    const { passed, failed } = await runChecks(MARK)
    if (failed.length) throw new Error(`${passed} passed, failed: ${failed.join(', ')}`)
    return `${passed} of ${passed} checks passed`
  })

  const row = { flexDirection: 'row', gap: 10 } as const

  return (
    <View style={{ background: colors.background }} layout={{ flex: 1 }}>
      <ScrollView layout={{ flex: 1 }} contentInsetAdjustmentBehavior="never">
        <ScrollViewContent
          layout={{ paddingTop: insets.top + 16, paddingBottom: 16, paddingHorizontal: 16, gap: 14 }}
        >
          <View layout={{ gap: 4, paddingHorizontal: 4 }}>
            <Text fontSize={32} fontWeight="bold" color={colors.label}>Contacts</Text>
            <Text fontSize={15} color={colors.secondary}>nitro-ui-contacts demo</Text>
          </View>

          <Card colors={colors}>
            <View layout={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Avatar name={picked?.displayName ?? ''} colors={colors} size={56} />
              <View layout={{ flex: 1, gap: 2 }}>
                <Text fontSize={19} fontWeight="semibold" color={colors.label}>
                  {picked?.displayName ?? 'Nobody picked yet'}
                </Text>
                <Text fontSize={14} color={colors.secondary}>
                  {picked ? describe(picked) : 'The system picker shares only your choice.'}
                </Text>
              </View>
            </View>
            <View layout={row}>
              <Button title="Pick a phone" kind="filled" flex={1} colors={colors} onPress={() => pick('phone')} />
              <Button title="Pick an email" flex={1} colors={colors} onPress={() => pick('email')} />
            </View>
          </Card>

          <Card colors={colors}>
            <View layout={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text fontSize={17} fontWeight="semibold" color={colors.label}>Address book</Text>
              <Text fontSize={14} color={colors.secondary}>{count === null ? 'Needs access' : `${count} contacts`}</Text>
            </View>
            <View layout={row}>
              <Button title="Allow access" flex={1} colors={colors} onPress={allow} />
              <Button title="Load all" flex={1} colors={colors} onPress={loadAll} />
            </View>
            <View layout={row}>
              <View style={{ background: colors.background, cornerRadius: 14 }} layout={{ flex: 1 }}>
                <TextInput
                  ref={input}
                  placeholder="Search by name"
                  layout={{ height: 48, paddingHorizontal: 14 }}
                />
              </View>
              <Button title="Search" colors={colors} onPress={search} />
            </View>
            <View layout={row}>
              <Button title="Add samples" flex={1} colors={colors} onPress={addSamples} />
              <Button title="New contact" flex={1} colors={colors} onPress={form} />
            </View>
            <View layout={row}>
              <Button title="Update" flex={1} colors={colors} onPress={update} />
              <Button title="Photo" flex={1} colors={colors} onPress={photo} />
              <Button title="Delete" kind="danger" flex={1} colors={colors} onPress={remove} />
            </View>
            <Button title="Run checks" colors={colors} onPress={selfTest} />
          </Card>

          {list.length > 0 ? (
            <Card colors={colors} gap={4}>
              {list.slice(0, 50).map((contact) => (
                <ContactRow
                  key={contact.recordID} contact={contact} colors={colors}
                  selected={selected?.recordID === contact.recordID} onSelect={setSelected}
                />
              ))}
            </Card>
          ) : null}
        </ScrollViewContent>
      </ScrollView>

      <View
        style={{ background: colors.surface }}
        layout={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: Math.max(insets.bottom, keyboard) + 10, gap: 3 }}
      >
        <Text fontSize={12} fontWeight="medium" color={colors.secondary}>{log.call}</Text>
        <Text fontSize={15} fontWeight="semibold" color={log.failed ? colors.danger : colors.label}>{log.result}</Text>
      </View>
    </View>
  )
}
