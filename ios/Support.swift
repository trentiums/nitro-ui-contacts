import Contacts
import CryptoKit
import Foundation
import UIKit

/// The message carries `[E_CODE]`, which the TypeScript layer turns into `ContactsError`.
struct ContactsFailure: Error, LocalizedError, CustomStringConvertible, Sendable {
  let code: String
  let message: String
  var errorDescription: String? { "[\(code)] \(message)" }
  var description: String { "[\(code)] \(message)" }

  static func wrap(_ error: Error) -> Error {
    if error is ContactsFailure { return error }
    guard let cn = error as? CNError else {
      return ContactsFailure(code: "E_NATIVE", message: error.localizedDescription)
    }
    switch cn.code {
    case .authorizationDenied:
      return ContactsFailure(code: "E_PERMISSION_DENIED", message: "Contacts access is not granted")
    case .recordDoesNotExist:
      return ContactsFailure(code: "E_NOT_FOUND", message: "The contact no longer exists")
    case .recordNotWritable, .parentContainerNotWritable, .noAccessableWritableContainers:
      return ContactsFailure(code: "E_READ_ONLY", message: "The contact or its account is read-only")
    default:
      return ContactsFailure(code: "E_NATIVE", message: cn.localizedDescription)
    }
  }
}

/// Checks authorization without ever prompting.
func assertAccess() throws {
  switch CNContactStore.authorizationStatus(for: .contacts) {
  case .authorized:
    return
  case .restricted:
    throw ContactsFailure(code: "E_PERMISSION_RESTRICTED", message: "Contacts access is restricted on this device")
  case .denied:
    throw ContactsFailure(code: "E_PERMISSION_DENIED", message: "Contacts access was denied")
  case .notDetermined:
    throw ContactsFailure(code: "E_PERMISSION_DENIED", message: "Contacts access has not been requested yet")
  default:
    if #available(iOS 18.0, *), CNContactStore.authorizationStatus(for: .contacts) == .limited { return }
    throw ContactsFailure(code: "E_PERMISSION_DENIED", message: "Contacts access is not granted")
  }
}

/// Writes image data to the app cache and returns a file URI. The OS may purge it.
func cacheImage(_ data: Data, id: String, kind: String) -> String? {
  guard let caches = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first else { return nil }
  let directory = caches.appendingPathComponent("nitro-ui-contacts", isDirectory: true)
  let name = SHA256.hash(data: Data(id.utf8)).prefix(12).map { String(format: "%02x", $0) }.joined()
  let url = directory.appendingPathComponent("\(name)-\(kind).jpg")
  do {
    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    try data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    return url.absoluteString
  } catch {
    return nil
  }
}

@MainActor
func topViewController() throws -> UIViewController {
  let windows = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap(\.windows)
  var controller = (windows.first(where: \.isKeyWindow) ?? windows.first)?.rootViewController
  while let presented = controller?.presentedViewController { controller = presented }
  guard let controller else {
    throw ContactsFailure(code: "E_NO_ACTIVITY", message: "No view controller to present from")
  }
  return controller
}
