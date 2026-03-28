import { GRASS_ROW, MAP_HEIGHT, MAP_WIDTH, ROOM_TYPES, SKY_ROWS, TILE_SIZE } from "./config.js";
import { canPlaceRoom, getAvailableIngots, getRoomActivity, getRoomStorageAmount, getRoomStorageCapacity, getSelectedRoom } from "./state.js";

export function renderSidebar(roomList, state, onSelectRoom) {
    roomList.innerHTML = "";

    for (const room of ROOM_TYPES) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "room-button";
        const availableIngots = getAvailableIngots(state.placedRooms);
        const unaffordable = availableIngots < room.cost;
        if (unaffordable) {
            button.classList.add("unaffordable");
        }

        if (room.id === state.selectedRoomId) {
            button.classList.add("selected");
        }

        const titleRow = document.createElement("span");
        titleRow.className = "room-title-row";

        const title = document.createElement("span");
        title.className = "room-title";
        title.textContent = room.name;

        const cost = document.createElement("span");
        cost.className = "room-cost";
        cost.append(createInlineResourceToken("ingots", room.cost, 12));

        titleRow.append(title, cost);

        const meta = document.createElement("span");
        meta.className = "room-meta";
        meta.textContent = room.description;
        if (unaffordable) {
            const warning = document.createElement("em");
            warning.className = "room-warning";
            warning.textContent = "Cannot afford";
            meta.append(" • ", warning);
        }

        button.append(titleRow, meta);

        button.addEventListener("click", () => onSelectRoom(room.id));
        roomList.append(button);
    }
}

export function drawResourceIcon(ctx, resourceType, x, y, size = 16) {
    if (!ctx) {
        return;
    }

    const scale = size / 16;

    ctx.save();
    ctx.translate(x, y);

    if (resourceType === "ore") {
        ctx.fillStyle = "#d8b84f";
        ctx.fillRect(2 * scale, 8 * scale, 6 * scale, 5 * scale);
        ctx.fillRect(6 * scale, 4 * scale, 5 * scale, 6 * scale);
        ctx.fillRect(9 * scale, 8 * scale, 4 * scale, 4 * scale);
        ctx.fillStyle = "rgba(255, 241, 179, 0.75)";
        ctx.fillRect(4 * scale, 6 * scale, 2 * scale, 2 * scale);
        ctx.fillRect(8 * scale, 6 * scale, 2 * scale, 2 * scale);
        ctx.fillRect(10 * scale, 9 * scale, 1.5 * scale, 1.5 * scale);
        ctx.strokeStyle = "rgba(110, 79, 28, 0.75)";
        ctx.lineWidth = Math.max(1, scale);
        ctx.strokeRect(2.5 * scale, 8.5 * scale, 5 * scale, 4 * scale);
        ctx.strokeRect(6.5 * scale, 4.5 * scale, 4 * scale, 5 * scale);
        ctx.strokeRect(9.5 * scale, 8.5 * scale, 3 * scale, 3 * scale);
    } else if (resourceType === "ingots") {
        ctx.fillStyle = "#d8b84f";
        ctx.fillRect(2 * scale, 6 * scale, 12 * scale, 7 * scale);
        ctx.fillStyle = "rgba(255, 241, 179, 0.9)";
        ctx.fillRect(2 * scale, 6 * scale, 12 * scale, 2 * scale);
        ctx.fillStyle = "rgba(186, 141, 54, 0.9)";
        ctx.fillRect(3 * scale, 11 * scale, 10 * scale, 1.5 * scale);
        ctx.strokeStyle = "rgba(110, 79, 28, 0.7)";
        ctx.lineWidth = Math.max(1, scale);
        ctx.strokeRect(2.5 * scale, 6.5 * scale, 11 * scale, 6 * scale);
    }

    ctx.restore();
}

export function paintResourceIconCanvas(canvas, resourceType) {
    const iconCtx = canvas?.getContext("2d");
    if (!iconCtx) {
        return;
    }

    iconCtx.clearRect(0, 0, canvas.width, canvas.height);
    drawResourceIcon(iconCtx, resourceType, 0, 0, Math.min(canvas.width, canvas.height));
}

