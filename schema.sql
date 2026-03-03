-- Run this script in your Supabase SQL Editor to create the necessary tables

-- Drop existing tables if they exist (be careful in production!)
-- DROP TABLE IF EXISTS users, products, customers, audit_logs, billing_records, delivery_packages, password_reset_requests, settings CASCADE;

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL,
    "taxMode" TEXT,
    password TEXT,
    verified BOOLEAN DEFAULT false,
    "avatarUrl" TEXT,
    "joinedAt" TEXT,
    "lastDevice" TEXT,
    "lastLoginAt" TEXT,
    "loginCount" INTEGER DEFAULT 0,
    "unauthorizedAttempts" INTEGER DEFAULT 0
);

-- 2. Products Table
CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    "barcodeId" TEXT NOT NULL,
    type TEXT NOT NULL,
    purity TEXT NOT NULL,
    material TEXT NOT NULL,
    "taxMode" TEXT NOT NULL,
    "goldWeight" NUMERIC NOT NULL,
    "stoneWeight" NUMERIC NOT NULL,
    "totalWeight" NUMERIC NOT NULL,
    "imageUrl" TEXT,
    "makingCost" NUMERIC,
    status TEXT NOT NULL,
    "createdAt" TEXT NOT NULL,
    "createdBy" TEXT,
    "customerId" TEXT,
    "allottedBy" TEXT,
    "allottedAt" TEXT,
    "doubleVerifiedAllotment" BOOLEAN DEFAULT false,
    "batchId" TEXT
);

-- 3. Customers Table
CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    "uniqueName" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    address TEXT,
    city TEXT,
    pincode TEXT,
    landmark TEXT,
    gstin TEXT,
    pan TEXT,
    status TEXT NOT NULL,
    "joinedAt" TEXT NOT NULL,
    "totalGoldInventory" NUMERIC DEFAULT 0
);

-- 4. Audit Logs Table
CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    action TEXT NOT NULL,
    "performedBy" TEXT NOT NULL,
    role TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    details TEXT NOT NULL,
    status TEXT,
    "resolvedAt" TEXT
);

-- 5. Billing Records Table
CREATE TABLE IF NOT EXISTS billing_records (
    id TEXT PRIMARY KEY,
    "customerId" TEXT NOT NULL,
    material TEXT NOT NULL,
    "taxMode" TEXT NOT NULL,
    items JSONB NOT NULL,
    "totalFineGoldWeight" NUMERIC NOT NULL,
    "totalGoldValue" NUMERIC NOT NULL,
    "totalMakingCharges" NUMERIC NOT NULL,
    "totalTaxAmount" NUMERIC NOT NULL,
    "grandTotal" NUMERIC NOT NULL,
    status TEXT NOT NULL,
    "paymentReceived" BOOLEAN DEFAULT false,
    "paymentMode" TEXT,
    "goldReceived" BOOLEAN DEFAULT false,
    "createdAt" TEXT NOT NULL
);

-- 6. Delivery Packages Table
CREATE TABLE IF NOT EXISTS delivery_packages (
    "packageQrId" TEXT PRIMARY KEY,
    "billId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "productIds" JSONB NOT NULL,
    status TEXT NOT NULL,
    "dispatchedAt" TEXT NOT NULL,
    "deliveredAt" TEXT,
    "dispatchedBy" TEXT NOT NULL,
    "collectedAt" TEXT,
    "verifiedBy" TEXT,
    "adminVerifiedAt" TEXT,
    "adminVerifiedBy" TEXT,
    "customerVerifiedAt" TEXT
);

-- 7. Password Reset Requests Table
CREATE TABLE IF NOT EXISTS password_reset_requests (
    id TEXT PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "userName" TEXT NOT NULL,
    "userEmail" TEXT NOT NULL,
    "newPassword" TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    status TEXT NOT NULL
);

-- 8. Settings Table
CREATE TABLE IF NOT EXISTS settings (
    "goldRatePer10Gm" NUMERIC NOT NULL,
    "silverRatePer10Gm" NUMERIC,
    "isWorkingHoursActive" BOOLEAN DEFAULT false,
    "accessControl" JSONB,
    "companyName" TEXT,
    "companyLogo" TEXT,
    "companyGst" TEXT,
    "companyEmail" TEXT,
    "companyPhone" TEXT,
    "companyAddress" TEXT,
    "standardMakingRatePlain" NUMERIC,
    "standardMakingRateStone" NUMERIC,
    "costGstPercent" NUMERIC,
    "costHistory" JSONB
);

-- Disable Row Level Security (RLS) for all tables to allow anonymous access (for development/testing)
-- In a production environment, you should enable RLS and set up appropriate policies.
ALTER TABLE users DISABLE ROW LEVEL SECURITY;
ALTER TABLE products DISABLE ROW LEVEL SECURITY;
ALTER TABLE customers DISABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE billing_records DISABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_packages DISABLE ROW LEVEL SECURITY;
ALTER TABLE password_reset_requests DISABLE ROW LEVEL SECURITY;
ALTER TABLE settings DISABLE ROW LEVEL SECURITY;
