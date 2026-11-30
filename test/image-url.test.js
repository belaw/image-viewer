import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { getImageUrl } from "../electron/image-url.js";

const cwd = path.resolve("/viewer-test/cwd");
const exe = path.resolve("/apps/electron.exe");

test("returns empty string when no image argument is given", () => {
    assert.equal(getImageUrl([exe], false, cwd), "");
    assert.equal(getImageUrl([exe, "."], true, cwd), "");
});

test("packaged app: image is argv[1]", () => {
    const image = path.resolve("/pics/a.jpg");
    assert.equal(getImageUrl([exe, image], false, cwd), pathToFileURL(image).href);
});

test("electron CLI (`electron . <image>`): image is argv[2], not the app path", () => {
    const image = path.resolve("/pics/a.jpg");
    assert.equal(getImageUrl([exe, ".", image], true, cwd), pathToFileURL(image).href);
});

test("relative paths are resolved against the given cwd", () => {
    const result = getImageUrl([exe, ".", path.join("sub", "image.jpg")], true, cwd);
    assert.equal(fileURLToPath(result), path.join(cwd, "sub", "image.jpg"));
});

for (const [name, escaped] of [
    ["a b.jpg", "a%20b.jpg"],
    ["100%.jpg", "100%25.jpg"],
    ["#1.jpg", "%231.jpg"],
    ["what?.jpg", "what%3F.jpg"],
    ["ü日本.jpg", "%C3%BC%E6%97%A5%E6%9C%AC.jpg"],
]) {
    test(`escapes special characters in file names: ${name}`, () => {
        const image = path.resolve("/pics", name);
        const result = getImageUrl([exe, image], false, cwd);
        assert.ok(result.startsWith("file:///"), result);
        assert.ok(result.endsWith(`/${escaped}`), result);
        assert.equal(fileURLToPath(result), image);
    });
}