export function createResourceIconCanvas(resourceType, size = 16, className = "inline-resource-icon") {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    canvas.className = className;
    canvas.setAttribute("aria-hidden", "true");
    paintResourceIconCanvas(canvas, resourceType);
    return canvas;
}

export function createInlineResourceToken(resourceType, value, size = 14) {
    const token = document.createElement("span");
    token.className = "inline-resource-token";
    token.append(createResourceIconCanvas(resourceType, size));
    token.append(document.createTextNode(String(value)));
    return token;
}

function drawWorkerSilhouette(ctx, x, y, filled) {
    ctx.save();
    ctx.globalAlpha = filled ? 0.72 : 0.22;
    ctx.fillStyle = filled ? "rgba(67, 54, 47, 0.95)" : "rgba(67, 54, 47, 0.9)";
    ctx.beginPath();
    ctx.arc(x + 3, y + 3, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x, y + 7, 6, 8);
    ctx.restore();
}

function drawHeaderDots(ctx, room, px, py, pw) {
    const slotCount = room.staffSlots || room.workerCapacity || 0;
    if (!slotCount) {
        return;
    }

    const filledCount = room.staffSlots ? (room.assignedWorkers || 0) : (room.occupiedWorkers || 0);
    const providerDots = room.workerCapacity > 0 && room.staffSlots === 0;
    const dotRadius = 3;
    const dotGap = 10;
    const totalWidth = (slotCount - 1) * dotGap;
    const startX = px + pw - totalWidth - 10;
    const centerY = py + TILE_SIZE / 2;

    for (let i = 0; i < slotCount; i += 1) {
        ctx.beginPath();
        ctx.arc(startX + i * dotGap, centerY, dotRadius, 0, Math.PI * 2);
        ctx.fillStyle = providerDots
            ? (i < filledCount ? "rgba(245, 242, 236, 0.85)" : "rgba(245, 242, 236, 0.28)")
            : (i < filledCount ? "rgba(59, 38, 21, 0.72)" : "rgba(59, 38, 21, 0.2)");
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = providerDots ? "rgba(245, 242, 236, 0.55)" : "rgba(59, 38, 21, 0.45)";
        ctx.stroke();
    }
}

function drawBackground(ctx, veinTiles) {
    const skyHeight = SKY_ROWS * TILE_SIZE;
    const grassY = GRASS_ROW * TILE_SIZE;

    ctx.fillStyle = "#71b7ff";
    ctx.fillRect(0, 0, MAP_WIDTH, skyHeight);

    ctx.fillStyle = "#5da13a";
    ctx.fillRect(0, grassY, MAP_WIDTH, TILE_SIZE);

    ctx.fillStyle = "#6e4d31";
    ctx.fillRect(0, grassY + TILE_SIZE, MAP_WIDTH, MAP_HEIGHT - grassY - TILE_SIZE);

    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.fillRect(0, 0, MAP_WIDTH, skyHeight * 0.45);

    for (let y = grassY + TILE_SIZE; y < MAP_HEIGHT; y += TILE_SIZE) {
        ctx.fillStyle = y % (TILE_SIZE * 2) === 0 ? "rgba(0, 0, 0, 0.05)" : "rgba(255, 255, 255, 0.025)";
        ctx.fillRect(0, y, MAP_WIDTH, TILE_SIZE);
    }

    for (const tileKey of veinTiles) {
        const [tileX, tileY] = tileKey.split(",").map(Number);
        const px = tileX * TILE_SIZE;
        const py = tileY * TILE_SIZE;

        ctx.fillStyle = "#d8b84f";
        ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        ctx.fillStyle = "rgba(255, 241, 179, 0.45)";
        ctx.fillRect(px + 4, py + 4, TILE_SIZE - 9, TILE_SIZE - 9);
    }
}

