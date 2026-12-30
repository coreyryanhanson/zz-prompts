import { argumentForm } from "./command-parser.ts";
import type { Prompt } from "./prompt-loader.ts";

// Single pass over the body handles both the optional phrase and the plain placeholder.
const PLACEHOLDER = /\$\{@:\+ for: \$@\}|\$@/g;

export function expandPrompt(prompt: Prompt, text: string): string {
	return prompt.body.replace(PLACEHOLDER, (match) => {
		if (match === "$@") return text;
		return text === "" ? "" : ` for: ${text}`;
	});
}

function form(prompt: Prompt): { label: string; usage: string } {
	const base = `/zz ${prompt.name}`;
	switch (argumentForm(prompt)) {
		case "none":
			return { label: "no input", usage: base };
		case "required":
			return { label: "-- <text>", usage: `${base} -- <text>` };
		case "optional":
			return { label: "[-- <targets>]", usage: `${base} [-- <targets>]` };
	}
}

export function renderHelp(prompts: Map<string, Prompt>): string {
	const list = [...prompts.values()]
		.sort((a, b) => a.name.localeCompare(b.name))
		.map((prompt) => ({ prompt, ...form(prompt) }));
	const nameWidth = Math.max(0, ...list.map((row) => row.prompt.name.length));
	const formWidth = Math.max(0, ...list.map((row) => row.label.length));
	const rows = list.map(
		({ prompt, label }) =>
			`  ${prompt.name.padEnd(nameWidth)}  ${label.padEnd(formWidth)}  ${prompt.summary}`,
	);
	return [
		"Usage: /zz <prompt name> [-- <text>]",
		"",
		...rows,
		"",
		"Run /zz <prompt name> --help for details on one prompt.",
	].join("\n");
}

export function renderPromptHelp(prompt: Prompt): string {
	return [prompt.summary, "", `Usage: ${form(prompt).usage}`].join("\n");
}
