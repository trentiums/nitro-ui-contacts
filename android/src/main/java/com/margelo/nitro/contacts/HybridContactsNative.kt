package com.margelo.nitro.contacts

import android.app.Activity
import android.content.Intent
import android.provider.ContactsContract
import com.margelo.nitro.core.Promise
import java.util.concurrent.Executors

/** Store I/O runs here, never on the main thread. */
object Io {
  private val executor = Executors.newSingleThreadExecutor()

  fun <T> run(work: () -> T, done: (Result<T>) -> Unit) {
    executor.execute {
      done(
        try {
          Result.success(work())
        } catch (e: ContactsFailure) {
          Result.failure(e)
        } catch (e: SecurityException) {
          Result.failure(ContactsFailure("E_PERMISSION_DENIED", "Contacts access is not granted"))
        } catch (e: Throwable) {
          // The provider's message can echo contact values, so only the type is surfaced.
          Result.failure(ContactsFailure("E_NATIVE", "Contacts provider failed (${e.javaClass.simpleName})"))
        },
      )
    }
  }
}

class HybridContactsNative : HybridContactsNativeSpec() {
  companion object : HybridContactsNativeSpec.Companion {
    override fun constructor() = HybridContactsNative()
  }

  private fun <T> io(work: () -> T): Promise<T> {
    val promise = Promise<T>()
    Io.run(work) { result -> result.fold({ promise.resolve(it) }, { promise.reject(it) }) }
    return promise
  }

  override fun pickContact(fields: Array<String>): Promise<Contact?> {
    val promise = Promise<Contact?>()
    ContactPicker.pick(fields.toList()) { result ->
      result.fold({ promise.resolve(it) }, { promise.reject(it) })
    }
    return promise
  }

  override fun getAll(withPhotos: Boolean): Promise<Array<Contact>> = io { ContactStore.all(withPhotos) }
  override fun getCount(): Promise<Double> = io { ContactStore.count().toDouble() }
  override fun getContactById(id: String): Promise<Contact?> = io { ContactStore.byId(id) }
  override fun search(kind: String, query: String): Promise<Array<Contact>> = io { ContactStore.search(kind, query) }
  override fun addContact(contact: ContactInput): Promise<Contact> = io { ContactStore.add(contact) }
  override fun updateContact(contact: ContactInput): Promise<Contact> = io { ContactStore.update(contact) }
  override fun deleteContact(id: String): Promise<Unit> = io { ContactStore.delete(id) }
  override fun getPhotoForId(id: String): Promise<String?> = io { ContactStore.photo(id) }

  override fun openContactForm(contact: ContactInput): Promise<FormResult> {
    val promise = Promise<FormResult>()
    try {
      val name = listOfNotNull(
        contact.prefix, contact.givenName, contact.middleName, contact.familyName, contact.suffix,
      ).filter { it.isNotEmpty() }.joinToString(" ")
      val data = ContactStore.rows(contact)
      // The editor takes the name through its own extra.
      data.removeAll {
        it.getAsString(ContactsContract.Data.MIMETYPE) ==
          ContactsContract.CommonDataKinds.StructuredName.CONTENT_ITEM_TYPE
      }
      val intent = Intent(Intent.ACTION_INSERT, ContactsContract.Contacts.CONTENT_URI)
        .putExtra("finishActivityOnSaveCompleted", true)
        .putParcelableArrayListExtra(ContactsContract.Intents.Insert.DATA, data)
      if (name.isNotEmpty()) intent.putExtra(ContactsContract.Intents.Insert.NAME, name)
      ContactsHost.launch(intent) { launched ->
        launched.fold(
          { result ->
            // Contacts apps can return RESULT_CANCELED after saving, so only RESULT_OK is conclusive.
            val saved = result.resultCode == Activity.RESULT_OK
            val id = result.data?.data?.lastPathSegment?.takeIf { saved && it.toLongOrNull() != null }
            promise.resolve(FormResult(if (saved) "saved" else "unknown", id))
          },
          { promise.reject(it) },
        )
      }
    } catch (e: Throwable) {
      promise.reject(e)
    }
    return promise
  }
}
