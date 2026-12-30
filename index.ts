import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import * as path from "node:path";
import { completePromptName, parseCommand } from "./command-parser.ts";
import { loadPrompts } from "./prompt-loader.ts";
import { expandPrompt, renderHelp, renderPromptHelp } from "./prompt-render.ts";

export default function (pi: ExtensionAPI) {
	const prompts = loadPrompts(path.join(import.meta.dirname, "prompts"));
	pi.registerCommand("zz", {
		description: "Run an extension prompt: /zz <name> [-- <text>]",
		getArgumentCompletions: (prefix) => completePromptName(prefix, prompts),
		handler: async (args, ctx) => {
			const result = parseCommand(args, prompts);
			switch (result.kind) {
				case "help":
					ctx.ui.notify(renderHelp(prompts), "info");
					break;
				case "prompt-help":
					ctx.ui.notify(renderPromptHelp(result.prompt), "info");
					break;
				case "error":
					ctx.ui.notify(result.message, "error");
					break;
				case "send":
					pi.sendUserMessage(expandPrompt(result.prompt, result.text));
					break;
			}
		},
	});
}
