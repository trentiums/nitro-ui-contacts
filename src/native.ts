import { ContactsNative } from './Contacts.nitro'

let instance: ContactsNative | undefined

/** Lazily constructed: importing the package never touches native code or requests anything. */
export const native = (): ContactsNative => (instance ??= new ContactsNative())
