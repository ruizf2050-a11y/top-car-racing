import {
  FPS, STEP, WIDTH, HEIGHT, ROAD_WIDTH, SEGMENT_LENGTH, RUMBLE_LENGTH,
  LANES, DRAW_DISTANCE, CAMERA_HEIGHT, CAMERA_DEPTH, MAX_SPEED, ACCEL,
  BREAKING, DECEL, OFF_ROAD_DECEL, OFF_ROAD_LIMIT, CENTRIFUGAL, MAX_FUEL,
  FUEL_CONSUMPTION, NITRO_BOOST, NITRO_DURATION, COLORS, RACE_DURATION
} from './constants';
import { Segment, Car, GameState, Sprite } from './types';

export class GameEngine {
  state: GameState;
  keys: { [key: string]: boolean } = {};
  
  constructor() {
    this.state = this.getInitialState();
    this.resetRoad();
    this.resetCars();
  }

  getInitialState(): GameState {
    return {
      position: 0,
      speed: 0,
      playerX: 0,
      playerZ: CAMERA_HEIGHT * CAMERA_DEPTH,
      lap: 1,
      fuel: MAX_FUEL,
      nitro: 3,
      nitroActive: 0,
      segments: [],
      cars: [],
      trackLength: 0,
      isGameOver: false,
      message: '',
      timeLeft: RACE_DURATION,
      landscape: Math.floor(Math.random() * 4),
      distance: 0
    };
  }

  reset() {
    this.state = this.getInitialState();
    this.resetRoad();
    this.resetCars();
  }

  handleKeyDown(e: KeyboardEvent) {
    this.keys[e.code] = true;
    if (e.code === 'Space' && this.state.nitro > 0 && this.state.nitroActive <= 0 && this.state.fuel > 0) {
      this.state.nitro--;
      this.state.nitroActive = NITRO_DURATION;
    }
  }

  handleKeyUp(e: KeyboardEvent) {
    this.keys[e.code] = false;
  }

  update(dt: number) {
    if (this.state.isGameOver) return;

    const { state } = this;
    const playerSegment = this.findSegment(state.position + state.playerZ);
    const speedPercent = state.speed / MAX_SPEED;
    const dx = dt * 2 * speedPercent; // at top speed, should be able to cross from left to right (-1 to 1) in 1 second

    // Nitro
    if (state.nitroActive > 0) {
      state.nitroActive--;
    }

    // Physics
    const currentMaxSpeed = state.nitroActive > 0 ? NITRO_BOOST : MAX_SPEED;
    
    // Fuel consumption
    if (state.speed > 0) {
      state.fuel -= FUEL_CONSUMPTION * speedPercent;
      if (state.fuel <= 0) {
        state.fuel = 0;
        state.message = 'Out of Fuel!';
        state.isGameOver = true;
      }
    }

    // Pit stop logic
    if (playerSegment.isPitStop && state.playerX > 1.0 && state.speed < MAX_SPEED / 2) {
      state.fuel = Math.min(MAX_FUEL, state.fuel + 1);
    }

    // Time logic
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.message = 'Time Up!';
      state.isGameOver = true;
    }

    const moveDist = dt * state.speed;
    state.position = this.increase(state.position, moveDist, state.trackLength);
    state.distance += moveDist;

    if (this.keys['ArrowLeft'] || this.keys['KeyA']) {
      state.playerX = state.playerX - dx;
    } else if (this.keys['ArrowRight'] || this.keys['KeyD']) {
      state.playerX = state.playerX + dx;
    }

    state.playerX = state.playerX - (dx * speedPercent * playerSegment.curve * CENTRIFUGAL);

    if (this.keys['ArrowUp'] || this.keys['KeyW']) {
      state.speed = this.accelerate(state.speed, ACCEL, dt);
    } else if (this.keys['ArrowDown'] || this.keys['KeyS']) {
      state.speed = this.accelerate(state.speed, BREAKING, dt);
    } else {
      state.speed = this.accelerate(state.speed, DECEL, dt);
    }

    if ((state.playerX < -1 || state.playerX > 1) && state.speed > OFF_ROAD_LIMIT) {
      state.speed = this.accelerate(state.speed, OFF_ROAD_DECEL, dt);
    }

    state.playerX = Math.max(-2, Math.min(2, state.playerX)); // Limit off-road excursion
    state.speed = Math.max(0, Math.min(currentMaxSpeed, state.speed)); // Limit speed

    // Check collision with cars
    for (let i = 0; i < playerSegment.cars.length; i++) {
      const car = playerSegment.cars[i];
      if (state.speed > car.speed && this.overlap(state.playerX, 0.4, car.offset, car.sprite.width, 0.8)) {
        state.speed = car.speed * (car.speed / state.speed);
        state.position = this.increase(state.position, -100, state.trackLength);
      }
    }

    this.updateCars(dt, playerSegment, state.playerX);
    
