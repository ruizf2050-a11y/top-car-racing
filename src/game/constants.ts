export const FPS = 60;
export const STEP = 1 / FPS;
export const WIDTH = 1024;
export const HEIGHT = 768;
export const ROAD_WIDTH = 2000;
export const SEGMENT_LENGTH = 200;
export const RUMBLE_LENGTH = 3;
export const LANES = 3;
export const DRAW_DISTANCE = 300;
export const FIELD_OF_VIEW = 100;
export const CAMERA_HEIGHT = 1000;
export const CAMERA_DEPTH = 1 / Math.tan((FIELD_OF_VIEW / 2) * Math.PI / 180);

export const MAX_SPEED = SEGMENT_LENGTH / STEP; // 12000
export const ACCEL = MAX_SPEED / 5;
export const BREAKING = -MAX_SPEED;
export const DECEL = -MAX_SPEED / 5;
export const OFF_ROAD_DECEL = -MAX_SPEED / 2;
export const OFF_ROAD_LIMIT = MAX_SPEED / 4;
export const CENTRIFUGAL = 0.3;
export const MAX_FUEL = 100;
export const FUEL_CONSUMPTION = 0.01; // reduced from 0.05
export const NITRO_BOOST = MAX_SPEED * 1.5;
export const NITRO_DURATION = 2 * FPS;
export const RACE_DURATION = 60; // 60 seconds

export const COLORS = {
  SKY: '#72D7EE',
  TREE: '#005108',
  FOG: '#005108',
  LIGHT: { road: '#6B6B6B', grass: '#10AA10', rumble: '#555555', lane: '#CCCCCC' },
  DARK:  { road: '#696969', grass: '#009A00', rumble: '#BBBBBB' },
  START: { road: 'white', grass: 'white', rumble: 'white' },
  FINISH: { road: 'black', grass: 'black', rumble: 'black' },
  PIT:   { road: '#333333', grass: '#10AA10', rumble: '#FFD700' }
};
