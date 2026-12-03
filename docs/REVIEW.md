# Rà soát toàn bộ Proof of Existence — 2026-12-03

> Cập nhật triển khai: package/registry sạch đã được publish và smoke test thật bằng CLI; xem [DEPLOYMENT.md](DEPLOYMENT.md), [TESTNET_DEPLOYMENT.json](TESTNET_DEPLOYMENT.json) và [TESTNET_SMOKE.json](TESTNET_SMOKE.json). Phần kiểm chứng ban đầu dưới đây được giữ lại như lịch sử. Browser regression đã mở rộng thành 39 tests trên Chromium, Firefox và WebKit.

Đối chiếu `docs/PLAN.md`, toàn bộ source Move, tests, frontend routes/components/hooks/utilities, cấu hình, dependency và README. Đợt rà soát ban đầu chỉ sửa workspace; đợt tiếp theo đã triển khai testnet theo yêu cầu người dùng, dùng CLI ký trực tiếp mà không đọc/xuất khóa.

## Các vấn đề đã xử lý

| Vấn đề | Thay đổi |
| --- | --- |
| Public fullnode từ chối JSON-RPC cũ | Chuyển sang Sui SDK 3, dApp Kit React mới và gRPC-web; đọc dữ liệu bằng BCS theo đúng layout Move |
| Object bất kỳ có thể được UI coi là proof | Kiểm tra đúng địa chỉ gốc của package, đúng loại object và đúng mapping hash → ID trong registry |
| Lỗi mạng bị coi như không có proof | Chỉ trả “không tồn tại” với lỗi object not-found/deleted; báo riêng lỗi kết nối, dữ liệu và deployment |
| Mạng provider/RPC/explorer/wallet không đồng bộ | Dùng một cấu hình mạng, chỉ định network/account khi ký, gRPC endpoint và URL explorer theo mạng |
| Contract nhận hash/blob/metadata bất kỳ | Hash 64 ký tự hex thường, Blob ID 43 ký tự base64url, metadata giới hạn theo byte UTF-8; giữ mã lỗi cũ và thêm mã mới |
| Revoke không kiểm tra exact mapping | Kiểm tra hash trong registry phải trỏ đúng object đang thu hồi |
| Đổi file nhanh có thể dùng hash cũ | Reset hash và dùng số thứ tự lựa chọn; bỏ kết quả bất đồng bộ đã cũ; chặn tạo khi đang hash |
| Hai bản UI tạo/xác minh khác nhau | Route thật sử dụng chung FileUploader và VerifyForm; có mô tả, vị trí, danh mục, drag/drop và trạng thái lỗi |
| Upload trùng hoặc mất Blob ID khi từ chối ký | Kiểm tra duplicate trước upload; tái sử dụng blob đã upload trong cùng lần chọn file |
| Giao dịch thất bại vẫn có thể báo tạo thành công | Kiểm tra execution status, đợi xác nhận và đọc event; giữ digest và chặn gửi lại khi trạng thái chưa rõ |
| Certificate dùng giờ máy, dữ liệu ví hiện tại | Dùng timestamp/registrant từ event on-chain và snapshot của thao tác tạo |
| QR ưu tiên ID và bỏ qua hash | Khi QR có cả hai, bắt buộc hash khớp ID; thêm kiểm tra network |
| Thiếu thu hồi trên frontend | Registrant đang giữ object có thể revoke trên trang verify; cập nhật kết quả và thống kê |
| Chưa có xuất chứng nhận | In/lưu PDF qua trình duyệt, chỉ in certificate; QR tải PNG, có lề trắng |
| Hiển thị “xác thực file” nhưng chưa đọc Walrus | Có nút kiểm tra riêng: tải file có timeout/giới hạn 10 MB và so SHA-256; không đánh đồng registry verification với storage integrity |
| Lỗi thống kê bị hiển thị thành số 0 | Lỗi hiển thị Unavailable; query định kỳ và invalidate sau create/revoke |
| Dependency có cảnh báo bảo mật | Cập nhật SDK/Next, bỏ dApp Kit cũ, cập nhật lockfile và override PostCSS sang bản đã vá |
| Checklist PLAN đánh dấu cả việc chưa xác minh | Ghi rõ phạm vi mock/live; bỏ đánh dấu live-wallet E2E và Lighthouse chưa có bằng chứng |

## Kiểm chứng

