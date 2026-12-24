// Where the project picture stands in space (P1.FX.25): a plane in page px (x right, y up, z towards
// the viewer, the page at z = 0), turned a little away from the copy next to it.
import { Euler, Matrix4, Vector3 } from 'three';

/** Turn of the resting picture in radians: its right edge is closer, its top leans back. */
export const PANEL_TURN = { YAW: -0.26, PITCH: 0.05 } as const;
/** How far the picture sways around its rest, and how fast (rad/s). */
const SWAY = { YAW: 0.03, PITCH: 0.012, YAW_SPEED: 0.55, PITCH_SPEED: 0.9 } as const;
/** The turn moves the corners, which moves the fit; two rounds land well below one px. */
const FIT_ROUNDS = 2;

/** A box on the page: its middle (px from the middle of the viewport, y up) and its size. */
export interface PanelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Panel {
  /** Plane px → page px. */
  matrix: Matrix4;
  /** Size of the plane before the turn. */
  width: number;
  height: number;
}

export function createPanel(): Panel {
  return { matrix: new Matrix4(), width: 0, height: 0 };
}

const euler = new Euler();
const turn = new Matrix4();
const corner = new Vector3();

/**
 * Turns the picture and fits it back into its box on screen, so the closer edge never reaches the
 * copy or the edge of the viewport. `cameraPx` is the camera's distance to the page in page px;
 * `amount` 0 lies flat, exactly like the HTML picture.
 */
export function placePanel(
  panel: Panel,
  box: PanelBox,
  cameraPx: number,
  time: number,
  amount: number,
): void {
  const { matrix } = panel;
  const place = (yaw: number, pitch: number): void => {
    matrix.makeRotationFromEuler(euler.set(pitch * amount, yaw * amount, 0));
  };
  // The fit belongs to the resting turn: the sway moves the picture, not its size.
  place(PANEL_TURN.YAW, PANEL_TURN.PITCH);
  turn.copy(matrix);
  let scale = 1;
  let { x, y } = box;
  for (let round = 0; round < FIT_ROUNDS; round += 1) {
    let [left, right, bottom, top] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const sx of [-0.5, 0.5])
      for (const sy of [-0.5, 0.5]) {
        corner.set(sx * box.width * scale, sy * box.height * scale, 0).applyMatrix4(turn);
        const near = cameraPx / (cameraPx - corner.z);
        const px = (x + corner.x) * near;
        const py = (y + corner.y) * near;
        left = Math.min(left, px);
        right = Math.max(right, px);
        bottom = Math.min(bottom, py);
        top = Math.max(top, py);
      }
    scale *= Math.min(box.width / (right - left), box.height / (top - bottom));
    x += box.x - (left + right) / 2;
    y += box.y - (bottom + top) / 2;
  }
  place(
    PANEL_TURN.YAW + SWAY.YAW * Math.sin(time * SWAY.YAW_SPEED),
    PANEL_TURN.PITCH + SWAY.PITCH * Math.sin(time * SWAY.PITCH_SPEED),
  );
  matrix.setPosition(x, y, 0);
  panel.width = box.width * scale;
  panel.height = box.height * scale;
}
