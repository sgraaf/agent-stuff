---
name: frontend-design
description: "Design and build web frontends where every visual choice is motivated: grounded palettes, whitespace and type instead of container soup, state badges only for exceptional state, literal user-facing copy, no emoji decoration, and no purple aurora gradients. Use when designing or building a new web page, screen, component, dashboard, or landing page; when a generated UI looks generic or AI-made; or when reviewing frontend work for decorative noise, leaked implementation copy, fake telemetry, card nesting, eyebrow labels, or marketing voice."
---

# Frontend design

Build restrained, useful interfaces. Every visual choice must help someone understand what a tool does, where they are, what changed, or what to do next. If an element only demonstrates a styling technique or makes the page look busier, remove it.

## Establish the design direction

- Start with the user's task, the content's priority, the problem domain, and any existing brand or design system. Do not begin with a generic template aesthetic.
- Use a grounded palette: high-contrast neutrals and a deliberate accent suited to the product and domain. Prefer a flat, confident solid color over a decorative gradient. Do not use default indigo/violet buttons, diagonal purple gradients, or blurred aurora background blobs.
- Create hierarchy with typographic scale, weight, line length, whitespace, and occasional divider rules. Make the primary workspace dominant and secondary details compact instead of giving every region equal visual weight.
- Use motion only to communicate a state change, preserve orientation, or provide feedback. Respect reduced-motion preferences.
- Preserve semantic HTML, keyboard operation, visible focus, sufficient contrast, and readable responsive layouts. Restraint is not a reason to omit accessibility.

## Remove UI smells

### Decorative eyebrows and tactical furniture

Do not stamp tiny uppercase, letter-spaced, monospace labels above headings or cards. Avoid decorative section numbers, `//` prefixes, coordinates, and labels such as `01 — CONFIGURATION MODULE` or `SYSTEM STATUS: OPTIMAL`. Use monospace metadata only when it is genuine terminal output, a serial number, or similarly meaningful data. If the heading already explains the section, delete the eyebrow.

### Leaked implementation copy

Write from the user's perspective, not from the prompt, codebase, or architecture. Do not put build tools, frameworks, rendering technology, internal field names, server queues, prompt instructions, or development-team slogans into user-facing copy unless they directly help the user make a decision. Prefer `Save contact` over a label derived from `relation: known`, and `Saving…` over an explanation of the server's internal queue.

### Badges and fake telemetry

Reserve badges for exceptional, dynamic, or non-default states such as `Disconnected`, `Error`, or `Syncing — 3 items left`. Do not badge normal perpetual states such as `Active`, `Verified`, `Live`, `Synced`, or `System ready`. Animate a status indicator only for a real in-flight process, never as decoration. Never invent metrics, activity, or operational status to make a static page feel like a real product; use real data or clearly identified prototype content.

### Generic purple and aurora styling

Do not reach for `#6366f1`, `#8b5cf6`, purple gradients, glowing orbs, or glassmorphism as a default visual identity. Choose colors because they fit the product, content, and accessibility needs. A gradient must communicate something, such as a legitimate data scale; otherwise use a solid color or no fill.

### Fingernail cards and card inception

Avoid curved notches, colored tabs sticking out of cards, and cards nested inside cards inside cards. Do not wrap every heading, statistic, and paragraph in a rounded border with a shadow, then arrange the containers in a rigid repeated grid. Separate content with whitespace, rules, and type contrast. Add a container only when it serves a real grouping or interaction need.

### Emoji and icon over-decoration

Do not use emoji to decorate headings, navigation, controls, or bullet points. If an icon clarifies an action or destination, use a consistent, single-weight icon set with an accessible name where needed. Remove icons that merely add color or personality.

### Performative marketing copy

Use literal, specific, humble language with functional nouns and verbs. Avoid `Elevate`, `Supercharge`, `Unleash`, `Streamline`, `Empower`, `Unlock`, and `Transform`, along with empty claims about cutting-edge, seamless, intuitive, next-generation experiences. Do not repeat a button's label in adjacent explanatory copy or turn a disabled button into an instruction.

- Instead of `Supercharge your team's velocity with next-generation issue tracking`, write `Assign bugs, track progress, and ship updates`.
- Instead of `Welcome back! Ready to unleash today's potential?`, use the relevant heading, such as `Projects` or `Open tasks`.
- Instead of a redundant hint beside `Add a reference`, use a clear action label such as `Add a known value` and no extra sentence.

### The second-order “tasteful AI” trap

Do not merely replace purple SaaS styling with another predictable formula: oatmeal backgrounds, editorial serif display type, monospace accents, terracotta or sage colors, and decorative slashes. Counter-trends can be just as generic. Match the visual language to the actual medium, users, and problem domain.

## Design and review workflow

1. Identify the primary user task and the content that supports it.
2. Establish hierarchy with type and space before adding borders, backgrounds, shadows, or animation.
3. Choose a domain-appropriate palette and write literal copy using real product language.
4. Implement normal, empty, loading, error, and other exceptional states without inventing telemetry.
5. Review the rendered result at realistic content lengths and viewport sizes. Check keyboard use, focus, contrast, responsive behavior, and reduced motion.
6. Audit every remaining flourish: if it does not orient the user, communicate state, clarify hierarchy, or support an action, delete it.

## Pre-ship checklist

| Check | Pass condition | Red flag |
| --- | --- | --- |
| Motivation | Every animation, gradient, border, and shadow communicates state, hierarchy, or interaction. | Decoration added because the page looked too plain. |
| Eyebrows | Monospace tags and numbers represent genuine output or identifiers. | `01 // OVERVIEW — ACTIVE` above a heading. |
| Telemetry | Badges appear only for dynamic, critical, or non-default states and use real data. | Pulsing dots on static elements or invented activity. |
| Copy | Text discusses the user's task in direct, plain language. | Architecture details, prompt leakage, or `Unlock seamless productivity`. |
| Containers | Whitespace and type contrast provide most of the structure. | Repeated rounded cards, nested cards, and decorative fingernails. |
| Iconography | Icons have a functional purpose and a consistent style. | Emoji decorating headings, buttons, or navigation. |
| Domain fit | The aesthetic comes from the product and its users, not a trend template. | A generic indie, editorial, or SaaS skin applied without reason. |

Reference: [LLM UI Smells & How to Avoid Them](https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb), public domain.
