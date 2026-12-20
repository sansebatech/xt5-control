import { describe, expect, it } from 'vitest';
import type { NativeTripSummary } from './native';
import {
  buildAllTripsGpx,
  buildTripsZip,
  buildZip,
  crc32,
  prepareTripImport,
  prepareTripImports,
  type NativeTripFile,
} from './exportTrips';

function summary(id: number): NativeTripSummary {
  return {
    id,
    routeName: `Viaje ${id}`,
    startedAt: id * 1_700_000_000_000,
    endedAt: id * 1_700_000_000_000 + 600_000,
    durationS: 600,
    movingS: 500,
    stoppedS: 100,
    distanceM: 5000,
    avgSpeedKmh: 20,
    maxSpeedKmh: 30,
    stops: 1,
    startBatteryPct: 80,
    endBatteryPct: 70,
    batteryUsedPct: 10,
    startVoltageV: 48,
    endVoltageV: 46,
    minVoltageV: 45,
    consumptionWhKm: 22,
    plannedDistanceM: 0,
    plannedDurationS: 0,
    plannedEndBatteryPct: null,
    trackPoints: 2,
  };
}

function file(id: number): NativeTripFile {
  return {
    ...summary(id),
    track: [
      { t: 0, lat: -34.6, lon: -58.4, v: 0 },
      { t: 10, lat: -34.6001, lon: -58.4001, v: 12 },
    ],
  };
}

describe('exportTrips', () => {
  it('CRC32 coincide con el valor conocido "123456789"', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('arma un ZIP válido con nombres UTF-8 y datos', () => {
    const bytes = buildZip([{ name: 'viaje-1.txt', content: 'hola' }, { name: 'ñandú.csv', content: 'a,b\n1,2\n' }]);
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain('viaje-1.txt');
    expect(text).toContain('ñandú.csv');
    expect(text).toContain('hola');
    // EOCD al final con 2 entradas
    const eocd = bytes.length - 22;
    expect(view.getUint32(eocd, true)).toBe(0x06054b50);
    expect(view.getUint16(eocd + 10, true)).toBe(2);
  });

  it('GPX combinado incluye un track por viaje', () => {
    const gpx = buildAllTripsGpx([file(1), file(2)]);
    expect(gpx.match(/<trk>/g)).toHaveLength(2);
    expect(gpx).toContain('Viaje 1');
    expect(gpx).toContain('lat="-34.6001"');
  });

  it('ZIP de viajes contiene resumen, GPX y un JSON/GPX/CSV por viaje', () => {
    const files = [file(1), file(2)];
    const bytes = buildTripsZip(files, files);
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain('viajes-resumen.csv');
    expect(text).toContain('viajes-todos.gpx');
    expect(text).toContain('viajes/');
  });

  it('valida viajes de respaldo antes de importarlos', () => {
    const good = prepareTripImport(file(7));
    expect(good.ok).toBe(true);
    if (good.ok) {
      expect(good.trip.filename).toBe(`trip-${7 * 1_700_000_000_000}.json`);
      expect(JSON.parse(good.trip.content).routeName).toBe('Viaje 7');
    }
    expect(prepareTripImport(null).ok).toBe(false);
    expect(prepareTripImport({ id: 'x', startedAt: 'abc' }).ok).toBe(false);
    expect(prepareTripImport({ id: 1, startedAt: 1.5 }).ok).toBe(false);
    expect(prepareTripImport({ id: 1, startedAt: 100, track: 'bad' }).ok).toBe(false);
    expect(prepareTripImport({ id: 1, startedAt: 100, track: [{ lat: 'nan' }] }).ok).toBe(false);

    const batch = prepareTripImports([
      { id: 1, startedAt: 100, routeName: '<script>' },
      { id: 2, startedAt: 200 },
      { id: 3, startedAt: 300 },
      { id: 4, startedAt: 200 },
      null,
    ]);
    expect(batch.ready).toHaveLength(3);
    expect(batch.ready[0].summary.routeName).toBe('<script>');
    expect(batch.skipped.map((s) => s.reason)).toEqual(['duplicate', 'not_object']);
  });
});
