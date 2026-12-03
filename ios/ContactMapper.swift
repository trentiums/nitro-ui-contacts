// Field mapping and labels follow react-native-contacts' RCTContacts.mm (MIT). See UPSTREAM.md.
import Contacts
import Foundation

enum ContactMapper {
  static let baseKeys: [CNKeyDescriptor] =
    [
      CNContactIdentifierKey, CNContactNamePrefixKey, CNContactGivenNameKey, CNContactMiddleNameKey,
      CNContactFamilyNameKey, CNContactNameSuffixKey, CNContactOrganizationNameKey, CNContactDepartmentNameKey,
      CNContactJobTitleKey, CNContactPhoneNumbersKey, CNContactEmailAddressesKey, CNContactPostalAddressesKey,
      CNContactUrlAddressesKey, CNContactBirthdayKey, CNContactImageDataAvailableKey,
    ].map { $0 as CNKeyDescriptor } + [CNContactFormatter.descriptorForRequiredKeys(for: .fullName)]

  static func keys(withPhotos: Bool) -> [CNKeyDescriptor] {
    withPhotos ? baseKeys + [CNContactThumbnailImageDataKey as CNKeyDescriptor] : baseKeys
  }

  private static let labels: [(String, String)] = [
    ("home", CNLabelHome), ("work", CNLabelWork), ("school", CNLabelSchool), ("other", CNLabelOther),
    ("mobile", CNLabelPhoneNumberMobile), ("iPhone", CNLabelPhoneNumberiPhone), ("main", CNLabelPhoneNumberMain),
    ("home fax", CNLabelPhoneNumberHomeFax), ("work fax", CNLabelPhoneNumberWorkFax),
    ("pager", CNLabelPhoneNumberPager), ("homepage", CNLabelURLAddressHomePage),
  ]

  private static func name(ofLabel label: String?) -> String {
    guard let label else { return "other" }
    return labels.first { $0.1 == label }?.0 ?? CNLabeledValue<NSString>.localizedString(forLabel: label)
  }

  private static func label(named name: String) -> String {
    labels.first { $0.0.caseInsensitiveCompare(name) == .orderedSame }?.1 ?? name
  }

  /// `fields` limits which lists are returned; nil returns everything that was fetched.
  static func map(_ contact: CNContact, withPhotos: Bool, fields: Set<String>? = nil) -> Contact {
    func wants(_ field: String) -> Bool { fields?.contains(field) ?? true }
    func has(_ key: String) -> Bool { contact.isKeyAvailable(key) }
    let all = fields == nil

    let display = CNContactFormatter.string(from: contact, style: .fullName) ?? contact.organizationName
    let phones: [PhoneNumber] = wants("phone")
      ? contact.phoneNumbers.map { PhoneNumber(label: name(ofLabel: $0.label), number: $0.value.stringValue) } : []
    let emails: [EmailAddress] = wants("email")
      ? contact.emailAddresses.map { EmailAddress(label: name(ofLabel: $0.label), email: $0.value as String) } : []
    let addresses: [PostalAddress] = wants("address")
      ? contact.postalAddresses.map { item in
        let a = item.value
        return PostalAddress(
          label: name(ofLabel: item.label),
          formattedAddress: CNPostalAddressFormatter.string(from: a, style: .mailingAddress),
          street: a.street, pobox: "", neighborhood: a.subLocality, city: a.city,
          region: a.subAdministrativeArea, state: a.state, postCode: a.postalCode, country: a.country)
      } : []
    let urls: [UrlAddress] = all
      ? contact.urlAddresses.map { UrlAddress(label: name(ofLabel: $0.label), url: $0.value as String) } : []
    var birthday: Birthday?
    if all, let b = contact.birthday, let day = b.day, let month = b.month {
      birthday = Birthday(day: Double(day), month: Double(month), year: b.year.map(Double.init))
    }
    let hasThumbnail = all && has(CNContactImageDataAvailableKey) && contact.imageDataAvailable
    var path = ""
    if withPhotos, hasThumbnail, has(CNContactThumbnailImageDataKey), let data = contact.thumbnailImageData {
      path = cacheImage(data, id: contact.identifier, kind: "thumb") ?? ""
    }
    return Contact(
      recordID: contact.identifier, displayName: display, prefix: contact.namePrefix,
      givenName: contact.givenName, middleName: contact.middleName, familyName: contact.familyName,
      suffix: contact.nameSuffix, company: all ? contact.organizationName : "",
      department: all ? contact.departmentName : "", jobTitle: all ? contact.jobTitle : "",
      phoneNumbers: phones, emailAddresses: emails, postalAddresses: addresses, urlAddresses: urls,
      birthday: birthday, hasThumbnail: hasThumbnail, thumbnailPath: path, isStarred: false)
  }

  /// Only fields present in `input` are changed.
  static func apply(_ input: ContactInput, to contact: CNMutableContact) {
    if let v = input.prefix { contact.namePrefix = v }
    if let v = input.givenName { contact.givenName = v }
    if let v = input.middleName { contact.middleName = v }
    if let v = input.familyName { contact.familyName = v }
    if let v = input.suffix { contact.nameSuffix = v }
    if let v = input.company { contact.organizationName = v }
    if let v = input.department { contact.departmentName = v }
    if let v = input.jobTitle { contact.jobTitle = v }
    if let v = input.phoneNumbers {
      contact.phoneNumbers = v.map {
        CNLabeledValue(label: label(named: $0.label), value: CNPhoneNumber(stringValue: $0.number))
      }
    }
    if let v = input.emailAddresses {
      contact.emailAddresses = v.map { CNLabeledValue(label: label(named: $0.label), value: $0.email as NSString) }
    }
    if let v = input.urlAddresses {
      contact.urlAddresses = v.map { CNLabeledValue(label: label(named: $0.label), value: $0.url as NSString) }
    }
    if let v = input.postalAddresses {
      contact.postalAddresses = v.map { item in
        let a = CNMutablePostalAddress()
        a.street = item.street.isEmpty ? item.formattedAddress : item.street
        a.subLocality = item.neighborhood
        a.city = item.city
        a.subAdministrativeArea = item.region
        a.state = item.state
        a.postalCode = item.postCode
        a.country = item.country
        return CNLabeledValue(label: label(named: item.label), value: a)
      }
    }
    if let b = input.birthday {
      var components = DateComponents()
      components.calendar = Calendar(identifier: .gregorian)
      components.day = Int(b.day)
      components.month = Int(b.month)
      components.year = b.year.map { Int($0) }
      contact.birthday = components
    }
  }
}
