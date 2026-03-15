export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export interface PointScreen {
  x: number;
  y: number;
  w: number;
  scale: number;
}

export interface Segment {
  index: number;
  p1: { world: Point3D; camera: Point3D; screen: PointScreen };
  p2: { world: Point3D; camera: Point3D; screen: PointScreen };
  curve: number;
  color: { road: string; grass: string; rumble: string; lane?: string };
  sprites: Sprite[];
  cars: Car[];
  isPitStop?: boolean;
}

export interface Sprite {
  source: any; // Image or descriptor
  offset: number; // -1 to 1 (left to right)
}

export interface Car {
  offset: number;
  z: number;
  speed: number;
  percent: number;
  sprite: any;
}

export interface GameState {
  position: number;
  speed: number;
  playerX: number;
  playerZ: number;
  lap: number; // Keep it for compatibility if needed, or just leave it
  fuel: number;
  nitro: number;
  nitroActive: number;
  segments: Segment[];
  cars: Car[];
  trackLength: number;
  isGameOver: boolean;
  message: string;
  timeLeft: number;
  landscape: number;
  distance: number;
}
