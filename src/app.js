import { buildQueryString, clampScale, getFileName, getNumberParam, getRotatedBounds } from "./view-utils.js";

const settings = {
    zoomStep: 1.1, // per wheel notch / zoom button press
    rotationStep: 15,
    minScale: 0.01,
    maxScale: 500,
    moveSpeed: 20, // px per arrow key press
    menuHideDelay: 1000,
    menuRevealDistance: 100, // px between the pointer and the menu at which the menu appears
};

/** @type {import("./view-utils.js").ViewParams} */
const defaultViewParams = {
    position: { x: 0, y: 0 },
    dimensions: { x: 100, y: 100 },
    angle: 0,
    scale: 1,
    nearestNeighbor: false,
    outline: false,
};

const viewParams = structuredClone(defaultViewParams);

const mainElm = /** @type {HTMLElement} */ (document.getElementById("main"));
const imageElm = /** @type {HTMLImageElement} */ (document.getElementById("image"));
const messageElm = /** @type {HTMLElement} */ (document.getElementById("message"));
const menuElm = /** @type {HTMLElement} */ (document.getElementById("menu"));
const zoomInput = /** @type {HTMLInputElement} */ (document.getElementById("zoom"));
const rotationInput = /** @type {HTMLInputElement} */ (document.getElementById("rotation"));
const nearestNeighborButton = /** @type {HTMLButtonElement} */ (document.getElementById("nearest-neighbor"));
const outlineButton = /** @type {HTMLButtonElement} */ (document.getElementById("outline"));

const queryParams = new URLSearchParams(location.search);
const imageUrl = queryParams.get("image") ?? "";

let imageLoaded = false;

/** @type {{pointerId: number, startX: number, startY: number, startPosition: {x: number, y: number}} | null} */
let drag = null;

// ---- View state ----------------------------------------------------------------------------------------------

function updateQueryParams() {
    // Don't spam the history API while dragging; the URL is updated once the drag ends.
    if (imageLoaded && !drag) history.replaceState(null, "", buildQueryString(imageUrl, viewParams, defaultViewParams));
}

function setImagePosition(x, y) {
    viewParams.position = { x, y };
    imageElm.style.setProperty("--x", `${x}px`);
    imageElm.style.setProperty("--y", `${y}px`);
    updateQueryParams();
}

function setScale(newScale) {
    newScale = clampScale(newScale, settings.minScale, settings.maxScale);
    viewParams.scale = newScale;
    zoomInput.value = (newScale * 100).toFixed();
    imageElm.style.width = `${viewParams.dimensions.x * newScale}px`;
    imageElm.style.height = `${viewParams.dimensions.y * newScale}px`;
    updateQueryParams();
}

/** Rotates the image around the window center. */
function setImageRotation(angle) {
    if (!Number.isFinite(angle)) {
        // e.g. rotation input cleared
        rotationInput.value = String(viewParams.angle);
        return;
    }
    const angleDeltaRad = (angle - viewParams.angle) * (Math.PI / 180);
    viewParams.angle = angle;
    imageElm.style.setProperty("--angle", `${angle}deg`);
    rotationInput.value = String(angle);
    const s = Math.sin(angleDeltaRad);
    const c = Math.cos(angleDeltaRad);
    const { x, y } = viewParams.position;
    setImagePosition(x * c - y * s, x * s + y * c);
}

/**
 * Zooms so that the point `origin` (relative to the window center) stays in place.
 *
 * @param {{x: number, y: number}} origin
 * @param {number} newScale
 */
function zoomTo(origin, newScale) {
    if (!Number.isFinite(newScale)) {
        // e.g. zoom input cleared
        zoomInput.value = (viewParams.scale * 100).toFixed();
        return;
    }
    newScale = clampScale(newScale, settings.minScale, settings.maxScale);
    const zoomAmount = newScale / viewParams.scale;
    const { x, y } = viewParams.position;
    setScale(newScale);
    setImagePosition(origin.x - (origin.x - x) * zoomAmount, origin.y - (origin.y - y) * zoomAmount);
}

const windowCenter = { x: 0, y: 0 };

function zoomBy(factor, origin = windowCenter) {
    zoomTo(origin, viewParams.scale * factor);
}

function setNearestNeighbor(value) {
    viewParams.nearestNeighbor = value;
    imageElm.classList.toggle("pixelated", value);
    nearestNeighborButton.setAttribute("aria-pressed", String(value));
    updateQueryParams();
}

function setOutline(value) {
    viewParams.outline = value;
    imageElm.classList.toggle("outlined", value);
    outlineButton.setAttribute("aria-pressed", String(value));
    updateQueryParams();
}

/** Bounding box of the image at scale 1 and its current rotation */
function getImageBounds() {
    return getRotatedBounds(viewParams.dimensions.x, viewParams.dimensions.y, viewParams.angle);
}

function fitImage() {
    const bounds = getImageBounds();
    setScale(Math.min(innerWidth / bounds.x, innerHeight / bounds.y));
    setImagePosition(0, 0);
}

