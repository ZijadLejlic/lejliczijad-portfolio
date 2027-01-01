#!/usr/bin/env bash
# Runs the visual snapshot specs (P1.QA.02) inside the same Playwright Docker image that CI uses, so
# baselines rendered on a Windows or macOS machine match CI's Linux pixels.
#
#   pnpm test:visual:docker            compare against the committed baselines
#   pnpm test:visual:update            rewrite the baselines (review every changed PNG in the PR)
#
# The repo is mounted read-write; node_modules lives in a Docker volume, because the host's
# node_modules holds native binaries for the host OS. .cloudflare gets a throwaway volume: workerd's
# SQLite state cannot share files with a host `pnpm dev` across the bind mount. Extra arguments go to `playwright test`.
set -euo pipefail

# Keep in step with @playwright/test in package.json and the `visual` job in .github/workflows/ci.yml.
IMAGE="mcr.microsoft.com/playwright:v1.66.1-noble"
NODE_VERSION="$(tr -d '[:space:]' < .nvmrc)"
PNPM_VERSION="$(node -p "require('./package.json').packageManager.split('@')[1]")"

# Git Bash on Windows rewrites paths that start with a slash; the container paths must stay as is.
export MSYS_NO_PATHCONV=1

docker run --rm --ipc=host \
  -v "$(pwd)":/work \
  -v lejliczijad-visual-node-modules:/work/node_modules \
  -v lejliczijad-visual-node:/opt/node \
  -v /work/.cloudflare \
  -w /work \
  -e PUBLIC_SITE_URL=https://lejliczijad.com \
  -e PUBLIC_DEPLOY_ENV=preview \
  -e PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA \
  "$IMAGE" bash -euo pipefail -c "
    if [ ! -x /opt/node/bin/node ] || [ \"\$(/opt/node/bin/node --version)\" != 'v${NODE_VERSION}' ]; then
      rm -rf /opt/node/*
      curl -fsSL https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-x64.tar.gz \
        | tar -xz -C /opt/node --strip-components=1
    fi
    # The fonts postinstall needs unzip, which the image lacks.
    command -v unzip >/dev/null || { apt-get update -qq && apt-get install -y -qq --no-install-recommends unzip >/dev/null; }
    export PATH=/opt/node/bin:\$PATH
    npm install -g --silent pnpm@${PNPM_VERSION}
    pnpm install --frozen-lockfile
    pnpm exec playwright test tests/visual --project=chromium $*
  "