    // Loop track
    if (state.position > state.trackLength) {
      state.position -= state.trackLength;
      state.lap++;
    }
  }

  updateCars(dt: number, playerSegment: Segment, playerW: number) {
    const { state } = this;
    for (let n = 0; n < state.cars.length; n++) {
      const car = state.cars[n];
      const oldSegment = this.findSegment(car.z);
      car.offset = car.offset + this.updateCarOffset(car, oldSegment, playerSegment, playerW);
      car.z = this.increase(car.z, dt * car.speed, state.trackLength);
      car.percent = (car.z % SEGMENT_LENGTH) / SEGMENT_LENGTH; // useful for interpolation
      const newSegment = this.findSegment(car.z);
      if (oldSegment !== newSegment) {
        oldSegment.cars = oldSegment.cars.filter(c => c !== car);
        newSegment.cars.push(car);
      }
    }
  }

  updateCarOffset(car: Car, carSegment: Segment, playerSegment: Segment, playerW: number) {
    let dir = Math.sign(car.offset) || 1;
    const lookahead = 20;
    
    // Simple collision avoidance
    if ((carSegment.index - playerSegment.index) > 0 && (carSegment.index - playerSegment.index) < lookahead) {
      if (car.speed > this.state.speed && this.overlap(car.offset, car.sprite.width, playerW, 0.4)) {
        if (playerW > 0.5) dir = -1;
        else if (playerW < -0.5) dir = 1;
        else dir = (car.offset > playerW ? 1 : -1);
        return dir * 1/lookahead * (car.speed - this.state.speed)/MAX_SPEED; // avoid player
      }
    }
    
    for (let i = 1; i < lookahead; i++) {
      const segment = this.state.segments[(carSegment.index + i) % this.state.segments.length];
      if (segment.cars.length > 0) {
        const otherCar = segment.cars[0];
        if (car.speed > otherCar.speed && this.overlap(car.offset, car.sprite.width, otherCar.offset, otherCar.sprite.width)) {
          return dir * 1/i * (car.speed - otherCar.speed)/MAX_SPEED;
        }
      }
    }
    
    // Return to center of lane
    if (car.offset < -0.8) return 0.01;
    if (car.offset > 0.8) return -0.01;
    return 0;
  }

  overlap(x1: number, w1: number, x2: number, w2: number, percent = 1) {
    const half = (percent || 1) / 2;
    const min1 = x1 - (w1 * half);
    const max1 = x1 + (w1 * half);
    const min2 = x2 - (w2 * half);
    const max2 = x2 + (w2 * half);
    return !((max1 < min2) || (min1 > max2));
  }

  accelerate(v: number, accel: number, dt: number) {
    return v + (accel * dt);
  }

  increase(start: number, increment: number, max: number) {
    let result = start + increment;
    while (result >= max) result -= max;
    while (result < 0) result += max;
    return result;
  }

  findSegment(z: number) {
    return this.state.segments[Math.floor(z / SEGMENT_LENGTH) % this.state.segments.length];
  }

  // --- Track Generation ---
  addSegment(curve: number, y: number, isPitStop: boolean = false) {
    const n = this.state.segments.length;
    this.state.segments.push({
      index: n,
      p1: { world: { x: 0, y: this.lastY(), z: n * SEGMENT_LENGTH }, camera: { x: 0, y: 0, z: 0 }, screen: { x: 0, y: 0, w: 0, scale: 0 } },
      p2: { world: { x: 0, y: y, z: (n + 1) * SEGMENT_LENGTH }, camera: { x: 0, y: 0, z: 0 }, screen: { x: 0, y: 0, w: 0, scale: 0 } },
      curve: curve,
      color: Math.floor(n / RUMBLE_LENGTH) % 2 ? COLORS.DARK : COLORS.LIGHT,
      sprites: [],
      cars: [],
      isPitStop
    });
  }

  lastY() {
    return (this.state.segments.length === 0) ? 0 : this.state.segments[this.state.segments.length - 1].p2.world.y;
  }

  addRoad(enter: number, hold: number, leave: number, curve: number, y: number) {
    const startY = this.lastY();
    const endY = startY + (Math.floor(y) * SEGMENT_LENGTH);
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) this.addSegment(this.easeIn(0, curve, n / enter), this.easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) this.addSegment(curve, this.easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) this.addSegment(this.easeInOut(curve, 0, n / leave), this.easeInOut(startY, endY, (enter + hold + n) / total));
  }

  addStraight(num: number) { this.addRoad(num, num, num, 0, 0); }
  addCurve(num: number, curve: number) { this.addRoad(num, num, num, curve, 0); }
  addHill(num: number, height: number) { this.addRoad(num, num, num, 0, height); }

  easeIn(a: number, b: number, percent: number) { return a + (b - a) * Math.pow(percent, 2); }
  easeInOut(a: number, b: number, percent: number) { return a + (b - a) * ((-Math.cos(percent * Math.PI) / 2) + 0.5); }

  resetRoad() {
    this.state.segments = [];
    this.addStraight(200);
    this.addCurve(200, 2); // Right
    this.addStraight(100);
    this.addCurve(200, -2); // Left
    this.addHill(200, 40); // Uphill
    this.addCurve(200, 3);
    this.addHill(200, -40); // Downhill
    this.addStraight(300);
    
    // Add pit stop area
    for (let i = 0; i < 200; i++) {
      this.addSegment(0, this.lastY(), true);
    }
    
    this.addStraight(200);
    
    // Start/Finish line
    this.state.segments[this.findSegment(CAMERA_HEIGHT * CAMERA_DEPTH).index + 2].color = COLORS.START;
    this.state.segments[this.findSegment(CAMERA_HEIGHT * CAMERA_DEPTH).index + 3].color = COLORS.START;
    for (let n = 0; n < RUMBLE_LENGTH; n++) {
      this.state.segments[this.state.segments.length - 1 - n].color = COLORS.FINISH;
    }

    this.state.trackLength = this.state.segments.length * SEGMENT_LENGTH;
  }

  resetCars() {
    this.state.cars = [];
    for (let n = 0; n < 20; n++) {
      const offset = (Math.random() * 2 - 1) * 0.8;
      const z = Math.floor(Math.random() * this.state.segments.length) * SEGMENT_LENGTH;
      const speed = MAX_SPEED / 4 + Math.random() * MAX_SPEED / 2;
      const car = { offset, z, speed, percent: 0, sprite: { width: 0.3 } };
      const segment = this.findSegment(car.z);
      segment.cars.push(car);
      this.state.cars.push(car);
    }
  }
}
