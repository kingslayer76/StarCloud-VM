# StarCloud Panel: panel-only container (the web panel, DB and API).
# VMs need KVM and QEMU on the host. For real VM hosting, use installer.sh on a Debian/Ubuntu server.
FROM node:22-bookworm-slim

ENV NODE_ENV=production \
    PORT=8080 \
    STARCLOUD_DATA_DIR=/app/data

# qemu-utils = qemu-img (snapshots, resize); genisoimage = cloud-init seed ISO; openssh-client = SSH checks
RUN apt-get update \
 && apt-get install -y --no-install-recommends qemu-utils genisoimage openssh-client ca-certificates python3 make g++ \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install only production packages (nodemon is dev-only)
COPY package.json package-lock.json ./
# sqlite3 is a native module. The official node image ships its headers in /usr/local/include/node,
# so node-gyp can build it without downloading headers (works behind proxies / offline).
RUN npm_config_nodedir=/usr/local npm ci --omit=dev --no-audit --no-fund

COPY . .
RUN mkdir -p /app/data /app/logs /app/backups /root/vms

EXPOSE 8080
VOLUME ["/app/data", "/root/vms"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "app.js"]
