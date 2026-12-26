import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/**
 * Send a literal continuation prompt, but never steer or queue one mid-run.
 *
 * Credits: adapted from https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/continue.ts
 * (Apache-2.0). Behavioural and design deviations from that version:
 * - No intentional behavioural deviations. The shortcut, literal `continue`
 *   prompt, and idle guard are unchanged.
 * - No API compatibility changes were needed: the source already uses Pi
 *   1.12's public `registerShortcut()`, `ctx.isIdle()`, and
 *   `pi.sendUserMessage()` APIs.
 * - The expanded credit/deviation docstring is a documentation-only change;
 *   no code design deviations were introduced.
 */
export default function (pi: ExtensionAPI) {
	pi.registerShortcut("shift+alt+enter", {
		description: 'Send "continue" when the agent is stopped',
		handler: (ctx) => {
			// isIdle() also remains false while Pi is retrying, compacting, or has
			// queued messages, so this cannot accidentally create a follow-up.
			if (!ctx.isIdle()) return;
			pi.sendUserMessage("continue");
		},
	});
}
