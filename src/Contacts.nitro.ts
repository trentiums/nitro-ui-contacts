import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/ContactsNative'

export interface EmailAddress {
  label: string
  email: string
}

export interface PhoneNumber {
  label: string
  number: string
}

export interface PostalAddress {
  label: string
  formattedAddress: string
  street: string
  pobox: string
  neighborhood: string
  city: string
  region: string
  state: string
  postCode: string
  country: string
}

export interface UrlAddress {
  label: string
  url: string
}

export interface Birthday {
  day: number
  /** 1-12 */
  month: number
  /** Absent when the stored birthday has no year. */
  year?: number
}

export interface Contact {
  /** Platform identifier. Not stable across devices; may change when the OS merges contacts. */
  recordID: string
  displayName: string
  prefix: string
  givenName: string
  middleName: string
  familyName: string
  suffix: string
  company: string
  department: string
  jobTitle: string
  phoneNumbers: PhoneNumber[]
  emailAddresses: EmailAddress[]
  postalAddresses: PostalAddress[]
  urlAddresses: UrlAddress[]
  birthday?: Birthday
  hasThumbnail: boolean
  /** `file://` URI in the app cache, or empty. */
  thumbnailPath: string
  /** Android favourite flag. Always false on iOS. */
  isStarred: boolean
}

/** Fields accepted by writes. An omitted field is left unchanged by `updateContact`. */
export interface ContactInput {
  recordID?: string
  prefix?: string
  givenName?: string
  middleName?: string
  familyName?: string
  suffix?: string
  company?: string
  department?: string
  jobTitle?: string
  phoneNumbers?: PhoneNumber[]
  emailAddresses?: EmailAddress[]
  postalAddresses?: PostalAddress[]
  urlAddresses?: UrlAddress[]
  birthday?: Birthday
}

export interface FormResult {
  /** `saved` or `cancelled`; `unknown` when the OS does not report the outcome. */
  status: string
  /** Only set when the OS returned the saved record. */
  recordID?: string
}

/** Raw native bridge. Not public API: use `Contacts` from `nitro-ui-contacts`. */
@iOS({ language: 'swift', implementation: { className: 'HybridContactsNative' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridContactsNative' } })
export declare class ContactsNative extends HybridObject {
  public constructor()
  pickContact(fields: string[]): Promise<Contact | undefined>
  getAll(withPhotos: boolean): Promise<Contact[]>
  getCount(): Promise<number>
  getContactById(id: string): Promise<Contact | undefined>
  search(kind: string, query: string): Promise<Contact[]>
  addContact(contact: ContactInput): Promise<Contact>
  updateContact(contact: ContactInput): Promise<Contact>
  deleteContact(id: string): Promise<void>
  openContactForm(contact: ContactInput): Promise<FormResult>
  getPhotoForId(id: string): Promise<string | undefined>
}