function fitImageToWidth() {
    setScale(innerWidth / getImageBounds().x);
    setImagePosition(0, 0);
}

function fitImageToHeight() {
    setScale(innerHeight / getImageBounds().y);
    setImagePosition(0, 0);
}

async function toggleFullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
}

/** Converts client coordinates to coordinates relative to the window center */
function fromClient(clientX, clientY) {
    return { x: clientX - innerWidth / 2, y: clientY - innerHeight / 2 };
}

// ---- Menu ----------------------------------------------------------------------------------------------------

/** @type {Record<string, () => unknown>} */
const actions = {
    "full-screen": toggleFullscreen,
    "nearest-neighbor": () => setNearestNeighbor(!viewParams.nearestNeighbor),
    outline: () => setOutline(!viewParams.outline),
    "original-size": () => zoomTo(windowCenter, 1),
    "fit-width": fitImageToWidth,
    "fit-height": fitImageToHeight,
    "center-horizontally": () => setImagePosition(0, viewParams.position.y),
    "center-vertically": () => setImagePosition(viewParams.position.x, 0),
    "rotate-ccw": () => setImageRotation(viewParams.angle - settings.rotationStep),
    "rotate-0": () => setImageRotation(0),
    "rotate-cw": () => setImageRotation(viewParams.angle + settings.rotationStep),
    "zoom-out": () => zoomBy(1 / settings.zoomStep),
    "zoom-in": () => zoomBy(settings.zoomStep),
};

menuElm.addEventListener("click", (evt) => {
    const button = /** @type {Element} */ (evt.target).closest("button[data-action]");
    if (button instanceof HTMLButtonElement && button.dataset.action) actions[button.dataset.action]?.();
});

zoomInput.min = String(settings.minScale * 100);
zoomInput.max = String(settings.maxScale * 100);
zoomInput.addEventListener("change", () => zoomTo(windowCenter, zoomInput.valueAsNumber / 100));
rotationInput.addEventListener("change", () => setImageRotation(rotationInput.valueAsNumber));

// Show the menu while the pointer is near it; hide it shortly after the pointer moves away.
let menuHideTimer = 0;

function isMenuVisible() {
    return !menuElm.classList.contains("menu-hidden");
}

function setMenuVisible(visible) {
    clearTimeout(menuHideTimer);
    menuHideTimer = 0;
    menuElm.classList.toggle("menu-hidden", !visible);
}

function hideMenuSoon() {
    // Keep it open while an input is being edited (mouse clicks on buttons don't count, they don't show focus)
    if (!isMenuVisible() || menuHideTimer || menuElm.matches(":has(:focus-visible)")) return;
    menuHideTimer = setTimeout(() => setMenuVisible(false), settings.menuHideDelay);
}

/** Distance from a point to the menu's bounding box (0 when inside) */
function distanceToMenu(x, y) {
    const rect = menuElm.getBoundingClientRect();
    const dx = Math.max(rect.left - x, 0, x - rect.right);
    const dy = Math.max(rect.top - y, 0, y - rect.bottom);
    return Math.hypot(dx, dy);
}

window.addEventListener("pointermove", (evt) => {
    if (!drag && distanceToMenu(evt.clientX, evt.clientY) <= settings.menuRevealDistance) setMenuVisible(true);
    else hideMenuSoon();
});
document.documentElement.addEventListener("pointerleave", hideMenuSoon);
menuElm.addEventListener("focusout", hideMenuSoon);

// Show the menu briefly on startup so it can be discovered
hideMenuSoon();

// ---- Input ---------------------------------------------------------------------------------------------------

mainElm.addEventListener("pointerdown", (evt) => {
    if (evt.button !== 0) return;
    // Capturing the pointer guarantees we get the matching pointerup, even outside the window.
    mainElm.setPointerCapture(evt.pointerId);
    drag = {
        pointerId: evt.pointerId,
        startX: evt.clientX,
        startY: evt.clientY,
        startPosition: { ...viewParams.position },
    };
    mainElm.classList.add("dragging");
});

mainElm.addEventListener("pointermove", (evt) => {
    if (drag?.pointerId !== evt.pointerId) return;
    setImagePosition(
        drag.startPosition.x + evt.clientX - drag.startX,
        drag.startPosition.y + evt.clientY - drag.startY,
    );
});

// Fired after pointerup / pointercancel release the capture
mainElm.addEventListener("lostpointercapture", (evt) => {
    if (drag?.pointerId !== evt.pointerId) return;
    drag = null;
    mainElm.classList.remove("dragging");
    updateQueryParams();
});

window.addEventListener(
    "wheel",
    (evt) => {
        evt.preventDefault();
        // Normalize to pixels: a mouse wheel notch is ~100px, or 3 lines (Firefox)
        const pixels = evt.deltaMode === WheelEvent.DOM_DELTA_LINE ? evt.deltaY * 33 : evt.deltaY;
        if (pixels === 0) return; // horizontal scroll
        zoomBy(settings.zoomStep ** (-pixels / 100), fromClient(evt.clientX, evt.clientY));
    },
    { passive: false },
);

