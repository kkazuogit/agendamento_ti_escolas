import { expect, test, type Page } from '@playwright/test';

async function fazer_login(pagina: Page, email: string, senha: string) {
  await pagina.goto('./');
  await pagina.getByTestId('input_email').fill(email);
  await pagina.getByTestId('input_senha').fill(senha);
  await pagina.getByTestId('btn_entrar').click();
  await expect(pagina.getByTestId('dashboard_casca')).toBeVisible();
}

test.describe('Fluxos Críticos E2E (Supabase Local)', () => {
  test('1. autentica perfis, valida controle de acesso e barra de acessibilidade', async ({
    page,
  }) => {
    await page.goto('./');

    await page.getByTestId('btn_fonte_aumentar').click();
    await expect(page.locator('html')).toHaveAttribute('data-tamanho-fonte', 'grande');

    await page.getByTestId('btn_alternar_tema').click();
    await expect(page.locator('html')).toHaveAttribute('data-tema', 'escuro');

    await page.getByTestId('btn_alternar_contraste').click();
    await expect(page.locator('html')).toHaveAttribute('data-alto-contraste', 'true');

    await fazer_login(page, 'professor@escola.local', 'Prof@123');
    await expect(page.getByTestId('nome_usuario_logado')).toHaveText('Professor João');
    await expect(page.getByTestId('badge_perfil_usuario')).toHaveText(/usuário/i);
    await expect(page.getByTestId('card_modulo_ativos')).toHaveCount(0);
    await expect(page.getByTestId('card_modulo_agendamentos')).toBeVisible();
    await expect(page.getByTestId('card_modulo_relatorios')).toBeVisible();

    await page.getByTestId('btn_sair').click();
    await expect(page.getByTestId('form_login')).toBeVisible();

    await fazer_login(page, 'admin@escola.local', 'Admin@123');
    await expect(page.getByTestId('card_modulo_ativos')).toBeVisible();
  });

  test('2. admin cadastra, exclui e desfaz exclusão de ativo de TI', async ({ page }) => {
    const codigo_patrimonio = `PAT-E2E-${Date.now()}`;

    await fazer_login(page, 'admin@escola.local', 'Admin@123');
    await page.getByTestId('btn_acessar_ativos').click();
    await expect(page.getByTestId('modulo_ativos')).toBeVisible();

    await page.getByTestId('btn_novo_ativo').click();
    await page.getByTestId('input_nome_ativo').fill('Tablet Samsung E2E');
    await page.getByTestId('input_codigo_patrimonio').fill(codigo_patrimonio);
    await page.getByTestId('input_categoria_ativo').fill('Tablet');
    await page.getByTestId('select_status_ativo').selectOption('disponivel');
    await page.getByTestId('btn_salvar_ativo').click();

    const linha_ativo = page.getByTestId(`item_ativo_${codigo_patrimonio}`);
    await expect(linha_ativo).toBeVisible();

    await page.getByTestId(`btn_excluir_ativo_${codigo_patrimonio}`).click();
    await expect(page.getByTestId('modal_confirmacao_exclusao')).toBeVisible();
    await page.getByTestId('btn_confirmar_exclusao').click();

    await expect(page.getByTestId('toast_desfazer')).toBeVisible();
    await expect(linha_ativo).toHaveCount(0);

    await page.getByTestId('btn_desfazer_exclusao').click();
    await expect(linha_ativo).toBeVisible();
  });

  test('3. professor cria agendamento, bloqueia conflito e cancela com desfazer', async ({
    page,
  }) => {
    await fazer_login(page, 'professor@escola.local', 'Prof@123');
    await page.getByTestId('btn_acessar_agendamentos').click();
    await expect(page.getByTestId('modulo_agendamentos')).toBeVisible();

    await page.getByTestId('select_ativo').selectOption('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1');
    await page.getByTestId('input_local_uso').fill('Sala 201');
    await page.getByTestId('input_data_inicio').fill('2027-09-10T09:00');
    await page.getByTestId('input_data_fim').fill('2027-09-10T10:00');
    await page.getByTestId('input_finalidade').fill('Aula de robótica E2E');
    await page.getByTestId('btn_agendar').click();

    await expect(page.getByTestId('alerta_sucesso_agendamento')).toBeVisible();

    await page.getByTestId('select_ativo').selectOption('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1');
    await page.getByTestId('input_local_uso').fill('Sala 202');
    await page.getByTestId('input_data_inicio').fill('2027-09-10T09:30');
    await page.getByTestId('input_data_fim').fill('2027-09-10T10:30');
    await page.getByTestId('input_finalidade').fill('Conflito E2E');
    await page.getByTestId('btn_agendar').click();

    await expect(page.getByTestId('alerta_erro_agendamento')).toBeVisible();

    const linha_criada = page
      .getByTestId('tabela_agendamentos')
      .locator('tr', { hasText: 'Aula de robótica E2E' })
      .first();
    await expect(linha_criada).toBeVisible();

    await linha_criada.locator('[data-testid^="btn_cancelar_agendamento_"]').click();
    await expect(page.getByTestId('modal_confirmacao_cancelamento')).toBeVisible();
    await page.getByTestId('btn_confirmar_cancelamento').click();

    await expect(page.getByTestId('toast_desfazer_cancelamento')).toBeVisible();
  });

  test('4. usuário acessa relatórios, alterna período e exporta CSV', async ({ page }) => {
    await fazer_login(page, 'admin@escola.local', 'Admin@123');
    await page.getByTestId('btn_acessar_relatorios').click();
    await expect(page.getByTestId('modulo_relatorios')).toBeVisible();

    await expect(page.getByTestId('card_total_agendamentos')).toBeVisible();
    await expect(page.getByTestId('card_agendamentos_ativos')).toBeVisible();
    await expect(page.getByTestId('card_agendamentos_cancelados')).toBeVisible();
    await expect(page.getByTestId('card_taxa_cancelamento')).toBeVisible();

    await page.getByTestId('btn_filtro_mensal').click();

    const promessa_download = page.waitForEvent('download');
    await page.getByTestId('btn_exportar_csv').click();
    const download = await promessa_download;

    expect(download.suggestedFilename()).toMatch(/^relatorio_mensal_.*\.csv$/);
    await expect(page.getByTestId('alerta_sucesso_relatorios')).toBeVisible();
  });
});
