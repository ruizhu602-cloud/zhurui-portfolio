#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DIST_DIR="$ROOT_DIR/dist"

rm -rf "$DIST_DIR"
mkdir -p "$DIST_DIR"

# 1. 以 /portfolio/ 作为新站根目录（不携带仓库根部的历史版本）
cp -R "$ROOT_DIR/portfolio/." "$DIST_DIR/"

# 2. 复制王也案例关联的 3D 袋型展示目录 /product/
if [ -d "$ROOT_DIR/product" ]; then
  mkdir -p "$DIST_DIR/product"
  cp -R "$ROOT_DIR/product/." "$DIST_DIR/product/"
  # The production host serves portfolio/ at the domain root.
  if [ -f "$DIST_DIR/product/index.html" ]; then
    sed 's|\.\./portfolio/assets/brand/|../assets/brand/|g' \
      "$DIST_DIR/product/index.html" > "$DIST_DIR/product/index.html.tmp"
    mv "$DIST_DIR/product/index.html.tmp" "$DIST_DIR/product/index.html"
  fi
fi

# 3. 适配新站根目录下的相对路径（GitHub Pages 保持 ../../product/#tote-heading）
if [ -f "$DIST_DIR/cases/wangye.html" ]; then
  sed 's|\.\./\.\./product/#tote-heading|../product/#tote-heading|g' \
    "$DIST_DIR/cases/wangye.html" > "$DIST_DIR/cases/wangye.html.tmp"
  mv "$DIST_DIR/cases/wangye.html.tmp" "$DIST_DIR/cases/wangye.html"
fi

# 4. 移除已替换为 WebP 的旧 PNG 大图（保留在 Git 历史与源文件以备不时之需）
rm -f "$DIST_DIR/assets/product/wangye-work-jacket.png"

# 5. 生成通用静态缓存头（适用于 EdgeOne Pages / Cloudflare Pages 等支持 _headers 的平台）
cat > "$DIST_DIR/_headers" <<'EOF'
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/*.html
  Cache-Control: public, max-age=0, must-revalidate

/cases/*.html
  Cache-Control: public, max-age=0, must-revalidate

/assets/*
  Cache-Control: public, max-age=2592000, stale-while-revalidate=86400

/downloads/*
  Cache-Control: public, max-age=604800

/product/assets/*
  Cache-Control: public, max-age=2592000, stale-while-revalidate=86400
EOF

echo "Build complete: $DIST_DIR"
