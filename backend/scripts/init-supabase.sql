-- =========================================================
-- Supabase Schema Initialization for Admin Dashboard
-- Run this script in the Supabase SQL Editor
-- =========================================================

-- 1. Create the high-performance document store table
CREATE TABLE IF NOT EXISTS public.app_documents (
  key VARCHAR(100) PRIMARY KEY,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for lightning-fast queries and JSON inspection
CREATE INDEX IF NOT EXISTS idx_app_documents_gin ON public.app_documents USING gin(data);

-- 2. Row Level Security (RLS)
-- By default, enable RLS and allow service_role key full access
ALTER TABLE public.app_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow service_role full access" 
ON public.app_documents 
FOR ALL 
TO service_role 
USING (true) 
WITH CHECK (true);

-- 3. Trigger to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_app_documents_updated_at ON public.app_documents;
CREATE TRIGGER trigger_app_documents_updated_at
BEFORE UPDATE ON public.app_documents
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();
