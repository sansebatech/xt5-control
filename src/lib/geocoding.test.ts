import { describe, expect, it } from 'vitest';
import { buildPhotonSearchParams } from './geocoding';

describe('búsqueda de direcciones (Photon)', () => {
  it('sesga los resultados a la ubicación actual con zoom de calle', () => {
    const params = buildPhotonSearchParams('  lavalle 350  ', { lon: -59.1332, lat: -37.3217 });
    expect(params.get('q')).toBe('lavalle 350');
    expect(params.get('lat')).toBe('-37.3217');
    expect(params.get('lon')).toBe('-59.1332');
    expect(params.get('zoom')).toBe('16');
    expect(params.get('location_bias_scale')).toBe('0.9');
    expect(params.get('limit')).toBe('6');
  });
});
