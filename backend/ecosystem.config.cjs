module.exports = {
  apps: [
    {
      name: "casagrand-salesforce-backend",
      script: "./server.js",
      cwd: __dirname,
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "300M",
      env: {
        NODE_ENV: "production",
        PORT: 3001,
        CORS_ORIGIN:
          "https://www.casagrandchennai.com,https://casagrandcasablanca.com,https://www.casagrandcasablanca.com",
      },
    },
  ],
};
