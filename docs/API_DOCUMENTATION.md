# FileFlow API Documentation

**Version:** 1.0.0  
**Base URL:** `https://api.fileflow.com/v1`  
**Authentication:** API Key via `X-API-Key` header

---

## Table of Contents

1. [Authentication](#authentication)
2. [Rate Limiting](#rate-limiting)
3. [Endpoints](#endpoints)
   - [Compression](#compression)
   - [Conversions](#conversions)
   - [Job Status](#job-status)
4. [Webhooks](#webhooks)
5. [Error Handling](#error-handling)
6. [Code Examples](#code-examples)

---

## Authentication

All API requests require an API key passed via the `X-API-Key` header.

```bash
curl -H "X-API-Key: ffs_live_your_key_here" \
  https://api.fileflow.com/v1/jobs
```

### Getting an API Key

1. Log in to your FileFlow account
2. Navigate to **Settings → API Keys**
3. Click **Create New API Key**
4. Copy the key immediately (it won't be shown again)

### API Key Types

- **Live Keys** (`ffs_live_...`): For production use
- **Test Keys** (`ffs_test_...`): For development/testing

---

## Rate Limiting

Rate limits depend on your plan:

| Plan     | Requests/Minute | Requests/Day |
|----------|----------------|--------------|
| FREE     | 10             | 100          |
| PRO      | 100            | 5,000        |
| BUSINESS | 200            | Unlimited    |

### Rate Limit Headers

Every API response includes rate limit information:

```http
X-RateLimit-Remaining-Minute: 95
X-RateLimit-Remaining-Day: 4950
X-RateLimit-Reset: 2026-02-13T21:15:00Z
```

### 429 Too Many Requests

When you exceed your rate limit:

```json
{
  "statusCode": 429,
  "message": "Rate limit excedido",
  "rateLimitRemaining": 0,
  "rateLimitReset": "2026-02-13T21:15:00Z"
}
```

---

## Endpoints

### Compression

#### POST /v1/compress

Compress a PDF file.

**Request:**

```bash
curl -X POST https://api.fileflow.com/v1/compress \
  -H "X-API-Key: ffs_live_your_key_here" \
  -F "file=@document.pdf" \
  -F "level=medium"
```

**Parameters:**

| Field | Type   | Required | Description                          |
|-------|--------|----------|--------------------------------------|
| file  | File   | Yes      | PDF file to compress                 |
| level | String | No       | `low`, `medium` (default), or `high` |

**Response (202 Accepted):**

```json
{
  "success": true,
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "processing",
  "statusUrl": "/v1/jobs/550e8400-e29b-41d4-a716-446655440000",
  "downloadUrl": "/v1/jobs/550e8400-e29b-41d4-a716-446655440000/download",
  "estimatedTime": "30-60 seconds"
}
```

---

### Conversions

#### POST /v1/convert/pdf-to-image

Convert PDF pages to images.

**Request:**

```bash
curl -X POST https://api.fileflow.com/v1/convert/pdf-to-image \
  -H "X-API-Key: ffs_live_your_key_here" \
  -F "file=@document.pdf" \
  -F "format=png" \
  -F "dpi=150"
```

**Parameters:**

| Field  | Type    | Required | Description                        |
|--------|---------|----------|------------------------------------|
| file   | File    | Yes      | PDF file to convert                |
| format | String  | No       | `png` (default), `jpeg`, or `webp` |
| dpi    | Integer | No       | Resolution (default: 150)          |

**Response (202 Accepted):**

```json
{
  "success": true,
  "jobId": "650e8400-e29b-41d4-a716-446655440001",
  "status": "processing",
  "statusUrl": "/v1/jobs/650e8400-e29b-41d4-a716-446655440001",
  "downloadUrl": "/v1/jobs/650e8400-e29b-41d4-a716-446655440001/download"
}
```

---

#### POST /v1/convert/image-to-pdf

Convert an image to PDF.

**Request:**

```bash
curl -X POST https://api.fileflow.com/v1/convert/image-to-pdf \
  -H "X-API-Key: ffs_live_your_key_here" \
  -F "file=@image.jpg" \
  -F "pageSize=A4"
```

**Parameters:**

| Field    | Type   | Required | Description                    |
|----------|--------|----------|--------------------------------|
| file     | File   | Yes      | Image file (JPG, PNG, WEBP)    |
| pageSize | String | No       | `A4` (default), `Letter`, etc. |

---

#### POST /v1/convert/pdf-to-word

Convert PDF to Microsoft Word (.docx).

**Request:**

```bash
curl -X POST https://api.fileflow.com/v1/convert/pdf-to-word \
  -H "X-API-Key: ffs_live_your_key_here" \
  -F "file=@document.pdf"
```

**Parameters:**

| Field | Type | Required | Description      |
|-------|------|----------|------------------|
| file  | File | Yes      | PDF file to convert |

---

### Job Status

#### GET /v1/jobs/:id

Check the status of a processing job.

**Request:**

```bash
curl -H "X-API-Key: ffs_live_your_key_here" \
  https://api.fileflow.com/v1/jobs/550e8400-e29b-41d4-a716-446655440000
```

**Response (200 OK):**

```json
{
  "success": true,
  "job": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "type": "PDF_COMPRESS",
    "status": "COMPLETED",
    "progress": 100,
    "createdAt": "2026-02-13T20:00:00Z",
    "completedAt": "2026-02-13T20:00:45Z",
    "downloadUrl": "/v1/jobs/550e8400-e29b-41d4-a716-446655440000/download"
  }
}
```

**Job Statuses:**

- `PENDING`: Queued, waiting to start
- `PROCESSING`: Currently being processed
- `COMPLETED`: Finished successfully
- `FAILED`: Processing failed

---

#### GET /v1/jobs/:id/download

Download the processed file.

**Request:**

```bash
curl -H "X-API-Key: ffs_live_your_key_here" \
  https://api.fileflow.com/v1/jobs/550e8400-e29b-41d4-a716-446655440000/download \
  -o result.pdf
```

**Response:**

- **302 Redirect** → Signed S3 URL (1-hour expiration)
- **404 Not Found** → Job not completed or file expired

---

## Webhooks

Receive real-time notifications when jobs complete or fail.

### Configuring Webhooks

1. Go to **Settings → Webhooks**
2. Click **Add Webhook**
3. Enter your HTTPS endpoint
4. Select events: `job.completed`, `job.failed`
5. Save and copy the **secret** for signature validation

### Webhook Payload

```json
{
  "event": "job.completed",
  "timestamp": "2026-02-13T20:01:00Z",
  "data": {
    "jobId": "550e8400-e29b-41d4-a716-446655440000",
    "type": "PDF_COMPRESS",
    "status": "COMPLETED",
    "fileId": "750e8400-e29b-41d4-a716-446655440002",
    "downloadUrl": "https://..."
  }
}
```

### Validating Signatures

Every webhook includes an HMAC-SHA256 signature in the header:

```http
X-FileFlow-Signature: sha256=abc123...
X-FileFlow-Event: job.completed
X-FileFlow-Delivery: delivery-id
```

**Validation (Node.js):**

```javascript
const crypto = require('crypto');

function validateWebhook(payload, signature, secret) {
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(payload))
    .digest('hex');
  
  return `sha256=${expectedSignature}` === signature;
}

// In your webhook handler
app.post('/webhook', (req, res) => {
  const signature = req.headers['x-fileflow-signature'];
  const secret = 'your_webhook_secret';
  
  if (!validateWebhook(req.body, signature, secret)) {
    return res.status(401).json({ error: 'Invalid signature' });
  }
  
  // Process webhook
  console.log('Job completed:', req.body.data.jobId);
  res.json({ received: true });
});
```

### Retry Policy

Failed webhook deliveries are automatically retried:

- **Attempt 1:** Immediate
- **Attempt 2:** 1 minute later
- **Attempt 3:** 5 minutes later  
- **Attempt 4:** 15 minutes later

After 4 failed attempts, the delivery is marked as failed.

---

## Error Handling

### Common Error Codes

| Code | Description                  |
|------|------------------------------|
| 400  | Bad Request (invalid params) |
| 401  | Unauthorized (invalid key)   |
| 404  | Resource not found           |
| 429  | Rate limit exceeded          |
| 500  | Internal server error        |

### Error Response Format

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "File too large. Maximum size: 50MB"
}
```

---

## Code Examples

### JavaScript (Node.js)

```javascript
const FormData = require('form-data');
const fs = require('fs');
const axios = require('axios');

async function compressPDF() {
  const form = new FormData();
  form.append('file', fs.createReadStream('document.pdf'));
  form.append('level', 'high');

  const response = await axios.post(
    'https://api.fileflow.com/v1/compress',
    form,
    {
      headers: {
        'X-API-Key': 'ffs_live_your_key_here',
        ...form.getHeaders(),
      },
    }
  );

  console.log('Job ID:', response.data.jobId);
  
  // Poll for completion
  const jobId = response.data.jobId;
  let jobStatus;
  
  do {
    await new Promise(resolve => setTimeout(resolve, 2000));
    const statusRes = await axios.get(
      `https://api.fileflow.com/v1/jobs/${jobId}`,
      { headers: { 'X-API-Key': 'ffs_live_your_key_here' } }
    );
    jobStatus = statusRes.data.job.status;
  } while (jobStatus === 'PENDING' || jobStatus === 'PROCESSING');
  
  if (jobStatus === 'COMPLETED') {
    console.log('Download URL:', response.data.job.downloadUrl);
  }
}

compressPDF();
```

---

### Python

```python
import requests
import time

API_KEY = 'ffs_live_your_key_here'
BASE_URL = 'https://api.fileflow.com/v1'

def compress_pdf(file_path, level='medium'):
    headers = {'X-API-Key': API_KEY}
    files = {'file': open(file_path, 'rb')}
    data = {'level': level}
    
    response = requests.post(
        f'{BASE_URL}/compress',
        headers=headers,
        files=files,
        data=data
    )
    
    job = response.json()
    job_id = job['jobId']
    print(f'Job created: {job_id}')
    
    # Wait for completion
    while True:
        status_response = requests.get(
            f'{BASE_URL}/jobs/{job_id}',
            headers=headers
        )
        job_data = status_response.json()['job']
        
        if job_data['status'] in ['COMPLETED', 'FAILED']:
            break
        
        print(f"Progress: {job_data['progress']}%")
        time.sleep(2)
    
    if job_data['status'] == 'COMPLETED':
        download_url = job_data['downloadUrl']
        print(f'Download: {BASE_URL}{download_url}')
    else:
        print(f"Job failed: {job_data.get('error')}")

compress_pdf('document.pdf', level='high')
```

---

### cURL

```bash
#!/bin/bash

API_KEY="ffs_live_your_key_here"
BASE_URL="https://api.fileflow.com/v1"

# Compress PDF
RESPONSE=$(curl -s -X POST "$BASE_URL/compress" \
  -H "X-API-Key: $API_KEY" \
  -F "file=@document.pdf" \
  -F "level=high")

JOB_ID=$(echo $RESPONSE | jq -r '.jobId')
echo "Job ID: $JOB_ID"

# Poll for status
while true; do
  STATUS_RESPONSE=$(curl -s -H "X-API-Key: $API_KEY" \
    "$BASE_URL/jobs/$JOB_ID")
  
  STATUS=$(echo $STATUS_RESPONSE | jq -r '.job.status')
  
  if [ "$STATUS" = "COMPLETED" ]; then
    echo "Job completed!"
    DOWNLOAD_URL=$(echo $STATUS_RESPONSE | jq -r '.job.downloadUrl')
    
    # Download result
    curl -H "X-API-Key: $API_KEY" \
      "$BASE_URL$DOWNLOAD_URL" \
      -o result.pdf
    
    echo "Downloaded to result.pdf"
    break
  elif [ "$STATUS" = "FAILED" ]; then
    echo "Job failed"
    break
  fi
  
  echo "Status: $STATUS"
  sleep 2
done
```

---

## Support

- **Email:** api@fileflow.com
- **Docs:** https://docs.fileflow.com
- **Status:** https://status.fileflow.com

---

## Changelog

### v1.0.0 (2026-02-13)
- Initial API release
- Compression endpoint
- PDF conversions
- Job status tracking
- Webhooks support
