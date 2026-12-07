
package expo.modules.nearbytransport

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class NearbyTransportModule : Module() {

    override fun definition() = ModuleDefinition {

        Name("NearbyTransport")

        // Events sent from Kotlin to TypeScript
        Events("onStatusChanged")

        // Synchronous function
        Function("hello") {
            "Hello from NearbyTransport!"
        }

        // Asynchronous function
        AsyncFunction("testConnection") {
            sendEvent(
                "onStatusChanged",
                mapOf("status" to "ready")
            )

            true
        }
    }
}
