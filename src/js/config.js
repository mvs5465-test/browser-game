export const TILE_SIZE = 16;
export const MAP_WIDTH = 1024;
export const MAP_HEIGHT = 640;
export const MAP_COLS = MAP_WIDTH / TILE_SIZE;
export const MAP_ROWS = MAP_HEIGHT / TILE_SIZE;
export const SKY_ROWS = Math.floor(MAP_ROWS * 0.2);
export const GRASS_ROW = SKY_ROWS;
export const STARTING_RESOURCES = 20;
export const MINING_RATE_PER_ROOM = 2;
export const MINING_TICK_SECONDS = 10;

export const ENTRANCE_ROOM = {
    id: "entrance",
    name: "Entrance",
    width: 4,
    height: 2,
    color: "#c89b56",
    cost: 0
};

export const ROOM_TYPES = [
    { id: "corridor", name: "Corridor", width: 4, height: 2, color: "#8c7b6b", cost: 2, staffSlots: 0, workerCapacity: 0 },
    { id: "staircase", name: "Staircase", width: 2, height: 4, color: "#7f6f61", cost: 4, staffSlots: 0, workerCapacity: 0 },
    { id: "barracks", name: "Barracks", width: 5, height: 3, color: "#5f7f92", cost: 50, staffSlots: 0, workerCapacity: 4 },
    { id: "mining-room", name: "Mining Room", width: 4, height: 4, color: "#8c5a2e", cost: 25, staffSlots: 2, workerCapacity: 0 }
];
