import Contacts
internal import NitroModules
import UIKit

final class HybridContactsNative: HybridContactsNativeSpec {
  /// Store I/O runs off the main thread; CNContactStore is thread-safe.
  private static func withStore<T>(_ work: @escaping (CNContactStore) throws -> T) async throws -> T {
    try await Task.detached(priority: .userInitiated) {
      do {
        try assertAccess()
        return try work(CNContactStore())
      } catch {
        throw ContactsFailure.wrap(error)
      }
    }.value
  }

  private static func fetch(_ store: CNContactStore, id: String, keys: [CNKeyDescriptor]) throws -> CNContact? {
    try store.unifiedContacts(
      matching: CNContact.predicateForContacts(withIdentifiers: [id]), keysToFetch: keys
    ).first
  }

  private static func require(_ store: CNContactStore, id: String) throws -> CNContact {
    guard let contact = try fetch(store, id: id, keys: ContactMapper.baseKeys) else {
      throw ContactsFailure(code: "E_NOT_FOUND", message: "No contact with this recordID")
    }
    return contact
  }

  func pickContact(fields: [String]) throws -> any Promise<Contact?> {
    return .async {
      guard let picked = try await ContactUI.pick() else { return nil }
      return ContactMapper.map(picked, withPhotos: false, fields: Set(fields))
    }
  }

  func getAll(withPhotos: Bool) throws -> any Promise<[Contact]> {
    return .async {
      try await Self.withStore { store in
        let request = CNContactFetchRequest(keysToFetch: ContactMapper.keys(withPhotos: withPhotos))
        request.sortOrder = .userDefault
        var output: [Contact] = []
        try store.enumerateContacts(with: request) { contact, _ in
          output.append(ContactMapper.map(contact, withPhotos: withPhotos))
        }
        return output
      }
    }
  }

  func getCount() throws -> any Promise<Double> {
    return .async {
      try await Self.withStore { store in
        var count = 0
        let request = CNContactFetchRequest(keysToFetch: [CNContactIdentifierKey as CNKeyDescriptor])
        try store.enumerateContacts(with: request) { _, _ in count += 1 }
        return Double(count)
      }
    }
  }

  func getContactById(id: String) throws -> any Promise<Contact?> {
    return .async {
      try await Self.withStore { store in
        try Self.fetch(store, id: id, keys: ContactMapper.keys(withPhotos: true))
          .map { ContactMapper.map($0, withPhotos: true) }
      }
    }
  }

  func search(kind: String, query: String) throws -> any Promise<[Contact]> {
    return .async {
      try await Self.withStore { store in
        let predicate: NSPredicate
        switch kind {
        case "phone": predicate = CNContact.predicateForContacts(matching: CNPhoneNumber(stringValue: query))
        case "email": predicate = CNContact.predicateForContacts(matchingEmailAddress: query)
        default: predicate = CNContact.predicateForContacts(matchingName: query)
        }
        return try store.unifiedContacts(matching: predicate, keysToFetch: ContactMapper.keys(withPhotos: true))
          .map { ContactMapper.map($0, withPhotos: true) }
      }
    }
  }

  func addContact(contact: ContactInput) throws -> any Promise<Contact> {
    return .async {
      try await Self.withStore { store in
        let record = CNMutableContact()
        ContactMapper.apply(contact, to: record)
        let request = CNSaveRequest()
        request.add(record, toContainerWithIdentifier: nil)
        try store.execute(request)
        return ContactMapper.map(try Self.require(store, id: record.identifier), withPhotos: false)
      }
    }
  }

  func updateContact(contact: ContactInput) throws -> any Promise<Contact> {
    return .async {
      try await Self.withStore { store in
        let id = contact.recordID ?? ""
        // Only the keys fetched here can change, so unspecified fields (photo, notes) are preserved.
        guard let record = try Self.require(store, id: id).mutableCopy() as? CNMutableContact else {
          throw ContactsFailure(code: "E_NATIVE", message: "Could not edit this contact")
        }
        ContactMapper.apply(contact, to: record)
        let request = CNSaveRequest()
        request.update(record)
        try store.execute(request)
        return ContactMapper.map(try Self.require(store, id: id), withPhotos: false)
      }
    }
  }

  func deleteContact(id: String) throws -> any Promise<Void> {
    return .async {
      try await Self.withStore { store in
        guard let record = try Self.require(store, id: id).mutableCopy() as? CNMutableContact else {
          throw ContactsFailure(code: "E_NATIVE", message: "Could not delete this contact")
        }
        let request = CNSaveRequest()
        request.delete(record)
        try store.execute(request)
      }
    }
  }

  func openContactForm(contact: ContactInput) throws -> any Promise<FormResult> {
    return .async {
      // The system form saves into the store, so it needs usage text and access that is not refused.
      guard Bundle.main.object(forInfoDictionaryKey: "NSContactsUsageDescription") != nil else {
        throw ContactsFailure(code: "E_UNSUPPORTED", message: "Add NSContactsUsageDescription to Info.plist")
      }
      let prefill = CNMutableContact()
      ContactMapper.apply(contact, to: prefill)
      let saved = try await ContactUI.newContact(prefill)
      return FormResult(status: saved == nil ? "cancelled" : "saved", recordID: saved?.identifier)
    }
  }

  func getPhotoForId(id: String) throws -> any Promise<String?> {
    return .async {
      try await Self.withStore { store in
        let keys = [CNContactImageDataKey, CNContactThumbnailImageDataKey].map { $0 as CNKeyDescriptor }
        guard let contact = try Self.fetch(store, id: id, keys: keys),
          let data = contact.imageData ?? contact.thumbnailImageData
        else { return nil }
        return cacheImage(data, id: id, kind: "full")
      }
    }
  }
}
