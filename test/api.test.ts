import { beforeEach, describe, expect, mock, test } from 'bun:test'

type Call = [string, ...unknown[]]
const calls: Call[] = []
let failure: Error | undefined

const record = async <T>(call: Call, value: T): Promise<T> => {
  calls.push(call)
  if (failure) throw failure
  return value
}

const fake = {
  pickContact: (f: string[]) => record(['pickContact', f], undefined),
  getAll: (p: boolean) => record(['getAll', p], []),
  getCount: () => record(['getCount'], 3),
  getContactById: (id: string) => record(['getContactById', id], undefined),
  search: (k: string, q: string) => record(['search', k, q], []),
  addContact: (c: object) => record(['addContact', c], { recordID: '1' }),
  updateContact: (c: object) => record(['updateContact', c], { recordID: '1' }),
  deleteContact: (id: string) => record(['deleteContact', id], undefined),
  openContactForm: (c: object) => record(['openContactForm', c], { status: 'cancelled' }),
  getPhotoForId: (id: string) => record(['getPhotoForId', id], undefined),
}

mock.module('../src/Contacts.nitro', () => ({ ContactsNative: class { constructor() { return fake } } }))

const { default: Contacts, ContactsError } = await import('../src/index')

beforeEach(() => { calls.length = 0; failure = undefined })

const code = async (run: () => Promise<unknown>) => {
  try { await run() } catch (e) { expect(e).toBeInstanceOf(ContactsError); return (e as InstanceType<typeof ContactsError>).code }
  return 'no error'
}

describe('reads', () => {
  test('picker defaults to the phone field and maps cancel to null', async () => {
    expect(await Contacts.pickContact()).toBeNull()
    expect(calls).toEqual([['pickContact', ['phone']]])
  })
  test('picker de-duplicates fields and rejects unknown ones', async () => {
    await Contacts.pickContact({ fields: ['email', 'email', 'phone'] })
    expect(calls).toEqual([['pickContact', ['email', 'phone']]])
    expect(await code(() => Contacts.pickContact({ fields: ['note' as never] }))).toBe('E_INVALID_INPUT')
  })
  test('getAll variants', async () => {
    await Contacts.getAll(); await Contacts.getAllWithoutPhotos()
    expect(calls).toEqual([['getAll', true], ['getAll', false]])
  })
  test('missing records are null', async () => {
    expect(await Contacts.getContactById('7')).toBeNull()
    expect(await Contacts.getPhotoForId('7')).toBeNull()
  })
  test('searches', async () => {
    await Contacts.getContactsMatchingString(' Ada ')
    await Contacts.getContactsByPhoneNumber('+1 555')
    await Contacts.getContactsByEmailAddress('a@example.com')
    expect(calls).toEqual([['search', 'name', 'Ada'], ['search', 'phone', '+1 555'], ['search', 'email', 'a@example.com']])
  })
  test('blank query and id are invalid and never reach native', async () => {
    expect(await code(() => Contacts.getContactsMatchingString('  '))).toBe('E_INVALID_INPUT')
    expect(await code(() => Contacts.getContactById(''))).toBe('E_INVALID_INPUT')
    expect(calls).toEqual([])
  })
})

describe('writes', () => {
  test('add refuses a recordID and an empty contact', async () => {
    expect(await code(() => Contacts.addContact({ recordID: '1', givenName: 'A' }))).toBe('E_INVALID_INPUT')
    expect(await code(() => Contacts.addContact({}))).toBe('E_INVALID_INPUT')
  })
  test('update requires a recordID and sends only provided fields', async () => {
    expect(await code(() => Contacts.updateContact({ givenName: 'A' } as never))).toBe('E_INVALID_INPUT')
    await Contacts.updateContact({ recordID: '1', jobTitle: 'Dev', company: undefined })
    expect(calls).toEqual([['updateContact', { recordID: '1', jobTitle: 'Dev' }]])
  })
  test('delete requires a recordID', async () => {
    expect(await code(() => Contacts.deleteContact({ recordID: '' }))).toBe('E_INVALID_INPUT')
    await Contacts.deleteContact({ recordID: '9' })
    expect(calls).toEqual([['deleteContact', '9']])
  })
  test('rejects bad birthday and over-long values', async () => {
    expect(await code(() => Contacts.addContact({ givenName: 'A', birthday: { day: 1, month: 13 } }))).toBe('E_INVALID_INPUT')
    expect(await code(() => Contacts.addContact({ givenName: 'a'.repeat(1001) }))).toBe('E_INVALID_INPUT')
  })
  test('form without prefill', async () => {
    expect(await Contacts.openContactForm()).toEqual({ status: 'cancelled' })
    expect(calls).toEqual([['openContactForm', {}]])
  })
})

describe('errors', () => {
  test('native codes become ContactsError', async () => {
    failure = new Error('NitroContacts: [E_PERMISSION_DENIED] Contacts access is not granted')
    expect(await code(() => Contacts.getCount())).toBe('E_PERMISSION_DENIED')
  })
  test('unknown native failures are E_NATIVE', async () => {
    failure = new Error('boom')
    expect(await code(() => Contacts.getAll())).toBe('E_NATIVE')
  })
})
