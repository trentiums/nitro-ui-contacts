package com.margelo.nitro.contacts

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResult
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner
import java.lang.ref.WeakReference

/** The message carries `[E_CODE]`, which the TypeScript layer turns into `ContactsError`. */
class ContactsFailure(code: String, message: String) : RuntimeException("[$code] $message")

/**
 * Owns the Activity Result launcher. One system contact screen at a time. All launcher state is
 * touched on the main thread only. Registry state is carried across recreation because
 * NitroActivity calls `super.onCreate(null)`.
 */
object ContactsHost {
  private const val KEY = "nitro-ui-contacts"
  private val main = Handler(Looper.getMainLooper())

  private var appContext: Context? = null
  private var activityRef: WeakReference<ComponentActivity>? = null
  private var launcher: ActivityResultLauncher<Intent>? = null
  private var pending: ((Result<ActivityResult>) -> Unit)? = null
  private var registryState: Bundle? = null

  val context: Context
    get() = appContext ?: throw ContactsFailure("E_NO_ACTIVITY", "Contacts is not attached to an Activity")

  fun attach(activity: ComponentActivity) {
    appContext = activity.applicationContext
    activityRef = WeakReference(activity)
    registryState?.let { activity.activityResultRegistry.onRestoreInstanceState(it) }
    registryState = null
    val registered = activity.activityResultRegistry.register(
      KEY, ActivityResultContracts.StartActivityForResult()
    ) { result -> finish(Result.success(result)) }
    launcher = registered
    activity.lifecycle.addObserver(object : DefaultLifecycleObserver {
      override fun onDestroy(owner: LifecycleOwner) {
        if (!activity.isFinishing && pending != null) {
          registryState = Bundle().also { activity.activityResultRegistry.onSaveInstanceState(it) }
        }
        registered.unregister()
        if (launcher === registered) launcher = null
        if (activity.isFinishing) {
          finish(Result.failure(ContactsFailure("E_NO_ACTIVITY", "Activity finished while a contact screen was open")))
        }
      }
    })
  }

  /** The callback runs on the main thread, exactly once. */
  fun launch(intent: Intent, done: (Result<ActivityResult>) -> Unit) {
    main.post {
      val launcher = launcher
      when {
        pending != null -> done(Result.failure(ContactsFailure("E_BUSY", "Another contact screen is already open")))
        launcher == null || activityRef?.get() == null ->
          done(Result.failure(ContactsFailure("E_NO_ACTIVITY", "No Activity to present from")))
        else -> {
          pending = done
          try {
            launcher.launch(intent)
          } catch (e: android.content.ActivityNotFoundException) {
            finish(Result.failure(ContactsFailure("E_UNSUPPORTED", "No app can handle this contact action")))
          }
        }
      }
    }
  }

  private fun finish(result: Result<ActivityResult>) {
    val done = pending ?: return
    pending = null
    done(result)
  }
}
