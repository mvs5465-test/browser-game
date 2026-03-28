import { MAP_HEIGHT, MAP_WIDTH, TILE_SIZE } from "./config.js";
import { drawScene, renderSidebar } from "./render.js";
import {
    assignWorkerToRoom,
    countPlacedRoomsById,
    createState,
    findRoomAtTile,
    getMiningProductionRate,
    getMiningRooms,
    getMiningTickPayout,
    getMiningTickSeconds,
    getIdleWorkers,
    getSelectedRoom,
    getTotalWorkers,
    getMiningYieldForRoom,
    getWorkerCapacity,
    recruitWorkerInBarracks,
    sellRoom,
    unassignWorkerFromRoom,
    validateRoomSale,
    validateRoomPlacement
} from "./state.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const roomList = document.getElementById("room-list");
const resourceCount = document.getElementById("resource-count");
const productionRate = document.getElementById("production-rate");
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
    status.textContent = message;
    status.style.color = isError ? "var(--invalid)" : "var(--muted)";
}

function formatResources(value) {
    return value % 1 === 0 ? String(value) : value.toFixed(1);
}

function updateHud() {
    const rate = getMiningProductionRate(state.placedRooms, state.veins);
    resourceCount.textContent = formatResources(Math.max(0, Number(state.resources.toFixed(1))));
    workerCount.textContent = `Workers Idle: ${getIdleWorkers(state.placedRooms)}/${getTotalWorkers(state.placedRooms)}`;
    if (rate > 0) {
        productionRate.textContent = `Income: +${rate} every ${getMiningTickSeconds()}s`;
        return;
    }

    productionRate.textContent =
        countPlacedRoomsById(state.placedRooms, "mining-room") > 0
            ? `Income: +0 every ${getMiningTickSeconds()}s (assign workers)`
            : `Income: +0 every ${getMiningTickSeconds()}s`;
}

function handleRoomSelect(roomId) {
    state.selectedRoomId = roomId;
    const room = getSelectedRoom(state);
    setStatus(`Selected: ${room.name} (cost ${room.cost}). Click the canvas to place.`);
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
    popupRoomMeta.textContent = "";
    renderPopupSlots(room);
    const saleValidation = validateRoomSale(room, state.placedRooms);

    if (room.id === "barracks") {
        popupRoomMeta.textContent = `Housing: ${room.occupiedWorkers || 0}/${room.workerCapacity}`;
        popupPlus.textContent = `Recruit Worker - ${RECRUIT_COST} resources`;
        popupMinus.classList.add("hidden");
        popupPlus.disabled = room.occupiedWorkers >= room.workerCapacity || state.resources < RECRUIT_COST;
    } else if (room.id === "mining-room") {
        popupRoomMeta.textContent = `Yield: +${getMiningYieldForRoom(room, state.veins)} per worker / tick`;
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

    popupSell.textContent = saleValidation.ok
        ? `Sell for ${saleValidation.refund}`
        : "Cannot sell";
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
        sellable: true,
        x: tile.x,
        y: tile.y
    };

    if (state.resources < room.cost) {
        setStatus(`Not enough resources for ${room.name}. Need ${room.cost}.`, true);
        drawScene(ctx, canvas, state);
        return;
    }

    const placement = validateRoomPlacement(candidate, state.placedRooms, state.veins);
    if (!placement.ok) {
        setStatus(placement.reason, true);
        drawScene(ctx, canvas, state);
        return;
    }

    state.placedRooms.push(candidate);
    state.nextRoomInstanceId += 1;
    state.resources -= room.cost;
    setStatus(`Placed ${candidate.name} for ${room.cost} resources at ${candidate.x}, ${candidate.y}.`);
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
    setStatus(`Sold ${result.room.name} for ${result.refund} resources.`);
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

function tick(now) {
    const deltaSeconds = (now - lastFrameTime) / 1000;
    lastFrameTime = now;
    let didPayout = false;

    state.floatingTexts = state.floatingTexts
        .map((text) => ({
            ...text,
            life: text.life - deltaSeconds,
            offsetY: text.offsetY + deltaSeconds * 14
        }))
        .filter((text) => text.life > 0);

    const miningPayout = getMiningTickPayout(state.placedRooms, state.veins);
    if (miningPayout > 0) {
        state.miningTickTimer += deltaSeconds;
        if (state.miningTickTimer >= getMiningTickSeconds()) {
            state.miningTickTimer -= getMiningTickSeconds();
            state.resources += miningPayout;
            didPayout = true;
            state.floatingTexts.push(
                ...getMiningRooms(state.placedRooms).map((room) => ({
                    label: `+${room.assignedWorkers >= room.staffSlots
                        ? getMiningYieldForRoom(room, state.veins) * 2
                        : getMiningYieldForRoom(room, state.veins)}`,
                    x: room.x,
                    y: room.y,
                    width: room.width,
                    life: 1.2,
                    maxLife: 1.2,
                    offsetY: 0
                }))
            );
        }
    } else {
        state.miningTickTimer = 0;
    }

    if (didPayout) {
        refreshHudAndSidebar();
    } else if (state.floatingTexts.length > 0) {
        updateHud();
        drawScene(ctx, canvas, state);
    }

    window.requestAnimationFrame(tick);
}

refresh();
window.requestAnimationFrame(tick);
