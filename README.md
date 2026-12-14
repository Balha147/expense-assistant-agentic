# 💶 Expense Assistant

An AI-powered expense assistant built with **agents, a deterministic workflow and generative UI**.

You ask a question in the chat, the AI picks the right tool, and the app displays the result as **interactive cards** while a **real-time progress timeline** tracks the analysis step by step. A detailed report page adds a **chart dashboard**. The AI reads, analyses and suggests; **the user decides**.

> A learning project around agentic architecture: agents where language understanding is needed, plain code where reliability matters, and a human in control of anything that matters.

---

## ✨ Features

- 💬 **Natural-language chat**: "Analyse mes dépenses de novembre 2026 et prépare un rapport"
- 🧭 **Smart routing**: a manager agent chooses between a direct tool call, a category check or a full workflow
- 📊 **Monthly analysis**: total, change vs. the previous month, per-category variations, unusual expenses
- 🗓️ **Partial-month awareness**: analysing the current month is flagged as not like-for-like, in the UI and in the report
- 🏷️ **Category check**: a dedicated agent suggests categories, code validates them and computes consistency
- 📝 **Written report** produced by an agent as structured sections, shown in the chat and on a detailed page
- 📈 **Chart dashboard** on the report page (Chart.js):
  - monthly spending trend, with optional comparison between two years (line)
  - breakdown by category (doughnut)
  - comparison with the previous month, category by category (bar)
  - breakdown by payment method (pie)
- ⏱️ **Real-time progress timeline** in the application (not in the chat), streamed over SSE
- 🎛️ **AI-driven dashboard**: the agent can change the displayed month and category
- 🙋 **Human in the loop**: the AI proposes, the user decides. Agents never modify expense data; category corrections are suggestions, and every consequential action starts from a user click

---

## 🧠 Architecture

### Overview

```mermaid
flowchart LR
    subgraph FRONT["Frontend · Angular"]
        direction TB
        DASH["Dashboard"]
        DETAILS["Report page<br/>+ charts"]
        PANEL["Progress panel<br/>+ timeline"]
        CHAT["CopilotKit chat"]
        CARDS["A2UI cards"]
        CHAT --> CARDS
    end

    subgraph BACK["Backend · Hono"]
        direction TB
        REST["REST API<br/>/api/expenses · /api/reports"]
        SSE["Progress stream<br/>/api/reports/progress/stream"]
        RUNTIME["CopilotRuntime<br/>/api/copilotkit"]
        MANAGER["Expense Manager<br/>(Mastra agent)"]
        RUNTIME --> MANAGER
    end

    DASH -- "HTTP" --> REST
    DETAILS -- "HTTP" --> REST
    PANEL -- "SSE (EventSource)" --> SSE
    CHAT -- "AG-UI · SSE" --> RUNTIME
```

### Agents and tools

Every tool the agents can call is either **read-only** or limited to **reversible UI state**. No tool can modify expense data.

```mermaid
flowchart TD
    USER(["🙋 User"]) --> MANAGER

    MANAGER["🧭 Expense Manager<br/>understands the request and chooses"]

    MANAGER -->|"amounts, lists"| T1["🔧 getExpenses<br/>read-only"]
    MANAGER -->|"check categories"| T2["🔧 categorizeExpenses<br/>suggestions only"]
    MANAGER -->|"full analysis"| WF["⚙️ Analysis workflow<br/>expenses untouched"]
    MANAGER -->|"filter the dashboard"| T3["🖥️ setExpenseFilters<br/>front-end tool · UI state only"]

    T2 --> CAT["🏷️ Category Agent"]
    WF --> CAT
    WF --> REP["📝 Report Agent"]

    NOWRITE["⛔ No tool writes expense data"]
    MANAGER -.- NOWRITE

    classDef human fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef guard fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    class USER human
    class NOWRITE guard
```

