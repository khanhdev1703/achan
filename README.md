# Achan — Nền tảng học tiếng Lào trực tuyến

Achan là ứng dụng web hỗ trợ dạy và học tiếng Lào, kết nối giáo viên và học sinh qua các khóa học trực tuyến. Giáo viên có thể xây dựng bài giảng, tải video và tài liệu, tạo bài trắc nghiệm và quản lý học sinh. Học sinh có thể khám phá khóa học, học theo từng bài, theo dõi tiến độ và nhận chứng nhận khi hoàn thành khóa học.

Ứng dụng được thiết kế theo hướng **mobile-first**, với khu vực riêng cho học sinh và giáo viên, thanh điều hướng trên điện thoại và nhiều chủ đề màu, bao gồm giao diện tối.

> Dự án đang trong giai đoạn phát triển MVP. Toàn bộ giao diện, tài liệu và định danh kỹ thuật dùng thương hiệu **Achan**.

## Chức năng hiện có

### Dành cho học sinh

- Đăng ký, đăng nhập và được cấp mã học sinh để tham gia khóa học.
- Tìm kiếm khóa học, xem thông tin giáo viên, học phí, thời hạn và danh sách bài học.
- Xem thử bài học miễn phí; gửi yêu cầu đăng ký khóa học và chờ giáo viên duyệt.
- Học qua video, nội dung bài học và tài liệu đính kèm; lưu vị trí video để tiếp tục học.
- Làm bài trắc nghiệm; mở đề không tạo lượt làm bài. Chỉ khi bấm Nộp bài, hệ thống mới tạo lượt, chấm điểm và lưu đáp án. Xem điểm, đáp án và giải thích sau khi nộp.
- Theo dõi bài đã hoàn thành, thời gian học, hoạt động trong tuần và chuỗi ngày học liên tiếp.
- Nhận và in chứng nhận khi đáp ứng điều kiện hoàn thành khóa học.
- Nhận thông báo về việc tham gia, gia hạn, bị gỡ khỏi khóa học và bài học mới; đánh dấu thông báo đã đọc.
- Cập nhật hồ sơ, đổi mật khẩu, chọn giao diện và xem hướng dẫn sử dụng lần đầu.

### Dành cho giáo viên

- Tạo, chỉnh sửa, mở/đóng và xóa mềm khóa học.
- Thiết lập ảnh đại diện khóa học, mô tả, học phí và thời hạn học.
- Tạo, cập nhật, xóa và sắp xếp thứ tự bài học; tải video và tài liệu đính kèm.
- Nhập từ vựng theo bài tại tab **Từ vựng**: thêm/xóa, đổi thứ tự, dán bảng ba cột Tiếng Việt → Tiếng Lào → Phiên âm từ Word/Excel và lưu để học sinh xem trong bài học.
- Tạo đề trắc nghiệm cho từng bài, đặt điểm đạt, xuất bản đề và yêu cầu đạt quiz để hoàn thành bài học.
- Nhập câu hỏi bằng cách dán văn bản hoặc tải tệp `.txt`, `.docx`, có hỗ trợ nhận diện nội dung tiếng Việt và tiếng Lào.
- Duyệt hoặc từ chối yêu cầu đăng ký/gia hạn; quản lý thời hạn học và gỡ học sinh khỏi khóa học.

### Nền tảng và phân quyền

- Xác thực bằng JWT, băm mật khẩu bằng bcrypt và phân quyền `STUDENT`, `TEACHER`, `ADMIN`.
- Kiểm tra quyền truy cập video và tài liệu bài học; sử dụng cookie phiên học liệu để tải media.
- Thông báo cho học sinh qua Server-Sent Events (SSE), kết hợp cơ chế polling.
- API có giới hạn tần suất yêu cầu, cấu hình CORS, Helmet và xử lý lỗi tập trung.

## Luồng sử dụng

