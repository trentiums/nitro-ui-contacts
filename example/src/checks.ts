import Contacts, { ContactsError } from 'nitro-ui-contacts'

/** On-device round trip over every store API, using one synthetic contact that is removed again. */
export async function runChecks(company: string): Promise<{ passed: number; failed: string[] }> {
  let passed = 0
  const failed: string[] = []
  const check = (name: string, ok: boolean) => {
    if (ok) passed++
    else failed.push(name)
  }
  const code = (work: Promise<unknown>) =>
    work.then(() => 'resolved', (e: unknown) => (e instanceof ContactsError ? e.code : String(e)))

  const before = await Contacts.getCount()
  const added = await Contacts.addContact({
    givenName: 'Chëck', familyName: 'Probe', company, jobTitle: 'Tester',
    phoneNumbers: [{ label: 'mobile', number: '+1 202 555 0199' }],
    emailAddresses: [{ label: 'work', email: 'probe@example.com' }],
    birthday: { day: 9, month: 12, year: 1990 },
  })
  const id = added.recordID
  const has = (list: { recordID: string }[]) => list.some((c) => c.recordID === id)
  try {
    check('add returns an id', id.length > 0)
    check('count +1', (await Contacts.getCount()) === before + 1)
    const read = await Contacts.getContactById(id)
    check('by id: unicode name', read?.givenName === 'Chëck' && read.familyName === 'Probe')
    check('by id: birthday', read?.birthday?.day === 9 && read.birthday.month === 12 && read.birthday.year === 1990)
    check('getAll', has(await Contacts.getAll()))
    check('search name', has(await Contacts.getContactsMatchingString('Probe')))
    check('search phone', has(await Contacts.getContactsByPhoneNumber('+1 202 555 0199')))
    check('search email', has(await Contacts.getContactsByEmailAddress('probe@example.com')))
    check('no photo is null', (await Contacts.getPhotoForId(id)) === null)

    const updated = await Contacts.updateContact({ recordID: id, familyName: 'Updated' })
    check('update changes the field', updated.familyName === 'Updated')
    check(
      'update keeps the rest',
      updated.givenName === 'Chëck' && updated.company === company && updated.jobTitle === 'Tester' &&
        updated.phoneNumbers.length === 1 && updated.emailAddresses.length === 1 && updated.birthday?.day === 9,
    )
    const cleared = await Contacts.updateContact({ recordID: id, emailAddresses: [] })
    check('empty list clears only that list', cleared.emailAddresses.length === 0 && cleared.phoneNumbers.length === 1)
  } finally {
    await Contacts.deleteContact({ recordID: id })
  }
  check('deleted is null', (await Contacts.getContactById(id)) === null)
  check('count restored', (await Contacts.getCount()) === before)
  check('delete again is E_NOT_FOUND', (await code(Contacts.deleteContact({ recordID: id }))) === 'E_NOT_FOUND')
  check('blank id is E_INVALID_INPUT', (await code(Contacts.getContactById(' '))) === 'E_INVALID_INPUT')
  return { passed, failed }
}
