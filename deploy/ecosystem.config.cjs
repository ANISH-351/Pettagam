// How PM2 runs the app on a server. scripts/update-server.sh starts it; by hand: pm2 start deploy/ecosystem.config.cjs
/* eslint-disable @typescript-eslint/no-require-imports -- PM2 reads this file as CommonJS */
const { existsSync, readFileSync } = require("node:fs");
const { join, resolve } = require("node:path");

const app = resolve(__dirname, "..");
const version = join(app, "version.txt"); // written by the update script

module.exports = {
  apps: [
    {
      name: "pettagam",
      cwd: app,
      script: join(app, "node_modules/next/dist/bin/next"),
      // Only this computer can reach it: visitors come through Nginx.
      args: `start -H 127.0.0.1 -p ${process.env.PORT || 3000}`,
      env: {
        NODE_ENV: "production",
        // Must be the one it was built with: it tells an open app that there is a newer version.
        NEXT_DEPLOYMENT_ID: existsSync(version) ? readFileSync(version, "utf8").trim() : "",
      },
      // One process: all PDFs are printed by one shared Chrome, and small servers have little memory.
      exec_mode: "fork",
      instances: 1,
      kill_timeout: 10000, // a PDF or a save that is under way may finish
      max_memory_restart: "1G",
      time: true, // the time in front of every line of the log
    },
  ],
};
