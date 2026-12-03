// Queries and field mapping adapted from react-native-contacts (MIT). See UPSTREAM.md.
package com.margelo.nitro.contacts

import android.Manifest
import android.content.ContentProviderOperation
import android.content.ContentResolver
import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.content.pm.PackageManager
import android.database.Cursor
import android.net.Uri
import android.provider.ContactsContract
import android.provider.ContactsContract.CommonDataKinds.Email
import android.provider.ContactsContract.CommonDataKinds.Event
import android.provider.ContactsContract.CommonDataKinds.Organization
import android.provider.ContactsContract.CommonDataKinds.Phone
import android.provider.ContactsContract.CommonDataKinds.StructuredName
import android.provider.ContactsContract.CommonDataKinds.StructuredPostal
import android.provider.ContactsContract.CommonDataKinds.Website
import android.provider.ContactsContract.Contacts
import android.provider.ContactsContract.Data
import android.provider.ContactsContract.RawContacts
import java.io.File
import java.io.InputStream
import java.security.MessageDigest

private const val CHUNK = 400

class ContactDraft(val recordID: String) {
  var displayName = ""
  var prefix = ""
  var givenName = ""
  var middleName = ""
  var familyName = ""
  var suffix = ""
  var company = ""
  var department = ""
  var jobTitle = ""
  val phones = ArrayList<PhoneNumber>()
  val emails = ArrayList<EmailAddress>()
  val addresses = ArrayList<PostalAddress>()
  val urls = ArrayList<UrlAddress>()
  var birthday: Birthday? = null
  var thumbnailUri: String? = null
  var thumbnailPath = ""
  var starred = false

  fun build() = Contact(
    recordID, displayName, prefix, givenName, middleName, familyName, suffix, company, department, jobTitle,
    phones.toTypedArray(), emails.toTypedArray(), addresses.toTypedArray(), urls.toTypedArray(),
    birthday, thumbnailUri != null, thumbnailPath, starred,
  )
}

object ContactStore {
  private val context: Context get() = ContactsHost.context
  private val resolver get() = context.contentResolver

