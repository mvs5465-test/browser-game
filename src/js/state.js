import {
    ENTRANCE_ROOM,
    GRASS_ROW,
    MAP_COLS,
    MAP_HEIGHT,
    MAP_ROWS,
    MAP_WIDTH,
    MINING_TICK_SECONDS,
    ROOM_TYPES,
    STARTING_RESOURCES,
    TILE_SIZE
} from "./config.js";

const STAIRCASE_TEMPLATE = ROOM_TYPES.find((room) => room.id === "staircase");
const BARRACKS_TEMPLATE = ROOM_TYPES.find((room) => room.id === "barracks");
const MINING_TEMPLATE = ROOM_TYPES.find((room) => room.id === "mining-room");

function createPlacedRoom(template, x, y, instanceId, assignedWorkers = 0, occupiedWorkers = 0, sellable = false) {
    return {
        ...template,
        x,
        y,
        instanceId,
        assignedWorkers,
        occupiedWorkers,
        sellable
    };
}

function veinKey(x, y) {
    return `${x},${y}`;
}

function createVein(id, tiles) {
    return {
        id,
        tiles,
        nuggetCount: tiles.length
    };
}

function createBootstrapBase() {
    let instanceId = 1;
    const entrance = createPlacedRoom(
        ENTRANCE_ROOM,
        Math.floor((MAP_COLS - ENTRANCE_ROOM.width) / 2),
        GRASS_ROW - ENTRANCE_ROOM.height,
        instanceId
    );
    instanceId += 1;

    const upperStaircase = createPlacedRoom(
        STAIRCASE_TEMPLATE,
        entrance.x + 1,
        entrance.y + entrance.height,
        instanceId
    );
    instanceId += 1;

    const lowerStaircase = createPlacedRoom(
        STAIRCASE_TEMPLATE,
        upperStaircase.x,
        upperStaircase.y + upperStaircase.height,
        instanceId
    );
    instanceId += 1;

    const miningRoom = createPlacedRoom(
        MINING_TEMPLATE,
        lowerStaircase.x - MINING_TEMPLATE.width,
        lowerStaircase.y,
        instanceId,
        1
    );
    instanceId += 1;

    const barracks = createPlacedRoom(
        BARRACKS_TEMPLATE,
        lowerStaircase.x + lowerStaircase.width,
        miningRoom.y + (MINING_TEMPLATE.height - BARRACKS_TEMPLATE.height),
        instanceId,
        0,
        1
    );
    instanceId += 1;

    return {
        placedRooms: [entrance, upperStaircase, lowerStaircase, barracks, miningRoom],
        starterVein: createStarterVein(entrance, miningRoom),
        nextRoomInstanceId: instanceId
    };
}

function createStarterVein(entrance, miningRoom) {
    const starterVeinTiles = [];
    for (let x = miningRoom.x; x < miningRoom.x + miningRoom.width; x += 1) {
        for (let y = miningRoom.y; y < miningRoom.y + miningRoom.height; y += 1) {
            starterVeinTiles.push(veinKey(x, y));
        }
    }

    const vein = createVein("starter-vein", starterVeinTiles);
    vein.nuggetCount = 5;
    return vein;
}

export function createState() {
    const bootstrapBase = createBootstrapBase();
    const veins = createResourceVeins(bootstrapBase);
    return {
        selectedRoomId: null,
        selectedRoomInstanceId: null,
        hoverTile: null,
        placedRooms: bootstrapBase.placedRooms,
        veins,
        veinTiles: veins.flatMap((vein) => vein.tiles),
        resources: STARTING_RESOURCES,
        miningTickTimer: MINING_TICK_SECONDS,
        floatingTexts: [],
        nextRoomInstanceId: bootstrapBase.nextRoomInstanceId
    };
}

export function getSelectedRoom(state) {
    return ROOM_TYPES.find((room) => room.id === state.selectedRoomId);
}

export function countPlacedRoomsById(placedRooms, roomId) {
    return placedRooms.filter((room) => room.id === roomId).length;
}

export function getTotalWorkers(placedRooms) {
    return placedRooms.reduce((sum, room) => sum + (room.occupiedWorkers || 0), 0);
}

export function getWorkerCapacity(placedRooms) {
    return placedRooms.reduce((sum, room) => sum + (room.workerCapacity || 0), 0);
}

export function getAssignedWorkers(placedRooms) {
    return placedRooms.reduce((sum, room) => sum + (room.assignedWorkers || 0), 0);
}

