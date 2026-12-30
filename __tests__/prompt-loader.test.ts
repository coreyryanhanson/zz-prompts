import { test } from "vitest";
import assert from "node:assert/strict";
import * as path from "node:path";
import { loadPrompts, parsePrompt } from "../prompt-loader.ts";

test("parsePrompt strips frontmatter and keeps body", () => {
	const { description, body } = parsePrompt(
		"---\ndescription: Do a thing\n---\nBody line\n",
	);
	assert.equal(description, "Do a thing");
	assert.equal(body, "Body line\n");
});

test("parsePrompt handles missing frontmatter", () => {
	const { description, body } = parsePrompt("Just body\n");
	assert.equal(description, undefined);
	assert.equal(body, "Just body\n");
});

test("loadPrompts reads the owned set with one-line summaries", () => {
	const prompts = loadPrompts(path.join(import.meta.dirname, "..", "prompts"));
	assert.deepEqual(
		[...prompts.keys()],
		["checkagain", "clearwin", "coherency", "foldin", "lspcheck", "unpack"],
	);
	assert.equal(
		prompts.get("clearwin")?.summary,
		"Deep-dive the given items and verify which are clear wins",
	);
	assert.match(
		prompts.get("checkagain")?.summary ?? "",
		/^Great! Can you please do a self-review/,
	);
	assert.ok(
		prompts.get("clearwin")?.summary &&
			!prompts.get("clearwin")?.summary.includes("\n"),
	);
});
