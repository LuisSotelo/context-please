
package expo.modules.nearbytransport

import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

import com.google.android.gms.nearby.Nearby
import com.google.android.gms.nearby.connection.*

import java.util.UUID
import org.json.JSONObject

import android.content.Intent
import android.os.Build

class NearbyTransportModule : Module() {

    companion object {
        private const val SERVICE_ID =
            "com.contextplease.nearby.v1"

        private val STRATEGY = Strategy.P2P_CLUSTER

        private const val MAX_CONNECTIONS = 3

        private const val MAX_PACKET_BYTES = 4096
    }

    private val client by lazy {
        Nearby.getConnectionsClient(
            requireNotNull(
                appContext.reactContext
            ).applicationContext
        )
    }

    private var sessionAlias = UUID.randomUUID().toString()
    private var active = false

    private val pendingConnections = mutableSetOf<String>()
    private val connectedPeers = mutableSetOf<String>()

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

                if (!connectedPeers.contains(endpointId)) {
                    return
                }

                if (payload.type != Payload.Type.BYTES) {
                    return
                }

                val bytes = payload.asBytes() ?: return

                if (
                    bytes.isEmpty() ||
                    bytes.size > MAX_PACKET_BYTES
                ) {

                    sendEvent(
                        "onTransportError",
                        mapOf(
                            "endpointId" to endpointId,
                            "message" to "Invalid packet size."
                        )
                    )

                    return
                }

                val message = bytes.toString(
                    Charsets.UTF_8
                )

                sendEvent(
                    "onMessageReceived",
                    mapOf(
                        "endpointId" to endpointId,
                        "message" to message
                    )
                )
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

    try {
        client.stopDiscovery()
        client.stopAdvertising()
        client.stopAllEndpoints()
    } finally {
        pendingConnections.clear()
        connectedPeers.clear()

            stopGossipForegroundService()
        }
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

        AsyncFunction("sendMessage") {
            endpointId: String,
            message: String,
            promise: Promise ->

            if (!active) {

                promise.reject(
                    "TRANSPORT_INACTIVE",
                    "Nearby transport is not active.",
                    null
                )

            } else if (
                !connectedPeers.contains(endpointId)
            ) {

                promise.reject(
                    "PEER_NOT_CONNECTED",
                    "The requested peer is not connected.",
                    null
                )

            } else {

                val bytes = message.toByteArray(
                    Charsets.UTF_8
                )

                if (
                    bytes.isEmpty() ||
                    bytes.size > MAX_PACKET_BYTES
                ) {

                    promise.reject(
                        "INVALID_PAYLOAD",
                        "Invalid outgoing packet size.",
                        null
                    )

                } else {

                    val payload = Payload.fromBytes(bytes)

                    client.sendPayload(
                        endpointId,
                        payload
                    )
                        .addOnSuccessListener {

                            sendEvent(
                                "onMessageSent",
                                mapOf(
                                    "endpointId" to endpointId,
                                    "message" to message
                                )
                            )

                            promise.resolve(true)
                        }

                        .addOnFailureListener { error ->

                            promise.reject(
                                "SEND_FAILED",
                                error.message
                                    ?: "Unable to send payload.",
                                error
                            )
                        }
                }
            }
        }

        AsyncFunction("disconnectPeer") { endpointId: String ->

            if (
                connectedPeers.contains(endpointId) ||
                pendingConnections.contains(endpointId)
            ) {

                client.disconnectFromEndpoint(endpointId)
            }

            true
        }

        AsyncFunction("startBackgroundMode") {

            startGossipForegroundService()

            true
        }

        AsyncFunction("stopBackgroundMode") {

            stopGossipForegroundService()

            true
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
            } else {
                stopGossipForegroundService()
            }
        }
    }

    private fun startGossipForegroundService() {

        val context = requireNotNull(
            appContext.reactContext
        ).applicationContext

        val intent = Intent(
            context,
            GossipForegroundService::class.java
        )

        if (
            Build.VERSION.SDK_INT >=
            Build.VERSION_CODES.O
        ) {

            context.startForegroundService(intent)

        } else {

            context.startService(intent)
        }
    }

    private fun stopGossipForegroundService() {

        val context =
            appContext.reactContext
                ?.applicationContext
                ?: return

        val intent = Intent(
            context,
            GossipForegroundService::class.java
        )

        context.stopService(intent)
    }
}