/** @type {Record<string, [number, number]>} */
const arrowKeyMoves = {
    ArrowLeft: [1, 0],
    ArrowUp: [0, 1],
    ArrowRight: [-1, 0],
    ArrowDown: [0, -1],
};

window.addEventListener("keydown", (evt) => {
    if (evt.target instanceof HTMLInputElement || evt.ctrlKey || evt.altKey || evt.metaKey) return;

    if (Object.hasOwn(arrowKeyMoves, evt.key)) {
        const [dx, dy] = arrowKeyMoves[evt.key];
        const { x, y } = viewParams.position;
        setImagePosition(x + dx * settings.moveSpeed, y + dy * settings.moveSpeed);
        evt.preventDefault();
    } else if (evt.key.toLowerCase() === "m") {
        setMenuVisible(!isMenuVisible());
    }
});

// ---- Loading -------------------------------------------------------------------------------------------------

function showMessage(text) {
    imageElm.hidden = true;
    messageElm.textContent = text;
    messageElm.hidden = false;
}

/**
 * @param {string} src
 * @param {"anonymous" | null} [crossOrigin] request the image with CORS, so its pixels can be read on a canvas
 * @returns {Promise<HTMLImageElement>}
 */
function preloadImage(src, crossOrigin = null) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = crossOrigin;
        image.addEventListener("load", () => resolve(image));
        image.addEventListener("error", () => reject(new Error(`Could not load ${src}`)));
        image.src = src;
    });
}

/**
 * Renders a square thumbnail of the image, letterboxed so it isn't distorted.
 *
 * @param {HTMLImageElement} image a loaded image
 * @returns {string | null} a PNG data URL, or null if the image's pixels can't be read
 */
function makeThumbnail(image, size = 64) {
    const { naturalWidth: width, naturalHeight: height } = image;
    if (width === 0 || height === 0) return null; // e.g. SVG without intrinsic size

    const scale = size / Math.max(width, height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));
    context.imageSmoothingQuality = "high";
    context.drawImage(image, (size - width * scale) / 2, (size - height * scale) / 2, width * scale, height * scale);
    try {
        return canvas.toDataURL("image/png");
    } catch {
        return null; // cross-origin image loaded without CORS: the canvas is tainted and can't be read
    }
}

/** @param {string} href */
function setFaviconHref(href) {
    let link = /** @type {HTMLLinkElement | null} */ (document.querySelector('link[rel="icon"]'));
    if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.append(link);
    }
    link.href = href;
}

/**
 * Sets the page favicon to a thumbnail of the image. For cross-origin images the pixels can only be read if
 * the image is loaded with CORS, which many image hosts allow; until (or unless) that works, the image URL
 * itself is used.
 *
 * @param {HTMLImageElement} image a loaded image
 */
async function setFavicon(image) {
    const thumbnail = makeThumbnail(image);
    if (thumbnail) {
        setFaviconHref(thumbnail);
        return;
    }

    setFaviconHref(image.src);
    if (!/^https?:/.test(image.src)) return;
    try {
        const corsThumbnail = makeThumbnail(await preloadImage(image.src, "anonymous"));
        if (corsThumbnail) setFaviconHref(corsThumbnail);
    } catch {
        // The host doesn't allow CORS; keep the image URL as the favicon.
    }
}

/** Applies the view state stored in the URL (see buildQueryString), or fits the image if there is none. */
function applyQueryParams() {
    const viewParamNames = ["x", "y", "angle", "scale", "nearestNeighbor", "outline"];
    if (!viewParamNames.some((name) => queryParams.has(name))) {
        fitImage();
        return;
    }

    const angle = getNumberParam(queryParams, "angle");
    const x = getNumberParam(queryParams, "x");
    const y = getNumberParam(queryParams, "y");
    const scale = getNumberParam(queryParams, "scale");

    if (angle !== null) setImageRotation(angle);
    if (x !== null || y !== null) setImagePosition(x ?? 0, y ?? 0);
    if (scale !== null) setScale(scale);
    if (queryParams.has("nearestNeighbor")) setNearestNeighbor(queryParams.get("nearestNeighbor") === "true");
    if (queryParams.has("outline")) setOutline(queryParams.get("outline") === "true");
}

async function loadImage() {
    if (!imageUrl) {
        showMessage("No image given. Open one with ?image=<url>");
        return;
    }

    const fileName = getFileName(imageUrl);
    let image;
    try {
        image = await preloadImage(imageUrl);
    } catch {
        document.title = `Image Viewer - failed to load ${fileName}`;
        showMessage(`Could not load ${fileName}`);
        return;
    }

    imageElm.src = image.src;
    imageElm.classList.remove("loading");
    viewParams.dimensions = { x: image.naturalWidth, y: image.naturalHeight };
    setScale(defaultViewParams.scale);
    setImagePosition(defaultViewParams.position.x, defaultViewParams.position.y);
    applyQueryParams();

    document.title = `${viewParams.dimensions.x}x${viewParams.dimensions.y} ${fileName}`;
    setFavicon(image);
    imageLoaded = true;
}

loadImage();
