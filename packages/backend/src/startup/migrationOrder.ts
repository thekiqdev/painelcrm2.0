/**
 * Ordem canónica de migrations (`database/init`).
 * Ao adicionar ficheiro novo: incluir aqui (migrate.ts e migrationGuard usam esta lista).
 */
export const MIGRATION_ORDER = [
  '000_schema_migrations.sql',
  '01_create_users_and_auth.sql',
  '02_create_enums.sql',
  '03_create_permissions_and_roles.sql',
  '04_create_leads_and_clients.sql',
  '05_create_funnels.sql',
  '06_create_products.sql',
  '07_create_contracts.sql',
  '08_create_projects.sql',
  '09_create_tickets.sql',
  '10_create_whatsapp.sql',
  '11_create_tasks.sql',
  '12_create_proposals.sql',
  '13_create_finance.sql',
  '14_add_assignee_to_client_tasks.sql',
  '15_create_chat_tables.sql',
  '16_create_notifications_table.sql',
  '17_alter_chat_conversations_add_lead_id.sql',
  '18_add_chat_conversations_unique_constraint.sql',
  '19_add_connected_phone_to_instances.sql',
  '20_fix_conversations_last_message_at.sql',
  '21_create_message_templates.sql',
  '22_update_message_templates_structure.sql',
  '23_add_super_admin.sql',
  '24_plans_and_plan_features.sql',
  '25_seed_initial_plans.sql',
  '26_tenants_and_user_tenant.sql',
  '27_tenant_feature_overrides.sql',
  '28_tenant_plan_and_audit_log.sql',
  '29_system_features_table.sql',
  '30_tenants_created_via.sql',
  '31_superadmin_settings.sql',
  '32_migrate_old_users_to_tenants.sql',
  '33_tenant_billing.sql',
  '34_tenants_config.sql',
  '35_tenant_admin_notes_and_tags.sql',
  '36_tenant_limit_overrides.sql',
  '37_plans_whatsapp_limit_and_tenant_override.sql',
  '38_plans_plan_type_and_default.sql',
  '39_plan_interval_prices.sql',
  '40_tenant_billing_interval_extend.sql',
  '41_seed_default_plan.sql',
  '42_plans_benefits.sql',
  '43_plans_free.sql',
  '44_projects_wizard_foundation.sql',
  '45_projects_wizard_phase2.sql',
  '46_project_areas_and_versions.sql',
  '47_project_tasks_area_id.sql',
  '48_project_areas_responsible_ids.sql',
  '49_teams_and_team_members.sql',
  '50_projects_team_id.sql',
  '51_role_module_permissions.sql',
  '52_tenant_enabled_roles.sql',
  '53_tenant_custom_roles.sql',
  '54_projects_team_ids.sql',
  '55_project_areas_team_ids.sql',
  '56_project_area_comments.sql',
  '57_rls_tenant_isolation.sql',
  '58_user_permission_versions.sql',
  '59_asaas_integration_phase1.sql',
  '60_payment_gateway_configuration.sql',
  '61_payment_gateways_panel_phase1.sql',
  '62_payment_webhook_events_phase5.sql',
  '63_activation_plan_phase1.sql',
  '64_tenants_billing_contact.sql',
  '65_tenants_onboarding_completed.sql',
  '66_users_tenant_email_unique.sql',
  '67_subscriptions.sql',
  '68_tenant_billing_subscription_id.sql',
  '69_billing_recurring_jobs.sql',
  '70_customer_invoices.sql',
  '71_customer_invoices_manual_support.sql',
  '72_clients_cpf_cnpj.sql',
  '73_gateway_payment_generic_columns.sql',
  '74_drop_asaas_payment_columns.sql',
  '75_payment_status_check_multi_gateway.sql',
  '76_customer_invoice_items.sql',
  '77_payment_token_customer_invoices.sql',
  '78_customer_invoices_client_id_nullable.sql',
  '79_customer_charges.sql',
  '80_customer_invoice_items_advanced_schedule.sql',
  '81_customer_invoice_parent_child_e2.sql',
  '82_customer_invoice_payment_attempts.sql',
  '83_public_pay_card_idempotency.sql',
  '84_invoice_attempts_one_open_per_method.sql',
  '85_chat_conversations_link_hardening.sql',
  '86_client_timeline_events.sql',
  '87_users_global_email_whatsapp_unique.sql',
  '88_chat_instances_external_name_index.sql',
  '89_rls_sensitive_tables.sql',
  '90_checkout_trial_phase2.sql',
  '91_plans_trial_days_legacy_align.sql',
  '92_profiles_hide_activation_checklist.sql',
  '93_tenant_billing_payment_attempts.sql',
  '94_seats_commercial_policy.sql',
  '95_chat_conversations_canonical_identity.sql',
  /** Etapa 5 — atendimento / fila em `chat_conversations` + histórico auditável */
  '96_chat_conversations_attendance_etapa5.sql',
  /** RLS chat: `app.actor_user_id` + políticas SELECT/INSERT separadas */
  '97_rls_chat_app_actor_visibility.sql',
  '98_chat_conversations_assigned_team.sql',
  /** Kanban de conversas (/chat/kanbam): boards, colunas, cards + RLS */
  '99_chat_kanban_etapa_d2.sql',
  /** Fase 2 catálogo: store_banner_url, theme_key, theme_options em store_profiles */
  '100_store_profiles_media_theme.sql',
  /** MVP checkout loja: orders.customer_invoice_id + idempotência */
  '101_orders_store_checkout.sql',
  /** Checkout loja: habilitar por loja (default false) */
  '102_store_profiles_checkout_enabled.sql',
  '103_tenant_chat_templates.sql',
  /** Checkout loja: pedido vinculado ao cliente CRM */
  '104_orders_client_id.sql',
  /** Templates WhatsApp: categorias + templates com itens (sequência, delay, imagem) */
  '105_whatsapp_message_templates_module.sql',
  /** Templates WhatsApp: tipo automatic|model, document, media_url (bases que correram 105 antigo) */
  '106_whatsapp_templates_type_model_document.sql',
  /** Templates WhatsApp: upload de mídia com storage_path + metadados de ficheiro */
  '107_whatsapp_template_items_storage_upload.sql',
  /** Kanban: movimento automático por tempo (agendamentos) */
  '108_chat_kanban_scheduled_moves.sql',
  /** Kanban: visibilidade do board (tenant_all / restricted) + utilizadores e equipes */
  '109_chat_kanban_board_visibility.sql',
  /** Contratos: snapshot + document_frozen_at (Etapa 2 — travas de documento) */
  '110_contracts_document_freeze.sql',
  /** Contratos: token hash para link público de visualização (Etapa 3) */
  '111_contract_public_view_tokens.sql',
  /** Contratos: convites de assinatura pública por signatário (Etapa 4) */
  '112_contract_signer_signature_invites.sql',
  /** Contratos: hardening link público — cancelado não acessível por token (Etapa 6) */
  '113_contract_public_view_block_cancelled.sql',
  /** Contratos: link público provisionado na criação + ciphertext + visualização em rascunho */
  '114_contract_public_view_auto_provision.sql',
  /** Contratos: tax_id signatário + convite assinatura com fallback de documento */
  '115_contract_signers_tax_id_signature_invite_doc.sql',
  /** Contratos: modelo com valor padrão, título padrão e regras de vigência copiadas no contrato */
  '116_contract_templates_value_tenancy.sql',
  /** Contratos: contract_id na função pública de view (assinaturas + PDF por token) */
  '117_contract_public_view_contract_id.sql',
  /** Propostas: coluna preparatória proposal_id em customer_invoices (vínculo futuro com fatura) */
  '118_customer_invoices_proposal_id.sql',
  /** Propostas Etapa 2: invoiced, converted_invoice_id, timeline, unicidade fatura↔proposta */
  '119_proposals_etapa2_invoiced_timeline.sql',
  /** Propostas Etapa 3: tokens de link público (hash) */
  '120_proposal_public_view_tokens.sql',
  /** Propostas Etapa 4: política pós-aceite + eventos de integração */
  '121_proposals_etapa4_automation.sql',
  /** Propostas Etapa 5: webhooks outbound, entregas, permissões finas (module_extras) */
  '122_proposals_etapa5_outbound.sql',
  /** Gateway: métodos habilitados + padrão (pix/boleto/credit_card) */
  '124_payment_gateway_payment_methods.sql',
  /** Tenant: logos claro/escuro + endereço comercial (Configurações → Dados da Empresa) */
  '125_tenant_company_branding.sql',
  /** Propostas: lead_id (Kanban chat) + XOR com client_id */
  '126_proposals_lead_id.sql',
  /** Propostas: modelos dedicados (proposal_templates) */
  '128_proposal_templates.sql',
  /** Páginas públicas: funções SQL com logo clara/escura do tenant */
  '127_public_tenant_brand_sql_functions.sql',
  /** Motor Central de Notificações — núcleo mínimo (Fase 2) */
  '129_notifications_engine_core.sql',
  /** Billing: outcome explícito em jobs de recorrência (Etapa 1 observabilidade) */
  '130_billing_recurring_jobs_completion_outcome.sql',
  /** Motor de notificações — retry básico + índices operacionais (Fase 4) */
  '131_notifications_engine_retry_and_ops.sql',
  /** Fase 1 — persistência de horário recorrência/notificação por tenant */
  '137_tenant_billing_recurrence_preferences.sql',
  /** Fase 4 — agendamento inicial outbound (dispatch_not_before) */
  '138_notification_outbound_dispatch_not_before.sql',
  /** Motor de Notificações da PLATAFORMA — núcleo (Fase 2); domínio separado do tenant */
  '139_platform_notifications_engine_core.sql',
  /** Billing: cycle_key canónico YYYY-MM-DD + dedupe legado ISO */
  '140_billing_recurring_jobs_normalize_cycle_key.sql',
  /** Billing: subscription_cycles (Etapa 1) + RLS + flags + backfill idempotente */
  '141_subscription_cycles_phase1.sql',
  /** Motor da PLATAFORMA: trial started/ended + templates revisados */
  '142_platform_notifications_trial_and_template_refresh.sql',
  /** Billing: defaults ativos para flags subscription_cycles_* (painel Super Admin pode desligar) */
  '143_subscription_cycles_superadmin_defaults.sql',
  /** Cobrança SaaS: token público /saas-pay/:token (mesma tenant_billing) */
  '144_tenant_billing_platform_public_pay_token.sql',
  /** Notificação platform.billing.charge.created: merge billing.platform_invoice_url */
  '145_platform_notification_billing_platform_invoice_url.sql',
  /** Plataforma: opção de botão PIX copia e cola no WhatsApp (templates cobrança SaaS) */
  '146_platform_notification_whatsapp_pix_button.sql',
  '147_password_reset_whatsapp.sql',
  '148_tenants_recurring_invoice_generate_days_before_due.sql',
  /** Módulo financeiro Fase 1: contas, categorias, entradas e despesas (tenant-scoped) */
  '149_finance_module_phase1.sql',
  /** Modelo unificado /api/financial: financial_accounts, financial_transactions, expense_categories */
  '150_financial_unified.sql',
  /** Financeiro Fase 2: despesas recorrentes + ocorrências */
  '151_financial_recurring_expenses.sql',
  '152_financial_credit_cards.sql',
  '153_financial_cc_purchase_amount_mode.sql',
  /** Assinaturas CRM: ciclos ilimitados / max_cycles (relatórios e configuração) */
  '154_subscriptions_cycles_config.sql',
  /** Módulo Anúncios / Atualizações (Super Admin → tenants; obrigatório antes de 156_notifications_announcement_entity) */
  '154_announcements_module.sql',
  /** Financeiro: account_scope + transferências internas */
  '155_financial_accounts_scope_and_transfers.sql',
  /** Sininho: notificações de anúncio com entity_id/href (idempotência por user+announcement) */
  '156_notifications_announcement_entity.sql',
  /** Perfil: profiles (avatar, cargo, locale, timezone), tenants extra, user_password_change_codes */
  '157_profile_personal_and_password_change.sql',
  /** Perfil: users.avatar_url (fallback de avatar) */
  '158_users_avatar_url.sql',
  /** Google Calendar: OAuth por utilizador/tenant (tokens cifrados no backend) */
  '159_google_calendar_connections.sql',
  /** Páginas legais públicas (privacidade / termos), editadas pelo Super Admin */
  '160_legal_pages.sql',
  /** Rascunho vs publicado + migração de content_html legado */
  '161_legal_pages_draft_publish.sql',
  /** Contas financeiras ↔ gateway (Asaas, Mercado Pago) + transações automáticas */
  '162_financial_gateway_account_links.sql',
  /** Visibilidade por conta + permissões utilizador/equipa */
  '163_financial_account_visibility.sql',
  /** Google Calendar: colunas opcionais google_name / google_picture (userinfo) */
  '164_google_calendar_oauth_profile.sql',
  /** Módulo Agenda: compromissos, attendees, RLS, permissões e feature "agenda" */
  '165_appointments_module.sql',
  '166_appointment_reminders_log.sql',
  /** Motor de notificações: appointment.invited / appointment.reminder (Agenda → WhatsApp) */
  '167_notifications_appointment_events.sql',
  /** Atualização de textos padrão WhatsApp dos eventos de agenda */
  '168_refresh_appointment_whatsapp_templates.sql',
  /** Pós-compromisso comercial: status done + notas + outcome */
  '169_appointments_post_meeting_followup.sql',
  /** Motor de notificações: appointment.completed (resumo pós-compromisso) */
  '170_notifications_appointment_completed.sql',
  /** Agenda: lembrete 30m + compatibilidade reminder_type (60m/1h) */
  '171_appointment_reminder_types_30m.sql',
  /** Agenda Fase 4.2A: series de recorrencia simples */
  '172_appointments_recurrence_series.sql',
  /** Asaas: metadados para provisionamento automático de webhook por tenant */
  '173_asaas_webhook_auto_config_fields.sql',
  /** CRM: persistência de avatar WhatsApp (clients/leads) */
  '174_whatsapp_avatar_to_clients_leads.sql',
  /** Chat Engine Fase 2: identidade técnica multicanal do contato */
  '175_communication_contacts.sql',
  /** Agenda Fase 4.4: confirmação de presença */
  '176_appointments_attendance_status.sql',
  /** Agenda Fase 4.5: solicitação de confirmação via WhatsApp */
  '177_notifications_appointment_confirmation_request.sql',
  /** Agenda Fase 4.6: link público de confirmação */
  '178_appointments_public_confirmation_link.sql',
  /** Agenda Fase 4.8: logs de automações operacionais */
  '179_appointment_automation_logs.sql',
  /** Mercado Pago: catálogo gateway (Fase 2 OAuth — isolado do Asaas) */
  '180_mercado_pago_gateway_catalog.sql',
  /** Mercado Pago: tabela PKCE (code_verifier) para OAuth */
  '181_mercado_pago_oauth_pkce.sql',
  /** Chat Engine Fase 4: colunas multicanal em conversas/mensagens + índice username em communication_contacts */
  '182_chat_engine_multichannel_phase4.sql',
  /** Agenda Fase 5.1: disponibilidade tenant para remarcação pública */
  '183_appointment_availability_settings.sql',
  /** Agenda Fase 5.2: disponibilidade por utilizador (fallback tenant) */
  '184_appointment_user_availability_settings.sql',
  /** Chat Engine Fase 5: filas, status padronizados, transferências, SLA básico */
  '185_chat_engine_phase5_professional.sql',
  /** Agenda Fase 5.3: bloqueios de indisponibilidade (tenant / utilizador) */
  '186_appointment_availability_blocks.sql',
  /** Chat Engine Fase 6: automação, distribuição, SLA, regras */
  '187_chat_engine_phase6_automation.sql',
  /** Agenda Fase 5.4: feriados e bloqueio automático */
  '188_appointment_holidays.sql',
  /** Chat Engine Fase 7: logs, SLA por fila, regras UI */
  '189_chat_engine_phase7_operational_ui.sql',
  /** Chat Engine Fase 8: chatbot básico (tabela chat_bot_rules) */
  '190_chat_engine_phase8_chatbot.sql',
  /** Agenda Fase 5.7: capacidade por slot (público / mesmo responsável) */
  '191_appointment_capacity_per_slot.sql',
  /** Agenda Fase 5.8: tipos de compromisso (duração padrão / labels) */
  '192_appointment_type_settings.sql',
  /** Chat: resposta citada, comentários internos, notas CRM */
  '193_chat_collaboration.sql',
  '194_crm_notes_source_comment.sql',
  /** Inbox: preencher contact_avatar_url em notificações de chat antigas a partir da conversa */
  '195_notification_chat_contact_avatar_backfill.sql',
  /** Chat: client_message_id + índice único (idempotência outbound) */
  '196_chat_messages_client_message_id.sql',
  /** Chat: colunas de cache local de avatar WhatsApp (catálogo + metadados CDN) */
  '197_whatsapp_avatar_local_cache.sql',
  /** Super Admin: leads/grupos (import CSV) + disparos de anúncio por grupo de leads */
  '198_superadmin_marketing_leads.sql',
  /** WhatsApp Business Platform (Meta Cloud API) — provider whatsapp_official */
  '199_whatsapp_official_meta_cloud.sql',
  '200_whatsapp_official_campaigns_phase3.sql',
  '201_system_feature_flags.sql',
  '202_whatsapp_official_templates_meta_columns.sql',
  '203_asaas_disable_customer_notifications_default.sql',
  '204_admin_script_runs.sql',
  '205_media_assets.sql',
  '206_chat_avatar_cache_worker.sql',
  /** Google Drive: OAuth por tenant + pastas empresa / Clientes no Drive */
  '207_tenant_google_drive_integrations.sql',
  /** Google Drive: pastas por cliente (Arquivos, Contratos, Propostas, Faturas) */
  '208_client_google_drive_folders.sql',
  /** Google Drive: metadados de upload em Cliente > Arquivos */
  '209_client_google_drive_files.sql',
  /** Google Drive: pastas criadas pelo utilizador em Cliente > Arquivos */
  '212_client_google_drive_user_folders.sql',
  /** Google Drive: upload_status / índice local em client_google_drive_files */
  '213_client_google_drive_files_upload_status.sql',
  /** Google Drive: pasta Projetos por cliente */
  '242_client_google_drive_folder_projetos.sql',
  /** Google Drive: pastas por projeto (Releases / versão) */
  '243_project_google_drive_folders.sql',
  '210_uazapi_webhook_instance_secret_hardening.sql',
  '211_chat_conversations_attendance_status_default_fix.sql',
  /** Chat Fase 2: conversation_type (direct/group/community) para grupos WhatsApp */
  '214_chat_conversations_conversation_type.sql',
  /** Chat Fase 3: auditoria de administração de grupos WhatsApp (UazAPI) */
  '215_chat_group_admin_audit.sql',
  '216_chat_group_admin_audit_success.sql',
  /** Kanban: tags por tenant + automação de entrada por tag */
  '217_chat_kanban_tags.sql',
  /** Kanban: cor opcional em chat_kanban_tags */
  '219_chat_kanban_tags_color.sql',
  '218_chat_kanban_scheduled_moves_to_board.sql',
  /** system_feature_flags: grupos WhatsApp UazAPI (default on; Super Admin) */
  '218_whatsapp_groups_system_feature_flag.sql',
  /** user_password_change_codes: purpose password | profile_edit (código para editar perfil) */
  '220_user_password_change_codes_purpose.sql',
  /** Billing: snapshot de preço contratado em subscriptions (sem alterar motor de renovação) */
  '221_subscriptions_pricing_snapshot.sql',
  /** Atualizações: índice por user_id para contagem de não lidas */
  '222_announcement_reads_user_id_idx.sql',
  /** WhatsApp: índice user_id + external_instance_name (webhook / resolução) */
  '223_chat_instances_user_external_name_idx.sql',
  /** Mensagens de texto agendadas (worker + UI chat) */
  '224_chat_scheduled_messages.sql',
  /** Chat: auditoria remoção sistema (conversas) */
  '225_chat_conversation_system_delete_audit.sql',
  /** Utilizadores: prefixo opcional *nome* em mensagens manuais do chat */
  '226_users_chat_show_sender_name.sql',
  /** Auditoria: admin altera perfil/senha de utilizadores do tenant */
  '227_tenant_user_admin_audit.sql',
  /** Motor da plataforma: canal e-mail + template account.created */
  '228_platform_notifications_email_channel.sql',
  /** Motor da plataforma: templates e-mail comerciais + trial.expiring / charge.overdue */
  '229_platform_notifications_email_business_events.sql',
  /** Suporte da plataforma (chamados + WhatsApp Super Admin) */
  '230_platform_support.sql',
  /** Meta Pixel / tracking (Super Admin) */
  '231_platform_tracking_settings.sql',
  /** UTM / fbclid no cadastro */
  '232_tenant_marketing_attribution.sql',
  /** Versões de projeto avançado + version_id em tarefas */
  '233_project_versions_phase2.sql',
  /** Ciclo de vida de versões/releases de projetos avançados */
  '234_project_versions_lifecycle.sql',
  /** Financeiro real do projeto: customer_invoices + finance_expense_entries */
  '235_project_financial_links.sql',
  /** project_id em financial_transactions (despesa projeto → financeiro unificado) */
  '236_financial_transactions_project_id.sql',
  /** Corrige status completed em despesas de projeto marcadas como pagas só no metadata */
  '237_fix_project_expense_paid_status.sql',
  /** Portal público de tickets por slug do tenant (/suporte/:slug) */
  '238_tenant_support_public_portal.sql',
  /** Coluna clients.whatsapp para matching com portal público */
  '239_clients_whatsapp.sql',
  /** Portal suporte: alinhar slug guardado ao tenants.slug */
  '240_support_portal_sync_slug_to_tenant.sql',
  /** Tickets: lead_id (portal / matching telefone) */
  '241_tickets_lead_id.sql',
  '242_ticket_messages_metadata.sql',
  '243_tickets_last_customer_reply_at.sql',
  '244_notifications_category.sql',
  '245_tickets_public_access_token.sql',
  '246_ticket_created_message_template_public_link.sql',
  '247_platform_support_ticket_notifications.sql',
  '248_billing_ops_heartbeat.sql',
  '249_billing_recovery_audit.sql',
  /** Signatários: WhatsApp opcional por convite */
  '134_contract_signers_whatsapp_phone.sql',
  /** Notificações: merge fields contract.sent por signatário */
  '135_notifications_contract_sent_signer_merge_fields.sql',
  /** Contratos: PDF com assinatura online (campos, auditoria, storage keys) */
  '250_contract_pdf_signature.sql',
  /** Campos PDF vinculados a contract_signers + template e-mail contract.sent */
  '251_contract_signature_fields_signer_id.sql',
  '252_contract_pdf_extra_pages_overlay.sql',
  '253_platform_feature_flags_p0.sql',
  '254_outbox_events_p0.sql',
  '255_platform_worker_heartbeats_p0.sql',
  '256_communication_messages_p0.sql',
  '257_workflow_automation_p0.sql',
  '258_acquisition_foundation_p0.sql',
  '259_superadmin_ops_tenant_p0.sql',
  '260_chat_kanban_operational_lead_cards.sql',
  '261_platform_signup_entry_config.sql',
  '262_acquisition_onboarding_sessions.sql',
  '263_onboarding_wizard_foundation.sql',
  '264_ops_kanban_canonical_board_guard.sql',
  '265_ops_lifecycle_transitions.sql',
  '266_ops_trial_recovery_columns.sql',
  '267_tenant_commercial_overrides.sql',
  '268_tenant_commercial_override_audit.sql',
  '269_ops_trial_engagement_columns.sql',
  '270_ops_gateway_rollout.sql',
  '271_signup_phone_verifications.sql',
  '272_platform_growth_settings.sql',
  '273_chat_kanban_scheduled_moves_acquisition_lead.sql',
  '274_chat_kanban_single_active_lead_card.sql',
  '275_acquisition_lead_stage_qualified.sql',
  /** Sprint S1: assinaturas CRM semanais (subscriptions.billing_interval) */
  '276_subscriptions_billing_interval_weekly_crm.sql',
  /** Sprint S2.1: contrato da assinatura CRM (subscription_change_events) */
  '277_subscription_change_events.sql',
  /** Sprint S2.4: pause/resume/reactivate em subscription_change_events */
  '278_subscription_change_events_lifecycle.sql',
  /** Sprint 2.1: Billing Plan V2 (fundação — motor legado inalterado) */
  '279_billing_plans.sql',
  /** Sprint 2.1A: domain hardening — plan_number, revision, state, strategy */
  '280_billing_plans_domain_hardening.sql',
  /** Sprint 2.2: Billing Plan Items (regra de cobrança — motor legado inalterado) */
  '281_billing_plan_items.sql',
  /** Sprint 2.2A: Billing Item versioning, definition hash, effective dates */
  '282_billing_plan_item_versioning.sql',
  /** Sprint 2.3: Shadow Mode audit reports */
  '283_billing_shadow_reports.sql',
  /** Sprint 2.3B: Billing Consistency Validator reports */
  '284_billing_consistency_reports.sql',
  /** Sprint 2.3D: Projection columns on shadow reports */
  '285_billing_shadow_reports_projection.sql',
  /** Sprint 2.3E: Migration Readiness reports */
  '286_billing_migration_readiness_reports.sql',
  /** Sprint 2.3F: Migration Simulation reports */
  '287_billing_migration_simulation_reports.sql',
  /** Sprint 2.3G: Cutover Orchestrator reports */
  '288_billing_cutover_reports.sql',
  /** Sprint 2.4A: Certification Suite reports */
  '289_billing_certification_reports.sql',
  /** Sprint 3.2B: billing_strategy GA cleanup */
  '290_billing_strategy_ga_cleanup.sql',
  /** Phase 0: WhatsApp archive flag (CRM-owned wa_archived) */
  '291_chat_conversations_wa_archived.sql',
  /** Phase 0: clear polluted wa_archived from inbox */
  '292_chat_conversations_wa_archived_inbox_repair.sql',
  /** WI2: preço por instância WhatsApp + snapshot contratual preparado */
  '293_plan_interval_prices_price_per_instance.sql',
  /** WI3: billing_reason instance_addon + pending pointer */
  '294_instance_addon_billing.sql',
  /** WI4: schedule redução de conexões WhatsApp no próximo ciclo */
  '295_whatsapp_instances_schedule_next_cycle.sql',
  /** WR1: roteamento instância WhatsApp por purpose (invoice/module) */
  '296_tenant_whatsapp_instance_routing.sql',
  /** WR3: sticky chat_instance_id no retry outbound */
  '297_notification_outbound_dispatch_chat_instance.sql',
  /** Billing 2.0 S2 — Collection Policy + billing_audit_events */
  '298_billing2_collection_policy_and_audit.sql',
  /** Billing 2.0 — seeds platform_feature_flags namespace billing2 */
  '299_billing2_platform_feature_flags.sql',
  /** Billing 2.0 S9 — token cartão gateway-safe em subscriptions */
  '300_billing2_subscription_card_token.sql',
  /** Billing 2.0 S10 — Pix Automático authorization_id + status */
  '301_billing2_pix_automatic_authorization.sql',
  /** Billing 2.0 S11 — multi_gateway flag + Stripe skeleton catalog */
  '302_billing2_multi_gateway.sql',
  /** CRM0 — Pix Automático clientes do tenant (flag crm.pix_automatic default OFF) */
  '303_crm_pix_automatic_platform_flag.sql',
  /** CRM1 — índice pix auto em subscriptions type=customer */
  '304_crm_pix_automatic_customer_index.sql',
  /** CRM8 — status requested (intenção sem fatura / sem auth Asaas) */
  '305_crm_pix_automatic_requested_status.sql',
  /** Sprint 3 ciclos — status completed + ended_reason (fim natural max_cycles) */
  '306_subscriptions_completed_cycles_exhausted.sql',
  /** Sprint 5.1 — antecipação de geração separada para assinaturas weekly */
  '307_tenants_recurring_generate_days_before_weekly.sql',
  /** Chatbot Flows S0 — tabela multi-flow + draft_graph + módulo/feature */
  '308_chatbot_flows.sql',
  /** Chatbot Flows S1 — versões publicadas imutáveis */
  '309_chatbot_flow_versions.sql',
  /** Chatbot Flows S3 — sessões runtime WhatsApp + feature chatbot_flows_runtime */
  '310_chatbot_flow_sessions.sql',
  /** Chatbot Flows S4 — delay resume_at + waiting_delay */
  '311_chatbot_flow_delay.sql',
  /** Chatbot Flows S5 — waiting_http */
  '312_chatbot_flow_http.sql',
  /** Chatbot Flows — webhook_in token index */
  '313_chatbot_flow_webhook_in.sql',
  /** Chatbot Flows S18 — timeout wait_input/menu + índice resume_at */
  '314_chatbot_flow_input_timeout.sql',
  /** Chatbot Flows S28 — sample URL fixa (captura sem runtime) */
  '315_chatbot_flow_webhook_sample.sql',
  /** Chatbot Flows S28.1 — sessão órfã (conversation_id nullable) */
  '316_chatbot_flow_sessions_orphan.sql',
  /** Chatbot Flows S29.1 — idempotência ensure_conversation */
  '317_chatbot_flow_ensure_idempotency.sql',
  /** M5 S1 — Partner channel foundation */
  '318_partner_channel_s1.sql',
  /** M5 S2.1 — Partner flags no Super Admin Feature Flags */
  '319_partner_feature_flags_admin.sql',
  /** M5 S3 — partner sell plans */
  '320_partner_sell_plans.sql',
  /** M5 S4 — acquisition partner/seller attribution */
  '321_partner_acquisition_attribution.sql',
  /** M5 S5 — commission rules + ledger + payouts */
  '322_partner_commission_s5.sql',
  /** M5 S6 — partner suspension + customer migration D15 */
  '323_partner_suspension_migration_s6.sql',
  /** M5 — partner tenants skip SaaS onboarding */
  '324_partner_onboarding_skip.sql',
  /** M5 — created_via partner (manual customer) */
  '325_partner_created_via.sql',
  /** M5 — customer ↔ partner sell plan */
  '326_partner_customer_sell_plan.sql',
  /** M5 — trial_days em partner_sell_plans */
  '327_partner_sell_plan_trial.sql',
  /** Chatbot Flows S36 — CPF/CNPJ no lead */
  '328_leads_cpf_cnpj.sql',
  /** M5-W Sprint 1 — wholesale plans + license ledger */
  '329_partner_wholesale_s1.sql',
  /** M5-W Sprint 2 — wholesale subscription link + billing_reason partner_wholesale */
  '330_partner_wholesale_s2.sql',
  /** M5-W Sprint 3 — billing_reason partner_license_topup */
  '331_partner_license_topup_s3.sql',
  /** M5-W Sprint 4 — past_due + legado */
  '332_partner_wholesale_s4.sql',
  /** M5-W Block S1 — dias para freeze Partner após vencimento */
  '333_partner_wholesale_block_s1.sql',
  /** M5-W Block S3 — override block_after_days por Partner */
  '334_partner_wholesale_block_s3.sql',
  /** License S1 — included_seats / extra_seats no pool */
  '335_partner_license_seat_breakdown_s1.sql',
  /** License S3 — ledger reason topup_downgrade */
  '336_partner_license_downgrade_s3.sql',
  /** CA S2 — asaas_subscription_id em subscriptions SaaS */
  '337_subscriptions_asaas_subscription_id_ca_s2.sql',
  /** TD S0 — flags tenant.custom_domain_v1 (loja | chamados) */
  '338_tenant_custom_domain_flags_s0.sql',
  /** TD S1 — tenant_hosts schema */
  '339_tenant_hosts_s1.sql',
  /** Catálogo — enable_products / enable_services na loja */
  '340_store_profiles_catalog_types.sql',
  /** TD — custom domain ON por padrão para todos os tenants */
  '341_tenant_custom_domain_default_on.sql',
  /** PV S1 — product_variants + has_variants / track_inventory + cart/order.variant_id */
  '342_product_variants_pv_s1.sql',
  /** PV S3 — products.external_id para upsert import Woo */
  '343_products_external_id_pv_s3.sql',
  /** Loja — compra via WhatsApp (além do checkout) */
  '344_store_profiles_whatsapp_purchase.sql',
  /** Loja — template da mensagem de compra via WhatsApp */
  '345_store_whatsapp_purchase_message.sql',
  /** TD — domínio personalizado always-on + CNAME sem env dedicada */
  '346_tenant_custom_domain_always_on.sql',
  /** IX0 — flags i18n / multicurrency / Stripe tenant (default OFF; sem efeito de runtime) */
  '347_ix0_i18n_currency_flags.sql',
  /** IX1 — profiles.locale é a preferência de idioma do usuário (pt-BR, en, es) */
  '348_ix1_profile_locale_comment.sql',
  /** IX3 — planos por moeda + traduções de catálogo */
  '349_ix3_plan_multicurrency.sql',
  /** IX4 — stripe_price_id, ids de subscription Stripe, idempotência de webhook */
  '350_ix4_stripe_platform.sql',
  /** IX6 — templates en/es de boas-vindas e código de senha */
  '351_ix6_account_locale_templates.sql',
  /** IX9 — templates en/es dos eventos de plataforma (e-mail e WhatsApp) */
  '352_ix9_platform_locale_templates.sql',
  /** PE3 — cf_* em partner_profiles + flag partner.edge_cloudflare_saas_v1 */
  '353_partner_edge_cloudflare_saas_pe3.sql',
  /** TE2 — cf_* em tenant_hosts + flag tenant.edge_cloudflare_saas_v1 */
  '354_tenant_edge_cloudflare_saas_te2.sql',
  /** API etapa 1 — api_keys + flag api.keys_v1 */
  '355_api_keys.sql',
  /** API etapa 2 — Idempotency-Key do POST /api/v1/leads */
  '356_api_idempotency_keys.sql',
  /** API etapa 4 — flag ligada para todos os tenants */
  '357_api_keys_default_on.sql',
  /** Observação de texto no cadastro de lead e de cliente */
  '358_lead_client_observacao.sql',
  /** Leads ainda não abertos — badge do menu */
  '359_leads_seen_at.sql',
  /** OS-S1 — ordens de serviço (schema + feature + permissões) */
  '360_service_orders_module.sql',
  /** OS-S4 — assinatura online (signers, view tokens, invites + eventos notificação) */
  '361_service_orders_signature.sql',
  /** OS-S5 — fatura a partir da OS (customer_invoices.service_order_id) */
  '362_customer_invoices_service_order_id.sql',
  /** OS-S6 — visita técnica: appointments.service_order_id + FK OS.appointment_id */
  '363_appointments_service_order_id.sql',
  /** S10 — endereços do cliente (N por cliente + ViaCEP / prefill OS) */
  '364_client_addresses.sql',
  /** Localização: moedas habilitadas + padrão do tenant */
  '365_tenant_localization_currencies.sql',
  /** OS: status sent + notificação service_order.shared (link de visualização) */
  '366_service_orders_sent_status_and_shared_notification.sql',
  /** Cliente — CPF, CNPJ, RG, razão social e documento de cobrança */
  '370_clients_cpf_cnpj_split.sql',
  /** Módulos do painel — preferência do tenant, sem alterar o override comercial */
  '371_tenant_workspace_modules.sql',
  /** Onboarding — etapa "O que você vai usar?" entre empresa e equipe */
  '372_onboarding_modules_step.sql',
  'create-admin-user.sql',
];
