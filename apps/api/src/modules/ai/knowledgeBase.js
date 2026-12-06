/**
 * Papel de `knowledgeBase`: implementa regras de negócio do domínio e conversa com os serviços compartilhados e o banco sem depender da interface.
 * Este arquivo recebe ou produz dados para os módulos indicados pelos imports e exports abaixo.
 */
'use strict';

const STOP_WORDS = new Set([
  'a', 'as', 'ao', 'aos', 'com', 'como', 'da', 'das', 'de', 'do', 'dos', 'e',
  'em', 'eu', 'me', 'meu', 'minha', 'o', 'os', 'para', 'por', 'que', 'sem',
  'sistema', 'sobre', 'um', 'uma', 'no', 'na', 'nos', 'nas', 'quero', 'posso'
]);

const KNOWLEDGE_ARTICLES = Object.freeze([
  {
    id: 'accessibility-preferences',
    title: 'Preferências de acessibilidade no SGAC',
    keywords: ['acessibilidade', 'ativar', 'ativo', 'preferencias', 'configuracoes', 'configuracao', 'alto contraste', 'texto ampliado', 'aumentar texto', 'reduzir animacoes', 'movimento reduzido'],
    answer: 'Abra Configurações e procure a seção Acessibilidade. Lá você pode ativar alto contraste, ampliar o texto e reduzir animações. As opções ficam salvas no navegador e não alteram os dados acadêmicos da sua conta.',
    source: 'Configurações do SGAC',
    url: null
  },
  {
    id: 'accessibility-basics',
    title: 'Acessibilidade no SGAC',
    keywords: ['acessibilidade', 'wcag', 'norma', 'inclusao', 'acessivel', 'barreira', 'deficiencia'],
    answer: 'A meta recomendada para o SGAC é WCAG 2.2 nível AA. Ela organiza os requisitos em quatro princípios: perceptível, operável, compreensível e robusto. Para evoluir com segurança, combine verificação automática, teste completo por teclado, leitor de tela e avaliação com pessoas com deficiência. Um resultado automatizado sozinho não comprova conformidade.',
    source: 'WCAG 2.2 Quick Reference — W3C',
    url: 'https://www.w3.org/WAI/WCAG22/quickref/'
  },
  {
    id: 'keyboard-navigation',
    title: 'Navegacao por teclado',
    keywords: ['teclado', 'tab', 'shift', 'enter', 'escape', 'foco', 'navegar', 'mouse', 'atalho'],
    answer: 'Use Tab e Shift+Tab para percorrer os controles, Enter ou Espaço para acionar botões e Escape para fechar o assistente. O foco deve permanecer visível e seguir a ordem do conteúdo. Em diálogos, o foco entra no diálogo, não escapa enquanto ele está aberto e retorna ao controle que o abriu ao fechar.',
    source: 'Keyboard — WCAG 2.2 — W3C',
    url: 'https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html'
  },
  {
    id: 'screen-readers',
    title: 'Leitores de tela e estrutura',
    keywords: ['leitor', 'tela', 'nvda', 'voiceover', 'talkback', 'aria', 'rotulo', 'label', 'semantica', 'anunciar'],
    answer: 'O SGAC deve usar elementos HTML semânticos, títulos em ordem, nomes acessíveis nos controles e mensagens de estado que leitores de tela possam anunciar sem mover o foco. Prefira HTML nativo; ARIA só deve complementar uma semântica que HTML não ofereça. Gráficos precisam de uma descrição textual equivalente.',
    source: 'ARIA Authoring Practices Guide — W3C',
    url: 'https://www.w3.org/WAI/ARIA/apg/'
  },
  {
    id: 'visual-accessibility',
    title: 'Contraste, ampliacao e movimento',
    keywords: ['contraste', 'visao', 'baixa', 'daltonismo', 'cor', 'cores', 'zoom', 'ampliar', 'fonte', 'texto', 'movimento', 'animacao', 'animacao', 'refluxo'],
    answer: 'Para texto comum, WCAG AA pede contraste mínimo de 4,5:1; para texto grande, 3:1. Não dependa apenas de cores para indicar risco ou estado. A interface deve continuar funcional com zoom de 200%, sem rolagem horizontal desnecessária, e respeitar a preferência do sistema por movimento reduzido.',
    source: 'Contrast Minimum — WCAG 2.2 — W3C',
    url: 'https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html'
  },
  {
    id: 'accessible-forms',
    title: 'Formularios e mensagens de erro',
    keywords: ['formulario', 'form', 'campo', 'erro', 'senha', 'validacao', 'preencher', 'instrucoes'],
    answer: 'Associe cada campo a um rótulo visível, explique o formato esperado antes do envio e identifique erros em texto junto ao campo. Quando souber como corrigir, ofereça uma sugestão. Mantenha o foco e os valores preenchidos após um erro sempre que possível.',
    source: 'Input Assistance — WCAG 2.2 — W3C',
    url: 'https://www.w3.org/WAI/WCAG22/quickref/#input-assistance'
  },
  {
    id: 'assistant-usage',
    title: 'Como usar o assistente',
    keywords: ['assistente', 'ajuda', 'chat', 'perguntar', 'pergunta', 'consultar', 'comando', 'funciona'],
    answer: 'Você pode escrever a pergunta com suas palavras. O assistente responde orientações do SGAC e de acessibilidade a partir de conteúdo mantido no código. Consultas acadêmicas são somente de leitura e limitadas ao seu perfil autenticado. Não envie senhas nem dados pessoais desnecessários.',
    source: 'Guia de contribuicao do SGAC',
    url: null
  },
  {
    id: 'student-bulletin',
    title: 'Consultar o boletim e as matérias',
    keywords: ['boletim', 'materias', 'notas', 'nota', 'desempenho', 'periodo', 'pdf', 'bimestre', 'semestre', 'histórico', 'historico', 'dados atuais', 'fonte dos dados', 'matéria', 'disciplina', 'consultar nota'],
    answer: 'Consultar o boletim e interpretar os dados\n\n1. Abra Matérias para consultar as disciplinas e os indicadores disponíveis ao seu perfil.\n2. Selecione o período. O sistema indica se está exibindo dados atuais ou um histórico acadêmico salvo. Um histórico é uma fotografia dos dados daquele período; alterações feitas depois não mudam o snapshot já fechado.\n3. No perfil de aluno, use a opção de baixar o boletim em PDF para guardar ou imprimir uma cópia.\n4. Compare cada nota e frequência com a situação exibida. A visão de professor é limitada à disciplina atribuída; estudantes veem apenas seus próprios dados.\n\nSe uma disciplina ou período não aparecer, confirme se há cadastro ou histórico para essa seleção. O assistente não altera nem corrige registros: procure a equipe responsável pela seção acadêmica.',
    source: 'Guia de uso do SGAC — Matérias e boletim',
    url: null
  },
  {
    id: 'academic-life-attendance',
    title: 'Frequência e diários acadêmicos',
    keywords: ['frequencia', 'falta', 'faltas', 'presenca', 'diario', 'aula', 'lancar', 'justificada', 'justificar falta', 'presença', 'frequência', 'professor responsável'],
    answer: 'Como funcionam diário e frequência\n\n1. A equipe autorizada organiza o calendário e abre o diário para curso, turma, disciplina e período, atribuindo um professor responsável.\n2. O professor registra a aula com data, título e carga horária antes de lançar a frequência.\n3. Para cada estudante matriculado no diário, registra presença, falta ou falta justificada. Cada estudante só pode ter um registro por aula.\n4. O aluno consulta frequência e notas somente nos diários em que tem matrícula ativa. O professor lança informações apenas no diário formalmente atribuído a ele; a gestão atua dentro do curso ou escopo permitido pelo seu papel.\n5. Se algum registro estiver ausente, a frequência consolidada pode aparecer como incompleta. Faltas justificadas são mantidas separadas para não serem confundidas com presença.\n\nO assistente é somente leitura. Para registrar ou corrigir dados, use Vida acadêmica com a conta e a permissão apropriadas.',
    source: 'Guia de uso do SGAC — Vida acadêmica',
    url: null
  },
  {
    id: 'academic-periods-and-snapshots',
    title: 'Períodos acadêmicos e históricos salvos',
    keywords: ['período', 'periodo', 'histórico', 'historico', 'snapshot', 'fechado', 'encerrado', 'dados atuais', 'dados antigos', 'salvar período', 'comparar períodos', 'fonte'],
    answer: 'Períodos e históricos acadêmicos\n\nO SGAC pode mostrar os dados acadêmicos atuais ou um snapshot salvo por período. O dado atual acompanha os registros vigentes. O snapshot preserva uma fotografia do período no momento em que a gestão o salvou, inclusive a lista de estudantes daquele período.\n\nAo consultar um período, confira o indicador de origem exibido pela interface. Use o histórico para entender o que foi registrado no fechamento e a fonte atual para ver a situação mais recente. Criar ou substituir um snapshot é uma ação administrativa, não uma função do assistente.\n\nUma pessoa cadastrada depois do fechamento pode não aparecer no histórico antigo. Isso não significa necessariamente que o cadastro atual foi excluído.',
    source: 'Guia de uso do SGAC — períodos e snapshots acadêmicos',
    url: null
  },
  {
    id: 'academic-risk-indicators',
    title: 'Regras de risco e alerta acadêmico',
    keywords: ['nota', 'média', 'media', 'risco', 'alerta', 'limite', '70', '25%', 'faltas', 'frequência', 'frequencia', 'indicador', 'regular'],
    answer: 'Como ler risco e alerta\n\nNo acompanhamento legado do SGAC, nota abaixo de 70 ou faltas líquidas a partir de 25% indicam risco. Perto do limite pode aparecer um alerta. Risco e alerta são estados diferentes: alerta sinaliza proximidade, mas não deve ser tratado como risco.\n\nA frequência de um diário formal segue os registros de aula e mantém faltas justificadas em separado. Se ainda faltam lançamentos de frequência, o resumo pode ficar indisponível ou incompleto.\n\nEsses indicadores descrevem os registros acadêmicos disponíveis. Não são diagnóstico, previsão de evasão ou substituto para análise contextual e acolhimento da equipe. Para contestar uma nota ou falta, procure o professor ou a gestão responsável pelo registro.',
    source: 'README do SGAC — regras atuais dos indicadores acadêmicos',
    url: null
  },
  {
    id: 'role-access-and-scope',
    title: 'O que cada perfil pode consultar',
    keywords: ['perfil', 'permissão', 'permissoes', 'permissões', 'aluno', 'professor', 'coordenador', 'diretor', 'admin', 'acesso', 'escopo', 'curso', 'turma', 'disciplina', 'ver aluno'],
    answer: 'Perfis e alcance dos dados\n\n• Aluno: consulta o próprio boletim e a vida acadêmica dos diários em que está matriculado.\n• Professor: acompanha o escopo de curso, turma e disciplina autorizado e lança dados somente no diário atribuído.\n• Coordenador: acompanha e administra registros do próprio curso dentro das capacidades do perfil.\n• Diretor: administra estudantes e operações acadêmicas do próprio curso conforme as permissões disponíveis.\n• Admin: tem escopo global para as funções administrativas do SGAC.\n\nA API verifica as permissões em cada consulta e alteração; esconder uma opção na tela não é a única proteção. Se um aluno, disciplina ou botão não aparecer, isso pode indicar que a sessão não tem aquele escopo ou capacidade. Solicite a revisão ao administrador do SGAC.',
    source: 'README do SGAC — perfis e permissões',
    url: null
  },
  {
    id: 'academic-requests-and-documents',
    title: 'Requerimentos e documentos acadêmicos',
    keywords: ['requerimento', 'solicitação', 'solicitacao', 'pedido', 'documento', 'certificado', 'status', 'andamento', 'arquivar', 'período', 'periodo'],
    answer: 'Requerimentos e documentos\n\nEstudantes podem abrir requerimentos acadêmicos e acompanhar o status. Um requerimento pode estar aberto, em análise, concluído ou indeferido; a equipe autorizada do curso atualiza o andamento. Requerimentos podem estar associados a um período.\n\nA área de documentos mostra registros acadêmicos disponíveis ao perfil. Um documento pode ter referência externa, período e status disponível ou arquivado; o registro não significa que o SGAC tenha criado ou armazenado o arquivo externo.\n\nPara consultar, abra Vida acadêmica e escolha Requerimentos ou Documentos. Se não encontrar um item, confira o período e procure a secretaria ou equipe responsável. O assistente não protocola pedidos nem emite documentos.',
    source: 'Guia de uso do SGAC — requerimentos e documentos',
    url: null
  },
  {
    id: 'research-pipad',
    title: 'Pesquisa PIPAD e uso responsável dos dados',
    keywords: ['pesquisa', 'pipad', 'entrevista', 'questionário', 'questionario', 'consentimento', 'coorte', 'modelo', 'indicador experimental', 'exportação', 'exportacao', 'pseudonimizado'],
    answer: 'Área de pesquisa PIPAD\n\nA área PIPAD mantém registros de pesquisa separados do boletim acadêmico: perfis de coorte, respostas de questionários, entrevistas, versões de modelos experimentais e histórico de operações. O acesso às rotas de pesquisa é restrito a Admin. Questionários e entrevistas dependem de consentimento conforme o fluxo da aplicação.\n\nOs modelos registrados são experimentais e documentam versões e métricas; não devem ser apresentados como decisões automatizadas ou previsões validadas. A exportação é pseudonimizada, mas ainda exige cuidado ao compartilhar resultados.\n\nO assistente geral não abre registros de pesquisa nem muda consentimentos. A gestão autorizada deve usar a área própria e seguir a aprovação ética e as regras institucionais aplicáveis ao estudo.',
    source: 'Implementação do módulo de pesquisa PIPAD no SGAC',
    url: null
  },
  {
    id: 'student-first-access',
    title: 'Primeiro acesso e senha temporária',
    keywords: ['primeiro acesso', 'senha temporária', 'senha temporaria', 'trocar senha', 'redefinir senha', 'credencial', 'login', 'aluno novo', 'conta'],
    answer: 'Primeiro acesso do estudante\n\n1. Entre usando o usuário e a credencial temporária fornecidos pela gestão. A senha temporária é exibida uma única vez quando a conta é provisionada.\n2. Se o sistema solicitar, defina uma nova senha antes de continuar. Essa etapa é obrigatória em contas com credencial inicial.\n3. Depois do login, abra Configurações para atualizar sua senha e, se desejar, sua foto de perfil.\n\nSe a credencial não funcionar ou foi perdida, peça à gestão autorizada que emita uma nova credencial temporária. O assistente nunca solicita, recebe ou redefine senhas.',
    source: 'Guia de uso do SGAC — autenticação e credenciais temporárias',
    url: null
  },
  {
    id: 'statistics-and-data-coverage',
    title: 'Estatísticas e alcance dos indicadores',
    keywords: ['estatística', 'estatisticas', 'dashboard', 'gráfico', 'grafico', 'média', 'media', 'alunos', 'total', 'filtro', 'escopo', 'comparação', 'comparar'],
    answer: 'Estatísticas do painel\n\nO dashboard e a página Estatísticas resumem os estudantes que a sessão pode consultar. Filtros ajudam a explorar esse conjunto, mas não ampliam o acesso do perfil. As médias descrevem os registros disponíveis e podem esconder diferenças entre turmas, períodos ou disciplinas; verifique os filtros e a origem dos dados antes de comparar.\n\nO perfil de aluno vê informações próprias, não comparações coletivas. Professores recebem indicadores da disciplina atribuída e demais perfis veem o recorte autorizado por curso ou pelo escopo global do Admin.\n\nUm total ou média não substitui a consulta ao registro individual. O assistente não pode revelar nomes ou dados fora do seu escopo.',
    source: 'README do SGAC — dashboard, estatísticas e escopos',
    url: null
  },
  {
    id: 'assistant-knowledge-and-limits',
    title: 'Como a assistente responde e quais são seus limites',
    keywords: ['assistente', 'chat', 'resposta', 'base de conhecimento', 'fonte', 'modelo local', 'ollama', 'aprofundar', 'detalhar', 'limite', 'internet', 'histórico de conversa'],
    answer: 'Como funciona a assistente SGAC\n\nA assistente combina orientações revisadas no próprio projeto com consultas acadêmicas de leitura. Para perguntas acadêmicas, o servidor identifica a intenção e consulta somente funções que já aplicam o perfil e as permissões da sessão. O texto digitado não pode conceder acesso adicional.\n\nSe Ollama estiver configurado localmente, um modelo pode reorganizar a explicação a partir da resposta-base e do contexto permitido. O modelo não tem ferramentas para abrir o banco, navegar na internet ou alterar o sistema. Sem esse modelo, a resposta determinística continua disponível.\n\nA assistente não guarda histórico de conversa nem substitui a equipe acadêmica. Para obter mais detalhes, peça uma explicação sobre um assunto específico, como períodos, faltas, permissões ou requerimentos. Não envie senhas nem dados pessoais desnecessários.',
    source: 'Implementação do assistente SGAC e guia do projeto',
    url: null
  },
  {
    id: 'account-settings',
    title: 'Senha e foto do perfil',
    keywords: ['trocar senha', 'alterar senha', 'redefinir senha', 'foto perfil', 'foto', 'configuracoes conta', 'password'],
    answer: 'Senha e foto do perfil\n\n1. Abra Configurações no menu do sistema.\n2. Use os controles de senha para alterá-la ou os controles da foto para enviar, trocar ou remover sua própria imagem.\n3. Se a conta de aluno exigir a troca de uma senha temporária, conclua essa etapa antes de abrir as demais áreas.\n\nNunca envie sua senha pelo chat. O assistente não consegue alterar a senha por você.',
    source: 'Guia de uso do SGAC — Configurações',
    url: null
  },
  {
    id: 'academic-risk-meaning',
    title: 'Como interpretar os alertas acadêmicos',
    keywords: ['risco', 'alerta', 'nota baixa', 'faltas limite', 'evasao', 'evasão', 'indicador'],
    answer: 'Como interpretar os alertas acadêmicos\n\nO SGAC marca risco acadêmico quando a nota fica abaixo de 70 ou quando as faltas líquidas chegam a 25% ou mais. Próximo desses limites pode aparecer um alerta.\n\nEsse sinal descreve nota e frequência no acompanhamento acadêmico; não é um modelo preditivo de evasão nem substitui avaliação e acolhimento pela equipe responsável.',
    source: 'README do SGAC — regras atuais dos indicadores acadêmicos',
    url: null
  },
  {
    id: 'privacy-and-data',
    title: 'Privacidade das consultas',
    keywords: ['privacidade', 'dados', 'seguranca', 'seguro', 'permissao', 'permissoes', 'perfil', 'armazenar', 'historico', 'banco'],
    answer: 'O assistente não guarda histórico de conversa. A identidade e as permissões vêm da sessão do servidor, não do texto enviado. Consultas acadêmicas usam somente leitura e os campos autorizados para o perfil; perguntas de orientação usam a base local do projeto.',
    source: 'Implementacao do assistente SGAC',
    url: null
  }
]);

function normalize(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');
}

function tokenize(value) {
  return new Set(normalize(value)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2 && !STOP_WORDS.has(token)));
}

function searchKnowledgeBase(query, { limit = 3 } = {}) {
  const queryTokens = tokenize(query);
  if (!queryTokens.size) return [];

  return KNOWLEDGE_ARTICLES
    .map((article) => {
      const keywords = new Set(article.keywords.flatMap((keyword) => [...tokenize(keyword)]));
      const titleTokens = tokenize(article.title);
      const matchedTokens = [...keywords].filter((token) => queryTokens.has(token));
      const titleMatches = [...titleTokens].filter((token) => queryTokens.has(token));
      const score = matchedTokens.length ? matchedTokens.length + titleMatches.length * 2 : 0;
      return { article, score, matchedTokens };
    })
    .filter((match) => match.score > 0)
    .sort((left, right) => right.score - left.score || left.article.id.localeCompare(right.article.id))
    .slice(0, limit)
    .map(({ article, score, matchedTokens }) => ({
      id: article.id,
      title: article.title,
      answer: article.answer,
      source: article.source,
      url: article.url,
      score,
      matchedTokens
    }));
}

module.exports = { KNOWLEDGE_ARTICLES, searchKnowledgeBase };
