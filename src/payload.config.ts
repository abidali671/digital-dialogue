import path from "path";
import { fileURLToPath } from "url";
import { buildConfig } from "payload";
import { postgresAdapter } from "@payloadcms/db-postgres";
import {
  EXPERIMENTAL_TableFeature,
  lexicalEditor,
} from "@payloadcms/richtext-lexical";
import { s3Storage } from "@payloadcms/storage-s3";
import sharp from "sharp";

import { Categories } from "./collections/Categories";
import { Media } from "./collections/Media";
import { Posts } from "./collections/Posts";
import { Users } from "./collections/Users";
import { migrations } from "./migrations";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

/** Public base URL of the media bucket, e.g. https://media.digitaldialogue.pk/payload-media */
const mediaPublicUrl = process.env.S3_PUBLIC_URL?.replace(/\/+$/, "");

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: {
      titleSuffix: " | Digital Dialogue CMS",
    },
  },
  collections: [Posts, Categories, Media, Users],
  // The site reads through the Local API. GraphQL is not used.
  graphQL: { disable: true },
  editor: lexicalEditor({
    features: ({ defaultFeatures }) => [...defaultFeatures, EXPERIMENTAL_TableFeature()],
  }),
  secret: process.env.PAYLOAD_SECRET || "",
  typescript: {
    outputFile: path.resolve(dirname, "payload-types.ts"),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || "",
    },
    // Schema changes go through migrations (npm run payload migrate:create).
    push: false,
    migrationDir: path.resolve(dirname, "migrations"),
    prodMigrations: migrations,
  }),
  sharp,
  plugins: [
    // Uploads go to S3-compatible storage when S3_BUCKET is set. Otherwise they are
    // written to ./media, a persistent mount in production (docs/server-setup.md).
    s3Storage({
      enabled: Boolean(process.env.S3_BUCKET),
      // Same database columns with and without S3, so one set of migrations fits both.
      alwaysInsertFields: true,
      collections: {
        media: mediaPublicUrl
          ? {
              disablePayloadAccessControl: true,
              generateFileURL: ({ filename, prefix }) =>
                [mediaPublicUrl, prefix, filename].filter(Boolean).join("/"),
            }
          : true,
      },
      bucket: process.env.S3_BUCKET || "",
      config: {
        endpoint: process.env.S3_ENDPOINT || undefined,
        region: process.env.S3_REGION || "us-east-1",
        // Self-hosted S3 servers serve buckets by path, not by subdomain.
        forcePathStyle: true,
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY_ID || "",
          secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "",
        },
      },
    }),
  ],
});