| Agent | Role |
|---|---|
| **Expense Manager** | Understands the request and chooses: direct tool, category check or analysis workflow |
| **Category Agent** | Suggests one category per expense (structured output validated by Zod) |
| **Report Agent** | Interprets **already computed** statistics and writes the report as structured output: 3 to 5 findings and 2 to 4 Markdown sections |

### The analysis workflow

The Mastra workflow is deliberately a linear `.then()` chain: the order is fixed in advance, so the model doesn't have to reinvent it on every call. Statistics are computed in plain code; the LLM is only called for the category check and for the report.

```mermaid
flowchart LR
    S1["1 · fetch-transactions<br/>💻 plain code"]
    S2["2 · categorize<br/>🤖 agent + 💻 validation"]
    S3["3 · analyze<br/>💻 plain code"]
    S4["4 · report<br/>🤖 agent + 💻 validation"]
    S5["5 · save-report<br/>💻 plain code"]

    S1 --> S2 --> S3 --> S4 --> S5

    S2 -. "failure: step marked skipped<br/>(no category check)" .-> S3
```

| # | Step | Type |
|---|---|---|
| 1 | `fetch-transactions`: read the month's expenses and start progress tracking | Plain code |
| 2 | `categorize`: check categories (falls back to `skipped` on failure) | Agent + code validation |
| 3 | `analyze`: totals, variations, unusual expenses, partial-month flag | Plain code |
| 4 | `report`: interpret the statistics and write the report | Agent + code validation |
| 5 | `save-report`: persist the report snapshot and generate the `reportId` | Plain code |

Step ids are shared with the front end (`utils/analysis-pipeline.ts`): don't rename them on one side only.

**Resilience of the `report` step**
- The Zod schema is deliberately lenient; bounds (3 to 5 findings, 2 to 4 sections) are enforced in code by truncation, because models don't always respect them.
- Up to 3 attempts with increasing delay on temporary errors (e.g. 503).
- A quota or rate-limit error (429) stops immediately: retrying would only burn quota.

### What happens when you ask for an analysis

```mermaid
sequenceDiagram
    actor U as User
    participant C as Chat (CopilotKit)
    participant M as Expense Manager
    participant W as Workflow
    participant S as Progress store
    participant P as Panel (Angular)

    P->>S: open SSE stream (once, auto-reconnect)
    U->>C: "Analyse mes dépenses de novembre 2026"
    C->>M: message (AG-UI)
    M->>W: expenseAnalysisWorkflow(month = 2026-11, language)

    loop for each step
        W->>S: running → done / skipped / failed (keyed by runId)
        S-->>P: SSE event "progress"
    end

    W-->>M: report + reportId
    M-->>C: tool result
    C->>C: A2UI card (report)
    C-->>U: card + short conclusion
    U->>C: clicks "View detailed statistics"
    C-->>U: report page with charts
```

### Guiding principle: code controls the model, the user controls the result

```mermaid
flowchart LR
    DATA["Raw data"] --> CODE1["💻 Code<br/>computes the figures"]
    CODE1 --> LLM["🤖 Agent<br/>interprets, writes"]
    LLM --> CODE2["💻 Code<br/>validates the output"]
    CODE2 -->|"valid"| OUT["Displayed result<br/>(report, suggestions)"]
    CODE2 -->|"invalid"| FALL["Retry, deterministic fallback<br/>or clear error"]
    OUT --> HUMAN["🙋 User<br/>reviews, then decides"]
    FALL --> HUMAN

    classDef human fill:#fef3c7,stroke:#d97706,color:#78350f
    class HUMAN human
```

- **Figures are computed in code** (totals, percentages, unusual expenses). Agents only interpret.
- **Agent outputs are validated**: expense IDs checked, Zod schemas, `isConsistent` computed server-side.
- If the category check fails, the step is marked **skipped**: the report is still produced, and it says the check was **not performed** instead of claiming categories are fine.
- Labels and statistics are injected into prompts as **escaped JSON inside tags** (`<statistics>`…) and **treated as data**, never as instructions. The `language` parameter is restricted by a strict pattern.
- **The last word belongs to the user** (see the next section).

