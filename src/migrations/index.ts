import * as migration_20261204_202240_initial from './20261204_202240_initial';

export const migrations = [
  {
    up: migration_20261204_202240_initial.up,
    down: migration_20261204_202240_initial.down,
    name: '20261204_202240_initial'
  },
];
