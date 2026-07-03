const {
  Client,
  GatewayIntentBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionsBitField,
  StringSelectMenuBuilder,
  AttachmentBuilder
} = require("discord.js");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

// Carregar configurações do config.json e ambiente
const configPath = path.join(__dirname, "config.json");
const configData = JSON.parse(fs.readFileSync(configPath, "utf8"));

const config = {
  token: process.env.TOKEN || configData.token,
  clientId: process.env.CLIENT_ID || configData.clientId,
  guildId: process.env.GUILD_ID || configData.guildId,
  orcamentoCategory: process.env.ORCAMENTO_CATEGORY || configData.orcamentoCategory || "1509362153629552730",
  ticketCategory: process.env.TICKET_CATEGORY || configData.ticketCategory || "1522698993950527539",
  staffRole: process.env.STAFF_ROLE || configData.staffRole || "1457428099074494638",
  portfolioLink: configData.portfolioLink || "https://discord.com"
};

// Inicializar cliente Discord com intents de Guilds e GuildMembers
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers
  ]
});

// Banco de dados local para estatísticas
const dbPath = path.join(__dirname, "database.json");

function getDatabase() {
  try {
    if (!fs.existsSync(dbPath)) {
      fs.writeFileSync(
        dbPath,
        JSON.stringify(
          {
            stats: {
              ticketsOpened: 0,
              ticketsClosed: 0,
              membersJoined: 0,
              membersLeft: 0
            }
          },
          null,
          2
        )
      );
    }
    return JSON.parse(fs.readFileSync(dbPath, "utf8"));
  } catch (err) {
    console.error("Erro ao ler o banco de dados:", err);
    return {
      stats: {
        ticketsOpened: 0,
        ticketsClosed: 0,
        membersJoined: 0,
        membersLeft: 0
      }
    };
  }
}

function updateDatabase(data) {
  try {
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Erro ao atualizar o banco de dados:", err);
  }
}

function incrementStat(field) {
  const db = getDatabase();
  if (!db.stats) {
    db.stats = {
      ticketsOpened: 0,
      ticketsClosed: 0,
      membersJoined: 0,
      membersLeft: 0
    };
  }
  db.stats[field] = (db.stats[field] || 0) + 1;
  updateDatabase(db);
}

// Obter anexo de logo local (imagem 4)
function getLogoAttachment() {
  const logoPath = path.join(__dirname, "logo.png");
  if (fs.existsSync(logoPath)) {
    return new AttachmentBuilder(logoPath, { name: "logo.png" });
  }
  return null;
}

// Helpers para obter/criar as categorias de tickets/orçamentos
async function getOrcamentoCategory(guild) {
  await guild.channels.fetch();
  let category = guild.channels.cache.get(config.orcamentoCategory);
  if (!category) {
    category = guild.channels.cache.find(
      c => c.type === 4 && c.name.toLowerCase().includes("orçamento")
    );
    if (!category) {
      category = await guild.channels.create({
        name: "📋 Orçamentos",
        type: 4,
        permissionOverwrites: [
          {
            id: guild.id,
            deny: [PermissionsBitField.Flags.ViewChannel]
          }
        ]
      });
    }
    config.orcamentoCategory = category.id;
  }
  return category.id;
}

async function getTicketCategory(guild) {
  await guild.channels.fetch();
  let category = guild.channels.cache.get(config.ticketCategory);
  if (!category) {
    category = guild.channels.cache.find(
      c => c.type === 4 && c.name.toLowerCase().includes("ticket")
    );
    if (!category) {
      category = await guild.channels.create({
        name: "📩 Tickets",
        type: 4,
        permissionOverwrites: [
          {
            id: guild.id,
            deny: [PermissionsBitField.Flags.ViewChannel]
          }
        ]
      });
    }
    config.ticketCategory = category.id;
  }
  return category.id;
}

// Verificar se o usuário já possui um canal ativo na categoria correspondente
async function checkActiveChannel(guild, categoryId, userId) {
  const channels = await guild.channels.fetch();
  return channels.find(
    c => c.parentId === categoryId && c.topic && c.topic.includes(userId)
  );
}

// Registrar eventos de tráfego de membros
client.on("guildMemberAdd", member => {
  incrementStat("membersJoined");
});

client.on("guildMemberRemove", member => {
  incrementStat("membersLeft");
});

