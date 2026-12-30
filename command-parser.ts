import type { Prompt } from "./prompt-loader.ts";

type ArgumentForm = "none" | "required" | "optional";

export type ParsedCommand =
	| { kind: "help" }
	| { kind: "prompt-help"; prompt: Prompt }
	| { kind: "error"; message: string }
	| { kind: "send"; prompt: Prompt; text: string };

export function argumentForm(prompt: Prompt): ArgumentForm {
	if (prompt.body.includes("${@:+")) return "optional";
	if (prompt.body.includes("$@")) return "required";
	return "none";
}

// Matches the first standalone "--" token and returns its start index.
function findSeparator(rest: string): number | undefined {
	const match = /(^|\s)--(?=\s|$)/.exec(rest);
	return match ? match.index + match[1].length : undefined;
}

function hasHelpToken(before: string): boolean {
	return /(^|\s)--help(?=\s|$)/.test(before);
}

function textAfter(rest: string, sepIndex: number): string {
	return rest.slice(sepIndex + 2).replace(/^\s+/, "");
}

type CompletionItem = { value: string; label: string; description: string };

function flagCompletions(
	name: string,
	prompt: Prompt,
	typed: string,
): CompletionItem[] | null {
	const tokens =
		argumentForm(prompt) === "none" ? ["--help"] : ["--", "--help"];
	if (tokens.includes(typed)) return null;
	const items = tokens
		.filter((token) => token.startsWith(typed))
		.map((token) => ({
			value: `${name} ${token}${token === "--" ? " " : ""}`,
			label: token,
			description:
				token === "--help"
					? "Show this prompt's help"
					: "Separate prompt input",
		}));
	return items.length > 0 ? items : null;
}

export function completePromptName(
	prefix: string,
	prompts: Map<string, Prompt>,
): CompletionItem[] | null {
	const space = /\s/.exec(prefix);
	if (space) {
		const name = prefix.slice(0, space.index);
		const prompt = prompts.get(name);
		if (!prompt) return null;
		return flagCompletions(name, prompt, prefix.slice(space.index).trimStart());
	}
	const exact = prompts.get(prefix);
	if (exact) return flagCompletions(prefix, exact, "");
	const items = [...prompts.values()]
		.filter((prompt) => prompt.name.startsWith(prefix))
		.sort((a, b) => a.name.localeCompare(b.name))
		.map((prompt) => {
			const required = argumentForm(prompt) === "required";
			return {
				value: required ? `${prompt.name} -- ` : prompt.name,
				label: required ? `${prompt.name} --` : prompt.name,
				description: prompt.summary,
			};
		});
	return items.length > 0 ? items : null;
}

export function parseCommand(
	input: string,
	prompts: Map<string, Prompt>,
): ParsedCommand {
	const trimmed = input.trimStart();
	if (trimmed === "" || /^--help(\s|$)/.test(trimmed)) {
		return { kind: "help" };
	}

	const space = /\s/.exec(trimmed);
	const name = space ? trimmed.slice(0, space.index) : trimmed;
	const rest = space ? trimmed.slice(space.index) : "";

	const prompt = prompts.get(name);
	if (!prompt) {
		return {
			kind: "error",
			message: `Unknown prompt "${name}". Try /zz --help.`,
		};
	}

	const separator = findSeparator(rest);
	const before = separator !== undefined ? rest.slice(0, separator) : rest;
	if (hasHelpToken(before)) {
		return { kind: "prompt-help", prompt };
	}

	const form = argumentForm(prompt);
	const extraBefore = before.trim() !== "";

	if (form === "none") {
		if (extraBefore || separator !== undefined) {
			return {
				kind: "error",
				message: `"${name}" takes no input. See /zz ${name} --help.`,
			};
		}
		return { kind: "send", prompt, text: "" };
	}

	if (form === "required") {
		const expected = `"${name}" expects: /zz ${name} -- <text>. See /zz ${name} --help.`;
		if (separator === undefined || extraBefore) {
			return { kind: "error", message: expected };
		}
		const text = textAfter(rest, separator);
		if (text.trim() === "") {
			return { kind: "error", message: expected };
		}
		return { kind: "send", prompt, text };
	}

	// optional
	if (extraBefore) {
		return {
			kind: "error",
			message: `"${name}" expects either no input or -- <targets>. See /zz ${name} --help.`,
		};
	}
	const text = separator === undefined ? "" : textAfter(rest, separator);
	return { kind: "send", prompt, text: text.trim() === "" ? "" : text };
}