- `sui move build` và `sui move test`: 14 tests, bao gồm duplicate, quyền revoke, hash/blob/metadata không hợp lệ, sai registry, timestamp, event, revoke và đăng ký lại.
- `npm ci`, lint không warning, TypeScript, unit tests, production build và dependency audit được chạy lại sau thay đổi. 18 unit tests đều pass; build production thành công; `npm audit` báo 0 lỗ hổng. Unit tests bao gồm SHA-256 vector chuẩn, giới hạn UTF-8, kiểm tra loại object/membership, lỗi mạng, response Walrus và trạng thái giao dịch.
- Playwright Chromium trên production build: 13 tình huống với ví Wallet Standard giả lập và phản hồi protobuf gRPC, gồm create → certificate → tải QR → verify → revoke; duplicate; sai QR/network/type; lỗi RPC/upload; từ chối ký; giao dịch thất bại/chưa rõ trạng thái; mobile layout và đổi file nhanh.
- Đã đọc package/function và registry thật qua gRPC trên testnet, với cả cấu hình mặc định và `.env` hiện tại. Hai cấu hình đang là hai deployment khác nhau và đều đọc được registry. Không sửa `.env` hay `Published.toml` của người dùng.
- Production browser smoke với endpoint testnet thật: thống kê registry, tra cứu hash chưa tồn tại, hash file cục bộ và chặn tạo khi chưa kết nối ví đều hoạt động; không có page error. Chỉ đọc chain và hash local, không ký hoặc upload.
- Walrus publisher `/v1/api` phản hồi HTTP 200; aggregator phản hồi HTTP 404 đúng với Blob ID không tồn tại. Kiểm thử upload/response và các luồng browser sử dụng mock, không phải bằng chứng upload live thành công.
- Bộ browser test cần Chromium cùng thư viện hệ thống. Trong môi trường này thư viện thiếu được tải/giải nén vào `/tmp/proof-browser-libs` và dùng `LD_LIBRARY_PATH`, không cài package hệ thống bằng sudo. CI dùng `playwright install --with-deps chromium`.

## Giới hạn hiện tại sau triển khai

1. **Contract đang hoạt động:** frontend, `.env.example`, `.env` local và `Published.toml` đã đồng bộ với deployment sạch có validation ngay từ version 1. Package cũ đã được upgrade thử, nhưng không còn là mặc định: code cũ vẫn callable trên registry cũ. Registry cũ có 0 proof hoạt động khi chuyển; không xóa lịch sử. Xem [Sui package upgrades](https://docs.sui.io/develop/publish-upgrade-packages/upgrade). Các lần nâng cấp tương lai cần thiết kế version guard/migration khi thay đổi điều kiện bảo mật của shared object.
2. **Luồng thật đã pass bằng CLI:** upload file mẫu công khai lên Walrus → download/hash match → ký create → verify → kiểm tra duplicate bằng simulation → ký revoke → verify false/count trở lại 0. Validation hash lỗi abort 2 cũng được kiểm chứng trên chain qua simulation. Vẫn cần người dùng thử extension ví cụ thể và camera điện thoại trên URL hosting cuối cùng; CLI signing không phải browser-extension signing.
3. **Ý nghĩa proof:** ghi nhận claim về hash và thời điểm; không tự chứng minh quyền tác giả/pháp lý, không ngăn người biết hash đăng ký trước. Contract không tính SHA-256 từ file và không kiểm chứng blob có đúng nội dung; client có bước đối chiếu integrity.
4. **Ownership:** giữ `key, store` theo thiết kế. Chuyển object không đổi registrant `owner`; muốn revoke phải trả object về registrant. UI phân biệt holder/registrant.
5. **Storage:** Walrus chỉ bảo đảm trong thời gian lưu trữ, không vô hạn; đã upload và đọc thật thành công. Chưa có gia hạn tự động, IPFS fallback hoặc mã hóa file. Tự động gia hạn đòi hỏi xác định retention, ngân sách WAL/SUI, chủ sở hữu blob và dịch vụ chạy nền; không nên giả lập là đã có.
6. **Frontend hosting và thiết bị:** Vercel đã triển khai thành công ở URL tạm ghi trong `VERCEL_DEPLOYMENT.json`; hosted smoke đã pass. Cần nhận project vào tài khoản của người dùng để lưu lâu dài. 39 browser tests pass trên 3 engines; WebKit trên Linux không thay thế Safari/iOS hay camera thiết bị thật. Lighthouse trên URL Vercel: Performance 97, Accessibility/Best Practices/SEO 100. Đây không phải cam kết điểm số của mọi môi trường.

Hướng dẫn SDK được đối chiếu với [Sui gRPC](https://sdk.mystenlabs.com/sui/clients/grpc), [Core API](https://sdk.mystenlabs.com/sui/clients/core) và [dApp Kit migration](https://sdk.mystenlabs.com/sui/migrations/sui-2.0/dapp-kit). BCS layout nằm tại `frontend/src/lib/bcs.ts` và phải cập nhật cùng struct Move khi có thay đổi schema.
