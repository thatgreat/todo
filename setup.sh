#!/usr/bin/env bash
# Đưa trang lên Firebase. Chạy trong Google Cloud Shell: bash setup.sh
# Chạy lại lần nữa để cập nhật trang sau khi mã nguồn thay đổi.
set -euo pipefail
cd "$(dirname "$0")"
fb() { npx -y firebase-tools@16.0.1 "$@"; }
get() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const r=JSON.parse(s).result||[];console.log(r.map(eval(process.argv[1])).join("\n"))})' "$1"; }
stop() { echo; echo "DỪNG: $1"; exit 1; }

echo "1/5 Kiểm tra đăng nhập Google"
if ! list=$(fb projects:list --json 2>/dev/null); then
  fb login --no-localhost
  list=$(fb projects:list --json) || stop "Không đọc được danh sách project Firebase."
fi
mapfile -t ids < <(get 'p=>p.projectId' <<<"$list" | sed '/^$/d')
[ ${#ids[@]} -gt 0 ] || stop "Chưa có project Firebase. Tạo tại https://console.firebase.google.com rồi chạy lại."

echo "2/5 Chọn project"
echo "Trang và quy tắc bảo mật của project được chọn sẽ bị thay bằng bản trong thư mục này."
PS3="Nhập số thứ tự của project dùng cho ứng dụng này (Ctrl+C để dừng): "
select id in "${ids[@]}"; do [ -n "${id:-}" ] && break; done
[ -n "${id:-}" ] || stop "Chưa chọn project."
url="https://$id.firebaseapp.com"
page=$(curl -fsSL "$url" 2>/dev/null || true)
if [ -n "$page" ] && ! grep -q "<title>Todo</title>" <<<"$page"; then
  stop "$url đang có một trang khác. Hãy dùng project khác để không ghi đè."
fi

echo "3/5 Chuẩn bị ứng dụng web và Firestore"
apps=$(fb apps:list WEB --project "$id" --json) || stop "Không đọc được danh sách ứng dụng web."
[ -n "$(get 'a=>a.appId' <<<"$apps")" ] || fb apps:create WEB "Todo" --project "$id"
command -v gcloud >/dev/null && gcloud services enable firestore.googleapis.com --project "$id"
dbs=$(fb firestore:databases:list --project "$id" --json) || stop "Không đọc được danh sách Firestore."
get 'd=>d.name' <<<"$dbs" | grep -q '/databases/(default)$' ||
  fb firestore:databases:create "(default)" --location asia-southeast1 --project "$id"

echo "4/5 Đưa quy tắc bảo mật và trang lên"
fb deploy --only firestore:rules,hosting --project "$id"

echo "Bật đăng nhập Google"
email=$(gcloud config get-value account 2>/dev/null || true)
cat > firebase.auth.json <<JSON
{ "auth": { "providers": { "googleSignIn": { "oAuthBrandDisplayName": "Todo", "supportEmail": "$email", "authorizedRedirectUris": ["$url/__/auth/handler"] } } } }
JSON
google=ok
fb deploy --only auth --project "$id" --config firebase.auth.json || google=
rm -f firebase.auth.json

echo "5/5 Kiểm tra trang"
page=$(curl -fsSL "$url") || stop "Chưa mở được $url."
grep -q "<title>Todo</title>" <<<"$page" || stop "$url chưa hiện đúng trang."
curl -fsSL "$url/__/firebase/init.json" | grep -q '"apiKey"' || stop "Trang chưa nhận được cấu hình Firebase."

echo
echo "XONG. Địa chỉ trang: $url"
[ -n "$google" ] || echo "CÒN 1 VIỆC: bật Google tại https://console.firebase.google.com/project/$id/authentication/providers"
