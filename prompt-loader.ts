import { readdirSync, readFileSync } from "node:fs";
import * as path from "node:path";

export interface Prompt {
	name: string;
	summary: string;
	body: string;
}

export function parsePrompt(text: string): {
	description?: string;
	body: string;
} {
	const trimmed = text.replace(/^\uFEFF/, "");
	if (trimmed.startsWith("---\n") || trimmed.startsWith("---\r\n")) {
		const lines = trimmed.split(/\r?\n/);
		const end = lines.findIndex((line, i) => i > 0 && line.trim() === "---");
		if (end !== -1) {
			let description: string | undefined;
			for (const line of lines.slice(1, end)) {
				const match = /^description:\s*(.*)$/.exec(line);
				if (match) {
					description = match[1].trim().replace(/^['"]|['"]$/g, "");
				}
			}
			const body = lines
				.slice(end + 1)
				.join("\n")
				.replace(/^\r?\n+/, "");
			return { description, body };
		}
	}
	return { body: trimmed };
}

function firstLine(body: string): string {
	return body.split(/\r?\n/).find((line) => line.trim() !== "") ?? "";
}

function oneLine(text: string): string {
	return text.replace(/\s+/g, " ").trim();
}

export function loadPrompts(dir: string): Map<string, Prompt> {
	const prompts = new Map<string, Prompt>();
	const files = readdirSync(dir)
		.filter((file) => file.endsWith(".md"))
		.sort((a, b) => a.localeCompare(b));
	for (const file of files) {
		const { description, body } = parsePrompt(
			readFileSync(path.join(dir, file), "utf-8"),
		);
		const name = file.slice(0, -3);
		prompts.set(name, {
			name,
			summary: oneLine(description?.trim() || firstLine(body)),
			body,
		});
	}
	return prompts;
}
