import type { ImageSourcePropType } from 'react-native';

import type { VehicleClass } from '@/lib/types';

const IMAGES = {
  sedan: require('../../assets/images/vehicles/sedan.jpg'),
  suv: require('../../assets/images/vehicles/suv.jpg'),
  van: require('../../assets/images/vehicles/van.jpg'),
  hiace: require('../../assets/images/vehicles/hiace.jpg'),
  coaster: require('../../assets/images/vehicles/coaster.jpg'),
} as const;

const BY_ID: Record<string, keyof typeof IMAGES> = { sedan: 'sedan', van7: 'suv', h1: 'van', hiace: 'hiace', coaster: 'coaster' };

/** Photo for a vehicle class; new classes the admin adds get one by size. */
export function vehicleImage(c: Pick<VehicleClass, 'id' | 'seats'>): ImageSourcePropType {
  const key = BY_ID[c.id] ?? (c.seats <= 4 ? 'sedan' : c.seats <= 7 ? 'suv' : c.seats <= 9 ? 'van' : c.seats <= 14 ? 'hiace' : 'coaster');
  return IMAGES[key];
}
