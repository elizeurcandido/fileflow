// ============================================================================
// Core Types - Synced with Prisma Schema
// ============================================================================

// User Roles (from Prisma)
export enum UserRole {
    USER = 'USER',
    ADMIN = 'ADMIN',
    SUPER_ADMIN = 'SUPER_ADMIN',
}

// Team Member Roles (from Prisma)
export enum TeamMemberRole {
    OWNER = 'OWNER',
    ADMIN = 'ADMIN',
    MEMBER = 'MEMBER',
    VIEWER = 'VIEWER',
}

export enum SubscriptionPlan {
    FREE = 'FREE',
    PRO = 'PRO',
    BUSINESS = 'BUSINESS',
}

export enum BillingPeriod {
    MONTHLY = 'MONTHLY',
    YEARLY = 'YEARLY',
}

export enum SubscriptionStatus {
    ACTIVE = 'ACTIVE',
    PAST_DUE = 'PAST_DUE',
    CANCELED = 'CANCELED',
    TRIALING = 'TRIALING',
}

export enum JobStatus {
    PENDING = 'PENDING',
    PROCESSING = 'PROCESSING',
    COMPLETED = 'COMPLETED',
    FAILED = 'FAILED',
    CANCELED = 'CANCELED',
}

export enum JobType {
    PDF_MERGE = 'PDF_MERGE',
    PDF_SPLIT = 'PDF_SPLIT',
    PDF_COMPRESS = 'PDF_COMPRESS',
    PDF_TO_IMAGE = 'PDF_TO_IMAGE',
    IMAGE_TO_PDF = 'IMAGE_TO_PDF',
    PDF_TO_WORD = 'PDF_TO_WORD',
    OCR = 'OCR',
    REORDER_PAGES = 'REORDER_PAGES',
    ROTATE_PAGES = 'ROTATE_PAGES',
    PROTECT_PDF = 'PROTECT_PDF',
    STUDIO_PROCESS = 'STUDIO_PROCESS',
}

export enum PaymentStatus {
    PENDING = 'PENDING',
    PROCESSING = 'PROCESSING',
    COMPLETED = 'COMPLETED',
    FAILED = 'FAILED',
    REFUNDED = 'REFUNDED',
}

export enum CreditTransactionType {
    PURCHASE = 'PURCHASE',
    REFUND = 'REFUND',
    USAGE = 'USAGE',
    BONUS = 'BONUS',
    EXPIRATION = 'EXPIRATION',
}

export enum WebhookDeliveryStatus {
    PENDING = 'PENDING',
    DELIVERED = 'DELIVERED',
    FAILED = 'FAILED',
}

export enum CompressionLevel {
    LOW = 'low',
    MEDIUM = 'medium',
    HIGH = 'high',
}

export enum ImageFormat {
    PNG = 'png',
    JPEG = 'jpeg',
    WEBP = 'webp',
}

export enum PageRotation {
    ROTATE_90 = 90,
    ROTATE_180 = 180,
    ROTATE_270 = 270,
}

// ============================================================================
// Database Entities (matching Prisma schema)
// ============================================================================

