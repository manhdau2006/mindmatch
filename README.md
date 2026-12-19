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

Đặt lịch, thanh toán và chat dùng API của `server/`. Trong chế độ xác thực Firebase thật, backend tiếp tục tra tài khoản PostgreSQL qua `User.firebaseUid`. Thiết lập server và liên kết tài khoản theo [README_CONG.md](README_CONG.md) và [server/README.md](server/README.md). Chế độ demo của các module này tiếp tục dùng `VITE_BOOKING_DEMO` và `VITE_API_URL`.

### Công việc tích hợp riêng cho PostgreSQL

Đăng ký Firebase chỉ tạo tài khoản Auth và hồ sơ Firestore sau khi hoàn tất onboarding. Booking và Chat cần liên kết User.firebaseUid hiện có. Tài khoản chưa liên kết sẽ nhận HTTP 403. Xem hướng dẫn liên kết thủ công trong [README_CONG.md](README_CONG.md).

Việc tự động tạo hoặc liên kết User trong PostgreSQL và đồng bộ quyền gia sư là công việc backend riêng. Backend cần xác minh danh tính, xử lý liên kết trùng và kiểm tra phê duyệt trước khi cấp quyền. Việc chọn vai trò hoặc được duyệt trên Firestore không tự cấp quyền đặt lịch.

### Kiểm thử tài khoản

Chạy `npm run test:identity` để kiểm tra phiên đăng nhập, chuyển tài khoản và chế độ demo. Để kiểm tra quyền Firestore, khởi động Emulator với quy tắc trong dự án theo hướng dẫn ở trên. Trong terminal khác, chạy lệnh sau trên macOS hoặc Linux.

```sh
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node --test test/firestore.test.js
```

Bộ kiểm thử dùng tài khoản giả lập và dữ liệu riêng với ID ngẫu nhiên trong dự án cục bộ `demo-mindmatch`.
