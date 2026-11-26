# FocusTube — Technical Specification & Architecture Manual

**Document ID:** FT-DOC-100  
**Version:** 1.0.0  
**Platform:** Google Chrome (Manifest V3)  
**Classification:** Engineering & Product Reference  

---

## Table of Contents

- [1. Scope and Purpose](#1-scope-and-purpose)
  - [1.1 System Intent](#11-system-intent)
  - [1.2 Design Philosophy](#12-design-philosophy)
- [2. System Architecture](#2-system-architecture)
  - [2.1 Component Topology (PlantUML)](#21-component-topology-plantuml)
  - [2.2 Runtime Boundaries](#22-runtime-boundaries)
- [3. Data Flow Architecture](#3-data-flow-architecture)
  - [3.1 Classification and Enforcement DFD (PlantUML)](#31-classification-and-enforcement-dfd-plantuml)
  - [3.2 SPA Navigation & Live Update Sequence (PlantUML)](#32-spa-navigation--live-update-sequence-plantuml)
- [4. Domain & Class Model](#4-domain--class-model)
  - [4.1 Core Data Structures (PlantUML)](#41-core-data-structures-plantuml)
  - [4.2 Category Taxonomy (15 Fixed Labels)](#42-category-taxonomy-15-fixed-labels)
- [5. Classification & Decision Engine](#5-classification--decision-engine)
  - [5.1 Multi-Label Scoring](#51-multi-label-scoring)
  - [5.2 Independent Content Signals](#52-independent-content-signals)
  - [5.3 Confidence Thresholds and Modes](#53-confidence-thresholds-and-modes)
  - [5.4 Decision Engine Priority Flow (PlantUML)](#54-decision-engine-priority-flow-plantuml)
  - [5.5 Video Card State Machine (PlantUML)](#55-video-card-state-machine-plantuml)
- [6. YouTube Surface Integration](#6-youtube-surface-integration)
  - [6.1 Supported Surfaces](#61-supported-surfaces)
  - [6.2 Filtering Modes and User Overrides](#62-filtering-modes-and-user-overrides)
- [7. Persistence, Privacy, and Security](#7-persistence-privacy-and-security)
  - [7.1 Local Storage & IndexedDB Schema (PlantUML)](#71-local-storage--indexeddb-schema-plantuml)
- [8. Build, Verification, and Installation](#8-build-verification-and-installation)
  - [8.1 Repository Structure](#81-repository-structure)
  - [8.2 Development Commands](#82-development-commands)
  - [8.3 Loading the Unpacked Extension](#83-loading-the-unpacked-extension)

---

## 1. Scope and Purpose

### 1.1 System Intent

FocusTube is a local-first Chrome Extension (Manifest V3) that inserts a deterministic, user-controlled content classification layer between YouTube's recommendation surfaces and the user. Rather than relying on brittle DOM element hiding or blanket channel bans, FocusTube inspects visible video metadata, assigns multi-label topic probabilities across a 15-category taxonomy, evaluates independent content-quality signals (Clickbait, Shorts, Live, Low-Information), and enforces `Hide` or `Blur` rules in real time.

### 1.2 Design Philosophy

Most browser blockers treat YouTube as a static webpage or a collection of annoying CSS selectors. YouTube is neither—it is a heavily dynamic single-page application where one creator can publish a deep systems-programming lecture on Monday and a gaming livestream on Friday. FocusTube is built around three practical commitments:

1. **Video-level understanding over channel-level guesswork.** Decisions are made per video card, while still giving the user explicit channel and video exceptions when they want them.
2. **Local-first execution.** No external inference APIs, no browsing history telemetry, and no account sign-in. Everything runs inside the browser using `chrome.storage.local` and `IndexedDB`.
3. **Functional minimalism.** The UI follows an industrial, high-contrast visual system (`#F3F3EF` light / `#111111` dark, `Inter` + `IBM Plex Mono`, 1px borders, and restrained signal red `#E53935` reserved strictly for active/blocked states).

---

## 2. System Architecture

### 2.1 Component Topology (PlantUML)

```plantuml
@startuml
!theme plain
skinparam componentStyle rectangle
skinparam monochrome false
skinparam shadowing false

title FocusTube — System Architecture (Manifest V3)

package "Browser Extension Context" {
  [Background Service Worker\nsrc/background/index.ts] as BG
  [Popup UI (360x560)\nsrc/pages/popup] as POPUP
  [Options Dashboard\nsrc/pages/options] as OPTIONS
  [Onboarding Flow\nsrc/pages/onboarding] as ONBOARD

  database "chrome.storage.local\n(Settings & Session Stats)" as CHROME_STORE
  database "IndexedDB (focustube_db)\n(Cache, Feedback, Diagnostics)" as IDB
}

package "YouTube Tab (youtube.com)" {
  [YouTube SPA DOM] as YTDOM
  [Content Script\nsrc/content/index.ts] as CS
  [DOM Extractor\nsrc/content/domExtractor.ts] as EXTRACTOR
  [Classifier Engine\nsrc/classifier/engine.ts] as ENGINE
  [Decision Engine\nsrc/classifier/decisionEngine.ts] as DECISION
}

YTDOM <--> CS : MutationObserver & CSS classes\n(.ft-hidden / .ft-blurred)
CS --> EXTRACTOR : Extract VideoMetadata
CS --> ENGINE : classifyVideo(meta)
ENGINE <--> IDB : Read/Write ClassificationResult
CS --> DECISION : evaluateFilterDecision(meta, result, settings)
CS <--> CHROME_STORE : getSettings / onSettingsChanged / stats

POPUP <--> CHROME_STORE : Read/Update settings & stats
OPTIONS <--> CHROME_STORE : Read/Update settings
OPTIONS <--> IDB : Read/Clear feedback & cache
ONBOARD --> CHROME_STORE : Save initial preferences

BG <--> CHROME_STORE : Sync badge state
BG --> ONBOARD : Open on first install

@enduml
```

### 2.2 Runtime Boundaries

- **Content Script (`src/content/index.ts`)**: Runs on `https://www.youtube.com/*` and `https://youtube.com/*` at `document_idle`. It observes DOM mutations, extracts metadata, invokes the local classification engine, and mutates only card-level classes (`ft-hidden`, `ft-blurred`) while never interfering with `#movie_player` or `ytd-player`.
- **Background Service Worker (`src/background/index.ts`)**: Event-driven MV3 worker responsible for first-install onboarding launch, extension action badge synchronization, and runtime page navigation messages.
- **Extension UI Pages (`popup.html`, `options.html`, `onboarding.html`)**: React 19 + Tailwind CSS applications sharing a single storage abstraction (`src/shared/storage.ts`).

---

## 3. Data Flow Architecture

### 3.1 Classification and Enforcement DFD (PlantUML)

```plantuml
@startuml
!theme plain
skinparam shadowing false

title FocusTube — Data Flow Diagram (DFD Level 1)

actor "User" as U
rectangle "YouTube DOM\n(Video Cards)" as DOM
rectangle "1.0\nMetadata Extractor\n(domExtractor.ts)" as P1
rectangle "2.0\nPrediction Cache\n(Memory + IndexedDB)" as P2
rectangle "3.0\nMulti-Label & Signal\nClassifier (taxonomyModel.ts)" as P3
rectangle "4.0\nDecision Engine\n(decisionEngine.ts)" as P4
rectangle "5.0\nDOM Enforcer\n(Hide / Blur / Overlay)" as P5

database "D1: Settings & Exceptions\n(chrome.storage.local)" as D1
database "D2: Classification Cache\n& Feedback (IndexedDB)" as D2

DOM --> P1 : Visible card HTML\n(title, channel, href, badges)
P1 --> P2 : VideoMetadata\n(videoId, surface, isShort, isLive)

P2 <--> D2 : Lookup by (videoId, modelVersion)
P2 --> P3 : Cache miss
P3 --> P2 : ClassificationResult\n(scores[15], signals, confidence)
P2 --> P4 : ClassificationResult

D1 --> P4 : FocusTubeSettings\n(blockedCategories, mode, exceptions)
P4 --> P5 : FilterDecision\n(show | hide | blur + reason)
P5 --> DOM : Apply .ft-hidden or .ft-blurred\n+ Reveal/Override overlay

U --> P5 : Click Reveal / Override / Feedback
P5 --> D1 : Save video/channel exception
P5 --> D2 : Save FeedbackRecord

@enduml
```

### 3.2 SPA Navigation & Live Update Sequence (PlantUML)

```plantuml
@startuml
!theme plain
skinparam shadowing false

title FocusTube — Dynamic Navigation & Live Preference Update

participant "User / Popup" as UI
participant "chrome.storage.local" as STORE
participant "Content Script" as CS
participant "Classifier Engine" as ENG
participant "YouTube DOM" as DOM

== Initial Load / Infinite Scroll ==
DOM -> CS : MutationObserver (addedNodes) / yt-navigate-finish
CS -> CS : scheduleScan(80ms debounce)
CS -> ENG : classifyVideo(VideoMetadata)
ENG -> ENG : Check memoryCache -> IndexedDB -> classifyVideoMetadata()
ENG --> CS : ClassificationResult
CS -> DOM : Apply ft-hidden / ft-blurred / show

== Live Settings Update (<300ms) ==
UI -> STORE : updateSettings(next)
STORE -> CS : onSettingsChanged(next)
CS -> CS : scheduleScan(20ms)
CS -> DOM : Re-evaluate cards with updated signature

@enduml
```

---

## 4. Domain & Class Model

### 4.1 Core Data Structures (PlantUML)

```plantuml
@startuml
!theme plain
skinparam shadowing false

title FocusTube — Core Domain & Type Model

class VideoMetadata {
  +videoId: string
  +title: string
  +description?: string
  +channelName: string
  +channelHandle?: string
  +durationText?: string
  +isShort?: boolean
  +isLive?: boolean
  +surface: YouTubeSurface
}

class ClassificationResult {
  +videoId: string
  +primaryCategory: CategoryId | null
  +secondaryCategories: CategoryId[]
  +scores: Record<CategoryId, number>
  +confidence: number
  +signals: ContentSignals
  +clickbaitReasons: string[]
  +modelVersion: string
  +classifiedAt: number
}

class ContentSignals {
  +clickbait: number
  +shorts: number
  +live: number
  +lowInfo: number
}

class FocusTubeSettings {
  +enabled: boolean
  +filteringMode: "hide" | "blur" | "off"
  +confidenceMode: "balanced" | "strict"
  +blockedCategories: CategoryId[]
  +contentFilters: ContentFilterSettings
  +exceptions: ExceptionsState
  +theme: "light" | "dark" | "system"
  +reducedMotion: boolean
  +blurTitles: boolean
  +onboardingCompleted: boolean
  +thresholds: ConfidenceThresholds
}

class FilterDecision {
  +action: "show" | "hide" | "blur"
  +reason: string
  +matchedCategory?: CategoryId
  +matchedSignal?: keyof ContentSignals
  +confidence?: number
  +overriddenByException?: boolean
}

ClassificationResult *-- ContentSignals
VideoMetadata ..> ClassificationResult : classified into
ClassificationResult ..> FilterDecision : evaluated with
FocusTubeSettings ..> FilterDecision : governs

@enduml
```

### 4.2 Category Taxonomy (15 Fixed Labels)

Defined in [src/shared/taxonomy.ts](src/shared/taxonomy.ts):

| Code | ID | Name | Representative Examples |
|---|---|---|---|
| `01` | `education_tutorials` | Education & Tutorials | Courses, lectures, how-to guides |
| `02` | `science_technology` | Science & Technology | AI & ML, programming, hardware |
| `03` | `business_finance` | Business & Finance | Startups, investing, economics |
| `04` | `news_politics` | News & Politics | World news, policy, commentary |
| `05` | `gaming` | Gaming | Gameplay, esports, game reviews |
| `06` | `comedy_memes` | Comedy & Memes | Skits, memes, stand-up |
| `07` | `entertainment_pop_culture` | Entertainment & Pop Culture | Reactions, celebrity news, viral trends |
| `08` | `music` | Music | Music videos, performances, audio mixes |
| `09` | `sports` | Sports | Highlights, analysis, matches |
| `10` | `lifestyle_vlogs` | Lifestyle & Vlogs | Daily vlogs, routines, room tours |
| `11` | `beauty_fashion` | Beauty & Fashion | Makeup, skincare, lookbooks |
| `12` | `food_cooking` | Food & Cooking | Recipes, food reviews, baking |
| `13` | `travel_outdoors` | Travel & Outdoors | Travel guides, camping, exploration |
| `14` | `health_fitness` | Health & Fitness | Workouts, nutrition, wellness |
| `15` | `kids_family` | Kids & Family | Cartoons, family, kids songs |

---

## 5. Classification & Decision Engine

### 5.1 Multi-Label Scoring

`classifyVideoMetadata()` in [src/classifier/taxonomyModel.ts](src/classifier/taxonomyModel.ts) normalizes title, description snippet, channel name, tags, and native category signals, weighting title matches higher than secondary metadata. Each of the 15 categories receives an independent calibrated score in `[0, 0.98]`, allowing multi-label assignments (e.g., *"Building an AI Startup Using Python"* maps to `science_technology` as primary and `business_finance` as secondary).

### 5.2 Independent Content Signals

Content quality and format signals are evaluated separately from topic categories:

- **Clickbait (`src/classifier/clickbait.ts`)**: Combines structural signals (ALL-CAPS ratios, repeated punctuation `!!`/`?!`, parenthetical hype tags) with phrase-level curiosity-gap and unsubstantiated-claim patterns. Informative counter-signals (`tutorial`, `explained`, `benchmark`, `walkthrough`, `how to`, etc.) reduce false positives so legitimate educational titles containing words like *"secret"* or *"amazing"* are not flagged.
- **YouTube Shorts**: Detected via `/shorts/` URLs, Shorts shelves/feeds, and `#shorts` markers.
- **Live Content**: Detected via YouTube `LIVE` overlay badges and livestream indicators.
- **Low-Information Content**: Detected via compilation/loop/low-substance patterns when strong evidence is present.

### 5.3 Confidence Thresholds and Modes

`evaluateFilterDecision()` in [src/classifier/decisionEngine.ts](src/classifier/decisionEngine.ts) resolves decisions in strict priority order:

1. **Master Switch**: If `enabled === false` or `filteringMode === 'off'`, return `show`.
2. **Exceptions**: `allowedVideos` -> `blockedVideos` -> `allowedChannels` -> `blockedChannels` (always override ML predictions).
3. **Independent Signals**: `shorts`, `live`, `clickbait` (`>= 0.65`), `lowInfo` (`>= 0.65`).
4. **Category Thresholds**:
   - `balanced` mode: Filters when a blocked category scores `>= 0.65` (`probable`). Uncertain videos remain visible.
   - `strict` mode: Filters when `>= 0.65`, and blurs uncertain matches (`0.40–0.64`) for user review.

### 5.4 Decision Engine Priority Flow (PlantUML)

```plantuml
@startuml
!theme plain
skinparam shadowing false

title FocusTube — Decision Engine Priority Flow

start

if (enabled && filteringMode != "off"?) then (no)
  :Return SHOW ("Filtering paused");
  stop
else (yes)
endif

if (allowedVideos[videoId]?) then (yes)
  :Return SHOW (video exception);
  stop
elseif (blockedVideos[videoId]?) then (yes)
  :Return HIDE or BLUR (video exception);
  stop
elseif (allowedChannels[channelKey]?) then (yes)
  :Return SHOW (channel exception);
  stop
elseif (blockedChannels[channelKey]?) then (yes)
  :Return HIDE or BLUR (channel exception);
  stop
endif

if (shorts enabled && signals.shorts >= 0.80?) then (yes)
  :Return HIDE or BLUR ("YouTube Shorts filter");
  stop
elseif (live enabled && signals.live >= 0.80?) then (yes)
  :Return HIDE or BLUR ("Live stream filter");
  stop
elseif (clickbait enabled && signals.clickbait >= 0.65?) then (yes)
  :Return HIDE or BLUR ("Clickbait detected");
  stop
elseif (lowInfo enabled && signals.lowInfo >= 0.65?) then (yes)
  :Return HIDE or BLUR ("Low-information content");
  stop
endif

:Find highest score among blockedCategories;

if (bestBlockedScore >= probable (0.65)?) then (yes)
  :Return HIDE or BLUR (blocked category);
  stop
elseif (confidenceMode == "strict"\n&& bestBlockedScore >= uncertain (0.40)?) then (yes)
  :Return BLUR ("Blurred for review");
  stop
else (no)
  :Return SHOW ("Allowed");
  stop
endif

@enduml
```

### 5.5 Video Card State Machine (PlantUML)

```plantuml
@startuml
!theme plain
skinparam shadowing false

title FocusTube — Video Card Lifecycle State Machine

[*] --> Discovered : MutationObserver / yt-navigate-finish

Discovered --> Extracting : extractMetadata(container)
Extracting --> Ignored : Inside #movie_player or missing metadata
Extracting --> Classifying : Valid VideoMetadata

Classifying --> Evaluating : Cache hit or classifyVideoMetadata()

Evaluating --> Visible : decision == "show"
Evaluating --> Hidden : decision == "hide" (.ft-hidden)
Evaluating --> Blurred : decision == "blur" (.ft-blurred + .ft-overlay)

Blurred --> UserRevealed : Click "Reveal"
Blurred --> ExceptionApplied : Click "Always show" / "Never block channel"
ExceptionApplied --> Visible : clearContainerFilter()

Visible --> Evaluating : onSettingsChanged (signature mismatch)
Hidden --> Evaluating : onSettingsChanged (signature mismatch)
Blurred --> Evaluating : onSettingsChanged (signature mismatch)

@enduml
```

---

## 6. YouTube Surface Integration

### 6.1 Supported Surfaces

`detectSurface()` and `findVideoContainers()` in [src/content/domExtractor.ts](src/content/domExtractor.ts) target:

| Surface | Primary DOM Containers |
|---|---|
| Homepage | `ytd-rich-item-renderer`, `yt-lockup-view-model` |
| Search results | `ytd-video-renderer` |
| Subscriptions | `ytd-rich-item-renderer`, `ytd-video-renderer` |
| Channel pages | `ytd-rich-item-renderer`, `ytd-grid-video-renderer` |
| Watch sidebar & Up Next | `ytd-compact-video-renderer`, `yt-lockup-view-model` |
| Related videos | `ytd-compact-video-renderer`, `yt-lockup-view-model` |
| Shorts shelf | `ytd-reel-shelf-renderer`, `ytd-rich-shelf-renderer[is-shorts]`, `ytm-shorts-lockup-view-model` |
| Shorts feed | `ytd-reel-video-renderer` |
| Playlist pages | `ytd-playlist-video-renderer`, `ytd-playlist-panel-video-renderer` |

### 6.2 Filtering Modes and User Overrides

- **Hide Mode**: Applies `.ft-hidden` (`display: none !important`) so blocked cards collapse cleanly without leaving empty grid slots.
- **Blur Mode**: Applies `.ft-blurred` to thumbnails (and optionally titles), injecting a compact `.ft-overlay` bar with the decision reason, a **Reveal** button, and a **•••** action menu (*Always show this video*, *Never block channel*, *Always block channel*, *Report wrong category*, *Report not clickbait*).

---

## 7. Persistence, Privacy, and Security

- **Zero External Calls**: Classification runs 100% locally in the browser; no viewing history or metadata leaves the device.
- **Minimal Permissions**: `manifest.json` requests only `storage` and YouTube host permissions.
- **Storage Partitioning**:
  - `chrome.storage.local`: User preferences, exceptions, and session counters.
  - `IndexedDB` (`focustube_db`): Cached `ClassificationResult` objects keyed by `videoId` and `modelVersion`, `FeedbackRecord` entries, and `DiagnosticEvent` logs.
- **Data Reset**: Users can purge all IndexedDB caches, feedback logs, and diagnostics from **Settings -> Appearance -> Clear local data**.

### 7.1 Local Storage & IndexedDB Schema (PlantUML)

```plantuml
@startuml
!theme plain
skinparam shadowing false

title FocusTube — Local Storage & IndexedDB Schema

package "chrome.storage.local" {
  entity "focustube_settings" as SETTINGS {
    * enabled : boolean
    * filteringMode : "hide" | "blur" | "off"
    * confidenceMode : "balanced" | "strict"
    * blockedCategories : CategoryId[]
    * contentFilters : ContentFilterSettings
    * exceptions : ExceptionsState
    * theme : "light" | "dark" | "system"
    * reducedMotion : boolean
    * blurTitles : boolean
    * onboardingCompleted : boolean
    * thresholds : ConfidenceThresholds
    * modelVersion : string
  }

  entity "focustube_session_stats" as STATS {
    * videosScanned : number
    * videosFiltered : number
    * sessionStartedAt : number
    * lastUpdatedAt : number
  }
}

package "IndexedDB (focustube_db v1)" {
  entity "classification_cache" as CACHE {
    * videoId : string <<PK>>
    --
    primaryCategory : CategoryId | null
    secondaryCategories : CategoryId[]
    scores : Record<CategoryId, number>
    confidence : number
    signals : ContentSignals
    modelVersion : string
    classifiedAt : number
  }

  entity "feedback_records" as FEEDBACK {
    * id : string <<PK>>
    --
    videoId : string
    title : string
    channelName : string
    predictedPrimary : CategoryId | null
    correctedCategory : CategoryId
    action : FeedbackAction
    createdAt : number
  }

  entity "diagnostic_events" as DIAG {
    * id : string <<PK>>
    --
    type : string
    message : string
    surface : YouTubeSurface
    timestamp : number
  }
}

SETTINGS ..> CACHE : invalidates on modelVersion change

@enduml
```

---

## 8. Build, Verification, and Installation

### 8.1 Repository Structure

```text
FocusTube/
├── public/
│   ├── manifest.json           # Chrome Manifest V3 descriptor
│   └── icons/                  # 16px, 48px, 128px extension icons
├── src/
│   ├── background/index.ts     # MV3 service worker
│   ├── classifier/             # Multi-label, clickbait, decision & caching engine
│   │   └── __tests__/          # Vitest unit tests
│   ├── components/ui.tsx       # Shared minimalist UI primitives
│   ├── content/                # YouTube DOM extractor, styles, and observer
│   ├── pages/
│   │   ├── onboarding/         # 4-step setup wizard
│   │   ├── options/            # Full settings dashboard + classifier inspector
│   │   └── popup/              # 360x560 extension popup
│   ├── shared/                 # Types, 15-category taxonomy, storage, IndexedDB
│   └── styles/theme.css        # Light/dark CSS variables and Tailwind v4
├── onboarding.html
├── options.html
├── popup.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── vitest.config.ts
```

### 8.2 Development Commands

```bash
# Install dependencies
npm install

# TypeScript strict check
npm run typecheck

# Run unit tests (Vitest)
npm run test

# Build production Manifest V3 bundle into dist/
npm run build
```

### 8.3 Loading the Unpacked Extension

1. Run `npm run build` to generate `dist/`.
2. Open `chrome://extensions` in Google Chrome.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the `dist/` directory.
