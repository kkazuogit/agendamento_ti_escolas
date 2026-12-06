-- Migration: adiciona coluna atualizado_em e trigger automático para Optimistic Locking

ALTER TABLE public.ativos
  ADD COLUMN IF NOT EXISTS atualizado_em timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.agendamentos
  ADD COLUMN IF NOT EXISTS atualizado_em timestamptz NOT NULL DEFAULT now();

CREATE OR REPLACE FUNCTION public.atualizar_coluna_atualizado_em()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.atualizado_em = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ativos_atualizado_em ON public.ativos;
CREATE TRIGGER trg_ativos_atualizado_em
  BEFORE UPDATE ON public.ativos
  FOR EACH ROW
  EXECUTE FUNCTION public.atualizar_coluna_atualizado_em();

DROP TRIGGER IF EXISTS trg_agendamentos_atualizado_em ON public.agendamentos;
CREATE TRIGGER trg_agendamentos_atualizado_em
  BEFORE UPDATE ON public.agendamentos
  FOR EACH ROW
  EXECUTE FUNCTION public.atualizar_coluna_atualizado_em();