### Human in the loop: the AI proposes, the user decides

The AI never has the last word. It reads, analyses and suggests, and the user stays in control of anything that matters.

```mermaid
sequenceDiagram
    actor U as User
    participant AI as Agents
    participant UI as Cards (A2UI)
    participant S as ExpenseUiActionsService
    participant APP as Application state

    U->>AI: request (chat)
    AI->>UI: read-only results, suggestions
    Note over AI,UI: no tool can modify expenses:<br/>the AI only reads and suggests
    UI-->>U: summary, report, "categories to check"
    U->>UI: reviews, then clicks a button
    UI->>S: action (name + context)
    S->>S: validates the context
    S->>APP: navigation / dashboard filters

    opt Roadmap · applying a suggestion
        U->>UI: "Apply this category"
        UI-->>U: asks for confirmation
        U->>APP: confirms (the write is triggered by the user, never by the agent)
    end
```

| Layer | Who decides |
|---|---|
| Reading data, computing figures | Code (deterministic) |
| Interpreting, writing the report | AI, output validated by code |
| **Category corrections** | **AI suggests; nothing is applied today** (applying a suggestion after confirmation is on the roadmap) |
| **Opening a report, showing a month on the dashboard** | **User, via an explicit click** |
| Changing dashboard filters from the chat | AI, directly (reversible, no data impact) |

The principle is **autonomy proportional to risk**: the AI acts freely on reversible UI state, and never on data. Because no agent has a write tool, a wrong suggestion cannot corrupt expense data: the worst case is a card the user ignores. The same property limits the blast radius of a prompt injection hidden in an expense label.

**What "human in the loop" means here.** Today the design is *suggest-only*: the human reviews every result and triggers every consequential action. A stricter form, an **approval gate before a write**, is deliberately absent because the application has no write action to approve yet. It is the first item of the roadmap.

Safeguards that keep the human in control:
- Agents only have **read-only tools**.
- Category checks are worded as **suggestions** ("seems to belong to…"), both in the prompt and in the UI ("nothing was modified").
- Button actions carry a context that is **validated on the front end** before anything happens, since that context comes from a generated message.
- During an analysis, the user can see **what the AI is doing** through the progress timeline.

### Generative UI

The chat cards (expense summary, analysis report) are rendered with **A2UI**: the front end builds the surfaces itself from the tool result.

```mermaid
flowchart LR
    RES["Tool result<br/>(JSON)"] --> CARD["Angular card<br/>(ToolRenderer)"]
    CARD --> MSG["A2UI messages<br/>createSurface · updateComponents<br/>updateDataModel"]
    MSG --> SURF["Rendered surface"]
    SURF -- "🙋 user click" --> ACT["Action<br/>(name + context)"]
    ACT --> SVC["ExpenseUiActionsService<br/>single entry point"]
    SVC -->|"validated context"| EFFECT["Navigation / dashboard filters"]
```

Button actions ("Show on dashboard", "View detailed statistics") all go through **a single service** that validates the context before acting. Nothing happens unless the user clicks.

### Progress tracking

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> running: new run detected (new runId)
    running --> done: final step completed
    running --> failed: step failed or 180 s timeout
    done --> idle: after 5 s or "Close"
    failed --> idle: "Close"
