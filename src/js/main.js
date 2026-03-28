import { MAP_HEIGHT, MAP_WIDTH, SMELTER_RATE_PER_WORKER, TILE_SIZE } from "./config.js";
import { createInlineResourceToken, drawScene, paintResourceIconCanvas, renderSidebar } from "./render.js";
import {
    assignWorkerToRoom,
    createState,
    findRoomAtTile,
    getActiveRoomsForParticles,
    getAvailableIngots,
    getMiningTickSeconds,
    getIdleWorkers,
    getNetOreProductionRate,
    getSelectedRoom,
    getRoomActivity,
    getRoomStorageAmount,
    getRoomStorageCapacity,
    getSmeltingProductionRate,
    getStorageTotals,
    getTotalWorkers,
    getWorkerCapacity,
    getMiningYieldForRoom,
    processProductionTick,
    recruitWorkerInBarracks,
    sellRoom,
    spendIngots,
    unassignWorkerFromRoom,
    validateRoomSale,
    validateRoomPlacement
} from "./state.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const roomList = document.getElementById("room-list");
const ingotIcon = document.getElementById("ingot-icon");
const oreIcon = document.getElementById("ore-icon");
const resourceCount = document.getElementById("resource-count");
const oreCount = document.getElementById("ore-count");
const workerCount = document.getElementById("worker-count");
const status = document.getElementById("status");
const roomPopup = document.getElementById("room-popup");
const popupRoomName = document.getElementById("popup-room-name");
const popupRoomMeta = document.getElementById("popup-room-meta");
const popupWorkerSlots = document.getElementById("popup-worker-slots");
const popupMinus = document.getElementById("popup-minus");
const popupPlus = document.getElementById("popup-plus");
const popupSell = document.getElementById("popup-sell");
const state = createState();
let popupPosition = { x: 0, y: 0 };
const RECRUIT_COST = 15;

canvas.width = MAP_WIDTH;
canvas.height = MAP_HEIGHT;

function setStatus(message, isError = false) {
    status.replaceChildren();
    if (typeof message === "string") {
        status.textContent = message;
    } else if (message) {
        status.append(message);
    }
    status.style.color = isError ? "var(--invalid)" : "var(--muted)";
}

function createStatusMessage(parts) {
    const fragment = document.createDocumentFragment();
    for (const part of parts) {
        if (typeof part === "string") {
            fragment.append(part);
            continue;
        }

        if (part?.nodeType) {
            fragment.append(part);
        }
    }

    return fragment;
}

function renderHudIcons() {
    paintResourceIconCanvas(ingotIcon, "ingots");
    paintResourceIconCanvas(oreIcon, "ore");
}

function updateHud() {
    const oreRate = getNetOreProductionRate(state.placedRooms, state.veins);
    const ingotRate = getSmeltingProductionRate(state.placedRooms);
    const storageTotals = getStorageTotals(state.placedRooms);
    resourceCount.textContent = `${storageTotals.ingots}/${storageTotals.ingotsMax} (+${ingotRate})`;
    oreCount.textContent = `${storageTotals.ore}/${storageTotals.oreMax} (${oreRate >= 0 ? "+" : ""}${oreRate})`;
    workerCount.textContent = `Workers Idle: ${getIdleWorkers(state.placedRooms)}/${getTotalWorkers(state.placedRooms)} • Housing ${getWorkerCapacity(state.placedRooms)}`;
}

function handleRoomSelect(roomId) {
    state.selectedRoomId = roomId;
    const room = getSelectedRoom(state);
    setStatus(createStatusMessage([
        `Selected: ${room.name} (cost `,
        createInlineResourceToken("ingots", room.cost),
        "). Click the canvas to place."
    ]));
    refresh();
}

function clearSelection() {
    state.selectedRoomId = null;
    state.hoverTile = null;
    setStatus("Selection cleared. Choose a room from the sidebar.", false);
    refresh();
}

function closeRoomPopup() {
    state.selectedRoomInstanceId = null;
    roomPopup.classList.add("hidden");
}

