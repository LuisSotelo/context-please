
package expo.modules.nearbytransport

import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

import com.google.android.gms.nearby.Nearby
import com.google.android.gms.nearby.connection.*

import java.util.UUID

class NearbyTransportModule : Module() {

    companion object {
        private const val SERVICE_ID =
            "com.contextplease.nearby.v1"

        private val STRATEGY = Strategy.P2P_CLUSTER
    }

    private val client by lazy {
        Nearby.getConnectionsClient(
            requireNotNull(appContext.reactContext)
        )
    }

    private val connectionLifecycleCallback =
        object : ConnectionLifecycleCallback() {

            override fun onConnectionInitiated(
                endpointId: String,
                connectionInfo: ConnectionInfo
            ) {
                // Connections are not supported yet.
                client.rejectConnection(endpointId)
            }

            override fun onConnectionResult(
                endpointId: String,
                resolution: ConnectionResolution
            ) {
                // Reserved for the messaging phase.
            }

            override fun onDisconnected(
                endpointId: String
            ) {
                // Reserved for the messaging phase.
            }
        }

    private val endpointDiscoveryCallback =
        object : EndpointDiscoveryCallback() {

            override fun onEndpointFound(
                endpointId: String,
                info: DiscoveredEndpointInfo
            ) {
                if (info.serviceId != SERVICE_ID) {
                    return
                }

                sendEvent(
                    "onPeerFound",
                    mapOf(
                        "endpointId" to endpointId
                    )
                )
            }

            override fun onEndpointLost(
                endpointId: String
            ) {
                sendEvent(
                    "onPeerLost",
                    mapOf(
                        "endpointId" to endpointId
                    )
                )
            }
        }

    override fun definition() = ModuleDefinition {

        Name("NearbyTransport")

        Events(
            "onPeerFound",
            "onPeerLost"
        )

        // Start advertising the current device.
        AsyncFunction("startAdvertising") {
            promise: Promise ->

            val options = AdvertisingOptions.Builder()
                .setStrategy(STRATEGY)
                .build()

            // Random session alias, not a personal name.
            val alias = UUID.randomUUID().toString()

            client.startAdvertising(
                alias,
                SERVICE_ID,
                connectionLifecycleCallback,
                options
            )
                .addOnSuccessListener {
                    promise.resolve(true)
                }
                .addOnFailureListener { error ->
                    promise.reject(
                        "ADVERTISING_FAILED",
                        error.message,
                        error
                    )
                }
        }

        // Start discovering nearby devices.
        AsyncFunction("startDiscovery") {
            promise: Promise ->

            val options = DiscoveryOptions.Builder()
                .setStrategy(STRATEGY)
                .build()

            client.startDiscovery(
                SERVICE_ID,
                endpointDiscoveryCallback,
                options
            )
                .addOnSuccessListener {
                    promise.resolve(true)
                }
                .addOnFailureListener { error ->
                    promise.reject(
                        "DISCOVERY_FAILED",
                        error.message,
                        error
                    )
                }
        }

        Function("stopAdvertising") {
            client.stopAdvertising()
        }

        Function("stopDiscovery") {
            client.stopDiscovery()
        }

        Function("stopAll") {
            client.stopDiscovery()
            client.stopAdvertising()
            client.stopAllEndpoints()
        }

        OnDestroy {
            appContext.reactContext?.let { context ->
                val nearby =
                    Nearby.getConnectionsClient(context)

                nearby.stopDiscovery()
                nearby.stopAdvertising()
                nearby.stopAllEndpoints()
            }
        }
    }
}
