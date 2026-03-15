import {
  WIDTH, HEIGHT, ROAD_WIDTH, LANES, DRAW_DISTANCE, CAMERA_HEIGHT, CAMERA_DEPTH, COLORS, SEGMENT_LENGTH, MAX_SPEED
} from './constants';
import { GameState, Segment, PointScreen } from './types';

export class Renderer {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;

  constructor(ctx: CanvasRenderingContext2D, width: number, height: number) {
    this.ctx = ctx;
    this.width = width;
    this.height = height;
  }

  getLandscapeColors(landscape: number) {
    switch (landscape) {
      case 1: // Night
        return { sky: '#0a0a2a', hill: '#111122', sun: '#eeeeee', grass1: '#0a0a1a', grass2: '#0d0d22' };
      case 2: // Sunset
        return { sky: '#ff7f50', hill: '#8b0000', sun: '#ff4500', grass1: '#4a1111', grass2: '#551515' };
      case 3: // Desert
        return { sky: '#87CEEB', hill: '#d2b48c', sun: '#ffee00', grass1: '#c2a47c', grass2: '#d2b48c' };
      default: // Day
        return { sky: '#87CEEB', hill: '#228B22', sun: '#ffee00', grass1: '#105510', grass2: '#116611' };
    }
  }

  drawBackground(ctx: CanvasRenderingContext2D, width: number, height: number, state: GameState, colors: any) {
    // Sky
    ctx.fillStyle = colors.sky;
    ctx.fillRect(0, 0, width, height / 2);

    // Sun/Moon
    ctx.fillStyle = colors.sun;
    ctx.beginPath();
    ctx.arc(width * 0.8, height * 0.2, 40, 0, Math.PI * 2);
    ctx.fill();

    // Hills
    const hillOffset = -(state.position * 0.05) % width;
    ctx.fillStyle = colors.hill;
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    for (let i = 0; i < width * 2; i += 100) {
      ctx.lineTo(i + hillOffset, height / 2 - Math.sin(i * 0.01) * 50 - 20);
    }
    ctx.lineTo(width, height / 2);
    ctx.fill();
    
    // Ground base
    ctx.fillStyle = colors.grass1;
    ctx.fillRect(0, height / 2, width, height / 2);
  }

