import { test } from "vitest";
import assert from "node:assert/strict";
import * as path from "node:path";
import { loadPrompts, type Prompt } from "../prompt-loader.ts";
import { completePromptName, parseCommand } from "../command-parser.ts";

const prompts = loadPrompts(path.join(import.meta.dirname, "..", "prompts"));

function send(input: string): { name: string; text: string } | undefined {
	const result = parseCommand(input, prompts);
	return result.kind === "send"
		? { name: result.prompt.name, text: result.text }
		: undefined;
}

function isError(input: string): boolean {
	return parseCommand(input, prompts).kind === "error";
}

test("help cases", () => {
	assert.equal(parseCommand("", prompts).kind, "help");
	assert.equal(parseCommand("   ", prompts).kind, "help");
	assert.equal(parseCommand("--help", prompts).kind, "help");

	for (const name of ["checkagain", "clearwin", "lspcheck"]) {
		const help = parseCommand(`${name} --help`, prompts);
		assert.equal(help.kind, "prompt-help");
		assert.equal(help.kind === "prompt-help" && help.prompt.name, name);
	}
});

test("no-argument prompts", () => {
	assert.deepEqual(send("checkagain"), { name: "checkagain", text: "" });
	assert.deepEqual(send("coherency"), { name: "coherency", text: "" });
	assert.ok(isError("coherency extra"));
	assert.ok(isError("coherency --"));
	assert.ok(isError("coherency -- x"));
	// --help after the separator is literal input, which this form refuses.
	assert.ok(isError("coherency -- --help"));
	assert.ok(isError("Coherency"));
});

test("required-text prompts", () => {
	for (const name of ["clearwin", "foldin", "unpack"]) {
		assert.deepEqual(send(`${name} -- fix the thing`), {
			name,
			text: "fix the thing",
		});
		assert.ok(isError(name));
		assert.ok(isError(`${name} --`));
		assert.ok(isError(`${name} --   `));
		assert.ok(isError(`${name} fix the thing`));
		assert.ok(isError(`${name} fix -- the thing`));
	}
});

test("optional-text prompt", () => {
	assert.deepEqual(send("lspcheck"), { name: "lspcheck", text: "" });
	assert.deepEqual(send("lspcheck --"), { name: "lspcheck", text: "" });
	assert.deepEqual(send("lspcheck --   "), { name: "lspcheck", text: "" });
	assert.deepEqual(send("lspcheck -- src/app.ts"), {
		name: "lspcheck",
		text: "src/app.ts",
	});
	assert.ok(isError("lspcheck src/app.ts"));
	assert.ok(isError("lspcheck src -- app.ts"));
});

test("text is preserved verbatim after the first separator", () => {
	assert.deepEqual(send("clearwin --   keep  interior   spaces"), {
		name: "clearwin",
		text: "keep  interior   spaces",
	});
	assert.equal(send("clearwin -- trailing  ")?.text, "trailing  ");
	const multiline = send("unpack -- line one\nline two\n\nline four");
	assert.equal(multiline?.text, "line one\nline two\n\nline four");
	assert.deepEqual(send("foldin -- -- --help $@ $1 ${x}"), {
		name: "foldin",
		text: "-- --help $@ $1 ${x}",
	});
});

test("unknown names", () => {
	assert.ok(isError("nope"));
	assert.ok(isError("zz"));
	const result = parseCommand("nope", prompts);
	assert.match(result.kind === "error" ? result.message : "", /\/zz --help/);
});

test("completion offers prompt names with summaries and the required separator", () => {
	const all = completePromptName("", prompts);
	assert.deepEqual(
		all?.map((item) => item.value),
		[
			"checkagain",
			"clearwin -- ",
			"coherency",
			"foldin -- ",
			"lspcheck",
			"unpack -- ",
		],
	);
	assert.ok(
		all?.every(
			(item) =>
				item.label === item.value.trimEnd() && item.description.length > 0,
		),
	);
	assert.deepEqual(
		completePromptName("cl", prompts)?.map((item) => item.value),
		["clearwin -- "],
	);
	assert.deepEqual(
		completePromptName("ls", prompts)?.map((item) => item.value),
		["lspcheck"],
	);
	assert.equal(completePromptName("Clear", prompts), null);
	assert.equal(completePromptName("lspcheck -- src", prompts), null);
	assert.equal(completePromptName("--help", prompts), null);
	assert.deepEqual(
		completePromptName("clearwin ", prompts)?.map((item) => item.value),
		["clearwin -- ", "clearwin --help"],
	);
	assert.deepEqual(
		completePromptName("clearwin", prompts)?.map((item) => item.value),
		["clearwin -- ", "clearwin --help"],
	);
	assert.deepEqual(
		completePromptName("clearwin --h", prompts)?.map((item) => item.value),
		["clearwin --help"],
	);
	assert.equal(completePromptName("clearwin --", prompts), null);
	assert.deepEqual(
		completePromptName("checkagain ", prompts)?.map((item) => item.value),
		["checkagain --help"],
	);
	assert.equal(completePromptName("nope ", prompts), null);
	assert.deepEqual(
		completePromptName("clearwin  --h", prompts)?.map((item) => item.value),
		["clearwin --help"],
	);
});

test("argument forms derive from prompt bodies", () => {
	const custom: Prompt = {
		name: "x",
		summary: "x",
		body: "make ${@:+ for: $@} now",
	};
	assert.deepEqual(parseCommand("x --", new Map([["x", custom]])), {
		kind: "send",
		prompt: custom,
		text: "",
	});
	const req: Prompt = { name: "y", summary: "y", body: "do $@" };
	assert.equal(parseCommand("y", new Map([["y", req]])).kind, "error");
	const none: Prompt = { name: "z", summary: "z", body: "just do it" };
	assert.equal(parseCommand("z", new Map([["z", none]])).kind, "send");
});