export function getIdleWorkers(placedRooms) {
    return getTotalWorkers(placedRooms) - getAssignedWorkers(placedRooms);
}

export function getVeinAtTile(x, y, veins) {
    return veins.find((vein) => vein.tiles.includes(veinKey(x, y))) || null;
}

export function getMiningYieldForRoom(room, veins) {
    if (room.id !== "mining-room") {
        return 0;
    }

    const coveredTiles = new Set();
    for (let x = room.x; x < room.x + room.width; x += 1) {
        for (let y = room.y; y < room.y + room.height; y += 1) {
            if (getVeinAtTile(x, y, veins)) {
                coveredTiles.add(veinKey(x, y));
            }
        }
    }

    return coveredTiles.size;
}

export function getMiningProductionRate(placedRooms, veins) {
    return placedRooms
        .filter((room) => room.id === "mining-room")
        .reduce((sum, room) => {
            const assigned = room.assignedWorkers || 0;
            const baseYield = getMiningYieldForRoom(room, veins);
            if (assigned <= 0) {
                return sum;
            }

            if (assigned >= room.staffSlots) {
                return sum + baseYield * 2;
            }

            return sum + baseYield;
        }, 0);
}

export function getMiningRooms(placedRooms) {
    return placedRooms.filter((room) => room.id === "mining-room" && (room.assignedWorkers || 0) > 0);
}

export function getMiningTickPayout(placedRooms, veins) {
    return getMiningProductionRate(placedRooms, veins);
}

export function getMiningTickSeconds() {
    return MINING_TICK_SECONDS;
}

export function findRoomAtTile(placedRooms, x, y) {
    return placedRooms.find(
        (room) => x >= room.x && x < room.x + room.width && y >= room.y && y < room.y + room.height
    ) || null;
}

export function assignWorkerToRoom(state, roomInstanceId) {
    if (getIdleWorkers(state.placedRooms) <= 0) {
        return false;
    }

    const room = state.placedRooms.find((item) => item.instanceId === roomInstanceId);
    if (!room || !room.staffSlots || room.assignedWorkers >= room.staffSlots) {
        return false;
    }

    room.assignedWorkers += 1;
    return true;
}

export function unassignWorkerFromRoom(state, roomInstanceId) {
    const room = state.placedRooms.find((item) => item.instanceId === roomInstanceId);
    if (!room || !room.staffSlots || room.assignedWorkers <= 0) {
        return false;
    }

    room.assignedWorkers -= 1;
    return true;
}

export function recruitWorkerInBarracks(state, roomInstanceId, recruitCost) {
    const room = state.placedRooms.find((item) => item.instanceId === roomInstanceId);
    if (!room || room.id !== "barracks" || room.occupiedWorkers >= room.workerCapacity || state.resources < recruitCost) {
        return false;
    }

    room.occupiedWorkers += 1;
    state.resources -= recruitCost;
    return true;
}

function rectsOverlap(a, b) {
    return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
    );
}

function getRoomBottom(room) {
    return room.y + room.height;
}

function isStaircase(room) {
    return room.id === "staircase";
}

function getStaircasePortBottoms(room) {
    return [room.y + 2, room.y + room.height];
}

function sharesVerticalEdge(a, b) {
    return a.x + a.width === b.x || b.x + b.width === a.x;
}

function hasVerticalOverlap(a, b) {
    return a.y < b.y + b.height && a.y + a.height > b.y;
}

function sharesHorizontalEdge(a, b) {
    return a.y + a.height === b.y || b.y + b.height === a.y;
}

function isValidHorizontalConnection(a, b) {
    if (!sharesVerticalEdge(a, b) || !hasVerticalOverlap(a, b)) {
        return false;
    }

    if (!isStaircase(a) && !isStaircase(b)) {
        return getRoomBottom(a) === getRoomBottom(b);
    }

    if (isStaircase(a) && isStaircase(b)) {
        return false;
    }

    const staircase = isStaircase(a) ? a : b;
    const room = isStaircase(a) ? b : a;
    return getStaircasePortBottoms(staircase).includes(getRoomBottom(room));
}

function isValidStaircaseConnection(a, b) {
    if (!sharesHorizontalEdge(a, b)) {
        return false;
    }

    if (isStaircase(a) && isStaircase(b)) {
        return a.x === b.x && a.width === b.width;
    }

    const staircase = isStaircase(a) ? a : b;
    const room = isStaircase(a) ? b : a;
    return room.x <= staircase.x && room.x + room.width >= staircase.x + staircase.width;
}

