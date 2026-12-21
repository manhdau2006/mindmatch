# Báo cáo đồ án MindMatch – LaTeX

Báo cáo môn Nhập môn Công nghệ phần mềm (IT3180), nhóm 29, lớp 172879.
Mã nguồn dự án: <https://github.com/manhdau2006/mindmatch> (nhánh tích hợp: `develop`).

> **Quy tắc quan trọng nhất:** báo cáo **chỉ biên dịch được bằng XeLaTeX** (vì dùng `fontspec` cho tiếng Việt).
> Chọn pdfLaTeX sẽ báo lỗi `fontspec requires either XeTeX or LuaTeX`.

---

## 1. Cách biên dịch ra PDF

### Cách A – Overleaf (khuyên dùng, không cần cài gì)

#### Bước 1. Lấy thư mục báo cáo từ GitHub về máy

Báo cáo nằm trong thư mục **`bao-cao/`** của repo, trên nhánh **`docs/bao-cao-latex`**.

- **Có Git:**
  ```bash
  git clone -b docs/bao-cao-latex https://github.com/manhdau2006/mindmatch.git
  ```
  Thư mục cần dùng là `mindmatch/bao-cao/`.
- **Không có Git:** mở <https://github.com/manhdau2006/mindmatch/tree/docs/bao-cao-latex> →
  nút xanh **Code → Download ZIP** → giải nén → vào thư mục `bao-cao/`.

#### Bước 2. Nén riêng thư mục `bao-cao` thành file `.zip`

Overleaf cần `main.tex` nằm **ngay trong** file zip (hoặc trong một thư mục con duy nhất).

- Windows: chuột phải thư mục `bao-cao` → **Send to → Compressed (zipped) folder** → được `bao-cao.zip`.
- Không nén cả repo `mindmatch` (có code, `node_modules`... sẽ vượt giới hạn dung lượng của Overleaf).

#### Bước 3. Tạo project trên Overleaf

1. Vào <https://www.overleaf.com>, đăng nhập (tài khoản miễn phí là đủ).
2. **New Project → Upload Project** → kéo thả `bao-cao.zip` → đợi tải lên xong, Overleaf tự mở project.
3. Kiểm tra cây thư mục bên trái phải có: `main.tex`, `preamble.tex`, `front/`, `chapters/`, `images/`.

#### Bước 4. Chọn đúng trình biên dịch (BẮT BUỘC)

1. Bấm **Menu** (góc trên bên trái, biểu tượng ☰).
2. Mục **Settings**:
   - **Compiler:** chọn **XeLaTeX** ← quan trọng nhất
   - **TeX Live version:** để mặc định (bản mới nhất)
   - **Main document:** chọn **`main.tex`**
3. Đóng Menu.

#### Bước 5. Biên dịch và xem PDF

1. Bấm **Recompile** (nút xanh phía trên khung PDF). Lần đầu mất khoảng 1–2 phút.
2. PDF hiện ở khung bên phải. Bấm nút **⤓ Download PDF** để tải về.
3. Nếu có lỗi: bấm biểu tượng **Logs and output files** (cạnh nút Recompile) để xem dòng lỗi, đối chiếu bảng
   *Lỗi thường gặp* ở cuối mục này.
4. Mục lục, số hình, số bảng có thể hiện `??` ở lần đầu: bấm **Recompile** thêm một lần.

#### Bước 6. Làm việc nhóm trên Overleaf

1. **Linh** (người tổng hợp) tạo project theo Bước 1–5, sau đó bấm **Share** (góc trên bên phải) → nhập email
   từng thành viên → quyền **Can edit** → **Invite**.
   Gói miễn phí của Overleaf giới hạn số người được mời chỉnh sửa; nếu không mời đủ, các bạn còn lại viết trên máy
   (Cách B) rồi gửi file `.tex` / ảnh cho Linh tải lên, hoặc commit lên GitHub (mục 7).
2. Mỗi người **chỉ sửa file của mình** (bảng ở mục 3). Overleaf lưu tự động; xem lại lịch sử bằng nút **History**.
3. Tải ảnh lên: chọn thư mục `images/chuong2` hoặc `images/chuong3` ở cây bên trái → biểu tượng **Upload** →
   chọn file PNG. Tên file phải đúng như trong lệnh `\hinh{...}` của mình.
4. Tìm phần việc của mình: nhìn chữ đỏ `[TODO – Tên mình: ...]` trong PDF và các dòng đỏ trong **Mục lục**;
   hoặc mở file của mình và bấm `Ctrl+F`, gõ `todo[Tên mình]`.
