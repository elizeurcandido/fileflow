import { SubscriptionPlan, PlanLimits } from '@fileflow/types';

// ============================================================================
// Subscription Plans Configuration
// ============================================================================

export const PLAN_LIMITS: Record<SubscriptionPlan, PlanLimits> = {
    [SubscriptionPlan.FREE]: {
        filesPerMonth: 10,
        maxFileSize: 5 * 1024 * 1024, // 5MB
        apiAccess: false,
        maxTeamMembers: 1,
        prioritySupport: false,
        retentionDays: 7,
    },
    [SubscriptionPlan.PRO]: {
        filesPerMonth: 500,
        maxFileSize: 50 * 1024 * 1024, // 50MB
        apiAccess: true,
        maxTeamMembers: 5,
        prioritySupport: false,
        retentionDays: 30,
    },
    [SubscriptionPlan.BUSINESS]: {
        filesPerMonth: 'unlimited',
        maxFileSize: 100 * 1024 * 1024, // 100MB
        apiAccess: true,
        maxTeamMembers: 'unlimited',
        prioritySupport: true,
        retentionDays: 365,
    },
};

export const PLAN_PRICES = {
    [SubscriptionPlan.FREE]: 0,
    [SubscriptionPlan.PRO]: 29, // $29/month
    [SubscriptionPlan.BUSINESS]: 99, // $99/month
};

// ============================================================================
// File Processing Configuration
// ============================================================================

export const FILE_CONFIG = {
    ALLOWED_MIME_TYPES: [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
        'image/jpeg',
        'image/png',
        'image/webp',
        'text/html',
    ],
    TEMP_FILE_TTL: 24 * 60 * 60 * 1000, // 24 hours in ms
    CHUNK_SIZE: 5 * 1024 * 1024, // 5MB chunks for multipart upload
};

// ============================================================================
// Rate Limiting
// ============================================================================

export const RATE_LIMITS = {
    API: {
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: 100, // limit each IP to 100 requests per windowMs
    },
    UPLOAD: {
        windowMs: 60 * 60 * 1000, // 1 hour
        max: 50, // 50 uploads per hour
    },
    AUTH: {
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: 5, // 5 login attempts per 15 minutes
    },
};

// ============================================================================
// Job Queue Configuration
// ============================================================================

export const QUEUE_CONFIG = {
    PDF_PROCESSING: {
        name: 'pdf-processing',
        concurrency: 3,
        attempts: 3,
        backoff: {
            type: 'exponential' as const,
            delay: 2000,
        },
    },
    DOCUMENT_CONVERSION: {
        name: 'document-conversion',
        concurrency: 2,
        attempts: 3,
        backoff: {
            type: 'exponential' as const,
            delay: 2000,
        },
    },
    CLEANUP: {
        name: 'cleanup',
        concurrency: 1,
        repeat: {
            pattern: '0 */6 * * *', // Every 6 hours
        },
    },
};

// ============================================================================
// JWT Configuration
// ============================================================================

export const JWT_CONFIG = {
    ACCESS_TOKEN_EXPIRY: '15m',
    REFRESH_TOKEN_EXPIRY: '7d',
    API_KEY_PREFIX: 'fflow_',
};

// ============================================================================
// S3/Storage Configuration
// ============================================================================

export const STORAGE_CONFIG = {
    BUCKETS: {
        FILES: 'fileflow-files',
        TEMP: 'fileflow-temp',
    },
    PRESIGNED_URL_EXPIRY: 3600, // 1 hour in seconds
};

// ============================================================================
// Feature Flags
// ============================================================================

export const FEATURES = {
    SOCIAL_LOGIN: process.env.ENABLE_SOCIAL_LOGIN === 'true',
    STRIPE_BILLING: process.env.ENABLE_STRIPE_BILLING === 'true',
    VIRUS_SCAN: process.env.ENABLE_VIRUS_SCAN === 'true',
};

// ============================================================================
// Helper Functions
// ============================================================================

export function getPlanLimit(plan: SubscriptionPlan, key: keyof PlanLimits): number | string | boolean {
    return PLAN_LIMITS[plan][key];
}

export function canUploadFile(plan: SubscriptionPlan, fileSize: number, currentMonthCount: number): {
    allowed: boolean;
    reason?: string;
} {
    const limits = PLAN_LIMITS[plan];

    // Check file count
    if (limits.filesPerMonth !== 'unlimited' && currentMonthCount >= limits.filesPerMonth) {
        return {
            allowed: false,
            reason: `Monthly file limit reached (${limits.filesPerMonth} files)`,
        };
    }

    // Check file size
    if (fileSize > limits.maxFileSize) {
        return {
            allowed: false,
            reason: `File size exceeds limit (max ${formatBytes(limits.maxFileSize)})`,
        };
    }

    return { allowed: true };
}

export function formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}
