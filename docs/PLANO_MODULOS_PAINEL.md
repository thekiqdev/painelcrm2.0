# Plano — Módulos do painel

Data: 2026-12-16

O cliente escolhe quais ferramentas do plano dele ficam visíveis. O menu fica só com o que ele usa. A mesma escolha vale no cadastro e em Configurações > Módulos. Desktop e celular têm layouts diferentes.

## Como está hoje

O cadastro público em `/cadastro` tem cinco passos, nesta ordem:

1. Identidade
2. Verificação
3. Administrador
4. Plano
5. Ativação (conversão)

Depois que a conta existe, o onboarding operacional pede empresa, equipe e WhatsApp. Não há pergunta sobre o que a pessoa vai usar.

O menu (sidebar no desktop e “Mais” no celular) mostra um item quando as duas coisas são verdadeiras:

- o plano inclui a feature (`plan_features`, ou um override comercial do superadmin em `tenant_feature_overrides`);
- o perfil do usuário tem permissão de ver aquele módulo.

Não existe um interruptor do próprio tenant. Quem entra num plano completo vê relacionamento, atendimento, cobrança, documentos, projetos, loja e financeiro de uma vez. Grupos do menu continuam no sidebar mesmo quando ficam vazios.

No celular, a barra de baixo é fixa: início, clientes, faturas e chat, mais o botão Mais. O “personalizar atalhos” só reordena e esconde atalhos neste aparelho. Não desliga o módulo para a empresa.

Configurações já tem dois layouts: no desktop, menu lateral e conteúdo; no celular, um hub de categorias e a seção em tela cheia. Não há item Módulos.

`tenant_feature_overrides` não serve para esta preferência. Essa tabela é o override comercial (o superadmin liga ou desliga uma feature por cima do plano). Se o cliente gravar “desligado” ali, mistura gosto de menu com direito do plano.

## Decisões

1. Nova tabela `tenant_workspace_modules` (`tenant_id`, `module_key`, `enabled`, `updated_by`, `updated_at`). Sem linha, o módulo conta como ligado. Quem já usa o painel não perde menu nenhum.
2. O que aparece é plano **e** preferência **e** permissão do usuário. A preferência não liga o que o plano não inclui. A permissão do perfil continua valendo: módulo ligado e usuário sem acesso continua sem ver o item.
3. Dashboard e Configurações não desligam. São a volta para o painel e o lugar de religar o resto.
4. Desligar esconde o menu e bloqueia a rota. Os dados ficam. Religar devolve o menu como estava.
5. Só o administrador do tenant altera. Os outros usuários só herdam o menu.
6. O passo “O que você vai usar?” entra no onboarding operacional, depois de Empresa e antes de Equipe. Nesse momento a conta e o plano já existem. Pular o passo liga tudo o que o plano inclui.
7. Configurações > Módulos usa o mesmo catálogo e a mesma gravação. Quem já é cliente limpa o menu por ali, sem refazer o cadastro.
8. WhatsApp no onboarding continua sendo a conexão do canal. Não vira um card de menu.

## Catálogo que o cliente vê

Agrupado como o menu, não como a lista técnica de `FEATURE_KEYS`. Cada card liga ou desliga as features da linha. Chaves internas (`chatbot_flows_runtime`, `message_templates`, `whatsapp`, `reports`) não aparecem como card solto.

| Grupo | Card | Features que o card cobre |
| --- | --- | --- |
| Relacionamento | Clientes | `clients` |
| Relacionamento | Leads | `leads` |
| Relacionamento | Agenda | `agenda` |
| Atendimento | Chat | `chat` (inclui o Kanban do chat) |
| Atendimento | Tickets | `tickets` |
| Atendimento | Chatbot | `chatbot_flows`, `chatbot_flows_runtime` |
| Cobrança | Faturas e assinaturas | `invoices` |
| Comercial | Propostas | `proposals` |
| Comercial | Ordens de serviço | `service_orders` |
| Comercial | Contratos | `contracts` |
| Comercial | Funil | `funnels` |
| Projetos | Projetos e tarefas | `projects`, `tasks` |
| Loja | Loja | `products` |
| Financeiro | Financeiro | `expenses`, `finance_goals` |

Card cujo plano não inclui a feature não aparece no cadastro. Em Configurações ele aparece apagado, com o texto “Não incluso no seu plano”, sem interruptor.

`dashboard`, `settings`, `message_templates`, `whatsapp` e `reports` não têm card. Acompanham só o plano. O runtime do chatbot segue o card Chatbot: desligar o card tira as duas chaves. WhatsApp da integração não segue o card Chat.

## Usabilidade

### Desktop — cadastro

Entra no shell que o onboarding operacional já usa: coluna da jornada à esquerda (300px) e conteúdo à direita (até 760px).

- Título: “O que você vai usar?”
- Subtítulo: “O painel mostra só o que estiver ligado. Dá para mudar depois em Configurações.”
- Cards em duas colunas. Cada card tem ícone, nome, uma linha do que faz e um interruptor.
- Títulos de grupo acima de cada bloco.
- Rodapé do conteúdo: “Usar tudo do plano” (secundário) e “Continuar” (primário).
- Contador curto: “8 de 12 ligados”.

### Celular — cadastro

