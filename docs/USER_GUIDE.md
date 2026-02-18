# FileFlow User Guide

Welcome to FileFlow! This guide will help you get started with our PDF automation platform.

## Table of Contents

1. [Getting Started](#getting-started)
2. [Creating an Account](#creating-an-account)
3. [Uploading Files](#uploading-files)
4. [Processing Files](#processing-files)
5. [Managing Your Team](#managing-your-team)
6. [Subscription Plans](#subscription-plans)
7. [API Integration](#api-integration)
8. [FAQ](#faq)

## Getting Started

FileFlow is a powerful platform for automating PDF and document processing. With FileFlow, you can:

- **Merge** multiple PDFs into one
- **Split** PDFs into separate pages
- **Compress** PDFs to reduce file size
- **Convert** documents (DOCX, XLSX, HTML) to PDF
- **Add watermarks** to protect your documents
- **Extract text** from PDFs
- **Automate** with our REST API

## Creating an Account

### Sign Up

1. Go to [yourdomain.com/register](https://yourdomain.com/register)
2. Fill in your details:
   - **Name**: Your full name
   - **Email**: Your work email
   - **Company Name**: Your organization
   - **Password**: Choose a strong password
3. Click **Create Account**
4. Check your email for verification link

### Login

Visit [yourdomain.com/login](https://yourdomain.com/login) and enter your credentials.

### Social Login

You can also sign in with:
- Google account
- GitHub account

## Uploading Files

### Via Dashboard

1. Navigate to your **Dashboard**
2. Click the upload area or drag & drop files
3. Supported formats:
   - PDF (`.pdf`)
   - Word documents (`.docx`)
   - Excel spreadsheets (`.xlsx`)
   - Images (`.jpg`, `.png`, `.webp`)
   - HTML files (`.html`)

### File Size Limits

| Plan | Max File Size |
|------|--------------|
| Free | 5 MB |
| Pro | 50 MB |
| Business | 100 MB |

### Upload Limits

| Plan | Files per Month |
|------|----------------|
| Free | 10 files |
| Pro | 500 files |
| Business | Unlimited |

## Processing Files

### Merge PDFs

1. Upload 2 or more PDF files
2. Select all files you want to merge
3. Click **Merge**
4. Choose the output name
5. Click **Start Processing**
6. Download the merged PDF

### Split PDF

1. Upload a PDF file
2. Click **Split**
3. Choose split options:
   - **By page range**: e.g., pages 1-5
   - **Extract specific pages**: e.g., 1, 3, 5
   - **Split all**: One file per page
4. Click **Start Processing**
5. Download the split files

### Compress PDF

1. Upload a PDF file
2. Click **Compress**
3. Select compression level:
   - **Low**: Minor compression, best quality
   - **Medium**: Balanced (recommended)
   - **High**: Maximum compression, lower quality
4. Click **Start Processing**
5. Download compressed file

### Convert to PDF

1. Upload a DOCX, XLSX, or HTML file
2. Click **Convert to PDF**
3. Click **Start Processing**
4. Download the PDF

### Add Watermark

1. Upload a PDF file
2. Click **Add Watermark**
3. Configure watermark:
   - **Text**: Your watermark text
   - **Position**: Top, Center, Bottom
   - **Opacity**: 0-100%
   - **Font size**: Small, Medium, Large
4. Click **Start Processing**
5. Download watermarked PDF

### Extract Text

1. Upload a PDF file
2. Click **Extract Text**
3. Click **Start Processing**
4. Download extracted text as `.txt` file

## Managing Jobs

### View Job Status

1. Go to **Dashboard** > **Jobs**
2. See all processing jobs:
   - **Pending**: Waiting in queue
   - **Processing**: Currently running
   - **Completed**: Finished successfully
   - **Failed**: Error occurred

### Download Results

Click **Download** next to completed jobs.

### Job History

- Free plan: 7 days retention
- Pro plan: 30 days retention
- Business plan: 365 days retention

## Managing Your Team

### Invite Team Members

1. Go to **Team** tab
2. Click **Invite Member**
3. Enter email address
4. Choose role:
   - **Owner**: Full access
   - **Admin**: Manage members and settings
   - **Member**: Upload and process files
5. Click **Send Invitation**

### Remove Members

1. Go to **Team** tab
2. Click **...** next to member
3. Click **Remove**

### Team Limits

| Plan | Max Members |
|------|------------|
| Free | 1 |
| Pro | 5 |
| Business | Unlimited |

## Subscription Plans

### Free Plan

Perfect for trying FileFlow:
- 10 files per month
- 5 MB max file size
- 7 days file retention
- Email support

### Pro Plan - $29/month

For professionals:
- 500 files per month
- 50 MB max file size
- 30 days file retention
- API access
- 5 team members
- Priority email support

### Business Plan - $99/month

For teams and enterprises:
- Unlimited files
- 100 MB max file size
- 365 days file retention
- API access
- Unlimited team members
- Priority support
- SLA guarantee
- Dedicated account manager

### Upgrade Your Plan

1. Go to **Settings** > **Subscription**
2. Click **Upgrade**
3. Choose your plan
4. Enter payment details
5. Click **Subscribe**

### Cancel Subscription

1. Go to **Settings** > **Subscription**
2. Click **Cancel Subscription**
3. Confirm cancellation
4. Your plan will remain active until the end of billing period

## API Integration

### Getting Started with API

1. Go to **Settings** > **API Keys**
2. Click **Generate New Key**
3. Give it a name (e.g., "Production API")
4. Copy the API key (you won't see it again!)
5. Store it securely

### API Authentication

Include your API key in the header:

```bash
curl -H "X-API-Key: fflow_your_api_key_here" \
  https://api.yourdomain.com/files
```

### Upload File via API

```bash
curl -X POST https://api.yourdomain.com/files/upload \
  -H "X-API-Key: fflow_your_api_key_here" \
  -F "file=@document.pdf"
```

### Create Processing Job

```bash
curl -X POST https://api.yourdomain.com/jobs \
  -H "X-API-Key: fflow_your_api_key_here" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "PDF_MERGE",
    "inputFileIds": ["file-id-1", "file-id-2"]
  }'
```

### Check Job Status

```bash
curl https://api.yourdomain.com/jobs/job-id \
  -H "X-API-Key: fflow_your_api_key_here"
```

### Full API Documentation

Visit [api.yourdomain.com/docs](https://api.yourdomain.com/docs) for complete API reference.

## FAQ

### How long does processing take?

Most jobs complete in 10-30 seconds. Large files may take longer.

### What happens to my files?

Files are automatically deleted based on your plan's retention period:
- Free: 7 days
- Pro: 30 days
- Business: 365 days

### Is my data secure?

Yes! We use:
- SSL/TLS encryption for all transfers
- S3 encryption at rest
- Secure authentication (JWT)
- Regular security audits

### Can I process files in bulk?

Yes! Use our API to automate bulk processing.

### What payment methods do you accept?

We accept all major credit cards via Stripe.

### Do you offer refunds?

Yes, we offer a 30-day money-back guarantee on all paid plans.

### How do I get support?

- **Free plan**: Email support (support@yourdomain.com)
- **Pro plan**: Priority email support
- **Business plan**: Dedicated support + chat

### Can I change plans anytime?

Yes! You can upgrade or downgrade anytime. Changes take effect immediately.

### What if I exceed my monthly limit?

You'll be notified when you reach 80% of your limit. You can:
1. Upgrade to a higher plan
2. Wait for the next billing cycle
3. Purchase additional credits

## Tips & Best Practices

### Optimize Your PDFs

- Use **Medium** compression for best balance
- Merge related documents to stay organized
- Use watermarks for confidential documents

### API Best Practices

- Store API keys securely (never commit to git)
- Implement retry logic for failed requests
- Use webhooks for async job completion
- Monitor your usage via dashboard

### Team Collaboration

- Organize files with clear naming conventions
- Use team folders for shared documents
- Assign appropriate roles to team members

## Need Help?

- 📧 Email: support@yourdomain.com
- 📚 Documentation: docs.yourdomain.com
- 💬 Live Chat: Available for Business plan
- 🐛 Report bugs: github.com/yourusername/fileflow/issues

---

Thank you for choosing FileFlow! 🚀