function createVeinCluster(originX, originY, size, occupiedTiles) {
    const cluster = new Set([veinKey(originX, originY)]);
    const frontier = [{ x: originX, y: originY }];

    while (cluster.size < size && frontier.length > 0) {
        const seed = frontier[Math.floor(Math.random() * frontier.length)];
        const directions = [
            { x: 1, y: 0 },
            { x: -1, y: 0 },
            { x: 0, y: 1 },
            { x: 0, y: -1 }
        ];

        for (let i = directions.length - 1; i > 0; i -= 1) {
            const swapIndex = Math.floor(Math.random() * (i + 1));
            [directions[i], directions[swapIndex]] = [directions[swapIndex], directions[i]];
        }

        let expanded = false;

        for (const direction of directions) {
            const nextX = seed.x + direction.x;
            const nextY = seed.y + direction.y;
            const key = veinKey(nextX, nextY);

            if (
                nextX < 1 ||
                nextX >= MAP_COLS - 1 ||
                nextY <= GRASS_ROW + 2 ||
                nextY >= MAP_ROWS - 1 ||
                cluster.has(key) ||
                occupiedTiles.has(key)
            ) {
                continue;
            }

            cluster.add(key);
            frontier.push({ x: nextX, y: nextY });
            expanded = true;
            break;
        }

        if (!expanded) {
            frontier.splice(frontier.indexOf(seed), 1);
        }
    }

    return cluster;
}

function addRoomTilesToOccupied(placedRooms, occupiedTiles) {
    for (const room of placedRooms) {
        for (let x = room.x; x < room.x + room.width; x += 1) {
            for (let y = room.y; y < room.y + room.height; y += 1) {
                occupiedTiles.add(veinKey(x, y));
            }
        }
    }
}

function createResourceVeins(bootstrapBase) {
    const occupiedTiles = new Set(bootstrapBase.starterVein.tiles);
    const veins = [bootstrapBase.starterVein];
    const clusterCount = 2 + Math.floor(Math.random() * 2);
    const starterMiningRoom = bootstrapBase.placedRooms.find((room) => room.id === "mining-room");

    addRoomTilesToOccupied(bootstrapBase.placedRooms, occupiedTiles);

    for (let i = 0; i < clusterCount; i += 1) {
        let attempts = 0;

        while (attempts < 40) {
            attempts += 1;

            const originX = 4 + Math.floor(Math.random() * (MAP_COLS - 8));
            const originY = GRASS_ROW + 4 + Math.floor(Math.random() * Math.max(1, MAP_ROWS - GRASS_ROW - 8));
            const key = veinKey(originX, originY);
            const awayFromStarter = Math.abs(originX - starterMiningRoom.x) >= 8 || Math.abs(originY - starterMiningRoom.y) >= 6;

            if (occupiedTiles.has(key) || !awayFromStarter) {
                continue;
            }

            const cluster = createVeinCluster(originX, originY, 6 + Math.floor(Math.random() * 7), occupiedTiles);
            if (cluster.size === 0) {
                continue;
            }

            cluster.forEach((tileKey) => occupiedTiles.add(tileKey));
            veins.push(createVein(`random-vein-${i}-${attempts}`, [...cluster]));
            break;
        }
    }

    return veins;
}

function roomTouchesVein(candidate, veins) {
    for (let x = candidate.x; x < candidate.x + candidate.width; x += 1) {
        for (let y = candidate.y; y < candidate.y + candidate.height; y += 1) {
            if (getVeinAtTile(x, y, veins)) {
                return true;
            }
        }
    }

    return false;
}

function roomsAreConnected(a, b) {
    return isValidHorizontalConnection(a, b) || isValidStaircaseConnection(a, b);
}

function getConnectedRoomInstanceIds(placedRooms, startInstanceId) {
    const visited = new Set();
    const queue = [startInstanceId];

    while (queue.length > 0) {
        const currentId = queue.shift();
        if (visited.has(currentId)) {
            continue;
        }

        visited.add(currentId);
        const currentRoom = placedRooms.find((room) => room.instanceId === currentId);
        if (!currentRoom) {
            continue;
        }

        for (const room of placedRooms) {
            if (room.instanceId === currentId || visited.has(room.instanceId)) {
                continue;
            }

            if (roomsAreConnected(currentRoom, room)) {
                queue.push(room.instanceId);
            }
        }
    }

    return visited;
}

