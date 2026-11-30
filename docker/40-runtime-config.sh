#!/bin/sh
set -eu
# Encode only public configuration. Base64 avoids JS string injection/escaping errors.
encode() { printf '%s' "$1" | base64 | tr -d '\n\r'; }
visible=$(encode "${ICP_FOOTER_VISIBLE:-true}")
text=$(encode "${ICP_TEXT:-}")
url=$(encode "${ICP_URL:-https://beian.miit.gov.cn/}")
psb_visible=$(encode "${PSB_FOOTER_VISIBLE:-true}")
psb_text=$(encode "${PSB_TEXT:-}")
psb_url=$(encode "${PSB_URL:-https://beian.mps.gov.cn/#/query/webSearch}")
output=${1:-/usr/share/nginx/html/config.js}
cat > "$output" <<EOF
(() => {
  const decode = value => new TextDecoder().decode(Uint8Array.from(atob(value), c => c.charCodeAt(0)));
  window.__APP_CONFIG__ = {
    ICP_FOOTER_VISIBLE: decode('$visible'),
    ICP_TEXT: decode('$text'),
    ICP_URL: decode('$url'),
    PSB_FOOTER_VISIBLE: decode('$psb_visible'),
    PSB_TEXT: decode('$psb_text'),
    PSB_URL: decode('$psb_url')
  };
})();
EOF
