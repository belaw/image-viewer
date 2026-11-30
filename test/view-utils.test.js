import { describe, test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getImageUrl } from "../electron/image-url.js";
import { buildQueryString, clampScale, getFileName, getNumberParam, getRotatedBounds } from "../src/view-utils.js";

/** @type {import("../src/view-utils.js").ViewParams} */
const defaultViewParams = {
    position: { x: 0, y: 0 },
    dimensions: { x: 100, y: 100 },
    angle: 0,
    scale: 1,
    nearestNeighbor: false,
    outline: false,
};

/** @param {Partial<import("../src/view-utils.js").ViewParams>} overrides */
function viewParamsWith(overrides) {
    return { ...structuredClone(defaultViewParams), ...overrides };
}

function assertClose(actual, expected, message = "") {
    assert.ok(Math.abs(actual - expected) < 1e-9, `${message} expected ${expected}, got ${actual}`);
}

describe("getNumberParam", () => {
    test("parses numbers", () => {
        assert.equal(getNumberParam(new URLSearchParams("x=12.5"), "x"), 12.5);
        assert.equal(getNumberParam(new URLSearchParams("x=-3"), "x"), -3);
        assert.equal(getNumberParam(new URLSearchParams("x=0"), "x"), 0);
    });

    test("returns null for missing or invalid values", () => {
        for (const query of ["", "x=", "x", "x=abc", "x=NaN", "x=Infinity", "y=1"]) {
            assert.equal(getNumberParam(new URLSearchParams(query), "x"), null, query);
        }
    });
});

describe("getFileName", () => {
    test("returns the decoded last path segment", () => {
        assert.equal(getFileName("file:///C:/pics/a%20b.jpg"), "a b.jpg");
        assert.equal(getFileName("file:///C:/pics/100%25.jpg"), "100%.jpg");
        assert.equal(getFileName("file:///C:/pics/%231.jpg"), "#1.jpg");
    });

    test("ignores the query string and fragment of web URLs", () => {
        assert.equal(getFileName("https://example.com/img/cat.png?size=large#top"), "cat.png");
    });

    test("handles empty and malformed input", () => {
        assert.equal(getFileName(""), "");
        assert.equal(getFileName("file:///C:/pics/bad%E0.jpg"), "bad%E0.jpg");
    });
});

describe("clampScale", () => {
    test("clamps to the given range", () => {
        assert.equal(clampScale(0, 0.01, 500), 0.01);
        assert.equal(clampScale(-2, 0.01, 500), 0.01);
        assert.equal(clampScale(1000, 0.01, 500), 500);
        assert.equal(clampScale(Infinity, 0.01, 500), 500);
        assert.equal(clampScale(2, 0.01, 500), 2);
    });
});

describe("getRotatedBounds", () => {
    test("unrotated and 180° keep the original size", () => {
        for (const angle of [0, 180, -180, 360]) {
            const bounds = getRotatedBounds(200, 100, angle);
            assertClose(bounds.x, 200, `angle ${angle} x:`);
            assertClose(bounds.y, 100, `angle ${angle} y:`);
        }
    });

    test("90° and 270° swap width and height", () => {
        for (const angle of [90, 270, -90]) {
            const bounds = getRotatedBounds(200, 100, angle);
            assertClose(bounds.x, 100, `angle ${angle} x:`);
            assertClose(bounds.y, 200, `angle ${angle} y:`);
        }
    });

    test("45° rotation of a square grows by sqrt(2)", () => {
        const bounds = getRotatedBounds(100, 100, 45);
        assertClose(bounds.x, 100 * Math.SQRT2);
        assertClose(bounds.y, 100 * Math.SQRT2);
    });

    test("bounds are never negative (angles past 90°)", () => {
        for (let angle = -720; angle <= 720; angle += 15) {
            const bounds = getRotatedBounds(300, 100, angle);
            assert.ok(bounds.x >= 100 - 1e-9 && bounds.y >= 100 - 1e-9, `angle ${angle}: ${JSON.stringify(bounds)}`);
        }
    });
});

describe("buildQueryString", () => {
    test("only includes the image for default view params", () => {
        const query = buildQueryString("file:///C:/a.jpg", viewParamsWith({}), defaultViewParams);
        assert.deepEqual([...new URLSearchParams(query)], [["image", "file:///C:/a.jpg"]]);
    });

    test("includes non-default values and rounds positions", () => {
        const query = buildQueryString(
            "a.jpg",
            viewParamsWith({
                position: { x: 10.6, y: -3.2 },
                angle: 45,
                scale: 0.5,
                nearestNeighbor: true,
                outline: true,
            }),
            defaultViewParams,
        );
        assert.deepEqual(Object.fromEntries(new URLSearchParams(query)), {
            image: "a.jpg",
            x: "11",
            y: "-3",
            angle: "45",
            scale: "0.5",
            nearestNeighbor: "true",
            outline: "true",
        });
    });

    test("stays compatible with links built with encodeURIComponent (browser extension, old links)", () => {
        const imageUrl = "https://example.com/a b+c.png?x=1&y=2";
        const params = new URLSearchParams(`?image=${encodeURIComponent(imageUrl)}`);
        assert.equal(params.get("image"), imageUrl);
    });
});

describe("URL round trip (main.js -> page load -> reload)", () => {
    const exe = path.resolve("/apps/electron.exe");

    for (const name of ["a b.jpg", "100%.jpg", "#1.jpg", "what?.jpg", "a+b&c=d.jpg", "ü日本.jpg", "%2525.jpg"]) {
        test(`image survives reloads unchanged: ${name}`, () => {
            const image = path.resolve("/pics", name);
            const imageUrl = getImageUrl([exe, image], false, "/");

            // main.js: win.loadFile(..., {query: {image}}) builds the query with URLSearchParams
            let loaded = new URLSearchParams(`?${new URLSearchParams({ image: imageUrl })}`).get("image");
            assert.equal(loaded, imageUrl);

            // the page rewrites the URL with buildQueryString; reloading parses it again, several times over
            for (let i = 0; i < 3; i++) {
                const query = buildQueryString(loaded ?? "", viewParamsWith({}), defaultViewParams);
                loaded = new URLSearchParams(query).get("image");
                assert.equal(loaded, imageUrl, `after reload ${i + 1}`);
            }

            assert.equal(fileURLToPath(loaded ?? ""), image);
            assert.equal(getFileName(loaded ?? ""), name);
        });
    }

    test("view params survive a reload", () => {
        const viewParams = viewParamsWith({ position: { x: 120, y: -40 }, angle: -30, scale: 2.5, outline: true });
        const params = new URLSearchParams(buildQueryString("a.jpg", viewParams, defaultViewParams));
        assert.equal(getNumberParam(params, "x"), 120);
        assert.equal(getNumberParam(params, "y"), -40);
        assert.equal(getNumberParam(params, "angle"), -30);
        assert.equal(getNumberParam(params, "scale"), 2.5);
        assert.equal(params.get("outline"), "true");
        assert.equal(params.get("nearestNeighbor"), null);
    });
});