export function validateRoomSale(roomToSell, placedRooms) {
    if (!roomToSell) {
        return { ok: false, reason: "Room could not be found." };
    }

    if (!roomToSell.sellable) {
        return { ok: false, reason: "Starting rooms cannot be sold." };
    }

    if (roomToSell.id === "entrance") {
        return { ok: false, reason: "The Entrance cannot be sold." };
    }

    const remainingRooms = placedRooms.filter((room) => room.instanceId !== roomToSell.instanceId);
    const entrance = remainingRooms.find((room) => room.id === "entrance");
    if (!entrance) {
        return { ok: false, reason: "The bunker must keep an Entrance." };
    }

    const connectedRoomIds = getConnectedRoomInstanceIds(remainingRooms, entrance.instanceId);
    if (connectedRoomIds.size !== remainingRooms.length) {
        return {
            ok: false,
            reason: "Cannot sell this room because it would orphan part of the bunker."
        };
    }

    const totalWorkersAfterSale = getTotalWorkers(remainingRooms);
    const assignedWorkersAfterSale = getAssignedWorkers(remainingRooms);
    if (assignedWorkersAfterSale > totalWorkersAfterSale) {
        return {
            ok: false,
            reason: "Cannot sell this room because too many workers would remain assigned."
        };
    }

    const capacityAfterSale = getWorkerCapacity(remainingRooms);
    if (totalWorkersAfterSale > capacityAfterSale) {
        return {
            ok: false,
            reason: "Cannot sell this Barracks because it would remove required housing capacity."
        };
    }

    return { ok: true, refund: Math.floor(roomToSell.cost / 2) };
}

export function sellRoom(state, roomInstanceId) {
    const room = state.placedRooms.find((item) => item.instanceId === roomInstanceId);
    const validation = validateRoomSale(room, state.placedRooms);
    if (!validation.ok) {
        return validation;
    }

    state.placedRooms = state.placedRooms.filter((item) => item.instanceId !== roomInstanceId);
    state.resources += validation.refund;
    return {
        ok: true,
        refund: validation.refund,
        room
    };
}

export function validateRoomPlacement(candidate, placedRooms, veins = []) {
    if (
        candidate.x < 0 ||
        candidate.y < 0 ||
        candidate.x + candidate.width > MAP_WIDTH / TILE_SIZE ||
        candidate.y + candidate.height > MAP_HEIGHT / TILE_SIZE
    ) {
        return { ok: false, reason: "Room must stay within the map bounds." };
    }

    if (placedRooms.some((room) => rectsOverlap(candidate, room))) {
        return { ok: false, reason: "Room cannot overlap an existing room." };
    }

    const validHorizontalConnections = placedRooms.filter((room) => isValidHorizontalConnection(candidate, room));
    const validVerticalConnections = placedRooms.filter((room) => isValidStaircaseConnection(candidate, room));

    if (validHorizontalConnections.length === 0 && validVerticalConnections.length === 0) {
        const sideTouches = placedRooms.filter((room) => sharesVerticalEdge(candidate, room) && hasVerticalOverlap(candidate, room));
        if (
            sideTouches.some((room) => {
                if (!isStaircase(candidate) && !isStaircase(room)) {
                    return getRoomBottom(candidate) !== getRoomBottom(room);
                }

                if (isStaircase(candidate) && isStaircase(room)) {
                    return true;
                }

                const staircase = isStaircase(candidate) ? candidate : room;
                const nonStair = isStaircase(candidate) ? room : candidate;
                return !getStaircasePortBottoms(staircase).includes(getRoomBottom(nonStair));
            })
        ) {
            return {
                ok: false,
                reason: "Side connections must align to the same floor, or to a staircase's top or bottom landing."
            };
        }

        const verticalTouches = placedRooms.filter((room) => sharesHorizontalEdge(candidate, room));
        if (verticalTouches.some((room) => !isStaircase(candidate) && !isStaircase(room))) {
            return { ok: false, reason: "Vertical connections are only allowed through a Staircase." };
        }

        if (verticalTouches.some((room) => (isStaircase(candidate) || isStaircase(room)) && !isValidStaircaseConnection(candidate, room))) {
            return {
                ok: false,
                reason: "Rooms connecting to a Staircase must sit flush across its full 2-tile port."
            };
        }

        return { ok: false, reason: "Room must connect to the bunker in a valid position." };
    }

    if (candidate.id === "mining-room" && !roomTouchesVein(candidate, veins)) {
        return { ok: false, reason: "Mining Room must be placed on top of an ore vein." };
    }

    return { ok: true };
}

export function canPlaceRoom(candidate, placedRooms, veins = []) {
    return validateRoomPlacement(candidate, placedRooms, veins).ok;
}