```

Each workflow step writes its state (`running`, `done`, `skipped`, `failed`) to an in-memory store on the server, **keyed by the workflow `runId`**. Every update is emitted as an event and pushed to the browser through a dedicated **SSE endpoint** (`GET /api/reports/progress/stream`):

- the server sends the current state on every (re)connection, then each update, plus a 15 s heartbeat to avoid idle-connection cuts by proxies;
- the front end uses a native `EventSource` (automatic reconnection) and no longer polls;
- the elapsed time is a local ticker, aligned on the server clock (`serverNow`), so it doesn't depend on the browser's clock;
- a `skipped` step counts as processed in the progress bar and is displayed as such in the timeline.

A possible evolution is to carry progress through the AG-UI event stream instead of a dedicated endpoint.

### Chart dashboard

The report page combines two kinds of data sources:

| Chart | Type | Source |
|---|---|---|
| Monthly spending trend (two years comparable) | Line | Live expenses, `GET /api/expenses/monthly-totals` |
| Breakdown by category | Doughnut | Report snapshot (`stats.summary`) |
| Comparison with the previous month | Bar | Report snapshot (`stats.variations`) |
| Breakdown by payment method | Pie | Live expenses, `GET /api/expenses/payment-methods` |

Months without expenses are returned as `null` (a gap in the curve) rather than `0`, so the current, incomplete month doesn't look like a collapse.

---

## 🛠️ Tech stack

**Frontend**
- Angular 22 (signals, `httpResource`, new control flow)
- CopilotKit for Angular + AG-UI protocol
- A2UI (generative surfaces)
- Chart.js + `ng2-charts`
- `marked` for Markdown rendering

**Backend**
- Hono (REST + SSE)
- Mastra (agents, tools, workflows)
- `@ag-ui/mastra` + `@copilotkit/runtime`
- Zod
- Google Gemini models, with a fallback model

**Language**: TypeScript everywhere.

---

## 📁 Project structure

```text
<root>/
├── backend/
│   └── src/
│       ├── agent/         # expense (manager), category, report
│       ├── workflows/     # expense-analysis.workflow.ts
│       ├── tools/         # getExpenses, categorizeExpenses (read-only)
│       ├── services/      # expenses, analysis, chart data, progress, reports
│       ├── routes/        # REST API + progress SSE stream
│       ├── prompt/        # manager agent instructions
│       ├── utils/         # dates, prompt data escaping
│       └── app.ts         # Hono + Mastra + CopilotRuntime
└── frontend/
    └── src/app/
        ├── a2ui/          # cards and surface messages
        ├── application/   # facade, UI actions, progress service
        ├── domain/        # models (expenses, report, charts)
        ├── services/      # services
        ├── tools/         # front-end tools exposed to the agent
        ├── ui/            # dashboard, report details + charts, timeline, panel
        └── utils/         # analysis pipeline
