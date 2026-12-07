import * as migration_20261204_202240_initial from './20261204_202240_initial';
import * as migration_20261207_135749_media_storage_fields from './20261207_135749_media_storage_fields';
import * as migration_20261207_161005_single_image_file from './20261207_161005_single_image_file';

export const migrations = [
  {
    up: migration_20261204_202240_initial.up,
    down: migration_20261204_202240_initial.down,
    name: '20261204_202240_initial',
  },
  {
    up: migration_20261207_135749_media_storage_fields.up,
    down: migration_20261207_135749_media_storage_fields.down,
    name: '20261207_135749_media_storage_fields',
  },
  {
    up: migration_20261207_161005_single_image_file.up,
    down: migration_20261207_161005_single_image_file.down,
    name: '20261207_161005_single_image_file'
  },
];
