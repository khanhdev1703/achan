# Sao lưu và chuyển máy chủ Achan

## Cách dùng đơn giản trong Admin

1. Đăng nhập ADMIN, mở **Sao lưu dữ liệu** trong menu (`/admin/backups`).
2. Bấm **Tạo bản sao lưu** khi ít người đang học/tải file. API tạm chặn thao tác ghi mới, đợi thao tác cũ hoàn tất rồi chụp MongoDB và `uploads`. Xem dữ liệu, trạng thái sao lưu và tải bản cũ vẫn được phép.
3. Có thể rời trang; tác vụ tiếp tục trên máy chủ. Khi xong, bấm **Tải về** để nhận một file `achan-backup-….tar`.
4. Giữ file ở nơi riêng tư. Có tối đa 3 bản (tính cả bản thất bại) trên máy chủ; tải và xóa bản cũ khi cần tạo thêm. Xóa backup không xóa dữ liệu đang sử dụng.

File tải qua trình duyệt được stream từ đĩa, có hỗ trợ HTTP Range; không tạo Blob chứa toàn bộ video trong RAM. Lượt tải dùng cookie httpOnly giới hạn vào đúng bản sao lưu, hết hạn sau 10 phút và kiểm tra lại quyền ADMIN/trạng thái tài khoản/phiên bản mật khẩu. Không có token trong URL. Lượt tải mới cần được cấp lại sau khi API khởi động lại. File được giữ tại `apps/api/backups/admin`, ngoài các đường dẫn static; không được cấu hình Nginx phục vụ thư mục này trực tiếp. Tạo/xóa backup được ghi vào nhật ký quản trị.

Luồng giao diện hỗ trợ **một tiến trình API trên một máy** (PM2 fork đơn như workflow dự án). Công cụ từ chối PM2 cluster/nhiều instance được khai báo trong môi trường. Không chạy worker, script quản trị, API ở cổng khác hay máy khác cùng ghi database/học liệu trong lúc sao lưu; cấu hình đó cần dùng cách dừng toàn bộ và backup bằng lệnh. Không triển khai/khởi động lại ứng dụng khi đang tạo backup. Một request ghi bị ngắt kết nối có thể buộc tác vụ sao lưu dừng an toàn; hãy hoàn tất các upload hoặc khởi động lại API rồi thử lại.

Khi tạo backup, đĩa cần đủ chỗ cho **bản chép học liệu + archive MongoDB + file tar đang đóng gói**, ngoài dữ liệu đang chạy. Trước khi bắt đầu, API ước tính dung lượng từ `uploads` và MongoDB `dbStats`, cộng thêm 512 MiB dự phòng; từ chối nếu thiếu chỗ. Đây là ước tính, nên các tiến trình khác vẫn có thể làm đầy đĩa trong lúc chạy. Thư mục tạm được dọn sau khi đóng gói thành công. Nếu có lỗi được xử lý, API tự bỏ khóa cập nhật và cố dọn file tạm của đúng tác vụ đó; bản dở hiện Chưa hoàn tất và không tải được. Nếu tiến trình bị dừng, tác vụ được đánh dấu thất bại khi mở lại danh sách; không coi bản dở là đã hoàn tất. Khóa của tiến trình còn sống không bị tự lấy lại; sau khi đã dừng mọi API/worker và xác nhận không còn tác vụ sao lưu, có thể gỡ file `apps/api/backups/admin/.job-lock.json` rồi khởi động lại. Với Docker, hostname có thể đổi sau khi thay container nên khóa cũ cũng cần kiểm tra/gỡ theo cách này.

### Chuẩn bị Ubuntu 24.04 một lần

Chạy bằng user vận hành API:

```sh
mongodump --version
mongorestore --version
tar --version
```

