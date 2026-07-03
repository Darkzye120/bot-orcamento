const { REST, Routes, SlashCommandBuilder } = require("discord.js");
require("dotenv").config();

const config = {
  token: process.env.TOKEN,
  clientId: process.env.CLIENT_ID,
  guildId: process.env.GUILD_ID
};

const commands = [
  new SlashCommandBuilder()
    .setName("painel-orcamento")
    .setDescription("Enviar painel de orçamento")
    .toJSON()
];

const rest = new REST({ version: "10" }).setToken(config.token);

(async () => {
  await rest.put(
    Routes.applicationGuildCommands(config.clientId, config.guildId),
    { body: commands }
  );
  console.log("✅ Comando /painel-orcamento registrado");
})();
