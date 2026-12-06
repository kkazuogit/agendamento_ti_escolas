-- Migration Sprint 3: suporte a cancelamento_em e refinamento de RLS em agendamentos

ALTER TABLE public.agendamentos
  ADD COLUMN IF NOT EXISTS cancelado_em timestamptz;

-- Permitir que admin também insira agendamentos se necessário, mantendo usuario comum restrito ao próprio id
DROP POLICY IF EXISTS "agendamentos_insercao_proprio" ON public.agendamentos;
CREATE POLICY "agendamentos_insercao_proprio"
  ON public.agendamentos FOR INSERT
  TO authenticated
  WITH CHECK (usuario_id = auth.uid() OR public.usuario_eh_admin());