  fun canRead() = context.checkSelfPermission(Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED

  fun assertRead() {
    if (!canRead()) throw ContactsFailure("E_PERMISSION_DENIED", "READ_CONTACTS is not granted")
  }

  private fun assertWrite() {
    assertRead()
    if (context.checkSelfPermission(Manifest.permission.WRITE_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
      throw ContactsFailure("E_PERMISSION_DENIED", "WRITE_CONTACTS is not granted")
    }
  }

  private fun parseId(id: String): Long =
    id.toLongOrNull() ?: throw ContactsFailure("E_INVALID_INPUT", "recordID is not a contact id")

  private fun query(
    uri: Uri, projection: Array<String>, selection: String? = null, args: Array<String>? = null,
    order: String? = null, row: (Cursor) -> Unit,
  ) {
    val cursor = resolver.query(uri, projection, selection, args, order)
      ?: throw ContactsFailure("E_NATIVE", "The contacts provider returned no result")
    cursor.use { while (it.moveToNext()) row(it) }
  }

  private fun Cursor.text(column: String): String {
    val index = getColumnIndex(column)
    return if (index < 0 || isNull(index)) "" else getString(index)
  }

  private fun Cursor.int(column: String): Int {
    val index = getColumnIndex(column)
    return if (index < 0 || isNull(index)) 0 else getInt(index)
  }

  private val dataColumns = arrayOf(
    Data.CONTACT_ID, Data.MIMETYPE, "data1", "data2", "data3", "data4", "data5", "data6", "data7", "data8",
    "data9", "data10",
  )

  private val mimeTypes = arrayOf(
    StructuredName.CONTENT_ITEM_TYPE, Organization.CONTENT_ITEM_TYPE, Phone.CONTENT_ITEM_TYPE,
    Email.CONTENT_ITEM_TYPE, StructuredPostal.CONTENT_ITEM_TYPE, Website.CONTENT_ITEM_TYPE, Event.CONTENT_ITEM_TYPE,
  )

  private fun marks(count: Int) = List(count) { "?" }.joinToString(",")

  /** Reads contacts in two passes (no per-contact queries). `ids == null` means all. */
  fun load(ids: List<Long>?, withPhotos: Boolean): List<ContactDraft> {
    if (ids != null && ids.isEmpty()) return emptyList()
    val drafts = LinkedHashMap<Long, ContactDraft>()
    val chunks: List<List<Long>?> = ids?.distinct()?.chunked(CHUNK) ?: listOf(null)
    for (chunk in chunks) {
      query(
        Contacts.CONTENT_URI,
        arrayOf(Contacts._ID, Contacts.DISPLAY_NAME_PRIMARY, Contacts.STARRED, Contacts.PHOTO_THUMBNAIL_URI),
        chunk?.let { "${Contacts._ID} IN (${marks(it.size)})" },
        chunk?.map { it.toString() }?.toTypedArray(),
        Contacts.SORT_KEY_PRIMARY,
      ) { c ->
        val id = c.getLong(0)
        drafts[id] = ContactDraft(id.toString()).also {
          it.displayName = c.text(Contacts.DISPLAY_NAME_PRIMARY)
          it.starred = c.int(Contacts.STARRED) == 1
          it.thumbnailUri = c.text(Contacts.PHOTO_THUMBNAIL_URI).ifEmpty { null }
        }
      }
      val selection = StringBuilder("${Data.MIMETYPE} IN (${marks(mimeTypes.size)})")
      val args = mimeTypes.toMutableList()
      if (chunk != null) {
        selection.append(" AND ${Data.CONTACT_ID} IN (${marks(chunk.size)})")
        chunk.forEach { args.add(it.toString()) }
      }
      query(Data.CONTENT_URI, dataColumns, selection.toString(), args.toTypedArray()) { c ->
        drafts[c.getLong(0)]?.let { apply(c, it) }
      }
    }
    if (withPhotos) {
      for (draft in drafts.values) {
        val uri = draft.thumbnailUri ?: continue
        draft.thumbnailPath = runCatching {
          resolver.openInputStream(Uri.parse(uri))?.use { cache(it, draft.recordID, "thumb") }
        }.getOrNull() ?: ""
      }
    }
    return drafts.values.toList()
  }

  /** Adds one data row to a draft. Also used for picker result rows. */
  fun apply(c: Cursor, draft: ContactDraft) {
    when (c.text(Data.MIMETYPE)) {
      StructuredName.CONTENT_ITEM_TYPE -> if (draft.givenName.isEmpty() && draft.familyName.isEmpty()) {
        draft.givenName = c.text("data2")
        draft.familyName = c.text("data3")
        draft.prefix = c.text("data4")
        draft.middleName = c.text("data5")
        draft.suffix = c.text("data6")
      }
      Organization.CONTENT_ITEM_TYPE -> if (draft.company.isEmpty()) {
        draft.company = c.text("data1")
        draft.jobTitle = c.text("data4")
        draft.department = c.text("data5")
      }
      Phone.CONTENT_ITEM_TYPE -> add(draft.phones, PhoneNumber(phoneLabel(c.int("data2"), c.text("data3")), c.text("data1")))
      Email.CONTENT_ITEM_TYPE -> add(draft.emails, EmailAddress(emailLabel(c.int("data2"), c.text("data3")), c.text("data1")))
      StructuredPostal.CONTENT_ITEM_TYPE -> add(
        draft.addresses,
        PostalAddress(
          placeLabel(c.int("data2"), c.text("data3")), c.text("data1"), c.text("data4"), c.text("data5"),
          c.text("data6"), c.text("data7"), c.text("data8"), c.text("data8"), c.text("data9"), c.text("data10"),
        ),
      )
      Website.CONTENT_ITEM_TYPE -> add(draft.urls, UrlAddress(websiteLabel(c.int("data2"), c.text("data3")), c.text("data1")))
      Event.CONTENT_ITEM_TYPE -> if (c.int("data2") == Event.TYPE_BIRTHDAY) draft.birthday = parseBirthday(c.text("data1"))
    }
  }

  // Linked raw contacts often repeat the same value.
  private fun <T> add(list: MutableList<T>, item: T) {
    if (item !in list) list.add(item)
  }

  private fun parseBirthday(value: String): Birthday? {
    val match = Regex("""^(\d{4}|-)-(\d{2})-(\d{2})""").find(value) ?: return null
    val (year, month, day) = match.destructured
    return Birthday(day.toDouble(), month.toDouble(), year.toDoubleOrNull())
  }

  private fun formatBirthday(birthday: Birthday): String {
    val year = birthday.year?.let { "%04d".format(java.util.Locale.ROOT, it.toInt()) } ?: "-"
    return "$year-%02d-%02d".format(java.util.Locale.ROOT, birthday.month.toInt(), birthday.day.toInt())
  }

  // Labels

  private fun phoneLabel(type: Int, custom: String) = when (type) {
    Phone.TYPE_HOME -> "home"
    Phone.TYPE_MOBILE -> "mobile"
    Phone.TYPE_WORK -> "work"
    Phone.TYPE_MAIN -> "main"
    Phone.TYPE_FAX_HOME -> "home fax"
    Phone.TYPE_FAX_WORK -> "work fax"
    Phone.TYPE_PAGER -> "pager"
    Phone.TYPE_CUSTOM -> custom.ifEmpty { "other" }
    else -> "other"
  }

  private fun phoneType(label: String) = when (label.lowercase()) {
    "home" -> Phone.TYPE_HOME
    "mobile", "iphone" -> Phone.TYPE_MOBILE
    "work" -> Phone.TYPE_WORK
    "main" -> Phone.TYPE_MAIN
    "home fax" -> Phone.TYPE_FAX_HOME
    "work fax" -> Phone.TYPE_FAX_WORK
    "pager" -> Phone.TYPE_PAGER
    "other" -> Phone.TYPE_OTHER
    else -> Phone.TYPE_CUSTOM
  }

  private fun emailLabel(type: Int, custom: String) = when (type) {
    Email.TYPE_HOME -> "home"
    Email.TYPE_WORK -> "work"
    Email.TYPE_MOBILE -> "mobile"
    Email.TYPE_CUSTOM -> custom.ifEmpty { "other" }
    else -> "other"
  }

  private fun emailType(label: String) = when (label.lowercase()) {
    "home" -> Email.TYPE_HOME
    "work" -> Email.TYPE_WORK
    "mobile" -> Email.TYPE_MOBILE
    "other" -> Email.TYPE_OTHER
    else -> Email.TYPE_CUSTOM
  }

  private fun placeLabel(type: Int, custom: String) = when (type) {
    StructuredPostal.TYPE_HOME -> "home"
    StructuredPostal.TYPE_WORK -> "work"
    StructuredPostal.TYPE_CUSTOM -> custom.ifEmpty { "other" }
    else -> "other"
  }

  private fun placeType(label: String) = when (label.lowercase()) {
    "home" -> StructuredPostal.TYPE_HOME
    "work" -> StructuredPostal.TYPE_WORK
    "other" -> StructuredPostal.TYPE_OTHER
    else -> StructuredPostal.TYPE_CUSTOM
  }

  private fun websiteLabel(type: Int, custom: String) = when (type) {
    Website.TYPE_HOMEPAGE -> "homepage"
    Website.TYPE_HOME -> "home"
    Website.TYPE_WORK -> "work"
    Website.TYPE_CUSTOM -> custom.ifEmpty { "other" }
    else -> "other"
  }

  private fun websiteType(label: String) = when (label.lowercase()) {
    "homepage" -> Website.TYPE_HOMEPAGE
    "home" -> Website.TYPE_HOME
    "work" -> Website.TYPE_WORK
    "other" -> Website.TYPE_OTHER
    else -> Website.TYPE_CUSTOM
  }

  // Reads

  fun count(): Int {
    assertRead()
    var count = 0
    query(Contacts.CONTENT_URI, arrayOf(Contacts._ID)) { count++ }
    return count
  }

  fun all(withPhotos: Boolean): Array<Contact> {
    assertRead()
    return load(null, withPhotos).map { it.build() }.toTypedArray()
  }

  fun byId(id: String): Contact? {
    assertRead()
    return load(listOf(parseId(id)), true).firstOrNull()?.build()
  }

  fun search(kind: String, text: String): Array<Contact> {
    assertRead()
    val ids = LinkedHashSet<Long>()
    val collect: (Cursor) -> Unit = { ids.add(it.getLong(0)) }
    when (kind) {
      "phone" -> query(
        Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(text)),
        arrayOf(ContactsContract.PhoneLookup.CONTACT_ID), row = collect,
      )
      "email" -> query(
        Email.CONTENT_URI, arrayOf(Data.CONTACT_ID),
        "${Email.ADDRESS} = ? COLLATE NOCASE", arrayOf(text), row = collect,
      )
      else -> query(
        Uri.withAppendedPath(Contacts.CONTENT_FILTER_URI, Uri.encode(text)), arrayOf(Contacts._ID), row = collect,
      )
    }
    return load(ids.toList(), true).map { it.build() }.toTypedArray()
  }

  // Photos

  private fun cache(input: InputStream, id: String, kind: String): String {
    val directory = File(context.cacheDir, "nitro-ui-contacts").apply { mkdirs() }
    val name = MessageDigest.getInstance("SHA-256").digest(id.toByteArray())
      .take(12).joinToString("") { "%02x".format(it) }
    val file = File(directory, "$name-$kind.jpg")
    file.outputStream().use { input.copyTo(it) }
    return Uri.fromFile(file).toString()
  }

  fun photo(id: String): String? {
    assertRead()
    val uri = ContentUris.withAppendedId(Contacts.CONTENT_URI, parseId(id))
    return Contacts.openContactPhotoInputStream(resolver, uri, true)?.use { cache(it, id, "full") }
  }

  // Writes

  private class Raw(val id: Long, val readOnly: Boolean)

  // Accounts whose sync adapter cannot upload (messaging apps, for example) hold read-only contacts.
  private fun readOnlyAccountTypes(): Set<String> = ContentResolver.getSyncAdapterTypes()
    .filter { it.authority == ContactsContract.AUTHORITY && !it.supportsUploading() }
    .map { it.accountType }
    .toSet()

  private fun rawContacts(contactId: Long): List<Raw> {
    val readOnly = readOnlyAccountTypes()
    val raws = ArrayList<Raw>()
    query(
      RawContacts.CONTENT_URI, arrayOf(RawContacts._ID, RawContacts.ACCOUNT_TYPE),
      "${RawContacts.CONTACT_ID} = ? AND ${RawContacts.DELETED} = 0", arrayOf(contactId.toString()),
    ) { raws.add(Raw(it.getLong(0), !it.isNull(1) && it.getString(1) in readOnly)) }
    if (raws.isEmpty()) throw ContactsFailure("E_NOT_FOUND", "No contact with this recordID")
    return raws
  }

  private fun values(mimeType: String, vararg pairs: Pair<String, Any?>) = ContentValues().apply {
    put(Data.MIMETYPE, mimeType)
    for ((key, value) in pairs) {
      when (value) {
        null -> putNull(key)
        is Int -> put(key, value)
        else -> put(key, value.toString())
      }
    }
  }

  private fun phoneRows(items: Array<PhoneNumber>) = items.map {
    values(Phone.CONTENT_ITEM_TYPE, "data1" to it.number, "data2" to phoneType(it.label), "data3" to it.label)
  }

  private fun emailRows(items: Array<EmailAddress>) = items.map {
    values(Email.CONTENT_ITEM_TYPE, "data1" to it.email, "data2" to emailType(it.label), "data3" to it.label)
  }

  private fun addressRows(items: Array<PostalAddress>) = items.map {
    values(
      StructuredPostal.CONTENT_ITEM_TYPE,
      "data2" to placeType(it.label), "data3" to it.label, "data4" to it.street.ifEmpty { it.formattedAddress },
      "data5" to it.pobox, "data6" to it.neighborhood, "data7" to it.city,
      "data8" to it.state.ifEmpty { it.region }, "data9" to it.postCode, "data10" to it.country,
    )
  }

  private fun urlRows(items: Array<UrlAddress>) = items.map {
    values(Website.CONTENT_ITEM_TYPE, "data1" to it.url, "data2" to websiteType(it.label), "data3" to it.label)
  }

  private fun birthdayRow(birthday: Birthday) =
    values(Event.CONTENT_ITEM_TYPE, "data1" to formatBirthday(birthday), "data2" to Event.TYPE_BIRTHDAY)

  private fun nameParts(i: ContactInput) = listOf(
    "data2" to i.givenName, "data3" to i.familyName, "data4" to i.prefix, "data5" to i.middleName, "data6" to i.suffix,
  )

  private fun orgParts(i: ContactInput) = listOf("data1" to i.company, "data4" to i.jobTitle, "data5" to i.department)

  /** Every data row described by the input; also used to prefill the system form. */
  fun rows(i: ContactInput): ArrayList<ContentValues> {
    val rows = ArrayList<ContentValues>()
    if (nameParts(i).any { it.second != null }) {
      rows.add(values(StructuredName.CONTENT_ITEM_TYPE, *nameParts(i).toTypedArray()))
    }
    if (orgParts(i).any { it.second != null }) {
      rows.add(values(Organization.CONTENT_ITEM_TYPE, *orgParts(i).toTypedArray()))
    }
    i.phoneNumbers?.let { rows.addAll(phoneRows(it)) }
    i.emailAddresses?.let { rows.addAll(emailRows(it)) }
    i.postalAddresses?.let { rows.addAll(addressRows(it)) }
    i.urlAddresses?.let { rows.addAll(urlRows(it)) }
    i.birthday?.let { rows.add(birthdayRow(it)) }
    return rows
  }

  private fun apply(operations: ArrayList<ContentProviderOperation>) =
    resolver.applyBatch(ContactsContract.AUTHORITY, operations)

  fun add(input: ContactInput): Contact {
    assertWrite()
    val operations = ArrayList<ContentProviderOperation>()
    operations.add(
      ContentProviderOperation.newInsert(RawContacts.CONTENT_URI)
        .withValue(RawContacts.ACCOUNT_TYPE, null)
        .withValue(RawContacts.ACCOUNT_NAME, null)
        .build(),
    )
    for (row in rows(input)) {
      operations.add(
        ContentProviderOperation.newInsert(Data.CONTENT_URI)
          .withValueBackReference(Data.RAW_CONTACT_ID, 0).withValues(row).build(),
      )
    }
    val raw = apply(operations)[0].uri ?: throw ContactsFailure("E_NATIVE", "The contact was not inserted")
    var contactId: Long? = null
    query(raw, arrayOf(RawContacts.CONTACT_ID)) { contactId = it.getLong(0) }
    return contactId?.let { byId(it.toString()) }
      ?: throw ContactsFailure("E_NATIVE", "The contact was saved but could not be read back")
  }

  fun update(input: ContactInput): Contact {
    assertWrite()
    val contactId = parseId(input.recordID ?: "")
    val writable = rawContacts(contactId).filter { !it.readOnly }.map { it.id }
    if (writable.isEmpty()) throw ContactsFailure("E_READ_ONLY", "This contact is read-only")
    val primary = writable.first()
    val inRaws = "${Data.RAW_CONTACT_ID} IN (${marks(writable.size)})"
    val rawArgs = writable.map { it.toString() }
    val operations = ArrayList<ContentProviderOperation>()

    fun insert(row: ContentValues) {
      operations.add(
        ContentProviderOperation.newInsert(Data.CONTENT_URI)
          .withValue(Data.RAW_CONTACT_ID, primary).withValues(row).build(),
      )
    }

    // Name and organization are single rows: change only the provided columns.
    fun merge(mimeType: String, parts: List<Pair<String, String?>>) {
      val provided = parts.filter { it.second != null }
      if (provided.isEmpty()) return
      var rowId: Long? = null
      val current = HashMap<String, String>()
      query(
        Data.CONTENT_URI, arrayOf(Data._ID) + parts.map { it.first }.toTypedArray(),
        "$inRaws AND ${Data.MIMETYPE} = ?", (rawArgs + mimeType).toTypedArray(),
      ) { c ->
        if (rowId == null) {
          rowId = c.getLong(0)
          parts.forEach { current[it.first] = c.text(it.first) }
        }
      }
      val merged = parts.map { it.first to (it.second ?: current[it.first]) }
      val row = values(mimeType, *merged.toTypedArray())
      // Clearing the formatted name makes the provider rebuild it from the parts.
      if (mimeType == StructuredName.CONTENT_ITEM_TYPE) row.putNull(StructuredName.DISPLAY_NAME)
      val id = rowId
      if (id == null) insert(row)
      else operations.add(
        ContentProviderOperation.newUpdate(ContentUris.withAppendedId(Data.CONTENT_URI, id)).withValues(row).build(),
      )
    }

    // Lists are replaced as a whole, and only when provided.
    fun replace(mimeType: String, rows: List<ContentValues>, extra: String = "", extraArgs: List<String> = emptyList()) {
      operations.add(
        ContentProviderOperation.newDelete(Data.CONTENT_URI)
          .withSelection("$inRaws AND ${Data.MIMETYPE} = ?$extra", (rawArgs + mimeType + extraArgs).toTypedArray())
          .build(),
      )
      rows.forEach(::insert)
    }

    merge(StructuredName.CONTENT_ITEM_TYPE, nameParts(input))
    merge(Organization.CONTENT_ITEM_TYPE, orgParts(input))
    input.phoneNumbers?.let { replace(Phone.CONTENT_ITEM_TYPE, phoneRows(it)) }
    input.emailAddresses?.let { replace(Email.CONTENT_ITEM_TYPE, emailRows(it)) }
    input.postalAddresses?.let { replace(StructuredPostal.CONTENT_ITEM_TYPE, addressRows(it)) }
    input.urlAddresses?.let { replace(Website.CONTENT_ITEM_TYPE, urlRows(it)) }
    input.birthday?.let {
      replace(Event.CONTENT_ITEM_TYPE, listOf(birthdayRow(it)), " AND data2 = ?", listOf(Event.TYPE_BIRTHDAY.toString()))
    }
    if (operations.isNotEmpty()) apply(operations)
    // Aggregation can move a raw contact to another contact id.
    var current = contactId
    query(
      ContentUris.withAppendedId(RawContacts.CONTENT_URI, primary), arrayOf(RawContacts.CONTACT_ID),
    ) { current = it.getLong(0) }
    return byId(current.toString()) ?: throw ContactsFailure("E_NOT_FOUND", "The contact disappeared after saving")
  }

  fun delete(id: String) {
    assertWrite()
    val contactId = parseId(id)
    if (rawContacts(contactId).any { it.readOnly }) {
      throw ContactsFailure("E_READ_ONLY", "This contact includes a read-only source; nothing was deleted")
    }
    resolver.delete(RawContacts.CONTENT_URI, "${RawContacts.CONTACT_ID} = ?", arrayOf(contactId.toString()))
  }
}