Nếu thiếu `mongodump`, cài [MongoDB Database Tools từ nguồn chính thức](https://www.mongodb.com/docs/database-tools/installation/), chọn gói cho Ubuntu 24.04 và đúng kiến trúc CPU. Nếu đã cấu hình kho MongoDB chính thức có gói `mongodb-database-tools`, có thể cài bằng trình quản lý gói của hệ thống. Cần kiểm tra PATH của user/tiến trình PM2 rồi khởi động lại API. Trang Admin tự kiểm tra lại công cụ sau tối đa 30 giây. Docker image của dự án đã có Database Tools và tar; volume `achan_backups:/app/backups` giữ bản sao lưu qua các lần thay container.

### Import qua Admin trên VPS mới

1. Cài ứng dụng, MongoDB replica set và tạo tài khoản Admin ban đầu trên VPS. User MongoDB của ứng dụng cần `dbOwner` trên database đích để khôi phục vùng tạm, tạo index và đổi tên collection trong cùng database.
2. Mở website **của VPS**, đăng nhập Admin → **Sao lưu dữ liệu → Khôi phục từ file sao lưu**. Chọn file trên máy tính, không cần chép qua SSH trước.
3. Bấm **Tải lên và kiểm tra**. File tải theo từng phần 8 MiB; khi ngắt mạng hoặc rời trang, chọn lại cùng file (tên/dung lượng/thời gian sửa) để tiếp tục các phần còn thiếu. Giới hạn file và dữ liệu giải nén là 20 GiB; hỗ trợ tar và tar gzip, nhận phần mở rộng `.tar`, `.tar.gz`, `.tgz`, `.taz` (nội dung phải thực sự là tar/gzip).
4. Kiểm tra ngày backup, số học sinh/giáo viên/khóa học/học liệu và số Admin giữ lại. Chỉ bước **xác nhận khôi phục** mới thay dữ liệu đang dùng; hủy trước bước này không thay dữ liệu hiện tại.
5. Xác nhận rằng dữ liệu hiện tại được thay thế. Hệ thống chuẩn bị học liệu trên volume đích rồi tạm khóa API và học liệu trong lúc chuyển đổi. Polling có thể nhận `503` trong giai đoạn này; trang tự thử lại và không đăng xuất Admin.
6. Khi thành công, đăng nhập Admin hiện tại vẫn dùng được. Kiểm tra video, tài liệu, tài khoản và kết quả trước khi chuyển tên miền.

Quy tắc giữ Admin: giữ nguyên toàn bộ document `User` có role `ADMIN` trên máy đích, gồm ID, hồ sơ, mật khẩu, trạng thái lưu trữ và phiên đăng nhập của họ; không lấy Admin từ file. Nếu Admin có ảnh nằm trong `uploads`, giữ ảnh đó và từ chối nếu nội dung trùng đường dẫn học liệu mới. Tài khoản học sinh/giáo viên và toàn bộ dữ liệu nghiệp vụ được lấy theo file; dữ liệu cũ bị loại bỏ. Không phục hồi `RefreshToken` từ file, đổi phiên bản thông tin đăng nhập của tài khoản nhập để token/cookie cũ không dùng tiếp. Thông báo của Admin nguồn không tồn tại trên máy đích bị loại; nhật ký lịch sử vẫn giữ các snapshot tên người thực hiện. ID/email/mã người dùng trùng với Admin đích hoặc quan hệ dữ liệu bị thiếu sẽ bị từ chối trước khi đổi dữ liệu.

Import dùng collection có tiền tố riêng trong **cùng database**, kiểm tra đầy đủ rồi đổi tên collection (giữ index). Backup/import không chạy đồng thời; bản import đã kiểm tra giữ khóa tác vụ cho tới khi xác nhận hoặc hủy. Không có transaction bao trùm filesystem và MongoDB: journal bền vững tại `apps/api/backups/.active-import.json` ghi trạng thái chuyển đổi. Trước mốc `committed`, lỗi dẫn tới hoàn tác database và học liệu; sau mốc đó, phục hồi chỉ dọn bản cũ và giữ dữ liệu mới. Nếu MongoDB/đĩa chưa sẵn sàng để phục hồi, API giữ bảo trì; khi kết nối được sửa và API khởi động lại, journal được xử lý **trước** khi mở ứng dụng. Không tự xóa journal, collection `__achan_stage_*`/`__achan_before_*` hay thư mục `.achan-stage-*`/`.achan-before-*` khi có tác vụ dở dang. Không triển khai/restart chủ động giữa import; không chạy API/worker/công cụ quản trị khác cùng ghi database. Chỉ hỗ trợ một tiến trình API trên một máy như phần backup ở trên.

File tải và vùng tạm nằm dưới `apps/api/backups/admin-imports`, không được Nginx/static phục vụ. Giải nén bằng bộ đọc tar có giới hạn, từ chối đường dẫn thoát thư mục, đường dẫn Windows, liên kết, thiết bị, tên trùng, quá nhiều tệp và dữ liệu giải nén quá giới hạn; mọi file được đối chiếu manifest/SHA-256. Cần dung lượng trống cho phần tải/ghép, bản giải nén, collection tạm và bản học liệu trên volume đích, ngoài dữ liệu đang dùng. Kích thước chưa nén của từng file được kiểm tra với đĩa trước khi ghi; lúc `mongorestore` chạy có giám sát dung lượng để dừng khi dưới vùng dự phòng. Các kết nối SSE cũ được đóng khi chuyển đổi, buộc xác thực lại trước khi nhận thông báo của bộ dữ liệu mới. Khi xem xong kết quả hoặc gặp lỗi kiểm tra, bấm **Đóng phiên và chọn file khác** để dọn file tạm. Khôi phục không thay `.env`, cấu hình Nginx, tên miền, TLS, tài khoản MongoDB hay mã nguồn.

### Khôi phục bằng lệnh vào database trống (dành cho người vận hành)

Chuẩn bị mã nguồn/cấu hình/database trống như mục PM2 bên dưới. Chép file `.tar` lên VPS, giải nén vào thư mục mới và dùng bundle bên trong:

```sh
mkdir transfer-01
tar -xf achan-backup-<thoi-gian>.tar -C transfer-01
cd /home/deploy/achan/apps/api
npm run backup:verify -- --from /duong-dan/transfer-01/bundle
npm run backup:restore -- --offline --from /duong-dan/transfer-01/bundle --confirm-database achan_new
```

Thay tên file/đường dẫn và tên database thật ở VPS. Luồng CLI ở đây yêu cầu database trống và khôi phục nguyên bản, gồm cả Admin nguồn; khác với nút import trên giao diện luôn giữ Admin đích. File backup không thay thế việc chuyển mã nguồn, `.env`, cấu hình Nginx, tên miền và runner triển khai.

## Phạm vi

Công cụ chạy trên máy chủ, phù hợp với video/tài liệu lớn. Bản sao lưu là một thư mục gồm:

```text
transfer-01/
├── manifest.json          # Thời gian UTC, schema, số bản ghi và SHA-256 từng tệp
├── database.archive.gz    # MongoDB BSON, kèm metadata/index
└── uploads/               # Video, MP3, ảnh khóa học, tài liệu, mẫu câu
```

MongoDB được xuất bằng `mongodump --archive --gzip`, giữ nguyên ObjectId, ngày tháng, mật khẩu đã băm, quan hệ và index. Toàn bộ collection ứng dụng được sao lưu, gồm tài khoản, ghi danh, nội dung/quiz, tiến độ, kết quả, chứng nhận, thông báo và nhật ký. `uploads` được chép nguyên byte, không nén lại video. Dữ liệu `tmp/uploads` đang tải dở không thuộc bản sao lưu; cần tải lại các video chưa hoàn tất.

Không kèm `.env`, mã nguồn, cấu hình Nginx/PM2/CI/CD, chứng chỉ TLS, tài khoản/quyền MongoDB hay file ở dịch vụ bên ngoài. Liên kết media ngoài và URL tuyệt đối giữ nguyên; nếu chúng trỏ vào tên miền cũ, cần giữ tên miền đó hoặc kiểm tra/cập nhật riêng. Học liệu cục bộ của Achan dùng đường dẫn `/uploads/...` nên không phải đổi URL khi chuyển máy.

Đây là quy trình **dừng ghi dữ liệu để chuyển máy**, không phải sao lưu trực tuyến: dừng mọi API/worker và các công cụ quản trị ghi vào database/`uploads` trong suốt quá trình tạo bản cuối. `--offline` là xác nhận của người vận hành, công cụ không tự dừng PM2/Docker và không khóa các máy khác đang cùng truy cập database. Kiểm tra số bản ghi/tệp giúp phát hiện một số thay đổi đồng thời, không thay thế việc dừng ghi.

## Chuẩn bị

- Máy nguồn và máy đích dùng cùng commit mã nguồn; công cụ kiểm tra schema, bỏ qua khác biệt CRLF/LF. Nâng cấp mã nguồn sau khi khôi phục thành công.
- Node.js 22.12+ và `npm ci` trong `apps/api`; chạy `npm run prisma:generate`. Không chạy seed trên máy đích.
- Cài [MongoDB Database Tools](https://www.mongodb.com/docs/database-tools/installation/) 100.3+ và để `mongodump`, `mongorestore` trong `PATH`. Image API của dự án đã có hai công cụ này.
- Chọn phiên bản MongoDB/FCV tương thích giữa hai máy; không dùng quy trình chuyển máy để đồng thời nâng cấp phiên bản MongoDB. Database đích cần replica set/Atlas để ứng dụng dùng transaction.
- `DATABASE_URL` phải có tên database ứng dụng, ví dụ `mongodb://127.0.0.1:27017/achan_new?replicaSet=rs0`. Tên hỗ trợ chữ, số, `_`, `-`, tối đa 63 ký tự; không nhận `admin`, `config`, `local`.
- Máy nguồn cần quyền đọc/list collection; máy đích cần quyền list/count và khôi phục collection/index. Thiết lập người dùng và danh sách IP cho phép trên Atlas riêng.
- Chạy lệnh bằng tài khoản hệ điều hành vận hành API để đọc được file và giữ quyền phù hợp sau khôi phục. Với Linux, file backup/học liệu khôi phục có quyền `600`, thư mục tạo mới `700`; không chạy bằng root rồi khởi động API bằng user khác mà chưa chỉnh quyền. Trên Windows, dùng thư mục có NTFS ACL riêng cho tài khoản vận hành.
- Đặt backup ngoài `uploads`, ngoài thư mục web công khai và ngoài Git; nên dùng `/srv/achan-backups/` hoặc `apps/api/backups/` (đã bỏ qua Git/Docker). Backup chứa dữ liệu tài khoản và học liệu riêng tư, không được mã hóa tại chỗ; lưu trên ổ đĩa được bảo vệ và chuyển qua SSH.
- Đủ dung lượng: máy nguồn cần một bản chép `uploads` + archive MongoDB. Máy đích cần cả backup và bản `uploads` khôi phục + dung lượng MongoDB/index. Công cụ đọc/chép theo stream hoặc filesystem, không nạp toàn bộ video vào RAM. Filesystem đích cần hỗ trợ hard link (ext4/XFS/NTFS và Docker volume thông thường); không dùng FAT/exFAT cho `uploads`.

## 1. Tạo bản sao lưu cuối trên máy cũ (PM2)

Trong `apps/api`, kiểm tra `.env`/biến môi trường `DATABASE_URL` trỏ đúng database nguồn. Biến môi trường có ưu tiên hơn `.env`. Dừng pipeline tự triển khai và mọi tiến trình có thể tự khởi động lại API trong thời gian chuyển máy.

```sh
cd /home/fire-linux/achan/apps/api
pm2 stop achan-api
npm run backup:create -- --offline --out /srv/achan-backups/transfer-01
npm run backup:verify -- --from /srv/achan-backups/transfer-01
```

Dùng một tên thư mục mới mỗi lần. Công cụ không ghi đè bản cũ. Chỉ bản có `manifest.json` và vượt qua `backup:verify` mới được sử dụng. Nếu tạo bản sao lưu để dự phòng thông thường, có thể bật lại API sau khi verify. Nếu đây là bản cuối để chuyển máy, giữ máy cũ ngừng ghi cho tới khi chuyển hướng truy cập sang máy mới.

`mongodump` có thể chạy vài phút mà không in thêm log. Lỗi công cụ được báo bằng mã thoát, không in URI/mật khẩu MongoDB. Kiểm tra cấu hình/kết nối/quyền, phiên bản Database Tools và dung lượng khi có lỗi. Cấu hình kết nối được truyền qua file tạm riêng rồi xóa, không đặt URI trong tham số tiến trình.

## 2. Chuyển thư mục qua SSH, có thể tiếp tục khi ngắt mạng

Từ máy cũ, dùng `rsync` đến thư mục riêng trên máy mới:

```sh
rsync -a --partial --info=progress2 /srv/achan-backups/transfer-01/ deploy@NEW_SERVER:/srv/achan-backups/transfer-01/
```

Máy mới phải có thư mục cha và user SSH có quyền ghi. Nếu mạng ngắt, chạy lại đúng lệnh; `--partial` giữ phần đã chép để tiếp tục. Nếu `backup:verify` phát hiện một file bị hỏng nhưng kích thước/thời gian vẫn giống nhau, chạy lại với `rsync -ac --partial ...` để so sánh nội dung. Không thêm `--delete`.

Windows có thể dùng WinSCP/SFTP với tiếp tục truyền file, hoặc `rsync` trong WSL. Chép cả thư mục, gồm `manifest.json`, archive và toàn bộ `uploads`. Nếu cần một tệp duy nhất để mang đi, có thể dùng tar **không gzip**:

```sh
tar -cf transfer-01.tar -C /srv/achan-backups transfer-01
```

Thư mục với `rsync` vẫn thuận tiện hơn khi đường truyền gián đoạn. Luôn kiểm tra sau khi chép; SHA-256 kiểm tra hỏng/thiếu dữ liệu, không phải chữ ký xác minh nguồn gửi, vì vậy chỉ dùng bản từ nguồn tin cậy.

## 3. Khôi phục trên máy mới (PM2)

Lấy cùng commit mã nguồn, cài dependencies, tạo Prisma Client. Tạo/cập nhật `.env` với `DATABASE_URL` máy mới, `CORS_ORIGINS`, `PORT` và JWT secret riêng. Cấu hình frontend/Nginx/tên miền theo máy mới. Muốn buộc mọi phiên cũ đăng nhập lại thì xoá phiên `RefreshToken` bằng công cụ quản trị MongoDB phù hợp và đổi JWT secret; công cụ backup giữ nguyên dữ liệu phiên.

Chọn **database mới/trống**, ví dụ `achan_new`. Không trỏ nhầm vào database đang dùng. Cho phép các collection/index đã tồn tại nhưng không được có bản ghi nào; `uploads` cũng không được còn file. Có thể giữ các thư mục con rỗng.

```sh
cd /home/deploy/achan/apps/api
npm ci
npm run prisma:generate
npm run backup:verify -- --from /srv/achan-backups/transfer-01
npm run backup:restore -- --offline --from /srv/achan-backups/transfer-01 --confirm-database achan_new
npm run prisma:push
pm2 start src/server.js --name achan-api --update-env
```

Nếu đã có tiến trình PM2, dừng nó trước khi restore và dùng `pm2 restart achan-api --update-env` ở bước cuối. `--confirm-database` phải trùng tên database trong `DATABASE_URL`. Tên database nguồn và đích có thể khác: công cụ lọc namespace nguồn rồi đổi tên khi restore; không dùng `--drop` và không gộp vào dữ liệu đang có.

Trước khi ghi MongoDB, công cụ kiểm tra toàn bộ SHA-256, schema, database/thư mục đích và chạy `mongorestore --dryRun`. Học liệu được chép vào thư mục tạm nằm trong volume `uploads`, kiểm tra mã băm, rồi restore database. Sau đó đối chiếu số bản ghi từng collection và đưa học liệu vào vị trí thật. Hard link giúp bước cuối không phải chép video thêm lần nữa; tệp đã có ở đích không bị ghi đè.

## Docker Compose

Image mới đã có Database Tools và `scripts/backup.js`. `compose.yaml` dùng volume `achan_uploads:/app/uploads` để học liệu tồn tại khi thay container. **Với container cũ chưa có volume này, chép học liệu ra trước khi build/thay container:**

```sh
docker compose stop api
docker compose cp api:/app/uploads /srv/achan-old-uploads
```

Kiểm tra đã chép đủ file trước khi thay container. Trên máy nguồn, cần nhập học liệu cũ vào volume mới rồi mới tạo backup; có thể dùng container chạy một lần với bind mount `/srv/achan-old-uploads:/app/uploads` thay cho volume mới để sao lưu trực tiếp. Không chạy `docker compose down -v`, vì lệnh đó xóa volume dữ liệu.

Ví dụ với môi trường đã có volume đúng và MongoDB đang chạy:

```sh
docker compose stop api
docker compose run --rm --no-deps --entrypoint node \
  -v /srv/achan-backups:/backups \
  api scripts/backup.js create --offline --out /backups/transfer-01
docker compose run --rm --no-deps --entrypoint node \
  -v /srv/achan-backups:/backups:ro \
  api scripts/backup.js verify --from /backups/transfer-01
```

Thư mục `/srv/achan-backups` trên host cần cho UID/GID `1001:1001` của container API đọc/ghi; các thư mục cha cũng phải cho phép đi qua. Sau khi chép backup sang máy mới, trên máy mới cấu hình environment của service `api` để `DATABASE_URL` trỏ đúng database mới và chuẩn bị MongoDB replica set/Atlas. `.env` trong `apps/api` không tự áp dụng cho Compose nếu service đã đặt `DATABASE_URL` trong `environment`.

```sh
docker compose run --rm --no-deps --entrypoint node \
  -v /srv/achan-backups:/backups:ro \
  api scripts/backup.js restore --offline --from /backups/transfer-01 --confirm-database achan_new
docker compose run --rm --no-deps --entrypoint sh api -c 'npx prisma db push'
docker compose up -d api web
```

Luôn dùng `--entrypoint node` khi backup/restore: entrypoint chạy ứng dụng bình thường có bước seed database nếu chưa có người dùng. Không khởi chạy ứng dụng hay seed trước khi khôi phục. Compose mẫu hiện chưa thiết lập replica set/cổng public; cần cấu hình theo môi trường thực tế.

## Kiểm tra sau chuyển và quay lại máy cũ

1. API `/health` trả thành công; đăng nhập được bằng tài khoản quản trị/giáo viên/học sinh cũ.
2. Kiểm tra số người dùng, khóa học, ghi danh và kết quả học với máy cũ. Công cụ đã so sánh số bản ghi collection sau restore.
3. Mở ảnh khóa học, một video cũ, một MP3 và một tài liệu. Kiểm tra tiến độ/quiz/chứng nhận của tài khoản đã có dữ liệu.
4. Thử tải một file mới để xác nhận user chạy API có quyền ghi volume/thư mục.
5. Build frontend với API/tên miền mới nếu cần. Chuyển DNS/reverse proxy khi máy mới đạt các bước trên. Sửa đường dẫn trong workflow `.github/workflows/deploy.yml` nếu máy/đường dẫn triển khai thay đổi.
6. Giữ máy cũ và bản sao lưu cho tới khi kiểm tra xong. Nếu chưa có dữ liệu mới ở máy đích, có thể chuyển hướng về máy cũ và bật lại API. Sau khi máy đích đã nhận dữ liệu mới, cần kế hoạch đồng bộ trước khi quay lại để tránh mất phần dữ liệu đó.

## Khi bị gián đoạn

- **Tạo backup thất bại:** giữ nguyên máy nguồn, không dùng thư mục backup dở dang; tạo lại vào thư mục mới. Không có thao tác xóa hoặc thay đổi dữ liệu nguồn.
- **Chuyển file thất bại:** tiếp tục bằng `rsync`/SFTP rồi chạy verify ở đích.
- **Verify thất bại:** không restore; chép lại file sai/thiếu. Công cụ cũng từ chối file thừa, đường dẫn không an toàn, symlink và hard link trong backup.
- **Restore thất bại:** giữ API đích tắt. MongoDB restore không phải một transaction toàn bộ, nên database có thể đã được ghi một phần. Công cụ không tự xóa dữ liệu; chọn database trống khác và `uploads` trống rồi thử lại. Thư mục `.achan-restore-*` trong `uploads` được giữ để kiểm tra; di chuyển nó ra nơi riêng trước khi thử lại. Không bật ứng dụng cho tới khi restore hoàn tất và kiểm tra đủ.

## Nguồn kỹ thuật

Kiểm thử tích hợp riêng: đặt `ACHAN_BACKUP_TEST_URI` trỏ vào MongoDB replica set thử nghiệm và chạy `node --test test/backup.integration.test.js test/adminBackup.http.integration.test.js` trong `apps/api` (cần Database Tools và tar). Test tạo database tên ngẫu nhiên `achan_backup_test_*`, kiểm tra BSON/index/mật khẩu, video 32 MiB, xác thực Admin, tải HTTP và nhật ký; sau đó xóa đúng các database thử đó. Test HTTP thay `DATABASE_URL` chỉ trong process test với tên database ngẫu nhiên, không sử dụng cấu hình production. Không đặt `ACHAN_BACKUP_TEST_URI` vào môi trường production.

- [mongodump](https://www.mongodb.com/docs/database-tools/mongodump/): archive/gzip, cấu hình kết nối riêng; dump khi vẫn có thao tác ghi không đảm bảo cùng thời điểm.
- [mongorestore](https://www.mongodb.com/docs/database-tools/mongorestore/): `--dryRun`, `--nsInclude`, `--nsFrom`/`--nsTo`, `--stopOnError` và yêu cầu tương thích phiên bản.
