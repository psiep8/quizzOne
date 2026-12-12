import {
  ACCEL_MS,
  BODY_RADIUS_M,
  DEAD_ZONE,
  FrameStats,
  MAX_FRAME_DT,
  MAX_SPEED_MPS,
  PHONE_PPM,
  VIEW_METERS,
  axisDirection,
  boxIsWalkable,
  cameraDeviationPx,
  cameraTarget,
  clampCamera,
  clampFrameDt,
  newBody,
  newCamera,
  pickDirection,
  snapCamera,
  stepBody,
  stepCamera,
  stickInput,
  walkColumn,
} from './caccia-engine';

const free = () => true;

describe('Caccia — joystick', () => {
  it('la zona morta non muove il personaggio', () => {
    expect(stickInput(0.05, 0.02).magnitude).toBe(0);
    expect(stickInput(0.05, 0.02).x).toBe(0);
    expect(stickInput(0.1, 0.05).magnitude).toBe(0);
  });

  it('lontano dal centro l’intensità è analogica e arriva a 1', () => {
    const half = stickInput(0.55, 0);
    const atteso = (0.55 - DEAD_ZONE) / (1 - DEAD_ZONE);
    expect(half.magnitude).toBeCloseTo(atteso, 6);
    expect(half.magnitude).toBeGreaterThan(0.4);
    expect(half.magnitude).toBeLessThan(1);
    expect(half.x).toBeCloseTo(atteso, 6);
    const full = stickInput(1, 0);
    expect(full.magnitude).toBeCloseTo(1, 6);
    expect(full.x).toBeCloseTo(1, 6);
  });

  it('la direzione resta stabile agli angoli (isteresi)', () => {
    expect(pickDirection(0.7, 0.7, null)).toBe('destra');
    expect(pickDirection(0.7, 0.7, 'destra')).toBe('destra');
    expect(pickDirection(0.7, 0.75, 'destra')).toBe('destra');
    expect(pickDirection(0.7, 1.0, 'destra')).toBe('giu');
    expect(pickDirection(-0.5, 0.05, 'destra')).toBe('sinistra');
    expect(pickDirection(0, 0, 'su')).toBe('su');
    expect(axisDirection(0.2, -0.9)).toBe('su');
  });
});

describe('Caccia — fisica', () => {
  it('in 90 ms arriva alla velocità massima, poi la tiene', () => {
    const body = newBody(400, 400);
    const step = 1 / 120;
    for (let i = 0; i < 12; i += 1) stepBody(body, { x: 1, y: 0 }, step, free);
    expect(Math.hypot(body.vx, body.vy)).toBeCloseTo(MAX_SPEED_MPS, 1);
    for (let i = 0; i < 200; i += 1) stepBody(body, { x: 1, y: 1 }, step, free);
    expect(Math.hypot(body.vx, body.vy)).toBeLessThanOrEqual(MAX_SPEED_MPS + 1e-9);
    expect(ACCEL_MS).toBe(90);
  });

  it('contro un muro scivola sull’altro asse invece di fermarsi', () => {
    const wallAt = (x: number) => x < 401;
    const body = newBody(400.5, 400.5);
    const startY = body.y;
    for (let i = 0; i < 60; i += 1) stepBody(body, { x: 1, y: 1 }, 1 / 120, wallAt);
    expect(body.x).toBeLessThan(400.9);
    expect(body.y).toBeGreaterThan(startY + 1);
  });

  it('un dt enorme non teletrasporta (scheda in background)', () => {
    const body = newBody(400, 400);
    stepBody(body, { x: 1, y: 0 }, 2, free);
    expect(body.x - 400).toBeLessThanOrEqual(MAX_SPEED_MPS * MAX_FRAME_DT + 1e-9);
    expect(clampFrameDt(Number.NaN)).toBe(0);
    expect(clampFrameDt(-1)).toBe(0);
  });

  it('il corpo intero deve stare su celle calpestabili', () => {
    const narrow = (x: number) => x > 400 && x < 402;
    expect(boxIsWalkable(narrow, 401, 401, 0.35)).toBe(true);
    expect(boxIsWalkable(narrow, 400.2, 401, BODY_RADIUS_M)).toBe(false);
  });

  it('il passo di camminata segue la velocità', () => {
    expect(walkColumn(0, 0)).toBe(0);
    expect(walkColumn(0.5, 2)).toBe(1);
    expect(walkColumn(2.5, 2)).toBe(3);
    expect(walkColumn(3.5, 2)).toBe(4);
  });
});

describe('Caccia — camera', () => {
  it('lo smorzamento non dipende dal frame rate', () => {
    const target = { x: 30, y: 14 };
    const slow = newCamera(0, 0);
    const fast = newCamera(0, 0);
    for (let i = 0; i < 30; i += 1) stepCamera(slow, target, 1 / 30);
    for (let i = 0; i < 60; i += 1) stepCamera(fast, target, 1 / 60);
    expect(slow.x).toBeCloseTo(fast.x, 6);
    expect(slow.y).toBeCloseTo(fast.y, 6);
    expect(slow.x).toBeGreaterThan(29);
  });

  it('tiene il corpo al centro, senza guardare avanti', () => {
    const body = newBody(30, 14, 'destra');
    expect(cameraTarget(body)).toEqual({ x: 30, y: 14 });
    body.direction = 'su';
    expect(cameraTarget(body)).toEqual({ x: 30, y: 14 });
  });

  it('resta dentro la mappa e si arrotonda al pixel', () => {
    const camera = newCamera(-50, 900);
    clampCamera(camera, VIEW_METERS, { width: 120, height: 56 });
    // C-6: vista 30×14 m, quindi il bordo è a 15 m dai lati e 7 da sopra/sotto.
    expect(camera.x).toBeCloseTo(15, 6);
    expect(camera.y).toBeCloseTo(49, 6);
    snapCamera(camera);
    expect(camera.x * PHONE_PPM).toBeCloseTo(Math.round(camera.x * PHONE_PPM), 9);
    expect(camera.y * PHONE_PPM).toBeCloseTo(Math.round(camera.y * PHONE_PPM), 9);
  });

  it('misura lo scarto fra camera morbida e punto ideale', () => {
    expect(cameraDeviationPx({ x: 30, y: 14 }, { x: 30, y: 14 })).toBe(0);
    // Un metro a 5,33 px/m è uno scarto di 5,33 px.
    expect(cameraDeviationPx({ x: 31, y: 14 }, { x: 30, y: 14 })).toBeCloseTo(PHONE_PPM, 6);
  });
});

describe('Caccia — misure dei frame', () => {
  it('media, massimo e frame lenti', () => {
    const stats = new FrameStats();
    [4, 6, 8, 24, 30].forEach((ms) => stats.add(ms));
    const report = stats.report();
    expect(report.frames).toBe(5);
    expect(report.avg_ms).toBeCloseTo(14.4, 5);
    expect(report.max_ms).toBe(30);
    expect(report.over20).toBe(2);
    expect(report.over25).toBe(1);
    stats.clear();
    expect(stats.report().frames).toBe(0);
  });
});
