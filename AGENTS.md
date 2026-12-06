# Workspace Operational Directives (AGENTS.md) — ebook

> **Project Root**: `C:\work\osera\oseraprogects\ebook`  
> **Precedence & Integration**: Complements `.agents/rules/universal-rules.md` and inherits Global Directives from `~/.config/opencode/AGENTS.md`. Mandatory for all agents and subagents operating in this workspace.

---

## 1. Strict Token Optimization & Quota Saving

### 1.1 Sliced File Reading (Mandatory Limit & Offset)
- **Hard Limit**: Never dump entire files > 100 lines into context.
- Always use targeted slices via `offset` and `limit` parameters (recommended: 50–100 lines).
- Locate target line ranges using `grep` or symbol lookup before reading file slices.

### 1.2 Graph & Symbol First
- Consult AST relationships, symbol definitions, or targeted `grep` patterns before reading file content.
- Locate declarations, imports, and usages first; read only relevant blocks.
- Never blindly inspect directory trees or read multiple files without targeted search filters.

### 1.3 Caveman / Ultra-Concise Communication
- **Zero Fluff**: Eliminate conversational filler ("Certainly!", "I'm happy to help", "Here is the summary").
- **No Tool Narration**: Never narrate tool calls already tracked by harness / UI.
- **Diffs Only**: Never reprint full files or unchanged code blocks; show only unified diffs or compact line references.
- **Telegraphic Prose**: Deliver answers in compact bullet points, key-value pairs, and concise technical terms (target 60–70% token savings).

### 1.4 Lightweight Subagent Routing
- Delegate broad codebase mapping, large repository audits, and high-volume search tasks to subagents.
- Subagents must return condensed executive findings (max 15–20 lines) to keep the primary session context compact.

### 1.5 Command Loop & Wasteful Retry Prevention
- **Strict Retry Cap**: Maximum 2 attempts for any failing command or tool operation.
- **Root Cause First**: Inspect structured error logs before retrying; never repeat the exact same failing command.
- If dependencies, configuration, or environment issues block execution, stop immediately and report the diagnosis.

---

## 2. Integration with Universal Rules (`.agents/rules/universal-rules.md`)

- **Language Matching**: Match user query language in responses (translate internally; code, comments, variables, and git commits remain in English).
- **Clean Code Standards**: Adhere to `@[skills/clean-code]` — concise, direct, zero over-engineering, self-documenting.
- **Verification First**: Verify changes via targeted automated tests, linters, or typechecks before concluding any task.

---

## 3. Remote Infrastructure & Task Completion Reporting

- **Remote Host**: `agency-server` (`100.93.144.116`) via Tailscale SSH (`Osama`).
- **Mandatory Arabic Completion Webhook**:
  Upon completing any task or milestone, send an Arabic summary to n8n:
  - **Endpoint**: `POST http://100.93.144.116:5678/webhook/company-report`
  - **Payload**: `{"message": "<ملخص موجز بالإنجاز بالعربية>"}`