function drawGrid(ctx, canvas) {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
    ctx.lineWidth = 1;

    for (let x = 0; x <= canvas.width; x += TILE_SIZE) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, canvas.height);
        ctx.stroke();
    }

    for (let y = 0; y <= canvas.height; y += TILE_SIZE) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(canvas.width, y + 0.5);
        ctx.stroke();
    }
}

function getRoomArtBounds(px, py, pw, ph) {
    return {
        x: px + 4,
        y: py + TILE_SIZE + 4,
        width: Math.max(0, pw - 8),
        height: Math.max(0, ph - TILE_SIZE - 8)
    };
}

function drawMiningArt(ctx, bounds) {
    if (bounds.width < 12 || bounds.height < 12) {
        return;
    }

    const floorY = bounds.y + bounds.height - 6;
    ctx.fillStyle = "rgba(65, 48, 35, 0.6)";
    ctx.fillRect(bounds.x + 2, floorY - 2, 8, 5);
    ctx.fillRect(bounds.x + bounds.width - 12, floorY - 3, 7, 6);
    if (bounds.width > 26) {
        ctx.fillRect(bounds.x + bounds.width * 0.35, floorY - 1, 6, 4);
    }

    const cartTopY = bounds.y + bounds.height * 0.3;
    const cartBottomY = cartTopY + bounds.height * 0.3;
    const cartLeft = bounds.x + bounds.width * 0.28;
    const cartRight = bounds.x + bounds.width * 0.72;
    const cartInnerLeft = cartLeft + bounds.width * 0.08;
    const cartInnerRight = cartRight - bounds.width * 0.08;

    ctx.fillStyle = "rgba(86, 66, 48, 0.82)";
    ctx.beginPath();
    ctx.moveTo(cartLeft, cartTopY);
    ctx.lineTo(cartRight, cartTopY);
    ctx.lineTo(cartInnerRight, cartBottomY);
    ctx.lineTo(cartInnerLeft, cartBottomY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(58, 43, 31, 0.82)";
    const wheelY = cartBottomY + 4;
    ctx.beginPath();
    ctx.arc(cartInnerLeft + 4, wheelY, 3, 0, Math.PI * 2);
    ctx.arc(cartInnerRight - 4, wheelY, 3, 0, Math.PI * 2);
    ctx.fill();
}

function drawBarracksArt(ctx, bounds) {
    if (bounds.width < 18 || bounds.height < 10) {
        return;
    }

    const bunkWidth = Math.max(10, bounds.width * 0.36);
    const bunkHeight = 4;
    const gap = Math.max(4, bounds.width * 0.08);
    const startX = bounds.x + (bounds.width - bunkWidth * 2 - gap) / 2;
    const baseY = bounds.y + bounds.height * 0.25;

    ctx.fillStyle = "rgba(219, 229, 239, 0.34)";
    for (let i = 0; i < 2; i += 1) {
        const bunkX = startX + i * (bunkWidth + gap);
        for (let bunk = 0; bunk < 2; bunk += 1) {
            const occupied = i * 2 + bunk < (ctx.__roomOccupiedWorkers || 0);
            const bedY = baseY + bunk * (bunkHeight + 4);
            ctx.fillStyle = occupied ? "rgba(219, 229, 239, 0.48)" : "rgba(125, 135, 145, 0.2)";
            ctx.fillRect(bunkX, bedY, bunkWidth, bunkHeight);
            ctx.fillStyle = occupied ? "rgba(246, 241, 230, 0.52)" : "rgba(160, 160, 160, 0.16)";
            ctx.fillRect(bunkX + 1, bedY + 1, Math.max(3, bunkWidth * 0.25), bunkHeight - 2);
        }
    }
}

function drawCorridorArt(ctx, bounds) {
    if (bounds.width < 12 || bounds.height < 8) {
        return;
    }

    const pipeY1 = bounds.y + 3;
    const pipeY2 = pipeY1 + 5;
    ctx.strokeStyle = "rgba(70, 55, 43, 0.55)";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(bounds.x, pipeY1);
    ctx.lineTo(bounds.x + bounds.width, pipeY1);
    ctx.moveTo(bounds.x, pipeY2);
    ctx.lineTo(bounds.x + bounds.width, pipeY2);
    ctx.stroke();

    ctx.fillStyle = "rgba(92, 72, 58, 0.5)";
    const jointCount = Math.max(2, Math.floor(bounds.width / 18));
    for (let i = 0; i <= jointCount; i += 1) {
        const jointX = bounds.x + (bounds.width * i) / jointCount;
        ctx.beginPath();
        ctx.arc(jointX, pipeY1, 2, 0, Math.PI * 2);
        ctx.arc(jointX, pipeY2, 2, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawEntranceArt(ctx, bounds) {
    if (bounds.width < 12 || bounds.height < 10) {
        return;
    }

    const postWidth = 4;
    const frameHeight = bounds.height - 2;
    const leftX = bounds.x + bounds.width * 0.28;
    const rightX = bounds.x + bounds.width * 0.62;
    const topY = bounds.y + 1;

    ctx.fillStyle = "rgba(82, 58, 28, 0.7)";
    ctx.fillRect(leftX, topY + 3, postWidth, frameHeight - 3);
    ctx.fillRect(rightX, topY + 3, postWidth, frameHeight - 3);
    ctx.fillRect(leftX, topY, rightX - leftX + postWidth, 4);

    ctx.fillStyle = "rgba(210, 178, 127, 0.42)";
    ctx.fillRect(leftX + 2, topY + 5, rightX - leftX - 2, frameHeight - 6);
}

function drawSmelterArt(ctx, bounds) {
    if (bounds.width < 14 || bounds.height < 14) {
        return;
    }

    const furnaceWidth = bounds.width * 0.48;
    const furnaceHeight = bounds.height * 0.58;
    const furnaceX = bounds.x + (bounds.width - furnaceWidth) / 2;
    const furnaceY = bounds.y + bounds.height * 0.22;

    ctx.fillStyle = "rgba(88, 54, 43, 0.72)";
    ctx.fillRect(furnaceX, furnaceY, furnaceWidth, furnaceHeight);
    ctx.fillStyle = "rgba(230, 154, 92, 0.34)";
    ctx.fillRect(furnaceX + furnaceWidth * 0.22, furnaceY + furnaceHeight * 0.28, furnaceWidth * 0.56, furnaceHeight * 0.34);
    ctx.fillStyle = "rgba(109, 77, 64, 0.72)";
    ctx.fillRect(furnaceX + furnaceWidth * 0.72, furnaceY - 6, 5, 8);
    ctx.fillRect(furnaceX - 6, furnaceY + furnaceHeight - 5, furnaceWidth + 12, 4);
}

function drawRoomArt(ctx, room, px, py, pw, ph) {
    const bounds = getRoomArtBounds(px, py, pw, ph);
    ctx.__roomOccupiedWorkers = room.occupiedWorkers || 0;

    switch (room.id) {
        case "mining-room":
            drawMiningArt(ctx, bounds);
            break;
        case "barracks":
            drawBarracksArt(ctx, bounds);
            break;
        case "corridor":
            drawCorridorArt(ctx, bounds);
            break;
        case "entrance":
            drawEntranceArt(ctx, bounds);
            break;
        case "smelter":
            drawSmelterArt(ctx, bounds);
            break;
        default:
            break;
    }

    delete ctx.__roomOccupiedWorkers;
}

function drawStorageBar(ctx, room, px, py, pw, ph) {
    const capacity = getRoomStorageCapacity(room);
    if (!capacity) {
        return;
    }

    const amount = getRoomStorageAmount(room);
    const ratio = Math.max(0, Math.min(1, amount / capacity));
    const resourceType = room.outputResource === "ore" ? "ore" : "ingots";
    const iconSize = 12;
    const iconGap = 4;
    const barWidth = Math.max(18, pw - 14 - iconSize - iconGap);
    const barHeight = 6;
    const totalWidth = iconSize + iconGap + barWidth;
    const barX = px + (pw - totalWidth) / 2 + iconSize + iconGap;
    const barY = py + ph - 10;
    const iconX = barX - iconSize - iconGap;
    const iconY = barY - 3;

    ctx.fillStyle = "rgba(44, 30, 21, 0.35)";
    ctx.fillRect(barX, barY, barWidth, barHeight);
    ctx.fillStyle = "rgba(216, 184, 79, 0.9)";
    ctx.fillRect(barX + 1, barY + 1, Math.max(0, (barWidth - 2) * ratio), barHeight - 2);
    ctx.strokeStyle = "rgba(55, 37, 25, 0.45)";
    ctx.lineWidth = 1;
    ctx.strokeRect(barX + 0.5, barY + 0.5, barWidth - 1, barHeight - 1);
    drawResourceIcon(ctx, resourceType, iconX, iconY, iconSize);
}

function drawStatusLight(ctx, room, state, px, py, pw) {
    if (room.id === "entrance" || room.id === "staircase" || room.id === "corridor") {
        return;
    }

    const activity = getRoomActivity(room, state.placedRooms, state.veins);
    const color = activity.status === "active"
        ? "rgba(101, 212, 111, 0.95)"
        : activity.status === "starved"
            ? "rgba(237, 201, 92, 0.95)"
            : "rgba(228, 96, 84, 0.95)";
    const lightX = px + 9;
    const lightY = py + TILE_SIZE / 2;

    ctx.beginPath();
    ctx.arc(lightX, lightY, 4, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = "rgba(44, 25, 14, 0.55)";
    ctx.lineWidth = 1;
    ctx.stroke();
}

function drawOccupancyTint(ctx, room, px, py, pw, ph) {
    const hasWorkerState = room.staffSlots > 0 || room.workerCapacity > 0;
    if (!hasWorkerState) {
        return;
    }

    const occupiedCount = room.staffSlots > 0 ? (room.assignedWorkers || 0) : (room.occupiedWorkers || 0);
    if (occupiedCount > 0) {
        ctx.fillStyle = "rgba(255, 240, 200, 0.08)";
        ctx.fillRect(px + 2, py + 2, pw - 4, ph - 4);

        ctx.strokeStyle = "rgba(255, 232, 173, 0.38)";
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 2.5, py + 2.5, pw - 5, ph - 5);
        return;
    }

    ctx.fillStyle = "rgba(55, 44, 38, 0.16)";
    ctx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
}

function drawRoom(ctx, room, state, alpha = 1) {
    const px = room.x * TILE_SIZE;
    const py = room.y * TILE_SIZE;
    const pw = room.width * TILE_SIZE;
    const ph = room.height * TILE_SIZE;
    const underground = room.y >= GRASS_ROW + 1;
    const isEntrance = room.id === "entrance";
    const isStaircase = room.id === "staircase";

    ctx.save();
    ctx.globalAlpha = alpha;

    if (isEntrance) {
        const capHeight = TILE_SIZE * 1.25;
        const shaftX = px + pw / 2 - TILE_SIZE / 2;
        const shaftHeight = Math.max(ph - capHeight, TILE_SIZE);

        ctx.fillStyle = "#b48747";
        ctx.fillRect(px, py, pw, ph);
        ctx.fillStyle = "#d0a15b";
        ctx.fillRect(px, py, pw, capHeight);
        ctx.fillStyle = "#684b2f";
        ctx.fillRect(shaftX, py + capHeight, TILE_SIZE, shaftHeight);
        ctx.fillStyle = "#f1d19d";
        ctx.fillRect(px + TILE_SIZE * 0.4, py + TILE_SIZE * 0.35, pw - TILE_SIZE * 0.8, TILE_SIZE * 0.45);
        ctx.strokeStyle = "rgba(66, 42, 18, 0.95)";
    } else if (underground || isStaircase) {
        ctx.fillStyle = "#c2ab8a";
        ctx.fillRect(px, py, pw, ph);

        ctx.fillStyle = room.color;
        ctx.fillRect(px, py, pw, TILE_SIZE);

        if (isStaircase) {
            ctx.fillStyle = "#d8c6ad";
            for (let step = 0; step < room.height; step += 1) {
                const stepY = py + ph - (step + 1) * TILE_SIZE + 2;
                const stepWidth = Math.max(TILE_SIZE / 2, pw - step * (TILE_SIZE / 2) - 4);
                ctx.fillRect(px + 2, stepY, stepWidth, TILE_SIZE - 4);
            }
        }

        ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
        ctx.fillRect(px + TILE_SIZE / 2, py + TILE_SIZE * 1.4, pw - TILE_SIZE, ph - TILE_SIZE * 1.9);

        ctx.strokeStyle = "rgba(50, 31, 18, 0.95)";
    } else {
        ctx.fillStyle = room.color;
        ctx.fillRect(px, py, pw, ph);
        ctx.strokeStyle = "rgba(20, 12, 9, 0.85)";
    }

    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);

    ctx.globalAlpha = alpha;
    drawOccupancyTint(ctx, room, px, py, pw, ph);
    drawHeaderDots(ctx, room, px, py, pw);
    drawRoomArt(ctx, room, px, py, pw, ph);
    drawStorageBar(ctx, room, px, py, pw, ph);
    drawStatusLight(ctx, room, state, px, py, pw);
    ctx.restore();
}

function drawPreview(ctx, state) {
    if (!state.hoverTile) {
        return;
    }

    const room = getSelectedRoom(state);
    if (!room) {
        return;
    }

    const preview = {
        ...room,
        x: state.hoverTile.x,
        y: state.hoverTile.y
    };
    const valid = getAvailableIngots(state.placedRooms) >= room.cost && canPlaceRoom(preview, state.placedRooms, state.veins);

    ctx.save();
    ctx.fillStyle = valid ? "rgba(93, 180, 104, 0.28)" : "rgba(214, 111, 92, 0.34)";
    ctx.fillRect(
        preview.x * TILE_SIZE,
        preview.y * TILE_SIZE,
        preview.width * TILE_SIZE,
        preview.height * TILE_SIZE
    );
    ctx.restore();

    drawRoom(ctx, preview, state, 0.6);

    ctx.save();
    ctx.strokeStyle = valid ? "rgba(93, 220, 118, 0.98)" : "rgba(232, 95, 84, 0.98)";
    ctx.lineWidth = 2;
    ctx.strokeRect(
        preview.x * TILE_SIZE + 1,
        preview.y * TILE_SIZE + 1,
        preview.width * TILE_SIZE - 2,
        preview.height * TILE_SIZE - 2
    );
    ctx.restore();
}

function drawFloatingTexts(ctx, state) {
    for (const text of state.floatingTexts) {
        const label = `+${text.amount}`;
        const iconSize = 12;
        const iconGap = 4;
        const px = (text.x + text.width / 2) * TILE_SIZE;
        const py = text.y * TILE_SIZE - text.offsetY;

        ctx.save();
        ctx.globalAlpha = text.life / text.maxLife;
        ctx.fillStyle = "#ffe38a";
        ctx.font = "bold 18px Arial";
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        const labelWidth = ctx.measureText(label).width;
        const totalWidth = labelWidth + iconGap + iconSize;
        const startX = px - totalWidth / 2;
        ctx.fillText(label, startX, py);
        drawResourceIcon(ctx, text.resourceType, startX + labelWidth + iconGap, py - iconSize + 1, iconSize);
        ctx.restore();
    }
}

function drawActivityParticles(ctx, state) {
    for (const particle of state.activityParticles) {
        ctx.save();
        ctx.globalAlpha = particle.life / particle.maxLife;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        ctx.fillStyle = particle.color;
        ctx.fill();
        ctx.restore();
    }
}

export function drawScene(ctx, canvas, state) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBackground(ctx, state.veinTiles);
    drawGrid(ctx, canvas);
    state.placedRooms.forEach((room) => drawRoom(ctx, room, state));
    drawPreview(ctx, state);
    drawActivityParticles(ctx, state);
    drawFloatingTexts(ctx, state);
}
