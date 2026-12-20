// Sağ üstteki "Videolar" penceresinin verisi: üç YouTube kanalının son videoları ve Roblox grubu.
// Herkese açık kaynaklardan okur (anahtar gerekmez), vitrin.json'a yazar. GitHub Actions günde bir kez çalıştırır.
//   node araclar/vitrin.mjs
import { writeFileSync, readFileSync } from "node:fs";

const KANALLAR = [
  { ad: "Yasko", adres: "https://www.youtube.com/@YaskoBerk1938", id: "UCuzG71QRmwG7XVrsSXM_PAw" },
  { ad: "Yasko Roblox", adres: "https://www.youtube.com/@YaskoBerkRoblox", id: "UC3NuzYU6ynZv1W6_72Z3q8Q" },
  { ad: "Yasko Roblox English", adres: "https://www.youtube.com/@YaskoRobloxEnglish", id: "UCPiPphjCwQQ6oJk4_AWnuAA" },
];
const GRUP = 35756205, KULLANICI = 847715040, VIDEO = 6;

const al = async (u, tur = "json") => {
  const r = await fetch(u, { headers: { "user-agent": "yasinberk.tr vitrin" } });
  if (!r.ok) throw new Error(`${r.status} ${u}`);
  return tur === "json" ? r.json() : r.text();
};
const coz = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const rbx = (u) => (typeof u === "string" && u.startsWith("https://tr.rbxcdn.com/") ? u : null);

let eski = {};
try { eski = JSON.parse(readFileSync("vitrin.json", "utf8")); } catch { }

const kanallar = [];
for (const k of KANALLAR) {
  try {
    const x = await al(`https://www.youtube.com/feeds/videos.xml?channel_id=${k.id}`, "metin");
    const videolar = [...x.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, VIDEO).map(([, e]) => ({
      id: /<yt:videoId>([\w-]{11})<\/yt:videoId>/.exec(e)?.[1],
      baslik: coz(/<title>([^<]*)<\/title>/.exec(e)?.[1] || "").slice(0, 140),
      tarih: /<published>([^<]+)<\/published>/.exec(e)?.[1]?.slice(0, 10),
    })).filter((v) => v.id && v.baslik);
    kanallar.push({ ad: k.ad, adres: k.adres, videolar });
  } catch (h) {
    console.error("kanal okunamadı, eskisi kalıyor:", k.ad, h.message);
    const o = eski.kanallar?.find((q) => q.ad === k.ad);
    if (o) kanallar.push(o);
  }
}

let roblox = eski.roblox ?? null;
try {
  const [g, s, a, u, urun] = await Promise.all([
    al(`https://groups.roblox.com/v1/groups/${GRUP}`),
    al(`https://thumbnails.roblox.com/v1/groups/icons?groupIds=${GRUP}&size=150x150&format=Png`),
    al(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${KULLANICI}&size=150x150&format=Png`),
    al(`https://users.roblox.com/v1/users/${KULLANICI}`),
    al(`https://catalog.roblox.com/v1/search/items/details?Category=3&CreatorType=2&CreatorTargetId=${GRUP}&Limit=10&SortType=3`).catch(() => ({ data: [] })),
  ]);
  const urunler = (urun.data || []).slice(0, 8).map((x) => ({ id: x.id, ad: String(x.name || "").slice(0, 80), fiyat: Number.isInteger(x.price) ? x.price : null }))
    .filter((x) => Number.isSafeInteger(x.id) && x.ad);
  let resimler = {};
  if (urunler.length) {
    const t = await al(`https://thumbnails.roblox.com/v1/assets?assetIds=${urunler.map((x) => x.id).join(",")}&size=150x150&format=Png`);
    resimler = Object.fromEntries((t.data || []).map((x) => [x.targetId, rbx(x.imageUrl)]));
  }
  roblox = {
    grup: { ad: String(g.name || "Yasko Store").slice(0, 60), uye: Number.isInteger(g.memberCount) ? g.memberCount : null, simge: rbx(s.data?.[0]?.imageUrl),
      adres: `https://www.roblox.com/communities/${GRUP}/Yasko-Store` },
    profil: { ad: String(u.name || "").slice(0, 40), resim: rbx(a.data?.[0]?.imageUrl), adres: `https://www.roblox.com/users/${KULLANICI}/profile` },
    urunler: urunler.map((x) => ({ ...x, resim: resimler[x.id] || null, adres: `https://www.roblox.com/catalog/${x.id}` })),
  };
} catch (h) { console.error("Roblox okunamadı, eskisi kalıyor:", h.message); }

const yeni = { kanallar, roblox };
// Yalnızca içerik değiştiyse tarih yenilenir: değişiklik yoksa commit de olmaz
if (JSON.stringify({ kanallar: eski.kanallar, roblox: eski.roblox }) === JSON.stringify(yeni)) { console.log("değişiklik yok"); process.exit(0); }
writeFileSync("vitrin.json", JSON.stringify({ guncelleme: new Date().toISOString(), ...yeni }, null, 1) + "\n");
console.log("vitrin.json yazıldı:", kanallar.map((k) => `${k.ad} ${k.videolar.length}`).join(", "), "· Roblox", roblox ? "var" : "yok");
