package com.margelo.nitro.contacts

import com.margelo.nitroui.runtime.NitroActivity
import com.margelo.nitroui.runtime.NitroActivityInitializer

/** Registered through `nitroUI.android.activityInitializer` in package.json. Runs for every Activity instance. */
object ContactsActivityInitializer : NitroActivityInitializer {
  override fun onCreate(activity: NitroActivity) {
    ContactsHost.attach(activity)
  }
}
