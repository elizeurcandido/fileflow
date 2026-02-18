const path = require('path');
const dotenv = require('dotenv');
const { S3Client, HeadBucketCommand, CreateBucketCommand } = require('@aws-sdk/client-s3');

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const requiredEnv = [
  'S3_ENDPOINT',
  'S3_BUCKET',
  'S3_ACCESS_KEY_ID',
  'S3_SECRET_ACCESS_KEY',
];

function isBucketMissingError(err) {
  if (!err || typeof err !== 'object') return false;
  const name = err.name || err.code;
  const status = err.$metadata && err.$metadata.httpStatusCode;
  return name === 'NoSuchBucket' || name === 'NotFound' || status === 404;
}

function formatConnectionErrors(err) {
  if (!err || typeof err !== 'object' || !Array.isArray(err.errors)) return '';
  const parts = err.errors
    .map((e) => `${e.code || 'ERR'} ${e.address || ''}:${e.port || ''}`.trim())
    .filter(Boolean);
  return parts.join(', ');
}

async function main() {
  const missing = requiredEnv.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.error(`[ops:check-s3] missing env vars: ${missing.join(', ')}`);
    process.exit(2);
  }

  const shouldCreate = process.argv.includes('--create');
  const client = new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: process.env.S3_REGION || 'us-east-1',
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
    },
  });

  try {
    await client.send(new HeadBucketCommand({ Bucket: process.env.S3_BUCKET }));
    console.log(`[ops:check-s3] OK: bucket "${process.env.S3_BUCKET}" is reachable.`);
    process.exit(0);
  } catch (err) {
    if (!isBucketMissingError(err)) {
      console.error('[ops:check-s3] FAIL: cannot reach S3 endpoint or credentials are invalid.');
      console.error(`[ops:check-s3] details: ${err.name || err.code || 'UnknownError'}`);
      const connectionDetails = formatConnectionErrors(err);
      if (connectionDetails) {
        console.error(`[ops:check-s3] connection errors: ${connectionDetails}`);
      }
      if ((err && err.code === 'ECONNREFUSED') || connectionDetails.includes('ECONNREFUSED')) {
        console.error('[ops:check-s3] hint: ensure Docker/MinIO is running and S3_ENDPOINT is correct.');
      }
      process.exit(1);
    }

    if (!shouldCreate) {
      console.error(`[ops:check-s3] FAIL: bucket "${process.env.S3_BUCKET}" does not exist.`);
      console.error('[ops:check-s3] run with "--create" to create it.');
      process.exit(1);
    }

    await client.send(new CreateBucketCommand({ Bucket: process.env.S3_BUCKET }));
    console.log(`[ops:check-s3] CREATED: bucket "${process.env.S3_BUCKET}".`);
    process.exit(0);
  }
}

main().catch((err) => {
  console.error(`[ops:check-s3] unexpected error: ${err && err.message ? err.message : err}`);
  process.exit(1);
});
