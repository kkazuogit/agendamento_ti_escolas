-- Seed determinístico para ambiente local e testes E2E / integração

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

DO $$
DECLARE
  v_admin_id uuid := '11111111-1111-1111-1111-111111111111';
  v_prof_id uuid := '22222222-2222-2222-2222-222222222222';
BEGIN
  -- 1. Usuário Administrador (admin@escola.local / Admin@123)
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    is_sso_user
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_admin_id,
    'authenticated',
    'authenticated',
    'admin@escola.local',
    extensions.crypt('Admin@123', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}'::jsonb,
    '{"nome": "Administrador TI"}'::jsonb,
    now(),
    now(),
    false
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO auth.identities (
    id,
    user_id,
    provider_id,
    identity_data,
    provider,
    last_sign_in_at,
    created_at,
    updated_at
  ) VALUES (
    v_admin_id,
    v_admin_id,
    v_admin_id::text,
    jsonb_build_object('sub', v_admin_id::text, 'email', 'admin@escola.local'),
    'email',
    now(),
    now(),
    now()
  )
  ON CONFLICT (provider_id, provider) DO NOTHING;

  -- 2. Usuário Professor (professor@escola.local / Prof@123)
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    is_sso_user
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_prof_id,
    'authenticated',
    'authenticated',
    'professor@escola.local',
    extensions.crypt('Prof@123', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}'::jsonb,
    '{"nome": "Professor João"}'::jsonb,
    now(),
    now(),
    false
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO auth.identities (
    id,
    user_id,
    provider_id,
    identity_data,
    provider,
    last_sign_in_at,
    created_at,
    updated_at
  ) VALUES (
    v_prof_id,
    v_prof_id,
    v_prof_id::text,
    jsonb_build_object('sub', v_prof_id::text, 'email', 'professor@escola.local'),
    'email',
    now(),
    now(),
    now()
  )
  ON CONFLICT (provider_id, provider) DO NOTHING;

  -- Garantir perfis corretos na tabela public.perfis
  INSERT INTO public.perfis (id, nome, email, perfil)
  VALUES
    (v_admin_id, 'Administrador TI', 'admin@escola.local', 'admin'),
    (v_prof_id, 'Professor João', 'professor@escola.local', 'usuario')
  ON CONFLICT (id) DO UPDATE
    SET nome = EXCLUDED.nome,
        email = EXCLUDED.email,
        perfil = EXCLUDED.perfil;
END $$;

-- 3 ativos iniciais
INSERT INTO public.ativos (id, nome, codigo_patrimonio, categoria, status, observacoes)
VALUES
  (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
    'Notebook Dell Latitude 5430',
    'PAT-TI-001',
    'Notebook',
    'disponivel',
    'Equipamento com carregador e mouse sem fio.'
  ),
  (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2',
    'Projetor Epson PowerLite X49',
    'PAT-TI-002',
    'Projetor',
    'disponivel',
    'Acompanha cabo HDMI e controle remoto.'
  ),
  (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3',
    'Caixa de Som Amplificada JBL',
    'PAT-TI-003',
    'Áudio',
    'disponivel',
    'Acompanha microfone com fio.'
  )
ON CONFLICT (codigo_patrimonio) DO NOTHING;