export interface User {
    id: string;
    email: string;
    name: string;
    avatar?: string;
    role: UserRole;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export interface Team {
    id: string;
    name: string;
    slug: string;
    ownerId: string;
    description?: string | null;
    logo?: string | null;
    isActive: boolean;
    stripeCustomerId?: string | null;
    createdAt: Date;
    updatedAt: Date;
}

export interface TeamMember {
    id: string;
    teamId: string;
    userId: string;
    role: TeamMemberRole;
    joinedAt: Date;
    updatedAt: Date;
}

export interface Plan {
    id: string;
    name: string;
    slug: string;
    description?: string;
    price: number;
    stripePriceId?: string;
    billingPeriod: BillingPeriod;
    maxFilesPerDay: number;
    maxFileSize: number;
    maxBatchFiles: number;
    hasOcr: boolean;
    hasPriority: boolean;
    retentionDays: number;
    hasTemplates: boolean;
    apiRateLimitPerDay: number;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export interface Subscription {
    id: string;
    teamId: string;
    planId: string;
    status: SubscriptionStatus;
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
    stripeSubscriptionId?: string;
    stripePriceId?: string;
    stripeCustomerId?: string;
    pendingPlanId?: string;
    pendingChangeAt?: Date;
    canceledAt?: Date;
    trialEndsAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

export interface File {
    id: string;
    teamId: string;
    userId: string;
    filename: string;
    originalName: string;
    mimeType: string;
    size: number;
    s3Key: string;
    s3Bucket: string;
    uploadedAt: Date;
    expiresAt?: Date;
    deletedAt?: Date;
}

export interface Job {
    id: string;
    teamId: string;
    userId: string;
    type: JobType;
    status: JobStatus;
    priority: number;
    progress: number;
    config?: Record<string, any>;
    error?: string;
    queuedAt: Date;
    startedAt?: Date;
    completedAt?: Date;
    failedAt?: Date;
    expiresAt?: Date;
    version: number;
    parentJobId?: string;
    outputFileId?: string;
}

export interface ApiKey {
    id: string;
    teamId: string;
    name: string;
    keyPrefix: string;
    keyHash: string;
    isActive: boolean;
    rateLimitPerMinute: number;
    rateLimitPerDay: number;
    allowedIps: string[];
    lastUsedAt?: Date;
    expiresAt?: Date;
    createdAt: Date;
    createdBy: string;
}

export interface Payment {
    id: string;
    subscriptionId?: string;
    teamId?: string;
    amount: number;
    currency: string;
    status: PaymentStatus;
    provider: string;
    providerPaymentId?: string;
    stripeInvoiceId?: string;
    invoiceUrl?: string;
    receiptUrl?: string;
    type?: string;
    metadata?: Record<string, any>;
    paidAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreditWallet {
    id: string;
    teamId: string;
    userId: string;
    balance: number;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreditTransaction {
    id: string;
    walletId: string;
    userId: string;
    amount: number;
    type: CreditTransactionType;
    description?: string;
    metadata?: Record<string, any>;
    createdAt: Date;
}

export interface UsageEvent {
    id: string;
    teamId: string;
    jobId: string;
    eventType: string;
    fileSize: number;
    creditsCost: number;
    timestamp: Date;
}

export interface AuditLog {
    id: string;
    teamId: string;
    userId: string;
    action: string;
    resource: string;
    resourceId?: string;
    metadata?: Record<string, any>;
    ipAddress?: string;
    userAgent?: string;
    timestamp: Date;
}

// ============================================================================
// API DTOs
// ============================================================================

export interface RegisterDto {
    email: string;
    password: string;
    name: string;
    teamName: string;
}

export interface LoginDto {
    email: string;
    password: string;
}

export interface AuthResponse {
    accessToken: string;
    refreshToken: string;
    user: User;
    team: Team;
    tenant?: Team;
}

export interface UploadFileDto {
    file: File;
    expiresIn?: number;
}

export interface CreateJobDto {
    type: JobType;
    inputFileIds: string[];
    options?: Record<string, any>;
}

export interface JobResponse {
    id: string;
    type: JobType;
    status: JobStatus;
    progress: number;
    outputFiles: File[];
    error?: string;
    createdAt: Date;
}

export interface PaginationParams {
    page: number;
    limit: number;
}

export interface PaginatedResponse<T> {
    data: T[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

export interface CreateApiKeyDto {
    name: string;
    expiresIn?: number;
}

export interface ApiKeyResponse {
    id: string;
    name: string;
    key: string;
    createdAt: Date;
    expiresAt?: Date;
}

// ============================================================================
// Plan Limits
// ============================================================================

export interface PlanLimits {
    filesPerMonth: number | 'unlimited';
    maxFileSize: number; // in bytes
    apiAccess: boolean;
    maxTeamMembers: number | 'unlimited';
    prioritySupport: boolean;
    retentionDays: number;
}

// ============================================================================
// Utility Types
// ============================================================================

export type ApiError = {
    statusCode: number;
    message: string;
    error?: string;
    details?: any;
};

export type SuccessResponse<T = any> = {
    success: true;
    data: T;
};

export type ErrorResponse = {
    success: false;
    error: ApiError;
};

export type ApiResponse<T = any> = SuccessResponse<T> | ErrorResponse;

// ============================================================================
// Studio Types
// ============================================================================

export * from './studio';
