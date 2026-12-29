ALTER TYPE public.hazard_type ADD VALUE IF NOT EXISTS 'route_fermee';
ALTER TYPE public.hazard_type ADD VALUE IF NOT EXISTS 'patrouilleur';
ALTER TYPE public.hazard_type ADD VALUE IF NOT EXISTS 'meteo';
ALTER TYPE public.hazard_type ADD VALUE IF NOT EXISTS 'erreur_carte';
ALTER TABLE public.hazard_reports
  ADD COLUMN IF NOT EXISTS direction text CHECK (direction IN ('same', 'opposite')),
  ADD COLUMN IF NOT EXISTS heading real;