5. Khi cả nhóm viết xong: Linh vào **Menu → Download → Source** để tải toàn bộ mã nguồn (`.zip`), giải nén đè vào
   thư mục `bao-cao/` rồi commit lên GitHub (mục 7).

### Cách B – VS Code trên máy (Windows)

**Cài một lần:**

1. [MiKTeX](https://miktex.org/download) (hoặc TeX Live). Khi cài, chọn *Install missing packages on-the-fly: Yes*.
2. Perl: `latexmk` cần Perl. Máy có Git for Windows thường đã có sẵn; nếu chưa, cài [Strawberry Perl](https://strawberryperl.com/).
3. VS Code + extension **LaTeX Workshop** (James Yu).

**Biên dịch:**

1. Mở thư mục `bao-cao` bằng VS Code (*File → Open Folder*, mở **đúng thư mục này**, không mở thư mục cha).
2. Mở `main.tex` → bấm nút ▶ **Build LaTeX project** hoặc `Ctrl+Alt+B`.
3. Xem PDF: `Ctrl+Alt+V`.

Thư mục đã có sẵn `.vscode/settings.json` đặt recipe mặc định là `latexmk (xelatex)`, và dòng đầu `main.tex` có
`% !TEX program = xelatex`, nên **không cần chỉnh gì**. Nếu vừa thêm file cài đặt mà vẫn chạy pdfLaTeX:
`Ctrl+Shift+P` → *Developer: Reload Window*.

### Cách C – Dòng lệnh

```powershell
cd "đường\dẫn\tới\mindmatch\bao-cao"
latexmk -xelatex main.tex        # tự chạy đủ số lần cho mục lục, tham chiếu
# hoặc, nếu không có latexmk / Perl: chạy 2 lần
xelatex main.tex
xelatex main.tex
```

Kết quả: `main.pdf` trong cùng thư mục. Dọn file trung gian: `latexmk -c`.

### Vẽ lại các hình sơ đồ (chỉ khi sửa hình)

Các sơ đồ của Công (luồng nghiệp vụ, kiến trúc, ERD, biểu đồ trạng thái, biểu đồ tuần tự) được vẽ bằng TikZ,
mã nguồn ở `figures_src/cong_*.tex`. Sau khi sửa, chạy trong Git Bash:

```bash
cd figures_src
sh build.sh        # xuất PNG vào images/ và images/chuong2/
```

Cần `xelatex` và `pdftoppm` (MiKTeX có sẵn `pdftoppm`).

### Lỗi thường gặp

| Thông báo | Nguyên nhân | Cách sửa |
|---|---|---|
| `fontspec requires either XeTeX or LuaTeX` | Đang chạy pdfLaTeX | Chọn XeLaTeX (Overleaf: Menu → Compiler) |
| `Missing $ inserted` | Có dấu `_` trong chữ thường | Viết `\_` |
| `Misplaced alignment tab character &` | Có dấu `&` trong chữ | Viết `\&` |
| Chữ sau dấu `%` biến mất | `%` là ký tự chú thích | Viết `\%` |
| `Undefined control sequence` | Gõ sai tên lệnh, hoặc `\` lạc trong chữ | Xem số dòng trong log, sửa lệnh |
| Mục lục / số hình hiện `??` | Mới biên dịch 1 lần | Biên dịch thêm lần nữa (latexmk tự làm) |
| Hiện khung xám "Ảnh chưa có: ..." | Chưa có file ảnh | Đặt ảnh đúng tên vào `images/...` (không phải lỗi) |
| Đã thêm ảnh mà PDF vẫn hiện khung xám | `latexmk` không biết có ảnh mới nên báo *up-to-date* | Chạy `latexmk -g -xelatex main.tex` (ép build lại); trong VS Code: xóa file `main.aux` rồi Build |
| `latexmk` không chạy | Thiếu Perl | Cài Perl, hoặc dùng `xelatex main.tex` 2 lần |

---

## 2. Cấu trúc thư mục và ai viết file nào

```text
bao-cao/
├── main.tex                ghép toàn bộ báo cáo (không cần sửa)
├── main.pdf                bản PDF xem trước (biên dịch lại để cập nhật)
├── preamble.tex            gói, font, macro dùng chung ............ Linh
├── front/
│   ├── bia.tex             trang bìa ................................ Linh
│   └── phancong.tex        bảng phân công ........................... Linh
├── chapters/
│   ├── chuong1.tex         Chương 1 – Tổng quan ..................... Công
│   ├── chuong2.tex         ghép chương 2 (không cần sửa)
│   ├── chuong2/
│   │   ├── 2_1_kientruc_csdl.tex   2.1 Kiến trúc, ERD, danh sách bảng .. Công
│   │   ├── bang_nguyen.tex         mô tả bảng CSDL ..................... Nguyên
│   │   ├── bang_thai.tex           mô tả bảng CSDL ..................... Anh Thái
│   │   ├── bang_manh.tex           mô tả bảng CSDL ..................... Mạnh
│   │   ├── bang_cong.tex           mô tả bảng CSDL ..................... Công
│   │   ├── bang_linh.tex           mô tả bảng CSDL ..................... Linh
│   │   ├── 2_2_1_nguyen.tex        2.2.1 Xác thực & KYC ................ Nguyên
│   │   ├── 2_2_2_thai.tex          2.2.2 Quẹt thẻ & Ghép đôi ........... Anh Thái
│   │   ├── 2_2_3_manh.tex          2.2.3 Quản lý lịch trình ............ Mạnh
│   │   ├── 2_2_4_cong.tex          2.2.4 Đặt lịch & Thanh toán ......... Công
│   │   └── 2_2_5_linh.tex          2.2.5 Tương tác & Đánh giá .......... Linh
│   ├── chuong3.tex         Chương 3 – mỗi người sửa \subsection của mình
│   ├── chuong4.tex         Chương 4 – Kết luận ...................... Linh
│   └── tailieu.tex         Tài liệu tham khảo – ai dùng tài liệu nào tự thêm
├── images/
│   ├── chuong2/            sơ đồ chương 2 (tên có tiền tố người vẽ)
│   └── chuong3/            ảnh chụp màn hình chương 3
├── figures_src/            mã TikZ các sơ đồ của Công + build.sh
└── .vscode/settings.json   cấu hình VS Code biên dịch bằng XeLaTeX
```

**Chỉ sửa file của mình** để không đè lên nhau. Riêng `chuong3.tex` là file chung: chỉ sửa trong `\subsection`
có dòng `\owner{<tên mình>}` và các dòng kiểm thử TC của phân hệ mình.

---

## 3. Tiến độ và việc còn thiếu của từng người

Tính đến 21/12/2026. Mọi chỗ chưa viết hiện chữ đỏ `[TODO – Tên: ...]` trong PDF và dòng đỏ `[TODO – Tên]` trong Mục lục.
Số TODO ghi bên dưới là ước lượng theo số dòng còn `\todo` trong file.

### Công – ✅ đã xong phần nội dung

Đã viết: Chương 1, mục 2.1 (kiến trúc, ERD, danh sách 17 bảng), `bang_cong.tex` (bookings, transactions,
payment_events, payment_config), mục 2.2.4, mục 3.1.4, kịch bản TC04–TC07, 5 sơ đồ TikZ, tài liệu tham khảo,
logo trường trên trang bìa, README này.

Còn thiếu:
- [ ] Chụp 3 ảnh màn hình từ trang `/bookings` (chạy app theo `README_CONG.md` trong repo), đặt vào `images/chuong3/`:
  - `cong_booking.png` – học viên gửi yêu cầu lớp định kỳ
  - `cong_payment.png` – gia sư xem yêu cầu, bấm *Thanh toán để nhận lớp*
  - `cong_admin_finance.png` – Admin xem giao dịch, đổi mức phí
- [ ] Đọc lại toàn bộ phần đã viết (có phần do AI hỗ trợ soạn) và chỉnh câu chữ theo ý mình.

### Nguyên – ❌ chưa bắt đầu (27 TODO + 4 ảnh)

- [ ] **`bang_nguyen.tex`** (16 TODO). Khung mẫu đang ghi Users, Roles, Profiles, Certificates nhưng **CSDL thật không có**
      Roles, Profiles, Certificates. Đề xuất viết lại theo `schema.prisma`:
  - `users` (id, name, email, role, avatar, isBanned, lastActiveAt, createdAt, firebaseUid)
  - Nếu cần: mô tả thêm 2 collection Firestore `users` (hồ sơ onboarding) và `tutorApplications` (hồ sơ duyệt gia sư)
- [ ] **`2_2_1_nguyen.tex`** (11 TODO): use case tổng quan, use case phân rã, đặc tả UC đăng ký, phân quyền 3 vai trò,
      luồng duyệt gia sư. Lưu ý code thật dùng **Firebase ID token + `firebase-admin`**, không phải JWT tự cấp;
      gia sư được cấp quyền `tutor` khi `tutorApplications/{uid}.status = approved` do một Admin khác duyệt.
- [ ] Ảnh chương 2: `images/chuong2/nguyen_usecase_tongquan.png`, `nguyen_usecase_phanra.png`, `nguyen_kyc_flow.png`
- [ ] Chương 3, mục 3.1.1: 2 ảnh `images/chuong3/nguyen_dangky.png`, `nguyen_admin_kyc.png` + dòng Chức năng / API
      (API thật: `POST /api/auth/provision`, trang `/login`, `/onboarding`, `/admin/tutors`)
- [ ] Kịch bản kiểm thử TC01, TC02 trong `chuong3.tex`
- [ ] Cùng Linh: mục 3.1.6 Dashboard quản trị

### Anh Thái – ❌ chưa bắt đầu (16 TODO + 3 ảnh)

- [ ] **`bang_thai.tex`** (12 TODO). Khung mẫu ghi Swipes, Matches, Tags; CSDL thật **không có Swipes và Tags**.
      Đề xuất viết theo schema thật: `match_interactions` (thay cho Swipes), `matches`, `tutor_profiles`,
      `mentee_preferences`, `mentee_goals`
- [ ] **`2_2_2_thai.tex`** (4 TODO): tổng quan Swipe (code dùng `like` / `pass` / `superlike`, không phải "Nope"),
      biểu đồ hoạt động, thuật toán gợi ý (file `server/src/matchingScore.js`: trọng số môn 35, ngân sách 20,
      lịch 20, hình thức 15, kinh nghiệm 10), xử lý tạo Match
- [ ] Ảnh chương 2: `images/chuong2/thai_activity_swipe.png`
- [ ] Chương 3, mục 3.1.2: `images/chuong3/thai_swipe.png`, `thai_its_a_match.png` + Chức năng / API (`/api/matching/...`)
- [ ] Kịch bản kiểm thử TC03

### Mạnh – ❌ chưa bắt đầu (11 TODO + 2 ảnh)

- [ ] **`bang_manh.tex`** (8 TODO). Khung mẫu ghi Timeslots, Schedules; CSDL thật là `weekly_schedules` và `tutor_slots`
- [ ] **`2_2_3_manh.tex`** (3 TODO): tổng quan, biểu đồ tuần tự, giải thuật chống trùng lịch
      (có thể tham chiếu mục 2.2.4 phần `recurringOverlap` để không viết trùng)
- [ ] Ảnh chương 2: `images/chuong2/manh_sequence_timeslot.png`
- [ ] Chương 3, mục 3.1.3: `images/chuong3/manh_timeslot.png` + Chức năng / API (`GET/PUT /api/bookings/schedule`, trang `/availability`)

### Linh – ❌ chưa bắt đầu phần nội dung (≈ 45 TODO + 4 ảnh) + tổng hợp

- [ ] **`bang_linh.tex`** (12 TODO): `conversations`, `messages`, `reviews`, `reports` (khung mẫu thiếu `conversations`)
- [ ] **`2_2_5_linh.tex`** (4 TODO): tổng quan, biểu đồ lớp, cơ chế Socket.IO, quy trình xử lý báo cáo / khóa tài khoản
- [ ] Ảnh chương 2: `images/chuong2/linh_class_chat_review.png`
- [ ] Chương 3, mục 3.1.5 và 3.1.6: `linh_chat.png`, `linh_review.png`, `admin_dashboard.png` + Chức năng / API
- [ ] Kịch bản kiểm thử TC08, TC09, TC10; đoạn "môi trường và phương pháp kiểm thử" đầu mục 3.2
      (backend dùng `node:test` + PostgreSQL thật; frontend dùng React Test Renderer; Firestore dùng Emulator)
- [ ] Câu giới thiệu đầu mục 3.1 (1–2 câu)
- [ ] **`chuong4.tex`** (8 TODO): kết quả đạt được (đối chiếu 7 mục tiêu MT1–MT7 ở mục 1.2.1), hạn chế, hướng phát triển
- [ ] **Trang bìa / phân công:** họ tên đầy đủ và MSSV của Linh, Nguyên, Thái, Mạnh (đã có của Công)

### Cả nhóm

- [ ] Thống nhất tên bảng trong các file `bang_*.tex` khớp với **Bảng 2.1** (danh sách 17 bảng ở mục 2.1, lấy từ `schema.prisma`).
      Nếu đổi tên bảng, nhắn Công sửa lại Bảng 2.1 và hình ERD.
- [ ] Mỗi người tự thêm tài liệu mình tham khảo vào `chapters/tailieu.tex` và trích dẫn bằng `\cite{...}`.

---

## 4. Các lệnh dùng chung

- `\todo[Tên]{...}` – đánh dấu chỗ chưa viết, hiện chữ đỏ **`[TODO – Tên: ...]`** để mỗi người nhận ra phần của mình.
  Mọi TODO trong báo cáo đã được gắn sẵn tên người phụ trách.
  - **Mục lục** tự hiện dòng đỏ `[TODO – Tên]` dưới mỗi mục người đó còn việc chưa xong.
    Xóa hết `\todo` của mình trong mục đó thì dòng này tự mất (biên dịch lại 2 lần).
  - **Viết xong phải xóa cả `\todo[Tên]{` và dấu `}`**, không chỉ thay chữ bên trong.
    Ví dụ: `\todo[Linh]{MSSV}` → `20241xxxx`.
  - Muốn tìm hết phần của mình: VS Code `Ctrl+Shift+F`, tìm `todo[Nguyên]` (thay bằng tên mình).
- `\hinh[0.8]{chuong2/ten_anh.png}{Chú thích}{fig:nhan}` – chèn hình (0.8 = 80% bề rộng trang).
  Chưa có ảnh thì tự hiện khung giữ chỗ, không lỗi biên dịch.
- Bảng CSDL:
  ```latex
  \begin{bangcsdl}{bookings}{Yêu cầu lớp học định kỳ}{tab:db_bookings}
  id & TEXT (UUID) & PK & NOT NULL & Mã yêu cầu \\ \hline
  matchId & INTEGER & FK & NOT NULL, $\rightarrow$ matches(id) & Cặp đã Match \\ \hline
  \end{bangcsdl}
  ```
  Bảng quá dài (tràn sang trang sau để lại khoảng trắng) thì bọc trong `{\let\small\footnotesize ... }`
  như `bang_cong.tex`.
- Ký tự đặc biệt: `_` → `\_`, `%` → `\%`, `&` → `\&`, `#` → `\#`, mũi tên → `$\rightarrow$`.
- Tham chiếu: `Hình~\ref{fig:nhan}`, `Bảng~\ref{tab:nhan}`, `mục~\ref{sec:nhan}`.
- Code: `\begin{lstlisting}[caption={...},label={lst:nhan}] ... \end{lstlisting}`.
  Chú thích tiếng Việt trong code phải bọc `(*\textit{// chú thích}*)` và thêm `escapeinside={(*}{*)}`
  (xem Đoạn mã 2.1 trong `2_2_4_cong.tex`), nếu không sẽ lỗi font.

## 5. Ảnh

- Ảnh Chương 2 → `images/chuong2/`, Chương 3 → `images/chuong3/`.
- Đặt tên có tiền tố tên mình và **đúng tên đã ghi trong lệnh `\hinh`** của file mình (xem mục 3 ở trên).
- Ảnh chụp màn hình: PNG, chụp cửa sổ trình duyệt rõ nét, không lộ thông tin cá nhân thật.
- Sơ đồ UML: có thể vẽ bằng draw.io / StarUML / PlantUML rồi xuất PNG, hoặc TikZ như `figures_src/`.

## 6. Trước khi nộp (Linh kiểm tra)

- [ ] Trong `preamble.tex` đổi `\showownertrue` → `\showownerfalse` để ẩn dòng "(Phụ trách: ...)".
- [ ] Tìm và xóa hết `\todo` (VS Code: `Ctrl+Shift+F` tìm `\todo` trong thư mục).
- [ ] Không còn khung xám "Ảnh chưa có".
- [ ] Biên dịch sạch bằng XeLaTeX, kiểm tra mục lục, danh mục hình, danh mục bảng không còn `??`.
- [ ] Xuất `main.pdf`, đổi tên theo quy định nộp bài của lớp.

## 7. Đưa thay đổi lên GitHub

Báo cáo nằm ở thư mục `bao-cao/` trên nhánh **`docs/bao-cao-latex`** của repo
<https://github.com/manhdau2006/mindmatch>. Không sửa thẳng lên `main` / `develop`.

```bash
git clone -b docs/bao-cao-latex https://github.com/manhdau2006/mindmatch.git   # lần đầu
cd mindmatch
git pull                                   # lấy bản mới nhất trước khi sửa
# ... sửa file của mình trong bao-cao/ ...
git add bao-cao/chapters/chuong2/bang_nguyen.tex bao-cao/images/chuong3/nguyen_dangky.png
git commit -m "docs(bao-cao): Nguyên viết mô tả bảng users"
git push
```

- Chỉ `git add` file của mình, **không** `git add .` (tránh đẩy file rác `main.aux`, `main.log`...; đã có `.gitignore`).
- Nếu `git push` bị từ chối vì có người đẩy trước: chạy `git pull` rồi `git push` lại.
- Không cần commit `main.pdf` mỗi lần sửa; Linh cập nhật bản PDF cuối cùng trước khi nộp.
