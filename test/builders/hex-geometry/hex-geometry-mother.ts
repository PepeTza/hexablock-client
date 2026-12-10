import { Axis } from '@domain/engine/geometry/axis';
import { Direction } from '@domain/engine/geometry/direction';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import {
  HexAxis,
  HexDirection,
  HexGeometry,
} from '@domain/engine/hex/hex-geometry';

export type HexDirectionName = keyof typeof HexDirection;
export type HexAxisName = keyof typeof HexAxis;

/**
 * Object Mother (test data): hexagonal geometry, axial coordinates and
 * foreign directions/axes for boundary tests.
 */
export class HexGeometryMother {
  static aGeometry(): HexGeometry {
    return new HexGeometry();
  }

  static aCoord(q: number, r: number): HexCoord {
    return new HexCoord(q, r);
  }

  static aDirection(name: HexDirectionName): Direction {
    return HexDirection[name];
  }

  static anAxis(name: HexAxisName): Axis {
    return HexAxis[name];
  }

  static aForeignDirection(name = 'NORTH'): Direction {
    return new Direction(name);
  }

  static aForeignAxis(name = 'ROW'): Axis {
    return new Axis(name);
  }
}
