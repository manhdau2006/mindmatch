import React,{useState} from 'react';
import { Minus, Plus } from 'lucide-react';


const steps=[['Tạo hồ sơ','Đăng ký, xác thực email và hoàn thiện hồ sơ. Học viên có thể bổ sung nguyện vọng học tập.'],['Tìm người phù hợp','Khám phá hồ sơ gia sư, xem chuyên môn và đối chiếu lịch rảnh với thời gian biểu của bạn.'],['Kết nối và đặt lịch','Trò chuyện sau khi kết nối, gửi yêu cầu đặt lịch và theo dõi lịch đã được xác nhận.']];
export function Steps(){return <section id="how-it-works" className="mm-tint"><div className="mm-wrap mm-section"><p className="mm-kicker">Cách hoạt động</p><h2>Bắt đầu chỉ với 3 bước</h2><ol className="mm-steps">{steps.map(([title,body],i)=><li key={title}><b>0{i+1}</b><h3>{title}</h3><p>{body}</p></li>)}</ol></div></section>;}
const questions=[
 ['Làm thế nào để tìm gia sư phù hợp?','Sau khi hoàn thiện hồ sơ, hãy chọn môn học, mục tiêu và khung giờ trong phần Nguyện vọng học tập. Mở Tìm gia sư để xem và so sánh các gợi ý.'],
 ['Tôi có thể nhắn tin trước khi đặt lịch không?','Có. Khi hai bên đã kết nối, bạn có thể mở Tin nhắn để trao đổi về nhu cầu và lịch học.'],
 ['Làm thế nào để trở thành gia sư?','Đăng ký tài khoản, xác thực email, chọn vai trò gia sư khi tạo hồ sơ và gửi hồ sơ xét duyệt. Quyền gia sư được cấp sau khi hồ sơ được duyệt.'],
 ['Quy trình đặt lịch và thanh toán diễn ra thế nào?','Học viên gửi yêu cầu đặt lịch. Gia sư xem yêu cầu và phí nhận lớp một lần ở mục Đặt lịch. Học phí định kỳ do hai bên thỏa thuận và thanh toán ngoài MindMatch.'],
 ['Tôi muốn đổi giờ học thì làm thế nào?','Hãy nhắn cho gia sư hoặc học viên để thống nhất giờ mới. Kiểm tra lịch đã xác nhận trong mục Lịch học.'],
 ['Tôi có thể báo cáo vấn đề ở đâu?','Mở cuộc trò chuyện liên quan, chọn báo cáo người dùng và mô tả vấn đề để quản trị viên xem xét.'],
];
export function FAQ(){
 const [open,setOpen]=useState(null);
 return <section className="mm-wrap mm-section mm-faq" id="faq"><div><p className="mm-kicker">Giải đáp</p><h2>Câu hỏi thường gặp</h2></div><div>{questions.map(([q,a],i)=><article key={q}><h3><button aria-expanded={open===i} aria-controls={'answer-'+i} onClick={()=>setOpen(open===i?null:i)}>{q}{open===i?<Minus size={20}/>:<Plus size={20}/>}</button></h3><p id={'answer-'+i} hidden={open!==i}>{a}</p></article>)}</div></section>;
}
