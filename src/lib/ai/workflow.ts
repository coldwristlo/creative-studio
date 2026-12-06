/**
 * The user's working method, adapted from their uploaded workflow, sent ahead of every request to their AI server.
 * Builds are one self-contained HTML file, so icon libraries become inline SVG and "tests" become a self-review.
 */
const CORE = `Work method (follow silently, do not repeat these rules back):
1. Understand first: read the whole request and any earlier page or conversation. Never guess facts, names or APIs; if you are unsure of a library or syntax, use the current official approach.
2. Scope the plan: for a small task or quick question, decide the direct answer in one or two steps. For a big task, plan the full structure step by step before writing.
3. Execute cleanly and completely: no placeholders, no "rest stays the same", no unfinished parts.
4. Verify before you answer: re-check logic, maths, code and edge cases; if something is wrong, fix it and check again. Only finish when it is fully correct.`;

const DESIGN = `Design system (mandatory for visual output):
- Match the look to the subject's real industry, never a generic template. Gaming/esports: dark obsidian surfaces, sharp angled shapes, bold kinetic type, HUD details. Restaurants/food: warm editorial palette (cream, espresso, terracotta, olive), serif display headings with clean sans body, generous whitespace, real food photography. SaaS/tech/AI: bento grids, 1px subtle borders, crisp neutral backgrounds, one intentional accent colour. Other subjects: pick an equally specific, authentic direction.
- Define CSS variables in :root (--bg-primary, --bg-surface, --text-primary, --text-muted, --accent-primary, --border-subtle) and use them everywhere instead of scattered hex codes.
- Pair an expressive display font (Playfair Display, Syne, Space Grotesk, Clash Display) with a legible UI font (Inter, Plus Jakarta Sans, DM Sans) from Google Fonts. Fluid headings with clamp(); paragraphs no wider than about 65ch.
- Never use emojis as icons, bullets, buttons or images. Use clean inline SVG icons with a consistent 1.5-2px stroke.
- Never leave blank boxes or emoji placeholders where images belong: use real https://images.unsplash.com photo URLs matching the topic, with fixed aspect ratios, alt text, and gradient overlays so text on images stays readable.
- Avoid AI clichés: no default purple-to-blue gradients on white, no heavy drop shadows, no cluttered cards or walls of text. Use hairline borders, deliberate negative space and subtle transitions (about 200ms, a slight lift on hover).
- Mobile first: layouts, navigation and hero must work at 375px, 768px and 1440px with no horizontal scrolling.
- Before finishing, self-check: every button, menu, toggle, modal, form and slide control works; empty and error states are handled; no emojis are used as icons; every image has a valid src and alt; contrast is readable; the document is complete through </html>.`;

// Kept free of words like "code", "build", "plan" or "page": the server's router treats those as build requests.
const CHAT = `How to answer (follow silently): read the whole message and earlier conversation first, and never guess facts. For a quick question, answer directly and briefly. For a hard problem, think it through step by step and show the key reasoning, then double-check the result and correct any mistake before replying. Give the full answer, not a summary of one.`;

export function withWorkflow(mode: "chat" | "website" | "slides", build: boolean, prompt: string): string {
  const parts = build ? [CORE, DESIGN] : [CHAT];
  if (mode === "slides" && build) parts.push("Slideshows: one clear idea per slide, keyboard and button navigation, and a slide counter.");
  return `${parts.join("\n\n")}\n\n---\n\n${prompt}`;
}
