# Todo

Ứng dụng quản lý công việc cá nhân, gồm 2 nhóm Công ty và Cá nhân. Mỗi nhóm chia theo tuần, mỗi ngày có một danh sách việc.

- Mỗi ngày chọn 1 việc quan trọng nhất, hiện màu tím nhạt.
- Việc chưa xong tự chuyển sang hôm nay khi mở trang vào ngày mới.
- Mỗi ngày có điểm hiệu quả. Việc quan trọng nhất tính gấp đôi.
- Dữ liệu đồng bộ giữa các máy đăng nhập cùng tài khoản Google. Nếu mất mạng khi trang đang mở, thay đổi được gửi đi khi có mạng lại.

## Cơ sở dữ liệu

Dùng Cloud Firestore của Firebase, cùng Firebase Authentication và Firebase Hosting. `firestore.rules` chỉ cho mỗi tài khoản đọc và ghi dữ liệu của chính mình.

| Đường dẫn | Nội dung |
|---|---|
| `users/{uid}/tasks/{id}` | Việc: tên, ghi chú, nhóm, ngày, đã xong, ngày gốc, số lần dời |
| `users/{uid}/tops/{nhóm}_{ngày}` | Việc quan trọng nhất của nhóm trong ngày |
| `users/{uid}/left/{id}_{ngày}` | Việc chưa xong đã chuyển đi, dùng để chấm điểm ngày cũ |

## Đưa lên mạng

Không cần cài gì trên máy.

1. Vào [Firebase Console](https://console.firebase.google.com), tạo một project (gói Spark, miễn phí).
2. Mở [Google Cloud Shell](https://shell.cloud.google.com) bằng cùng tài khoản Google, rồi chạy:

```
git clone https://github.com/thatgreat/todo && bash todo/setup.sh
```

`setup.sh` tạo Firestore ở Singapore nếu chưa có, bật đăng nhập Google, đưa trang và quy tắc bảo mật lên, rồi in ra địa chỉ trang. Để cập nhật về sau: `cd todo && git pull && bash setup.sh`.

## Chạy trên máy

Cần thêm Java 25 cho bản mô phỏng Firebase.

- `npm run dev`: mở http://localhost:5000 với dữ liệu mô phỏng.
- `npm test`: kiểm tra quy tắc bảo mật.

## Ứng dụng iOS

Thư mục `ios/` là ứng dụng iPhone mở trang Việc theo tuần trên Claude trong cửa sổ riêng, dùng chung dữ liệu với trang đó. Lần mở đầu, ứng dụng hỏi đường link của trang.

GitHub tự dựng file `.ipa` chưa ký và thử trên iPhone giả lập mỗi khi `ios/` thay đổi. Tải ở tab **Actions**, chọn lần chạy mới nhất, mục **Artifacts**. File cần được ký khi cài, ví dụ bằng Sideloadly trên Windows. Với Apple ID miễn phí, ứng dụng hết hạn sau 7 ngày.

## Tự cập nhật trang

Chạy `bash auto.sh` một lần trong Google Cloud Shell. Sau đó mỗi thay đổi ở `public/` hoặc `firebase.json` trên nhánh `main` được `.github/workflows/deploy.yml` đưa lên Firebase Hosting. Quy tắc bảo mật Firestore không tự cập nhật, cần chạy `bash setup.sh`.
