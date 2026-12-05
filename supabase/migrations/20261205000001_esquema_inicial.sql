-- Esquema inicial do Sistema de Agendamento de TI para Escolas

CREATE TABLE IF NOT EXISTS public.perfis (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome text NOT NULL,
  email text NOT NULL UNIQUE,
  perfil text NOT NULL DEFAULT 'usuario' CHECK (perfil IN ('admin', 'usuario')),
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ativos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  codigo_patrimonio text NOT NULL UNIQUE,
  categoria text NOT NULL,
  status text NOT NULL DEFAULT 'disponivel' CHECK (status IN ('disponivel', 'manutencao', 'inativo')),
  observacoes text DEFAULT '',
  excluido_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.agendamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ativo_id uuid NOT NULL REFERENCES public.ativos(id) ON DELETE RESTRICT,
  usuario_id uuid NOT NULL REFERENCES public.perfis(id) ON DELETE RESTRICT,
  data_inicio timestamptz NOT NULL,
  data_fim timestamptz NOT NULL,
  local_uso text NOT NULL,
  finalidade text NOT NULL,
  status text NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'cancelado')),
  excluido_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT check_intervalo_agendamento_valido CHECK (data_fim > data_inicio)
);

CREATE INDEX IF NOT EXISTS idx_agendamentos_ativo_periodo
  ON public.agendamentos (ativo_id, data_inicio, data_fim)
  WHERE status = 'ativo' AND excluido_em IS NULL;

-- Função auxiliar para verificar perfil admin sem recursão em RLS
CREATE OR REPLACE FUNCTION public.usuario_eh_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.perfis
    WHERE id = auth.uid()
      AND perfil = 'admin'
  );
$$;

-- Criação automática de perfil ao cadastrar usuário no Auth
CREATE OR REPLACE FUNCTION public.criar_perfil_novo_usuario()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.perfis (id, nome, email, perfil)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'nome'), ''), split_part(NEW.email, '@', 1)),
    NEW.email,
    'usuario'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_criar_perfil_usuario ON auth.users;
CREATE TRIGGER trg_criar_perfil_usuario
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.criar_perfil_novo_usuario();

-- Trava de conflito de horário (Double Booking)
CREATE OR REPLACE FUNCTION public.validar_conflito_agendamento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status_ativo text;
  v_excluido_ativo timestamptz;
BEGIN
  IF NEW.data_fim <= NEW.data_inicio THEN
    RAISE EXCEPTION 'A data de término deve ser posterior à data de início.';
  END IF;

  IF NEW.status = 'ativo' AND NEW.excluido_em IS NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext(NEW.ativo_id::text));

    SELECT status, excluido_em
      INTO v_status_ativo, v_excluido_ativo
      FROM public.ativos
     WHERE id = NEW.ativo_id;

    IF NOT FOUND OR v_excluido_ativo IS NOT NULL THEN
      RAISE EXCEPTION 'Ativo não encontrado ou excluído.';
    END IF;

    IF v_status_ativo <> 'disponivel' THEN
      RAISE EXCEPTION 'Ativo indisponível para agendamento no momento.';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.agendamentos a
      WHERE a.ativo_id = NEW.ativo_id
        AND a.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
        AND a.status = 'ativo'
        AND a.excluido_em IS NULL
        AND tstzrange(a.data_inicio, a.data_fim, '[)') && tstzrange(NEW.data_inicio, NEW.data_fim, '[)')
    ) THEN
      RAISE EXCEPTION 'Conflito de horário: o ativo já está agendado neste intervalo.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_conflito_agendamento ON public.agendamentos;
CREATE TRIGGER trg_validar_conflito_agendamento
  BEFORE INSERT OR UPDATE ON public.agendamentos
  FOR EACH ROW
  EXECUTE FUNCTION public.validar_conflito_agendamento();

-- Habilitar RLS em todas as tabelas
ALTER TABLE public.perfis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ativos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agendamentos ENABLE ROW LEVEL SECURITY;

-- Políticas RLS: perfis
CREATE POLICY "perfis_leitura_proprio_ou_admin"
  ON public.perfis FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.usuario_eh_admin());

CREATE POLICY "perfis_atualizacao_proprio"
  ON public.perfis FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND (
      perfil = (SELECT p.perfil FROM public.perfis p WHERE p.id = auth.uid())
      OR public.usuario_eh_admin()
    )
  );

-- Políticas RLS: ativos
CREATE POLICY "ativos_leitura_autenticados"
  ON public.ativos FOR SELECT
  TO authenticated
  USING (excluido_em IS NULL OR public.usuario_eh_admin());

CREATE POLICY "ativos_insercao_admin"
  ON public.ativos FOR INSERT
  TO authenticated
  WITH CHECK (public.usuario_eh_admin());

CREATE POLICY "ativos_atualizacao_admin"
  ON public.ativos FOR UPDATE
  TO authenticated
  USING (public.usuario_eh_admin())
  WITH CHECK (public.usuario_eh_admin());

CREATE POLICY "ativos_exclusao_admin"
  ON public.ativos FOR DELETE
  TO authenticated
  USING (public.usuario_eh_admin());

-- Políticas RLS: agendamentos
CREATE POLICY "agendamentos_leitura_autenticados"
  ON public.agendamentos FOR SELECT
  TO authenticated
  USING (excluido_em IS NULL OR usuario_id = auth.uid() OR public.usuario_eh_admin());

CREATE POLICY "agendamentos_insercao_proprio"
  ON public.agendamentos FOR INSERT
  TO authenticated
  WITH CHECK (usuario_id = auth.uid());

CREATE POLICY "agendamentos_atualizacao_proprio_ou_admin"
  ON public.agendamentos FOR UPDATE
  TO authenticated
  USING (usuario_id = auth.uid() OR public.usuario_eh_admin())
  WITH CHECK (usuario_id = auth.uid() OR public.usuario_eh_admin());

CREATE POLICY "agendamentos_exclusao_admin"
  ON public.agendamentos FOR DELETE
  TO authenticated
  USING (public.usuario_eh_admin());
