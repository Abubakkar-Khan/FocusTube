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
  - [2.1 Component Topology (Mermaid)](#21-component-topology-mermaid)
  - [2.2 Runtime Boundaries](#22-runtime-boundaries)
- [3. Data Flow Architecture](#3-data-flow-architecture)
  - [3.1 Classification and Enforcement DFD (Mermaid)](#31-classification-and-enforcement-dfd-mermaid)
  - [3.2 SPA Navigation & Live Update Sequence (Mermaid)](#32-spa-navigation--live-update-sequence-mermaid)
- [4. Domain & Class Model](#4-domain--class-model)
  - [4.1 Core Data Structures (Mermaid)](#41-core-data-structures-mermaid)
  - [4.2 Category Taxonomy (15 Fixed Labels)](#42-category-taxonomy-15-fixed-labels)
- [5. Classification & Decision Engine](#5-classification--decision-engine)
  - [5.1 Multi-Label Scoring](#51-multi-label-scoring)
  - [5.2 Independent Content Signals](#52-independent-content-signals)
  - [5.3 Confidence Thresholds and Modes](#53-confidence-thresholds-and-modes)
  - [5.4 Decision Engine Priority Flow (Mermaid)](#54-decision-engine-priority-flow-mermaid)
  - [5.5 Video Card State Machine (Mermaid)](#55-video-card-state-machine-mermaid)
- [6. YouTube Surface Integration](#6-youtube-surface-integration)
  - [6.1 Supported Surfaces](#61-supported-surfaces)
  - [6.2 Filtering Modes and User Overrides](#62-filtering-modes-and-user-overrides)
- [7. Persistence, Privacy, and Security](#7-persistence-privacy-and-security)
  - [7.1 Local Storage & IndexedDB Schema (Mermaid)](#71-local-storage--indexeddb-schema-mermaid)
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

### 2.1 Component Topology (Mermaid)

```mermaid
flowchart TB
  subgraph EXT["Browser Extension Context (Manifest V3)"]
    BG["Background Service Worker (src/background/index.ts)"]
    POPUP["Popup UI 360x560 (src/pages/popup)"]
    OPTIONS["Options Dashboard (src/pages/options)"]
    ONBOARD["Onboarding Flow (src/pages/onboarding)"]
    CHROME_STORE[("chrome.storage.local - Settings & Stats")]
    IDB[("IndexedDB focustube_db - Cache, Feedback, Diagnostics")]
  end

  subgraph YT["YouTube Tab (youtube.com)"]
    YTDOM["YouTube SPA DOM"]
    CS["Content Script IIFE (src/content/index.ts)"]
    EXTRACTOR["DOM Extractor (src/content/domExtractor.ts)"]
    ENGINE["Classifier Engine (src/classifier/engine.ts)"]
    DECISION["Decision Engine (src/classifier/decisionEngine.ts)"]
  end

  YTDOM -->|"MutationObserver"| CS
  CS -->|".ft-hidden / .ft-blurred"| YTDOM
  CS -->|"Extract VideoMetadata"| EXTRACTOR
  CS -->|"classifyVideo(meta)"| ENGINE
  ENGINE -->|"Read/Write ClassificationResult"| IDB
  CS -->|"evaluateFilterDecision()"| DECISION
  CS -->|"getSettings / onSettingsChanged / stats"| CHROME_STORE

  POPUP -->|"Read/Update settings & stats"| CHROME_STORE
  OPTIONS -->|"Read/Update settings"| CHROME_STORE
  OPTIONS -->|"Read/Clear feedback & cache"| IDB
  ONBOARD -->|"Save initial preferences"| CHROME_STORE

  BG -->|"Sync badge state"| CHROME_STORE
  BG -->|"Open on first install"| ONBOARD
```

### 2.2 Runtime Boundaries

- **Content Script (`src/content/index.ts`)**: Runs on `https://www.youtube.com/*` and `https://youtube.com/*` at `document_idle`. It observes DOM mutations, extracts metadata, invokes the local classification engine, and mutates only card-level classes (`ft-hidden`, `ft-blurred`) while never interfering with `#movie_player` or `ytd-player`.
- **Background Service Worker (`src/background/index.ts`)**: Event-driven MV3 worker responsible for first-install onboarding launch, extension action badge synchronization, and runtime page navigation messages.
- **Extension UI Pages (`popup.html`, `options.html`, `onboarding.html`)**: React 19 + Tailwind CSS applications sharing a single storage abstraction (`src/shared/storage.ts`).

---

## 3. Data Flow Architecture

### 3.1 Classification and Enforcement DFD (Mermaid)

```mermaid
flowchart LR
  U(["User"])
  DOM["YouTube DOM (Video Cards)"]
  P1["1.0 Metadata Extractor (domExtractor.ts)"]
  P2["2.0 Prediction Cache (Memory + IndexedDB)"]
  P3["3.0 Multi-Label & Signal Classifier (taxonomyModel.ts)"]
  P4["4.0 Decision Engine (decisionEngine.ts)"]
  P5["5.0 DOM Enforcer (Hide / Blur / Thumbnail Overlay)"]
  D1[("D1: Settings & Exceptions (chrome.storage.local)")]
  D2[("D2: Classification Cache & Feedback (IndexedDB)")]

  DOM -->|"Visible card HTML"| P1
  P1 -->|"VideoMetadata"| P2
  P2 -->|"Lookup by videoId and modelVersion"| D2
  D2 -->|"Cached result"| P2
  P2 -->|"Cache miss"| P3
  P3 -->|"ClassificationResult"| P2
  P2 -->|"ClassificationResult"| P4
  D1 -->|"FocusTubeSettings"| P4
  P4 -->|"FilterDecision"| P5
  P5 -->|"Apply .ft-hidden or .ft-blurred"| DOM
  U -->|"Click Reveal / Override / Feedback"| P5
  P5 -->|"Save video/channel exception"| D1
  P5 -->|"Save FeedbackRecord"| D2
```

### 3.2 SPA Navigation & Live Update Sequence (Mermaid)

```mermaid
sequenceDiagram
  participant UI as User / Popup
  participant STORE as chrome.storage.local
  participant CS as Content Script
  participant ENG as Classifier Engine
  participant DOM as YouTube DOM

  Note over DOM,CS: Initial Load / Infinite Scroll
  DOM->>CS: MutationObserver (addedNodes) / yt-navigate-finish
  CS->>CS: scheduleScan(80ms debounce)
  CS->>ENG: classifyVideo(VideoMetadata)
  ENG->>ENG: Check memoryCache -> IndexedDB -> classifyVideoMetadata()
  ENG-->>CS: ClassificationResult
  CS->>DOM: Apply .ft-hidden / .ft-blurred / show

  Note over UI,DOM: Live Settings Update (under 300ms)
  UI->>STORE: updateSettings(next)
  STORE->>CS: onSettingsChanged(next)
  CS->>CS: scheduleScan(20ms)
  CS->>DOM: Re-evaluate cards with updated signature
```

---

## 4. Domain & Class Model

### 4.1 Core Data Structures (Mermaid)

```mermaid
classDiagram
  class VideoMetadata {
    +string videoId
    +string title
    +string description
    +string channelName
    +string channelHandle
    +string durationText
    +boolean isShort
    +boolean isLive
    +YouTubeSurface surface
  }

  class ClassificationResult {
    +string videoId
    +CategoryId primaryCategory
    +List~CategoryId~ secondaryCategories
    +Record scores
    +number confidence
    +ContentSignals signals
    +List~string~ clickbaitReasons
    +string modelVersion
    +number classifiedAt
  }

  class ContentSignals {
    +number clickbait
    +number shorts
    +number live
    +number lowInfo
  }

  class FocusTubeSettings {
    +boolean enabled
    +FilteringMode filteringMode
    +ConfidenceMode confidenceMode
    +List~CategoryId~ blockedCategories
    +ContentFilterSettings contentFilters
    +ExceptionsState exceptions
    +ThemePreference theme
    +boolean reducedMotion
    +boolean blurTitles
    +boolean onboardingCompleted
    +ConfidenceThresholds thresholds
  }

  class FilterDecision {
    +FilterDecisionAction action
    +string reason
    +CategoryId matchedCategory
    +string matchedSignal
    +number confidence
    +boolean overriddenByException
  }

  ClassificationResult *-- ContentSignals
  VideoMetadata ..> ClassificationResult : classified into
  ClassificationResult ..> FilterDecision : evaluated with
  FocusTubeSettings ..> FilterDecision : governs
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

### 5.4 Decision Engine Priority Flow (Mermaid)

```mermaid
flowchart TD
  START(["evaluateFilterDecision()"])
  ENABLED{"enabled && filteringMode != off?"}
  VID_EXC{"Video exception exists?"}
  CH_EXC{"Channel exception exists?"}
  SIG_SHORTS{"shorts enabled & score >= 0.80?"}
  SIG_LIVE{"live enabled & score >= 0.80?"}
  SIG_CB{"clickbait enabled & score >= 0.65?"}
  SIG_LOW{"lowInfo enabled & score >= 0.65?"}
  CAT_MAX["Find max score in blockedCategories"]
  CAT_PROB{"score >= 0.65 (probable)?"}
  CAT_STRICT{"strict mode & score >= 0.40?"}

  OUT_PAUSED(["SHOW - Filtering paused"])
  OUT_VID(["Apply Video Exception"])
  OUT_CH(["Apply Channel Exception"])
  OUT_SIG(["HIDE or BLUR - Signal Match"])
  OUT_CAT(["HIDE or BLUR - Blocked Category"])
  OUT_REV(["BLUR - Review Uncertain Match"])
  OUT_SHOW(["SHOW - Allowed"])

  START --> ENABLED
  ENABLED -->|No| OUT_PAUSED
  ENABLED -->|Yes| VID_EXC
  VID_EXC -->|Yes| OUT_VID
  VID_EXC -->|No| CH_EXC
  CH_EXC -->|Yes| OUT_CH
  CH_EXC -->|No| SIG_SHORTS
  SIG_SHORTS -->|Yes| OUT_SIG
  SIG_SHORTS -->|No| SIG_LIVE
  SIG_LIVE -->|Yes| OUT_SIG
  SIG_LIVE -->|No| SIG_CB
  SIG_CB -->|Yes| OUT_SIG
  SIG_CB -->|No| SIG_LOW
  SIG_LOW -->|Yes| OUT_SIG
  SIG_LOW -->|No| CAT_MAX
  CAT_MAX --> CAT_PROB
  CAT_PROB -->|Yes| OUT_CAT
  CAT_PROB -->|No| CAT_STRICT
  CAT_STRICT -->|Yes| OUT_REV
  CAT_STRICT -->|No| OUT_SHOW
```

### 5.5 Video Card State Machine (Mermaid)

```mermaid
stateDiagram-v2
  [*] --> Discovered : MutationObserver / yt-navigate-finish
  Discovered --> Extracting : extractMetadata(container)
  Extracting --> Ignored : Inside movie_player or missing metadata
  Extracting --> Classifying : Valid VideoMetadata
  Classifying --> Evaluating : Cache hit or classifyVideoMetadata()

  Evaluating --> Visible : decision == show
  Evaluating --> Hidden : decision == hide (.ft-hidden)
  Evaluating --> Blurred : decision == blur (.ft-blurred + thumbnail overlay)

  Blurred --> UserRevealed : Click Reveal
  Blurred --> ExceptionApplied : Click Always show / Never block channel
  ExceptionApplied --> Visible : clearContainerFilter()

  Visible --> Evaluating : onSettingsChanged
  Hidden --> Evaluating : onSettingsChanged
  Blurred --> Evaluating : onSettingsChanged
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
- **Blur Mode**: Applies `.ft-blurred` to thumbnails (and optionally titles), covering the thumbnail area (`.ft-thumb-host`) with a frosted `BLOCKED` overlay, the matched category/signal label, a **Reveal** button, and a **•••** action menu (*Always show this video*, *Never block channel*, *Always block channel*, *Report wrong category*, *Report not clickbait*).

---

## 7. Persistence, Privacy, and Security

- **Zero External Calls**: Classification runs 100% locally in the browser; no viewing history or metadata leaves the device.
- **Minimal Permissions**: `manifest.json` requests only `storage` and YouTube host permissions.
- **Storage Partitioning**:
  - `chrome.storage.local`: User preferences, exceptions, and session counters.
  - `IndexedDB` (`focustube_db`): Cached `ClassificationResult` objects keyed by `videoId` and `modelVersion`, `FeedbackRecord` entries, and `DiagnosticEvent` logs.
- **Data Reset**: Users can purge all IndexedDB caches, feedback logs, and diagnostics from **Settings -> Appearance -> Clear local data**.

### 7.1 Local Storage & IndexedDB Schema (Mermaid)

```mermaid
erDiagram
  FOCUSTUBE_SETTINGS {
    boolean enabled
    string filteringMode
    string confidenceMode
    string_array blockedCategories
    string theme
    boolean reducedMotion
    boolean blurTitles
    boolean onboardingCompleted
    string modelVersion
  }

  FOCUSTUBE_SESSION_STATS {
    number videosScanned
    number videosFiltered
    number sessionStartedAt
    number lastUpdatedAt
  }

  CLASSIFICATION_CACHE {
    string videoId PK
    string primaryCategory
    string_array secondaryCategories
    number confidence
    string modelVersion
    number classifiedAt
  }

  FEEDBACK_RECORDS {
    string id PK
    string videoId
    string title
    string channelName
    string predictedPrimary
    string correctedCategory
    string action
    number createdAt
  }

  DIAGNOSTIC_EVENTS {
    string id PK
    string type
    string message
    string surface
    number timestamp
  }

  FOCUSTUBE_SETTINGS ||--o{ CLASSIFICATION_CACHE : "invalidates on modelVersion"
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