function renderPopupSlots(room) {
    popupWorkerSlots.innerHTML = "";
    for (let i = 0; i < (room.staffSlots || 0); i += 1) {
        const slot = document.createElement("div");
        slot.className = `popup-slot${i < (room.assignedWorkers || 0) ? " filled" : ""}`;
        slot.innerHTML = '<div class="popup-slot-head"></div><div class="popup-slot-body"></div>';
        popupWorkerSlots.append(slot);
    }
}

function updateRoomPopup(room) {
    state.selectedRoomInstanceId = room.instanceId;
    popupRoomName.textContent = room.name;
    popupRoomMeta.replaceChildren();
    renderPopupSlots(room);
    const saleValidation = validateRoomSale(room, state.placedRooms);

    if (room.id === "barracks") {
        popupRoomMeta.textContent = `Housing: ${room.occupiedWorkers || 0}/${room.workerCapacity}`;
        popupPlus.replaceChildren("Recruit Worker - ", createInlineResourceToken("ingots", RECRUIT_COST, 12));
        popupMinus.classList.add("hidden");
        popupPlus.disabled = room.occupiedWorkers >= room.workerCapacity || getAvailableIngots(state.placedRooms) < RECRUIT_COST;
    } else if (room.id === "mining-room") {
        const activity = getRoomActivity(room, state.placedRooms, state.veins);
        popupRoomMeta.append(
            createInlineResourceToken("ore", `${getRoomStorageAmount(room)}/${getRoomStorageCapacity(room)}`, 12),
            ` • Yield: +${getMiningYieldForRoom(room, state.veins)} per worker / tick • ${activity.label}`
        );
        popupPlus.textContent = "+";
        popupMinus.classList.remove("hidden");
        popupPlus.disabled = !room.staffSlots || room.assignedWorkers >= room.staffSlots || getIdleWorkers(state.placedRooms) <= 0;
        popupMinus.disabled = !room.staffSlots || room.assignedWorkers <= 0;
    } else if (room.id === "smelter") {
        const activity = getRoomActivity(room, state.placedRooms, state.veins);
        popupRoomMeta.append(
            createInlineResourceToken("ingots", `${getRoomStorageAmount(room)}/${getRoomStorageCapacity(room)}`, 12),
            " • Converts ",
            createInlineResourceToken("ore", SMELTER_RATE_PER_WORKER, 12),
            " to ",
            createInlineResourceToken("ingots", SMELTER_RATE_PER_WORKER, 12),
            ` per worker / tick • ${activity.label}`
        );
        popupPlus.textContent = "+";
        popupMinus.classList.remove("hidden");
        popupPlus.disabled = !room.staffSlots || room.assignedWorkers >= room.staffSlots || getIdleWorkers(state.placedRooms) <= 0;
        popupMinus.disabled = !room.staffSlots || room.assignedWorkers <= 0;
    } else {
        popupPlus.textContent = "+";
        popupMinus.classList.remove("hidden");
        popupPlus.disabled = !room.staffSlots || room.assignedWorkers >= room.staffSlots || getIdleWorkers(state.placedRooms) <= 0;
        popupMinus.disabled = !room.staffSlots || room.assignedWorkers <= 0;
    }

    if (saleValidation.ok) {
        popupSell.replaceChildren("Sell for ", createInlineResourceToken("ingots", saleValidation.refund, 12));
    } else {
        popupSell.textContent = "Cannot sell";
    }
    popupSell.disabled = !saleValidation.ok;
    popupSell.title = saleValidation.ok ? "" : saleValidation.reason;

    roomPopup.style.left = `${popupPosition.x}px`;
    roomPopup.style.top = `${popupPosition.y}px`;
    roomPopup.classList.toggle("hidden", false);
}

function openRoomPopup(room, event) {
    popupPosition = { x: event.offsetX + 28, y: event.offsetY + 28 };
    updateRoomPopup(room);
}

function refresh() {
    renderSidebar(roomList, state, handleRoomSelect);
    updateHud();
    drawScene(ctx, canvas, state);
    if (state.selectedRoomInstanceId !== null) {
        const room = state.placedRooms.find((item) => item.instanceId === state.selectedRoomInstanceId);
        if (room) {
            updateRoomPopup(room);
        }
    }
}

