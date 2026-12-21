import { questions } from './sharedFaq.js';

export const categories = [
  ['account', 'Tài khoản và hồ sơ', 'Đăng ký, xác thực và hoàn thiện hồ sơ.'],
  ['matching', 'Tìm kiếm và ghép đôi', 'Chọn nguyện vọng và tìm gia sư phù hợp.'],
  ['booking', 'Đặt lịch và lịch học', 'Lưu lịch rảnh, gửi yêu cầu và theo dõi lớp.'],
  ['payment', 'Thanh toán', 'Hiểu phí nhận lớp và trạng thái giao dịch.'],
  ['messages', 'Tin nhắn và kết nối', 'Mở lại hội thoại và trao đổi sau khi kết nối.'],
  ['safety', 'An toàn và báo cáo', 'Bảo vệ tài khoản và phản ánh vấn đề.'],
].map(([id, title, description]) => ({ id, title, description }));

function article(id, category, question, answer, keywords, to, label, related) {
  return { id, category, question, answer, keywords, to, label, related };
}
export const articles = [
  article('register','account','Làm thế nào để đăng ký tài khoản?', 'Chọn Đăng ký, nhập email và mật khẩu rồi tạo tài khoản. Mở thư xác thực trước khi quay lại MindMatch để hoàn thiện hồ sơ.','đăng ký tài khoản tạo tài khoản phụ huynh','/login','Tạo tài khoản','verify'),
  article('verify','account','Tôi chưa xác thực được email thì làm sao?', 'Kiểm tra địa chỉ email, hộp thư đến và thư rác. Mở liên kết trong thư, quay lại trang xác thực để kiểm tra trạng thái. Bạn có thể yêu cầu gửi lại thư tại đó.','xác minh email đăng nhập','/verify-email','Kiểm tra xác thực','register'),
  article('password','account','Tôi quên mật khẩu thì phải làm gì?', 'Ở trang Đăng nhập, chọn Quên mật khẩu?, nhập email đã dùng để đăng ký rồi gửi yêu cầu. Kiểm tra thư đến và thư rác để tìm liên kết đặt lại mật khẩu.','khôi phục tài khoản reset mật khẩu','/login','Đến trang đăng nhập','verify'),
  article('profile','account','Tôi cập nhật hồ sơ cá nhân ở đâu?', 'Sau khi đăng nhập, mở Cá nhân để xem hồ sơ, chỉnh sửa thông tin và lưu thay đổi. Tài khoản mới cần hoàn tất bước tạo hồ sơ trước.','đổi tên thông tin cá nhân','/profile','Mở hồ sơ','preferences'),
  article('tutor','account',...questions[2],'đăng ký gia sư xét duyệt','/profile','Xem hồ sơ gia sư','approval'),
  article('find','matching',...questions[0],'tìm gia sư tìm kiếm phụ huynh','/matcher','Tìm gia sư','preferences'),
  article('preferences','matching','Tôi có thể đổi nguyện vọng học tập không?', 'Mở Nguyện vọng học tập, cập nhật môn học, mục tiêu, ngân sách hoặc khung giờ rồi lưu lại. Quay lại Tìm gia sư để xem gợi ý.','sở thích đổi môn tiêu chí','/preferences','Chỉnh nguyện vọng','ranking'),
  article('ranking','matching','MindMatch chọn gợi ý dựa trên điều gì?', 'MindMatch so sánh nhu cầu của bạn với hồ sơ gia sư, gồm môn học, học phí, lịch rảnh và hình thức học. Xem từng hồ sơ để cân nhắc mức độ phù hợp.','độ phù hợp ghép đôi','/matcher','Xem gợi ý','find'),
  article('connect','matching','Vì sao tôi đã thích một hồ sơ mà chưa có kết nối?', 'Lượt thích thể hiện sự quan tâm của bạn. Kết nối hình thành khi hai bên cùng thích nhau. Khi đó bạn có thể mở Tin nhắn để trao đổi.','lượt thích tương hợp kết nối','/matcher','Mở trang ghép đôi','chat'),
  article('booking-request','booking','Làm thế nào để đặt lịch với gia sư?', 'Trong chế độ mô phỏng cục bộ, sau khi kết nối, học viên mở Đặt lịch và chọn gia sư. Chọn ngày bắt đầu và khung giờ nằm trong lịch rảnh hằng tuần của gia sư, gửi yêu cầu rồi theo dõi trạng thái. Hiện việc tạo yêu cầu lớp định kỳ chỉ khả dụng trong chế độ này.','đặt lịch gửi yêu cầu đặt lớp','/bookings','Mở trang đặt lịch','availability'),
  article('availability','booking','Tôi thiết lập lịch rảnh như thế nào?', 'Mở Lịch rảnh, chọn các ngày trong tuần, giờ bắt đầu và giờ kết thúc rồi lưu. Đối chiếu với lịch đã xác nhận trước khi thay đổi.','thời gian biểu lịch rảnh','/availability','Thiết lập lịch rảnh','recurring'),
  article('recurring','booking','Các buổi học định kỳ được xếp như thế nào?', 'Lịch định kỳ lặp lại vào các ngày trong tuần và khung giờ ghi trên yêu cầu, tính từ ngày bắt đầu đến ngày kết thúc nếu có. Kiểm tra lịch theo giờ Việt Nam.','lịch tuần lớp định kỳ múi giờ','/sessions','Xem lịch học','reschedule'),
  article('expiry','booking','Vì sao yêu cầu đặt lịch hết hạn?', 'Yêu cầu chỉ giữ lịch đến thời điểm hiển thị. Nếu chưa được xác nhận trước lúc đó, hãy kiểm tra lại lịch rảnh trước khi gửi yêu cầu mới. Gia sư cũng có thể từ chối yêu cầu đang chờ.','chờ duyệt từ chối hết hạn','/bookings','Kiểm tra yêu cầu','booking-request'),
  article('reschedule','booking',questions[4][0],questions[4][1] + ' Tin nhắn không tự đổi lịch đã xác nhận. Chức năng hủy của buổi học riêng lẻ trước đây không áp dụng cho yêu cầu lớp định kỳ.','đổi lịch hủy lịch thay đổi lịch học','/messages','Trao đổi về lịch','recurring'),
  article('fee','payment','Ai thanh toán phí nhận lớp?', 'Gia sư chịu phí nhận lớp một lần khi nhận yêu cầu lớp định kỳ. Học viên có thể xem trạng thái yêu cầu. Kiểm tra số tiền trên yêu cầu cụ thể trước khi xác nhận.','phí nhận lớp thanh toán','/bookings','Xem chi tiết đặt lịch','tuition'),
  article('tuition','payment',...questions[3],'học phí thanh toán định kỳ','/bookings','Xem yêu cầu của tôi','fee'),
  article('failed','payment','Tôi nên làm gì khi giao dịch chưa thành công?', 'Mở yêu cầu để xem trạng thái giao dịch và hạn giữ lịch. Chỉ thử lại khi trang còn cho phép. Thanh toán phí nhận lớp hiện được hỗ trợ trong chế độ mô phỏng cục bộ.','lỗi thanh toán thất bại hết hạn','/bookings','Kiểm tra giao dịch','expiry'),
  article('history','payment','Giao dịch buổi học cũ khác gì phí nhận lớp?', 'Giao dịch lịch sử gắn với một buổi học riêng lẻ. Phí nhận lớp hiện tại gắn với yêu cầu lớp định kỳ và do gia sư đóng. Xem trạng thái từng giao dịch để phân biệt.','hoàn tiền lịch sử giao dịch','/bookings','Xem lịch sử','fee'),
  article('chat','messages',...questions[1],'nhắn tin trò chuyện liên hệ gia sư','/messages','Mở tin nhắn','connect'),
  article('closed','messages','Vì sao tôi không gửi được tin nhắn?', 'Kiểm tra kết nối mạng và trạng thái cuộc trò chuyện. Hội thoại đã đóng vẫn có thể hiển thị trong danh sách nhưng không nhận tin nhắn mới.','hội thoại đóng gửi lỗi','/messages','Kiểm tra hội thoại','chat'),
  article('inbox','messages','Tôi xem lại tin nhắn ở đâu?', 'Mở Tin nhắn, chọn tên người đã kết nối để đọc lại cuộc trò chuyện. Số bên cạnh hội thoại cho biết số tin chưa đọc.','hộp thư chưa đọc lịch sử chat','/messages','Xem hội thoại','closed'),
  article('report','safety',...questions[5],'báo cáo vi phạm khiếu nại người dùng','/messages','Mở tin nhắn để báo cáo','conduct'),
  article('approval','safety','Vì sao tôi chưa dùng được chức năng gia sư?', 'Hồ sơ gia sư cần được quản trị viên xét duyệt. Mở Cá nhân để xem trạng thái và lý do nếu bị từ chối. Chỉnh sửa và gửi lại hồ sơ khi cần.','xét duyệt hồ sơ chờ duyệt','/profile','Kiểm tra hồ sơ','tutor'),
  article('conduct','safety','Tôi nên làm gì khi có yêu cầu đáng ngờ?', 'Dừng trao đổi nếu bạn thấy không thoải mái. Không chia sẻ mật khẩu, mã xác thực hoặc thông tin cá nhân không cần thiết. Trong cuộc trò chuyện, chọn báo cáo người dùng và nêu rõ sự việc.','an toàn lừa đảo bảo vệ tài khoản','/messages','Mở tin nhắn','report'),
];

export const featured = ['register','find','booking-request','fee','chat','report'];
export const guides = [
  ['Dành cho học viên','Tìm và kết nối với gia sư',['Đăng ký và xác thực email.','Hoàn thiện hồ sơ và lưu nguyện vọng học tập.','Xem hồ sơ gia sư và thể hiện sự quan tâm.','Khi hai bên cùng thích nhau, mở Tin nhắn để trao đổi.'],'/matcher','Tìm gia sư'],
  ['Dành cho gia sư','Bắt đầu giảng dạy',['Tạo tài khoản và xác thực email.','Hoàn thiện hồ sơ gia sư và gửi xét duyệt.','Sau khi được duyệt, lưu lịch rảnh theo tuần.','Xem yêu cầu đặt lịch và phí nhận lớp trong mục Đặt lịch.'],'/profile','Mở hồ sơ'],
  ['Lịch học','Gửi và theo dõi yêu cầu',['Kết nối với gia sư và lưu lịch rảnh của hai bên.','Đối chiếu ngày học, giờ học và ngày bắt đầu.','Gửi yêu cầu và kiểm tra trạng thái chờ nhận lớp.','Xem lịch đã xác nhận trong mục Lịch học.'],'/bookings','Mở đặt lịch'],
];