  render(state: GameState) {
    const { ctx, width, height } = this;
    const baseSegment = state.segments[Math.floor(state.position / SEGMENT_LENGTH) % state.segments.length];
    const basePercent = (state.position % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const playerY = CAMERA_HEIGHT + this.interpolate(baseSegment.p1.world.y, baseSegment.p2.world.y, basePercent);
    let maxy = height;

    let x = 0;
    let dx = -(baseSegment.curve * basePercent);

    const colors = this.getLandscapeColors(state.landscape);
    this.drawBackground(ctx, width, height, state, colors);

    // Draw road segments
    for (let n = 0; n < DRAW_DISTANCE; n++) {
      const segment = state.segments[(baseSegment.index + n) % state.segments.length];
      segment.p1.camera.x = x - (state.playerX * ROAD_WIDTH);
      segment.p1.camera.y = segment.p1.world.y - playerY;
      segment.p1.camera.z = segment.p1.world.z - state.position - (segment.index < baseSegment.index ? state.trackLength : 0);
      segment.p2.camera.x = x + dx - (state.playerX * ROAD_WIDTH);
      segment.p2.camera.y = segment.p2.world.y - playerY;
      segment.p2.camera.z = segment.p2.world.z - state.position - (segment.index < baseSegment.index ? state.trackLength : 0);

      this.project(segment.p1, segment.p1.camera.x, segment.p1.camera.y, segment.p1.camera.z, width, height, ROAD_WIDTH);
      this.project(segment.p2, segment.p2.camera.x, segment.p2.camera.y, segment.p2.camera.z, width, height, ROAD_WIDTH);

      x = x + dx;
      dx = dx + segment.curve;

      if ((segment.p1.camera.z <= CAMERA_DEPTH) || (segment.p2.screen.y >= maxy) || (segment.p2.screen.y >= segment.p1.screen.y)) {
        continue;
      }
      
      // Override grass colors based on landscape
      const segmentColor = {
        ...segment.color,
        grass: (segment.index % 2 === 0) ? colors.grass1 : colors.grass2
      };

      this.drawSegment(ctx, width, LANES,
        segment.p1.screen.x, segment.p1.screen.y, segment.p1.screen.w,
        segment.p2.screen.x, segment.p2.screen.y, segment.p2.screen.w,
        segmentColor, segment.isPitStop
      );

      maxy = segment.p1.screen.y;
    }

    // Draw cars and sprites (back to front)
    for (let n = (DRAW_DISTANCE - 1); n > 0; n--) {
      const segment = state.segments[(baseSegment.index + n) % state.segments.length];
      
      for (let i = 0; i < segment.cars.length; i++) {
        const car = segment.cars[i];
        const spriteScale = segment.p1.screen.scale;
        const spriteX = segment.p1.screen.x + (spriteScale * car.offset * ROAD_WIDTH * width / 2);
        const spriteY = segment.p1.screen.y;
        this.drawSprite(ctx, width, height, spriteX, spriteY, spriteScale, car.offset > 0 ? '#ff0000' : '#0000ff');
      }
    }

    // Draw player car
    const bounce = (1.5 * Math.random() * state.speed / MAX_SPEED) * 10;
    this.drawPlayerCar(ctx, width, height, state, bounce);

    // Draw HUD
    this.drawHUD(ctx, state);
  }

  drawPlayerCar(ctx: CanvasRenderingContext2D, width: number, height: number, state: GameState, bounce: number) {
    const carX = width / 2;
    const carY = height - 50 - bounce;
    
    ctx.save();
    ctx.translate(carX, carY);
    
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-70, 0, 140, 20);
    
    // Tires
    ctx.fillStyle = '#111';
    ctx.fillRect(-75, -20, 30, 35); // Left rear
    ctx.fillRect(45, -20, 30, 35);  // Right rear
    
    // Main body (red)
    ctx.fillStyle = state.nitroActive > 0 ? '#00ffff' : '#ff0044';
    ctx.beginPath();
    ctx.moveTo(-65, -5);
    ctx.lineTo(-75, -35);
    ctx.lineTo(-55, -55);
    ctx.lineTo(55, -55);
    ctx.lineTo(75, -35);
    ctx.lineTo(65, -5);
    ctx.fill();
    
    // Cabin (dark)
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.moveTo(-45, -55);
    ctx.lineTo(-35, -90);
    ctx.lineTo(35, -90);
    ctx.lineTo(45, -55);
    ctx.fill();
    
    // Rear window
    ctx.fillStyle = '#88ccff';
    ctx.beginPath();
    ctx.moveTo(-40, -58);
    ctx.lineTo(-32, -85);
    ctx.lineTo(32, -85);
    ctx.lineTo(40, -58);
    ctx.fill();
    
    // Taillights
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(-60, -30, 30, 12);
    ctx.fillRect(30, -30, 30, 12);
    
    // License plate
    ctx.fillStyle = '#fff';
    ctx.fillRect(-15, -25, 30, 15);
    ctx.fillStyle = '#000';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TOP', 0, -13);
    ctx.textAlign = 'left';
    
    // Spoiler
    ctx.fillStyle = '#cc0000';
    ctx.fillRect(-70, -65, 140, 10);
    ctx.fillRect(-50, -65, 10, 15);
    ctx.fillRect(40, -65, 10, 15);
    
    // Exhaust pipes
    ctx.fillStyle = '#ccc';
    ctx.fillRect(-50, -5, 10, 10);
    ctx.fillRect(40, -5, 10, 10);
    
    // Nitro flames
    if (state.nitroActive > 0 || state.speed > MAX_SPEED * 0.95) {
        ctx.fillStyle = state.nitroActive > 0 ? '#00ffff' : '#ffaa00';
        ctx.beginPath();
        ctx.moveTo(-50, 5);
        ctx.lineTo(-45, 5 + Math.random() * 40);
        ctx.lineTo(-40, 5);
        ctx.fill();
        
        ctx.beginPath();
        ctx.moveTo(40, 5);
        ctx.lineTo(45, 5 + Math.random() * 40);
        ctx.lineTo(50, 5);
        ctx.fill();
    }
    
    ctx.restore();
  }

  drawSprite(ctx: CanvasRenderingContext2D, width: number, height: number, x: number, y: number, scale: number, color: string) {
    ctx.save();
    ctx.translate(x, y);
    
    // Scale to match player car size (approx 300 world units wide)
    const s = scale * width / 2 * 2.0; 
    ctx.scale(s, s);
    
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-70, 0, 140, 20);
    
    // Tires
    ctx.fillStyle = '#111';
    ctx.fillRect(-75, -20, 30, 35); // Left rear
    ctx.fillRect(45, -20, 30, 35);  // Right rear
    