// Evento quando o bot fica online
client.once("ready", () => {
  console.log(`✅ Bot online como ${client.user.tag}!`);
});

// Manipulador de interações
client.on("interactionCreate", async interaction => {
  // 1. SLASH COMMANDS
  if (interaction.isChatInputCommand()) {
    const { commandName } = interaction;

    // Apenas o dono do servidor pode usar os comandos do bot
    if (interaction.user.id !== interaction.guild.ownerId) {
      return interaction.reply({
        content: "❌ Apenas o dono do servidor pode executar os comandos deste bot.",
        ephemeral: true
      });
    }

    // COMANDO: /orçamento
    if (commandName === "orçamento") {
      const targetChannel = interaction.options.getChannel("canal");

      const modal = new ModalBuilder()
        .setCustomId(`orcamento_setup_${targetChannel.id}`)
        .setTitle("Painel de Orçamento");

      const textInput = new TextInputBuilder()
        .setCustomId("texto_painel")
        .setLabel("Texto descritivo do painel")
        .setStyle(TextInputStyle.Paragraph)
        .setPlaceholder("Insira o texto que aparecerá na embed...")
        .setValue(
          "Peça sua arte aqui!\n" +
          "Sobre a Dark Studio\n" +
          "Seja bem-vindo(a) à Dark Studio — um estúdio de design criativo focado em transformar ideias em identidades visuais que chamam atenção e geram impacto.\n" +
          "Aqui, cada projeto é pensado com estratégia, consistência e estilo. Nosso objetivo é simples: fazer você se destacar — no Discord, YouTube, Twitch ou em qualquer plataforma onde sua marca esteja presente.\n\n" +
          "O que fazemos?\n" +
          "• Banners profissionais\n" +
          "• Logos personalizadas\n" +
          "• Gifs impressionantes\n" +
          "• Thumbnails exclusivas\n" +
          "• Edição de vídeos\n" +
          "• Artes completas para servidores, criadores e marcas\n\n" +
          "Criamos designs que comunicam valor, fortalecem sua presença e elevam sua imagem. Com entrega ágil, comunicação clara e padrão visual alto.\n\n" +
          "Atendimento\n" +
          "Cada cliente é tratado com prioridade, cuidado e atenção aos detalhes. Estamos prontos para te orientar, lapidar sua ideia e entregar uma arte que realmente impressiona.\n\n" +
          "Sua identidade visual começa já!"
        )
        .setRequired(true);

      modal.addComponents(new ActionRowBuilder().addComponents(textInput));
      return interaction.showModal(modal);
    }

    // COMANDO: /tickets
    if (commandName === "tickets") {

      const targetChannel = interaction.options.getChannel("canal");

      const modal = new ModalBuilder()
        .setCustomId(`tickets_setup_${targetChannel.id}`)
        .setTitle("Painel de Atendimento");

      const textInput = new TextInputBuilder()
        .setCustomId("texto_painel")
        .setLabel("Texto descritivo do painel")
        .setStyle(TextInputStyle.Paragraph)
        .setPlaceholder("Insira o texto que aparecerá na embed...")
        .setValue(
          "Dark Studio 🖤 | Atendimento\n" +
          "Olá! Precisa de ajuda, quer fazer uma denúncia ou tem alguma dúvida/sugestão? Você está no lugar certo.\n\n" +
          "Nossa equipe de moderação está pronta para te atender. Para garantir um suporte rápido e eficiente, siga as instruções abaixo:\n\n" +
          "🛠️ Como abrir um atendimento:\n" +
          "Clique no botão \"Abrir Ticket\" (ou 📩) logo abaixo desta mensagem.\n\n" +
          "Um canal privado será criado exclusivamente para você no topo da sua lista de canais.\n\n" +
          "Vá até o seu canal de ticket e explique detalhadamente o seu caso."
        )
        .setRequired(true);

      modal.addComponents(new ActionRowBuilder().addComponents(textInput));
      return interaction.showModal(modal);
    }

    // COMANDO: /estatísticas
    if (commandName === "estatísticas") {
      const db = getDatabase();
      const logo = getLogoAttachment();

      const embed = new EmbedBuilder()
        .setTitle("📊 Estatísticas - Dark Studio")
        .setColor(0x080808)
        .addFields(
          { name: "🎟️ Tickets Abertos", value: `${db.stats.ticketsOpened}`, inline: true },
          { name: "🔒 Tickets Finalizados", value: `${db.stats.ticketsClosed}`, inline: true },
          { name: "\u200B", value: "\u200B", inline: false },
          { name: "📥 Membros Entraram", value: `${db.stats.membersJoined}`, inline: true },
          { name: "📤 Membros Saíram", value: `${db.stats.membersLeft}`, inline: true }
        )
        .setTimestamp();

      const files = [];
      if (logo) {
        embed.setThumbnail("attachment://logo.png");
        files.push(logo);
      }

      return interaction.reply({ embeds: [embed], files });
    }

    // COMANDO: /portifólio
    if (commandName === "portifólio") {
      const nome = interaction.options.getString("nome");
      const descricao = interaction.options.getString("descrição");
      const anexo = interaction.options.getAttachment("anexo");
      const logo = getLogoAttachment();

      // Formatar data em formato brasileiro (DD/MM/YYYY HH:MM)
      const now = new Date();
      const brTime = new Date(now.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
      const day = String(brTime.getDate()).padStart(2, '0');
      const month = String(brTime.getMonth() + 1).padStart(2, '0');
      const year = brTime.getFullYear();
      const hours = String(brTime.getHours()).padStart(2, '0');
      const minutes = String(brTime.getMinutes()).padStart(2, '0');
      const formattedDate = `${day}/${month}/${year} ${hours}:${minutes}`;

      const embed = new EmbedBuilder()
        .setTitle(nome)
        .setDescription(descricao)
        .setColor(0x080808)
        .setImage(anexo.url)
        .setTimestamp();

      const files = [];
      if (logo) {
        embed.setFooter({
          text: `Dark Studio 🖤 Portfólio • ${formattedDate}`,
          iconURL: "attachment://logo.png"
        });
        files.push(logo);
      } else {
        embed.setFooter({ text: `Dark Studio 🖤 Portfólio • ${formattedDate}` });
      }

      let portfolioUrl = config.portfolioLink;
      if (/^\d+$/.test(portfolioUrl)) {
        portfolioUrl = `https://discord.com/channels/${interaction.guild.id}/${portfolioUrl}`;
      }

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel("Comprar Agora")
          .setEmoji("🛒")
          .setStyle(ButtonStyle.Link)
          .setURL(portfolioUrl)
      );

      // Responder no canal
      await interaction.reply({ content: "✅ Portfólio enviado com sucesso!", ephemeral: true });
      return interaction.channel.send({ embeds: [embed], components: [row], files });
    }

    // COMANDO: /termos
    if (commandName === "termos") {
      const logo = getLogoAttachment();

      const embed = new EmbedBuilder()
        .setTitle("🖤 Termos de Serviço - Dark Studio")
        .setDescription(
          "**💳 Forma de Pagamento**\n" +
          "O pagamento é realizado em duas etapas:\n" +
          "• 50% do valor total antes do início do projeto;\n" +
          "• 50% restantes após a entrega do projeto.\n" +
          "O desenvolvimento do pedido será iniciado somente após a confirmação do pagamento da entrada.\n" +
          "O cliente compromete-se a realizar o pagamento da segunda parcela após a entrega do serviço.\n\n" +
          "**⏳ Prazo de Entrega**\n" +
          "O prazo padrão para entrega é de até 1 (um) dia útil, contado a partir da confirmação do pagamento inicial.\n" +
          "O período destinado às revisões solicitadas pelo cliente não está incluído nesse prazo.\n" +
          "O prazo poderá ser prorrogado em situações excepcionais, sendo o cliente devidamente informado.\n\n" +
          "**🛠️ Revisões**\n" +
          "O cliente terá direito às revisões acordadas no momento da compra.\n" +
          "Alterações que modifiquem significativamente a proposta inicial poderão ser tratadas como um novo serviço e sujeitas a cobrança adicional.\n" +
          "O tempo necessário para as revisões não faz parte do prazo original de entrega.\n\n" +
          "**❌ Cancelamentos e Reembolsos**\n" +
          "*Antes do início do projeto:*\n" +
          "O cliente poderá solicitar o cancelamento e receber reembolso integral.\n" +
          "*Após o início do projeto:*\n" +
          "Caso o serviço já tenha sido iniciado, poderá ser retido valor proporcional ao trabalho já executado, conforme a legislação aplicável.\n" +
          "*Após a entrega do projeto:*\n" +
          "Por se tratar de serviço digital personalizado, não haverá reembolso após a entrega, salvo nas hipóteses previstas em lei.\n\n" +
          "**⚖️ Direito de Arrependimento**\n" +
          "Nos termos do artigo 49 do Código de Defesa do Consumidor, em contratações realizadas à distância, o cliente poderá exercer o direito de arrependimento em até 7 dias.\n" +
          "Caso a execução do serviço tenha sido iniciada com autorização do cliente, poderá ser cobrado o valor correspondente ao trabalho já realizado.\n\n" +
          "**🎨 Direitos de Uso**\n" +
          "Os direitos de utilização do material são transferidos ao cliente após a quitação integral do serviço.\n" +
          "A Dark Studio poderá exibir os trabalhos em portfólio e divulgações, salvo acordo em contrário.\n\n" +
          "**⚠️ Conduta**\n" +
          "A Dark Studio poderá recusar atendimento ou encerrar negociações em caso de:\n" +
          "• Ofensas ou ameaças;\n" +
          "• Tentativas de fraude;\n" +
          "• Assédio ou comportamento abusivo;\n" +
          "• Descumprimento destes termos.\n\n" +
          "**📈 Limitação de Responsabilidade**\n" +
          "A Dark Studio não garante resultados financeiros, crescimento em plataformas ou qualquer desempenho específico decorrente do uso dos materiais produzidos.\n\n" +
          "**🇧🇷 Legislação Aplicável**\n" +
          "Estes termos são regidos pelas leis da República Federativa do Brasil, especialmente pelo Código Civil e pelo Código de Defesa do Consumidor."
        )
        .setColor(0x080808)
        .setFooter({ text: "Dark Studio 🖤 Termos de Serviço • 19/06/2026 16:22" });

      const files = [];
      if (logo) {
        embed.setThumbnail("attachment://logo.png");
        files.push(logo);
      }

      return interaction.reply({ embeds: [embed], files });
    }
  }

  // 2. MODAL SUBMITS (Configurações dos Painéis)
  if (interaction.isModalSubmit()) {
    const { customId } = interaction;

    // Envio do Modal de Orçamento
    if (customId.startsWith("orcamento_setup_")) {
      const channelId = customId.split("orcamento_setup_")[1];
      const texto = interaction.fields.getTextInputValue("texto_painel");
      const targetChannel = interaction.guild.channels.cache.get(channelId);

      if (!targetChannel) {
        return interaction.reply({
          content: "❌ Canal não encontrado. Verifique se o bot tem acesso a ele.",
          ephemeral: true
        });
      }

      const logo = getLogoAttachment();
      const embed = new EmbedBuilder()
        .setTitle("Dark Studio 🖤 | Orçamentos")
        .setDescription(texto)
        .setColor(0x080808)
        .setFooter({ text: "Dark Studio 🖤" });

      const selectMenu = new StringSelectMenuBuilder()
        .setCustomId("orcamento_select")
        .setPlaceholder("Selecione uma opção...")
        .addOptions([
          { label: "Logo", description: "Solicitar orçamento de Logo", value: "logo" },
          { label: "GGMax", description: "Solicitar orçamento de GGMax", value: "ggmax" },
          { label: "Thumbnail", description: "Solicitar orçamento de Thumbnail", value: "thumbnail" },
          { label: "Banner", description: "Solicitar orçamento de Banner", value: "banner" },
          { label: "Edição de Vídeo", description: "Solicitar orçamento de Edição de Vídeo", value: "video" }
        ]);

      const row = new ActionRowBuilder().addComponents(selectMenu);
      const files = [];
      if (logo) {
        embed.setThumbnail("attachment://logo.png");
        files.push(logo);
      }

      try {
        await targetChannel.send({ embeds: [embed], components: [row], files });
        return interaction.reply({
          content: `✅ Painel de Orçamentos enviado no canal ${targetChannel}!`,
          ephemeral: true
        });
      } catch (err) {
        console.error(err);
        return interaction.reply({
          content: "❌ Ocorreu um erro ao enviar a mensagem no canal escolhido.",
          ephemeral: true
        });
      }
    }

    // Envio do Modal de Atendimento (Tickets)
    if (customId.startsWith("tickets_setup_")) {
      const channelId = customId.split("tickets_setup_")[1];
      const texto = interaction.fields.getTextInputValue("texto_painel");
      const targetChannel = interaction.guild.channels.cache.get(channelId);

      if (!targetChannel) {
        return interaction.reply({
          content: "❌ Canal não encontrado. Verifique se o bot tem acesso a ele.",
          ephemeral: true
        });
      }

      const logo = getLogoAttachment();
      const embed = new EmbedBuilder()
        .setTitle("Dark Studio 🖤 | Atendimento")
        .setDescription(texto)
        .setColor(0x080808)
        .setFooter({ text: "Dark Studio 🖤" });

      const button = new ButtonBuilder()
        .setCustomId("abrir_ticket_btn")
        .setLabel("Abrir Ticket")
        .setEmoji("📩")
        .setStyle(ButtonStyle.Primary);

      const row = new ActionRowBuilder().addComponents(button);
      const files = [];
      if (logo) {
        embed.setThumbnail("attachment://logo.png");
        files.push(logo);
      }

      try {
        await targetChannel.send({ embeds: [embed], components: [row], files });
        return interaction.reply({
          content: `✅ Painel de Atendimento enviado no canal ${targetChannel}!`,
          ephemeral: true
        });
      } catch (err) {
        console.error(err);
        return interaction.reply({
          content: "❌ Ocorreu um erro ao enviar a mensagem no canal escolhido.",
          ephemeral: true
        });
      }
    }
  }

  // 3. SELECT MENUS
  if (interaction.isStringSelectMenu()) {
    const { customId } = interaction;

    if (customId === "orcamento_select") {
      const optionSelected = interaction.values[0];
      const orcamentoCatId = await getOrcamentoCategory(interaction.guild);

      // Verificar limite de canais
      const activeChannel = await checkActiveChannel(interaction.guild, orcamentoCatId, interaction.user.id);
      if (activeChannel) {
        return interaction.reply({
          content: `❌ Você já possui um canal de orçamento ativo! Verifique em <#${activeChannel.id}>.`,
          ephemeral: true
        });
      }

      // Adiar resposta para processar criação de canal
      await interaction.deferReply({ ephemeral: true });

      incrementStat("ticketsOpened");

      const usernameClean = interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, "");
      const optionClean = optionSelected.toLowerCase().replace(/[^a-z0-9]/g, "");
      const channelName = `${usernameClean}-${optionClean}`;

      const permissionOverwrites = [
        {
          id: interaction.guild.id,
          deny: [PermissionsBitField.Flags.ViewChannel]
        },
        {
          id: interaction.user.id,
          allow: [
            PermissionsBitField.Flags.ViewChannel,
            PermissionsBitField.Flags.SendMessages,
            PermissionsBitField.Flags.AttachFiles,
            PermissionsBitField.Flags.EmbedLinks,
            PermissionsBitField.Flags.ReadMessageHistory
          ]
        }
      ];

      if (config.staffRole && interaction.guild.roles.cache.has(config.staffRole)) {
        permissionOverwrites.push({
          id: config.staffRole,
          allow: [
            PermissionsBitField.Flags.ViewChannel,
            PermissionsBitField.Flags.SendMessages,
            PermissionsBitField.Flags.AttachFiles,
            PermissionsBitField.Flags.EmbedLinks,
            PermissionsBitField.Flags.ReadMessageHistory
          ]
        });
      }

      try {
        const canal = await interaction.guild.channels.create({
          name: channelName,
          type: 0, // GuildText
          parent: orcamentoCatId,
          topic: `Orçamento de: ${interaction.user.tag} (ID: ${interaction.user.id}) | Serviço: ${optionSelected.toUpperCase()}`,
          permissionOverwrites
        });

        const logo = getLogoAttachment();
        const embed = new EmbedBuilder()
          .setTitle(`💼 Orçamento - ${optionSelected.toUpperCase()}`)
          .setDescription("Descreva seu pedido e espere nossa equipe te responder.")
          .setColor(0x080808)
          .setFooter({ text: "Dark Studio 🖤" });

        const closeButton = new ButtonBuilder()
          .setCustomId("finalizar_ticket")
          .setLabel("Finalizar")
          .setEmoji("🔒")
          .setStyle(ButtonStyle.Danger);

        const row = new ActionRowBuilder().addComponents(closeButton);
        const files = [];
        if (logo) {
          embed.setThumbnail("attachment://logo.png");
          files.push(logo);
        }

        await canal.send({
          content: `${interaction.user} | ${config.staffRole ? `<@&${config.staffRole}>` : "Equipe"}`,
          embeds: [embed],
          components: [row],
          files
        });

        return interaction.editReply({
          content: `✅ Seu canal de orçamento foi criado! Acesse em ${canal}`
        });
      } catch (err) {
        console.error(err);
        return interaction.editReply({
          content: "❌ Houve um erro ao criar o seu canal de orçamento."
        });
      }
    }
  }

  // 4. BUTTONS
  if (interaction.isButton()) {
    const { customId } = interaction;

    // BOTÃO: Abrir Ticket de Atendimento
    if (customId === "abrir_ticket_btn") {
      const ticketCatId = await getTicketCategory(interaction.guild);

      // Verificar limite de canais
      const activeChannel = await checkActiveChannel(interaction.guild, ticketCatId, interaction.user.id);
      if (activeChannel) {
        return interaction.reply({
          content: `❌ Você já possui um ticket ativo! Verifique em <#${activeChannel.id}>.`,
          ephemeral: true
        });
      }

      await interaction.deferReply({ ephemeral: true });

      incrementStat("ticketsOpened");

      const usernameClean = interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, "");
      const channelName = `ticket-${usernameClean}`;

      const permissionOverwrites = [
        {
          id: interaction.guild.id,
          deny: [PermissionsBitField.Flags.ViewChannel]
        },
        {
          id: interaction.user.id,
          allow: [
            PermissionsBitField.Flags.ViewChannel,
            PermissionsBitField.Flags.SendMessages,
            PermissionsBitField.Flags.AttachFiles,
            PermissionsBitField.Flags.EmbedLinks,
            PermissionsBitField.Flags.ReadMessageHistory
          ]
        }
      ];

      if (config.staffRole && interaction.guild.roles.cache.has(config.staffRole)) {
        permissionOverwrites.push({
          id: config.staffRole,
          allow: [
            PermissionsBitField.Flags.ViewChannel,
            PermissionsBitField.Flags.SendMessages,
            PermissionsBitField.Flags.AttachFiles,
            PermissionsBitField.Flags.EmbedLinks,
            PermissionsBitField.Flags.ReadMessageHistory
          ]
        });
      }

      try {
        const canal = await interaction.guild.channels.create({
          name: channelName,
          type: 0, // GuildText
          parent: ticketCatId,
          topic: `Ticket de: ${interaction.user.tag} (ID: ${interaction.user.id})`,
          permissionOverwrites
        });

        const logo = getLogoAttachment();
        const embed = new EmbedBuilder()
          .setTitle("📩 Atendimento - Dark Studio")
          .setDescription("Descreva seu pedido e espere nossa equipe te responder.")
          .setColor(0x080808)
          .setFooter({ text: "Dark Studio 🖤" });

        const closeButton = new ButtonBuilder()
          .setCustomId("finalizar_ticket")
          .setLabel("Finalizar")
          .setEmoji("🔒")
          .setStyle(ButtonStyle.Danger);

        const row = new ActionRowBuilder().addComponents(closeButton);
        const files = [];
        if (logo) {
          embed.setThumbnail("attachment://logo.png");
          files.push(logo);
        }

        await canal.send({
          content: `${interaction.user} | ${config.staffRole ? `<@&${config.staffRole}>` : "Equipe"}`,
          embeds: [embed],
          components: [row],
          files
        });

        return interaction.editReply({
          content: `✅ Seu ticket de atendimento foi criado! Acesse em ${canal}`
        });
      } catch (err) {
        console.error(err);
        return interaction.editReply({
          content: "❌ Houve um erro ao criar o seu canal de atendimento."
        });
      }
    }

    // BOTÃO: Finalizar (Ticket ou Orçamento)
    if (customId === "finalizar_ticket") {
      incrementStat("ticketsClosed");

      try {
        await interaction.reply({
          content: "🔒 Este ticket foi finalizado! O canal será excluído em 5 segundos..."
        });

        setTimeout(async () => {
          try {
            await interaction.channel.delete();
          } catch (err) {
            console.error("Erro ao deletar o canal de ticket/orçamento:", err);
          }
        }, 5000);
      } catch (err) {
        console.error("Erro ao responder finalização de ticket:", err);
      }
    }
  }
});

// Inicializar login do bot
client.login(config.token);
