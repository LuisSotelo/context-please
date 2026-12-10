# context please.

> **Cross paths. Discover stories. Ask for context.**

![Status: Early development](https://img.shields.io/badge/status-early%20development-orange)
![React Native](https://img.shields.io/badge/React%20Native-mobile-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-language-3178C6)
![Expo](https://img.shields.io/badge/Expo-framework-000020)
![Platform](https://img.shields.io/badge/platform-Android%20first-3DDC84)

**What if the only way to continue a conversation was to cross paths again?**

Context Please is an experimental, anonymous, proximity-based mobile application designed to exchange short stories, funny confessions and gossip through nearby devices using Bluetooth and Wi-Fi.

Originally conceived as a fun experiment among university friends, the project explores how physical encounters can become part of the mechanics of a social network.

There are no planned public profiles, followers or infinite feeds. Just unfinished stories and the possibility of another encounter.

> [!NOTE]
> This project is in early development. The current application contains an initial interface and a simulated Gossip Mode toggle. A local Android native bridge has passed a physical-device smoke test. Actual device discovery, message exchange, persistence and security are not implemented yet.

## How it is intended to work

1. Someone writes a short anonymous story, known as a **gossip**.
2. Nearby participating devices with available inbox slots can receive it.
3. A recipient reads the story and asks for more context.
4. The reply is stored locally while the participants are apart.
5. When the same devices encounter each other again, the pending reply can be delivered.

```mermaid
sequenceDiagram
    participant A as Anonymous user A
    participant B as Anonymous user B
    Note over A,B: First encounter
    A->>B: Share gossip
    Note over A,B: Devices move apart
    B->>B: Write and store pending reply
    Note over A,B: A subsequent encounter
    B->>A: Deliver pending reply
    A-->>B: Delivery acknowledgement
```

Not every story will be finished. That is part of the experiment.

## Proposed MVP rules

| Rule | Initial target |
| --- | --- |
| Active inbox conversations | 10 per device |
| New gossips | 3 per day |
| Active published gossips | 3 |
| Message length | 280 characters |
| Recipients | Up to 10 per gossip |
| Pending replies | One per conversation |
| Reply delivery | A subsequent encounter with the original participant |
| Unanswered gossip expiry | 72 hours |
| Conversation expiry | 7 days of inactivity |
| Forwarding and attachments | Not supported |
| Accounts and public profiles | None |
| Central messaging server | None |

These values are provisional and will be adjusted after testing. Local quotas cannot reliably prevent all abuse by modified clients in a decentralised network.

## Planned features

- **Gossip Mode:** opt-in nearby discovery and message exchange.
- **Gossip Inbox:** a limited collection of anonymous conversations.
- **Context Please:** request more information about a story.
- **Crossed Paths:** deliver queued replies during subsequent encounters.
- **Ghost Mode:** stop participating in device discovery.
- **Lost Context:** automatically expire abandoned conversations.
- **Gossip Roulette:** choose among available messages without flooding the inbox.

## Technology stack

| Component | Technology | Status |
| --- | --- | --- |
| Mobile framework | React Native and Expo | Initialised |
| Application logic | TypeScript | Initialised |
| Development builds | Expo Dev Client | Dependency installed |
| Local persistence | Expo SQLite | Planned integration |
| Secure storage | Expo Secure Store | Planned integration |
| Random identifiers and hashing | Expo Crypto | Planned integration |
| Nearby transport | Google Nearby Connections | Proposed |
| Native integration | Kotlin / Swift | Android bridge smoke-tested; iOS planned |
| Automated testing | Unit and integration tests | Planned |

Android is the first target platform. iOS compatibility will be investigated after the offline transport proof of concept works.

## Planned architecture

```mermaid
flowchart TD
    UI[Mobile UI] --> Engine[Gossip and encounter engine]
    Engine --> Protocol[Protocol validation]
    Engine --> DB[(Local SQLite storage)]
    Protocol --> Security[Identity and encryption]
    Security --> Transport[Transport interface]
    Transport --> Nearby[Nearby Connections adapter]
    Transport -. Future alternative .-> BLE[Custom BLE adapter]
    Transport -. Testing .-> Mock[Mock transport]
    Nearby <--> Peer[Nearby participating device]
```

The transport layer is intended to remain independent of the gossip engine, allowing networking implementations to be replaced and simulated in tests.

The intended source layout is:

```text
context-please/
├── assets/
├── modules/             # Local native Expo modules
├── src/
│   ├── components/
│   ├── core/
│   │   ├── gossip/
│   │   ├── encounters/
│   │   └── protocol/
│   ├── services/
│   │   ├── transport/
│   │   ├── database/
│   │   └── security/
│   ├── types/
│   ├── config/
│   └── hooks/
├── tests/
├── App.tsx
├── app.json
└── package.json
```

This is a target structure, not a claim that all directories or modules are already committed. Generated root Android and iOS projects are excluded from version control; native customisations should live in local modules and configuration plugins.

## Getting started

### Prerequisites

- Git and npm
- A Node.js version supported by the project's Expo SDK
- Android Studio, Android SDK and a compatible JDK for local Android builds
- A physical Android device with USB debugging enabled (two devices will be needed for networking tests)

### Windows Android development environment

Reference configuration from the successful local Android development build:

| Tool | Version |
| --- | --- |
| Node.js | 22.22.1 |
| npm | 10.9.4 |
| Expo | 58.1.1 |
| React Native | 0.88.1 |
| JDK | Android Studio bundled JBR (JVM 17 or newer required) |
| Gradle | 9.4.1 |
| Kotlin | 2.2.10 |
| KSP | 2.2.10-2.0.2 |
| Android Build Tools | 37.0.0 |
| Compile SDK | 37 |
| Target SDK | 36 |
| Minimum SDK | 24 |
| NDK | 27.1.12297006 |
| CMake | 4.1.2 (configured locally) |
| Ninja | 1.12.1 (bundled with CMake 4.1.2) |

These are reference versions, not universal minimum requirements. Verify the exact JBR version and effective CMake selection locally.

#### Persistent environment variables

Install the required SDK components through Android Studio SDK Manager. Adjust the paths to your installation. In PowerShell:

~~~powershell
$jdk = "C:\Program Files\Android\Android Studio\jbr"
$sdk = "$env:LOCALAPPDATA\Android\Sdk"

if (-not (Test-Path "$jdk\bin\javac.exe")) { throw "JDK not found" }
if (-not (Test-Path "$sdk\platform-tools\adb.exe")) { throw "Android SDK not found" }

[Environment]::SetEnvironmentVariable("JAVA_HOME", $jdk, "User")
[Environment]::SetEnvironmentVariable("ANDROID_HOME", $sdk, "User")

$env:JAVA_HOME = $jdk
$env:ANDROID_HOME = $sdk
$env:Path = "$jdk\bin;$sdk\platform-tools;$env:Path"
~~~

In Windows Environment Variables, add the JDK bin and Android SDK platform-tools directories to PATH. Ensure the correct Java takes precedence over legacy Oracle Java 8 entries, including system PATH entries. Restart VS Code and terminals.

#### Gradle configuration

Edit the user-level Gradle properties file, preserving existing settings:

~~~powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.gradle" | Out-Null
notepad "$env:USERPROFILE\.gradle\gradle.properties"
~~~

~~~properties
org.gradle.java.home=C:/Program Files/Android/Android Studio/jbr
android.cmakeVersion=4.1.2
~~~

Do not commit machine-specific absolute paths. These settings affect local Gradle projects and survive Expo Prebuild.

#### CMake, Ninja and Windows long paths

The original build failed during :app:buildCMakeDebug[arm64-v8a] with a Ninja mkdir error in react-native-safe-area-context codegen. The build recovered after configuring CMake 4.1.2 (Ninja 1.12.1) and clearing generated native build outputs. CMake 3.22.1 bundled Ninja 1.10.2.

Enable long paths if disabled, from administrator PowerShell:

~~~powershell
New-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force
~~~

Restart Windows after changing this setting. See [Expo Windows long-path troubleshooting](https://docs.expo.dev/troubleshooting/windows-long-paths/). Prefer a short repository path if problems persist.

#### Verification

~~~powershell
node --version
npm --version
java -version
javac -version
where.exe java
adb devices
& "$env:ANDROID_HOME\cmake\4.1.2\bin\cmake.exe" --version
& "$env:ANDROID_HOME\cmake\4.1.2\bin\ninja.exe" --version
~~~

After generating the Android project, check Gradle's JVM and actual CMake selection:

~~~powershell
Push-Location android
.\gradlew.bat --version
Pop-Location
Get-ChildItem ".\android\app\.cxx" -Recurse -Filter "CMakeCache.txt" |
    Select-String -Pattern "CMAKE_MAKE_PROGRAM:|CMAKE_COMMAND:"
~~~

If stale native outputs cause errors, stop Metro and run from the repository root:

~~~powershell
Push-Location android
.\gradlew.bat --stop
Pop-Location

$folders = @(
    "android/app/.cxx",
    "android/app/build",
    "android/build",
    "node_modules/react-native-safe-area-context/android/.cxx",
    "node_modules/react-native-safe-area-context/android/build"
)
foreach ($folder in $folders) {
    if (Test-Path $folder) { Remove-Item $folder -Recurse -Force }
}
npx expo run:android
~~~

Never delete modules/ during cleanup: it contains custom native source code. If Gradle cannot find the SDK, verify ANDROID_HOME or set sdk.dir in the ignored android/local.properties file.

#### Native bridge smoke test

Successful Metro output from a physical Android device:

~~~text
LOG  Hello from NearbyTransport!
LOG  Native event: {"status": "ready"}
LOG  Native test: true
~~~

This validates synchronous and asynchronous TypeScript/Kotlin calls and native event delivery, not Bluetooth discovery or peer-to-peer messaging. The updated launcher icon has also been observed on-device; final splash-screen appearance remains to be checked in a standalone build.

### Installation

```bash
git clone https://github.com/LuisSotelo/context-please.git
cd context-please
npm ci
```

### Run the initial interface

```bash
npx expo run:android
```

For subsequent JavaScript development sessions:

```bash
npx expo start --dev-client
```

Useful project checks:

```bash
npx tsc --noEmit
npx expo-doctor
```

Custom native networking will require development builds rather than Expo Go. Consult the [Expo documentation](https://docs.expo.dev/) for SDK-specific setup.

## Privacy, security and responsible use

The project aims to avoid accounts, precise location tracking, public device identifiers and central storage of conversations. Planned protections include rotating discovery identifiers, authenticated encrypted replies, duplicate detection, payload validation, connection limits, local blocking and user-controlled discovery.

Anonymity is a design goal, not a guarantee. Nearby observers, message content and network metadata may reveal information about participants. The application is not currently suitable for confidential or sensitive communications.

The initial experiment is intended for consenting adult volunteers. Share harmless stories about your own experiences rather than identifiable allegations about others. Harassment, threats, doxxing and non-consensual sharing of private information are not acceptable.

The prototype will initially support foreground discovery only. Radio range and operating-system restrictions affect delivery, and a connection alone cannot prove that two people have physically met. Background operation, battery usage and anti-abuse effectiveness require testing.

## Roadmap

- [x] Initialise Expo and TypeScript project
- [x] Create the initial interface and simulated Gossip Mode
- [x] Create and validate the local Android TypeScript/Kotlin bridge
- [x] Implement nearby device discovery
- [x] Exchange a Hello World message between two physical phones without internet
- [x] Implement anonymous conversation identities
- [ ] Implement SQLite persistence and a pending reply queue
- [ ] Implement the ten-slot inbox, publishing limits and expiry
- [ ] Implement encounter-based delivery and acknowledgements
- [ ] Implement and test privacy, security and anti-spam safeguards
- [ ] Add automated tests and a mock transport
- [ ] Generate a privately distributed Android APK
- [ ] Conduct a small, opt-in university pilot
- [ ] Investigate iOS interoperability and private distribution

## Distribution

The initial goal is a closed experiment among friends, not a commercial launch. Android APKs will be distributed directly to invited testers. iOS builds are a later goal and will require appropriate Apple signing and provisioning.

The repository is public, but no installable release is currently documented.

## Contributing

Ideas, bug reports and technical discussions are welcome through [GitHub Issues](https://github.com/LuisSotelo/context-please/issues). Please avoid posting real gossip, personal information, device identifiers or private message logs in issues.

## License

The repository includes an [MIT license file](LICENSE) inherited from the Expo template. Project-specific copyright and licensing details should be confirmed before wider redistribution.

---

A small social experiment about curiosity, proximity and unfinished conversations.

**Cross paths. Drop gossip. Ask for context.**
