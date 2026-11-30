const {test, describe} = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const url = require('url');
const {getImageUrl} = require('../image-url');
const {
    getQueryParams, getNumberParam, getFileName, clampScale, getRotatedBounds, buildQueryString
} = require('../view-utils');

const defaultViewParams = {
    position: {x: 0, y: 0},
    dimensions: {x: 100, y: 100},
    angle: 0,
    scale: 1,
    nearestNeighbor: false,
    outline: false
};

function viewParamsWith(overrides) {
    return {
        ...defaultViewParams,
        position: {...defaultViewParams.position},
        dimensions: {...defaultViewParams.dimensions},
        ...overrides
    };
}

function assertClose(actual, expected, message) {
    assert.ok(Math.abs(actual - expected) < 1e-9, `${message ?? ''} expected ${expected}, got ${actual}`);
}

describe('getQueryParams', () => {
    test('parses keys and values', () => {
        assert.deepEqual(getQueryParams('?image=a.jpg&x=10&y=-5'), {image: 'a.jpg', x: '10', y: '-5'});
    });

    test('decodes escaped values and treats + as space', () => {
        assert.deepEqual(getQueryParams('?image=file%3A%2F%2F%2FC%3A%2Fa%2520b.jpg&name=a+b'),
            {image: 'file:///C:/a%20b.jpg', name: 'a b'});
    });

    test('handles empty query strings and empty values', () => {
        assert.deepEqual(getQueryParams(''), {});
        assert.deepEqual(getQueryParams('?image='), {image: ''});
    });

    test('ignores params without a value instead of merging them into the next key', () => {
        assert.deepEqual(getQueryParams('?flag&x=1'), {x: '1'});
    });

    test('does not throw on malformed escapes', () => {
        assert.deepEqual(getQueryParams('?image=%E0%A4%A&x=1'), {image: '%E0%A4%A', x: '1'});
    });
});

describe('getNumberParam', () => {
    test('parses numbers', () => {
        assert.equal(getNumberParam({x: '12.5'}, 'x'), 12.5);
        assert.equal(getNumberParam({x: '-3'}, 'x'), -3);
        assert.equal(getNumberParam({x: '0'}, 'x'), 0);
    });

    test('returns null for missing or invalid values', () => {
        assert.equal(getNumberParam({}, 'x'), null);
        assert.equal(getNumberParam({x: ''}, 'x'), null);
        assert.equal(getNumberParam({x: 'abc'}, 'x'), null);
        assert.equal(getNumberParam({x: 'NaN'}, 'x'), null);
        assert.equal(getNumberParam({x: 'Infinity'}, 'x'), null);
    });

    test('does not pick up inherited properties', () => {
        assert.equal(getNumberParam({}, 'toString'), null);
    });
});

describe('getFileName', () => {
    test('returns the decoded last path segment', () => {
        assert.equal(getFileName('file:///C:/pics/a%20b.jpg'), 'a b.jpg');
        assert.equal(getFileName('file:///C:/pics/100%25.jpg'), '100%.jpg');
        assert.equal(getFileName('file:///C:/pics/%231.jpg'), '#1.jpg');
    });

    test('handles empty and malformed input', () => {
        assert.equal(getFileName(''), '');
        assert.equal(getFileName('file:///C:/pics/bad%E0.jpg'), 'bad%E0.jpg');
    });
});

describe('clampScale', () => {
    test('clamps to the given range', () => {
        assert.equal(clampScale(0, 0.01, 500), 0.01);
        assert.equal(clampScale(-2, 0.01, 500), 0.01);
        assert.equal(clampScale(1000, 0.01, 500), 500);
        assert.equal(clampScale(Infinity, 0.01, 500), 500);
        assert.equal(clampScale(2, 0.01, 500), 2);
    });
});

describe('getRotatedBounds', () => {
    test('unrotated and 180° keep the original size', () => {
        for (const angle of [0, 180, -180, 360]) {
            const b = getRotatedBounds(200, 100, angle);
            assertClose(b.x, 200, `angle ${angle} x:`);
            assertClose(b.y, 100, `angle ${angle} y:`);
        }
    });

    test('90° and 270° swap width and height', () => {
        for (const angle of [90, 270, -90]) {
            const b = getRotatedBounds(200, 100, angle);
            assertClose(b.x, 100, `angle ${angle} x:`);
            assertClose(b.y, 200, `angle ${angle} y:`);
        }
    });

    test('45° rotation of a square grows by sqrt(2)', () => {
        const b = getRotatedBounds(100, 100, 45);
        assertClose(b.x, 100 * Math.SQRT2);
        assertClose(b.y, 100 * Math.SQRT2);
    });

    test('bounds are never negative (angles past 90°)', () => {
        for (let angle = -720; angle <= 720; angle += 15) {
            const b = getRotatedBounds(300, 100, angle);
            assert.ok(b.x >= 100 - 1e-9 && b.y >= 100 - 1e-9, `angle ${angle}: ${JSON.stringify(b)}`);
        }
    });
});

describe('buildQueryString', () => {
    test('only includes the image for default view params', () => {
        assert.equal(buildQueryString('file:///C:/a.jpg', viewParamsWith({}), defaultViewParams),
            '?image=' + encodeURIComponent('file:///C:/a.jpg'));
    });

    test('includes non-default values and rounds positions', () => {
        const qs = buildQueryString('a.jpg', viewParamsWith({
            position: {x: 10.6, y: -3.2}, angle: 45, scale: 0.5, nearestNeighbor: true, outline: true
        }), defaultViewParams);
        assert.deepEqual(getQueryParams(qs), {
            image: 'a.jpg', x: '11', y: '-3', angle: '45', scale: '0.5', nearestNeighbor: 'true', outline: 'true'
        });
    });
});

describe('URL round trip (main.js -> page load -> reload)', () => {
    const exe = path.resolve('/apps/electron.exe');

    // Same as main.js builds the page URL
    function pageSearch(imageUrl) {
        return new URL(url.format({
            pathname: '/app/index.html', protocol: 'file:', slashes: true, query: {image: imageUrl}
        })).search;
    }

    for (const name of ['a b.jpg', '100%.jpg', '#1.jpg', 'what?.jpg', 'a+b&c=d.jpg', 'ü日本.jpg', '%2525.jpg']) {
        test(`image survives reloads unchanged: ${name}`, () => {
            const image = path.resolve('/pics', name);
            const imageUrl = getImageUrl([exe, image], false, '/');

            // first load
            let loaded = getQueryParams(pageSearch(imageUrl)).image;
            assert.equal(loaded, imageUrl);

            // the page rewrites the URL with buildQueryString; reloading parses it again, several times over
            for (let i = 0; i < 3; i++) {
                loaded = getQueryParams(buildQueryString(loaded, viewParamsWith({}), defaultViewParams)).image;
                assert.equal(loaded, imageUrl, `after reload ${i + 1}`);
            }

            assert.equal(url.fileURLToPath(loaded), image);
            assert.equal(getFileName(loaded), name);
        });
    }

    test('view params survive a reload', () => {
        const viewParams = viewParamsWith({position: {x: 120, y: -40}, angle: -30, scale: 2.5, outline: true});
        const params = getQueryParams(buildQueryString('a.jpg', viewParams, defaultViewParams));
        assert.equal(getNumberParam(params, 'x'), 120);
        assert.equal(getNumberParam(params, 'y'), -40);
        assert.equal(getNumberParam(params, 'angle'), -30);
        assert.equal(getNumberParam(params, 'scale'), 2.5);
        assert.equal(params.outline, 'true');
        assert.equal(params.nearestNeighbor, undefined);
    });
});
