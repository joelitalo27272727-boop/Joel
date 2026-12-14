import http from "node:http";
import { readFileSync } from "node:fs";
import { Client, GatewayIntentBits, Events } from "discord.js";
import worker from "./worker.js";

// ---- Site e IA ----
const pagina = readFileSync("index.html");
http.createServer(async (req, res) => {
  if (req.method !== "POST") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(pagina);
  }
  try {
    let corpo = "";
    for await (const parte of req) {
      corpo += parte;
      if (corpo.length > 50000) return req.destroy();
    }
    const r = await worker.fetch(new Request("http://local" + req.url,
      { method: "POST", headers: req.headers, body: corpo }), process.env);
    res.writeHead(r.status, { "Content-Type": "application/json" });
    res.end(await r.text());
  } catch {
    res.writeHead(500).end();
  }
}).listen(process.env.PORT || 10000);

// ---- Bot do Discord ----
const bot = new Client({ intents: [GatewayIntentBits.Guilds,
  GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages] });
const canalDe = guild => guild.channels.cache.get(process.env.CANAL_ID) || guild.systemChannel;
const avisados = new Map();

bot.on(Events.GuildMemberAdd, async m => {
  try {
    await canalDe(m.guild)?.send({
      content: `👋 <@${m.id}> (**${m.user.username}**) entrou no servidor! O que você quer?`,
      allowedMentions: { users: [m.id] },
    });
  } catch (e) { console.error(e.message); }
});

bot.on(Events.MessageCreate, async msg => {
  try {
    if (!msg.guild || msg.author.bot || msg.author.id === msg.guild.ownerId) return;
    if (msg.channel.id !== canalDe(msg.guild)?.id) return;
    // no máximo um aviso por pessoa a cada 10 minutos
    if (Date.now() - (avisados.get(msg.author.id) || 0) < 600000) return;
    avisados.set(msg.author.id, Date.now());
    await msg.reply({
      content: `Deixa o dono ficar online. <@${msg.guild.ownerId}>`,
      allowedMentions: { users: [msg.guild.ownerId], repliedUser: true },
    });
  } catch (e) { console.error(e.message); }
});

if (process.env.DISCORD_TOKEN) bot.login(process.env.DISCORD_TOKEN).catch(e => console.error("Bot:", e.message));
else console.error("Falta a variável DISCORD_TOKEN");
