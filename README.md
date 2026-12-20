# MindMatch

Phần Đặt lịch & Thanh toán do Công phụ trách có hướng dẫn chạy PowerShell, demo, thiết kế dữ liệu và kết quả kiểm thử trong [README_CONG.md](README_CONG.md).

 Công nghệ sử dụng

- **Frontend:** [React](https://react.dev/) + [Vite](https://vitejs.dev/)
- **Styling:** [Tailwind CSS](https://tailwindcss.com/) + [Lucide React](https://lucide.dev/) (Icons)
- **Routing:** [React Router v6](https://reactrouter.com/)
- **Backend as a Service (BaaS):** [Firebase](https://firebase.google.com/)
  - **Firebase Authentication:** Quản lý đăng ký, đăng nhập và phân quyền (Mentor / Mentee).
  - **Cloud Firestore:** Lưu trữ thông tin người dùng, hồ sơ, dữ liệu matching và lịch hẹn (sessions).
  - **Firebase Realtime Database:** Quản lý luồng tin nhắn và trạng thái trực tuyến tức thì.

---

 Cấu trúc thư mục.  
 --> phần này giữ lại ghi chú cho mn hiểu nhiệm vụ các file chứ hôm sau xoá chú thích sau ha

```text
mindmatch/
├── .env.example             # Mẫu khai báo các biến môi trường (API keys, config Firebase,...)
├── .gitignore               # Khai báo các file/thư mục không đưa lên Git (node_modules, .env, dist,...)
├── README.md                # Tài liệu hướng dẫn cài đặt, chạy dự án và giới thiệu hệ thống
├── index.html               # File HTML gốc (entry point) để gắn React app vào DOM
├── package.json             # Quản lý danh sách dependencies, thư viện và các script chạy lệnh (npm run dev/build)
├── package-lock.json        # Khóa phiên bản chính xác của các thư viện và cây phụ thuộc
├── postcss.config.js        # Cấu hình PostCSS để xử lý tiền/hậu kỳ CSS (hỗ trợ Tailwind CSS)
├── tailwind.config.js       # Cấu hình hệ thống thiết kế của Tailwind CSS (theme, màu sắc, font,...)
├── vite.config.js           # Cấu hình công cụ đóng gói và máy chủ phát triển Vite (plugins, aliases,...)
└── src/                     # Thư mục chứa toàn bộ mã nguồn chính của ứng dụng React
    ├── App.jsx              # Component gốc, thường quản lý điều hướng (routing) và layout chung
    ├── index.css            # File CSS chính, nạp Tailwind directives (@tailwind) và style toàn cục
    ├── main.jsx             # File khởi tạo React, render <App /> vào thẻ root trong index.html
    │
    ├── components/          # Thư mục chứa các UI component tái sử dụng trong toàn bộ dự án
    │   └── PagePlaceholder.jsx   # Giao diện khung chờ (skeleton/placeholder) khi trang chưa tải xong hoặc đang phát triển
    │
    ├── context/             # Quản lý trạng thái toàn cục (Global State) qua React Context API
    │   └── AuthContext.jsx       # Quản lý và cung cấp trạng thái đăng nhập, thông tin người dùng cho toàn app
    │
    ├── lib/                 # Các thư viện kết nối bên ngoài hoặc hàm tiện ích hệ thống
    │   ├── firebase.js           # Khởi tạo kết nối với Firebase (Authentication, Firestore, Storage,...)
    │   └── utils.js              # Các hàm bổ trợ dùng chung (format ngày tháng, xử lý chuỗi, classnames,...)
    │
    └── pages/               # Chứa các màn hình/trang chính tương ứng với từng route/đường dẫn
        ├── Availability.jsx      # Thiết lập và quản lý lịch rảnh / thời gian biểu kết nối
        ├── Dashboard.jsx         # Bảng điều khiển tổng quan khi người dùng đăng nhập thành công
        ├── EmailVerification.jsx # Màn hình thông báo / xác thực địa chỉ email tài khoản
        ├── Help.jsx              # Trang hỗ trợ, hướng dẫn sử dụng và giải đáp thắc mắc (FAQ)
        ├── Landing.jsx           # Trang chủ giới thiệu nền tảng trước khi người dùng đăng nhập
        ├── Login.jsx             # Giao diện đăng nhập / xác thực tài khoản
        ├── Matcher.jsx           # Tính năng ghép nối (matching) người học (Mentee) và người hướng dẫn (Mentor)
        ├── MenteePreferences.jsx # Thiết lập các tiêu chí, nguyện vọng và sở thích ghép nối của Mentee
        ├── Messages.jsx          # Giao diện phòng trò chuyện / gửi tin nhắn trực tiếp
        ├── MyMentees.jsx         # Danh sách và quản lý các mentee đang được hướng dẫn (dành cho Mentor)
        ├── Notifications.jsx     # Trang hiển thị lịch sử thông báo hệ thống và tương tác
        ├── Onboarding.jsx        # Quy trình chào mừng và thu thập thông tin người dùng lần đầu đăng nhập
        ├── Profile.jsx           # Trang xem và chỉnh sửa thông tin hồ sơ cá nhân
        ├── Resources.jsx         # Kho tài liệu, tài nguyên học tập và tham khảo
        ├── Sessions.jsx          # Quản lý các buổi hẹn, phiên cố vấn (lịch hẹn sắp tới, lịch sử gặp)
        └── Settings.jsx          # Thiết lập cấu hình tài khoản cá nhân và tùy chọn hệ thống

## Tài khoản và duyệt hồ sơ gia sư

Người dùng đăng ký tại `/login`, xác thực email và chọn **Học viên** hoặc **Gia sư** ở `/onboarding`. Gia sư chọn **Lưu và gửi duyệt** tại `/profile`. Admin xem hồ sơ tại `/admin/tutors`, rồi duyệt hoặc từ chối kèm lý do. Gia sư xem kết quả và có thể sửa rồi gửi lại hồ sơ bị từ chối.

### Chạy thử với Firebase Emulator

Từ thư mục chứa `package.json`, cài các gói bằng `npm ci`. Sau đó chạy Emulator trong một terminal.

```powershell
npx --yes firebase-tools emulators:start --only auth,firestore --project demo-mindmatch
```

Trong terminal PowerShell thứ hai, chạy giao diện.

```powershell
$env:VITE_USE_FIREBASE_EMULATORS = 'true'
npm run dev
```

Mở `/login` tại địa chỉ Vite in ra. Sau khi đăng ký, mở liên kết xác thực được in trong terminal Firebase Emulator, rồi chọn **Tôi đã xác thực** trên Mind Match.

### Dùng Firebase của nhóm

Sao chép `.env.example` thành `.env`, điền cấu hình ứng dụng web, đặt `VITE_USE_FIREBASE_EMULATORS=false` và bật **Email/Password** trong Firebase Authentication. Tạo Cloud Firestore rồi triển khai [quy tắc Firestore](firestore.rules) cùng phiên bản ứng dụng có luồng xác thực mới. Nếu dự án Firebase đã có quy tắc, gộp phần `users` và `tutorApplications` trước khi triển khai.

Để duyệt gia sư, tài khoản Admin cần email đã xác thực và [Firebase custom claim `admin: true`](https://firebase.google.com/docs/auth/admin/custom-claims). Sau khi được cấp quyền, Admin đăng nhập lại rồi mở `/admin/tutors`.

### Đồng bộ tài khoản PostgreSQL

Sau khi email được xác minh và hồ sơ đã lưu, frontend gọi `POST /api/auth/provision` bằng Firebase ID token. Booking và Chat chờ đồng bộ thành công. Mỗi yêu cầu REST có xác thực và mỗi lần kết nối Socket.IO đều kiểm tra lại token, trạng thái thu hồi và hồ sơ Firestore qua Firebase Admin. Mỗi lần kiểm tra đọc một hồ sơ và thêm một đơn với mentor. Nếu Firestore lỗi, backend từ chối truy cập tạm thời (503).

Backend dùng `User.firebaseUid` làm khóa duy nhất, khóa giao dịch PostgreSQL theo UID khi đồng bộ và giữ nguyên ID số của tài khoản cũ. Tên lấy từ `users/{uid}`, email lấy từ token đã xác minh và chuyển thành chữ thường. Nếu email thuộc tài khoản khác, API trả 409. Chỉ dùng [lệnh liên kết thủ công](README_CONG.md#tích-hợp-với-các-module-của-nhóm) sau khi xác minh độc lập quyền sở hữu cả hai tài khoản. Không dùng email trùng làm bằng chứng.

Mentee và mentor chưa được duyệt nhận quyền `student`. Mentor chỉ nhận quyền `tutor` khi `tutorApplications/{uid}` có trạng thái `approved`, thời điểm duyệt và UID người duyệt khác chủ hồ sơ. Cần bảo đảm [quy tắc Firestore](firestore.rules) bảo vệ việc duyệt và kiểm tra nguồn gốc đơn cũ trước khi bật tính năng. Quyền cập nhật ở lần xác thực tiếp theo. Quyền `admin` PostgreSQL chỉ được giữ lại trên tài khoản đã liên kết, độc lập với custom claim dùng để duyệt đơn. Tài khoản bị khóa hoặc chưa hoàn tất hồ sơ nhận 403.

Không cần migration mới. Dùng schema hiện có và cấu hình [server](server/README.md) với `AUTH_MODE=token`, `FIREBASE_PROJECT_ID` cùng dự án frontend và Firebase Admin có quyền đọc Auth và Firestore. Đặt `VITE_BOOKING_DEMO=false` và `VITE_API_URL` trỏ tới server. Khi dùng emulator cục bộ, đặt cả `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099` và `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` trên server, `FIREBASE_PROJECT_ID=demo-mindmatch` và `VITE_USE_FIREBASE_EMULATORS=true`. Không đặt biến emulator ở production. Demo riêng vẫn dùng `AUTH_MODE=dev` và `VITE_BOOKING_DEMO=true`.

Trong thư mục `server`, đặt `DATABASE_URL` trỏ đến PostgreSQL local riêng `mindmatch_nguyen_test`, chạy `npx prisma migrate deploy`, `npm run test:provision` và `npm run test:booking`. Các bài kiểm thử này dùng dữ liệu Firebase giả lập.

### Kiểm thử tài khoản

Chạy `npm run test:identity` để kiểm tra phiên đăng nhập, chuyển tài khoản và chế độ demo. Để kiểm tra quyền Firestore, khởi động Emulator với quy tắc trong dự án theo hướng dẫn ở trên. Trong terminal khác, chạy lệnh sau trên macOS hoặc Linux.

```sh
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node --test test/firestore.test.js
```

Bộ kiểm thử dùng tài khoản giả lập và dữ liệu riêng với ID ngẫu nhiên trong dự án cục bộ `demo-mindmatch`.
