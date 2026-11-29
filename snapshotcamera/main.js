// API 8 resolves cameras through the system Home Assistant connection.
// This app never reads picture URLs, HA addresses or camera access tokens.
const immersive = typeof retoon.immersiveScreen === "function";
let selected = null;
const contexts = new Map();
let watchTimer = null;
let watchKey = "[]";

function cameraList(settings) {
    const own = Array.isArray(settings.cardCameras) ? settings.cardCameras
        .filter(row => row && typeof row.entity === "string" && row.entity.trim()).slice(0, 4) : [];
    if (own.length) return own.map(row => ({ entity: row.entity.trim(), name: row.name || "", mosaicCrop: row.mosaicCrop === true }));
    const shared = [{ entity: settings.camera1 || "", name: settings.name1 || "" }];
    if (settings.twoCameras) shared.push({ entity: settings.camera2 || "", name: settings.name2 || "" });
    return shared;
}

function detailVideo(settings) {
    if (settings.cardDetailMode === "snapshot") return false;
    if (settings.cardDetailMode === "mjpeg") return true;
    return Boolean(settings.stream);
}

function settingsKey(settings) {
    return JSON.stringify([cameraList(settings), detailVideo(settings)]);
}

function cameras(settings) {
    return cameraList(settings).map(row => row.entity);
}

function validCamera(id) {
    return typeof id === "string" && /^camera\.[a-z0-9_]+$/.test(id);
}

function bounded(value, fallback, low, high) {
    const number = Number(value);
    return Math.max(low, Math.min(high, Number.isFinite(number) ? number : fallback));
}

function interval(settings) {
    return bounded(settings.every, 5, 2, 300);
}

function frameRate(settings) {
    return Math.round(bounded(settings.fps, 5, 1, 10));
}

function cameraName(settings, id, index, state) {
    const customName = String(cameraList(settings)[index].name || "").trim();
    return customName || state && state.name || (id ? "Camera " + (index + 1) : "Camera instellen");
}

function displayState(settings) {
    return JSON.stringify(cameras(settings).map((id, index) => {
        const state = validCamera(id) ? retoon.state(id) : null;
        return [cameraName(settings, id, index, state), Boolean(state && state.state === "unavailable")];
    }));
}

function cameraChanged() {
    // Native images manage frames and authentication independently of redraws.
    // Ignore token/attribute changes that do not affect our labels or visibility.
    let changed = false;
    contexts.forEach(context => {
        const next = displayState(context.settings);
        if (next !== context.display) {
            context.display = next;
            changed = true;
        }
    });
    if (changed) retoon.update();
}

function followCameras() {
    watchTimer = null;
    const ids = new Set();
    contexts.forEach(context => cameras(context.settings).filter(validCamera).forEach(id => ids.add(id)));
    const list = [...ids].sort();
    const key = JSON.stringify(list);
    if (key !== watchKey) {
        watchKey = key;
        retoon.watch(list, cameraChanged);
    }
}

function remember(settings) {
    const key = settingsKey(settings);
    if (!contexts.has(key)) {
        contexts.set(key, { settings, display: displayState(settings) });
        // Subscribe after drawing; one card must not replace another's watch list.
        if (watchTimer === null) watchTimer = setTimeout(followCameras, 0);
    }
}

function panel(el, settings, id, index, x, width, height, large) {
    const streaming = large && detailVideo(settings);
    const valid = validCamera(id);
    const state = valid ? retoon.state(id) : null;
    const surface = large ? "background" : "card";
    const box = el.box({ x, y: 0, w: width, h: height, bg: surface, border: 0, radius: 0 });
    const name = cameraName(settings, id, index, state);
    box.icon("mdi:video", { x: 12, y: 10, size: "small", color: "accent" });
    box.text(name, { x: 46, y: 13, w: Math.max(0, width - 58), font: "head" });
    const imageHeight = Math.max(1, height - 86);
    const imageBox = box.box({ x: 8, y: 52, w: width - 16, h: imageHeight, bg: surface, border: 0, radius: 0 });
    if (valid && (!state || state.state !== "unavailable")) {
        // ReToon owns authentication, reconnects and visible-image lifecycle.
        const image = { camera: id, w: Math.max(1, Math.min(width - 16, 640)),
            h: streaming ? Math.min(imageHeight, 360) : imageHeight, align: "center", radius: 0 };
        if (streaming) {
            image.stream = true;
            image.fps = frameRate(settings);
        } else {
            image.every = interval(settings);
        }
        imageBox.image(image);
    } else {
        imageBox.text(!valid ? "Kies een camera-entiteit onder Apps" : "Camera niet beschikbaar",
            { align: "center", w: Math.max(1, width - 40), textAlign: "center", color: "muted", font: "small" });
    }
    box.text(streaming ? "MJPEG · max. " + frameRate(settings) + " fps" : "Snapshot · " + interval(settings) + " s", {
        x: 12, y: height - 26, font: "small", color: "muted" });
    if (!large) box.onClick(() => {
        // Let the click bubble to ReToon's card, which opens the full screen.
        // Do not redraw here: the selected screen is drawn by that card click.
        selected = { key: settingsKey(settings), index };
    });
}