function refreshHudAndSidebar() {
    renderSidebar(roomList, state, handleRoomSelect);
    updateHud();
    drawScene(ctx, canvas, state);
    if (state.selectedRoomInstanceId !== null) {
        const room = state.placedRooms.find((item) => item.instanceId === state.selectedRoomInstanceId);
        if (room) {
            updateRoomPopup(room);
        }
    }
}

function getTilePosition(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
        x: Math.floor(((event.clientX - rect.left) * scaleX) / TILE_SIZE),
        y: Math.floor(((event.clientY - rect.top) * scaleY) / TILE_SIZE)
    };
}

canvas.addEventListener("mousemove", (event) => {
    state.hoverTile = getTilePosition(event);
    drawScene(ctx, canvas, state);
});

canvas.addEventListener("mouseleave", () => {
    state.hoverTile = null;
    drawScene(ctx, canvas, state);
});

canvas.addEventListener("click", (event) => {
    const tile = getTilePosition(event);
    const clickedRoom = findRoomAtTile(state.placedRooms, tile.x, tile.y);
    if (clickedRoom) {
        openRoomPopup(clickedRoom, event);
        drawScene(ctx, canvas, state);
        return;
    }

    closeRoomPopup();
    const room = getSelectedRoom(state);
    if (!room) {
        setStatus("Select a room from the sidebar before placing.", true);
        drawScene(ctx, canvas, state);
        return;
    }

    const candidate = {
        ...room,
        instanceId: state.nextRoomInstanceId,
        assignedWorkers: 0,
        occupiedWorkers: 0,
        sellable: true,
        storedOre: 0,
        storedIngots: 0,
        x: tile.x,
        y: tile.y
    };

    if (getAvailableIngots(state.placedRooms) < room.cost) {
        setStatus(createStatusMessage([
            `Not enough for ${room.name}. Need `,
            createInlineResourceToken("ingots", room.cost),
            "."
        ]), true);
        drawScene(ctx, canvas, state);
        return;
    }

    const placement = validateRoomPlacement(candidate, state.placedRooms, state.veins);
    if (!placement.ok) {
        setStatus(placement.reason, true);
        drawScene(ctx, canvas, state);
        return;
    }

    if (!spendIngots(state.placedRooms, room.cost)) {
        setStatus(createStatusMessage([
            `Not enough for ${room.name}. Need `,
            createInlineResourceToken("ingots", room.cost),
            "."
        ]), true);
        drawScene(ctx, canvas, state);
        return;
    }

    state.placedRooms.push(candidate);
    state.nextRoomInstanceId += 1;
    setStatus(createStatusMessage([
        `Placed ${candidate.name} for `,
        createInlineResourceToken("ingots", room.cost),
        ` at ${candidate.x}, ${candidate.y}.`
    ]));
    refresh();
});

popupPlus.addEventListener("click", (event) => {
    event.stopPropagation();
    const room = state.placedRooms.find((item) => item.instanceId === state.selectedRoomInstanceId);
    if (!room) {
        return;
    }

    const changed = room.id === "barracks"
        ? recruitWorkerInBarracks(state, state.selectedRoomInstanceId, RECRUIT_COST)
        : assignWorkerToRoom(state, state.selectedRoomInstanceId);

    if (changed) {
        updateRoomPopup(room);
        refresh();
    }
});

popupMinus.addEventListener("click", (event) => {
    event.stopPropagation();
    if (unassignWorkerFromRoom(state, state.selectedRoomInstanceId)) {
        const room = state.placedRooms.find((item) => item.instanceId === state.selectedRoomInstanceId);
        if (room) {
            updateRoomPopup(room);
        }
        refresh();
    }
});

