// Pure helpers used by index.html. Loaded as a classic <script> in the renderer,
// and exported via module.exports when required from Node (for the tests).

function decodeQueryComponent(value) {
    try {
        return decodeURIComponent(value);
    } catch (e) { // malformed escape such as "%E0%A4%A", keep it as-is
        return value;
    }
}

// Parses a query string ("?a=1&b=2") into an object. "+" is treated as a space.
function getQueryParams(qs) {
    qs = qs.split('+').join(' ');

    let params = {},
        tokens,
        re = /[?&]?([^=&]+)=([^&]*)/g;

    while (tokens = re.exec(qs)) {
        params[decodeQueryComponent(tokens[1])] = decodeQueryComponent(tokens[2]);
    }

    return params;
}

// Returns the numeric query param, or null if it is missing or not a finite number
function getNumberParam(params, name) {
    if (!Object.prototype.hasOwnProperty.call(params, name))
        return null;
    const value = parseFloat(params[name]);
    return isFinite(value) ? value : null;
}

// Returns the decoded last path segment of a URL, e.g. "file:///C:/pics/a%20b.jpg" -> "a b.jpg"
function getFileName(fileUrl) {
    return decodeQueryComponent(fileUrl.replace(/^.*\//, ''));
}

function clampScale(scale, minScale, maxScale) {
    return Math.min(Math.max(scale, minScale), maxScale);
}

// Size of the axis-aligned bounding box of a width x height rectangle rotated by angle degrees
function getRotatedBounds(width, height, angle) {
    const angleRad = angle * (Math.PI / 180);
    const s = Math.abs(Math.sin(angleRad));
    const c = Math.abs(Math.cos(angleRad));
    return {
        x: width * c + height * s,
        y: width * s + height * c
    };
}

// Builds the "?image=...&x=..." query string that stores the view state; only non-default values are included
function buildQueryString(imageUrl, viewParams, defaultViewParams) {
    let queryString = "?image=" + encodeURIComponent(imageUrl);
    if (viewParams.position.x !== defaultViewParams.position.x)
        queryString += "&x=" + Math.round(viewParams.position.x).toString();
    if (viewParams.position.y !== defaultViewParams.position.y)
        queryString += "&y=" + Math.round(viewParams.position.y).toString();
    if (viewParams.angle !== defaultViewParams.angle)
        queryString += "&angle=" + viewParams.angle.toString();
    if (viewParams.scale !== defaultViewParams.scale)
        queryString += "&scale=" + viewParams.scale.toString();
    if (viewParams.nearestNeighbor !== defaultViewParams.nearestNeighbor)
        queryString += "&nearestNeighbor=" + viewParams.nearestNeighbor.toString();
    if (viewParams.outline !== defaultViewParams.outline)
        queryString += "&outline=" + viewParams.outline.toString();
    return queryString;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {getQueryParams, getNumberParam, getFileName, clampScale, getRotatedBounds, buildQueryString};
}
