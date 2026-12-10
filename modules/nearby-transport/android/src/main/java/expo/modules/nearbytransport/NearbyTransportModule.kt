
package expo.modules.nearbytransport

import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

import com.google.android.gms.nearby.Nearby
import com.google.android.gms.nearby.connection.*

import java.util.UUID
import org.json.JSONObject

class NearbyTransportModule : Module() {

    companion object {
        private const val SERVICE_ID =
            "com.contextplease.nearby.v1"

        private val STRATEGY = Strategy.P2P_CLUSTER

        private const val MAX_CONNECTIONS = 3
    }

    private val client by lazy {
        Nearby.getConnectionsClient(
            requireNotNull(appContext.reactContext)
        )
    }

    private var sessionAlias = UUID.randomUUID().toString()
    private var active = false

    private val pendingConnections = mutableSetOf<String>()
    private val connectedPeers = mutableSetOf<String>()
    private val helloSent = mutableSetOf<String>()

    // Create and send the test message.
    private fun sendHello(endpointId: String) {

        if (!active || endpointId !in connectedPeers) return

        // Prevent duplicate messages within a connection.
        if (!helloSent.add(endpointId)) return

        val message = JSONObject()
            .put("version", 1)
            .put("type", "hello")
            .put("message", "Hello from Context Please!")
            .toString()

        val payload = Payload.fromBytes(
            message.toByteArray(Charsets.UTF_8)
        )

        client.sendPayload(endpointId, payload)
            .addOnSuccessListener {
                sendEvent(
                    "onMessageSent",
                    mapOf(
                        "endpointId" to endpointId,
                        "message" to message
                    )
                )
            }
            .addOnFailureListener { error ->
                emitError(endpointId, error.message)
            }
    }

    // Report transport errors to TypeScript.
    private fun emitError(
        endpointId: String,
        message: String?
    ) {
        sendEvent(
            "onTransportError",
            mapOf(
                "endpointId" to endpointId,
                "message" to (message ?: "Unknown error")
            )
        )
    }

    // Handle incoming payloads.
    private val payloadCallback =
        object : PayloadCallback() {

            override fun onPayloadReceived(
                endpointId: String,
                payload: Payload
            ) {

                if (!active) return

                // Accept text payloads only.
                if (payload.type != Payload.Type.BYTES) {
                    return
                }

                val bytes = payload.asBytes() ?: return

                // Limit the size of accepted test messages.
                if (bytes.size > 1024) return

                val message = String(bytes, Charsets.UTF_8)

                try {

                    val json = JSONObject(message)

                    // Validate the dummy protocol.
                    if (
                        json.optInt("version") != 1 ||
                        json.optString("type") != "hello" ||
                        json.optString("message") !=
                            "Hello from Context Please!"
                    ) {
                        return
                    }

                    sendEvent(
                        "onMessageReceived",
                        mapOf(
                            "endpointId" to endpointId,
                            "message" to message
                        )
                    )

                } catch (error: Exception) {
                    emitError(
                        endpointId,
                        "Invalid JSON payload"
                    )
                }
            }

            override fun onPayloadTransferUpdate(
                endpointId: String,
                update: PayloadTransferUpdate
            ) {

                if (
                    update.status ==
                    PayloadTransferUpdate.Status.SUCCESS
                ) {
                    sendEvent(
                        "onPayloadDelivered",
                        mapOf(
                            "endpointId" to endpointId,
                            "payloadId" to
                                update.payloadId.toString()
                        )
                    )
                }
            }
        }

    // Manage the connection lifecycle.
    private val connectionLifecycleCallback =
        object : ConnectionLifecycleCallback() {

            override fun onConnectionInitiated(
                endpointId: String,
                connectionInfo: ConnectionInfo
            ) {

                if (!active) {
                    client.rejectConnection(endpointId)
                    return
                }

                val totalConnections =
                    pendingConnections.size +
                    connectedPeers.size

                if (
                    endpointId !in pendingConnections &&
                    endpointId !in connectedPeers &&
                    totalConnections >= MAX_CONNECTIONS
                ) {
                    client.rejectConnection(endpointId)
                    return
                }

                pendingConnections.add(endpointId)

                // Automatic acceptance for the dummy test.
                client.acceptConnection(
                    endpointId,
                    payloadCallback
                ).addOnFailureListener { error ->

                    pendingConnections.remove(endpointId)

                    emitError(endpointId, error.message)
                }
            }

