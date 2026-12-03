import type { Contact, ContactInput, FormResult } from './Contacts.nitro'
import { ContactsError, toContactsError } from './errors'
import { native } from './native'

export type {
  Birthday, Contact, ContactInput, EmailAddress, PhoneNumber, PostalAddress, UrlAddress,
} from './Contacts.nitro'
export { ContactsError, type ContactsErrorCode } from './errors'

export type PickField = 'phone' | 'email' | 'address'

export interface PickContactOptions {
  /** Data returned besides the name. Default `['phone']`. */
  fields?: PickField[]
}

export interface ContactFormResult {
  status: 'saved' | 'cancelled' | 'unknown'
  recordID?: string
}

const PICK_FIELDS: readonly PickField[] = ['phone', 'email', 'address']
const MAX_LENGTH = 1000
const MAX_ITEMS = 100

const invalid = (message: string) => new ContactsError('E_INVALID_INPUT', message)

async function call<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (error) {
    throw toContactsError(error)
  }
}

function required(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw invalid(`${name} must be a non-empty string`)
  if (value.length > MAX_LENGTH) throw invalid(`${name} is too long`)
  return value.trim()
}

function checkLengths(value: unknown, path: string): void {
  if (typeof value === 'string' && value.length > MAX_LENGTH) throw invalid(`${path} is too long`)
  if (Array.isArray(value) && value.length > MAX_ITEMS) throw invalid(`${path} has too many items`)
  if (typeof value === 'object' && value !== null) {
    for (const [key, child] of Object.entries(value)) checkLengths(child, `${path}.${key}`)
  }
}

/** Drops `undefined` keys, so native code can treat presence as "change this field". */
function clean(contact: ContactInput): ContactInput {
  const output = Object.fromEntries(Object.entries(contact).filter(([, v]) => v !== undefined)) as ContactInput
  checkLengths(output, 'contact')
  const { birthday } = output
  if (birthday) {
    const { day, month, year } = birthday
    const ok = Number.isInteger(day) && day >= 1 && day <= 31 && Number.isInteger(month) && month >= 1 && month <= 12
    if (!ok || (year !== undefined && !Number.isInteger(year))) throw invalid('contact.birthday is not a valid date')
  }
  return output
}

const search = (kind: 'name' | 'phone' | 'email', query: string) =>
  call(() => native().search(kind, required(query, 'query')))

/** System picker. Needs no contacts permission. Resolves `null` when the user cancels. */
export const pickContact = (options: PickContactOptions = {}): Promise<Contact | null> =>
  call(async () => {
    const fields = [...new Set(options.fields ?? (['phone'] as PickField[]))]
    const unknown = fields.find((f) => !PICK_FIELDS.includes(f))
    if (unknown) throw invalid(`Unknown picker field "${unknown}"`)
    return (await native().pickContact(fields)) ?? null
  })

export const getAll = (): Promise<Contact[]> => call(() => native().getAll(true))
export const getAllWithoutPhotos = (): Promise<Contact[]> => call(() => native().getAll(false))
export const getCount = (): Promise<number> => call(() => native().getCount())

export const getContactById = (id: string): Promise<Contact | null> =>
  call(async () => (await native().getContactById(required(id, 'id'))) ?? null)

export const getPhotoForId = (id: string): Promise<string | null> =>
  call(async () => (await native().getPhotoForId(required(id, 'id'))) ?? null)

export const getContactsMatchingString = (query: string): Promise<Contact[]> => search('name', query)
export const getContactsByPhoneNumber = (phone: string): Promise<Contact[]> => search('phone', phone)
export const getContactsByEmailAddress = (email: string): Promise<Contact[]> => search('email', email)

export const addContact = (contact: ContactInput): Promise<Contact> =>
  call(async () => {
    const input = clean(contact)
    if (input.recordID !== undefined) throw invalid('addContact does not accept a recordID; use updateContact')
    if (Object.keys(input).length === 0) throw invalid('contact is empty')
    return native().addContact(input)
  })

export const updateContact = (contact: ContactInput & { recordID: string }): Promise<Contact> =>
  call(async () => {
    required(contact.recordID, 'contact.recordID')
    return native().updateContact(clean(contact))
  })

export const deleteContact = (contact: { recordID: string }): Promise<void> =>
  call(() => native().deleteContact(required(contact.recordID, 'contact.recordID')))

/** System "new contact" screen, prefilled. The user decides whether to save. */
export const openContactForm = (contact: ContactInput = {}): Promise<ContactFormResult> =>
  call(async () => (await native().openContactForm(clean(contact))) as FormResult as ContactFormResult)

const Contacts = {
  pickContact, getAll, getAllWithoutPhotos, getCount, getContactById, getPhotoForId,
  getContactsMatchingString, getContactsByPhoneNumber, getContactsByEmailAddress,
  addContact, updateContact, deleteContact, openContactForm,
}

export default Contacts
