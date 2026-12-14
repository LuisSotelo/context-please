
package expo.modules.nearbytransport

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log

class GossipForegroundService : Service() {

    companion object {

        private const val CHANNEL_ID =
            "context_please_gossip_mode"

        private const val NOTIFICATION_ID =
            1001
    }

    override fun onCreate() {

        super.onCreate()

         Log.d("GossipService", "Foreground service created")

        createNotificationChannel()
    }

    override fun onStartCommand(
        intent: Intent?,
        flags: Int,
        startId: Int
    ): Int {

        val notification =
            createNotification()

        if (
            Build.VERSION.SDK_INT >=
            Build.VERSION_CODES.Q
        ) {

            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo
                    .FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE
            )

        } else {

            startForeground(
                NOTIFICATION_ID,
                notification
            )
        }

        // Do not restart automatically after
        // Android terminates the service.
        return START_NOT_STICKY
    }

    private fun createNotificationChannel() {

        if (
            Build.VERSION.SDK_INT >=
            Build.VERSION_CODES.O
        ) {

            val channel = NotificationChannel(

                CHANNEL_ID,

                "Gossip Mode",

                NotificationManager.IMPORTANCE_LOW
            )

            channel.description =
                "Keeps nearby gossip discovery active."

            channel.setShowBadge(false)

            val manager =
                getSystemService(
                    NotificationManager::class.java
                )

            manager.createNotificationChannel(
                channel
            )
        }
    }

    private fun createNotification(): Notification {

        val launchIntent =
            packageManager
                .getLaunchIntentForPackage(packageName)

        val pendingIntent =
            launchIntent?.let {

                PendingIntent.getActivity(

                    this,

                    0,

                    it,

                    PendingIntent.FLAG_UPDATE_CURRENT or
                        PendingIntent.FLAG_IMMUTABLE
                )
            }

        val builder =

            if (
                Build.VERSION.SDK_INT >=
                Build.VERSION_CODES.O
            ) {

                Notification.Builder(
                    this,
                    CHANNEL_ID
                )

            } else {

                Notification.Builder(this)
            }

        builder
            .setContentTitle("Gossip Mode enabled")
            .setContentText(
                "Discovering nearby stories."
            )
            .setSmallIcon(
                android.R.drawable.stat_notify_sync
            )
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setVisibility(
                Notification.VISIBILITY_PRIVATE
            )

        pendingIntent?.let {

            builder.setContentIntent(it)
        }

        return builder.build()
    }

    override fun onBind(
        intent: Intent?
    ): IBinder? {

        return null
    }

    override fun onDestroy() {
        Log.d("GossipService", "Foreground service destroyed")

        stopForeground(STOP_FOREGROUND_REMOVE)

        super.onDestroy()
    }
}