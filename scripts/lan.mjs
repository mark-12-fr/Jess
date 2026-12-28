// Serves the app to phones/tablets on the same Wi-Fi. There is no login: use only on a network you trust.
import { spawn } from "node:child_process";
import { networkInterfaces } from "node:os";

const ip = Object.entries(networkInterfaces())
  .filter(([name]) => !/^(docker|br-|veth|virbr|tun|tap)/.test(name))
  .flatMap(([, list]) => list ?? [])
  .find((a) => a.family === "IPv4" && !a.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(a.address))?.address;

if (!ip) {
  console.error("No Wi-Fi / LAN address found.");
  process.exit(1);
}
console.log(`\nOpen on your phone or tablet: http://${ip}:3000\n`);
spawn("npx", ["next", "start", "-H", ip, "-p", "3000"], {
  stdio: "inherit",
  env: { ...process.env, ALLOWED_HOSTS: `${ip},localhost,127.0.0.1` },
});