popupSell.addEventListener("click", (event) => {
    event.stopPropagation();
    const result = sellRoom(state, state.selectedRoomInstanceId);
    if (!result.ok) {
        setStatus(result.reason, true);
        refresh();
        return;
    }

    closeRoomPopup();
    setStatus(createStatusMessage([
        `Sold ${result.room.name} for `,
        createInlineResourceToken("ingots", result.refund),
        "."
    ]));
    refresh();
});

document.addEventListener("click", (event) => {
    if (!roomPopup.classList.contains("hidden") && !roomPopup.contains(event.target) && event.target !== canvas) {
        closeRoomPopup();
    }
});

window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") {
        return;
    }

    if (!roomPopup.classList.contains("hidden")) {
        closeRoomPopup();
        drawScene(ctx, canvas, state);
        return;
    }

    if (state.selectedRoomId !== null) {
        clearSelection();
    }
});

let lastFrameTime = performance.now();
let particleSpawnRemainder = 0;

function tick(now) {
    const deltaSeconds = (now - lastFrameTime) / 1000;
    lastFrameTime = now;
    let didTick = false;

    state.floatingTexts = state.floatingTexts
        .map((text) => ({
            ...text,
            life: text.life - deltaSeconds,
            offsetY: text.offsetY + deltaSeconds * 14
        }))
        .filter((text) => text.life > 0);

    state.activityParticles = state.activityParticles
        .map((particle) => ({
            ...particle,
            life: particle.life - deltaSeconds,
            x: particle.x + particle.velocityX * deltaSeconds,
            y: particle.y + particle.velocityY * deltaSeconds
        }))
        .filter((particle) => particle.life > 0);

    const activeRooms = getActiveRoomsForParticles(state.placedRooms, state.veins);
    particleSpawnRemainder += deltaSeconds * activeRooms.reduce(
        (sum, room) => sum + (room.id === "mining-room" ? 4.5 : 2),
        0
    );
    while (particleSpawnRemainder >= 1 && activeRooms.length > 0) {
        particleSpawnRemainder -= 1;
        const room = activeRooms[Math.floor(Math.random() * activeRooms.length)];
        const miningParticle = room.id === "mining-room";
        const color = miningParticle ? "rgba(232, 214, 142, 0.9)" : "rgba(247, 148, 68, 0.72)";
        state.activityParticles.push({
            x: (room.x + (miningParticle ? 0.35 : 0.6) + Math.random() * Math.max(0.9, room.width - (miningParticle ? 0.7 : 1.2))) * TILE_SIZE,
            y: (room.y + room.height - (miningParticle ? 1.1 : 0.8) - Math.random() * (miningParticle ? 0.9 : 0.5)) * TILE_SIZE,
            velocityX: (Math.random() - 0.5) * (miningParticle ? 9 : 6),
            velocityY: -(miningParticle ? 18 + Math.random() * 12 : 10 + Math.random() * 8),
            radius: miningParticle ? 2.2 + Math.random() * 1.9 : 1.5 + Math.random() * 1.5,
            color,
            life: miningParticle ? 1 + Math.random() * 0.7 : 0.8 + Math.random() * 0.5,
            maxLife: miningParticle ? 1.7 : 1.3
        });
    }

    if (activeRooms.length > 0) {
        state.miningTickTimer += deltaSeconds;
        if (state.miningTickTimer >= getMiningTickSeconds()) {
            state.miningTickTimer -= getMiningTickSeconds();
            const tickEvents = processProductionTick(state);
            didTick = tickEvents.length > 0;
            state.floatingTexts.push(
                ...tickEvents.map((event) => ({
                    amount: event.amount,
                    resourceType: event.resourceType,
                    x: event.room.x,
                    y: event.room.y,
                    width: event.room.width,
                    life: 1.2,
                    maxLife: 1.2,
                    offsetY: 0
                }))
            );
        }
    } else {
        state.miningTickTimer = 0;
    }

    if (didTick) {
        refreshHudAndSidebar();
    } else if (state.floatingTexts.length > 0 || state.activityParticles.length > 0) {
        updateHud();
        drawScene(ctx, canvas, state);
    }

    window.requestAnimationFrame(tick);
}

renderHudIcons();
refresh();
window.requestAnimationFrame(tick);
