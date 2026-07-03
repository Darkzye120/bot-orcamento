const { REST, Routes, SlashCommandBuilder, ChannelType } = require("discord.js");
require("dotenv").config();

const config = {
  token: process.env.TOKEN,
  clientId: process.env.CLIENT_ID,
  guildId: process.env.GUILD_ID
};

const commands = [
  // /orçamento
  new SlashCommandBuilder()
    .setName("orçamento")
    .setDescription("Envia o painel de orçamento no canal escolhido")
    .addChannelOption(option => 
      option
        .setName("canal")
        .setDescription("Canal onde o painel de orçamento será enviado")
        .setRequired(true)
        .addChannelTypes(ChannelType.GuildText)
    )
    .toJSON(),

  // /tickets
  new SlashCommandBuilder()
    .setName("tickets")
    .setDescription("Envia o painel de atendimento (tickets) no canal escolhido")
    .addChannelOption(option => 
      option
        .setName("canal")
        .setDescription("Canal onde o painel de tickets será enviado")
        .setRequired(true)
        .addChannelTypes(ChannelType.GuildText)
    )
    .toJSON(),

  // /estatísticas
  new SlashCommandBuilder()
    .setName("estatísticas")
    .setDescription("Mostra as estatísticas do servidor e de atendimentos")
    .toJSON(),

  // /portifólio
  new SlashCommandBuilder()
    .setName("portifólio")
    .setDescription("Envia um item para o portfólio da guilda")
    .addStringOption(option =>
      option
        .setName("nome")
        .setDescription("Nome ou título da arte/serviço")
        .setRequired(true)
    )
    .addStringOption(option =>
      option
        .setName("descrição")
        .setDescription("Descrição da arte/serviço")
        .setRequired(true)
    )
    .addAttachmentOption(option =>
      option
        .setName("anexo")
        .setDescription("Arquivo de imagem ou vídeo do portfólio")
        .setRequired(true)
    )
    .toJSON(),

  // /termos
  new SlashCommandBuilder()
    .setName("termos")
    .setDescription("Envia as políticas e Termos de Serviço da Dark Studio")
    .toJSON()
];

const rest = new REST({ version: "10" }).setToken(config.token);

const inviteLink = `https://discord.com/api/oauth2/authorize?client_id=${config.clientId}&permissions=8&scope=bot%20applications.commands`;

(async () => {
  try {
    console.log(`⏳ Tentando registrar comandos na guilda (Guild ID: ${config.guildId})...`);
    await rest.put(
      Routes.applicationGuildCommands(config.clientId, config.guildId),
      { body: commands }
    );
    console.log("✅ Comandos slash registrados com sucesso na guilda!");
  } catch (error) {
    if (error.code === 50001) {
      console.log("⚠️  Acesso negado à guilda (Missing Access). O bot pode não estar no servidor ou falta o escopo 'applications.commands'.");
      console.log("⏳ Tentando registrar comandos GLOBALMENTE...");
      try {
        await rest.put(
          Routes.applicationCommands(config.clientId),
          { body: commands }
        );
        console.log("✅ Comandos slash registrados GLOBALMENTE com sucesso!");
        console.log("💡 Nota: Comandos globais agora são atualizados instantaneamente pelo Discord.");
      } catch (globalError) {
        console.error("❌ Erro ao registrar comandos globalmente:", globalError);
      }
    } else {
      console.error("❌ Erro ao registrar comandos na guilda:", error);
    }
  }

  console.log("\n🔗 Link de convite do bot (garanta que o escopo 'applications.commands' esteja marcado):");
  console.log(inviteLink);
})();