1. Giáo viên tạo khóa học, thêm bài giảng, tài liệu và quiz.
2. Học sinh đăng ký tài khoản và khám phá khóa học.
3. Học sinh bấm đăng ký với khóa học đang mở (kể cả miễn phí). Giáo viên đồng ý hoặc từ chối trong mục Yêu cầu học. Thời hạn học chỉ bắt đầu từ lúc đồng ý. Học sinh có thể huỷ yêu cầu đăng ký hoặc gia hạn khi còn chờ duyệt và gửi lại khi cần; nút đăng ký chuyển thành nút huỷ tại cùng vị trí. Yêu cầu đã huỷ biến mất khỏi danh sách giáo viên (kể cả lịch sử yêu cầu) và không thể được duyệt.
4. Học sinh có thể yêu cầu gia hạn và chọn số tháng. Giáo viên duyệt trước khi thời hạn được thay đổi; hạn còn lại được giữ nguyên, khóa đã hết hạn tính từ lúc duyệt. Học sinh nhận thông báo khi được duyệt hoặc bị từ chối.
5. Học sinh học từng bài và làm quiz theo yêu cầu; hệ thống ghi nhận tiến độ và hoạt động học tập.
6. Khi hoàn thành các điều kiện của khóa học, học sinh có thể nhận và in chứng nhận.

## Công nghệ sử dụng

| Thành phần | Công nghệ |
| --- | --- |
| Frontend | React 19, Vite 8, React Router 7 |
| Giao diện | Tailwind CSS 4, Framer Motion, Lucide React |
| Trạng thái và gọi API | Zustand, Axios |
| Hướng dẫn người dùng | Driver.js |
| Backend | Node.js, Express 5 |
| Cơ sở dữ liệu | MongoDB, Prisma ORM 6 |
| Xác thực và bảo vệ API | JSON Web Token, bcrypt, Helmet, express-rate-limit |
| Tệp và video | Multer, lưu trữ cục bộ, ffprobe-static / fluent-ffmpeg để đọc thời lượng video |
| Kiểm thử | Node.js Test Runner (`node --test`), ESLint cho frontend |
| Đóng gói và triển khai | Docker, Docker Compose, Nginx; workflow GitHub Actions dùng runner tự quản lý và PM2 |

## Cấu trúc dự án

```text
achan/
├── apps/
│   ├── web/
│   │   ├── src/
│   │   │   ├── app/          # Khởi tạo ứng dụng, routing và bảo vệ route
│   │   │   ├── components/   # Thành phần giao diện và layout theo vai trò
│   │   │   ├── features/     # Auth, khóa học, bài học, quiz, tiến độ, hồ sơ...
│   │   │   ├── stores/       # Trạng thái dùng chung bằng Zustand
│   │   │   ├── lib/          # API client và các hàm tiện ích
│   │   │   └── styles/       # CSS và cấu hình giao diện
│   │   ├── test/             # Kiểm thử frontend
│   │   ├── .env.example
│   │   └── package.json
│   └── api/
│       ├── prisma/           # Schema MongoDB và dữ liệu mẫu
│       ├── src/
│       │   ├── config/       # Biến môi trường, kết nối DB, CORS
│       │   ├── middlewares/  # Xác thực, phân quyền, upload, xử lý lỗi
│       │   ├── modules/      # Route, controller, service, repository theo nghiệp vụ
│       │   ├── routes/       # Tổng hợp các nhóm API
│       │   └── utils/        # Tiện ích lưu trữ, video và quyền truy cập học liệu
│       ├── uploads/          # Tệp tải lên khi chạy, được bỏ qua bởi Git
│       ├── test/             # Kiểm thử backend
│       ├── .env.example
│       └── package.json
├── .github/workflows/        # Workflow triển khai
├── AGENTS.md                 # Quy ước làm việc và yêu cầu mobile-first
├── compose.yaml
└── README.md
```

