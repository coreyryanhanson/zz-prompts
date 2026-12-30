import { test } from "vitest";
import assert from "node:assert/strict";
import * as path from "node:path";
import { loadPrompts, type Prompt } from "../prompt-loader.ts";
import {
	expandPrompt,
	renderHelp,
	renderPromptHelp,
} from "../prompt-render.ts";

const prompts = loadPrompts(path.join(import.meta.dirname, "..", "prompts"));
const get = (name: string): Prompt => {
	const prompt = prompts.get(name);
	assert.ok(prompt, `missing prompt ${name}`);
	return prompt;
};

test("no-input prompts send their body with no frontmatter", () => {
	for (const name of ["checkagain", "coherency"]) {
		assert.equal(expandPrompt(get(name), ""), get(name).body);
	}
});

test("required placeholder expands once and keeps input literal", () => {
	const text = "keep $@ $1 ${x} $& `code`\nline two";
	const out = expandPrompt(get("foldin"), text);
	assert.ok(out.includes(`your suggestions for ${text}?`));
	assert.ok(!out.includes("description:"));
});

test("optional placeholder drops the phrase when text is empty", () => {
	const out = expandPrompt(get("lspcheck"), "");
	assert.ok(out.includes("diagnostic picture (default: this workspace)."));
	assert.ok(!out.includes("for:"));
	assert.ok(!out.includes("$@"));
});

test("optional placeholder inserts the given targets once", () => {
	const out = expandPrompt(get("lspcheck"), "src/app.ts $@ ${@:+ for: $@}");
	assert.ok(
		out.includes(
			"diagnostic picture for: src/app.ts $@ ${@:+ for: $@} (default: this workspace).",
		),
	);
});

test("help lists every prompt with form, summary and footer", () => {
	const help = renderHelp(prompts);
	for (const prompt of prompts.values()) {
		assert.ok(help.includes(prompt.name), `missing name ${prompt.name}`);
		assert.ok(help.includes(prompt.summary), `missing summary ${prompt.name}`);
	}
	assert.ok(help.includes("no input"));
	assert.ok(help.includes("-- <text>"));
	assert.ok(help.includes("[-- <targets>]"));
	assert.match(help, /\/zz <prompt name> --help/);
});

test("prompt help shows summary and form", () => {
	const page = renderPromptHelp(get("clearwin"));
	assert.ok(page.includes(get("clearwin").summary));
	assert.ok(page.includes("/zz clearwin -- <text>"));

	const optional = renderPromptHelp(get("lspcheck"));
	assert.ok(optional.includes("/zz lspcheck [-- <targets>]"));

	const none = renderPromptHelp(get("coherency"));
	assert.ok(none.includes("Usage: /zz coherency"));
});
