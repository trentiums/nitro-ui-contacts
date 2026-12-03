package com.margelo.nitro.contacts

import android.content.ContentUris
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.ContactsContract
import android.provider.ContactsContract.CommonDataKinds.Email
import android.provider.ContactsContract.CommonDataKinds.Phone
import android.provider.ContactsContract.CommonDataKinds.StructuredPostal
import android.provider.ContactsContract.Contacts
import android.provider.ContactsContract.Data

/**
 * Android 17+ uses the system contacts picker session; older versions use ACTION_PICK. Neither
 * needs a permission. Values are spelled out so apps can compile with an older compileSdk.
 */
object ContactPicker {
  private const val ACTION_PICK_CONTACTS = "android.provider.action.PICK_CONTACTS"
  private const val EXTRA_REQUESTED_FIELDS = "android.provider.extra.PICK_CONTACTS_REQUESTED_DATA_FIELDS"

  private val mimeTypes = mapOf(
    "phone" to Phone.CONTENT_ITEM_TYPE,
    "email" to Email.CONTENT_ITEM_TYPE,
    "address" to StructuredPostal.CONTENT_ITEM_TYPE,
  )

  private enum class Mode { SESSION, CONTACT, DATA_ROW }

  fun pick(fields: List<String>, done: (Result<Contact?>) -> Unit) {
    val mode: Mode
    val intent: Intent
    try {
      val context = ContactsHost.context
      val session = Intent(ACTION_PICK_CONTACTS)
        .putStringArrayListExtra(EXTRA_REQUESTED_FIELDS, ArrayList(fields.mapNotNull { mimeTypes[it] }))
      if (Build.VERSION.SDK_INT >= 37 && fields.isNotEmpty() && session.resolveActivity(context.packageManager) != null) {
        mode = Mode.SESSION
        intent = session
      } else if (fields.isEmpty() || ContactStore.canRead()) {
        mode = Mode.CONTACT
        intent = Intent(Intent.ACTION_PICK, Contacts.CONTENT_URI)
      } else if (fields.size == 1) {
        mode = Mode.DATA_ROW
        intent = Intent(Intent.ACTION_PICK).setType(
          when (fields[0]) {
            "email" -> Email.CONTENT_TYPE
            "address" -> StructuredPostal.CONTENT_TYPE
            else -> Phone.CONTENT_TYPE
          },
        )
      } else {
        throw ContactsFailure(
          "E_UNSUPPORTED",
          "Below Android 17 the picker returns one field without READ_CONTACTS; request a single field",
        )
      }
    } catch (e: Throwable) {
      done(Result.failure(e))
      return
    }
    ContactsHost.launch(intent) { launched ->
      launched.fold(
        onSuccess = { result ->
          val uri = result.data?.data
          if (result.resultCode != android.app.Activity.RESULT_OK || uri == null) done(Result.success(null))
          else Io.run({ read(uri, mode, fields) }, done)
        },
        onFailure = { done(Result.failure(it)) },
      )
    }
  }

  private fun read(uri: Uri, mode: Mode, fields: List<String>): Contact? {
    val resolver = ContactsHost.context.contentResolver
    var draft: ContactDraft? = null
    resolver.query(uri, null, null, null, null)?.use { c ->
      while (c.moveToNext()) {
        fun text(column: String): String {
          val index = c.getColumnIndex(column)
          return if (index < 0 || c.isNull(index)) "" else c.getString(index)
        }
        val id = text(if (mode == Mode.CONTACT) Contacts._ID else Data.CONTACT_ID)
        val current = draft ?: ContactDraft(id).also {
          it.displayName = text(Contacts.DISPLAY_NAME_PRIMARY)
          draft = it
        }
        if (mode != Mode.CONTACT) ContactStore.apply(c, current)
      }
    }
    var picked = draft ?: return null
    // With READ_CONTACTS the chosen contact can be loaded; only requested fields are returned.
    if (mode == Mode.CONTACT && fields.isNotEmpty() && ContactStore.canRead()) {
      val id = picked.recordID.toLongOrNull()
      if (id != null) picked = ContactStore.load(listOf(id), false).firstOrNull() ?: picked
    }
    return only(picked, fields).build()
  }

  private fun only(source: ContactDraft, fields: List<String>): ContactDraft =
    ContactDraft(source.recordID).also {
      it.displayName = source.displayName
      it.prefix = source.prefix
      it.givenName = source.givenName
      it.middleName = source.middleName
      it.familyName = source.familyName
      it.suffix = source.suffix
      if ("phone" in fields) it.phones.addAll(source.phones)
      if ("email" in fields) it.emails.addAll(source.emails)
      if ("address" in fields) it.addresses.addAll(source.addresses)
    }
}
