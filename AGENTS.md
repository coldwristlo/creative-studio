<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- AI for all tabs is proxied server-side from /api/chat to the user's own API server (/api/agent/stream, STUDIO_API_URL overrides the default); why: user chose their server over Lovable AI.
- Builder edits send the latest built HTML inside the prompt and strip old HTML from history; why: the user's server truncates history entries to 4000 chars, which broke updates.
- Greetings in builder tabs are answered locally without calling the server; why: the server built random sites from 'hi'.
- Route explicit Chat build requests through a one-time sessionStorage handoff to BuilderPage; why: deliverables should open in the correct builder without duplicate submissions.

- Select compact AI Brain playbooks in src/lib/ai/workflow.ts: conversational requests get chat only; visual builds get core/design and slides get their own module; why: the upstream auto-router misclassifies chat when visual instructions leak in. This text-only interface must not claim a real multi-agent or executable verification pipeline.
- Preview diagnostics run throughout each sandboxed frame session and are scoped to its version/reload token; why: late interaction failures and old-frame messages must not be mistaken for a clean or current build. Diagnostics do not prove gameplay correctness.
- Render reported activity using AI Elements reasoning outside assistant content, with structured labels from src/lib/progress.ts; why: server status is readable progress, not proof of successful tests or access to private model reasoning.
