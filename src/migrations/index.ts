import * as migration_20261204_202240_initial from './20261204_202240_initial';
import * as migration_20261207_135749_media_storage_fields from './20261207_135749_media_storage_fields';

export const migrations = [
  {
    up: migration_20261204_202240_initial.up,
    down: migration_20261204_202240_initial.down,
    name: '20261204_202240_initial',
  },
  {
    up: migration_20261207_135749_media_storage_fields.up,
    down: migration_20261207_135749_media_storage_fields.down,
    name: '20261207_135749_media_storage_fields'
  },
];
