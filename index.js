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
  PermissionsBitField
} = require("discord.js");

require("dotenv").config();

const config = {
  token: process.env.TOKEN,
  clientId: process.env.CLIENT_ID,
  guildId: process.env.GUILD_ID,
  orcamentoCategory: process.env.ORCAMENTO_CATEGORY,
  staffRole: process.env.STAFF_ROLE
};

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

client.once("clientReady", () => {
  console.log("Bot online");
});

client.on("interactionCreate", async interaction => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== "painel-orcamento") return;

  const embed = new EmbedBuilder()
  .setTitle("💼 Solicitar Orçamento")
  .setDescription(
    "**Deseja um serviço personalizado?**\n\n" +
    "Clique no botão abaixo para fazer seu orçamento.\n" +
    "Nossa equipe irá te atender em um canal privado."
  )
  .setColor(0x2ECC71)
  .setImage("https://github.com/Darkzye120/DarkBotsFoto/blob/main/ChatGPT%20Image%2015_01_2026,%2010_36_24.png?raw=true") // 👈 BANNER EMBAIXO
  .setFooter({ text: "Orçamentos • DarkZye" });


  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("abrir_orcamento")
      .setLabel("📋 Fazer Orçamento")
      .setStyle(ButtonStyle.Primary)
  );

  await interaction.reply({
    embeds: [embed],
    components: [row]
  });
});

client.on("interactionCreate", async interaction => {
  if (!interaction.isButton()) return;
  if (interaction.customId !== "abrir_orcamento") return;

  const modal = new ModalBuilder()
    .setCustomId("orcamento_modal")
    .setTitle("📋 Solicitação de Orçamento");

  const servico = new TextInputBuilder()
    .setCustomId("servico")
    .setLabel("O que você precisa?")
    .setStyle(TextInputStyle.Short)
    .setRequired(true);

  const detalhes = new TextInputBuilder()
    .setCustomId("detalhes")
    .setLabel("Explique melhor sua ideia")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true);

  const prazo = new TextInputBuilder()
    .setCustomId("prazo")
    .setLabel("Prazo desejado")
    .setStyle(TextInputStyle.Short)
    .setRequired(false);

  const valor = new TextInputBuilder()
    .setCustomId("valor")
    .setLabel("Quanto deseja gastar")
    .setStyle(TextInputStyle.Short)
    .setRequired(false);

  modal.addComponents(
    new ActionRowBuilder().addComponents(servico),
    new ActionRowBuilder().addComponents(detalhes),
    new ActionRowBuilder().addComponents(prazo),
    new ActionRowBuilder().addComponents(valor)
  );

  await interaction.showModal(modal);
});

client.on("interactionCreate", async interaction => {
  if (!interaction.isModalSubmit()) return;
  if (interaction.customId !== "orcamento_modal") return;

  const servico = interaction.fields.getTextInputValue("servico");
  const detalhes = interaction.fields.getTextInputValue("detalhes");
  const prazo = interaction.fields.getTextInputValue("prazo") || "Não informado";

  // Buscar ou criar a categoria de orçamentos automaticamente
  let categoria = null;

  // Garantir que o cache de canais esteja atualizado
  await interaction.guild.channels.fetch();

  // 1. Tentar buscar pelo ID configurado
  if (config.orcamentoCategory) {
    categoria = interaction.guild.channels.cache.get(config.orcamentoCategory) || null;
  }

  // 2. Se não encontrou pelo ID, buscar pelo nome
  if (!categoria) {
    categoria = interaction.guild.channels.cache.find(
      c => c.type === 4 && c.name.toLowerCase().includes("orcamento")
    ) || null;
  }

  // 3. Se não existe nenhuma, criar a categoria
  if (!categoria) {
    categoria = await interaction.guild.channels.create({
      name: "📋 Orçamentos",
      type: 4, // CategoryChannel
      permissionOverwrites: [
        {
          id: interaction.guild.id,
          deny: [PermissionsBitField.Flags.ViewChannel]
        }
      ]
    });
    console.log(`Categoria de orçamentos criada: ${categoria.id}`);
  }

  const canal = await interaction.guild.channels.create({
    name: `orcamento-${interaction.user.username}`,
    type: 0,
    parent: categoria.id,
    permissionOverwrites: [
      {
        id: interaction.guild.id,
        deny: [PermissionsBitField.Flags.ViewChannel]
      },
      {
        id: interaction.user.id,
        allow: [
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.SendMessages
        ]
      },
      {
        id: config.staffRole,
        allow: [
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.SendMessages
        ]
      }
    ]
  });

  await canal.setTopic(`Orçamento de: ${interaction.user.id}`);

  const embed = new EmbedBuilder()
    .setTitle("📋 Novo Orçamento")
    .setColor("Green")
    .addFields(
      { name: "👤 Cliente", value: `${interaction.user}` },
      { name: "📦 Serviço", value: servico },
      { name: "📝 Detalhes", value: detalhes },
      { name: "⏱️ Prazo", value: prazo }
    );

  await canal.send({ embeds: [embed] });

  await interaction.reply({
    content: `✅ Seu orçamento foi aberto: ${canal}`,
    ephemeral: true
  });
});

client.login(config.token);
