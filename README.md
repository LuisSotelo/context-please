# context please.

> **No names. No profiles. Just context.**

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
> This project is in early development. The current application contains an initial interface and a simulated Gossip Mode toggle. Actual device discovery, message exchange, persistence and security are not implemented yet.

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
| Native integration | Kotlin / Swift | Planned |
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
- [ ] Implement nearby device discovery
- [ ] Exchange a Hello World message between two physical phones without internet
- [ ] Implement anonymous conversation identities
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
