// Pure helpers for the viewer page. Browser-safe ES module, also imported by the Node tests.

/**
 * @typedef {object} ViewParams
 * @property {{x: number, y: number}} position offset of the image center from the window center, in px
 * @property {{x: number, y: number}} dimensions natural size of the image, in px
 * @property {number} angle rotation in degrees
 * @property {number} scale 1 = original size
 * @property {boolean} nearestNeighbor
 * @property {boolean} outline
 */

/**
 * Returns the numeric query param, or null if it is missing or not a finite number.
 *
 * @param {URLSearchParams} params
 * @param {string} name
 * @returns {number | null}
 */
export function getNumberParam(params, name) {
    const raw = params.get(name);
    if (raw === null) return null;
    const value = parseFloat(raw);
    return Number.isFinite(value) ? value : null;
}

/**
 * Returns the decoded file name of a URL, e.g. "file:///C:/pics/a%20b.jpg" -> "a b.jpg".
 *
 * @param {string} imageUrl
 * @returns {string}
 */
export function getFileName(imageUrl) {
    const path = imageUrl.split(/[?#]/, 1)[0];
    const name = path.slice(path.lastIndexOf("/") + 1);
    try {
        return decodeURIComponent(name);
    } catch {
        return name; // malformed escape, show it as-is
    }
}

/**
 * @param {number} scale
 * @param {number} minScale
 * @param {number} maxScale
 * @returns {number}
 */
export function clampScale(scale, minScale, maxScale) {
    return Math.min(Math.max(scale, minScale), maxScale);
}

/**
 * Size of the axis-aligned bounding box of a width × height rectangle rotated by `angle` degrees.
 *
 * @param {number} width
 * @param {number} height
 * @param {number} angle
 * @returns {{x: number, y: number}}
 */
export function getRotatedBounds(width, height, angle) {
    const angleRad = angle * (Math.PI / 180);
    const s = Math.abs(Math.sin(angleRad));
    const c = Math.abs(Math.cos(angleRad));
    return {
        x: width * c + height * s,
        y: width * s + height * c,
    };
}

/**
 * Builds the "?image=…&x=…" query string that stores the view state. Only non-default values are included.
 *
 * @param {string} imageUrl
 * @param {ViewParams} viewParams
 * @param {ViewParams} defaultViewParams
 * @returns {string}
 */
export function buildQueryString(imageUrl, viewParams, defaultViewParams) {
    const params = new URLSearchParams({ image: imageUrl });
    if (viewParams.position.x !== defaultViewParams.position.x)
        params.set("x", String(Math.round(viewParams.position.x)));
    if (viewParams.position.y !== defaultViewParams.position.y)
        params.set("y", String(Math.round(viewParams.position.y)));
    if (viewParams.angle !== defaultViewParams.angle) params.set("angle", String(viewParams.angle));
    if (viewParams.scale !== defaultViewParams.scale) params.set("scale", String(viewParams.scale));
    if (viewParams.nearestNeighbor !== defaultViewParams.nearestNeighbor)
        params.set("nearestNeighbor", String(viewParams.nearestNeighbor));
    if (viewParams.outline !== defaultViewParams.outline) params.set("outline", String(viewParams.outline));
    return `?${params}`;
}
