export type SectionKey = 'estado' | 'mapa' | 'ruta' | 'viaje' | 'autonomia' | 'atajos' | 'pc' | 'ajustes';

export const SECTIONS: ReadonlyArray<{ key: SectionKey; label: string }> = [
  { key: 'estado', label: 'Estado' },
  { key: 'ruta', label: 'Ruta' },
  { key: 'autonomia', label: 'Autonomía' },
  { key: 'atajos', label: 'Atajos' },
  { key: 'ajustes', label: 'Ajustes' },
];