Frontend và backend có `package.json` riêng. Các lệnh npm cần được chạy trong thư mục ứng dụng tương ứng.

## Chạy trên máy phát triển

### 1. Chuẩn bị

- Node.js **22.12 trở lên** và npm; Dockerfile hiện sử dụng Node.js 22.
- MongoDB với chuỗi kết nối hợp lệ. Dùng MongoDB Atlas hoặc MongoDB local đã cấu hình replica set để hỗ trợ các thao tác transaction của Prisma.
- Git để lấy mã nguồn.

### 2. Cấu hình backend

Từ thư mục gốc dự án, chạy trong PowerShell:

```powershell
cd apps/api
npm ci
Copy-Item .env.example .env
```

Chỉnh sửa `apps/api/.env`:

```dotenv
DATABASE_URL=mongodb+srv://<user>:<password>@<cluster>/<database>
PORT=5000
NODE_ENV=development
JWT_SECRET=<chuoi-ngau-nhien-dai>
CORS_ORIGINS=http://localhost:5173
```

`JWT_SECRET` là biến bắt buộc. Thay các giá trị trong dấu `<...>` bằng cấu hình của bạn. `CORS_ORIGINS` nhận nhiều origin, phân tách bằng dấu phẩy.

Tạo Prisma Client, đồng bộ schema và khởi động API:

```powershell
npm run prisma:generate
npm run prisma:push
npm run dev
```

API mặc định chạy tại `http://localhost:5000`, với endpoint kiểm tra trạng thái `GET /health` và tiền tố API `/api`.

Dự án sử dụng MongoDB nên đồng bộ schema bằng `prisma:push`; script `prisma:migrate` có trong package nhưng không dùng cho datasource MongoDB này.

### 3. Cấu hình frontend

Mở terminal thứ hai tại thư mục gốc dự án:

```powershell
cd apps/web
npm ci
Copy-Item .env.example .env
npm run dev
```

Cấu hình mặc định trong `apps/web/.env`:

```dotenv
VITE_API_URL=
VITE_API_PROXY_TARGET=http://localhost:5000
```

