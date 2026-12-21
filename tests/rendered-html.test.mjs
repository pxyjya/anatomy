import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render(path = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(new URL(path, "http://localhost"), {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("root redirects to Simplified Chinese", async () => {
  const response = await render();
  assert.equal(response.status, 307);
  assert.equal(new URL(response.headers.get("location"), "http://localhost").pathname, "/zh");
});

for (const [locale, label] of [["zh", "心脏"], ["en", "Heart"]]) {
  test("renders " + locale, async () => {
    const response = await render("/" + locale);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(html.includes(label));
    if (locale === "zh") {
      assert.ok(html.includes("人体解剖工作室"));
      assert.match(html, /lang="zh-CN"/);
      assert.doesNotMatch(html, />Cor<|>Anatomy Atelier<|>MA</);
    }
    assert.ok(html.includes("viewer-shell"));
  });
}

for (const id of "heart brain lungs liver kidneys eyeball intestine pancreas skin".split(" ")) {
  test("GLB container " + id, async () => {
    const bytes = await readFile(new URL(`../public/models/${id}.glb`, import.meta.url));
    assert.equal(bytes.toString("ascii", 0, 4), "glTF");
    assert.equal(bytes.readUInt32LE(4), 2);
    assert.equal(bytes.readUInt32LE(8), bytes.length);
    const json = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
    assert.ok(json.meshes.some(mesh => mesh.primitives.length > 0));
  });
}