    // Main body
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-65, -5);
    ctx.lineTo(-75, -35);
    ctx.lineTo(-55, -55);
    ctx.lineTo(55, -55);
    ctx.lineTo(75, -35);
    ctx.lineTo(65, -5);
    ctx.fill();
    
    // Cabin (dark)
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.moveTo(-45, -55);
    ctx.lineTo(-35, -90);
    ctx.lineTo(35, -90);
    ctx.lineTo(45, -55);
    ctx.fill();
    
    // Rear window
    ctx.fillStyle = '#88ccff';
    ctx.beginPath();
    ctx.moveTo(-40, -58);
    ctx.lineTo(-32, -85);
    ctx.lineTo(32, -85);
    ctx.lineTo(40, -58);
    ctx.fill();
    
    // Taillights
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(-60, -30, 30, 12);
    ctx.fillRect(30, -30, 30, 12);
    
    // Spoiler
    ctx.fillStyle = '#111';
    ctx.fillRect(-70, -65, 140, 10);
    ctx.fillRect(-50, -65, 10, 15);
    ctx.fillRect(40, -65, 10, 15);
    
    ctx.restore();
  }

  project(p: any, cameraX: number, cameraY: number, cameraZ: number, width: number, height: number, roadWidth: number) {
    p.camera.x = (cameraX || 0);
    p.camera.y = (cameraY || 0);
    p.camera.z = (cameraZ || 0);
    p.screen.scale = CAMERA_DEPTH / p.camera.z;
    p.screen.x = Math.round((width / 2) + (p.screen.scale * p.camera.x * width / 2));
    p.screen.y = Math.round((height / 2) - (p.screen.scale * p.camera.y * height / 2));
    p.screen.w = Math.round((p.screen.scale * roadWidth * width / 2));
  }

  drawSegment(ctx: CanvasRenderingContext2D, width: number, lanes: number, x1: number, y1: number, w1: number, x2: number, y2: number, w2: number, color: any, isPitStop?: boolean) {
    ctx.fillStyle = color.grass;
    ctx.fillRect(0, y2, width, y1 - y2);

    this.drawPolygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, color.road);

    const rumbleW1 = w1 / 5;
    const rumbleW2 = w2 / 5;
    this.drawPolygon(ctx, x1 - w1 - rumbleW1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - rumbleW2, y2, color.rumble);
    this.drawPolygon(ctx, x1 + w1 + rumbleW1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + rumbleW2, y2, color.rumble);

    if (color.lane) {
      const laneW1 = w1 * 2 / lanes;
      const laneW2 = w2 * 2 / lanes;
      let laneX1 = x1 - w1 + laneW1;
      let laneX2 = x2 - w2 + laneW2;
      for (let lane = 1; lane < lanes; laneX1 += laneW1, laneX2 += laneW2, lane++) {
        this.drawPolygon(ctx, laneX1 - w1 / 32, y1, laneX1 + w1 / 32, y1, laneX2 + w2 / 32, y2, laneX2 - w2 / 32, y2, color.lane);
      }
    }

    if (isPitStop) {
      // Draw pit stop area on the right side
      const pitW1 = w1 * 0.8;
      const pitW2 = w2 * 0.8;
      this.drawPolygon(ctx, x1 + w1, y1, x1 + w1 + pitW1, y1, x2 + w2 + pitW2, y2, x2 + w2, y2, '#333333');
      this.drawPolygon(ctx, x1 + w1 + pitW1, y1, x1 + w1 + pitW1 + rumbleW1, y1, x2 + w2 + pitW2 + rumbleW2, y2, x2 + w2 + pitW2, y2, '#FFD700');
    }
  }

  drawPolygon(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, x4: number, y4: number, color: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
  }

  interpolate(a: number, b: number, percent: number) {
    return a + (b - a) * percent;
  }

  drawHUD(ctx: CanvasRenderingContext2D, state: GameState) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(10, 10, 220, 170);
    
    ctx.fillStyle = '#fff';
    ctx.font = '20px "Courier New", monospace';
    ctx.fillText(`SPEED: ${Math.round(state.speed / 100)} MPH`, 20, 40);
    
    // Time
    ctx.fillStyle = state.timeLeft <= 10 ? '#ff4444' : '#fff';
    ctx.fillText(`TIME:  ${Math.ceil(state.timeLeft)}s`, 20, 70);
    
    // Distance
    ctx.fillStyle = '#fff';
    ctx.fillText(`DIST:  ${Math.floor(state.distance / 1000)}m`, 20, 100);

    // Nitro
    ctx.fillStyle = '#00ffff';
    ctx.fillText(`NITRO: ${state.nitro}`, 20, 130);

    // Fuel bar
    ctx.fillStyle = '#fff';
    ctx.fillText(`FUEL:`, 20, 160);
    ctx.fillStyle = '#333';
    ctx.fillRect(80, 145, 100, 15);
    ctx.fillStyle = state.fuel > 20 ? '#0f0' : '#f00';
    ctx.fillRect(80, 145, state.fuel, 15);

    if (state.isGameOver) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.fillStyle = state.message === 'Time Up!' ? '#ffff00' : '#ff0000';
      ctx.font = '40px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(state.message, this.width / 2, this.height / 2 - 20);
      
      ctx.fillStyle = '#fff';
      ctx.font = '25px "Courier New", monospace';
      ctx.fillText(`Distance: ${Math.floor(state.distance / 1000)}m`, this.width / 2, this.height / 2 + 20);
      
      ctx.font = '20px "Courier New", monospace';
      ctx.fillText('Press R to Restart', this.width / 2, this.height / 2 + 60);
      ctx.textAlign = 'left';
    }
    
    if (state.nitroActive > 0) {
      ctx.fillStyle = '#0ff';
      ctx.font = '30px "Courier New", monospace';
      ctx.fillText('NITRO BOOST!', this.width / 2 - 100, 100);
    }
  }
}