function mosaic(el, settings, ids, full) {
    const halfWidth = Math.floor(el.width / 2);
    const halfHeight = Math.floor(el.height / 2);
    const rows = cameraList(settings);
    const key = settingsKey(settings);
    ids.forEach((id, index) => {
        const x = index % 2 * halfWidth;
        const y = Math.floor(index / 2) * halfHeight;
        const w = x ? el.width - halfWidth : halfWidth;
        const h = y ? el.height - halfHeight : halfHeight;
        const tile = el.box({ x, y, w, h, bg: "card", border: 0, radius: 0 });
        const state = validCamera(id) ? retoon.state(id) : null;
        if (validCamera(id) && (!state || state.state !== "unavailable")) {
            // Enlarge inside the clipped tile, keeping the camera image centred.
            const zoom = rows[index].mosaicCrop ? 1.35 : 1;
            const imageWidth = Math.round(w * zoom);
            const imageHeight = Math.round(h * zoom);
            tile.image({ camera: id, w: imageWidth, h: imageHeight, align: "center",
                radius: 0, every: interval(settings) });
        } else {
            tile.text(cameraName(settings, id, index, state) + " · niet beschikbaar", {
                w, align: "center", textAlign: "center", color: "muted" });
        }
        tile.onClick(() => {
            selected = { key, index };
            if (full) retoon.update();
        });
    });
}

function draw(el, full, settings) {
    // Include the card's own background/padding and the gap between panels.
    el.set({ bg: full ? "background" : "card", border: 0, radius: 0 });
    remember(settings);
    const ids = cameras(settings);
    const hasMosaic = ids.length > 2;
    const current = selected && selected.key === settingsKey(settings) ? selected.index : 0;
    if (hasMosaic && (!full || current === null)) {
        mosaic(el, settings, ids, full);
        return;
    }
    const focus = current !== null && current < ids.length ? current : 0;
    if (full && (hasMosaic || immersive)) {
        const id = ids[focus];
        const state = validCamera(id) ? retoon.state(id) : null;
        const picture = el.box({ x: 0, y: 0, w: el.width, h: el.height, bg: "background", border: 0, radius: 0 });
        if (validCamera(id) && (!state || state.state !== "unavailable")) {
            const timing = detailVideo(settings) ? { stream: true, fps: frameRate(settings) } : { every: interval(settings) };
            const legacyCrop = !immersive && cameraList(settings)[focus].mosaicCrop;
            const height = legacyCrop ? Math.max(el.height, Math.ceil(el.width * 3 / 4)) : el.height;
            picture.image({ camera: id, w: el.width, h: height, align: "center", radius: 0, cover: immersive, ...timing });
        } else {
            picture.text(cameraName(settings, id, focus, state) + " · niet beschikbaar", {
                w: el.width, align: "center", textAlign: "center", color: "muted" });
        }
        if (!immersive) picture.onClick(() => {
            selected = { key: settingsKey(settings), index: null };
            retoon.update();
        });
        return;
    }
    const shown = full ? [focus] : ids.map((_, index) => index);
    const gap = 12;
    const width = (el.width - gap * (shown.length - 1)) / shown.length;
    shown.forEach((index, column) => panel(el, settings, ids[index], index, column * (width + gap),
        width, Math.max(100, el.height), full));
}

function follow() {
    selected = null;
    contexts.clear();
    if (watchTimer !== null) clearTimeout(watchTimer);
    watchTimer = null;
    watchKey = "[]";
    retoon.watch([], cameraChanged);
    retoon.update();
}
retoon.tile((el, card) => draw(el, false, card.settings));
const drawDetail = (el, card) => draw(el, true, card.settings);
if (immersive) retoon.immersiveScreen(drawDetail);
else retoon.screen(drawDetail);
retoon.onSettings(follow);
follow();
