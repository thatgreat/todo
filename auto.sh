#!/usr/bin/env bash
# Chạy MỘT LẦN trong Google Cloud Shell: bash auto.sh
# Cho phép GitHub Actions của đúng repo này, nhánh main, đưa trang lên Firebase Hosting.
# Quyền được cấp chỉ gồm Hosting: không đọc được công việc trong Firestore, không tạo khóa nào.
# Thu hồi: gcloud iam service-accounts delete github-deploy@todo-2f615.iam.gserviceaccount.com --project todo-2f615
set -euo pipefail
cd "$(dirname "$0")"
P=todo-2f615 REPO_ID=1513955455
SA=github-deploy@$P.iam.gserviceaccount.com
trap 'echo; echo "DỪNG: có lỗi ở trên. Chụp màn hình gửi lại, chạy lại lệnh này cũng không sao."' ERR
g() { gcloud "$@" --project "$P" --quiet; }
# Tài khoản vừa tạo cần ít giây mới dùng được, nên thử lại vài lần
retry() { local n; for n in 1 2 3 4 5; do "$@" >/dev/null && return; sleep 8; done; "$@" >/dev/null; }

echo "1/4 Bật các dịch vụ cần thiết (miễn phí)"
g services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com cloudresourcemanager.googleapis.com firebasehosting.googleapis.com
N=$(gcloud projects describe "$P" --format='value(projectNumber)')
[ "$N" = 636660394905 ] || { echo "DỪNG: số project không khớp ($N)."; exit 1; }

echo "2/4 Tạo tài khoản chỉ dùng để đưa trang lên"
g iam service-accounts describe "$SA" >/dev/null 2>&1 || g iam service-accounts create github-deploy --display-name "GitHub đưa trang Todo lên"
for r in roles/firebasehosting.admin roles/serviceusage.apiKeysViewer roles/serviceusage.serviceUsageConsumer; do
  retry gcloud projects add-iam-policy-binding "$P" --member "serviceAccount:$SA" --role "$r" --condition None --quiet
done

echo "3/4 Cho phép repo thatgreat/todo, nhánh main"
g iam workload-identity-pools describe github --location global >/dev/null 2>&1 ||
  g iam workload-identity-pools create github --location global --display-name GitHub
prov=(todo --location global --workload-identity-pool github --issuer-uri https://token.actions.githubusercontent.com
  --attribute-mapping "google.subject=assertion.sub,attribute.repository_id=assertion.repository_id"
  --attribute-condition "assertion.repository_id == '$REPO_ID' && assertion.ref == 'refs/heads/main'")
if g iam workload-identity-pools providers describe todo --location global --workload-identity-pool github >/dev/null 2>&1; then
  g iam workload-identity-pools providers update-oidc "${prov[@]}"
else
  retry g iam workload-identity-pools providers create-oidc "${prov[@]}"
fi
retry g iam service-accounts add-iam-policy-binding "$SA" --role roles/iam.workloadIdentityUser \
  --member "principalSet://iam.googleapis.com/projects/$N/locations/global/workloadIdentityPools/github/attribute.repository_id/$REPO_ID"

echo "4/4 Đưa bản mới nhất lên trang"
npx -y firebase-tools@16.0.1 projects:list --json >/dev/null 2>&1 || npx -y firebase-tools@16.0.1 login --no-localhost
npx -y firebase-tools@16.0.1 deploy --only hosting --project "$P"

echo
echo "XONG. Từ giờ trang tự cập nhật, bạn không cần chạy lệnh nữa."