Truy cập **[http://localhost:5173](http://localhost:5173)**.

Để trống `VITE_API_URL` khi chạy local: Vite sẽ chuyển tiếp `/api` và `/uploads` đến backend qua `VITE_API_PROXY_TARGET`. Cách này giữ web và học liệu cùng origin để trình duyệt gửi cookie phiên media khi tải video.

### 4. Dữ liệu mẫu (tùy chọn)

Chạy trong `apps/api` sau khi đã cấu hình cơ sở dữ liệu:

```powershell
npm run seed
```

Seed tạo dữ liệu minh họa cho tài khoản, khóa học, bài học và quiz. Một số tài khoản mẫu:

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Học sinh | `student@gmail.com` | `123456` |
| Giáo viên | `teacher@gmail.com` | `123456` |
| Quản trị viên | `admin@gmail.com` | `123456` |

Chỉ dùng dữ liệu mẫu trong môi trường phát triển. Chạy lại seed sẽ cập nhật các bản ghi mẫu hiện có, bao gồm đặt lại mật khẩu tài khoản mẫu.

## Các lệnh thường dùng

| Thư mục | Lệnh | Mục đích |
| --- | --- | --- |
| `apps/web` | `npm run dev` | Chạy frontend bằng Vite |
| `apps/web` | `npm run build` | Tạo bản build trong `dist/` |
| `apps/web` | `npm run preview` | Xem bản build frontend |
| `apps/web` | `npm run lint` | Kiểm tra mã bằng ESLint |
| `apps/web` | `npm test` | Chạy kiểm thử frontend |
| `apps/api` | `npm run dev` | Chạy API với Nodemon |
| `apps/api` | `npm run prisma:generate` | Sinh Prisma Client |
| `apps/api` | `npm run prisma:push` | Đồng bộ schema với MongoDB |
| `apps/api` | `npm run prisma:studio` | Mở giao diện xem dữ liệu Prisma |
| `apps/api` | `npm run seed` | Nạp hoặc cập nhật dữ liệu mẫu |
| `apps/api` | `npm test` | Chạy kiểm thử backend |

`npm run preview` phục vụ bản build frontend; cần cấu hình đường dẫn API và học liệu phù hợp với môi trường xem thử. Script `npm start` của backend gọi `pm2-runtime`, cần PM2 được cài sẵn trong môi trường chạy.

## Các nhóm API chính

| Tiền tố | Phạm vi |
| --- | --- |
| `/api/auth` | Đăng ký, đăng nhập và phiên truy cập học liệu |
| `/api/users` | Hồ sơ, mật khẩu và tài khoản |
| `/api/courses` | Tìm kiếm và quản lý khóa học |
| `/api/lessons` | Quản lý bài học và video |
| `/api/documents` | Quản lý tài liệu bài học |
| `/api/enrollments` | Học sinh yêu cầu đăng ký/gia hạn; giáo viên xét duyệt và quản lý thời hạn |
| `/api/learning` | Khóa đã tham gia, tiến độ, hoạt động học, làm quiz và chứng nhận |
| `/api/quizzes` | Giáo viên quản lý đề trắc nghiệm |
| `/api/notifications` | Thông báo của học sinh và giáo viên và luồng SSE |

Các route được bảo vệ sử dụng header `Authorization: Bearer <accessToken>`. Quyền truy cập cụ thể được kiểm tra theo vai trò và tài nguyên.

## Hiện trạng và lưu ý triển khai

- **Admin:** backend đã có một số API quản trị, nhưng giao diện `/admin` hiện chỉ là trang giữ chỗ.
- **Thanh toán:** chưa có luồng thanh toán trực tuyến. Đăng ký và gia hạn được giáo viên xét duyệt.
- **Yêu cầu đăng ký:** học sinh chỉ gửi yêu cầu đăng ký khóa học; yêu cầu tập trung tại mục Yêu cầu học bên ngoài khóa học, có số chờ duyệt trên menu/header mobile. Gửi yêu cầu chưa cấp quyền học; quyết định, quyền học và thông báo được lưu trong cùng transaction.
- **Gia hạn:** chỉ giáo viên thực hiện, tại nút Gia hạn trên từng dòng ở trang Học viên của khóa. Học sinh không tự gửi yêu cầu gia hạn.
- **Ứng dụng di động:** hiện có web responsive; chưa có ứng dụng mobile riêng trong repository.
- **Lưu trữ:** tệp tải lên nằm trong `apps/api/uploads`. Khi triển khai cần bố trí lưu trữ bền vững cho thư mục này.
- **Docker:** đã có Dockerfile cho web/API, cấu hình Nginx và Compose cho web, API, MongoDB. Compose hiện chưa ánh xạ cổng ra máy chủ và chưa cấu hình MongoDB replica set; cần bổ sung theo môi trường trước khi dùng làm bộ triển khai đầy đủ.
- **CI/CD:** workflow hiện chạy khi push lên `main`, sử dụng runner tự quản lý, đường dẫn máy chủ và tiến trình PM2 đã cấu hình sẵn; cần điều chỉnh nếu triển khai ở máy khác.

## Quy ước giao diện

Mọi thay đổi UI cần ưu tiên kiểm tra trên màn hình điện thoại rộng **360–430px** trước khi mở rộng cho tablet và desktop:

- Không tràn ngang, không che nội dung và không chồng lấn header/bottom navigation.
- Header và navigation của học sinh phải sticky đúng trong vùng cuộn, căn thẳng hàng với nội dung.
- Vùng chạm tối thiểu **44px**, chữ dễ đọc.
- Dùng breakpoint để mở rộng bố cục cho màn hình lớn.

Xem quy định đầy đủ trong [AGENTS.md](AGENTS.md).
