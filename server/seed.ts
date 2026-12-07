import { db } from './db.ts';

const IMG = {
  hero: '/src/assets/images/hero_confeitaria_atelier_1796656275572.jpg',
  gelados: '/src/assets/images/module_gelados_artesanais_1796656275949.jpg',
  rissois: '/src/assets/images/module_rissois_salgados_1796656276162.jpg',
  bolos: '/src/assets/images/module_bolos_decoracao_1796656276841.jpg',
  sumos: '/src/assets/images/module_sumos_bebidas_1796656276989.jpg',
  bolas: '/src/assets/images/module_bolas_berlim_1796656277807.jpg',
};

export function seedInitialData() {
  // Clean up any deprecated slogan values if migrating existing DB
  db.prepare("UPDATE platform_settings SET value = 'Academia Digital de Produção, Empreendedorismo, Marketing e Vendas' WHERE key = 'academy_slogan'").run();
  db.prepare("UPDATE platform_settings SET value = 'Formação, Negócios e Vendas' WHERE key = 'academy_tagline'").run();
  db.prepare("UPDATE platform_settings SET value = 'false' WHERE key = 'auto_release_on_proof'").run();
  db.prepare('UPDATE lessons SET is_free_preview = 0').run();

  const roleCount = db.prepare('SELECT COUNT(*) as count FROM roles').get() as { count: number };
  if (roleCount.count === 0) {
    db.prepare('INSERT INTO roles (name, description) VALUES (?, ?)').run(
      'student',
      'Membro com acesso condicionado a assinatura activa e validação administrativa.'
    );
    db.prepare('INSERT INTO roles (name, description) VALUES (?, ?)').run(
      'admin',
      'Administradora com controlo integral de membros, assinaturas, faturamento, cursos e materiais.'
    );
  }

  const settingsCount = db.prepare('SELECT COUNT(*) as count FROM platform_settings').get() as { count: number };
  if (settingsCount.count === 0) {
    const defaults: Array<[string, string]> = [
      ['academy_name', 'CONFEITEIRA MILIONÁRIA'],
      ['academy_slogan', 'Academia Digital de Produção, Empreendedorismo, Marketing e Vendas'],
      ['academy_tagline', 'Formação, Negócios e Vendas'],
      ['instructor_name', 'Amélia Ngueve Jaime'],
      ['payment_express_number', '942644781'],
      ['payment_iban_bai', '004000002578325510147'],
      ['payment_account_holder', 'AMELIA NGUEVE JAIME'],
      ['payment_currency', 'Kz'],
      ['auto_release_on_proof', 'false'],
      ['certificate_min_percent', '80'],
      ['custom_font_url', ''],
      ['custom_font_name', 'Swis721 BlkCn BT'],
    ];
    const stmt = db.prepare('INSERT INTO platform_settings (key, value) VALUES (?, ?)');
    for (const [k, v] of defaults) {
      stmt.run(k, v);
    }
  }

  const planCount = db.prepare('SELECT COUNT(*) as count FROM subscription_plans').get() as { count: number };
  if (planCount.count === 0) {
    const insertPlan = db.prepare(`
      INSERT INTO subscription_plans (name, description, duration_days, price_aoa, features_json, access_conditions, is_active, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertPlan.run(
      'Assinatura Anual Essencial',
      'Acesso completo durante 12 meses às 7 Fases da Academia, Materiais Adicionais, Livro Digital de Receitas, Central de Negócios e Certificado Digital.',
      365,
      35000,
      JSON.stringify([
        'Acesso total às 7 Fases e todos os módulos práticos',
        'Livro Digital de Receitas e Materiais Adicionais exclusivos',
        'Central de Negócios completa (Calculadora, Encomendas, Vendas, Despesas)',
        'Modelos de mensagens WhatsApp e scripts de vendas',
        'Certificado digital oficial emitido pela academia',
      ]),
      'Activação válida após validação administrativa do pagamento.',
      1,
      1
    );
    insertPlan.run(
      'Assinatura Anual Confeiteira Pro',
      'Acesso anual integral + colecções sazonais prioritárias, campanhas de datas festivas e guias de expansão comercial.',
      365,
      55000,
      JSON.stringify([
        'Tudo incluído na Assinatura Anual Essencial',
        'Colecções especiais de datas comemorativas e combos de festas',
        'Planeador avançado de campanhas para Instagram, TikTok e WhatsApp',
        'Modelos de catálogo comercial editáveis e guiões de atendimento',
        'Prioridade na validação de pedidos e actualizações',
      ]),
      'Activação válida após validação administrativa do pagamento.',
      1,
      2
    );
  }

  const phaseCount = db.prepare('SELECT COUNT(*) as count FROM learning_phases').get() as { count: number };
  if (phaseCount.count === 0) {
    const insertPhase = db.prepare(`
      INSERT INTO learning_phases (slug, code, title, subtitle, description, cover_image, sort_order, is_published)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `);

    const insertModule = db.prepare(`
      INSERT INTO modules (phase_id, slug, title, description, cover_image, carousel_group, sort_order, is_published)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `);

    const insertLesson = db.prepare(`
      INSERT INTO lessons (
        module_id, title, description, objectives_json, explanation, demonstration,
        steps_json, materials_json, examples_json, practical_exercise, video_url, video_source,
        duration_minutes, lesson_type, is_free_preview, sort_order, is_published
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'none', ?, ?, 0, ?, 1)
    `);

    const insertResource = db.prepare(`
      INSERT INTO lesson_resources (lesson_id, title, file_type, file_url)
      VALUES (?, ?, ?, ?)
    `);

    const insertRecipe = db.prepare(`
      INSERT INTO recipes (
        module_id, title, category, description, cover_image, prep_time, yield_qty,
        ingredients_json, steps_json, tips, conservation, presentation, commercial_suggestion, suggested_price_aoa
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const phases = [
      {
        slug: 'fase-01-aprende-a-produzir',
        code: 'FASE 01',
        title: 'Aprende a Produzir',
        subtitle: 'Base técnica e consistência artesanal',
        description: 'Domina gelados, rissóis, sumos naturais, bolos, decoração profissional, bola de Berlim e massa tenra com padrão comercial.',
        cover: IMG.bolos,
      },
      {
        slug: 'fase-02-produto-comercial',
        code: 'FASE 02',
        title: 'Transforma a Receita num Produto Comercial',
        subtitle: 'Padronização, embalagem e qualidade',
        description: 'Diferencia o preparo caseiro da produção comercial: padronização de porções, controlo de desperdício e apresentação.',
        cover: IMG.bolas,
      },
      {
        slug: 'fase-03-cria-o-teu-negocio',
        code: 'FASE 03',
        title: 'Cria o Teu Negócio',
        subtitle: 'Identidade, espaço e higiene alimentar',
        description: 'Estrutura a tua marca, organiza a produção com poucos recursos, define o catálogo e aplica boas práticas de higiene.',
        cover: IMG.hero,
      },
      {
        slug: 'fase-04-custos-precos-lucros',
        code: 'FASE 04',
        title: 'Calcula Custos, Preços e Lucros',
        subtitle: 'Precificação inteligente sem prejuízos',
        description: 'Calcula ingredientes, embalagens, energia e transporte para definir preços justos e distinguir faturação de lucro real.',
        cover: IMG.gelados,
      },
      {
        slug: 'fase-05-divulgar-atrair-clientes',
        code: 'FASE 05',
        title: 'Aprende a Divulgar e Atrair Clientes',
        subtitle: 'Fotografia, WhatsApp Business e Redes Sociais',
        description: 'Fotografia apetitosa com o telemóvel, catálogo no WhatsApp Business e conteúdos magnéticos no Facebook, Instagram e TikTok.',
        cover: IMG.sumos,
      },
      {
        slug: 'fase-06-vender-conquistar-clientes',
        code: 'FASE 06',
        title: 'Aprende a Vender e Conquistar Clientes',
        subtitle: 'Conversão, encomendas e fidelização',
        description: 'Converte interessados em compradores reais: responde a objecções de preço, fecha encomendas pelo WhatsApp e fideliza clientes.',
        cover: IMG.rissois,
      },
      {
        slug: 'fase-07-gere-lucra-cresce',
        code: 'FASE 07',
        title: 'Gere, Lucra e Cresce',
        subtitle: 'Organização financeira e expansão',
        description: 'Separa as finanças pessoais das do negócio, controla vendas, despesas e stock, reinveste lucros e aumenta a capacidade.',
        cover: IMG.hero,
      },
    ];

    const phaseIds: number[] = [];
    phases.forEach((p, idx) => {
      const res = insertPhase.run(p.slug, p.code, p.title, p.subtitle, p.description, p.cover, idx + 1);
      phaseIds.push(Number(res.lastInsertRowid));
    });

    const createRichLesson = (
      moduleId: number,
      title: string,
      description: string,
      lessonType: 'production' | 'commercial' | 'strategy' | 'finance',
      sortOrder: number,
      custom: {
        objectives: string[];
        explanation: string;
        demonstration: string;
        steps: string[];
        materials: string[];
        examples: Array<{ label: string; content: string }>;
        exercise: string;
        duration: number;
      }
    ) => {
      const res = insertLesson.run(
        moduleId,
        title,
        description,
        JSON.stringify(custom.objectives),
        custom.explanation,
        custom.demonstration,
        JSON.stringify(custom.steps),
        JSON.stringify(custom.materials),
        JSON.stringify(custom.examples),
        custom.exercise,
        '',
        custom.duration,
        lessonType,
        sortOrder
      );
      const lessonId = Number(res.lastInsertRowid);
      insertResource.run(lessonId, `Guia Prático — ${title}`, 'PDF', `/api/resources/guide/${lessonId}`);
      return lessonId;
    };

    const f1Modules = [
      {
        slug: 'modulo-01-gelados-artesanais',
        title: 'Módulo 01 — Gelados Artesanais',
        description: 'Bases cremosas, gelados de fruta, chocolate, leite e formatos económicos prontos para venda diária.',
        cover: IMG.gelados,
        group: 'Começa aqui',
        lessons: [
          'Ingredientes e utensílios essenciais',
          'Preparação das bases neutras e cremosas',
          'Gelados de fruta natural sem cristais de gelo',
          'Gelados cremosos de morango e baunilha',
          'Gelados de chocolate intenso',
          'Gelados de leite condensado e múcua',
          'Combinação de sabores de alta procura',
          'Gelados económicos para venda rápida',
          'Apresentação, rotulagem e conservação',
          'Produção em lote para comercialização',
        ],
      },
      {
        slug: 'modulo-02-rissois-e-salgados',
        title: 'Módulo 02 — Rissóis e Salgados',
        description: 'Massa elástica que não abre ao fritar, recheios suculentos, panagem crocante e congelamento profissional.',
        cover: IMG.rissois,
        group: 'Aprende a produzir',
        lessons: [
          'Ingredientes e selecção de farinhas',
          'Preparação da massa perfeita que não racha',
          'Preparação de recheios de carne, frango e camarão',
          'Técnica de moldagem uniforme por peso',
          'Panagem crocante passo a passo',
          'Temperatura e tempo exacto de fritura',
          'Congelamento sem perder crocância',
          'Conservação e validade para revenda',
          'Produção em quantidade por tabuleiro',
          'Preparação de caixas e tabuleiros para venda',
        ],
      },
      {
        slug: 'modulo-03-sumos-naturais-e-bebidas',
        title: 'Módulo 03 — Sumos Naturais e Bebidas',
        description: 'Combinações refrescantes, batidos cremosos, engarrafamento higiénico e combos com salgados.',
        cover: IMG.sumos,
        group: 'Aprende a produzir',
        lessons: [
          'Higienização e preparação das frutas',
          'Combinações equilibradas de sabores',
          'Sumos naturais sem separação de fases',
          'Sumos cremosos de manga e maracujá',
          'Batidos energéticos de fruta e leite',
          'Bebidas refrescantes com gengibre e hortelã',
          'Apresentação visual em garrafas transparentes',
          'Embalagem, tampas lacradas e rótulos',
          'Conservação refrigerada e prazo de consumo',
          'Comercialização em combos e entregas',
        ],
      },
      {
        slug: 'modulo-04-bolos-e-pastelaria',
        title: 'Módulo 04 — Bolos e Pastelaria',
        description: 'Massas fofas, bolos de chocolate húmidos, recheios estruturados e produção sob encomenda.',
        cover: IMG.hero,
        group: 'Aprende a produzir',
        lessons: [
          'Preparação e pesagem rigorosa das massas',
          'Bolos simples de manteiga e baunilha',
          'Bolos fofos de iogurte e laranja para café',
          'Bolos de chocolate húmidos e estruturados',
          'Montagem de bolos recheados em camadas',
          'Recheios estáveis que não escorregam',
          'Coberturas de ganache, brigadeiro e glacê',
          'Bolos para festas e aniversários',
          'Organização da produção por encomenda',
        ],
      },
      {
        slug: 'modulo-05-decoracao-de-bolos',
        title: 'Módulo 05 — Decoração de Bolos',
        description: 'Ponto de chantilly estável, alisamento impecável, uso de bicos, flores e acabamento de vitrina.',
        cover: IMG.bolos,
        group: 'Aprende a produzir',
        lessons: [
          'Utensílios indispensáveis para decoração',
          'Ponto firme de chantilly e chantininho',
          'Pré-cobertura para selar migalhas',
          'Alisamento lateral e quinas perfeitas',
          'Trabalho com bicos de confeitar clássicos',
          'Rosetas, folhas e flores em creme',
          'Acabamentos com dourado e topos elegantes',
          'Técnicas profissionais de transporte seguro',
          'Apresentação em caixas com visor para clientes',
        ],
      },
      {
        slug: 'modulo-06-bola-de-berlim',
        title: 'Módulo 06 — Bola de Berlim',
        description: 'Massa leve e dourada com linha branca perfeita, creme pasteleiro aveludado e venda diária.',
        cover: IMG.bolas,
        group: 'Aprende a produzir',
        lessons: [
          'Escolha de fermento e ingredientes de base',
          'Preparação da massa brioche económica',
          'Ponto de véu e técnica de amassadura',
          'Fermentação controlada no clima quente',
          'Modelagem em bolas idênticas por gramagem',
          'Fritura dourada com faixa central clara',
          'Creme pasteleiro tradicional e de chocolate',
          'Finalização com açúcar fino e recheio generoso',
          'Conservação para manter maciez por 24h',
          'Estratégia de venda matinal e encomendas',
        ],
      },
      {
        slug: 'modulo-07-massa-tenra',
        title: 'Módulo 07 — Massa Tenra',
        description: 'Pastéis de massa tenra folhados e estaladiços para eventos, lanches e caixas mistas.',
        cover: IMG.rissois,
        group: 'Aprende a produzir',
        lessons: [
          'Proporção ideal de gordura, farinha e líquido',
          'Preparação e repouso da massa tenra',
          'Técnicas de estender sem rasgar',
          'Recheios secos e aromáticos que não humedecem',
          'Modelagem e selagem com corte limpo',
          'Cozedura uniforme no forno doméstico',
          'Conservação em cru e após assado',
          'Venda em caixas de festa e congelados',
        ],
      },
    ];

    const moduleIds: Record<string, number> = {};
    f1Modules.forEach((m, mIdx) => {
      const res = insertModule.run(phaseIds[0], m.slug, m.title, m.description, m.cover, m.group, mIdx + 1);
      const mId = Number(res.lastInsertRowid);
      moduleIds[m.slug] = mId;

      m.lessons.forEach((lTitle, lIdx) => {
        createRichLesson(
          mId,
          lTitle,
          `Aula prática de ${m.title.replace(/^Módulo \d+ — /, '')}: domina ${lTitle.toLowerCase()} com técnica consistente e foco comercial.`,
          'production',
          lIdx + 1,
          {
            objectives: [
              `Compreender a técnica central de ${lTitle.toLowerCase()}`,
              'Evitar os erros mais comuns que geram desperdício de ingredientes',
              'Aplicar padrão uniforme de peso, sabor e apresentação para venda',
            ],
            explanation: `Nesta aula trabalhamos ${lTitle.toLowerCase()} com foco em qualidade artesanal e viabilidade comercial. Cada ingrediente tem função estrutural e peso padronizado para que todos os lotes saiam iguais para os clientes.`,
            demonstration: 'Observa o ponto visual da mistura, o tempo exacto de manipulação e o controlo de temperatura. Regista o rendimento real obtido para lançar na Calculadora de Lucros.',
            steps: [
              'Higienizar bancada, utensílios e pesar todos os ingredientes antes de iniciar.',
              'Executar a técnica respeitando a ordem e a temperatura descritas na ficha técnica.',
              'Controlar o ponto final pelo aspecto, textura e aroma antes de embalar.',
              'Porcionar com balança para garantir margem previsível em cada unidade vendida.',
            ],
            materials: [
              'Balança digital de cozinha (precisão de 1g)',
              'Tigelas de aço inox ou vidro temperado',
              'Controlo de tempo e temperatura',
              'Embalagens próprias para contacto alimentar e etiquetas',
            ],
            examples: [
              { label: 'Padrão Comercial', content: 'Porciona sempre com tolerância máxima de ±5g por unidade para manter margem estável.' },
              { label: 'Sugestão de Venda', content: 'Apresenta em embalagens com visor transparente e fita ou etiqueta da tua marca.' },
            ],
            exercise: `Executa um lote piloto de ${lTitle.toLowerCase()}, mede o rendimento exacto e regista os custos na Central de Negócios.`,
            duration: 14 + (lIdx % 6),
          }
        );
      });
    });

    // Seed recipes
    const seedRecipes = [
      {
        moduleSlug: 'modulo-01-gelados-artesanais',
        title: 'Gelado Cremoso de Morango com Leite Condensado',
        category: 'Gelados Artesanais',
        description: 'Base aveludada sem cristais de gelo e cor natural intensa para copos de 200ml e potes de 500ml.',
        cover: IMG.gelados,
        prep_time: '35 min + 6h congelação',
        yield_qty: '10 copos de 200ml',
        ingredients: ['500g de morangos frescos', '395g de leite condensado', '400g de natas bem frias', '150ml de leite gordo', '1 c. sopa de sumo de limão'],
        steps: ['Tritura e reduz os morangos com limão por 5 min.', 'Bate as natas frias até corpo leve.', 'Envolve leite condensado, leite e redução fria.', 'Congela 3h, bate 3 min e porciona.'],
        tips: 'Reduzir os morangos elimina excesso de água.',
        conservation: 'Conservar a -18°C até 45 dias.',
        presentation: 'Copo cristal com tampa bolha ou pote kraft com etiqueta.',
        commercial_suggestion: 'Kits de 4 sabores para o fim de semana.',
        price: 1200,
      },
      {
        moduleSlug: 'modulo-02-rissois-e-salgados',
        title: 'Rissóis Dourados de Camarão com Massa Elástica',
        category: 'Rissóis e Salgados',
        description: 'Massa cozida macia que sela perfeitamente e recheio cremoso aromático.',
        cover: IMG.rissois,
        prep_time: '1h 15min',
        yield_qty: '30 rissóis (65g)',
        ingredients: ['500g de farinha de trigo', '500ml de caldo de camarão', '50g de manteiga', '400g de camarão picado', 'Ovos e pão ralado fino'],
        steps: ['Prepara o refogado e engrossa o recheio; arrefece totalmente.', 'Ferve caldo com manteiga, junta farinha e mexe até descolar.', 'Sova morna, estende, recheia e corta.', 'Passa por ovo e pão ralado.'],
        tips: 'Recheio frio evita bolhas de ar na fritura.',
        conservation: 'Congelar até 60 dias e fritar directamente congelado.',
        presentation: 'Caixas brancas com divisórias por sabor.',
        commercial_suggestion: 'Tabuleiros de 24 unidades congeladas.',
        price: 5500,
      },
      {
        moduleSlug: 'modulo-03-sumos-naturais-e-bebidas',
        title: 'Sumo Cremoso de Manga, Maracujá e Gengibre',
        category: 'Sumos Naturais',
        description: 'Bebida tropical vibrante e encorpada com alto lucro por garrafa.',
        cover: IMG.sumos,
        prep_time: '20 min',
        yield_qty: '6 garrafas de 300ml',
        ingredients: ['800g de polpa de manga', '250ml de maracujá fresco', '700ml de água fria', '15g de gengibre'],
        steps: ['Bate e coa o gengibre com parte da água.', 'Liquefaz manga, maracujá e água.', 'Engarrafa e sela imediatamente.'],
        tips: 'Usa mangas maduras para dispensar açúcar.',
        conservation: 'Refrigerado entre 2°C e 5°C por 48h.',
        presentation: 'Garrafa transparente de 300ml com etiqueta kraft.',
        commercial_suggestion: 'Combo Lanche: 1 sumo + 4 rissóis.',
        price: 1000,
      },
      {
        moduleSlug: 'modulo-05-decoracao-de-bolos',
        title: 'Bolo Blush de Festa com Chantininho Estável',
        category: 'Bolos e Decoração',
        description: 'Pão de ló estruturado, brigadeiro branco com frutos vermelhos e cobertura lisa.',
        cover: IMG.bolos,
        prep_time: '2h 30min',
        yield_qty: '1 bolo de 20cm (20 fatias)',
        ingredients: ['6 ovos, 240g açúcar, 240g farinha', '2 latas leite condensado + 200g natas', '500ml chantilly + 60g leite em pó'],
        steps: ['Assa a massa a 180°C por 35 min.', 'Prepara recheio firme.', 'Monta com cinta de contenção.', 'Decora com chantininho e espátula.'],
        tips: 'A cinta de contenção evita que o recheio vaze.',
        conservation: 'Refrigerado até 4 dias em caixa fechada.',
        presentation: 'Base rígida dourada e caixa alta com visor.',
        commercial_suggestion: 'Tabela por diâmetro (15cm, 20cm, 25cm).',
        price: 22000,
      },
      {
        moduleSlug: 'modulo-06-bola-de-berlim',
        title: 'Bola de Berlim Tradicional com Creme Pasteleiro',
        category: 'Bola de Berlim',
        description: 'Massa fofa dourada e recheio generoso de baunilha.',
        cover: IMG.bolas,
        prep_time: '2h 15min',
        yield_qty: '16 unidades',
        ingredients: ['500g farinha T55', '70g açúcar + 70g manteiga', '2 ovos + 180ml leite', '10g fermento seco', 'Creme pasteleiro de baunilha'],
        steps: ['Sova a massa e incorpora manteiga.', 'Divide em 60g, fermenta 40 min.', 'Frita a 160°C 2 min por lado.', 'Passa por açúcar e recheia.'],
        tips: 'Óleo acima de 170°C queima antes de cozer o centro.',
        conservation: 'Consumir no dia.',
        presentation: 'Caixas de 4 ou 6 unidades.',
        commercial_suggestion: 'Encomendas antecipadas para sexta e sábado.',
        price: 600,
      },
    ];

    seedRecipes.forEach((r) => {
      insertRecipe.run(
        moduleIds[r.moduleSlug] || null,
        r.title,
        r.category,
        r.description,
        r.cover,
        r.prep_time,
        r.yield_qty,
        JSON.stringify(r.ingredients),
        JSON.stringify(r.steps),
        r.tips,
        r.conservation,
        r.presentation,
        r.commercial_suggestion,
        r.price
      );
    });

    // Phases 2 to 7
    const phaseConfigs = [
      {
        idx: 1,
        slug: 'modulo-produto-comercial',
        title: 'Engenharia do Produto Comercial',
        desc: 'Padronização de receitas, embalagens lucrativas, controlo de desperdícios e capacidade produtiva.',
        cover: IMG.bolos,
        group: 'Transforma receitas em produtos',
        type: 'strategy' as const,
        lessons: [
          'Escolher produtos com alto potencial comercial',
          'Identificar o público comprador ideal',
          'Padronizar receitas por gramagem e rendimento',
          'Produzir quantidades consistentes',
          'Organizar estações de trabalho eficientes',
          'Seleccionar ingredientes por custo-benefício',
          'Controlar desperdícios e aproveitamento',
          'Escolher embalagens que valorizam o preço',
          'Apresentar os produtos com padrão de vitrina',
          'Calcular a capacidade semanal de encomendas',
        ],
      },
      {
        idx: 2,
        slug: 'modulo-estrutura-negocio',
        title: 'Estruturação do Negócio Alimentar',
        desc: 'Do nome da marca e identidade visual às normas de higiene, segurança alimentar e formalização.',
        cover: IMG.hero,
        group: 'Cria o teu negócio',
        type: 'strategy' as const,
        lessons: [
          'Começar o negócio alimentar com os recursos actuais',
          'Escolher um nome memorável e comercial',
          'Definir o portefólio inicial de produtos',
          'Criar identidade visual coerente e catálogo',
          'Organizar stock e horário de produção',
          'Higiene, segurança alimentar e conservação',
          'Formalização e cumprimento das regras locais',
        ],
      },
      {
        idx: 3,
        slug: 'modulo-custos-precos-lucros',
        title: 'Custos, Precificação e Margem Real',
        desc: 'Calcula cada ingrediente, embalagem e custo operacional para definir preços lucrativos.',
        cover: IMG.gelados,
        group: 'Gere os teus lucros',
        type: 'finance' as const,
        lessons: [
          'Calcular o custo exacto dos ingredientes por grama',
          'Incluir embalagens, fitas, energia e transporte',
          'Determinar custo unitário e ponto de equilíbrio',
          'Estabelecer preços de venda com margem saudável',
          'Identificar os produtos mais rentáveis do catálogo',
        ],
      },
      {
        idx: 4,
        slug: 'modulo-marketing-whatsapp-redes',
        title: 'Marketing, WhatsApp Business e Redes Sociais',
        desc: 'Fotografia comercial com o telemóvel, catálogo no WhatsApp Business, Instagram, TikTok e Facebook.',
        cover: IMG.sumos,
        group: 'Aprende a divulgar',
        type: 'commercial' as const,
        lessons: [
          'Fotografar bolos e doces com luz natural no telemóvel',
          'Gravar vídeos curtos de produção e corte',
          'Configurar WhatsApp Business com catálogo e respostas rápidas',
          'Estratégia diária nos Estados do WhatsApp',
          'Publicações, Reels e Stories no Instagram, TikTok e Facebook',
          'Conduzir interessados das redes sociais até ao WhatsApp',
        ],
      },
      {
        idx: 5,
        slug: 'modulo-vendas-internet',
        title: 'Técnicas de Vendas pela Internet e Fidelização',
        desc: 'Scripts prontos, resposta a objecções, combos lucrativos e fluxo completo de venda.',
        cover: IMG.rissois,
        group: 'Aprende a vender na Internet',
        type: 'commercial' as const,
        lessons: [
          'Apresentar valor e responder a quem diz "está caro"',
          'Fluxo completo de venda online até à entrega',
          'Conseguir os primeiros clientes e recomendações',
          'Combos para festas, datas especiais e recompra',
        ],
      },
      {
        idx: 6,
        slug: 'modulo-gestao-crescimento',
        title: 'Gestão Financeira e Crescimento Sustentável',
        desc: 'Controlo de vendas, despesas, separação de contas, reinvestimento e expansão do catálogo.',
        cover: IMG.hero,
        group: 'Gere os teus lucros',
        type: 'finance' as const,
        lessons: [
          'Registo diário de vendas, encomendas e despesas',
          'Separar dinheiro pessoal do dinheiro do negócio',
          'Reinvestimento inteligente e aumento de capacidade',
          'Expansão do catálogo e carteira de clientes',
        ],
      },
    ];

    for (const cfg of phaseConfigs) {
      const mId = Number(
        insertModule.run(phaseIds[cfg.idx], cfg.slug, cfg.title, cfg.desc, cfg.cover, cfg.group, 1).lastInsertRowid
      );
      cfg.lessons.forEach((lTitle, lIdx) => {
        createRichLesson(mId, lTitle, `Aula prática sobre ${lTitle.toLowerCase()}.`, cfg.type, lIdx + 1, {
          objectives: [`Dominar ${lTitle.toLowerCase()}`, 'Aplicar imediatamente na operação do negócio'],
          explanation: `Conteúdo orientado para resultados reais na operação diária de confeitaria comercial.`,
          demonstration: 'Exemplo guiado passo a passo com modelo aplicável.',
          steps: ['Analisar o ponto actual do teu negócio.', 'Aplicar o método na prática esta semana.', 'Registar resultados na Central de Negócios.'],
          materials: ['Central de Negócios Confeiteira Milionária', 'Ficha de apoio PDF'],
          examples: [{ label: 'Modelo Prático', content: 'Adapta o guião apresentado às encomendas da tua região e guarda os resultados.' }],
          exercise: `Aplica ${lTitle.toLowerCase()} e regista a tua actividade na Central de Negócios.`,
          duration: 14,
        });
      });
    }
  }
}
