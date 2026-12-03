import Contacts
import ContactsUI
import UIKit

/// Presents at most one system contact screen at a time and resumes its caller exactly once.
@MainActor
final class ContactUI: NSObject, @preconcurrency CNContactPickerDelegate, @preconcurrency CNContactViewControllerDelegate {
  private static var active: ContactUI?
  private var picked: CheckedContinuation<CNContact?, Error>?

  private func run(_ present: (ContactUI) throws -> Void) async throws -> CNContact? {
    guard Self.active == nil else {
      throw ContactsFailure(code: "E_BUSY", message: "Another contact screen is already open")
    }
    Self.active = self
    return try await withCheckedThrowingContinuation { continuation in
      picked = continuation
      do { try present(self) } catch { finish(.failure(error)) }
    }
  }

  private func finish(_ result: Result<CNContact?, Error>) {
    picked?.resume(with: result)
    picked = nil
    Self.active = nil
  }

  static func pick() async throws -> CNContact? {
    try await ContactUI().run { owner in
      let picker = CNContactPickerViewController()
      picker.delegate = owner
      try topViewController().present(picker, animated: true)
    }
  }

  static func newContact(_ prefill: CNMutableContact) async throws -> CNContact? {
    try await ContactUI().run { owner in
      let form = CNContactViewController(forNewContact: prefill)
      form.contactStore = CNContactStore()
      form.delegate = owner
      let navigation = UINavigationController(rootViewController: form)
      // A swipe would dismiss without telling the delegate.
      navigation.isModalInPresentation = true
      try topViewController().present(navigation, animated: true)
    }
  }

  // The picker dismisses itself.
  func contactPicker(_ picker: CNContactPickerViewController, didSelect contact: CNContact) {
    finish(.success(contact))
  }

  func contactPickerDidCancel(_ picker: CNContactPickerViewController) {
    finish(.success(nil))
  }

  func contactViewController(_ viewController: CNContactViewController, didCompleteWith contact: CNContact?) {
    viewController.navigationController?.dismiss(animated: true)
    finish(.success(contact))
  }
}
