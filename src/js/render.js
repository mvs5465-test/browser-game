import { GRASS_ROW, MAP_HEIGHT, MAP_WIDTH, ROOM_TYPES, SKY_ROWS, TILE_SIZE } from "./config.js";
import { canPlaceRoom, getSelectedRoom } from "./state.js";

export function renderSidebar(roomList, state, onSelectRoom) {
    roomList.innerHTML = "";

    for (const room of ROOM_TYPES) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "room-button";
        const unaffordable = state.resources < room.cost;
        if (state.resources < room.cost) {
            button.classList.add("unaffordable");
        }

        if (room.id === state.selectedRoomId) {
            button.classList.add("selected");
        }

        button.innerHTML = `
            <span class="room-title">${room.name}</span>
            <span class="room-meta">${room.width}x${room.height} tiles • Cost ${room.cost}${unaffordable ? " • Cannot afford" : ""}</span>
        `;

        button.addEventListener("click", () => onSelectRoom(room.id));
        roomList.append(button);
    }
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
        default:
            break;
    }

    delete ctx.__roomOccupiedWorkers;
}

function drawRoom(ctx, room, alpha = 1) {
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
    drawHeaderDots(ctx, room, px, py, pw);
    drawRoomArt(ctx, room, px, py, pw, ph);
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
    const valid = state.resources >= room.cost && canPlaceRoom(preview, state.placedRooms, state.veins);

    ctx.save();
    ctx.fillStyle = valid ? "rgba(93, 180, 104, 0.28)" : "rgba(214, 111, 92, 0.34)";
    ctx.fillRect(
        preview.x * TILE_SIZE,
        preview.y * TILE_SIZE,
        preview.width * TILE_SIZE,
        preview.height * TILE_SIZE
    );
    ctx.restore();

    drawRoom(ctx, preview, 0.6);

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
        const px = (text.x + text.width / 2) * TILE_SIZE;
        const py = text.y * TILE_SIZE - text.offsetY;

        ctx.save();
        ctx.globalAlpha = text.life / text.maxLife;
        ctx.fillStyle = "#ffe38a";
        ctx.font = "bold 18px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(text.label, px, py);
        ctx.restore();
    }
}

export function drawScene(ctx, canvas, state) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBackground(ctx, state.veinTiles);
    drawGrid(ctx, canvas);
    state.placedRooms.forEach((room) => drawRoom(ctx, room));
    drawPreview(ctx, state);
    drawFloatingTexts(ctx, state);
}