Uma coluna, tela cheia, o mesmo shell com rodapé fixo que o cadastro já usa (`mobile-fixed`).

- Sem grade de duas colunas.
- Cada módulo é uma linha com altura mínima de 56px: ícone, nome, uma linha, interruptor à direita. A linha inteira alterna o interruptor.
- Título do grupo gruda no topo enquanto o grupo rola.
- Rodapé fixo, fora do scroll: “Usar tudo” e “Continuar”. O conteúdo reserva espaço para esse rodapé.

### Desktop — Configurações

Novo item **Módulos** em Geral, rota `/settings/modulos`, ao lado de Dados da Empresa.

- Mesmos cards, em duas colunas, na área de conteúdo (as 9 colunas que as outras seções já usam).
- O interruptor grava na hora. Texto de confirmação: “Menu atualizado.”
- Campo de busca no topo, porque a lista é maior do que no cadastro (inclui os apagados do plano).
- Módulo fora do plano fica visível e sem interruptor.

### Celular — Configurações

O hub de Configurações ganha o card Módulos na categoria Empresa.

- Toque abre a seção em tela cheia, com voltar, como as outras seções.
- A lista é a mesma do cadastro no celular: uma coluna, linha alta, grupos com título.
- A busca fica fixa embaixo do título.

### Barra de baixo do celular

Início permanece. Clientes, faturas e chat só ocupam um lugar se o módulo estiver ligado. Se estiver desligado, o lugar seguinte da barra sobe (a ordem de reserva é clientes, faturas, chat). O botão Mais continua. Atalho personalizado que aponta para módulo desligado sai da faixa.

Grupo do sidebar sem nenhum item visível não renderiza o título.

Quem estiver dentro de uma rota desligada vai para `/dashboard`.

## Etapas

### Etapa 1 — Catálogo e regra de efetivo ✅

Sem tela. Sem gravar preferência e sem mudar o menu.

- Catálogo em `packages/backend/src/constants/workspaceModules.ts` (`WORKSPACE_MODULE_CARDS`).
- `effectiveWorkspaceFeatures(planFeatures, preferences)`: plano (já com o override comercial) e preferência. Sem linha, permanece ligado. Preferência não liga o que o plano não tem. Chave desconhecida é ignorada; na repetição vale a última.
- Dashboard e Configurações ficam fora dos cards, junto com `message_templates`, `whatsapp` e `reports`.

### Etapa 2 — Gravação ✅

- Tabela `tenant_workspace_modules` na migration `371_tenant_workspace_modules.sql`. Sem linha, o módulo do plano continua ligado.
- `GET /api/settings/modules` devolve o catálogo com `includedInPlan`, `enabled` e `canEdit`.
- `PATCH /api/settings/modules` só o administrador do tenant. Chave fora do catálogo, chave repetida ou card fora do plano respondem 400. A gravação não mexe em `plan_features` nem em `tenant_feature_overrides`.
- `GET /api/auth/me/features`, `userHasFeature` e `tenantHasFeature` aplicam a preferência depois do conjunto comercial. Super admin continua recebendo todas as features.

### Etapa 3 — Menu e rotas ✅

- Sidebar, menu Mais e barra de baixo leem a feature efetiva (plano e preferência) e a permissão do perfil.
- Grupo do sidebar sem nenhum item visível não renderiza o título. O mesmo vale para a loja.
- Barra de baixo: início permanece; clientes, faturas e chat só ocupam lugar se estiverem ligados, e o próximo da reserva sobe.
- Atalho personalizado de módulo desligado sai do acesso rápido.
- URL de módulo desligado vai para `/dashboard`. A permissão do perfil continua valendo quando o módulo está ligado.

### Etapa 4 — Configurações > Módulos ✅

- Item **Módulos** em Geral, rota `/settings/modulos`, e no hub do celular na categoria Empresa.
- Desktop: cards em duas colunas. Celular: uma coluna, linha alta, busca fixa abaixo do título.
- O interruptor grava na hora e atualiza o menu. Confirmação: “Menu atualizado.”
- Módulo fora do plano aparece apagado, com “Não incluso no seu plano.”, sem interruptor.
- Quem não é administrador vê a lista e não altera.

### Etapa 5 — “O que você vai usar?” no onboarding ✅

- Novo passo do onboarding operacional, depois de Empresa e antes de Equipe.
- Reusa a lista de módulos da etapa 4, no layout de cadastro (jornada à esquerda no desktop, rodapé fixo no celular).
- Continuar grava a seleção. “Usar tudo do plano” e “Pular” gravam tudo ligado.
- Quem já concluiu o onboarding não vê este passo. Quem já estava na equipe ou no WhatsApp também não é trazido de volta.

### Etapa 6 — Fechamento

- Conferir os dois layouts nos dois lugares: cadastro e configurações, desktop e celular.
- Barra de baixo sem buraco quando clientes, faturas ou chat estão desligados.
- Religar devolve o item e os dados.
- Usuário que não é administrador vê o menu reduzido e não vê o interruptor.

## Fora deste plano

- Mudar o que cada plano vende.
- Esconder módulos por usuário (isso continua em Perfis de acesso).
- Apagar dados ao desligar.
- Transformar cada submenu do financeiro num card próprio.
- Trocar a conexão de WhatsApp do onboarding por um interruptor.