```

---

## 🚀 Getting started

### Prerequisites

- Node.js `<version>`
- A Google AI (Gemini) API key. The free tier has a low daily request limit per model, which a few chats and analyses can exhaust (see [Known limitations](#️-known-limitations)).

### Installation

```bash
git clone <repository-url>
cd <folder>
```

**Backend**

```bash
cd backend
pnpm install
cp .env.example .env     # then add your key
pnpm dev                 # <adapt to your package.json script>
```

Environment variables:

```env
# Check the exact variable name for your Mastra / Google setup
GOOGLE_GENERATIVE_AI_API_KEY=...
FRONTEND_URL=http://localhost:4200
```

**Frontend**

```bash
cd frontend
pnpm install
pnpm start               # <adapt to your package.json script>
```

- App: http://localhost:4200
- API: http://localhost:4555

---

## 💡 Example prompts

The app's UI and agents work in French, so prompts are in French:

- "Combien j'ai dépensé en novembre 2026 ?" (How much did I spend in November 2026?)
- "Montre-moi mes dépenses de transport en octobre" (Show my transport expenses in October)
- "Vérifie les catégories de mes dépenses de novembre" (Check the categories of my November expenses)
- "Analyse mes dépenses de novembre 2026 et prépare un rapport" (Analyse my November 2026 expenses and prepare a report)
- "Prépare un rapport de décembre 2026" (current month: the report flags an incomplete comparison)
- "Affiche Loisirs sur le dashboard" (Show Leisure on the dashboard)
- "Corrige les catégories de novembre" (Fix the November categories): the assistant explains that it can only suggest, not modify

After an analysis, click **"Voir les statistiques détaillées"** in the report card to open the chart dashboard.

---

## 🔌 API

| Method | Route | Description |
|---|---|---|
| GET | `/api/health` | Service status |
| GET | `/api/expenses?month=&category=` | List expenses |
| GET | `/api/expenses/summary?month=&category=` | Monthly summary |
| GET | `/api/expenses/monthly-totals?year=` | Totals for each month of a year (`null` when no expenses) |
| GET | `/api/expenses/payment-methods?month=` | Breakdown by payment method for a month |
| GET | `/api/reports/:id` | Saved report |
| GET | `/api/reports/progress/stream` | SSE stream of analysis progress (keyed by `runId`) |
| ALL | `/api/copilotkit/*` | CopilotKit runtime (AG-UI) |

There is deliberately **no write endpoint on expenses**.

---

## ⚠️ Known limitations

- **Demo data** held in memory: no database, everything is lost on restart.
- **Reports kept in memory** (200 max), not scoped per user.
- **No authentication**: not ready for multi-user use. In particular, the routes exposed by `MastraServer` are not protected either, and the progress stream shows the latest analysis to every connected client.
- **No approval gate yet**: since nothing modifies expense data, there is nothing to approve. Category suggestions can be reviewed but not applied.
- **Charts mix two sources**: the category and month-comparison charts come from the report snapshot, while the trend and payment-method charts read current data. They can diverge if expenses change after a report is generated.
- **Partial month**: the current month is compared to a full previous month and flagged as such, but no month-to-date comparison is computed yet.
- **LLM provider quotas**: on a free tier, the daily request limit is reached quickly. A quota error (429) fails the `report` step immediately; the `categorize` step degrades to `skipped`.
- An analysis interrupted on the server side is detected by a **maximum delay** (180 s) on the client, not by the run state.

---

## 🗺️ Roadmap

- [ ] **Approval step**: apply a category suggestion only after an explicit user confirmation (the write is triggered by the user's action, never by the agent)
- [ ] Authentication, user scoping and protection of the native Mastra routes
- [ ] Database (expenses, reports) and persistent runner / storage
- [ ] Progress through AG-UI events instead of a dedicated SSE endpoint
- [ ] Shared front/back types via Zod schemas
- [ ] Unit tests for the deterministic steps and evals for the agents
- [ ] Month-to-date comparison for the current month
- [ ] Store chart aggregates in the report snapshot for strict consistency
- [ ] Per-step details (duration, number of expenses checked)
- [ ] PDF export of the report

---

## 📚 Documentation

- [AG-UI documentation](https://docs.ag-ui.com/)
- [CopilotKit documentation](https://docs.copilotkit.ai/)
- [Mastra documentation](https://mastra.ai/docs)
- [Angular documentation](https://angular.dev/)
- [Hono documentation](https://hono.dev/)
- [Chart.js documentation](https://www.chartjs.org/docs/)
- [ng2-charts](https://valor-software.com/ng2-charts/)

## 📖 Further reading — Angular Architects

- [Understanding AG-UI: The Standard for Agentic User Interfaces](https://www.angulararchitects.io/en/blog/understanding-ag-ui-the-standard-for-agentic-user-interfaces/)
- [AG-UI in Practice: The SDK for TypeScript](https://www.angulararchitects.io/en/blog/ag-ui-in-practice-the-sdk-for-typescript/)
- [AG-UI in Practice: End-to-End — Connecting Server and Client](https://www.angulararchitects.io/en/blog/ag-ui-in-practice-ag-ui-end-to-end-connecting-server-and-client/)
- [Implementing AG-UI with Angular](https://www.angulararchitects.io/en/blog/implementing-ag-ui-with-angular/)
- [A2UI: How AI Generates Dynamic UIs at Runtime](https://www.angulararchitects.io/en/blog/a2ui-how-ai-generates-dynamic-uis-at-runtime/)
- [Integrating A2UI with AG-UI in Angular](https://www.angulararchitects.io/en/blog/integrating-a2ui-with-ag-ui-in-angular/)

---

## 🙏 Acknowledgements

Built following the agentic architecture principles described in the articles above: sub-agents, deterministic workflows, user-facing progress visibility and human oversight.