            override fun onConnectionResult(
                endpointId: String,
                resolution: ConnectionResolution
            ) {

                pendingConnections.remove(endpointId)

                if (
                    active &&
                    resolution.status.isSuccess
                ) {

                    connectedPeers.add(endpointId)

                    sendEvent(
                        "onConnectionEstablished",
                        mapOf(
                            "endpointId" to endpointId
                        )
                    )

                    // Send Hello World automatically.
                    sendHello(endpointId)

                } else {

                    client.disconnectFromEndpoint(endpointId)

                    emitError(
                        endpointId,
                        "Connection failed: " +
                            resolution.status.statusCode
                    )
                }
            }

            override fun onDisconnected(
                endpointId: String
            ) {

                connectedPeers.remove(endpointId)
                pendingConnections.remove(endpointId)
                helloSent.remove(endpointId)

                sendEvent(
                    "onDisconnected",
                    mapOf(
                        "endpointId" to endpointId
                    )
                )
            }
        }

    // Discover nearby devices.
    private val endpointDiscoveryCallback =
        object : EndpointDiscoveryCallback() {

            override fun onEndpointFound(
                endpointId: String,
                info: DiscoveredEndpointInfo
            ) {

                if (!active) return
                if (info.serviceId != SERVICE_ID) return

                sendEvent(
                    "onPeerFound",
                    mapOf(
                        "endpointId" to endpointId
                    )
                )

                // Avoid both devices requesting a
                // connection simultaneously.
                if (
                    sessionAlias.compareTo(
                        info.endpointName
                    ) >= 0
                ) {
                    return
                }

                if (
                    endpointId in pendingConnections ||
                    endpointId in connectedPeers
                ) {
                    return
                }

                if (
                    pendingConnections.size +
                    connectedPeers.size >= MAX_CONNECTIONS
                ) {
                    return
                }

                pendingConnections.add(endpointId)

                // Request the connection automatically.
                val connectionOptions = ConnectionOptions.Builder()
                    .setLowPower(true)
                    .build()

                client.requestConnection(
                    sessionAlias,
                    endpointId,
                    connectionLifecycleCallback,
                    connectionOptions
                ).addOnFailureListener { error ->

                    pendingConnections.remove(endpointId)

                    emitError(endpointId, error.message)
                }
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

    // Stop networking and clear session state.
    private fun stopTransport() {

        active = false

        client.stopDiscovery()
        client.stopAdvertising()
        client.stopAllEndpoints()

        pendingConnections.clear()
        connectedPeers.clear()
        helloSent.clear()
    }

    override fun definition() = ModuleDefinition {

        Name("NearbyTransport")

        Events(
            "onPeerFound",
            "onPeerLost",
            "onConnectionEstablished",
            "onDisconnected",
            "onMessageSent",
            "onMessageReceived",
            "onPayloadDelivered",
            "onTransportError"
        )

        AsyncFunction("startAdvertising") {
            promise: Promise ->

            sessionAlias = UUID.randomUUID().toString()
            active = true

            val options = AdvertisingOptions.Builder()
                .setStrategy(STRATEGY)
                .setLowPower(true)
                .build()

            client.startAdvertising(
                sessionAlias,
                SERVICE_ID,
                connectionLifecycleCallback,
                options
            )
                .addOnSuccessListener {
                    promise.resolve(true)
                }
                .addOnFailureListener { error ->
                    active = false

                    promise.reject(
                        "ADVERTISING_FAILED",
                        error.message,
                        error
                    )
                }
        }

        AsyncFunction("startDiscovery") {
            promise: Promise ->

            val options = DiscoveryOptions.Builder()
                .setStrategy(STRATEGY)
                .setLowPower(true)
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
            stopTransport()
        }

        OnDestroy {
            if (active) {
                stopTransport()
            }
        }
    }
}